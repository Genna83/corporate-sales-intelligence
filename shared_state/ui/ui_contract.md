# UI/UX Contract — SSOT (`v1.2.0`)

**App Target:** Cerved Account Intelligence & Whitespace Radar (`v2.8`)  
**Fonti:** `docs/SPECIFICHE_FUNZIONALI.md` (§1, §4, §5, §6, §7) e `shared_state/00_MASTER_SPEC.md`

---

## 1. Stack Tecnologico, CDN & Tema

- **HTML5 semantico**, single-file standalone output (`apps/radar/dist/index.html`).
- **Tailwind CSS** (CDN) con configurazione custom `cerved-*` e `darkMode: 'class'`.
  - **Default:** Dark Mode attiva su `<html lang="it" class="dark">` (se `localStorage.getItem("cerved_theme") !== "light"`).
- **Chart.js `4.4.1`** (CDN: `https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js`).
- **Lucide Icons** (CDN).
- **Google Fonts:** `Inter` (UI) e `JetBrains Mono` (valori monetari, P.IVA, percentuali, date).
- **Persistenza:**
  - **Master DB:** Supabase (`Corporate-Sales-Intelligence`, tabelle `accounts`, `need_centers`, `kpi_snapshots`, `salesia_interactions`).
  - **Local Mirror (`localStorage`):** `cerved_intelligence_accounts_v2` e `cerved_intelligence_snapshots_v1` (cache locale e resilienza offline).
  - Preferenza tema: `localStorage` chiave `cerved_theme` (`"dark"` | `"light"`).
- **Codifica Cromatica Semantica:**
  - **Rosso (`danger`):** Rischio Churn / Difesa / Scaduto
  - **Azzurro (`info`/`success`):** Upsell / Cerved / Azione commerciale
  - **Verde (`emerald`):** Warm Cross-Sell / Sleeping Giant / Sponsor
  - **Viola (`purple`):** Competitor / Displacement
  - **Ambra (`warning`):** Gatekeeper / In-House / Validazione `"Chi ha detto no?"`

---

## 2. Layout Principale

Struttura flex/grid desktop-first (`min-h-screen`):
1. **Sidebar Laterale Sinistra** (fissa, larghezza ~260–280px, nascosta in `@media print` con `print:hidden`):
   - **Header Brand:** logo iconico Cerved (`C`), titolo **"Segmento Corporate"** con badge `Radar` e sottotitolo *"Account Intelligence B2B"*.
   - **Widget "Metodo 25 Top Account (10+10+5)":** mostra in tempo reale i 3 contatori su tutto il database: `Revenue`, `<6 Mesi`, `Sleeping`.
   - **Menu di Navigazione (4 Tab):**
     1. `1. Executive Radar & BI`
     2. `2. Matrice Operativa KAM` (badge numero account filtrati)
     3. `3. Radar Opportunità & Rischi` (badge rosso totale `CHURN_RISK` + `GATEKEEPER`)
     4. `4. To-Do List & Similarity` (badge verde totale azioni aperte non in pausa)
   - **Area Utility in basso:**
     - Indicatore stato DB: badge **Supabase Master** (`Supabase Master • Synced` verde, `Syncing...` azzurro, `Offline Mirror` ambra) con pulsante rapido di risincronizzazione manuale se necessario.
     - Pulsante **Toggle Tema Chiaro/Scuro** (`toggleDarkMode()`) — aggiorna `<html>`, `localStorage`, e re-renderizza i 4 grafici Chart.js con palette aggiornata.
     - Pulsante **Ripristina Dati** (`confirmResetData()`) — richiede conferma (`confirm(...)`) prima di ripristinare gli 8 account demo e mostrare toast.
     - Pulsante **Esporta JSON** (`exportDataJSON()`) — scarica `Cerved_Account_Intelligence_YYYY-MM-DD.json` e mostra toast.
     - Pulsante **Importa JSON** (`importDataJSON()`) — apre selettore file `.json`, valida la struttura degli account (array non vuoto con `id`, `accountName`, `needCenters.length === 6`), aggiorna `cerved_intelligence_accounts_v2`, ricalcola tutta la UI e mostra toast di conferma (o errore se file non valido).
     - Pulsante **Salva Snapshot** (`saveSnapshot()`) — salva lo stato corrente dei KPI in `cerved_intelligence_snapshots_v1`, aggiorna i badge `Δ` in Tab 1 e mostra toast.

2. **Area Principale Destra:**
   - **Global Filter Bar (Header Superiore, `print:hidden`):**
     - Ricerca testuale live (`accountName`, `piva`, `citta`, case-insensitive)
     - Filtro KAM: `Tutti i KAM` | `Marco Rossi` | `Laura Bianchi` | `Giuseppe Verdi`
     - Filtro Paniere: `Tutti i Panieri` | `Top 10 Revenue` | `Scadenza < 6 Mesi` | `Sleeping Giant`
     - Filtro Cluster: `Tutti i Settori` | 6 Cluster ATECO
     - Azioni rapide a destra:
       - Pulsante **Nuovo Account** (apre Modale Nuovo Account)
       - Pulsante **Stampa / Salva PDF** (`window.print()`)
   - **Contenitore Viste (4 Tab):** mostra solo il tab attivo.

