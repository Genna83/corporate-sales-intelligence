# Report Requisiti & Intento Business (`req_critic`) — WBS-26 & WBS-27

**Esito:** **PASS**  
**Data:** 2026-12-05  
**Target verificati:** `apps/radar/src/ui/views.js`, `apps/radar/src/ui/app.js`, `apps/radar/src/engine/salesia.js`, `apps/radar/dist/index.html`, `supabase/functions/salesia-llm/index.ts`

---

## 1. Verifica Requisiti WBS-26 (Zero impostazioni LLM + Motore `gemini-2.5-flash-lite` lato sistema)

| Requisito | Esito | Evidenze |
| --- | --- | --- |
| **Zero impostazioni tecniche/LLM esposte in UI** (nessun selettore provider, nessuna API key, nessun pannello `⚙️ Motore LLM Basico`, nessun `cerved_salesia_llm_config` / `#salesia-llm-settings`) | **PASS** | Ricerca su `apps/radar/src/**/*` e `apps/radar/dist/index.html`: 0 occorrenze di `cerved_salesia_llm_config`, `#salesia-llm-settings`, `Motore LLM`, `apiKey`, `openrouter`, `anthropic`, `openai`. Header Drawer Salesia pulito (`Salesia AI` + badge `Gemini Flash-Lite`). |
| **Motore Gemini leggero (`gemini-2.5-flash-lite`) configurato lato sistema (`salesia-llm`) con fallback silenzioso** | **PASS** | `apps/radar/src/engine/salesia.js` (`L530-L590`) punta a `${SUPABASE_CONFIG.url}/functions/v1/salesia-llm` con fallback silenzioso su `runLocalSalesia(...)`. `supabase/functions/salesia-llm/index.ts` (`L9`, `L17`) usa `GEMINI_MODEL = "gemini-2.5-flash-lite"` e `GEMINI_API_KEY` lato server. |

---

## 2. Verifica Requisiti WBS-27 (Fix Verbatim Aziende Nuove, Card Editabile, Tono Naturale & Q&A Azionabile)

| Requisito | Esito | Evidenze |
| --- | --- | --- |
| **Zero fallback silenzioso su `accounts[0]` + Gestione aziende nuove (`isNewAccountCandidate`)** | **PASS** | In `apps/radar/src/engine/salesia.js` (`L35-L104`, `L185-L205`), `findMatchingAccount` estrae il nome azienda esplicito (`extractMentionedCompanyName`) e, se assente in portafoglio (es. `Verdi Gioiello SpA`), restituisce `account_id: null`, `isNewAccountCandidate: true`, `proposedAccountName`. In `views.js` (`L1270-L1273`) e `app.js` (`L514-L560`) è presente il pulsante **`+ Crea "<Azienda>" e Applica`** oltre al dropdown di selezione account. |
| **Copertura completa 6 Centri di Bisogno, ruoli L2 e `prossimaAzione`** | **PASS** | `detectNeedCenterName` (`salesia.js`, `L106-L146`) copre tutti i 6 Need Center inclusi `collection`/`cashflow` per `5. Debt Collection & NPL`; `L217-L221` riconosce `Direttore vendite`, `Direttore commerciale`, `Head of sales`, ecc.; `L311-L319` estrae `prossimaAzione` da `proposto ...`. |
| **Card di estrazione editabile inline & Tono naturale da Copilot** | **PASS** | `views.js` (`L1190-L1248`) rende editabili inline Account, Centro di Bisogno, Ancoraggio e Stato Need tramite `updatePendingSalesiaField`. `buildNaturalVerbatimReply` (`salesia.js`, `L561-L573`) usa un tono naturale da Copilot (rimosso il testo robotico `"con confidence..."`). |
| **Q&A Strategico utile al KAM & allineamento Edge Function** | **PASS** | `generateSalesiaChatReply` (`salesia.js`, `L414-L528`) risponde a priorità operative (`chi chiamare oggi`), brief su account nominato, churn risk, analisi competitor, sponsor e pitch battlecard. `supabase/functions/salesia-llm/index.ts` (`L48-L50`) istruisce `gemini-2.5-flash-lite` a gestire `is_new_account` e `proposed_account_name`. |

---

## 3. Verdetto Finale

**APPROVATO.** Sia WBS-26 che WBS-27 rispettano fedelmente i requisiti dell'utente finale (KAM / Direzione Commerciale): nessuna impostazione tecnica esposta, motore `gemini-2.5-flash-lite` lato sistema con fallback trasparente, gestione corretta di aziende nuove senza falsi match sul primo account, card editabile inline, tono naturale e Q&A azionabile.
