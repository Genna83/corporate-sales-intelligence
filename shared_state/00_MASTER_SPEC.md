# 00_MASTER_SPEC — Corporate Account Intelligence & Whitespace Radar

**Versione SSOT:** `2.0.0`  
**Versione Applicazione Target:** `3.0` (`Corporate Account Intelligence & Whitespace Radar`)  
**Stato:** `approvato`  
**Fonti Primarie:** `docs/OBIETTIVO_PIATTAFORMA.md`, `docs/SPECIFICHE_FUNZIONALI.md`

---

## 1. Visione ed Executive Summary

**Corporate Account Intelligence & Whitespace Radar** è una piattaforma B2B di *Sales & Account Intelligence* per il segmento Corporate, destinata a **Sales Manager / Direzione Commerciale** e **Key Account Manager (KAM)**.

La piattaforma colma il divario tra:
- **Dati oggettivi di sistema e Business Information:** fatturato aziendale, ACV attuale, potenziale stimato, Share of Wallet (SoW %), scadenze contrattuali, trigger di bisogno calcolati e indicatori economico-finanziari/ESG (`CGS`, `EBITDA`, `PFN`, `DSCR`, `ESGP`, `Innovation Score`).
- **Conoscenza qualitativa sul campo del KAM:** livello di ancoraggio relazionale (L1/L2/L3), qualità degli interlocutori (Sponsor/Pivot), pain reali, presenza di competitor e barriere interne.

L'obiettivo è trasformare la gestione commerciale da **reattiva e frammentata** (basata sulla comfort zone dell'interlocutore abituale) a **proattiva, data-driven e replicabile**, per difendere i ricavi ricorrenti e catturare sistematicamente lo *whitespace* inesplorato sui **6 Centri di Bisogno** aziendali.

### Criticità Business Risolte
1. **Fragilità relazionale nascosta sui grandi contratti:** presidio limitato a figure operative (L3) su contratti ad alto ACV, con rischio churn al rinnovo.
2. **Sottopenetrazione dei grandi clienti ("Sleeping Giants"):** aziende >100M € con SoW < 10–20% e alto potenziale scoperto.
3. **Effetto "Comfort Zone" (Pigrizia vs Muri Reali):** spazi vuoti non dovuti a rifiuto diretto ma a mancata esplorazione o mancato uso di Sponsor interni.
4. **Conoscenza di settore dispersa:** pain e leve vincenti per cluster ATECO non sistematizzati in battlecard e archetipi replicabili.

---

## 2. I 4 Pilastri Strategici

1. **Difesa dei Rinnovi (Churn Prevention):** identificare in anticipo account ad alto ACV o con scadenza < 6 mesi presidiati solo a livello L3 o bloccati da gatekeeper, evidenziando il *Valore a Rischio Churn (€)* e guidando manovre *Top-Down* verso L1/L2.
2. **Crescita Verticale (Upselling & Cross-selling):** incrociare i trigger oggettivi con la mappatura dei 6 Centri di Bisogno (*1. Credit & Risk*, *2. Sales & Marketing Growth*, *3. Compliance & AML*, *4. ESG & Filiera*, *5. Debt Collection & NPL*, *6. Finanza Agevolata*) per attivare *Low-Hanging Upsell*, *Warm Cross-Sell* (via Sponsor/Pivot) e *Competitor Displacement*.
3. **Crescita Orizzontale (Similarity & Archetype Engine):** classificare gli account in **6 Archetipi Strategici**, individuare i **Top Account Gemelli** con spiegazione trasparente dei driver (*"Perché è simile"*) tramite motore ibrido (`similarity.ts` + batch notturno `similarity-batch.yml`), e aggregare i pain per Cluster ATECO in *Battlecard di Settore*.
4. **Disciplina Commerciale sul Paniere "25 Top Account" (Regola 10 + 10 + 5):** focalizzare l'energia dei KAM su *Top 10 Revenue*, *Top 10 Scadenze < 6 Mesi* e *Top 5 Sleeping Giants* all'interno del portafoglio reale.

---

## 3. Stack Tecnologico Reale (App v3.0)

