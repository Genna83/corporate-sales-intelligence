# Specifiche Funzionali: Cerved Account Intelligence & Whitespace Radar

**Versione applicazione:** 2.6 (`Segmento Corporate — Radar`)  
**Tipologia:** Single-File Standalone Web Application (client-side)  
**Target:** Gestione portafoglio Corporate B2B (Sales Manager e Key Account Manager)

---

## 1. Panoramica Generale e Architettura

L'applicazione è distribuita come **singolo file HTML autosufficiente (`index.html`)** eseguibile interamente nel browser senza necessità di backend o installazioni lato server.

### 1.1 Stack Tecnologico
- **Markup & Struttura:** HTML5 semantico.
- **Styling & Tema:** Tailwind CSS via CDN con configurazione personalizzata (`cerved-*` palette), supporto nativo Dark/Light Mode con **modalità scura predefinita** (`class="dark"`) per ridurre l'affaticamento visivo durante le presentazioni in sala riunioni, e foglio di stile dedicato alla stampa (`@media print`).
- **Data Visualization:** Chart.js 4.4.1 via CDN per i 4 grafici interattivi della dashboard.
- **Iconografia:** Lucide Icons via CDN.
- **Tipografia:** Google Fonts (`Inter` per UI, `JetBrains Mono` per valori monetari, P.IVA, percentuali e date).
- **Logica Applicativa:** Vanilla JavaScript (ES6+).

### 1.2 Persistenza Dati
- **Storage locale:** tutte le modifiche effettuate dall'utente (aggiornamento matrice, completamento attività, creazione nuovi account) sono salvate automaticamente in `localStorage` sotto la chiave `cerved_intelligence_accounts_v2`.
- **Preferenza tema:** salvata in `localStorage` sotto la chiave `cerved_theme` (`dark` | `light`).
- **Bootstrap iniziale:** al primo avvio (o in caso di storage assente/corrotto) il sistema carica un dataset dimostrativo precompilato di **8 account B2B italiani** completi.

---

## 2. Modello Dati e Struttura del Portafoglio

### 2.1 Entità `Account` (Dati di Sistema — Read-Only nella scheda)
Ogni account memorizzato contiene i seguenti attributi anagrafici, contrattuali ed economici:

| Campo | Tipo | Descrizione |
| :--- | :--- | :--- |
| `id` | `string` | Identificativo univoco dell'account (es. `acc_1`, oppure `acc_<timestamp>` per i nuovi account). |
| `accountName` | `string` | Ragione sociale del cliente. |
| `piva` | `string` | Partita IVA (es. `IT01928374651`). |
| `kamOwner` | `string` | KAM titolare (`Marco Rossi`, `Laura Bianchi`, `Giuseppe Verdi`). |
| `clusterAteco` | `string` | Cluster settoriale di appartenenza (6 cluster predefiniti). |
| `panierType` | `string` | Classificazione nel metodo 10+10+5: `Top 10 Revenue`, `Scadenza < 6 Mesi`, `Sleeping Giant`. |
| `fatturatoAzienda` | `string` | Fatturato aziendale formattato (es. `"85M €"`). |
| `fatturatoNum` | `number` | Valore numerico del fatturato. |
| `acvCervedAttuale` | `number` | Valore annuo contrattuale (ACV) Cerved attuale in Euro. |
| `potenzialeStimatoCerved` | `number` | Potenziale annuo stimato Cerved in Euro. |
| `dataScadenzaContratto` | `string` | Data di scadenza contratto in formato `YYYY-MM-DD`. |
| `citta` | `string` | Sede / provincia dell'azienda. |
| `dipendenti` | `number` | Numero dipendenti. |
| `noteStrategiche` | `string` | Sintesi qualitativa del profilo aziendale. |
| `needCenters` | `Array<NeedCenter>` | Array fisso di 6 oggetti corrispondenti ai 6 Centri di Bisogno Cerved. |

**Formula derivata:**
- **Share of Wallet (SoW %):** `(acvCervedAttuale / potenzialeStimatoCerved) * 100`.

### 2.2 Cluster Settoriali (ATECO) Supportati
1. `Manifattura Export`
2. `Chimico-Farmaceutico`
3. `Agroalimentare GDO`
4. `Logistica & Trasporti`
5. `Costruzioni & Real Estate`
6. `Servizi & Tech B2B`

