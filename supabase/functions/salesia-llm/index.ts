import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const GEMINI_MODEL = "gemini-2.5-flash-lite";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "missing_gemini_api_key", fallback: true }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { message, accounts } = await req.json();
    if (!message || typeof message !== "string") {
      return new Response(
        JSON.stringify({ error: "invalid_message" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const accountList = Array.isArray(accounts)
      ? accounts.map((a: { id: string; accountName: string; kamOwner?: string }) => `${a.id}: ${a.accountName}`).join(" | ")
      : "";

    const systemInstruction = `Sei Salesia, assistente AI per Key Account Manager Corporate di Cerved.
Analizza il messaggio del KAM e decidi se contiene un verbatim commerciale su un cliente.
Account disponibili: ${accountList}
Centri di Bisogno (id -> name):
nc_1 -> 1. Credit & Risk | nc_2 -> 2. Sales & Marketing Growth | nc_3 -> 3. Compliance & AML | nc_4 -> 4. ESG & Filiera | nc_5 -> 5. Debt Collection & NPL | nc_6 -> 6. Finanza Agevolata
Valori ammessi:
- ancoraggio: "L1 Attivo (C-Level)" | "L2 Attivo (Decision Maker)" | "Solo L3 - Inesplorato sopra" | "Solo L3 - Bloccati dal contatto" | "Vuoto - Inesplorato" | "Vuoto - Rifiuto Diretto"
- qualitaPivot: "⭐ Sponsor / Pivot" | "Neutrale / Ricettivo" | "Transazionale / Freddo" | "Ostile / Sponsor Competitor" | "N/A"
- statoNeed: "1. Progetto Aperto / Urgenza" | "2. Pain Latente" | "3. Need Assente" | "4. Ignoto"
- presidioAttuale: "Cerved - Avanzato" | "Cerved - Base/Parziale" | "Competitor" | "In-House / Excel" | "Scoperto" | "Ignoto"
- tipoMossa: "🛡️ DIFESA (Salita a L1/L2)" | "📈 UPSELLING (Upgrade/API)" | "🌉 CROSS-SELLING (Warm Intro da Pivot)" | "⚔️ DISPLACEMENT (Attacco Competitor)" | "⏸️ In Pausa / Non prioritario"
Regola importante: se il KAM nomina un'azienda NON presente in "Account disponibili", NON associarla a un altro account; imposta account_id: null, is_new_account: true e proposed_account_name con il nome dell'azienda.
Rispondi SOLO in JSON valido:
{"is_verbatim":boolean,"reply":string,"confidence":number,"updates":[{"account_id":string|null,"is_new_account"?:boolean,"proposed_account_name"?:string|null,"need_center_id":string|null,"need_center_name"?:string|null,"ancoraggio"?:string,"qualitaPivot"?:string,"statoNeed"?:string,"painSpecifico"?:string,"presidioAttuale"?:string,"barrieraLeva"?:string,"tipoMossa"?:string,"prossimaAzione"?:string,"dataScadenzaAzione"?:string}]}`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;
    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: message }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 512,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 0 }
        }
      })
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return new Response(
        JSON.stringify({ error: "gemini_error", detail: errText, fallback: true }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await geminiRes.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const parsed = JSON.parse(rawText);

    return new Response(
      JSON.stringify({ ...parsed, model: GEMINI_MODEL }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: String(err), fallback: true }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
