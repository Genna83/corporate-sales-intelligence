# KPI Formulas & Calculations — SSOT (`v1.1.0`)

**App Target:** Cerved Account Intelligence & Whitespace Radar (`v2.7`)  
**Fonti:** `docs/SPECIFICHE_FUNZIONALI.md` (§2.1, §4.1, §5.1, §6.1) e `shared_state/00_MASTER_SPEC.md`

Ogni formula è deterministica, calcolata sul **portafoglio filtrato** (salvo dove esplicitamente indicato "sul database completo").

---

## 1. Metriche a Livello Singolo Account

### 1.1 Share of Wallet (`SoW %`)
- **Formula:**
  ```js
  const sowRaw = account.potenzialeStimatoCerved > 0
    ? (account.acvCervedAttuale / account.potenzialeStimatoCerved) * 100
    : 0;
  ```
- **Rounding / Display:** `Math.round(sowRaw)` per badge/barre/tooltip interi oppure `sowRaw.toFixed(1)` dove richiesto dettaglio decimale; clamp visivo barra di avanzamento in `[0, 100]`.
- **Fallback:** se `potenzialeStimatoCerved <= 0` → `0`.

### 1.2 Solidità Relazionale (`relScore`)
- **Intervallo:** `[1, 10]` (intero).
- **Algoritmo deterministico:**
  - Base iniziale: `let score = 4;`
  - `+3` se `account.needCenters.some(nc => nc.ancoraggio.startsWith("L1"))` (i.e. `"L1 Attivo (C-Level)"`)
  - `+2` se `account.needCenters.some(nc => nc.ancoraggio.startsWith("L2"))` (i.e. `"L2 Attivo (Decision Maker)"`)
  - `+2` se `account.needCenters.some(nc => nc.qualitaPivot === "⭐ Sponsor / Pivot")`
  - `-2` se `account.needCenters.some(nc => nc.ancoraggio.includes("Bloccati"))` (i.e. `"Solo L3 - Bloccati dal contatto"`)
  - Clamp finale: `Math.max(1, Math.min(10, score))`
- **Nota:** i bonus/malus si applicano **una sola volta per account** (esistenza di almeno una riga corrispondente), non per ogni riga.

### 1.3 Presenza Sponsor / Pivot sull'Account
- `hasSponsor = account.needCenters.some(nc => nc.qualitaPivot === "⭐ Sponsor / Pivot")`
- Usato per mostrare la stella dorata nel selettore account (Tab 2) e per la diagnosi `WARM_CROSS_SELL`.

---

## 2. Le 4 KPI Cards (Tab 1 — Executive Radar & BI)

Tutte le 4 KPI operano sull'array `filteredAccounts`.

### 2.1 Card 1 — ACV Gestito vs Potenziale & Share of Wallet Medio (%)
- `totalACV = filteredAccounts.reduce((sum, acc) => sum + (Number(acc.acvCervedAttuale) || 0), 0)`
- `totalPotenziale = filteredAccounts.reduce((sum, acc) => sum + (Number(acc.potenzialeStimatoCerved) || 0), 0)`
- `avgSoW = totalPotenziale > 0 ? (totalACV / totalPotenziale) * 100 : 0`
- **Display:**
  - Valori monetari in Euro formattati in stile italiano (`€` con separatore migliaia `.`, es. `277.500 €`).
  - `avgSoW`: `avgSoW.toFixed(1)%` (o `Math.round(avgSoW)%`), barra di progresso con larghezza `Math.min(100, Math.max(0, avgSoW))%`.

### 2.2 Card 2 — Valore a Rischio Churn (€): Account Risk vs Line Risk
Distingue gli account completamente esposti (nessuna copertura L1/L2) da quelli che hanno una riga Cerved in L3 ma sono protetti altrove da almeno un presidio L1/L2:
- **Helper protezione account:**
  ```js
  const hasL1orL2 = acc.needCenters.some(
    nc => nc.ancoraggio.startsWith("L1") || nc.ancoraggio.startsWith("L2")
  );
  const hasChurnRow = acc.needCenters.some(
    nc => computeRowDiagnosis(nc, acc).code === "CHURN_RISK"
  );
  ```
