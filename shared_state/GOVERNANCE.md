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