### 2.3 Dataset Demo Precaricato (8 Account)
1. **Rossi Meccanica SpA** — Marco Rossi | Manifattura Export | Top 10 Revenue | Fatt. 85M € | ACV 48.000 € / Pot. 120.000 €
2. **BioPharma Italia Srl** — Laura Bianchi | Chimico-Farmaceutico | Scadenza < 6 Mesi | Fatt. 140M € | ACV 65.000 € / Pot. 160.000 €
3. **Gruppo Logistica Nord** — Giuseppe Verdi | Logistica & Trasporti | Sleeping Giant | Fatt. 110M € | ACV 3.500 € / Pot. 95.000 €
4. **Tessile Veneto SpA** — Marco Rossi | Manifattura Export | Top 10 Revenue | Fatt. 62M € | ACV 38.000 € / Pot. 85.000 €
5. **AgroAlimentare Sud SpA** — Laura Bianchi | Agroalimentare GDO | Scadenza < 6 Mesi | Fatt. 95M € | ACV 22.000 € / Pot. 80.000 €
6. **TechSystem SpA** — Giuseppe Verdi | Servizi & Tech B2B | Sleeping Giant | Fatt. 130M € | ACV 5.000 € / Pot. 110.000 €
7. **Edilizia Futura Srl** — Marco Rossi | Costruzioni & Real Estate | Scadenza < 6 Mesi | Fatt. 45M € | ACV 14.000 € / Pot. 50.000 €
8. **Chimica Lombarda SpA** — Laura Bianchi | Chimico-Farmaceutico | Top 10 Revenue | Fatt. 175M € | ACV 82.000 € / Pot. 190.000 €

### 2.4 Entità `NeedCenter` (I 6 Centri di Bisogno)
Ogni account include esattamente **6 righe fisse**:
1. `1. Credit & Risk`
2. `2. Sales & Marketing Growth`
3. `3. Compliance & AML`
4. `4. ESG & Filiera`
5. `5. Debt Collection & NPL`
6. `6. Finanza Agevolata`

Ogni riga possiede i seguenti attributi:

| Campo | Origine | Tipo / Valori Ammessi |
| :--- | :--- | :--- |
| `id` | Sistema | Identificativo univoco della riga. |
| `name` | Sistema | Nome del Centro di Bisogno (uno dei 6 fissi). |
| `systemTrigger` | Sistema (Read-Only) | `"🔥 ALTO POTENZIALE (Alert Cerved)"` oppure `"⚪ Standard"`. |
| `systemTriggerReason` | Sistema (Read-Only) | Motivazione sintetica dell'alert (es. *"Obbligo CSRD >250 dip."*). |
| `ancoraggio` | Input KAM (Select) | `L1 Attivo (C-Level)` \| `L2 Attivo (Decision Maker)` \| `Solo L3 - Inesplorato sopra` \| `Solo L3 - Bloccati dal contatto` \| `Vuoto - Inesplorato` \| `Vuoto - Rifiuto Diretto`. |
| `qualitaPivot` | Input KAM (Select) | `⭐ Sponsor / Pivot` \| `Neutrale / Ricettivo` \| `Transazionale / Freddo` \| `Ostile / Sponsor Competitor` \| `N/A`. |
| `statoNeed` | Input KAM (Select) | `1. Progetto Aperto / Urgenza` \| `2. Pain Latente` \| `3. Need Assente` \| `4. Ignoto`. |
| `painSpecifico` | Input KAM (Textarea) | Descrizione libera del bisogno/problema specifico rilevato presso il cliente. |
| `presidioAttuale` | Input KAM (Select) | `Cerved - Avanzato` \| `Cerved - Base/Parziale` \| `Competitor` \| `In-House / Excel` \| `Scoperto` \| `Ignoto`. |
| `barrieraLeva` | Input KAM (Input text) | Nome referente, competitor installato e scadenza, oppure descrizione del blocco/leva. |
| `tipoMossa` | Input KAM (Select) | `🛡️ DIFESA (Salita a L1/L2)` \| `📈 UPSELLING (Upgrade/API)` \| `🌉 CROSS-SELLING (Warm Intro da Pivot)` \| `⚔️ DISPLACEMENT (Attacco Competitor)` \| `⏸️ In Pausa / Non prioritario`. |
| `prossimaAzione` | Input KAM (Input text) | Descrizione operativa della prossima azione commerciale. |
| `dataScadenzaAzione` | Input KAM (Date) | Data target dell'azione in formato `YYYY-MM-DD`. |
| `completata` | Input KAM (Checkbox) | Stato booleano di completamento dell'azione (`true` / `false`), gestibile dalla To-Do List. |

