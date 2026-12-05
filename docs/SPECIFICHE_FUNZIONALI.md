# Specifiche Funzionali: Corporate Account Intelligence & Whitespace Radar

**Versione applicazione:** 3.0 (`Corporate Account Intelligence & Whitespace Radar`)  
**Tipologia:** Web Application React/TypeScript (Vite 5 + Tailwind CSS + Supabase)  
**Target:** Gestione portafoglio Corporate B2B (Sales Manager e Key Account Manager)

---

## 1. Panoramica Generale e Architettura

L'applicazione è distribuita come **Web Application Vite 5 + React 18 + TypeScript + Tailwind CSS compilato** (`apps/radar/dist/`), con deploy automatico su **GitHub Pages** e **Google Cloud Run** e persistenza cloud su **Supabase Master** (`1.428` account reali e `8.568` Need Center).

### 1.1 Stack Tecnologico
- **Build & UI:** Vite 5 + React 18 + TypeScript.
- **Styling & Tema:** Tailwind CSS compilato con configurazione personalizzata (`radar-*` palette), supporto nativo Dark/Light Mode con **modalità scura predefinita** (`class="dark"`) per ridurre l'affaticamento visivo durante le presentazioni in sala riunioni, layout Smartphone-First (`390x844`) e foglio di stile dedicato alla stampa (`@media print`).
- **Data Visualization:** componenti grafici interattivi responsive (`PresidioChart`, `BubbleMatrix`).
- **Iconografia:** Lucide Icons (`lucide-react`).
- **Tipografia:** Google Fonts (`Inter` per UI, `JetBrains Mono` per valori monetari, P.IVA, percentuali e date).
- **AI Copilot:** Edge Function `salesia-llm` su Supabase (`gemini-3.5-flash-lite`) con fallback deterministico locale.

### 1.2 Persistenza Dati
- **Master DB (`Supabase`):** tabelle `accounts`, `need_centers`, `kpi_snapshots`, `salesia_interactions` con paginazione automatica `limit=1000`.
- **Storage locale (`localStorage`):** mirror locale sotto la chiave `radar_intelligence_accounts_v2` (con strip di `businessInfo` per restare `< 5MB`) e `radar_intelligence_snapshots_v1`.
- **Preferenza tema:** salvata in `localStorage` sotto la chiave `radar_theme` (`dark` | `light`).
- **Bootstrap iniziale:** al primo avvio sincronizza da Supabase Master (con fallback su dataset demo/seed locale).

---

## 2. Modello Dati e Struttura del Portafoglio

### 2.1 Entità `Account` (Dati di Sistema — Read-Only nella scheda)
Ogni account memorizzato contiene i seguenti attributi anagrafici, contrattuali ed economici:

| Campo | Tipo | Descrizione |
| :--- | :--- | :--- |
| `id` | `string` | Identificativo univoco dell'account (es. `acc_1`, oppure `acc_<timestamp>` per i nuovi account). |
| `accountName` | `string` | Ragione sociale del cliente. |
| `piva` | `string` | Partita IVA (es. `IT01928374651`). |
| `kamOwner` | `string` | KAM titolare assegnato. |
| `clusterAteco` | `string` | Cluster settoriale di appartenenza (6 cluster predefiniti). |
| `panierType` | `string` | Classificazione nel metodo 10+10+5: `Top 10 Revenue`, `Scadenza < 6 Mesi`, `Sleeping Giant`, `Altro`. |
| `fatturatoAzienda` | `string` | Fatturato aziendale formattato (es. `"85M €"`). |
| `fatturatoNum` | `number` | Valore numerico del fatturato. |
| `acvAttuale` | `number` | Valore annuo contrattuale (ACV) attuale in Euro. |
| `potenzialeStimato` | `number` | Potenziale annuo stimato in Euro. |
| `dataScadenzaContratto` | `string` | Data di scadenza contratto in formato `YYYY-MM-DD`. |
| `citta` | `string` | Sede / provincia dell'azienda. |
| `dipendenti` | `number` | Numero dipendenti. |
| `noteStrategiche` | `string` | Sintesi qualitativa del profilo aziendale. |
| `businessInfo` | `BusinessInfo` | Indicatori economico-finanziari ed ESG (`CGS`, `EBITDA`, `PFN`, `DSCR`, `ESGP`, `Innovation Score`, ATECO, gruppo). |
| `needCenters` | `Array<NeedCenter>` | Array fisso di 6 oggetti corrispondenti ai 6 Centri di Bisogno. |

