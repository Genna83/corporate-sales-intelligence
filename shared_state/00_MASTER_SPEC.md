# 00_MASTER_SPEC — Corporate Account Intelligence & Whitespace Radar

**Versione SSOT:** `1.3.0`  
**Versione Applicazione Target:** `2.9` (`Segmento Corporate — Radar`)  
**Stato:** `approvato`  
**Fonti Primarie:** `docs/OBIETTIVO_PIATTAFORMA.md`, `docs/SPECIFICHE_FUNZIONALI.md`

---

## 1. Visione ed Executive Summary

**Corporate Account Intelligence & Whitespace Radar** è una piattaforma B2B di *Sales & Account Intelligence* per il segmento Corporate, destinata a **Sales Manager / Direzione Commerciale** e **Key Account Manager (KAM)**.

La piattaforma colma il divario tra:
- **Dati oggettivi di sistema:** fatturato aziendale, ACV attuale, potenziale stimato, Share of Wallet (SoW %), scadenze contrattuali e trigger di bisogno calcolati.
- **Conoscenza qualitativa sul campo del KAM:** livello di ancoraggio relazionale (L1/L2/L3), qualità degli interlocutori (Sponsor/Pivot), pain reali, presenza di competitor e barriere interne.

L'obiettivo è trasformare la gestione commerciale da **reattiva e frammentata** (basata sulla comfort zone dell'interlocutore abituale) a **proattiva, data-driven e replicabile**, per difendere i ricavi ricorrenti e catturare sistematicamente lo *whitespace* inesplorato sui **6 Centri di Bisogno** aziendali.

### Criticità Business Risolte
1. **Fragilità relazionale nascosta sui grandi contratti:** presidio limitato a figure operative (L3) su contratti ad alto ACV, con rischio churn al rinnovo.
2. **Sottopenetrazione dei grandi clienti ("Sleeping Giants"):** aziende >100M € con SoW < 10–20% e alto potenziale scoperto.
3. **Effetto "Comfort Zone" (Pigrizia vs Muri Reali):** spazi vuoti non dovuti a rifiuto diretto ma a mancata esplorazione o mancato uso di Sponsor interni.
4. **Conoscenza di settore dispersa:** pain e leve vincenti per cluster ATECO non sistematizzati in battlecard replicabili.

---

## 2. I 4 Pilastri Strategici

1. **Difesa dei Rinnovi (Churn Prevention):** identificare in anticipo account ad alto ACV o con scadenza < 6 mesi presidiati solo a livello L3 o bloccati da gatekeeper, evidenziando il *Valore a Rischio Churn (€)* e guidando manovre *Top-Down* verso L1/L2.
2. **Crescita Verticale (Upselling & Cross-selling):** incrociare i trigger oggettivi con la mappatura dei 6 Centri di Bisogno (*1. Credit & Risk*, *2. Sales & Marketing Growth*, *3. Compliance & AML*, *4. ESG & Filiera*, *5. Debt Collection & NPL*, *6. Finanza Agevolata*) per attivare *Low-Hanging Upsell*, *Warm Cross-Sell* (via Sponsor/Pivot) e *Competitor Displacement*.
3. **Crescita Orizzontale (Similarity Engine):** aggregare i pain sul campo per Cluster ATECO in *Battlecard di Settore* (decisore tipico, SoW benchmark, pain critici reali, script validato) e individuare account gemelli su cui replicare l'approccio.
4. **Disciplina Commerciale sul Paniere "25 Top Account" (Regola 10 + 10 + 5):** focalizzare l'energia dei KAM su *Top 10 Revenue*, *Top 10 Scadenze < 6 Mesi* e *Top 5 Sleeping Giants*.

---

## 3. Stack Tecnologico Esatto (v2.6)

| Layer | Tecnologia | Configurazione & Note |
| :--- | :--- | :--- |
| **Markup & Struttura** | HTML5 semantico | Single-file standalone output |
| **Styling & Tema** | Tailwind CSS (CDN) | Palette custom `radar-*`, supporto Dark/Light Mode con **Dark Mode predefinita** (`class="dark"` su `<html>`), foglio dedicato `@media print` |
| **Data Visualization** | Chart.js `4.4.1` (CDN) | 4 grafici interattivi in Tab 1 con aggiornamento dinamico al cambio tema |
| **Iconografia** | Lucide Icons (CDN) | Rendering icone UI |
| **Tipografia** | Google Fonts | `Inter` (UI) e `JetBrains Mono` (valori monetari, P.IVA, percentuali, date) |
| **Logica Applicativa** | Vanilla JavaScript (`ES6+`) | Nessun framework runtime, nessun bundler JS richiesto a runtime |

---

## 4. Persistenza Dati (Supabase Master + Local Mirror)

- **Master DB (`Supabase`):** il database cloud **Supabase** (`Corporate-Sales-Intelligence`, ref `joozsepyztpjmibwgyyb`, URL `https://joozsepyztpjmibwgyyb.supabase.co`, publishable key `sb_publishable_U4Xiu5KV9fTzzP97dsHQWg_rgkBI-Vj`, headers `apikey` + `Authorization: Bearer`) è la **Single Source of Truth persistente** per:
  - `accounts`: anagrafica, ACV, potenziale, scadenza e note strategiche;
  - `need_centers`: i 6 Centri di Bisogno per account (`position` `1..6`, `data_scadenza_azione` `null` se vuota);
  - `kpi_snapshots`: serie storica degli snapshot KPI di portafoglio (`snapshot_date`, metriche aggregate);
  - `salesia_interactions`: log delle interazioni dell'assistente **Salesia** (`verbatim_text`, `detected_is_verbatim`, `encoded_patch`, `assistant_reply`).
