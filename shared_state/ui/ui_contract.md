# UI/UX Contract — SSOT (`v2.1.0`)

**App Target:** Corporate Account Intelligence & Whitespace Radar (`v3.0`)  
**Fonti:** `docs/SPECIFICHE_FUNZIONALI.md` e `shared_state/00_MASTER_SPEC.md` (`v2.0.0`)

---

## 1. Design System React/Tailwind, Build & Tema

- **Stack UI:** **React 18 + TypeScript + Tailwind CSS compilato** (build Vite 5 in `apps/radar/dist/`), icone `lucide-react`.
- **Palette & Dark Mode:** configurazione custom `radar-*` con `darkMode: 'class'`.
  - **Default:** Dark Mode attiva su `<html lang="it" class="dark">` (se `localStorage.getItem("radar_theme") !== "light"`).
- **Tipografia:** Google Fonts `Inter` (UI) e `JetBrains Mono` (`font-mono-num` per valori monetari, P.IVA, percentuali, date).
- **Persistenza & Cache Locale:**
  - **Master DB:** Supabase (`accounts`, `need_centers`, `kpi_snapshots`, `salesia_interactions`) con paginazione automatica `limit=1000` per caricare **1.428+ account** e **8.568+ Need Center**.
  - **Local Mirror (`localStorage`):** `radar_intelligence_accounts_v2` (con strip di `businessInfo` per restare `< 5MB`), `radar_intelligence_snapshots_v1`, `radar_theme` (`"dark"` | `"light"`).
- **Codifica Cromatica Semantica:**
  - **Rosso (`rose` / `danger`):** Rischio Churn / Difesa / Scaduto
  - **Azzurro (`sky` / `info`):** Upsell / Proprietario / Azione commerciale / Tab attivo
  - **Verde (`emerald`):** Warm Cross-Sell / Sleeping Giant / Sponsor / Modello L1/L2
  - **Viola (`purple`):** Competitor / Displacement
  - **Ambra (`amber` / `warning`):** Gatekeeper / In-House / Validazione `"Chi ha detto no?"`

---

## 2. Layout Smartphone-First (`390x844`) & Desktop (`1440x900`)

Struttura responsive con `min-h-[100dvh]`, zero overflow orizzontale e touch target minimi `>= 44px`:

1. **`BottomNav` (Mobile `< lg`, `fixed bottom-0 inset-x-0 z-30`, `no-print`):**
   - Barra fissa inferiore con supporto safe-area (`pb-[env(safe-area-inset-bottom)]`) e 5 tab (`grid-cols-5 h-16`):
     1. `Dashboard` (`executive`)
     2. `Account` (`account`, badge numerico con cap `99+`)
     3. `Radar` (`radar`, badge numerico azioni aperte con cap `99+`)
     4. `Salesia AI` (`salesia`)
     5. `Battlecard` (`battlecards`)
2. **`Sidebar` (Fissa su Desktop `lg+`, Drawer Slide-Over su Mobile `< lg`, `no-print`):**
   - **Header Brand:** logo `CR`, titolo **"Corporate Radar"**, sottotitolo *"Account Intelligence v3.0"*, pulsante chiusura (`X`) in modalità Drawer.
   - **Widget "Metodo 25 Top Account (10+10+5)":** contatori live su tutto il portafoglio (`Revenue`, `<6 Mesi`, `Sleeping`).
   - **Menu di Navigazione (5 Viste):** `Executive Radar`, `Account & Matrice`, `Radar & To-Do`, `Salesia Copilot`, `Battlecards`.
   - **Area Utility:** badge stato sync **Supabase Master**, pulsante **Nuovo Account**, **Toggle Tema Chiaro/Scuro**, **Ripristina Dati**.
3. **`Header` (`#global-filter-bar`, sticky top, `no-print`):**
   - **Mobile:** pulsante hamburger (`Menu`), titolo vista attiva, filtro KAM sintetico, toggle pannello strumenti mobile.
   - **Global Search Bar Unificata & Autocomplete:** unica barra di ricerca dell'app (su `accountName`, `piva`, `citta`, `clusterAteco`, `atecoDesc`, `gruppo`, `provincia` tramite helper centralizzato `matchesAccountSearch`, matching testuale semplice senza `new RegExp(userInput)` né `dangerouslySetInnerHTML`) con pulsante clear (`X`). Il dropdown autocomplete consente il **salto diretto ad `AccountDetail`** con 1 click/tap **senza intrappolare `AccountDetail` su 1 solo record filtrato** (disaccoppiamento del filtro di salto rispetto all'elenco di navigazione). Il filtro `searchQuery` agisce su `ExecutiveDashboard`, `OpportunityRadar`, `Sidebar` e `BottomNav`, ma **non** restringe mai il portafoglio completo passato a `SalesiaCopilot`.
   - **Filtri & Azioni:** selettore `Filtro KAM`, **Salva Snapshot**, **Esporta JSON**, **Importa JSON**, **Toggle Tema**, **Stampa / Salva PDF** (`window.print()`).