- **Account Risk (esposizione critica):** `hasChurnRow && !hasL1orL2`
  - `churnRiskAccounts = filteredAccounts.filter(acc => hasChurnRow(acc) && !hasL1orL2(acc))`
  - `churnRiskValue = churnRiskAccounts.reduce((sum, acc) => sum + (Number(acc.acvCervedAttuale) || 0), 0)`
  - `churnRiskCount = churnRiskAccounts.length`
- **Line Risk (rischio di singola linea, protetto da L1/L2):** `hasChurnRow && hasL1orL2`
  - `lineRiskAccounts = filteredAccounts.filter(acc => hasChurnRow(acc) && hasL1orL2(acc))`
  - `lineRiskValue = lineRiskAccounts.reduce((sum, acc) => sum + (Number(acc.acvCervedAttuale) || 0), 0)`
  - `lineRiskCount = lineRiskAccounts.length`
- **Fallback:** se `filteredAccounts.length === 0` → tutti i contatori e valori sono `0`.

### 2.3 Card 3 — Pipeline Whitespace (€) Vincolata al Residuo Reale & Alert 🔥
- Una riga `NeedCenter` è eleggibile per la pipeline whitespace se:
  1. `nc.systemTrigger.includes("ALTO POTENZIALE")`
  2. `!nc.presidioAttuale.startsWith("Cerved")` (cioè non è presidiata da Cerved: `Competitor`, `In-House / Excel`, `Scoperto`, `Ignoto`).
- **Vincolo al residuo reale per account (invariante `whitespacePipeline <= totalPotenziale - totalACV`):**
  ```js
  const accountResidual = Math.max(0, (Number(acc.potenzialeStimatoCerved) || 0) - (Number(acc.acvCervedAttuale) || 0));
  const eligibleRows = acc.needCenters.filter(
    nc => nc.systemTrigger.includes("ALTO POTENZIALE") && !nc.presidioAttuale.startsWith("Cerved")
  );
  const rawAccountWhitespace = eligibleRows.length * Math.round((Number(acc.potenzialeStimatoCerved) || 0) / 6);
  const accountWhitespace = Math.min(accountResidual, rawAccountWhitespace);
  ```
- `whitespacePipeline = filteredAccounts.reduce((sum, acc) => sum + accountWhitespace(acc), 0)`
- **Conteggio Alert 🔥 attivi:** numero totale di righe in `filteredAccounts` con `nc.systemTrigger.includes("ALTO POTENZIALE")`.

### 2.4 Card 4 — Inesplorato vs Rifiuto (Indice di Comfort Zone)
- Conteggio su tutte le righe `NeedCenter` degli account in `filteredAccounts`:
  - `unexploredCount`: numero di righe con `nc.ancoraggio === "Vuoto - Inesplorato"`
  - `directRefusalCount`: numero di righe con `nc.ancoraggio === "Vuoto - Rifiuto Diretto"`
- **Formula Indice di Comfort Zone (%):**
  ```js
  const denom = unexploredCount + directRefusalCount;
  const comfortZoneIndex = denom > 0 ? Math.round((unexploredCount / denom) * 100) : 0;
  ```
- **Fallback:** se `denom === 0` → `0%`.
- **Display:** mostra `comfortZoneIndex%` e il confronto esplicito `unexploredCount` (Inesplorati) vs `directRefusalCount` (Rifiuti Reali).

---

## 3. I 4 Grafici Chart.js (Tab 1)

### 3.1 Grafico 1 — Presidio dei 6 Centri di Bisogno (Stacked Bar Chart)
- **Asse X:** i 6 Centri di Bisogno nell'ordine canonico (`1. Credit & Risk` .. `6. Finanza Agevolata`).
- **5 Serie impilate (conteggio righe in `filteredAccounts` per ciascun Centro di Bisogno):**
  1. `Cerved Avanzato` ← `presidioAttuale === "Cerved - Avanzato"`
  2. `Cerved Base` ← `presidioAttuale === "Cerved - Base/Parziale"`
  3. `Competitor` ← `presidioAttuale === "Competitor"`
  4. `In-House / Excel` ← `presidioAttuale === "In-House / Excel"`
  5. `Scoperto / Ignoto` ← `presidioAttuale === "Scoperto" || presidioAttuale === "Ignoto"`

