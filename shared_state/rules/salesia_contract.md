# Salesia AI Assistant Contract — SSOT (`v2.1.0`)

**App Target:** Corporate Account Intelligence & Whitespace Radar (`v3.0`)  
**Edge Function:** `supabase/functions/salesia-llm/index.ts` (`gemini-3.5-flash-lite`)  
**Tabelle Supabase:** `salesia_interactions` + `support_tickets` + `support_ticket_events` + `need_centers` + `accounts`  
**Migration:** `supabase/migrations/003_support_tickets_analytics.sql`

---

## 1. Architettura AI Server-Side & Zero Configurazione UI

- **Modello Unico Server-Side:** Salesia utilizza **`gemini-3.5-flash-lite`** invocato esclusivamente tramite la **Supabase Edge Function `salesia-llm`** (deploy automatico via `.github/workflows/deploy-supabase.yml`, secret `GEMINI_API_KEY` lato Supabase).
- **Rimozione Totale Impostazioni LLM dalla UI:** nessuna API key, selettore di provider/modello, endpoint o pannello tecnico (`radar_salesia_llm_config`) è presente o esposto nell'interfaccia utente. Il KAM interagisce direttamente con Salesia senza configurazioni.
- **Fallback Deterministico Silenzioso:** se la Edge Function non è raggiungibile, restituisce errore (es. `503 missing_gemini_api_key`) o timeout, il client (`apps/radar/src/engine/salesia.ts`) esegue automaticamente e silenziosamente il fallback sul motore deterministico locale (`classifySalesiaIntent`, `detectSupportIntent`, `extractSupportTicket`, `extractSalesiaUpdate`, `generateSalesiaChatReply`).

---

## 2. Subsetting Intelligente (`<= 20` Account) & `similarityContext`

Per rispettare i limiti di payload/latenza e massimizzare la qualità del contesto su un portafoglio reale di **1.428+ account**, `callSalesiaEdgeFunction` in `salesia.ts` costruisce un **subset intelligente di massimo 20 account** (`<= 20`):
1. **Account Selezionato (`selectedAccountId`):** sempre incluso con priorità massima se presente.
2. **Account Menzionati nel Messaggio:** match testuale su `accountName` / token distintivi rispetto all'input del KAM.
3. **Top Account Prioritari per Rilevanza:** ordinamento per priorità operativa (rinnovi `< 90g` / `< 180g`, ACV elevato, `isTop25`, trigger attivi) fino al tetto massimo di **20 account**.
4. **Iniezione `similarityContext`:** per l'account selezionato (`selectedAccountId`), il client calcola live `findSimilarAccounts(selectedAcc, allAccounts, 3)` e invia nel payload `similarityContext: { accountId, accountName, archetype, topMatches }` (con `targetAccountName`, `similarityPct`, `isSuccessModel`, `drivers`, `topDrivers`, `winningPlaybook`).
5. **Istruzione System Prompt (`salesia-llm`):** quando `similarityContext` è presente, Salesia spiega sempre al KAM **l'archetipo strategico dell'account** e **il perché della similarità con gli account gemelli**, suggerendo leve concrete tratte dai `winningPlaybook` dei gemelli L1/L2 di successo.

---

## 3. Modalità Operative (3 Intent) & Voice Verbatim (`it-IT`)

**Salesia** classifica ogni messaggio del KAM in uno dei **3 intent** (`intent: "verbatim" | "chat" | "support"`, mantenendo `detected_is_verbatim: boolean` per retrocompatibilità):

