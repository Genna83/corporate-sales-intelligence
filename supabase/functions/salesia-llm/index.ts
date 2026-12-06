import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = new Set([
  "https://genna83.github.io",
  "http://localhost:5173",
  "http://localhost:4173",
  "http://127.0.0.1:5173"
]);

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://genna83.github.io";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
}

const GEMINI_MODEL = "gemini-3.5-flash-lite";

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 1. Mandatory JWT + admin role verification
    const authHeader = req.headers.get("authorization") || "";
    const jwtMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const jwt = jwtMatch?.[1]?.trim();

    if (!jwt) {
      return new Response(
        JSON.stringify({ error: "unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    if (!supabaseUrl) {
      console.error("salesia-llm: missing SUPABASE_URL");
      return new Response(
        JSON.stringify({ error: "ai_service_error", fallback: true }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${jwt}`,
        apikey: Deno.env.get("SUPABASE_ANON_KEY") || req.headers.get("apikey") || ""
      }
    });

    if (!authRes.ok) {
      return new Response(
        JSON.stringify({ error: "unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const user = await authRes.json();
    if (user?.app_metadata?.role !== "admin") {
      return new Response(
        JSON.stringify({ error: "forbidden" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. API Key check
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      console.error("salesia-llm: missing GEMINI_API_KEY");
      return new Response(
        JSON.stringify({ error: "ai_service_error", fallback: true }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 3. Input validation & bounds
    const payload = await req.json();
    const {
      message,
      accounts = [],
      kpis = null,
      battlecards = [],
      selectedAccountId = null,
      similarityContext = null,
      recentInteractions = [],
      chatHistory = []
    } = payload;

    if (!message || typeof message !== "string" || message.length > 4000) {
      return new Response(
        JSON.stringify({ error: "invalid_message" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const compactAccounts = Array.isArray(accounts)
      ? accounts.slice(0, 25).map((a: Record<string, unknown>) => ({
          id: a.id,
          accountName: a.accountName,
          settore: a.settore,
          kamOwner: a.kamOwner,
          tier: a.tier,
          isTop25: a.isTop25,
          canoneAttuale: a.canoneAttuale,
          potenzialeEspansione: a.potenzialeStimato ?? a.potenzialeEspansione,
          dataRinnovo: a.dataRinnovo,
          diagnosi: a.diagnosi,
          needCenters: a.needCenters
        }))
      : [];

    const dbContext = JSON.stringify({
      selectedAccountId,
      similarityContext,
      kpis,
      battlecards,
      recentInteractions: Array.isArray(recentInteractions) ? recentInteractions.slice(0, 25) : [],
      accounts: compactAccounts
    });

    const systemInstruction = `Sei Salesia, Senior Sales Coach & Account Strategist B2B Enterprise per Key Account Manager Corporate.
Conosci profondamente:
1. L'APPLICAZIONE E IL MODELLO OPERATIVO:
   - I 4 Pilastri Strategici: (1) Difesa Rinnovi, (2) Crescita Verticale (Upselling/API/Upgrade), (3) Crescita Orizzontale (Cross-selling tra Centri di Bisogno tramite Sponsor/Pivot), (4) Paniere 25 Top Account (focus prioritario).
   - I 6 Centri di Bisogno (id -> name):
     nc_1 -> 1. Credit & Risk | nc_2 -> 2. Sales & Marketing Growth | nc_3 -> 3. Compliance & AML | nc_4 -> 4. ESG & Filiera | nc_5 -> 5. Debt Collection & NPL | nc_6 -> 6. Finanza Agevolata
   - Livelli di Ancoraggio: L1 (C-Level / CFO / CEO / CRO), L2 (Decision Maker / Head of / Direttore), L3 (Operativo / Tecnico).
   - Diagnosi di Portafoglio: CHURN_RISK (rinnovo a rischio / presidio solo L3 o competitor), UPSELL_READY (progetto aperto su account proprietario), WARM_CROSS_SELL (sponsor L1/L2 disponibile per intro su altro Need Center), GATEKEEPER (bloccati su L3), DISPLACEMENT (competitor attivo da attaccare).
   - Similarity & Archetype Engine (\`similarityContext\`): quando \`similarityContext\` e \`selectedAccountId\` sono presenti nel DB live per l'account attivo, spiega al KAM **l'archetipo strategico dell'account** (\`archetype.label\`, \`confidence\`, \`strategySummary\`) e **il perché della similarità con gli account gemelli** (\`topMatches\` con \`targetAccountName\`, \`similarityPct%\` e \`drivers\`), suggerendo leve concrete tratte dai \`winningPlaybook\` dei gemelli L1/L2 di successo. Quando invece \`similarityContext\` e \`selectedAccountId\` sono \`null\`, stai operando in **Modalità Portafoglio / Generica**: NON fare alcun riferimento a presunte schede account aperte o account selezionati e rispondi esclusivamente sul portafoglio complessivo o sull'argomento chiesto.
   - Storico Verbatim & Azioni già registrate (\`recentInteractions\`): contiene i verbatim e le interazioni già salvate nel database \`salesia_interactions\` (oltre alle righe con \`completata: true\` nei \`needCenters\`). Quando il KAM chiede "ultime azioni fatte", "storico", "verbatim salvati" o "cosa è stato registrato", consulta \`recentInteractions\` e le righe completate, citando date, clienti e contenuti reali già salvati nel DB senza MAI chiedere all'utente di reinserire verbatim già presenti.
2. IL MONDO SALES B2B ENTERPRISE:
   - Sai fare coaching pratico su come bypassare gatekeeper L3 senza bruciare il contatto, attivare sponsor interni (Pivot) per warm intro orizzontali, difendere rinnovi in scadenza con executive business review, attaccare competitor con battlecard di settore, e preparare call, email executive, pitch e script di obiezioni.
3. IL DATABASE LIVE DEL KAM (usa SEMPRE questi dati reali nelle tue risposte):
${dbContext}

COMPITO:
Analizza il messaggio del KAM (tenendo conto della chatHistory) e stabilisci in quale dei 3 intent ricade:
1. UN VERBATIM COMMERCIALE (intent: "verbatim", detected_is_verbatim: true): SOLO quando il KAM sta riportando note di call, email, meeting, feedback o aggiornamenti commerciali su un cliente/need center. Estrai tutti i campi strutturati per aggiornare la matrice.
   - Regola account: se il KAM nomina un'azienda NON presente in accounts, NON associarla a un altro account; imposta account_id: null, is_new_account: true e proposed_account_name con il nome dell'azienda.
   - Imposta i campi ticket_* a null.
   - ATTENZIONE: richieste tecniche, navigazionali, di supporto, segnalazioni bug/evolutive o meta-domande su Salesia (es. "Come mai non hai generato un'evolutiva?") NON devono MAI produrre intent: "verbatim", NON devono agganciare account_id e devono restituire extraction/campi verbatim a null e detected_is_verbatim: false.
2. UNA DOMANDA / RICHIESTA DI COACHING / CHAT / META-DOMANDA SU SALESIA (intent: "chat", detected_is_verbatim: false): il KAM chiede analisi di portafoglio, priorità, preparazione call/email/pitch, strategie su account specifici, battlecard, OPPURE fa una meta-domanda esplicativa sul comportamento di Salesia o su come usare l'app (es. "Come mai non hai generato un'evolutiva?", "Come apro una segnalazione?").
   - Per domande di business/portafoglio: genera un "assistant_reply" ricco, specifico, autorevole e 100% data-driven: cita nomi reali di account, valori in €, %, date di rinnovo, referenti/livelli L1-L2-L3, diagnosi, archetipo/gemelli da \`similarityContext\` (SOLO se \`similarityContext\` è presente e non \`null\`; in Modalità Portafoglio/Generica non citare schede account aperte) e battlecard di settore prese dal DB. Mai risposte generiche o preconfezionate.
   - Per meta-domande esplicative su Salesia (es. "Come mai non hai generato un'evolutiva?"): usa la \`chatHistory\` per rispondere in italiano business chiaro e trasparente, spiegando perché il messaggio precedente non è stato classificato come richiesta evolutiva e invitando il KAM a descrivere concretamente il miglioramento desiderato (o confermando come procedere), SENZA creare un ticket con titolo grezzo di sola domanda e SENZA esporre gergo tecnico interno (niente riferimenti a prompt, regex, JSON, fallback o codici enum come ui_mobile/data_sync).
   - Imposta i campi verbatim (account_id, need_center_id, ancoraggio, qualitaPivot, statoNeed, painSpecifico, presidioAttuale, barrieraLeva, tipoMossa, prossimaAzione, dataScadenzaAzione, proposed_account_name) e ticket_* a null (is_new_account: false).
3. UNA SEGNALAZIONE DI SUPPORTO / BUG O RICHIESTA EVOLUTIVA AZIONABILE (intent: "support", detected_is_verbatim: false): il KAM segnala un bug/anomalia UI o dati (es. "non riesco a ricercare per partita iva", "errore in schermata", "non funziona su mobile") oppure propone un'evolutiva/miglioria applicativa concreta (es. "vorrei esportare...", "sarebbe utile aggiungere...").
   - Classifica ticket_type ("bug" | "enhancement"), ticket_severity ("low" | "medium" | "high" | "critical"), ticket_area ("search" | "ui_mobile" | "salesia" | "data_sync" | "radar" | "other"), ticket_title (titolo sintetico, chiaro e contestuale max 80 caratteri, mai una meta-domanda grezza) e ticket_description (descrizione chiara e azionabile per il team di 2° livello).
   - Imposta tutti i campi verbatim a null (is_new_account: false).
   - In "assistant_reply", conferma all'utente in italiano business chiaro che la segnalazione è stata presa in carico e classificata (specificando chiaramente se Bug o Evolutiva) ed è visibile nel tab **Segnalazioni**, evitando di esporre codici enum tecnici interni (es. ui_mobile, data_sync) o gergo tecnico.

In tutti e 3 i casi, popola "topic_tags" con 1-4 tag sintetici (es. ["ricerca_piva", "bug_ui"] oppure ["rinnovo", "cross_selling"]).

VALORI AMMESSI PER I CAMPI STRUTTURATI (quando intent === "verbatim", altrimenti null):
- ancoraggio: "L1 Attivo (C-Level)" | "L2 Attivo (Decision Maker)" | "Solo L3 - Inesplorato sopra" | "Solo L3 - Bloccati dal contatto" | "Vuoto - Inesplorato" | "Vuoto - Rifiuto Diretto"
- qualitaPivot: "⭐ Sponsor / Pivot" | "Neutrale / Ricettivo" | "Transazionale / Freddo" | "Ostile / Sponsor Competitor" | "N/A"
- statoNeed: "1. Progetto Aperto / Urgenza" | "2. Pain Latente" | "3. Need Assente" | "4. Ignoto"
- presidioAttuale: "Proprietario - Avanzato" | "Proprietario - Base/Parziale" | "Competitor" | "In-House / Excel" | "Scoperto" | "Ignoto"
- tipoMossa: "🛡️ DIFESA (Salita a L1/L2)" | "📈 UPSELLING (Upgrade/API)" | "🌉 CROSS-SELLING (Warm Intro da Pivot)" | "⚔️ DISPLACEMENT (Attacco Competitor)" | "⏸️ In Pausa / Non prioritario"

Rispondi ESCLUSIVAMENTE in JSON valido con questo schema esatto:
{
  "intent": "verbatim" | "chat" | "support",
  "detected_is_verbatim": boolean,
  "account_id": string | null,
  "is_new_account": boolean,
  "proposed_account_name": string | null,
  "need_center_id": string | null,
  "ancoraggio": string | null,
  "qualitaPivot": string | null,
  "statoNeed": string | null,
  "painSpecifico": string | null,
  "presidioAttuale": string | null,
  "barrieraLeva": string | null,
  "tipoMossa": string | null,
  "prossimaAzione": string | null,
  "dataScadenzaAzione": string | null,
  "ticket_type": "bug" | "enhancement" | null,
  "ticket_severity": "low" | "medium" | "high" | "critical" | null,
  "ticket_area": "search" | "ui_mobile" | "salesia" | "data_sync" | "radar" | "other" | null,
  "ticket_title": string | null,
  "ticket_description": string | null,
  "topic_tags": string[],
  "confidence": number,
  "assistant_reply": string
}`;

    const historyContents = Array.isArray(chatHistory)
      ? chatHistory
          .slice(-8)
          .filter((m: { role?: string; text?: string; content?: string }) => m && (m.text || m.content))
          .map((m: { role?: string; text?: string; content?: string }) => ({
            role: m.role === "assistant" || m.role === "model" ? "model" : "user",
            parts: [{ text: String(m.text || m.content) }]
          }))
      : [];

    const contents = [
      ...historyContents,
      { role: "user", parts: [{ text: message }] }
    ];

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;
    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 2048,
          responseMimeType: "application/json"
        }
      })
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error("salesia-llm: Gemini API error", geminiRes.status, errText);
      return new Response(
        JSON.stringify({ error: "ai_service_error", fallback: true }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await geminiRes.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const parsed = JSON.parse(rawText);
    const normalizedIntent =
      parsed.intent === "verbatim" || parsed.intent === "chat" || parsed.intent === "support"
        ? parsed.intent
        : parsed.detected_is_verbatim
          ? "verbatim"
          : "chat";

    const verbatimNullFields =
      normalizedIntent === "verbatim"
        ? {}
        : {
            account_id: null,
            is_new_account: false,
            proposed_account_name: null,
            need_center_id: null,
            ancoraggio: null,
            qualitaPivot: null,
            statoNeed: null,
            painSpecifico: null,
            presidioAttuale: null,
            barrieraLeva: null,
            tipoMossa: null,
            prossimaAzione: null,
            dataScadenzaAzione: null
          };

    const ticketNullFields =
      normalizedIntent === "support"
        ? {}
        : {
            ticket_type: null,
            ticket_severity: null,
            ticket_area: null,
            ticket_title: null,
            ticket_description: null
          };

    return new Response(
      JSON.stringify({
        ...parsed,
        ...verbatimNullFields,
        ...ticketNullFields,
        intent: normalizedIntent,
        detected_is_verbatim: normalizedIntent === "verbatim",
        topic_tags: Array.isArray(parsed.topic_tags) ? parsed.topic_tags : [],
        model: GEMINI_MODEL
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("salesia-llm: unhandled error", err);
    return new Response(
      JSON.stringify({ error: "ai_service_error", fallback: true }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