### 3.2 Grafico 2 — Matrice Share of Wallet vs Solidità Relazionale (Bubble Chart)
- **Un punto (bolla) per ogni account in `filteredAccounts`:**
  - `x`: `Math.round(sowRaw)` (intervallo `0–100%`)
  - `y`: `relScore` (intervallo `1–10`)
  - `r`: `Math.max(6, Math.min(22, Math.round(acc.acvCervedAttuale / 4000)))`
- **Colore bolla (ordine di priorità):**
  1. **Verde** se `acc.panierType === "Sleeping Giant"`
  2. **Rosso** se `relScore <= 4 && acc.acvCervedAttuale > 30000`
  3. **Ambra** se `acc.panierType === "Top 10 Revenue"`
  4. **Azzurro** per tutti gli altri casi
- **Tooltip:** `accountName`, `SoW %`, `relScore`, `ACV (€)`.

### 3.3 Grafico 3 — Analisi "Spazi Vuoti" per KAM (Grouped Bar Chart)
- **Asse X:** i 3 KAM (`Marco Rossi`, `Laura Bianchi`, `Giuseppe Verdi`).
- **3 Serie per ciascun KAM (su `filteredAccounts`):**
  1. `Spazi Inesplorati` ← `ancoraggio === "Vuoto - Inesplorato"`
  2. `Bloccati da L3` ← `ancoraggio === "Solo L3 - Inesplorato sopra" || ancoraggio === "Solo L3 - Bloccati dal contatto"`
  3. `Coperti L1/L2 Attivi` ← `ancoraggio === "L1 Attivo (C-Level)" || ancoraggio === "L2 Attivo (Decision Maker)"`

### 3.4 Grafico 4 — Shadow Market Share (Doughnut Chart)
- **Distribuzione complessiva di tutte le righe `NeedCenter` in `filteredAccounts` su 4 fette:**
  1. `In-House / Excel (Fai da Te)` ← `presidioAttuale === "In-House / Excel"`
  2. `Competitor (Cribis/D&B)` ← `presidioAttuale === "Competitor"`
  3. `Completamente Scoperto` ← `presidioAttuale === "Scoperto" || presidioAttuale === "Ignoto"`
  4. `Cerved Attivo` ← `presidioAttuale === "Cerved - Avanzato" || presidioAttuale === "Cerved - Base/Parziale"`

---

## 4. Contatori Sidebar & Default Nuovo Account

### 4.1 Widget "Metodo 25 Top Account (10+10+5)" (su `allAccounts`)
- `Revenue`: conteggio account con `panierType === "Top 10 Revenue"`
- `<6 Mesi`: conteggio account con `panierType === "Scadenza < 6 Mesi"`
- `Sleeping`: conteggio account con `panierType === "Sleeping Giant"`

### 4.2 Badge Tab Sidebar (su `filteredAccounts`)
- **Tab 2 (`Matrice Operativa KAM`):** `filteredAccounts.length`
- **Tab 3 (`Radar Opportunità & Rischi`):** numero totale di righe in `filteredAccounts` con `diagnosis.code === "CHURN_RISK" || diagnosis.code === "GATEKEEPER"`
- **Tab 4 (`To-Do List & Similarity`):** numero totale di righe in `filteredAccounts` con `tipoMossa !== "⏸️ In Pausa / Non prioritario"` e `!completata` (azioni aperte non in pausa).