1. **`verbatim` (Resoconto / Nota sul Campo & Voice Verbatim):**
   - **Input Testuale o Vocale:** il KAM può digitare o dettare note sul campo tramite **Voice Verbatim (`it-IT`)** integrato in `SalesiaCopilot.tsx` (Web Speech API `SpeechRecognition` / `webkitSpeechRecognition`, `lang = "it-IT"`).
   - **Estrazione Strutturata & Rilevamento Nuovo Account:** estrae i campi `NeedCenter` conformi a `account_schema.json` (o segnala `is_new_account: true` + `proposed_account_name` se l'azienda citata non esiste in portafoglio).
   - **Card Verbatim Editabile:** la UI mostra una card di riepilogo con `confidence` in cui il KAM può rifinire/modificare ogni campo estratto prima di confermare con 1 click `"Applica su Matrice"`.

2. **`chat` (Chat Strategica / Q&A / Pre-Call Brief & Email Executive):**
   - Risponde a domande di portafoglio, richieste di coaching, generazione di **Pre-Call Brief** o **Email Executive** (attivabili anche con bottoni 1-click da `AccountDetail`), formattando l'output con **formatter Markdown** dedicato.
   - **Meta-domande esplicative & `chatHistory`:** per domande sul comportamento di Salesia o richieste di chiarimento (es. *"Come mai non hai generato un'evolutiva?"*), utilizza il contesto della conversazione (`chatHistory`) per fornire una risposta `assistant_reply` in italiano business chiaro e trasparente (spiegando come aprire un'evolutiva o invitando a descrivere il miglioramento), evitando qualsiasi gergo tecnico interno (prompt, regex, codici enum).

3. **`support` (Segnalazione Bug / Richiesta Evolutiva):**
   - Attivato quando il KAM segnala un bug/anomalia UI o dati (es. *"non riesco a ricercare per partita iva"*, *"errore"*, *"non funziona"*) oppure propone un'evolutiva/miglioria azionabile (es. *"vorrei esportare..."*, *"aggiungere..."*).
   - `salesia-llm` (o il fallback locale `detectSupportIntent` / `extractSupportTicket`) classifica automaticamente `ticket_type` (`"bug" | "enhancement"`), `ticket_severity` (`"low" | "medium" | "high" | "critical"`), `ticket_area` (`"search" | "ui_mobile" | "salesia" | "data_sync" | "radar" | "other"`), `ticket_title`, `ticket_description` e `topic_tags`, formulando titolo e descrizione chiari e contestuali (mai un titolo grezzo con la sola meta-domanda).
   - `assistant_reply` conferma la presa in carico e la classificazione (Bug vs Evolutiva) rimandando al tab **Segnalazioni**, dove viene creato il `SupportTicket` (`TKT-...`) in stato `open`, evitando di esporre al KAM codici enum tecnici interni (es. `ui_mobile`, `data_sync`).

4. **Regole Vincolanti di Disambiguazione (`verbatim` vs `support` vs `chat`):**
   - **Zero falsi positivi `verbatim`:** richieste tecniche, navigazionali, di supporto, segnalazioni bug/evolutive o meta-domande su Salesia non devono **mai** produrre `intent: "verbatim"` né agganciare `account_id` (né in `salesia-llm/index.ts` né nel fallback `apps/radar/src/engine/salesia.ts`).
   - **Invariante `extraction: null`:** quando `intent !== "verbatim"` (`"chat"` o `"support"`), il payload deve mantenere obbligatoriamente `detected_is_verbatim: false` e `extraction: null` per impedire patch o creazioni account non intenzionali.
   - **Sicurezza pattern matching:** nel fallback deterministico (`detectSupportIntent`, `classifySalesiaIntent`), le regole di disambiguazione devono precedere i match su parole chiave generiche (es. meta-domande esplicative vs segnalazioni azionabili) ed evitare regex con backtracking complesso (rischio ReDoS).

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

## 5. Persistenza `salesia_interactions`, Telemetria Analytics & `Account Timeline`

1. **Log Automatico su `salesia_interactions`:** ogni interazione Salesia (`verbatim`, `chat` o `support`, inclusa l'applicazione della patch su `need_centers`) viene registrata automaticamente su Supabase nella tabella `salesia_interactions` (`verbatim_text`, `detected_is_verbatim`, `encoded_patch`, `assistant_reply`, `account_id`, `need_center_id`, `confidence`, `applied`, `created_at`).
2. **Colonne di Telemetria Analytics (`003_support_tickets_analytics.sql`):**
   - `intent_type` (`text default 'chat'`): `'verbatim' | 'chat' | 'support'`.
   - `response_time_ms` (`int`): latenza end-to-end della risposta Salesia in millisecondi.
   - `model_used` (`text`): modello usato (es. `gemini-3.5-flash-lite` o `local-deterministic-fallback`).
   - `feedback_rating` (`smallint`): valutazione rapida del KAM (`1` = 👍, `-1` = 👎).
   - `topic_tags` (`jsonb default '[]'::jsonb`): array di tag tematici estratti dal messaggio.
   - *(Retrocompatibilità schema)*: il client può inoltre salvare questi metadati in `encoded_patch._telemetry` per garantire funzionamento trasparente anche prima dell'applicazione della migration SQL.
3. **Visualizzazione in `AccountDetail` (`Account Timeline`):** le interazioni associate all'`account_id` corrente vengono sincronizzate e renderizzate nella sezione **`Timeline & Note dal Campo`** di `AccountDetail.tsx`, offrendo al KAM lo storico cronologico completo delle note dal campo e dei brief generati per il cliente.
4. **Merge Non Distruttivo & Resilienza Offline:** solo i campi non-null vengono applicati al `NeedCenter` target (`data_scadenza_azione: null` se vuoto); in caso di assenza di rete, lo stato resta salvato nel mirror `localStorage` (`< 5MB` senza `businessInfo`).

---

## 6. Support Ticket Management & Macchina a Stati (`support_tickets` / `support_ticket_events`)

1. **Creazione Automatica da Chat (`intent === "support"`):**
   - Campi `support_tickets`: `id`, `ticket_code` (`TKT-...`), `type` (`'bug' | 'enhancement'`), `severity` (`'low' | 'medium' | 'high' | 'critical'`), `area` (`'search' | 'ui_mobile' | 'salesia' | 'data_sync' | 'radar' | 'other'`), `title`, `description`, `source_message`, `status` (default `'open'`), `l2_feedback`, `resolution_action`, `created_by` (default `'KAM'`), `created_at`, `updated_at`.
   - **Validazione Enum Lato Client (`processSalesiaMessage`):** prima del salvataggio su `support_tickets`, `apps/radar/src/engine/salesia.ts` deve validare esplicitamente `ticket_type` (`'bug' | 'enhancement'`, fallback `'bug'`/`'enhancement'` dal classificatore locale), `ticket_severity` (`'low' | 'medium' | 'high' | 'critical'`, fallback `'medium'`) e `ticket_area` (`'search' | 'ui_mobile' | 'salesia' | 'data_sync' | 'radar' | 'other'`, fallback `'other'`) contro le allowlist ammesse, impedendo valori arbitrari provenienti da output LLM.
   - Audit trail su `support_ticket_events`: `id`, `ticket_id` (FK cascade), `from_status`, `to_status`, `actor`, `note`, `created_at`.
2. **Macchina a Stati (`open -> triaged -> in_progress -> resolved | wont_fix`):**
   - `open` → `triaged` | `in_progress` | `wont_fix`
   - `triaged` → `in_progress` | `resolved` | `wont_fix`
   - `in_progress` → `resolved` | `wont_fix`
   - `resolved` / `wont_fix` → stati terminali (`[]`, salvo eventuale riapertura controllata verso `open` se prevista lato client).
   - Ogni transizione aggiorna `status`, `updated_at` (e opzionalmente `l2_feedback`, `resolution_action`) su `support_tickets` e registra un evento immutabile su `support_ticket_events`.
3. **Accesso Triage Read-Only per Gate Preventivo (`gate-tickets-read` Edge Function):**
   - **Motivazione Architetturale & Security:** poiché il repository GitHub è **pubblico** (`PUBLIC`), l'esecuzione di query `SELECT` tramite GitHub Action (`workflow_dispatch`) esporrebbe i payload dei ticket nei log `stdout` pubblici o negli artifact (oltre a usare `SUPABASE_ACCESS_TOKEN` con privilegi DDL completi). La lettura per il Coordinator avviene quindi esclusivamente tramite la Edge Function dedicata `supabase/functions/gate-tickets-read/index.ts` (deployata con `--no-verify-jwt` isolato in `.github/workflows/deploy-supabase.yml`, mantenendo `salesia-llm` con verifica JWT gateway attiva).
   - **Invariante RLS:** la RLS `admin`-only (`supabase/migrations/005_admin_only_rls.sql`) su `support_tickets` e `support_ticket_events` resta invariata; `anon` non ha alcun accesso.
   - **Contratto HTTP & Hardening:**
     - Metodo: solo `GET` (`OPTIONS` per CORS su `ALLOWED_ORIGINS`; `405` su altri metodi), header `Cache-Control: no-store`.
     - Autenticazione fail-closed (via header, mai query string): **o** `x-gate-token` confrontato in constant-time (SHA-256) con `GATE_TICKETS_TOKEN` (min 32 caratteri, `503` se assente/corto), **oppure** `Authorization: Bearer <jwt>` con `app_metadata.role === "admin"`.
     - Query param opzionali: `status` (allowlist `open,triaged,in_progress,resolved,wont_fix`, default `open,triaged`) e `limit` (`1..100`, default `50`).
     - Esecuzione server-side tramite `SUPABASE_SERVICE_ROLE_KEY` limitata a `SELECT` con colonne esplicite su `support_tickets` e `support_ticket_events` (solo per i `ticket_id` restituiti).
   - **Provisioning Secret:** impostare `GATE_TICKETS_TOKEN` nei Supabase Secrets (`supabase secrets set GATE_TICKETS_TOKEN=<random-32+-chars> --project-ref joozsepyztpjmibwgyyb`), mai nel repository o nei log CI.