**Formula derivata:**
- **Share of Wallet (SoW %):** `(acvAttuale / potenzialeStimato) * 100`.

### 2.2 Cluster Settoriali (ATECO) Supportati
1. `Manifattura Export`
2. `Chimico-Farmaceutico`
3. `Agroalimentare GDO`
4. `Logistica & Trasporti`
5. `Costruzioni & Real Estate`
6. `Servizi & Tech B2B`

### 2.3 Dataset Reale & Demo
La piattaforma gestisce in produzione **1.428 aziende reali** e **8.568 Need Center** su Supabase Master, oltre a un dataset dimostrativo di 8 account B2B italiani in caso di bootstrap offline.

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
| `systemTrigger` | Sistema (Read-Only) | `"🔥 ALTO POTENZIALE (Alert Sistema)"` \| `"🟡 MEDIA PRIORITÀ (Alert Sistema)"` \| `"⚪ Standard"` / `"Nessun Alert"`. |
| `systemTriggerReason` | Sistema (Read-Only) | Motivazione sintetica dell'alert (es. *"Obbligo CSRD >250 dip."*). |
| `ancoraggio` | Input KAM (Select) | `L1 Attivo (C-Level)` \| `L2 Attivo (Decision Maker)` \| `Solo L3 - Inesplorato sopra` \| `Solo L3 - Bloccati dal contatto` \| `Vuoto - Inesplorato` \| `Vuoto - Rifiuto Diretto`. |
| `qualitaPivot` | Input KAM (Select) | `⭐ Sponsor / Pivot` \| `Neutrale / Ricettivo` \| `Transazionale / Freddo` \| `Ostile / Sponsor Competitor` \| `N/A`. |
| `statoNeed` | Input KAM (Select) | `1. Progetto Aperto / Urgenza` \| `2. Pain Latente` \| `3. Need Assente` \| `4. Ignoto`. |
| `painSpecifico` | Input KAM (Textarea) | Descrizione libera del bisogno/problema specifico rilevato presso il cliente. |
| `presidioAttuale` | Input KAM (Select) | `Proprietario - Avanzato` \| `Proprietario - Base/Parziale` \| `Competitor` \| `In-House / Excel` \| `Scoperto` \| `Ignoto`. |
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
   - **Condizione:** `presidioAttuale` inizia con `"Proprietario"` **E** `ancoraggio` è `"Solo L3 - Inesplorato sopra"` oppure `"Solo L3 - Bloccati dal contatto"`.
   - **Consiglio:** attivare manovra di salita a L1/L2 entro 15 giorni con supporto del Management.
2. **📈 UPSELL VELOCE (`UPSELL_READY` — livello `success`)**
   - **Condizione:** `presidioAttuale` è `"Proprietario - Base/Parziale"` **E** `ancoraggio` è `"L1 Attivo (C-Level)"` oppure `"L2 Attivo (Decision Maker)"`.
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
- **Rischio Churn Immediato:** se esiste almeno una riga proprietaria presidiata solo a livello L3, espone l'ACV a rischio, le aree coinvolte e la data di scadenza del contratto.
- **Sleeping Giant / Basso SoW:** se `panierType === "Sleeping Giant"` oppure `SoW < 20%`, evidenzia il divario tra fatturato/potenziale stimato e ACV attuale.
- **Sinergia Cross-Selling:** se l'account ha almeno uno *Sponsor/Pivot* e almeno un'area con *Trigger Alto Potenziale* inesplorata, suggerisce l'incrocio diretto (Area Sponsor → Area Target). In assenza di Sponsor, segnala comunque il *Whitespace Prioritario non Presidiato*.
- **Posizioni Competitor da Attaccare:** elenca le aree occupate da concorrenti suggerendo il confronto con battlecard di settore.
- **Stato Regolare:** se non emerge nessuna delle condizioni precedenti, conferma il buono stato di presidio.