### 4.3 Default alla Creazione "Nuovo Account"
- `id`: `"acc_" + Date.now()`
- `fatturatoAzienda`: se vuoto → `"50M €"` (e `fatturatoNum` derivato o `50`)
- `dataScadenzaContratto`: se vuoto → `"2027-01-31"`
- `dipendenti`: default `150` se non specificato
- `citta`: default `"Milano (MI)"` se non specificato
- `noteStrategiche`: default `""`
- **6 NeedCenter pre-inizializzati:**
  - `1. Credit & Risk`: `presidioAttuale = "Cerved - Base/Parziale"`, `ancoraggio = "Solo L3 - Inesplorato sopra"`, `systemTrigger = "⚪ Standard"`, `tipoMossa = "🛡️ DIFESA (Salita a L1/L2)"`
  - `4. ESG & Filiera`: `systemTrigger = "🔥 ALTO POTENZIALE (Alert Cerved)"`, `systemTriggerReason = "Obbligo CSRD / Rendicontazione Filiera"`, `ancoraggio = "Vuoto - Inesplorato"`, `presidioAttuale = "Scoperto"`
  - Gli altri 4 NeedCenter (`2. Sales & Marketing Growth`, `3. Compliance & AML`, `5. Debt Collection & NPL`, `6. Finanza Agevolata`): `systemTrigger = "⚪ Standard"`, `ancoraggio = "Vuoto - Inesplorato"`, `qualitaPivot = "N/A"`, `statoNeed = "4. Ignoto"`, `presidioAttuale = "Scoperto"`, `tipoMossa = "⏸️ In Pausa / Non prioritario"`, `completata = false`.

---

## 5. Urgenza Rinnovo (`daysToRenewal`) & Snapshot Storico KPI (`v2.7`)

### 5.1 `daysToRenewal(account, todayISO)`
Calcola il numero di giorni mancanti alla `dataScadenzaContratto` dell'account rispetto a `todayISO` (`YYYY-MM-DD`, default data locale corrente):
```js
function daysToRenewal(account, todayISO) {
  if (!account || !account.dataScadenzaContratto) return null;
  const targetMs = Date.parse(account.dataScadenzaContratto + "T00:00:00");
  const todayMs = Date.parse(todayISO + "T00:00:00");
  if (Number.isNaN(targetMs) || Number.isNaN(todayMs)) return null;
  return Math.round((targetMs - todayMs) / 86400000);
}
```
- **Classificazione badge in Tab 3 (Quadranti):**
  - `days < 0`: **Scaduto** (badge rosso critico, es. `Scaduto da Xg`)
  - `0 <= days <= 90`: **Critico** (badge rosso, es. `Scade tra Xg`)
  - `91 <= days <= 180`: **In Scadenza** (badge ambra, es. `Scade tra Xg`)
  - `days > 180`: **Normale** (badge neutro/slate, es. `Rinnovo: YYYY-MM-DD`)

### 5.2 Snapshot Storico (`cerved_intelligence_snapshots_v1`) & Calcolo Delta `Δ`
- **Chiave `localStorage`:** `cerved_intelligence_snapshots_v1` (array JSON ordinato cronologicamente con `push`, quindi l'ultimo salvato è `snapshots[snapshots.length - 1]`).
- **Schema oggetto Snapshot:**
  ```json
  {
    "id": "snap_1733356800000",
    "timestamp": "2026-12-05T01:05:00.000Z",
    "dateISO": "2026-12-05",
    "accountCount": 8,
    "totalACV": 277500,
    "totalPotenziale": 890000,
    "avgSoW": 31.2,
    "churnRiskValue": 65000,
    "lineRiskValue": 48000,
    "whitespacePipeline": 245000,
    "comfortZoneIndex": 78
  }
  ```
- **Calcolo Delta `Δ` nelle KPI Cards (Tab 1):**
  - Se esiste almeno uno snapshot (`latest = snapshots[snapshots.length - 1]`):
    - `deltaACV = current.totalACV - latest.totalACV`
    - `deltaSoW = Number((current.avgSoW - latest.avgSoW).toFixed(1))`
    - `deltaChurn = current.churnRiskValue - latest.churnRiskValue`
    - `deltaWhitespace = current.whitespacePipeline - latest.whitespacePipeline`
    - `deltaComfort = current.comfortZoneIndex - latest.comfortZoneIndex`
  - Se `snapshots.length === 0`: nessun delta mostrato (oppure etichetta neutra `"Nessuno snapshot"`).
