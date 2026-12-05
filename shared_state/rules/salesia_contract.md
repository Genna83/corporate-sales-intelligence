# Salesia AI Assistant Contract — SSOT (`v1.3.0`)

**App Target:** Corporate Account Intelligence & Whitespace Radar (`v2.9`)  
**Tabella Supabase:** `salesia_interactions` + aggiornamento `need_centers`

---

## 1. Ruolo e Modalità Operative

**Salesia** è l'assistente AI integrato nel drawer laterale della piattaforma. Opera in due modalità distinte determinate automaticamente dall'input dell'utente (`classifySalesiaIntent(inputText)`):

1. **`verbatim` (Resoconto / Nota sul Campo):**
   - **Trigger:** il testo descrive un'interazione con un cliente, un meeting, una telefonata, un aggiornamento su un referente, un competitor, un pain o una prossima azione (es. presenza di nome cliente/account o parole chiave operative come *"ho parlato con"*, *"meeting"*, *"call"*, *"riferisce"*, *"usa Cribis/D&B"*, *"bloccato"*, *"sponsor"*, *"prossima azione"*, *"scadenza"*, *"CSRD"*, *"AML"*, *"NPL"*, *"ESG"*, ecc.).
   - **Comportamento:** estrae i campi strutturati per aggiornare la matrice `NeedCenter` dell'account identificato, mostra un riepilogo strutturato con `confidence` e consente applicazione immediata o conferma 1-click, registrando l'interazione in `salesia_interactions` e aggiornando `need_centers` su Supabase Master (e mirror locale).

2. **`chat` (Chat Strategica / Q&A Portafoglio):**
   - **Trigger:** domande esplorative, richieste di sintesi portafoglio, consigli tattici, confronti tra account/KAM o script di vendita (es. *"quali account sono a rischio churn?"*, *"dammi il pitch per Manifattura Export"*, *"chi ha uno sponsor?"*).
   - **Comportamento:** risponde leggendo lo stato corrente del portafoglio filtrato/completo, KPI, `computeRowDiagnosis` e `battlecards`, senza modificare i `need_centers`. L'interazione è comunque registrabile in `salesia_interactions` con `intent: "chat"`.

---

## 2. Schema di Estrazione Verbatim (`extractSalesiaUpdate`)

Quando `intent === "verbatim"`, il parser/estrattore restituisce un oggetto strutturato conforme agli enum di `shared_state/schemas/account_schema.json`:

| Campo | Tipo / Enum | Regole di Estrazione & Fallback |
| :--- | :--- | :--- |
| `account_id` | `string \| null` | Match case-insensitive su `accountName` (o token principali della ragione sociale) nel portafoglio; fallback su `selectedAccountId` se attivo in Tab 2. |
| `need_center_id` | `string \| null` | Match su uno dei 6 Centri di Bisogno (`1. Credit & Risk` .. `6. Finanza Agevolata`) tramite keyword di dominio (es. `credit/fidi/rischio` → 1, `sales/marketing/lead` → 2, `compliance/aml/kyc` → 3, `esg/csrd/filiera/sostenibilità` → 4, `debt/npl/recupero/crediti` → 5, `finanza agevolata/pnrr/bandi` → 6). |
| `ancoraggio` | `Ancoraggio \| null` | Enum esatto da `account_schema.json` (es. `C-Level`/`CFO`/`CEO`/`DG` → `"L1 Attivo (C-Level)"`; `Decision Maker`/`Direttore` → `"L2 Attivo (Decision Maker)"`; `bloccato`/`gatekeeper` → `"Solo L3 - Bloccati dal contatto"`; `rifiuto`/`no secco` → `"Vuoto - Rifiuto Diretto"`). `null` se non rilevato. |
| `qualitaPivot` | `QualitaPivot \| null` | Enum esatto (es. `sponsor`/`pivot`/`alleato` → `"⭐ Sponsor / Pivot"`; `ricettivo`/`neutrale` → `"Neutrale / Ricettivo"`; `freddo`/`transazionale` → `"Transazionale / Freddo"`; `ostile` → `"Ostile / Sponsor Competitor"`). `null` se non rilevato. |
| `statoNeed` | `StatoNeed \| null` | Enum esatto (es. `urgenza`/`progetto aperto` → `"1. Progetto Aperto / Urgenza"`; `latente` → `"2. Pain Latente"`; `assente` → `"3. Need Assente"`). `null` se non rilevato. |
| `painSpecifico` | `string \| null` | Sintesi del pain emerso dal verbatim (o `null` se assente). |
| `presidioAttuale` | `PresidioAttuale \| null` | Enum esatto (es. `Cribis`/`D&B`/`competitor` → `"Competitor"`; `Excel`/`in-house`/`interno` → `"In-House / Excel"`; `Proprietario avanzato` → `"Proprietario - Avanzato"`; `Proprietario base` → `"Proprietario - Base/Parziale"`). `null` se non rilevato. |
| `barrieraLeva` | `string \| null` | Nome referente, competitor o leva/blocco estratto dal testo (es. `"Cribis"`, `"CFO Mario Bianchi"`). |
| `tipoMossa` | `TipoMossa \| null` | Enum esatto (`DIFESA`, `UPSELLING`, `CROSS-SELLING`, `DISPLACEMENT`, `In Pausa`). `null` se non rilevato. |
| `prossimaAzione` | `string \| null` | Azione operativa estratta (es. `"Inviare proposta upgrade API"`). `null` se assente. |
| `dataScadenzaAzione` | `string \| null` | Data in formato `YYYY-MM-DD` se presente nel testo (o relativa tipo *"tra 7 giorni"* / *"entro fine mese"*). `null` se non specificata. |
| `confidence` | `number` (`0.0–1.0`) | Punteggio deterministico basato su: `account_id` trovato (`+0.35`), `need_center_id` trovato (`+0.30`), almeno 1 campo operativo estratto (`+0.25`), almeno 2+ campi operativi (`+0.10`), clamped `[0, 1]`. |