---

## 3. Motore di Intelligenza, Diagnosi Automatiche e Validazioni

### 3.1 Diagnosi Automatica a Livello Riga (`computeRowDiagnosis`)
Il sistema ricalcola dinamicamente un badge diagnostico e un consiglio tattico (mostrato in tooltip) per ogni riga della matrice, valutando le regole nel seguente ordine di priorità:

1. **🚨 ALLARME CHURN (`CHURN_RISK` — livello `danger`)**
   - **Condizione:** `presidioAttuale` inizia con `"Cerved"` **E** `ancoraggio` è `"Solo L3 - Inesplorato sopra"` oppure `"Solo L3 - Bloccati dal contatto"`.
   - **Consiglio:** attivare manovra di salita a L1/L2 entro 15 giorni con supporto del Management Cerved.
2. **📈 UPSELL VELOCE (`UPSELL_READY` — livello `success`)**
   - **Condizione:** `presidioAttuale` è `"Cerved - Base/Parziale"` **E** `ancoraggio` è `"L1 Attivo (C-Level)"` oppure `"L2 Attivo (Decision Maker)"`.
   - **Consiglio:** proporre upgrade avanzato (API automatizzate, integrazione ERP o modulo Premium).
3. **🌉 WARM INTRO (`WARM_CROSS_SELL` — livello `emerald`)**
   - **Condizione:** `systemTrigger` contiene `"ALTO POTENZIALE"` **E** `ancoraggio` è `"Vuoto - Inesplorato"` **E** sullo stesso account esiste almeno un'altra riga con `qualitaPivot === "⭐ Sponsor / Pivot"`.
   - **Consiglio:** indica dinamicamente il Centro di Bisogno in cui risiede lo Sponsor interno da usare per una *warm introduction*.
4. **⚠️ FALSO MURO L3 (`GATEKEEPER` — livello `warning`)**
   - **Condizione:** `ancoraggio` è `"Solo L3 - Bloccati dal contatto"` (nei casi non già intercettati da `CHURN_RISK`).
   - **Consiglio:** bypassare il gatekeeper con manovra *Top-Down* verso C-Level.
5. **⚔️ ATTACCO COMPETITOR (`DISPLACEMENT` — livello `purple`)**
   - **Condizione:** `presidioAttuale` è `"Competitor"`.
   - **Consiglio:** mappare la scadenza della concorrenza e preparare un'offerta di switch sui pain emersi.
6. **⚪ STANDARD (`STANDARD` — livello `slate`)**
   - **Condizione:** fallback quando nessuna criticità/opportunità prioritaria precedente è attiva.

### 3.2 AI Strategic Advisor a Livello Account (`generateStrategicAdvisorPoints`)
All'apertura della scheda di un account (Tab 2), il sistema genera automaticamente un pannello di sintesi esecutiva con card strategiche basate sulle seguenti condizioni:
- **Rischio Churn Immediato:** se esiste almeno una riga Cerved presidiata solo a livello L3, espone l'ACV a rischio, le aree coinvolte e la data di scadenza del contratto.
- **Sleeping Giant / Basso SoW:** se `panierType === "Sleeping Giant"` oppure `SoW < 20%`, evidenzia il divario tra fatturato/potenziale stimato e ACV attuale.
- **Sinergia Cross-Selling:** se l'account ha almeno uno *Sponsor/Pivot* e almeno un'area con *Trigger Alto Potenziale* inesplorata, suggerisce l'incrocio diretto (Area Sponsor → Area Target). In assenza di Sponsor, segnala comunque il *Whitespace Prioritario non Presidiato*.
- **Posizioni Competitor da Attaccare:** elenca le aree occupate da concorrenti suggerendo il confronto con battlecard di settore.
- **Stato Regolare:** se non emerge nessuna delle condizioni precedenti, conferma il buono stato di presidio.

### 3.3 Validazione Intelligente in Tempo Reale
- Se il KAM imposta `ancoraggio = "Vuoto - Rifiuto Diretto"` lasciando vuoto il campo `barrieraLeva`, il sistema evidenzia il bordo del campo `Barriera / Leva` in ambra (`border-amber-500`) e mostra il messaggio di warning `"Chi ha detto no?"` sotto il selettore di ancoraggio.

---

## 4. Layout, Navigazione e Controlli Globali