---

## 3. Specifiche delle 5 Viste & Componenti Chiave

### 3.1 `ExecutiveDashboard` (Executive Radar & BI)
- **4 KPI Cards:** `ACV Gestito vs Potenziale` (SoW % + delta `Δ`), `Valore a Rischio Churn (€)` (Account Risk vs Line Risk + `Δ`), `Pipeline Whitespace (€)` (+ `Alert 🔥` + `Δ`), `Indice di Comfort Zone` (`Inesplorato vs Rifiuto` + `Δ`).
- **Grafici Interattivi:** `PresidioChart` (presidio sui 6 Centri di Bisogno) e `BubbleMatrix` (SoW % vs Solidità Relazionale, **cap performance `Top 60`** punti per leggibilità).
- **Tabella Portafoglio Top Account:** **cap performance `Top 50`** (`PORTFOLIO_DISPLAY_LIMIT = 50`) con messaggio guida all'uso della ricerca globale per filtrare i 1.428+ account.

### 3.2 `AccountDetail` (Scheda Account & Matrice 6 Centri di Bisogno)
- **Selettore Account:**
  - **Mobile (`< lg`):** rimozione sia della tendina `<select>` sia del carosello a pillole orizzontali (oltre all'assenza di barre di ricerca locali duplicate), affidando la selezione e il cambio account alla **Ricerca Globale + Autocomplete di `Header.tsx`** (e ai salti diretti da `ExecutiveDashboard`, `OpportunityRadar` e Account Gemelli) su tutti i **1.428+ account**.
  - **Desktop (`lg+`):** mantenimento della lista laterale (`aside`) con selettore rapido **`Top 80`** (`MAX_VISIBLE_ACCOUNTS = 80`) alimentato dal portafoglio senza intrappolamento su un solo record dopo il salto da autocomplete `Header`.
- **Header Account & Azioni 1-Click (tutti i breakpoint `< lg` e `lg+`):** intestazione dell'account attivo **sempre visibile** sia su Mobile sia su Desktop (`accountName` senza troncamento rigido su Mobile, `KAM`, `clusterAteco`, `fatturatoAzienda`), zero overflow orizzontale su `390x844`, P.IVA (`JetBrains Mono`), città, dipendenti, 4 metriche (`Fatturato`, `ACV Attuale`, `Share of Wallet %`, `Scadenza Contratto`) e due bottoni 1-click (`min-h-[44px]` su Mobile):
  - **Pre-Call Brief** (apre `SalesiaCopilot` in `Account-Scoped Mode` con prompt precompilato sull'account)
  - **Email Executive** (apre `SalesiaCopilot` in `Account-Scoped Mode` con generazione bozza email executive data-driven)
- **Pannello `Business Information` (collassabile/espandibile):** espone indicatori economico-finanziari e di rischio da dataset reale (`CGS`, `EBITDA`, `PFN`, `DSCR`, `PFN/EBITDA`, `Patrimonio Netto`, `Innovation Score`, `ESGP Score`, `Eventi Negativi`, `Gruppo`, `Titolare Effettivo`, `ATECO`).
- **Box `AI Strategic Advisor`:** raccomandazioni generate sincronicamente da `generateStrategicAdvisorPoints(account)`.
- **Card `Archetipo Strategico & Account Gemelli ("Perché è simile")`:**
  - Calcolo live (`useMemo` `< 5ms`) tramite `findSimilarAccounts(account, accounts, 4)`.
  - **Card Archetipo:** badge colorato con `archetype.label`, `Confidence %` e `archetype.strategySummary`.
  - **Lista Top 4 Account Gemelli:** nome azienda cliccabile (`onSelectAccount`), `similarityPct%`, badge verde `Modello L1/L2` se `isSuccessModel`, **driver esplicativi** (`topDrivers` / `drivers` con asse, peso e motivazione umana) e box compatto `Playbook replicabile` se presente `winningPlaybook`.
- **Matrice 6 Centri di Bisogno (Responsive Dual-Mode):**
  - **Smartphone (`< md`):** **Card Mobile** verticali dedicate per ciascuno dei 6 Centri di Bisogno, con badge trigger, selettori full-width (`min-h-[44px]`), validazione `"Chi ha detto no?"` e badge diagnosi.
  - **Desktop (`md+`):** tabella interattiva completa a 10 colonne.
- **`Account Timeline` (`Timeline & Note dal Campo`):** cronologia filtrata per `account_id` delle interazioni registrate in `salesia_interactions` (data/ora, badge `Verbatim`/`Chat`, testo nota e risposta Salesia; esclude chat generiche e ticket `support` senza account target).

### 3.3 `OpportunityRadar` (4 Quadranti & To-Do List)
- **4 Quadranti Azionabili:** `1. Difesa / Churn Risk`, `2. Upsell Veloce`, `3. Warm Cross-Sell`, `4. Competitor Switch` con badge urgenza `daysToRenewal` e pulsante di salto diretto all'account.
- **To-Do List Operativa:** azioni pianificate (`tipoMossa !== "⏸️ In Pausa / Non prioritario"`) ordinate per scadenza con checkbox completamento e filtro tipologia mossa.
- **Cap Performance:** entrambi i blocchi applicano **`Top 40`** (`QUADRANT_DISPLAY_LIMIT = 40`, `TODO_DISPLAY_LIMIT = 40`) mantenendo il conteggio totale reale nell'intestazione.

### 3.4 `SalesiaCopilot` (Assistente AI & Voice Verbatim)
- **Zero Impostazioni LLM in UI:** nessuna API key, nessun selettore provider o pannello tecnico esposto all'utente.
- **Modalità Portafoglio (default) & Full Portfolio Scope:** aprendo `Salesia AI` da `Sidebar`/`BottomNav`, il contesto parte disaccoppiato (`Tutto il Portafoglio`, nessun account agganciato implicitamente). `SalesiaCopilot` riceve sempre il portafoglio completo (`accounts`), mai ristretto da `searchQuery` dell'`Header`.
- **Context Pill Compatta (`Contesto: <Account> ×`) & Chip Contestuale:** quando un account è agganciato (es. ingresso da `AccountDetail` via `Pre-Call Brief` / `Email Executive` o riferimento esplicito), mostra sotto l'header una pill compatta `Contesto: <Nome Account> ×` con disattivazione in 1 click per tornare a `Tutto il Portafoglio` (zero overflow orizzontale su `390x844`, rendering JSX standard senza `dangerouslySetInnerHTML`). Il chip rapido `"Brief account selezionato"` è visibile **solo** quando il contesto account è attivo.
- **Voice Verbatim (`it-IT`):** pulsante microfono integrato basato su Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`, `lang = "it-IT"`) per dettare note dal campo direttamente nell'input bar.
- **Card Verbatim Editabile:** quando `detected_is_verbatim === true`, mostra una card compatta con campi modificabili manualmente prima della conferma (`account`, `needCenter`, `ancoraggio`, `qualitaPivot`, `statoNeed`, `presidioAttuale`, `barrieraLeva`, `tipoMossa`, `prossimaAzione`, `dataScadenzaAzione`), badge `Confidence %` e pulsante `"Applica su Matrice"`.
- **Formatter Markdown:** rendering pulito di grassetti, elenchi puntati, intestazioni e separatori nelle risposte strategiche di Salesia.

### 3.5 `BattlecardsView` (Battlecard di Settore)
- Selettore sui 6 Cluster ATECO con `SoW Benchmark`, `Decisore Tipico`, pain critici rilevati dal portafoglio, account gemelli e script validato con copia negli appunti.

---

## 4. Modale "Nuovo Account", Toast e `@media print`

- **Modale `AccountModal`:** creazione account con 6 Need Center pre-inizializzati, inserimento in testa, sync Supabase e apertura scheda.
- **Notifiche `ToastContainer`:** posizione fissa (`bottom-20 lg:bottom-4 right-4 z-50`) sopra la `BottomNav` mobile, auto-chiusura `3500ms`.
- **Foglio di Stampa (`@media print`):** nasconde `Sidebar`, `Header`, `BottomNav` e controlli `.no-print`, espande il contenuto a larghezza piena su sfondo bianco ad alto contrasto.
