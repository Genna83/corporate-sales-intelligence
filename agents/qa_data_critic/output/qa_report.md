# QA Data & Engine Report — TKT-319406 & TKT-182432 (Step 3)

**Agente:** `qa_data_critic_2`  
**Esito:** **PASS**  
**Data:** 2026-12-06

---

## 1. Riepilogo Esecuzione Quality Gate

| Suite / Strumento | Comando | Risultato |
| :--- | :--- | :--- |
| Vitest Unit & Engine Suite | `cd apps/radar && npm test` | **42/42 PASS** (0 fail, 0 skipped) |
| TypeScript Type Check | `cd apps/radar && npx tsc --noEmit` | **PASS** (exit code 0) |
| Vite Production Build | `cd apps/radar && npm run build` | **PASS** (`dist/index.html` 1.53 kB, `dist/assets/index-u5ohV5aB.css` 43.41 kB, `dist/assets/index-BM1krcir.js` 371.06 kB) |
| SSOT & Build Integrity Audit | `python3 shared_state/qa_audit.py --require-dist` | **50/50 PASS** (0 warnings, 0 failed) |

---

## 2. Nuovi Test Unitari Aggiunti (`apps/radar/src/engine/__tests__/engine.test.ts`)

1. **`TKT-319406` — Chat generica & Portfolio Mode (`selectedAccountId: null` / `resolveEffectiveAccountId`):**
   - Verificato `resolveEffectiveAccountId("Quali clienti hanno il potenziale più alto?", DEMO_ACCOUNTS, null) === null` e `resolveEffectiveAccountId("Dammi un pitch commerciale", DEMO_ACCOUNTS, null) === null`.
   - Verificato che domande generiche di portafoglio (`"Quali account sono a rischio churn?"`, `"Quali sono le priorità del portafoglio?"`) restituiscano `effectiveAccountId === null` anche in presenza di `selectedAccountId` valorizzato.
   - Verificato `generateSalesiaChatReply("Dammi un pitch commerciale", DEMO_ACCOUNTS, BATTLECARDS, null)`: nessun fallback implicito su `accounts[0]`.
   - Verificato `processSalesiaMessage` con mock `fetch` su `salesia-llm`: per chat generiche in Portfolio Mode o domande di portafoglio, il payload inviato contiene `selectedAccountId: null` e `similarityContext: null`, e il risultato espone `effectiveAccountId: null`.

2. **`TKT-319406` — Riferimento esplicito / deittico:**
   - Verificato `resolveEffectiveAccountId("Prepara un brief per questo account", DEMO_ACCOUNTS, DEMO_ACCOUNTS[0].id) === DEMO_ACCOUNTS[0].id` e `resolveEffectiveAccountId("Fammi un brief su Rossi Meccanica", DEMO_ACCOUNTS, null) === DEMO_ACCOUNTS[0].id`.
   - Verificato `processSalesiaMessage` (sia online con mock `fetch` sia in fallback offline locale): invia `selectedAccountId` e `similarityContext` valorizzati sull'account target, espone `effectiveAccountId === DEMO_ACCOUNTS[0].id` e produce un brief mirato sull'account.

3. **`TKT-182432` — `matchesAccountSearch(account, query)`:**
   - Verificato comportamento su query vuota/spazi (`true`), account nullo (`false`) e query non corrispondente (`false`).
   - Verificato match case-insensitive su tutti gli 8 campi canonici: `accountName`, `piva`, `citta`, `businessInfo.provincia`, `clusterAteco`, `businessInfo.atecoDesc`, `businessInfo.gruppo`, `kamOwner`.