---

## 3. Specifiche dei 4 Tab

### 3.1 Tab 1 — Executive Radar & BI Dashboard
- **Sezione A — 4 KPI Cards** (griglia `grid-cols-1 md:grid-cols-2 xl:grid-cols-4`):
  1. `ACV Gestito vs Potenziale` + `Share of Wallet Medio (%)` + progress bar + badge `Δ` vs ultimo snapshot (se presente).
  2. `Valore a Rischio Churn (€)` — mostra **Account Risk** (`churnRiskValue` € e `churnRiskCount` account senza L1/L2) in evidenza, e **Line Risk** (`lineRiskValue` € e `lineRiskCount` account protetti da L1/L2 altrove) come sottoriga distinta + badge `Δ`.
  3. `Pipeline Whitespace (€)` (vincolata al residuo reale per account) + conteggio totale `Alert 🔥` attivi + badge `Δ`.
  4. `Inesplorato vs Rifiuto (Indice di Comfort Zone)` (`%` + confronto numerico `Inesplorati` vs `Rifiuti Reali`) + badge `Δ`.
- **Sezione B — 4 Grafici Interattivi Chart.js 4.4.1** (griglia `grid-cols-1 lg:grid-cols-2`, altezza canvas controllata, responsive):
  1. `Presidio dei 6 Centri di Bisogno` (Stacked Bar Chart, 5 serie impilate).
  2. `Matrice Share of Wallet vs Solidità Relazionale` (Bubble Chart: X `0–100%`, Y `1–10`, raggio proporzionale ACV, colori Verde/Rosso/Ambra/Azzurro, tooltip dettagliato).
  3. `Analisi "Spazi Vuoti" per KAM` (Grouped Bar Chart: 3 KAM × 3 metriche).
  4. `Shadow Market Share` (Doughnut Chart: 4 fette).

### 3.2 Tab 2 — Matrice Operativa KAM (Account Coverage Workspace)
- **Split-view (`grid` / `flex`):**
  - **Colonna Sinistra — Selettore Account:** lista scrollabile degli account filtrati. Ogni card mostra: Ragione Sociale, icona stella dorata (`⭐`) se presente almeno uno `⭐ Sponsor / Pivot`, badge Paniere colorato, KAM assegnato, ACV, SoW % e barra di avanzamento SoW.
  - **Area Destra — Scheda Intelligente e Matrice:**
    - **Header Account:** Ragione Sociale, P.IVA (`JetBrains Mono`), Cluster ATECO, città, dipendenti, KAM, e 4 card riepilogative (`Fatturato`, `ACV Cerved`, `Share of Wallet %`, `Scadenza Contratto`).
    - **Box AI Strategic Advisor:** renderizza le card generate da `generateStrategicAdvisorPoints(account)`.
    - **Pulsante esplicito `"Salva Variazioni"`:** salva in `localStorage` e mostra toast `success` (oltre al salvataggio automatico `onchange` su ogni controllo).
    - **Tabella Interattiva dei 6 Centri di Bisogno (10 colonne):**
      1. `Centro di Bisogno & Trigger` (badge `ALTO POTENZIALE` + `systemTriggerReason`, oppure `Standard`, read-only)
      2. `1. Ancoraggio Relazionale` (`<select>`, con messaggio `"Chi ha detto no?"` sotto il selettore se `Vuoto - Rifiuto Diretto` e `barrieraLeva` vuota)
      3. `2. Qualità / Pivot` (`<select>`)
      4. `3. Stato Need` (`<select>`)
      5. `4. Pain Specifico` (`<textarea>`)
      6. `5. Presidio Attuale` (`<select>`)
      7. `6. Barriera / Leva` (`<input type="text">`, classe `border-amber-500` se validazione attiva)
      8. `7A. Tipo Mossa` (`<select>`)
      9. `7B. Prossima Azione` (`<input type="text">` + `<input type="date">`)
      10. `Diagnosi Auto` (badge semantico da `computeRowDiagnosis` + tooltip `advice`)

### 3.3 Tab 3 — Radar Opportunità & Minacce (I 4 Quadranti Azionabili)
- Griglia a **4 colonne verticali scrollabili** (`grid-cols-1 md:grid-cols-2 xl:grid-cols-4`) con contatore in testata. Ogni card mostra il **badge urgenza/scadenza** calcolato con `daysToRenewal(acc, todayISO)` (Rosso se scaduto o `<= 90g`, Ambra se `91–180g`, Neutro se `> 180g`):
  1. `1. Difesa / Churn Risk` (Rosso) — pulsante `"Risolvi →"`
  2. `2. Upsell Veloce` (Azzurro) — pulsante `"Proponi Upgrade →"`
  3. `3. Warm Cross-Sell` (Verde) — indica Pivot/Sponsor interno + pulsante `"Apri Tavolo →"`
  4. `4. Competitor Switch` (Viola) — mostra barriera/competitor + scadenza + pulsante `"Attacca →"`
