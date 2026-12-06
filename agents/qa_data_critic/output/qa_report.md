# QA Data & Engine Report — TKT-244258 & TKT-734027 (Step 3)

**Agente:** `qa_data_critic`  
**Esito:** **PASS**  
**Data:** 2026-12-06

---

## 1. Riepilogo Esecuzione Quality Gate

| Suite / Strumento | Comando | Risultato |
| :--- | :--- | :--- |
| Vitest Unit & Engine Suite | `cd apps/radar && npm test` | **39/39 PASS** (0 fail, 0 skipped) |
| TypeScript Type Check | `cd apps/radar && npx tsc --noEmit` | **PASS** (exit code 0) |
| Vite Production Build | `cd apps/radar && npm run build` | **PASS** (`dist/index.html` 1.53 kB, `dist/assets/index-BDLWvM5g.css` 43.22 kB, `dist/assets/index-CgT1_z6E.js` 371.34 kB) |
| SSOT & Build Integrity Audit | `python3 shared_state/qa_audit.py --require-dist` | **50/50 PASS** (0 warnings, 0 failed) |

---

## 2. Nuovi Test Unitari Aggiunti (`apps/radar/src/engine/__tests__/engine.test.ts`)

1. **Meta-domanda `"Come mai non hai generato un'evolutiva?"` (`TKT-244258`):**
   - Verificato `isMetaSalesiaQuestion === true`, `detectSupportIntent === false`, `classifySalesiaIntent === "chat"` sia con che senza `selectedAccountId`.
   - Verificato `processSalesiaMessage` (offline fallback con e senza `selectedAccountId` / `chatHistory`, e anche con payload LLM simulato che restituisce erroneamente `intent: "verbatim"` + `detected_is_verbatim: true` + `account_id`): `intent === "chat"`, `extraction === null`, `ticketDraft === undefined`, nessun `account_id` associato, risposta in italiano business chiaro (con contesto da `chatHistory` quando presente) e assenza di gergo tecnico (`regex`, `prompt`, `ui_mobile`, `data_sync`).
2. **Richiesta evolutiva azionabile `"Vorrei rimuovere il termine tecnico Supabase dal pulsante di Salesia"` (`TKT-244258` / `TKT-734027`):**
   - Verificato `intent === "support"`, `extraction === null`, `ticketDraft.type === "enhancement"`, `ticketDraft.severity` e `ticketDraft.area` validi nelle rispettive allowlist (`ALLOWED_TICKET_SEVERITIES`, `ALLOWED_TICKET_AREAS`), e assenza di codici enum tecnici (`ui_mobile`, `data_sync`) in `reply`.
3. **Validazione allowlist su payload LLM anomalo (`TKT-244258`):**
   - Verificato `processSalesiaMessage` con payload LLM simulato contenente valori non ammessi (`ticket_type: "arbitrary_sql_injection"`, `ticket_severity: "ultra_mega_critical"`, `ticket_area: "internal_db_table"`): fallback deterministico sulle allowlist `ALLOWED_TICKET_TYPES`, `ALLOWED_TICKET_SEVERITIES`, `ALLOWED_TICKET_AREAS` senza esporre i valori anomali o codici enum tecnici in `reply`.