### 4.1 Sidebar Laterale Sinistra (fissa, nascosta in stampa)
1. **Header Brand:** logo iconico Cerved (`C`), titolo **"Segmento Corporate"** con badge `Radar` e sottotitolo *"Account Intelligence B2B"*.
2. **Widget "Metodo 25 Top Account (10+10+5)":** mostra in tempo reale il conteggio degli account presenti nel database suddivisi per `Revenue`, `<6 Mesi` e `Sleeping`.
3. **Menu di Navigazione (4 Tab):**
   - `1. Executive Radar & BI`
   - `2. Matrice Operativa KAM` (con badge del numero di account filtrati)
   - `3. Radar Opportunità & Rischi` (con badge rosso del numero totale di alert `CHURN_RISK` + `GATEKEEPER`)
   - `4. To-Do List & Similarity` (con badge verde del numero totale di azioni aperte non in pausa)
4. **Area Utility in basso:**
   - Indicatore di disponibilità database locale (`Local DB Ready`).
   - Pulsante **Toggle Tema Chiaro/Scuro** (`toggleDarkMode`) con aggiornamento dinamico della palette dei grafici Chart.js.
   - Pulsante **Ripristina Dati** (`confirmResetData`) con richiesta di conferma prima del reset al dataset demo iniziale.
   - Pulsante **Esporta JSON** (`exportDataJSON`) che scarica il file `Cerved_Account_Intelligence_YYYY-MM-DD.json`.

### 4.2 Global Filter Bar (Header Superiore)
I filtri operano in modo congiunto e aggiornano istantaneamente tutte le viste attive (KPI, grafici, lista account, quadranti radar e To-Do list):
- **Ricerca testuale live:** filtra per `accountName`, `piva` o `citta` (case-insensitive).
- **Filtro KAM:** `Tutti i KAM` | `Marco Rossi` | `Laura Bianchi` | `Giuseppe Verdi`.
- **Filtro Paniere:** `Tutti i Panieri` | `Top 10 Revenue` | `Scadenza < 6 Mesi` | `Sleeping Giant`.
- **Filtro Cluster:** `Tutti i Settori` | i 6 Cluster ATECO.
- **Azioni rapide a destra:**
  - Pulsante **Nuovo Account** (apre il modale di creazione).
  - Pulsante **Stampa / Salva PDF** (`window.print()`).

---

## 5. Specifiche delle 4 Viste Applicative

### 5.1 Tab 1 — Executive Radar & BI Dashboard
Vista direzionale di sintesi sul portafoglio filtrato.

#### A. Le 4 KPI Cards
1. **ACV Gestito vs Potenziale:**
   - Somma di `acvCervedAttuale` e somma di `potenzialeStimatoCerved`.
   - **Share of Wallet Medio (%):** `(totaleACV / totalePotenziale) * 100` con barra di progresso visuale.
2. **Valore a Rischio Churn (€):**
   - Somma dell'ACV degli account che presentano almeno una riga con diagnosi `CHURN_RISK`, più badge con il conteggio degli account coinvolti.
3. **Pipeline Whitespace (€):**
   - Stima del potenziale non ancora catturato su righe con `systemTrigger` ad *ALTO POTENZIALE* non presidiate da Cerved (calcolato come `Math.round(potenzialeStimatoCerved / 6)` per ogni centro di bisogno eleggibile) + conteggio totale degli `Alert 🔥` attivi.
4. **Inesplorato vs Rifiuto (Indice di Comfort Zone):**
   - Formula: `(totale "Vuoto - Inesplorato" / (totale "Vuoto - Inesplorato" + totale "Vuoto - Rifiuto Diretto")) * 100`.
   - Espone il confronto numerico diretto tra `Inesplorati` e `Rifiuti Reali`.

#### B. I 4 Grafici Interattivi (Chart.js)
1. **Presidio dei 6 Centri di Bisogno (Stacked Bar Chart):**
   - Asse X: i 6 Centri di Bisogno.
   - 5 serie impilate: `Cerved Avanzato`, `Cerved Base`, `Competitor`, `In-House / Excel`, `Scoperto / Ignoto`.