- Tutti i pulsanti chiamano `jumpToAccount(accountId)` che seleziona l'account e attiva il Tab 2.

### 3.4 Tab 4 — To-Do List Trimestrale & Similarity Engine
- **Sezione A — Piano d'Azione Operativo Trimestrale (To-Do List KAM):**
  - Righe con `tipoMossa !== "⏸️ In Pausa / Non prioritario"`, ordinate cronologicamente crescente per `dataScadenzaAzione`.
  - Filtri dedicati: selettore Tipologia di Mossa (`Tutte le Mosse`, `Solo Difesa`, `Solo Upselling`, `Solo Cross-Selling`, `Solo Displacement`) + toggle `"Mostra solo aperte"` / `"Mostra tutte (anche completate)"`.
  - Riga: checkbox `Fatto` (aggiorna `completata`, salva in `localStorage`, applica `opacity-50`), badge rosso `"Scaduto!"` se `!completata && dataScadenzaAzione < todayISO`, pulsante `jumpToAccount`.
- **Sezione B — Similarity Engine & Battlecard di Settore:**
  - Selettore **Cluster Focus** sui 6 Cluster ATECO.
  - **Sector Battlecard:**
    - Header: numero account nel cluster, `SoW Benchmark`, `Decisore Tipico`.
    - Colonna 1 — *Pain Critici Rilevati sul Campo*: `painDominante` + fino a 3 `painSpecifico` reali non vuoti dagli account del cluster.
    - Colonna 2 — *Account Gemelli su cui Replicare*: elenco account del cluster con KAM, fatturato, SoW % e link `"Apri Scheda →"` (`jumpToAccount`).
    - Colonna 3 — *Script Telefonico / Email Validato*: `scriptValidato` + pulsante `"Copia Pitch"` (`navigator.clipboard.writeText` con fallback e toast).

---

## 4. Modale "Nuovo Account", Toast e `@media print`

### 4.1 Modale "Nuovo Account"
- Campi obbligatori: `Ragione Sociale`, `Partita IVA`, `KAM Assegnato`, `Cluster Settore (ATECO)`, `Paniere Strategico`, `ACV Attuale Cerved (€)`, `Potenziale Stimato Cerved (€)`.
- Campi opzionali: `Fatturato Azienda` (default `"50M €"`), `Scadenza Contratto` (default `"2027-01-31"`).
- Conferma: crea account con i 6 NeedCenter pre-inizializzati (vedi `kpi_formulas.md` §4.3), inserisce in testa (`unshift`), salva in `localStorage`, aggiorna UI, chiude modale, apre Tab 2 sull'account creato e mostra toast.

### 4.2 Notifiche Toast
- Posizione fissa in basso a destra (`bottom-4 right-4 z-50`), tipi `success` | `error` | `info`, auto-chiusura dopo `3500ms`.

### 4.3 Foglio di Stampa (`@media print`)
- Nasconde Sidebar, Global Filter Bar, Drawer Salesia AI e pulsanti non rilevanti in stampa (`.no-print` / `print:hidden`).
- Espande l'area principale a larghezza piena (`width: 100%`, margini puliti) e forza colori leggibili su sfondo chiaro (`background: #ffffff; color: #0f172a`) con `break-inside: avoid` su card e grafici.

---

## 5. Drawer Chat `Salesia AI` (`v2.8`)

- **Accesso:** pulsante dedicato `"Salesia AI"` nella Global Filter Bar (o FAB in basso a destra, nascosto in stampa `print:hidden`) che apre/chiude un drawer laterale destro (`w-96` / `max-w-full`, `z-40`).
- **Contenuto del Drawer:**
  1. **Header:** titolo `"Salesia AI"`, sottotitolo `"Account Intelligence Copilot"`, stato sync Supabase e pulsante chiusura.
  2. **Feed Messaggi:** cronologia conversazione con distinzione visiva tra messaggi utente e risposte Salesia.
  3. **Preview Estrazione Verbatim:** quando `intent === "verbatim"`, mostra una card compatta con:
     - `Account` e `Centro di Bisogno` rilevati (o selettore rapido se ambigui)
     - Badge `Confidence` (`%`)
     - Pill dei campi estratti (`ancoraggio`, `qualitaPivot`, `statoNeed`, `presidioAttuale`, `barrieraLeva`, `tipoMossa`, `prossimaAzione`, `dataScadenzaAzione`)
     - Pulsante `"Applica su Matrice & Supabase"` (applica al `NeedCenter`, salva su Supabase `need_centers` + `salesia_interactions`, aggiorna mirror e UI con toast).
  4. **Input Bar:** textarea con invio su `Enter` (Shift+Enter a capo) e suggerimenti rapidi (es. 1 esempio verbatim + 1 domanda strategica).
