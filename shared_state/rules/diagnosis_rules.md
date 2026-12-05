# Diagnosis Rules, Strategic Advisor & Validations — SSOT (`v1.0.0`)

**App Target:** Cerved Account Intelligence & Whitespace Radar (`v2.6`)  
**Fonti:** `docs/SPECIFICHE_FUNZIONALI.md` (§3.1, §3.2, §3.3, §5.3, §5.4)

---

## 1. Diagnosi Automatica a Livello Riga (`computeRowDiagnosis(row, account)`)

La funzione valuta le regole **strictly in ordine di priorità (1 → 6)** e si ferma alla prima condizione soddisfatta (early return).

### Tabella di Priorità

| Priorità | `code` | `level` | Label Badge | Condizione Esatta | Consiglio Tattico (`advice`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | `CHURN_RISK` | `danger` | `🚨 ALLARME CHURN` | `row.presidioAttuale.startsWith("Cerved")` **AND** (`row.ancoraggio === "Solo L3 - Inesplorato sopra"` **OR** `row.ancoraggio === "Solo L3 - Bloccati dal contatto"`) | `"Attivare manovra di salita a L1/L2 entro 15 giorni con supporto del Management Cerved per blindare il rinnovo."` |
| **2** | `UPSELL_READY` | `success` | `📈 UPSELL VELOCE` | `row.presidioAttuale === "Cerved - Base/Parziale"` **AND** (`row.ancoraggio === "L1 Attivo (C-Level)"` **OR** `row.ancoraggio === "L2 Attivo (Decision Maker)"`) | `"Relazione L1/L2 solida su pacchetto Base: proporre upgrade avanzato (API automatizzate, integrazione ERP o modulo Premium)."` |
| **3** | `WARM_CROSS_SELL` | `emerald` | `🌉 WARM INTRO` | `row.systemTrigger.includes("ALTO POTENZIALE")` **AND** `row.ancoraggio === "Vuoto - Inesplorato"` **AND** `account.needCenters.some(nc => nc.id !== row.id && nc.qualitaPivot === "⭐ Sponsor / Pivot")` | Dinamico: indica il nome del Centro di Bisogno dello Sponsor trovato, es. `` `Sfruttare lo Sponsor/Pivot presente in "${sponsorRow.name}" per ottenere una warm introduction.` `` |
| **4** | `GATEKEEPER` | `warning` | `⚠️ FALSO MURO L3` | `row.ancoraggio === "Solo L3 - Bloccati dal contatto"` (casi non già intercettati da `CHURN_RISK`) | `"Contatto L3 bloccante: bypassare il gatekeeper con manovra Top-Down diretta verso C-Level / Decision Maker."` |
| **5** | `DISPLACEMENT` | `purple` | `⚔️ ATTACCO COMPETITOR` | `row.presidioAttuale === "Competitor"` | `"Mappare la scadenza della concorrenza e preparare un'offerta di switch mirata sui pain emersi."` |
| **6** | `STANDARD` | `slate` | `⚪ STANDARD` | Fallback quando nessuna regola 1–5 è soddisfatta | `"Presidio regolare o area non prioritaria. Monitorare eventuali nuovi trigger Cerved."` |

### Note Implementative Obbligatorie
- Se in priorità 3 (`WARM_CROSS_SELL`) esistono più righe Sponsor, usare la prima trovata (o elencarle). Assicurarsi che `sponsorRow` esista nell'account (anche se una riga fosse sponsor di sé stessa non avrebbe `ancoraggio === "Vuoto - Inesplorato"`, ma il check `nc.id !== row.id` garantisce coerenza).
- Il badge è mostrato nella colonna 10 della Matrice Operativa KAM (Tab 2) con tooltip (`title` o popover) contenente `advice`.

---

## 2. AI Strategic Advisor a Livello Account (`generateStrategicAdvisorPoints(account)`)

All'apertura della scheda di un account (Tab 2), la funzione restituisce un array di card strategiche (`{ type, title, text }`) valutando le seguenti **5 condizioni**:

1. **Rischio Churn Immediato (`type: "danger"`):**
   - **Condizione:** esiste almeno una riga `nc` in `account.needCenters` con `computeRowDiagnosis(nc, account).code === "CHURN_RISK"` (cioè presidio Cerved solo a livello L3).
   - **Contenuto:** espone `account.acvCervedAttuale` a rischio, l'elenco dei nomi dei Centri di Bisogno coinvolti e `account.dataScadenzaContratto`.
2. **Sleeping Giant / Basso SoW (`type: "emerald"` o `"info"`):**
   - **Condizione:** `account.panierType === "Sleeping Giant"` **OR** `sowPct < 20` (dove `sowPct = (account.acvCervedAttuale / account.potenzialeStimatoCerved) * 100`).
   - **Contenuto:** evidenzia il divario tra `account.fatturatoAzienda` / `account.potenzialeStimatoCerved` e `account.acvCervedAttuale` (`SoW %`).
3. **Sinergia Cross-Selling / Whitespace Prioritario (`type: "success"` o `"warning"`):**
   - **Sotto-condizione A (con Sponsor):** se esiste almeno un `sponsorRow` (`qualitaPivot === "⭐ Sponsor / Pivot"`) **AND** almeno una `targetRow` con `systemTrigger.includes("ALTO POTENZIALE")` e `ancoraggio === "Vuoto - Inesplorato"`.
     - **Contenuto:** suggerisce l'incrocio diretto `sponsorRow.name` → `targetRow.name`.
   - **Sotto-condizione B (senza Sponsor, ma con Whitespace Prioritario):** se non c'è Sponsor ma esiste almeno una riga con `systemTrigger.includes("ALTO POTENZIALE")` e `!presidioAttuale.startsWith("Cerved")`.
     - **Contenuto:** segnala il *Whitespace Prioritario non Presidiato* sulle aree identificate.
4. **Posizioni Competitor da Attaccare (`type: "purple"`):**
   - **Condizione:** esiste almeno una riga con `presidioAttuale === "Competitor"`.
   - **Contenuto:** elenca le aree occupate da concorrenti suggerendo il confronto con la *Battlecard di Settore* (`account.clusterAteco`).
5. **Stato Regolare (`type: "slate"`):**
   - **Condizione:** nessuna delle 4 condizioni precedenti è stata attivata (`points.length === 0`).
   - **Contenuto:** conferma il buono stato di presidio e relazione sull'account.

---

## 3. Validazione Intelligente in Tempo Reale (`"Chi ha detto no?"`)

- **Trigger:** su ogni riga `NeedCenter` della Tabella Operativa (Tab 2):
  ```js
  const isMissingRefusalDetail =
    row.ancoraggio === "Vuoto - Rifiuto Diretto" &&
    (!row.barrieraLeva || row.barrieraLeva.trim() === "");
  ```
- **Effetto UI obbligatorio quando `isMissingRefusalDetail === true`:**
  1. Il campo input `Barriera / Leva` riceve la classe `border-amber-500` (bordo ambra evidenziato).
  2. Sotto il selettore `Ancoraggio Relazionale` viene mostrato il messaggio di warning testuale esatto: `"Chi ha detto no?"`.

---

## 4. Regole di Routing dei 4 Quadranti (Tab 3) & To-Do List (Tab 4)

### 4.1 Tab 3 — I 4 Quadranti Azionabili (su `filteredAccounts`)
1. **Difesa / Churn Risk (Rosso):** righe con `diag.code === "CHURN_RISK" || diag.code === "GATEKEEPER"`. Bottone: `"Risolvi →"` → `jumpToAccount(acc.id)`.
2. **Upsell Veloce (Azzurro):** righe con `diag.code === "UPSELL_READY" || row.tipoMossa.includes("UPSELLING")`. Bottone: `"Proponi Upgrade →"` → `jumpToAccount(acc.id)`.
3. **Warm Cross-Sell (Verde):** righe con `diag.code === "WARM_CROSS_SELL" || (row.systemTrigger.includes("ALTO POTENZIALE") && row.ancoraggio.startsWith("Vuoto"))`. Bottone: `"Apri Tavolo →"` → `jumpToAccount(acc.id)`.
4. **Competitor Switch (Viola):** righe con `diag.code === "DISPLACEMENT" || row.presidioAttuale === "Competitor"`. Bottone: `"Attacca →"` → `jumpToAccount(acc.id)`.

### 4.2 Tab 4 — To-Do List Trimestrale
- **Inclusione:** tutte le righe di `filteredAccounts` con `row.tipoMossa !== "⏸️ In Pausa / Non prioritario"`.
- **Ordinamento:** crescente per `row.dataScadenzaAzione` (stringa `YYYY-MM-DD`; date vuote in fondo).
- **Scaduto (`"Scaduto!"`):** `!row.completata && row.dataScadenzaAzione && row.dataScadenzaAzione < todayISO` (dove `todayISO` è `YYYY-MM-DD` locale corrente).