2. **Matrice Share of Wallet vs Solidità Relazionale (Bubble Chart):**
   - Asse X (0–100%): Share of Wallet dell'account.
   - Asse Y (1–10): **Punteggio di Solidità Relazionale**, calcolato a partire da base `4`:
     - `+3` se l'account ha almeno un ancoraggio `L1`
     - `+2` se ha almeno un ancoraggio `L2`
     - `+2` se ha almeno uno `Sponsor / Pivot`
     - `-2` se ha almeno un ancoraggio `Bloccati`
     - Clamped nell'intervallo `[1, 10]`.
   - Raggio bolla: proporzionale all'ACV (`Math.max(6, Math.min(22, Math.round(acv / 4000)))`).
   - Codice colore: Verde (`Sleeping Giant`), Rosso (`relScore <= 4` e `ACV > 30.000 €`), Ambra (`Top 10 Revenue`), Azzurro (altri).
   - Tooltip interattivo con nome account, SoW %, punteggio relazionale e ACV.
3. **Analisi "Spazi Vuoti" per KAM (Grouped Bar Chart):**
   - Confronta i 3 KAM su tre metriche: `Spazi Inesplorati`, `Bloccati da L3`, `Coperti L1/L2 Attivi`.
4. **Shadow Market Share (Doughnut Chart):**
   - Distribuzione complessiva di tutti i Centri di Bisogno tra `In-House / Excel (Fai da Te)`, `Competitor (Cribis/D&B)`, `Completamente Scoperto` e `Cerved Attivo`.

---

### 5.2 Tab 2 — Matrice Operativa KAM (Account Coverage Workspace)
Layout split-view per l'operatività quotidiana sui singoli clienti.

- **Colonna Sinistra — Selettore Account:**
  - Elenca gli account filtrati con: Ragione Sociale, icona stella dorata se presente almeno uno `⭐ Sponsor / Pivot`, badge Paniere colorato, KAM assegnato, ACV, SoW % e barra di avanzamento SoW.
  - Selezionando un account si aggiorna il workspace di destra.
- **Area Destra — Scheda Intelligente e Matrice:**
  - **Header Account:** Ragione Sociale, P.IVA, Cluster ATECO, città, dipendenti, KAM, e 4 card riepilogative (Fatturato, ACV Cerved, Share of Wallet %, Scadenza Contratto).
  - **Box AI Strategic Advisor:** riepilogo automatico delle diagnosi e delle manovre prioritarie sull'account.
  - **Tabella Interattiva dei 6 Centri di Bisogno (10 colonne):**
    1. *Centro di Bisogno & Trigger* (con badge `ALTO POTENZIALE` e motivazione o `Standard`)
    2. *1. Ancoraggio Relazionale* (dropdown)
    3. *2. Qualità / Pivot* (dropdown)
    4. *3. Stato Need* (dropdown)
    5. *4. Pain Specifico* (textarea editabile)
    6. *5. Presidio Attuale* (dropdown)
    7. *6. Barriera / Leva* (campo testo con validazione su rifiuto diretto)
    8. *7A. Tipo Mossa* (dropdown)
    9. *7B. Prossima Azione* (campo testo + date picker scadenza)
    10. *Diagnosi Auto* (badge semantico + tooltip dettagliato)
  - Ogni modifica (`onchange`) aggiorna lo stato, salva in `localStorage` e ricalcola istantaneamente AI Strategic Advisor, badge diagnostici, KPI e contatori della sidebar. È inoltre presente un pulsante esplicito **"Salva Variazioni"** con notifica toast di conferma.

---

### 5.3 Tab 3 — Radar Opportunità & Minacce (I 4 Quadranti Azionabili)
Estrae automaticamente dai clienti filtrati tutte le singole righe azionabili e le organizza in 4 colonne verticali scrollabili con relativi contatori in testata:

1. **1. Difesa / Churn Risk (Rosso):** righe con diagnosi `CHURN_RISK` o `GATEKEEPER`. Mostra ACV dell'account, centro di bisogno, descrizione del rischio, KAM e pulsante **"Risolvi →"**.
2. **2. Upsell Veloce (Azzurro):** righe con diagnosi `UPSELL_READY` oppure con mossa attiva di tipo `UPSELLING`. Mostra SoW %, pain specifico o consiglio, presidio attuale e pulsante **"Proponi Upgrade →"**.
3. **3. Warm Cross-Sell (Verde):** righe con diagnosi `WARM_CROSS_SELL` oppure con trigger `ALTO POTENZIALE` e ancoraggio `Vuoto`. Indica automaticamente il Pivot/Sponsor interno da sfruttare e offre il pulsante **"Apri Tavolo →"**.
4. **4. Competitor Switch (Viola):** righe con diagnosi `DISPLACEMENT` o `presidioAttuale === "Competitor"`. Mostra barriera/competitor, data di scadenza contratto e pulsante **"Attacca →"**.