### 3.3 Validazione Intelligente in Tempo Reale
- Se il KAM imposta `ancoraggio = "Vuoto - Rifiuto Diretto"` lasciando vuoto il campo `barrieraLeva`, il sistema evidenzia il bordo del campo `Barriera / Leva` in ambra (`border-amber-500`) e mostra il messaggio di warning `"Chi ha detto no?"` sotto il selettore di ancoraggio.

---

## 4. Layout, Navigazione e Controlli Globali

### 4.1 Sidebar Laterale Sinistra (fissa su Desktop, Drawer su Mobile, nascosta in stampa)
1. **Header Brand:** logo iconico `CR`, titolo **"Corporate Radar"** e sottotitolo *"Account Intelligence v3.0"*.
2. **Widget "Metodo 25 Top Account (10+10+5)":** mostra in tempo reale il conteggio degli account presenti nel database suddivisi per `Revenue`, `<6 Mesi` e `Sleeping`.
3. **Menu di Navigazione (5 Viste):**
   - `Executive Radar`
   - `Account & Matrice`
   - `Radar & To-Do`
   - `Salesia Copilot`
   - `Battlecards`
4. **Area Utility in basso:**
   - Indicatore di stato sync **Supabase Master**.
   - Pulsante **Toggle Tema Chiaro/Scuro** con aggiornamento dinamico della palette.
   - Pulsante **Ripristina Dati** con richiesta di conferma prima del reset al dataset demo iniziale.
   - Pulsante **Esporta JSON** che scarica il file `Corporate_Account_Intelligence_YYYY-MM-DD.json`.

### 4.2 Global Filter Bar (Header Superiore)
I filtri operano in modo congiunto e aggiornano istantaneamente tutte le viste attive (KPI, grafici, lista account, quadranti radar e To-Do list):
- **Ricerca testuale live:** filtra per `accountName`, `piva`, `citta` o `settore` (case-insensitive).
- **Filtro KAM:** `Tutti i KAM` o singolo KAM titolare.
- **Azioni rapide a destra:**
  - **Salva Snapshot**, **Esporta JSON**, **Importa JSON**, **Toggle Tema**, **Stampa / Salva PDF** (`window.print()`).

---

## 5. Specifiche delle Viste Applicative

### 5.1 Tab 1 — Executive Radar & BI Dashboard
Vista direzionale di sintesi sul portafoglio filtrato.

#### A. Le 4 KPI Cards
1. **ACV Gestito vs Potenziale:**
   - Somma di `acvAttuale` e somma di `potenzialeStimato`.
   - **Share of Wallet Medio (%):** `(totaleACV / totalePotenziale) * 100` con barra di progresso visuale.
2. **Valore a Rischio Churn (€):**
   - Somma dell'ACV degli account che presentano almeno una riga con diagnosi `CHURN_RISK`, distinguendo **Account Risk** e **Line Risk**.
3. **Pipeline Whitespace (€):**
   - Stima del potenziale non ancora catturato su righe con `systemTrigger` ad *ALTO POTENZIALE* non presidiate (vincolata al residuo reale per account) + conteggio totale degli `Alert 🔥` attivi.
4. **Inesplorato vs Rifiuto (Indice di Comfort Zone):**
   - Formula: `(totale "Vuoto - Inesplorato" / (totale "Vuoto - Inesplorato" + totale "Vuoto - Rifiuto Diretto")) * 100`.
   - Espone il confronto numerico diretto tra `Inesplorati` e `Rifiuti Reali`.

#### B. Grafici Interattivi
1. **Presidio dei 6 Centri di Bisogno:**
   - Asse X: i 6 Centri di Bisogno.
   - 5 serie impilate: `Proprietario Avanzato`, `Proprietario Base`, `Competitor`, `In-House / Excel`, `Scoperto / Ignoto`.