- **Local Cache Mirror & Config (`localStorage`):**
  - `radar_intelligence_accounts_v2` e `radar_intelligence_snapshots_v1`: mirror di cache locale per boot istantaneo e resilienza offline.
  - `radar_salesia_llm_config`: configurazione opzionale lato client per il **Motore LLM Basico** di Salesia (`gemini` | `openai` | `groq` | `custom` | `local`, default `local`).
- **Preferenza Tema:** chiave `radar_theme` (valori ammessi: `"dark"` | `"light"`, default `"dark"`).
- **Bootstrap Iniziale:** all'avvio l'app legge dal mirror locale per rendering immediato, quindi sincronizza in modo asincrono da Supabase Master (`accounts`, `need_centers`, `kpi_snapshots`). Se sia Supabase che il mirror locale risultano vuoti, carica il dataset dimostrativo di **8 account B2B italiani** e lo persiste.
- **Export / Import / Reset:** esportazione JSON (`Corporate_Account_Intelligence_YYYY-MM-DD.json`), importazione JSON validata con aggiornamento immediato del portafoglio (e sync verso Supabase Master) e ripristino controllato con conferma utente al dataset demo iniziale.

---

## 5. Invarianti Architetturali (v2.6)

1. **Single-File Standalone:** il deliverable finale di distribuzione è un unico file HTML autosufficiente in `apps/radar/dist/index.html`, generato da `apps/radar/build.py` a partire dai sorgenti modulari in `apps/radar/src/`.
2. **Supabase Master + Offline Resilience:** nessun backend applicativo custom da deployare; il client comunica direttamente via REST/PostgREST con Supabase Master e mantiene un mirror locale in `localStorage` per operare anche offline.
3. **Resilienza Offline dopo CDN:** dopo il caricamento iniziale delle librerie CDN (Tailwind, Chart.js 4.4.1, Lucide, Google Fonts), l'intera applicazione resta operativa anche in assenza di rete tramite il mirror locale.
4. **Reattività Sincrona:** ogni variazione su filtri globali, matrice operativa, To-Do list o creazione account ricalcola sincronicamente stato, diagnosi di riga (`computeRowDiagnosis`), AI Strategic Advisor (`generateStrategicAdvisorPoints`), KPI, badge della sidebar e grafici Chart.js senza ricaricamento pagina.
5. **Integrità del Modello:** ogni `Account` contiene esattamente **6 `NeedCenter` fissi**; i campi di sistema dell'account e `systemTrigger` / `systemTriggerReason` sono *read-only* nella matrice operativa.
6. **Leggibilità Executive & Stampa:** elevato contrasto in dark mode, codifica cromatica semantica coerente (Rosso = Rischio/Difesa, Azzurro = Upsell/Proprietario, Verde = Warm Cross-Sell/Sleeping Giant, Viola = Competitor, Ambra = Warning/In-House) e layout print-ready (`@media print`) con sidebar nascosta.

---

## 6. Indice dei Documenti SSOT (`shared_state/`)

| Percorso | Stato | Scopo |
| :--- | :--- | :--- |
| `shared_state/00_MASTER_SPEC.md` | `done` | Documento maestro: visione, stack, persistenza, invarianti e indice SSOT |
| `shared_state/schemas/ticket_schema.json` | `done` | JSON Schema per i ticket di coordinamento nelle inbox degli agenti |
| `shared_state/schemas/account_schema.json` | `done` | JSON Schema formale di `Account`, `NeedCenter`, `Battlecard` ed enum ammessi |
| `shared_state/rules/kpi_formulas.md` | `done` | Formule deterministiche, rounding, edge-case e fallback per KPI, SoW, relScore e grafici |
| `shared_state/rules/diagnosis_rules.md` | `done` | Albero decisionale prioritario `computeRowDiagnosis`, `generateStrategicAdvisorPoints` e validazioni |
| `shared_state/rules/salesia_contract.md` | `done` | Contratto assistente Salesia AI (verbatim vs chat, estrazione campi, sync Supabase) |
| `shared_state/rules/similarity_engine.md` | `done` | Specifica SSOT per Similarity & Archetype Engine (4 dimensioni, 6 archetipi, formula ibrida, explainability, architettura 2 livelli + schema Postgres) |
| `shared_state/ui/ui_contract.md` | `done` | Contratto layout, Sidebar, Global Filter Bar, 4 Tab, Modale, Drawer Salesia, Toast e `@media print` |
| `shared_state/qa_audit.py` | `done` | Script di verifica statica/strutturale di conformità SSOT su sorgenti e `dist/index.html` |
| `shared_state/wbs/WBS_v1.0.json` | `done` | Grafo WBS v1.0 con dipendenze, owner e stati |
| `shared_state/wbs/WBS_v1.1.json` | `done` | Grafo WBS v1.1 (App v2.7) con dipendenze, owner e stati |
| `shared_state/wbs/WBS_v1.2.json` | `done` | Grafo WBS v1.2 (App v2.8: Supabase Master + Salesia AI) |
| `shared_state/wbs/WBS_v1.3.json` | `attivo` | Grafo WBS v1.3 (App v2.9: Postgres alignment + Salesia LLM) |
| `shared_state/board.md` | `attivo` | Campanello operativo di tracciamento passaggi ticket |