Ogni pulsante di azione esegue `jumpToAccount(accountId)`, portando direttamente il KAM nel Tab 2 con l'account già selezionato.

---

### 5.4 Tab 4 — To-Do List Trimestrale & Similarity Engine
Divisa in due sezioni operative:

#### Sezione A — Piano d'Azione Operativo Trimestrale (To-Do List KAM)
- Estrae tutte le righe degli account filtrati con `tipoMossa !== "⏸️ In Pausa / Non prioritario"`.
- **Ordinamento:** cronologico crescente per `dataScadenzaAzione`.
- **Filtri dedicati:**
  - Selettore per Tipologia di Mossa (`Tutte le Mosse`, `Solo Difesa`, `Solo Upselling`, `Solo Cross-Selling`, `Solo Displacement`).
  - Pulsante toggle **"Mostra solo aperte" / "Mostra tutte (anche completate)"**.
- **Funzionalità riga:**
  - Checkbox `Fatto` che aggiorna `completata`, salva in `localStorage` e applica stile attenuato (`opacity-50`).
  - Evidenziazione automatica in rosso con etichetta **"Scaduto!"** per le azioni non completate con data antecedente alla data corrente.
  - Pulsante di accesso diretto alla scheda account nel Tab 2.

#### Sezione B — Similarity Engine & Battlecard di Settore (Crescita Orizzontale)
- Selettore **Cluster Focus** sui 6 Cluster ATECO.
- Genera dinamicamente una **Sector Battlecard** strutturata in:
  - **Header Battlecard:** numero di account nel cluster, *Share of Wallet Benchmark* di settore e *Decisore Tipico*.
  - **Colonna 1 — Pain Critici Rilevati sul Campo:** pain dominante del cluster più fino a 3 pain reali estratti dinamicamente dai campi `painSpecifico` compilati dai KAM sugli account del medesimo cluster.
  - **Colonna 2 — Account Gemelli su cui Replicare:** elenco di tutti gli account del cluster con KAM, fatturato, SoW % e link diretto `"Apri Scheda →"`.
  - **Colonna 3 — Script Telefonico / Email Validato:** pitch commerciale verticalizzato per il settore selezionato, con pulsante **"Copia Pitch"** (copia negli appunti via Clipboard API con notifica toast).

---

## 6. Creazione Nuovi Account e Funzioni di Supporto

### 6.1 Modale "Nuovo Account"
Accessibile dal pulsante in testata. Consente di inserire un nuovo cliente con i seguenti campi:
- **Obbligatori:** `Ragione Sociale`, `Partita IVA`, `KAM Assegnato`, `Cluster Settore (ATECO)`, `Paniere Strategico`, `ACV Attuale Cerved (€)`, `Potenziale Stimato Cerved (€)`.
- **Opzionali (con default):** `Fatturato Azienda` (default `"50M €"`), `Scadenza Contratto` (default `"2027-01-31"`).

Alla conferma:
- Crea il nuovo account con i **6 Centri di Bisogno pre-inizializzati** (in particolare `1. Credit & Risk` impostato su Cerved Base / Solo L3 per stimolare la mappatura decisionale e `4. ESG & Filiera` con trigger `ALTO POTENZIALE` per CSRD).
- Inserisce l'account in testa alla lista, salva in `localStorage`, aggiorna tutti i filtri/contatori e apre automaticamente la nuova scheda nel Tab 2.

### 6.2 Notifiche Toast
Sistema di feedback visivo non bloccante in basso a destra (`success`, `error`, `info`) con chiusura automatica dopo 3,5 secondi per confermare salvataggi, reset, esportazioni, creazione account, cambio tema e copia degli script.

---

## 7. Requisiti Non Funzionali e Vincoli

- **Zero dipendenze server:** piena operatività offline dopo il caricamento delle librerie CDN; nessun dato trasmesso verso server esterni.
- **Reattività immediata:** aggiornamento sincrono di KPI, grafici, diagnosi e badge ad ogni modifica dell'utente senza ricaricamento della pagina.
- **Leggibilità Executive:** contrasto elevato in dark mode, codifica cromatica semantica coerente (Rosso = Rischio/Difesa, Azzurro = Upsell/Cerved, Verde = Warm Cross-Sell/Sleeping Giant, Viola = Competitor, Ambra = Warning/In-House) e compatibilità con layout desktop/wide-screen e stampa.