| Layer | Tecnologia | Configurazione & Note |
| :--- | :--- | :--- |
| **Build & Bundler** | **Vite 5** (`^5.4.11`) | Sorgenti modulari in `apps/radar/src/`, build di produzione in `apps/radar/dist/` |
| **UI Framework** | **React 18** (`^18.3.1`) + **TypeScript** (`^5.6.3`) | Componenti tipizzati, custom hooks (`useRadarStore`, `useTheme`), code splitting |
| **Styling & Tema** | **Tailwind CSS compilato** (`^3.4.15`) + PostCSS | Palette custom `radar-*`, supporto Dark/Light Mode con **Dark Mode predefinita** (`class="dark"` su `<html>`), foglio dedicato `@media print` |
| **Data Visualization** | Componenti React SVG/Canvas dedicati | Grafici nativi responsive (`BubbleMatrix`, `PresidioChart`) con cap performance e tooltip interattivi |
| **Iconografia** | `lucide-react` (`^0.460.0`) | Icone vettoriali tree-shaken |
| **Tipografia** | Google Fonts | `Inter` (UI) e `JetBrains Mono` (valori monetari, P.IVA, percentuali, date) |
| **Testing** | **Vitest** (`^2.1.9`) | Suite unit/integration in `apps/radar/src/engine/__tests__/engine.test.ts` (`npm test`) |
| **AI & Edge Runtime** | **Supabase Edge Function `salesia-llm`** | Modello **`gemini-3.5-flash-lite`** via `GEMINI_API_KEY` (auto-deploy `.github/workflows/deploy-supabase.yml`), zero chiavi/configurazioni LLM in UI |
| **CI/CD & Hosting** | **GitHub Pages** + **Google Cloud Run** | Deploy automatico su GitHub Pages (`.github/workflows/deploy-pages.yml`) e container Nginx su Cloud Run (`Dockerfile`, `cloudbuild.yaml`) |

---

## 4. Persistenza, Dataset Reale & Similarity Engine

- **Master DB (`Supabase`):** il database cloud **Supabase** (`Corporate-Sales-Intelligence`, ref `joozsepyztpjmibwgyyb`, URL `https://joozsepyztpjmibwgyyb.supabase.co`, headers `apikey` + `Authorization: Bearer`) è la **Single Source of Truth persistente** per:
  - `accounts`: **1.428 aziende reali** (anagrafica, ACV, potenziale, scadenza, note strategiche, `BusinessInfo` con `CGS`, `EBITDA`, `PFN`, `DSCR`, `ESGP`, `Innovation Score`);
  - `need_centers`: **8.568 Need Center** (6 per ciascuno dei 1.428 account, `position` `1..6`, `data_scadenza_azione` `null` se vuota);
  - `kpi_snapshots`: serie storica degli snapshot KPI di portafoglio (`snapshot_date`, metriche aggregate);
  - `salesia_interactions`: log persistente delle interazioni dell'assistente **Salesia** (`verbatim_text`, `detected_is_verbatim`, `encoded_patch`, `assistant_reply`, `account_id`, `need_center_id`, `confidence`, `applied`), mostrato anche nella `Account Timeline` di `AccountDetail`.
- **Paginazione PostgREST (`supabaseClient.ts`):** il fetch iniziale da Supabase esegue paginazione automatica a blocchi `limit=1000` (`offset=0, 1000, ...`) per caricare integralmente tutti i **1.428 account** e gli **8.568 Need Center** superando il limite di 1.000 righe per chiamata di PostgREST.
- **Local Cache Mirror (`localStorage`, `< 5MB`):**
  - `radar_intelligence_accounts_v2` e `radar_intelligence_snapshots_v1`: mirror di cache locale per boot istantaneo e resilienza offline.
  - **Ottimizzazione Quota `< 5MB` (`store.ts`):** prima di serializzare `radar_intelligence_accounts_v2` in `localStorage`, viene eseguito lo *strip* del sotto-oggetto `businessInfo` (`accounts.map(({ businessInfo: _bi, ...rest }) => rest)`), così da restare ampiamente sotto il limite browser di 5MB anche con 1.428+ account; al caricamento, `businessInfo` viene re-idratato dal dataset locale (`BUSINESS_INFO_BY_ID`) e dal sync Supabase.
- **Preferenza Tema:** chiave `radar_theme` (valori ammessi: `"dark"` | `"light"`, default `"dark"`).
- **Similarity & Archetype Engine:**
  - **Live Engine (`apps/radar/src/engine/similarity.ts`):** calcolo ibrido multi-dimensionale (Struttura & Settore, Profilo Finanziario & Rischio, Need & Whitespace, Relazione & Presidio) in `< 5ms` per l'account attivo, con classificazione nei 6 Archetipi e driver esplicativi (*"Perché è simile"*).
  - **Batch Notturno (`.github/workflows/similarity-batch.yml`):** esegue `node scripts/compute_similarity_batch.mjs` ogni notte (`02:00 UTC`) su tutti i 1.428+ account e aggiorna la cache precalcolata `apps/radar/public/similarityCache.json`.