2. **Matrice Share of Wallet vs Solidità Relazionale (Bubble Matrix):**
   - Asse X (0–100%): Share of Wallet dell'account.
   - Asse Y (1–10): **Punteggio di Solidità Relazionale**, calcolato a partire da base `4`:
     - `+3` se l'account ha almeno un ancoraggio `L1`
     - `+2` se ha almeno un ancoraggio `L2`
     - `+2` se ha almeno uno `Sponsor / Pivot`
     - `-2` se ha almeno un ancoraggio `Bloccati`
     - Clamped nell'intervallo `[1, 10]`.
   - Cap performance: **Top 60** punti in vista aggregata.
   - Tooltip interattivo con nome account, SoW %, punteggio relazionale e ACV.

---

### 5.2 Tab 2 — Matrice Operativa KAM (Account Coverage Workspace)
Layout split-view per l'operatività quotidiana sui singoli clienti.

- **Colonna Sinistra — Selettore Account:**
  - Elenca gli account filtrati (cap performance **Top 80**) con: Ragione Sociale, icona stella dorata se presente almeno uno `⭐ Sponsor / Pivot`, badge Paniere colorato, KAM assegnato, ACV, SoW % e barra di avanzamento SoW.
  - Selezionando un account si aggiorna il workspace di destra.
- **Area Destra — Scheda Intelligente e Matrice:**
  - **Header Account:** Ragione Sociale, P.IVA, Cluster ATECO, città, dipendenti, KAM, 4 card riepilogative (`Fatturato`, `ACV Attuale`, `Share of Wallet %`, `Scadenza Contratto`) e bottoni 1-click **Pre-Call Brief** & **Email Executive**.
  - **Pannello Business Information:** `CGS`, `EBITDA`, `PFN`, `DSCR`, `ESGP`, `Innovation Score`, dati societari e gruppo.
  - **Card Archetipo Strategico & Account Gemelli ("Perché è simile"):** classificazione live e Top 4 gemelli con driver esplicativi e `Playbook replicabile`.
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
Accessibile dalla Sidebar. Consente di inserire un nuovo cliente con i seguenti campi:
- **Obbligatori:** `Ragione Sociale`, `Partita IVA`, `KAM Assegnato`, `Cluster Settore (ATECO)`, `Paniere Strategico`, `ACV Attuale (€)`, `Potenziale Stimato (€)`.
- **Opzionali (con default):** `Fatturato Azienda` (default `"50M €"`), `Scadenza Contratto` (default `"2027-01-31"`).

Alla conferma:
- Crea il nuovo account con i **6 Centri di Bisogno pre-inizializzati** (in particolare `1. Credit & Risk` impostato su Proprietario Base / Solo L3 per stimolare la mappatura decisionale e `4. ESG & Filiera` con trigger `ALTO POTENZIALE` per CSRD).
- Inserisce l'account in testa alla lista, sincronizza con Supabase Master e `localStorage`, aggiorna tutti i filtri/contatori e apre automaticamente la nuova scheda nel Tab 2.

### 6.2 Notifiche Toast
Sistema di feedback visivo non bloccante (`success`, `error`, `info`) con chiusura automatica dopo 3,5 secondi per confermare salvataggi, reset, esportazioni, creazione account, cambio tema e copia degli script.

---

## 7. Requisiti Non Funzionali e Vincoli

- **Resilienza Offline & Storage `< 5MB`:** piena operatività su mirror locale `localStorage` (con strip di `businessInfo` per restare `< 5MB`) e sincronizzazione asincrona con Supabase Master (`limit=1000`).
- **Reattività immediata:** aggiornamento sincrono di KPI, grafici, diagnosi e badge ad ogni modifica dell'utente senza ricaricamento della pagina; cap performance `Top 50/60/80/40` su viste ad alta cardinalità.
- **Leggibilità Executive & Smartphone-First:** contrasto elevato in dark mode, codifica cromatica semantica coerente (Rosso = Rischio/Difesa, Azzurro = Upsell/Proprietario, Verde = Warm Cross-Sell/Sleeping Giant, Viola = Competitor, Ambra = Warning/In-House) e compatibilità con layout mobile (`390x844`), desktop (`1440x900`) e stampa (`@media print`).
