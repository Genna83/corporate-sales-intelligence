# GOVERNANCE — Protocollo Operativo del Sistema Multi-Agente

**Versione:** `1.0.0`  
**Stato:** `approvato` (vincolante per tutti gli agenti e il Coordinator)  
**Ambito:** Corporate Account Intelligence & Whitespace Radar (`shared_state/**`, `agents/**`, `apps/radar/**`, `supabase/**`, `tests/**`)

---

## 1. Ruolo del Coordinator (Pure Orchestrator & System Observer)

Il **Coordinator** opera esclusivamente come orchestratore puro e osservatore sistemico dell'architettura multi-agente.

### Obblighi e Compiti
- **Orchestrazione Ticket & Brief:** scompone gli obiettivi in assegnazioni atomiche indirizzate agli agenti owner di dominio (tramite board o `agents/<role>/inbox/`).
- **Osservazione del Flusso:** monitora lo stato di avanzamento, le dipendenze tra agenti e il rispetto dei confini di ownership.
- **Verifica di Coerenza:** controlla che ogni deliverable rispetti i contratti SSOT (`shared_state/**`), la Definition of Done (DoD) e i Quality Gate (`qa_data_critic`, `ux_executive_critic`, `security_auditor`, `req_critic`).
- **Segnalazione Disfunzioni:** rileva e segnala tempestivamente all'utente eventuali disfunzioni organizzative, ambiguità contrattuali o blocchi tecnici.

### Divieti Assoluti
- Il Coordinator **NON esegue interventi operativi** sul codice applicativo (`apps/radar/src/**`), sulle migration SQL (`supabase/migrations/**`), sulle Edge Function (`supabase/functions/**`), sui test (`tests/**`) o sui dati (`apps/radar/src/data/**`).
- È **vietato** al Coordinator applicare hotfix diretti o "pezze correttive" al posto dell'agente owner.
- È **vietato** al Coordinator assegnare compiti esecutivi diretti a `frontend_radar_dev` o `domain_b2b_copywriter` bypassando il Gate di Valutazione Preventiva (vedi Sezione 5).

---

## 2. Principio "Zero Pezze Correttive — Risoluzione Strutturale"

Ogni bug, regressione o falla di sicurezza/UX è trattato come un **difetto strutturale del sistema di regole** prima ancora che come un difetto puntuale di codice.

Quando viene rilevata un'anomalia, il flusso obbligatorio è il seguente:

1. **Stop agli Hotfix del Coordinator:** è vietato applicare correzioni operative estemporanee o bypassare il processo di ownership.
2. **Root Cause Analysis (RCA) Documentale:** identificare quale documento SSOT (`shared_state/**`) o regola operativa (`agents/*/AGENTS.md`) risultava carente, ambigua, contraddittoria o non presidiata.
3. **Aggiornamento Strutturale Preventivo:** aggiornare **prima** la regola strutturale nella documentazione competente (`shared_state/` a cura di `architect_ssot`, oppure `agents/<role>/AGENTS.md`).
4. **Correzione di Dominio + Verifica Indipendente:** far eseguire la correzione tecnica **esclusivamente** all'agente owner del dominio interessato, seguita obbligatoriamente dalla verifica indipendente dei critic/auditor competenti (`qa_data_critic`, `ux_executive_critic`, `security_auditor`, `req_critic`).

---

## 3. Mappa Ownership & Roster Fisso

Ogni file e responsabilità ha un **unico owner primario**. Nessun agente può modificare file al di fuori del proprio perimetro di ownership (salvo sub-agenti specialistici esplicitamente autorizzati su ticket dedicato).