- **Export / Import / Reset:** esportazione JSON (`Corporate_Account_Intelligence_YYYY-MM-DD.json`), importazione JSON validata e ripristino controllato con conferma utente.

---

## 5. Invarianti Architetturali & Definition of Done

1. **Smartphone-First & Desktop Responsive:** progettazione prioritaria per viewport mobile (`390x844`, `100dvh`, `BottomNav` a 5 tab con safe-area, touch target `>= 44px`, zero overflow orizzontale) e layout esteso per Desktop (`1440x900`) con `Sidebar` fissa e viste multi-colonna.
2. **Supabase Master + Offline Resilience:** il client comunica via REST/PostgREST ed Edge Function `salesia-llm` con Supabase Master e mantiene un mirror locale compatto (`< 5MB`) in `localStorage`.
3. **Zero Configurazioni Tecniche in UI:** nessuna API key, selettore di provider LLM o impostazione developer è esposta nell'interfaccia utente. Tutto l'AI routing avviene lato server tramite `salesia-llm` (`gemini-3.5-flash-lite`) con fallback deterministico locale silenzioso.
4. **Performance Cap su Dataset Reale (1.428+ account):** le liste e i grafici ad alta densità applicano cap deterministici (`Top 50` Portfolio Dashboard, `Top 60` Bubble Matrix, `Top 80` Account Selector, `Top 40` Quadranti/To-Do) per garantire fluidità su mobile e desktop.
5. **Integrità del Modello:** ogni `Account` contiene esattamente **6 `NeedCenter` fissi**; i campi di sistema dell'account e `systemTrigger` / `systemTriggerReason` sono *read-only* nella matrice operativa. I nomi storici di colonne Postgres sono isolati nel solo mapper DB (`supabaseClient.ts`).
6. **Leggibilità Executive & Stampa:** elevato contrasto in dark mode, codifica cromatica semantica coerente e layout print-ready (`@media print`) con navigazione nascosta.
7. **Regola Ferrea — Definition of Done (DoD):**
   > **Ogni modifica significativa al sistema DEVE aggiornare congiuntamente:**
   > 1. **Codice** (`apps/radar/src/**`, `supabase/functions/**`),
   > 2. **Test & Build** (`npm test`, `npx tsc --noEmit`, `npm run build`),
   > 3. **Documentazione SSOT** (`shared_state/**`, `docs/**`) + verifica `python3 shared_state/qa_audit.py --require-dist` = **100% PASS**.

---

## 6. Indice dei Documenti SSOT (`shared_state/`)

| Percorso | Stato | Scopo |
| :--- | :--- | :--- |
| `shared_state/00_MASTER_SPEC.md` | `done` | Documento maestro (v2.0.0 / App v3.0): visione, stack, persistenza, invarianti e DoD |
| `shared_state/GOVERNANCE.md` | `done` | Governance ufficiale del sistema multi-agente: ruolo Coordinator, Zero Pezze Correttive, Ownership Map e Documentazione Sacra |
| `shared_state/schemas/ticket_schema.json` | `done` | JSON Schema per i ticket di coordinamento nelle inbox degli agenti |
| `shared_state/schemas/account_schema.json` | `done` | JSON Schema formale di `Account`, `NeedCenter`, `Battlecard` ed enum ammessi |
| `shared_state/rules/kpi_formulas.md` | `done` | Formule deterministiche, rounding, edge-case e fallback per KPI, SoW, relScore e grafici |
| `shared_state/rules/diagnosis_rules.md` | `done` | Albero decisionale prioritario `computeRowDiagnosis`, `generateStrategicAdvisorPoints` e validazioni |
| `shared_state/rules/salesia_contract.md` | `done` | Contratto assistente Salesia AI (`gemini-3.5-flash-lite` via `salesia-llm`, subsetting `<= 20`, Voice Verbatim, `salesia_interactions`) |
| `shared_state/rules/similarity_engine.md` | `done` | Specifica SSOT per Similarity & Archetype Engine (4 dimensioni, 6 archetipi, formula ibrida, explainability, batch notturno) |
| `shared_state/ui/ui_contract.md` | `done` | Contratto Design System React/Tailwind (`radar-*`), Smartphone-First (`390x844`), `BottomNav`, Drawer, 5 viste e `@media print` |
| `shared_state/qa_audit.py` | `done` | Script di verifica statica/strutturale di conformità SSOT su sorgenti e `apps/radar/dist/index.html` |
| `shared_state/wbs/WBS_v1.0.json` .. `WBS_v1.4.json` | `done` | Grafi WBS storici delle milestone di progetto |
| `shared_state/board.md` | `done` | Registro cronologico operativo dei passaggi di stato fino a `WBS-32` |