---

## 3. Allineamento Colonne Postgres & Persistenza Supabase

1. **Headers & Auth:** chiamate PostgREST con header `apikey: <publishable_key>` e `Authorization: Bearer <anon_jwt_or_publishable_key>`.
2. **Allineamento esatto colonne Postgres:**
   - `need_centers`: include `position` (intero `1..6` corrispondente all'ordine canonico dei 6 Centri di Bisogno); `data_scadenza_azione` deve essere inviato come `null` (mai stringa vuota `""`) quando non valorizzato.
   - `kpi_snapshots`: usa `snapshot_date` (`YYYY-MM-DD`) oltre ai campi numerici KPI.
   - `salesia_interactions`: usa le colonne esatte `verbatim_text`, `detected_is_verbatim` (`boolean`), `encoded_patch` (`jsonb`), `assistant_reply` (`text`), `account_id`, `need_center_id`, `confidence`, `applied`.
3. **Merge non distruttivo:** solo i campi estratti **non null** e validati rispetto a `account_schema.json` vengono applicati alla riga `NeedCenter` target (`account_id` + `need_center_id`). I campi `null` preservano il valore esistente.
4. **Aggiornamento `need_centers` su Supabase Master:** quando un aggiornamento `verbatim` viene applicato, il client aggiorna la riga corrispondente in `need_centers` su Supabase Master (patch sui campi modificati, con `data_scadenza_azione: null` se vuoto) e aggiorna sincronicamente il mirror locale (`radar_intelligence_accounts_v2`), ricalcolando diagnosi (`computeRowDiagnosis`), AI Strategic Advisor, KPI, badge e grafici.
5. **Resilienza Offline:** se la chiamata a Supabase fallisce per assenza di rete, l'aggiornamento viene comunque applicato al mirror locale (`localStorage`) con stato badge `Offline Mirror`.

---

## 4. Motore LLM Basico (`radar_salesia_llm_config`)

Salesia supporta opzionalmente un **Motore LLM Basico** configurabile lato client e salvato in `localStorage` sotto la chiave `radar_salesia_llm_config`:

- **Schema Configurazione:**
  ```json
  {
    "provider": "local",
    "apiKey": "",
    "model": "",
    "endpoint": ""
  }
  ```
  - `provider` ammessi: `"gemini"` | `"openai"` | `"groq"` | `"custom"` | `"local"` (default `"local"`).
  - `apiKey`: chiave opzionale lato client (mai hardcoded nei sorgenti).
  - `model` / `endpoint`: opzionali (con default di provider per `gemini`, `openai`, `groq`, e URL custom per `"custom"`).
- **Prompt JSON Strutturato & Fallback Automatico:**
  1. Se `provider !== "local"` e `apiKey` è valorizzata, Salesia invia un prompt di sistema con il contesto portafoglio (lista account/id e i 6 Centri di Bisogno + enum esatti di `account_schema.json`) chiedendo una risposta JSON rigorosa (`{ detected_is_verbatim, account_id, need_center_id, ancoraggio, qualitaPivot, statoNeed, painSpecifico, presidioAttuale, barrieraLeva, tipoMossa, prossimaAzione, dataScadenzaAzione, confidence, assistant_reply }`).
  2. **Fallback Deterministico Obbligatorio:** se `provider === "local"`, se `apiKey` è assente, se la richiesta HTTP fallisce/timeout, oppure se il JSON restituito dall'LLM non è valido o non rispetta lo schema, Salesia esegue **automaticamente** il fallback trasparente sul motore deterministico locale (`classifySalesiaIntent`, `extractSalesiaUpdate`, `generateSalesiaChatReply`).
