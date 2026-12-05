# Salesia AI Assistant Contract — SSOT (`v2.0.0`)

**App Target:** Corporate Account Intelligence & Whitespace Radar (`v3.0`)  
**Edge Function:** `supabase/functions/salesia-llm/index.ts` (`gemini-3.5-flash-lite`)  
**Tabelle Supabase:** `salesia_interactions` + `need_centers` + `accounts`

---

## 1. Architettura AI Server-Side & Zero Configurazione UI

- **Modello Unico Server-Side:** Salesia utilizza **`gemini-3.5-flash-lite`** invocato esclusivamente tramite la **Supabase Edge Function `salesia-llm`** (deploy automatico via `.github/workflows/deploy-supabase.yml`, secret `GEMINI_API_KEY` lato Supabase).
- **Rimozione Totale Impostazioni LLM dalla UI:** nessuna API key, selettore di provider/modello, endpoint o pannello tecnico (`radar_salesia_llm_config`) è presente o esposto nell'interfaccia utente. Il KAM interagisce direttamente con Salesia senza configurazioni.
- **Fallback Deterministico Silenzioso:** se la Edge Function non è raggiungibile, restituisce errore (es. `503 missing_gemini_api_key`) o timeout, il client (`apps/radar/src/engine/salesia.ts`) esegue automaticamente e silenziosamente il fallback sul motore deterministico locale (`classifySalesiaIntent`, `extractSalesiaUpdate`, `generateSalesiaChatReply`).

---

## 2. Subsetting Intelligente (`<= 20` Account) & `similarityContext`

Per rispettare i limiti di payload/latenza e massimizzare la qualità del contesto su un portafoglio reale di **1.428+ account**, `callSalesiaEdgeFunction` in `salesia.ts` costruisce un **subset intelligente di massimo 20 account** (`<= 20`):
1. **Account Selezionato (`selectedAccountId`):** sempre incluso con priorità massima se presente.
2. **Account Menzionati nel Messaggio:** match testuale su `accountName` / token distintivi rispetto all'input del KAM.
3. **Top Account Prioritari per Rilevanza:** ordinamento per priorità operativa (rinnovi `< 90g` / `< 180g`, ACV elevato, `isTop25`, trigger attivi) fino al tetto massimo di **20 account**.
4. **Iniezione `similarityContext`:** per l'account selezionato (`selectedAccountId`), il client calcola live `findSimilarAccounts(selectedAcc, allAccounts, 3)` e invia nel payload `similarityContext: { accountId, accountName, archetype, topMatches }` (con `targetAccountName`, `similarityPct`, `isSuccessModel`, `drivers`, `topDrivers`, `winningPlaybook`).
5. **Istruzione System Prompt (`salesia-llm`):** quando `similarityContext` è presente, Salesia spiega sempre al KAM **l'archetipo strategico dell'account** e **il perché della similarità con gli account gemelli**, suggerendo leve concrete tratte dai `winningPlaybook` dei gemelli L1/L2 di successo.

---

## 3. Modalità Operative & Voice Verbatim (`it-IT`)

**Salesia** opera in due modalità determinate dall'intento del messaggio:

1. **`verbatim` (Resoconto / Nota sul Campo & Voice Verbatim):**
   - **Input Testuale o Vocale:** il KAM può digitare o dettare note sul campo tramite **Voice Verbatim (`it-IT`)** integrato in `SalesiaCopilot.tsx` (Web Speech API `SpeechRecognition` / `webkitSpeechRecognition`, `lang = "it-IT"`).
   - **Estrazione Strutturata & Rilevamento Nuovo Account:** estrae i campi `NeedCenter` conformi a `account_schema.json` (o segnala `is_new_account: true` + `proposed_account_name` se l'azienda citata non esiste in portafoglio).
   - **Card Verbatim Editabile:** la UI mostra una card di riepilogo con `confidence` in cui il KAM può rifinire/modificare ogni campo estratto prima di confermare con 1 click `"Applica su Matrice & Supabase"`.

2. **`chat` (Chat Strategica / Q&A / Pre-Call Brief & Email Executive):**
   - Risponde a domande di portafoglio, richieste di coaching, generazione di **Pre-Call Brief** o **Email Executive** (attivabili anche con bottoni 1-click da `AccountDetail`), formattando l'output con **formatter Markdown** dedicato.

---

## 4. Schema di Estrazione Verbatim (`extractSalesiaUpdate`)

| Campo | Tipo / Enum | Regole di Estrazione & Fallback |
| :--- | :--- | :--- |
| `account_id` | `string \| null` | Match case-insensitive su `accountName` (o token distintivi); se l'azienda citata non è in portafoglio imposta `account_id: null`, `is_new_account: true`, `proposed_account_name`. Fallback su `selectedAccountId` solo se nessuna azienda è nominata. |
| `need_center_id` | `string \| null` | Match su uno dei 6 Centri di Bisogno (`1. Credit & Risk` .. `6. Finanza Agevolata`). |
| `ancoraggio` | `Ancoraggio \| null` | Enum esatto da `account_schema.json`. `null` se non rilevato. |
| `qualitaPivot` | `QualitaPivot \| null` | Enum esatto da `account_schema.json`. `null` se non rilevato. |
| `statoNeed` | `StatoNeed \| null` | Enum esatto da `account_schema.json`. `null` se non rilevato. |
| `painSpecifico` | `string \| null` | Sintesi del pain emerso dal verbatim (o `null`). |
| `presidioAttuale` | `PresidioAttuale \| null` | Enum esatto (`Proprietario - Avanzato`, `Proprietario - Base/Parziale`, `Competitor`, `In-House / Excel`, `Scoperto`, `Ignoto`). |
| `barrieraLeva` | `string \| null` | Nome referente, competitor o leva/blocco estratto dal testo. |
| `tipoMossa` | `TipoMossa \| null` | Enum esatto (`DIFESA`, `UPSELLING`, `CROSS-SELLING`, `DISPLACEMENT`, `In Pausa`). |
| `prossimaAzione` | `string \| null` | Azione operativa estratta. |
| `dataScadenzaAzione` | `string \| null` | Data `YYYY-MM-DD` (o `null` se non specificata). |
| `confidence` | `number` (`0.0–1.0`) | Punteggio di confidenza dell'estrazione. |

---

## 5. Persistenza `salesia_interactions` & `Account Timeline`

1. **Log Automatico su `salesia_interactions`:** ogni interazione Salesia (`verbatim` o `chat`, inclusa l'applicazione della patch su `need_centers`) viene registrata automaticamente su Supabase nella tabella `salesia_interactions` (`verbatim_text`, `detected_is_verbatim`, `encoded_patch`, `assistant_reply`, `account_id`, `need_center_id`, `confidence`, `applied`, `created_at`).
2. **Visualizzazione in `AccountDetail` (`Account Timeline`):** le interazioni associate all'`account_id` corrente vengono sincronizzate e renderizzate nella sezione **`Timeline & Note dal Campo`** di `AccountDetail.tsx`, offrendo al KAM lo storico cronologico completo delle note dal campo e dei brief generati per il cliente.
3. **Merge Non Distruttivo & Resilienza Offline:** solo i campi non-null vengono applicati al `NeedCenter` target (`data_scadenza_azione: null` se vuoto); in caso di assenza di rete, lo stato resta salvato nel mirror `localStorage` (`< 5MB` senza `businessInfo`).