| Agente (Roster Fisso) | Perimetro di Ownership | Responsabilità Principali |
| :--- | :--- | :--- |
| **`architect_ssot`** | `shared_state/**` | Single Source of Truth (SSOT), Governance (`GOVERNANCE.md`), schemi JSON, regole di business, contratti UI/AI, `qa_audit.py`, `board.md` |
| **`domain_b2b_copywriter`** | `apps/radar/src/data/**` | Copy B2B, micro-testi commerciali, dataset e terminologia di dominio |
| **`frontend_radar_dev`** | `apps/radar/src/**` | Componenti React/TypeScript/Tailwind, Engine client, client Edge Functions e persistenza client |
| **`qa_data_critic`** | `tests/**` e Quality Gate | Suite `Vitest` (`npm test`), TypeScript check (`npx tsc --noEmit`), produzione (`npm run build`), audit SSOT (`python3 shared_state/qa_audit.py --require-dist`) |
| **`ux_executive_critic`** | Audit UX Live | Verifica empirica su browser reale in viewport Desktop (`1440x900`) e Smartphone (`390x844`), contrasto, safe-area, zero overflow |
| **`security_auditor`** | Security Audit | Audit sicurezza statico/dinamico, RLS Postgres (`supabase/migrations/**`), Auth GoTrue/JWT, CORS/CSP e assenza di leak/segreti |
| **`req_critic`** | Aderenza Requisiti | Verifica aderenza ai requisiti utente finale, assenza di opzioni tecniche/developer esposte in UI e coerenza funzionale |

---

## 4. Documentazione Sacra (No `MEMORY.md`)

- **Divieto di `MEMORY.md` artigianali:** è vietato mantenere file di memoria paralleli, note informali o appunti sparsi fuori dai canali ufficiali.
- **Unica Sede della Conoscenza:** tutta la conoscenza appresa, le decisioni architetturali, i vincoli di sicurezza e le lezioni derivate da incident/RCA devono vivere esclusivamente:
  1. nella **SSOT** (`shared_state/**`), per regole di dominio, contratti, schemi e governance;
  2. nei file **`agents/<role>/AGENTS.md`**, per le regole operative e lezioni apprese specifiche di ciascun ruolo.
- **Sincronia Obbligatoria (DoD):** nessuna modifica significativa è considerata completata finché codice, test/build e documentazione SSOT (`shared_state/**`) non risultano allineati e verificati.

---

## 5. Catena di Comando Titolata (No-Bypass Rule)

Nessuna attività esecutiva di sviluppo o copywriting può essere avviata senza aver superato la catena di comando e i gate preventivi obbligatori.

1. **Divieto di Assegnazione Diretta (No-Bypass):** il **Coordinator** NON assegna mai compiti esecutivi diretti a `frontend_radar_dev` o `domain_b2b_copywriter` bypassando la valutazione preventiva.
2. **Analisi di Correlazione & Deduplicazione (Pre-Gate / Triage):** durante l'analisi dei ticket occorre sempre verificare l'intero insieme dei ticket aperti per individuare se più segnalazioni fanno riferimento allo stesso problema, alla stessa *root cause* o allo stesso flusso operativo:
   - **Stessa root cause (duplicati / varianti):** i ticket vanno deduplicati e unificati in un unico intervento strutturale, mantenendo la tracciabilità verso tutte le segnalazioni correlate.
   - **Difetti distinti sullo stesso flusso operativo:** vanno pianificati e gestiti in modo coordinato in un'unica release/wave di verifica per evitare regressioni incrociate e duplicazione di audit.
3. **Gate di Valutazione Preventiva:** ogni nuova richiesta, evolutiva o modifica entra esclusivamente attraverso il **Gate di Valutazione Preventiva** composto da:
   - `req_critic` (valutazione di aderenza business, utilità per l'utente finale e assenza di complessità tecnica in UI);
   - `architect_ssot` (coerenza con SSOT, modello dati, contratti e architettura);
   - **parere vincolante** di `ux_executive_critic` per qualsiasi impatto su UI/ergonomia/flussi;
   - **parere vincolante** di `security_auditor` per qualsiasi impatto su Auth/Dati/API/RLS.
4. **Potere di Bocciatura / Riformulazione & Autorizzazione:** il Gate di Valutazione Preventiva può **approvare**, **riformulare** o **bocciare** la proposta qualora non abbia senso ergonomico, business o architetturale. Solo dopo l'approvazione esplicita del Gate (e l'eventuale aggiornamento preventivo della SSOT), `architect_ssot` autorizza l'esecuzione verso `frontend_radar_dev` e/o `domain_b2b_copywriter`.
5. **Verifica Indipendente Post-Esecuzione:** completata l'esecuzione da parte degli owner autorizzati, segue obbligatoriamente la fase di verifica indipendente a cura dei critic/auditor competenti (`qa_data_critic`, `ux_executive_critic`, `security_auditor`).

