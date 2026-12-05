# QA Data & Engine Report — WBS-08 .. WBS-27 (v2.9)

**Agente:** `qa_data_critic` (`@qa_critic`)  
**Esito:** **PASS**  
**Data:** 2026-12-05

---

## 1. Riepilogo Esecuzione (App v2.9 / WBS-27)

| Suite / Strumento | Comando | Risultato |
| :--- | :--- | :--- |
| Node.js Deterministic Engine, Salesia Copilot & Postgres Suite | `node --test tests/engine.test.mjs` | **24/24 PASS** (0 fail, 0 skipped) |
| SSOT & Standalone Build Audit | `python shared_state/qa_audit.py --require-dist` | **48/48 PASS** (0 warnings, 0 failed) |

---

## 2. Verifiche WBS-27 (`tests/engine.test.mjs`)

- **Zero Fallback Silenzioso su `accounts[0]` & Rilevamento Nuove Aziende:** verificato sul verbatim `"Ho parlato con il Direttore vendite di Verdi Gioiello SpA su Collection: urgenza per problemi di cashflow, proposto demo e benchmark 2026-12-30."` che `account_id === null`, `isNewAccountCandidate === true`, `proposedAccountName === "Verdi Gioiello SpA"`, `need_center_name === "5. Debt Collection & NPL"`, `ancoraggio === "L2 Attivo (Decision Maker)"`, `statoNeed === "1. Progetto Aperto / Urgenza"`, `prossimaAzione` include `"proposto demo e benchmark"`, `dataScadenzaAzione === "2026-12-30"`.
- **Q&A Azionabile (`generateSalesiaChatReply`):** verificati query su `churn`, `sponsor`, `priorità oggi`, `brief account` (`Rossi Meccanica SpA`) e `competitor`.
- **Integrità Totale:** 24/24 suite deterministiche + 48/48 check `qa_audit.py` su `apps/radar/dist/index.html` (`229,727` chars) superati.
