# Architettura & Piano di Migrazione — Stack Moderno (`apps/radar`)

**Autore:** `architect_ssot`  
**Target:** Migrazione di `apps/radar` da Vanilla JS + CDN + `build.py` a **Vite + React + TypeScript + Tailwind CSS compilato**  
**Vincoli di Invarianza (SSOT):**
- **Supabase Master** (schema Postgres, `anonJwt` Bearer, tabelle `accounts`, `need_centers`, `snapshots`, `salesia_interactions`, auto-repair seed) invariato.
- **Salesia AI Edge Function (`salesia-llm`)** e fallback locale (`radar_salesia_llm_config`) invariati.
- **Formule KPI** (`shared_state/rules/kpi_formulas.md`) e **Regole Diagnostiche** (`shared_state/rules/diagnosis_rules.md`) invariate.
- **Data Schema** (`shared_state/schemas/account_schema.json`) e **UI Contract** (`shared_state/ui/ui_contract.md`) invariati.

---

## 1. Struttura Cartelle Target (`apps/radar/`)

```text
apps/radar/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.ts
├── postcss.config.js
├── index.html
├── Dockerfile
├── nginx.conf
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── styles/
    │   └── index.css              # @tailwind base/components/utilities + @media print + variabili radar-*
    ├── types/
    │   └── domain.ts              # Tipi TS generati/allineati a account_schema.json
    ├── data/
    │   ├── demoAccounts.ts        # Ex src/data/demo_accounts.js tipizzato
    │   └── battlecards.ts         # Ex src/data/battlecards.js tipizzato
    ├── engine/
    │   ├── constants.ts           # Ex constants.js (enum, soglie, chiavi localStorage radar_*)
    │   ├── diagnosis.ts           # Ex diagnosis.js (computeRowDiagnosis, computeAccountDiagnosis)
    │   ├── kpi.ts                 # Ex kpi.js (SoW, Churn, LineRisk, Whitespace, Snapshot Delta)
    │   ├── supabaseClient.ts      # Ex supabaseClient.js (fetch REST/Edge Function tipizzato)
    │   ├── salesia.ts             # Ex salesia.js (parser verbatim + chiamata salesia-llm + fallback)
    │   └── store.ts               # Ex store.js (stato reattivo + localStorage mirror + sync Supabase)
    ├── hooks/
    │   ├── useRadarStore.ts       # Hook React (useSyncExternalStore / Context) sullo store
    │   └── useTheme.ts            # Gestione dark/light mode su <html> e radar_theme
    ├── components/
    │   ├── layout/
    │   │   ├── Sidebar.tsx
    │   │   └── Header.tsx         # Export/Import JSON, Salva Snapshot, Theme Toggle
    │   ├── charts/
    │   │   ├── PresidioChart.tsx  # Ex charts.js (distribuzione presidi)
    │   │   └── BubbleMatrix.tsx   # Ex charts.js (Relazione vs ACV / Potenziale)
    │   ├── modals/
    │   │   ├── AccountModal.tsx   # Creazione/Modifica Account
    │   │   └── SalesiaSettingsModal.tsx
    │   └── common/
    │       ├── ToastContainer.tsx # Ex toast.js
    │       └── KpiCard.tsx
    └── pages/
        ├── ExecutiveDashboard.tsx # Tab 1: Executive Overview & KPI + Delta Δ
        ├── AccountDetail.tsx      # Tab 2: Matrice 6 Centri di Bisogno + AI Strategic Advisor
        ├── SalesiaCopilot.tsx     # Tab 3: Chat/Verbatim Salesia AI
        └── BattlecardsView.tsx    # Tab 4: Battlecard Competitor
```

---

## 2. Mapping Moduli `engine/` → TypeScript

La logica di business pura viene migrata **1:1** senza alterare formule o side-effect:

| Modulo Attuale (`.js`) | Modulo Target (`.ts`) | Note di Migrazione |
|---|---|---|
| `src/engine/constants.js` | `src/engine/constants.ts` | Esportare `const` con `as const` per derivare i union types (`PresidioAttuale`, `Ancoraggio`, `SystemTrigger`, `STORAGE_KEYS`). |
| `src/engine/diagnosis.js` | `src/engine/diagnosis.ts` | Funzioni pure `computeRowDiagnosis(row, account)` e `computeAccountDiagnosis(account)` tipizzate con `NeedCenterRow` e `Account`. |
| `src/engine/kpi.js` | `src/engine/kpi.ts` | Funzioni pure per `sowPct`, `churnRisk`, `lineRisk`, `whitespace`, `computeSnapshotDelta`. Zero dipendenze dal DOM. |
| `src/engine/supabaseClient.js` | `src/engine/supabaseClient.ts` | Tipizzazione delle risposte Postgres (`AccountRow`, `NeedCenterRow`, `SnapshotRow`) e gestione `anonJwt` Bearer. |
| `src/engine/salesia.js` | `src/engine/salesia.ts` | Tipizzazione payload `salesia-llm`, gestione `radar_salesia_llm_config` e fallback locale deterministico. |
| `src/engine/store.js` | `src/engine/store.ts` | Mantiene pattern observer (`subscribe`/`getSnapshot`) compatibile con `React.useSyncExternalStore`, preservando `radar_intelligence_accounts_v2` e `radar_intelligence_snapshots_v1`. |

**Vantaggio immediato:** `tests/engine.test.mjs` (o Vitest) può continuare a testare direttamente `engine/` in modo deterministico.

---

## 3. Gestione Componenti React & Tailwind CSS

- **Rendering & Stato:** `views.js` e `app.js` (attualmente template string HTML + `innerHTML` + event delegation) vengono scomposti nei componenti React in `pages/` e `components/`.
- **Grafici (`charts.js`):** Migrazione a componenti React SVG/Canvas dedicati (`PresidioChart.tsx`, `BubbleMatrix.tsx`) oppure `recharts` leggero, mantenendo i colori semantici del contratto UI (`danger`, `success`, `info`, `warning`, `slate`).
- **Tailwind CSS Compilato:**
  - Rimozione del `<script src="https://cdn.tailwindcss.com">` e di `build.py`.
  - `tailwind.config.ts` con `darkMode: 'class'` e estensione `theme.extend.colors.radar` per tutte le classi `radar-*`.
  - `@media print` preservato in `src/styles/index.css` per nascondere sidebar/controlli in stampa.

---

## 4. Build & Dockerfile per Cloud Run

Sostituzione del singolo file `dist/index.html` generato da `build.py` con build standard Vite (`dist/` statico) servito da Nginx su porta `8080` (standard Cloud Run):

```dockerfile
# Stage 1: Build
FROM node:22-alpine AS builder
WORKDIR /app
COPY apps/radar/package*.json ./
RUN npm ci
COPY apps/radar/ ./
RUN npm run build

# Stage 2: Runtime Cloud Run
FROM nginx:alpine
COPY apps/radar/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
```

`nginx.conf` deve includere `listen 8080;`, compressione `gzip`, cache immutabile per `/assets/*` e fallback `try_files $uri $uri/ /index.html;` per il routing SPA.

---

## 5. Rischi e Mitigazioni

1. **Divergenza formule KPI / Diagnosi durante il porting:**  
   *Mitigazione:* Portare `engine/` per primo e validarlo con la suite `tests/engine.test.mjs` + `shared_state/qa_audit.py` prima di costruire la UI React.
2. **Regressioni su `localStorage` o sync Supabase:**  
   *Mitigazione:* Mantenere identiche le chiavi `radar_intelligence_accounts_v2`, `radar_intelligence_snapshots_v1`, `radar_theme`, `radar_salesia_llm_config` e il mapping snake_case ↔ camelCase in `supabaseClient.ts`.
3. **Perdita compatibilità `qa_audit.py`:**  
   *Mitigazione:* Aggiornare `shared_state/qa_audit.py` nella fase finale per verificare `apps/radar/dist/index.html` generato da Vite (al posto del bundle `build.py`).

---

## 6. Piano di Migrazione (Fasi WBS Proposte)

- **Fase 1 — Scaffolding & Types:** Setup `package.json`, Vite, TS, Tailwind compilato (`radar-*`), `src/types/domain.ts`, `src/data/*.ts`.
- **Fase 2 — Engine Porting & Test:** Migrazione `src/engine/*.ts` + validazione test deterministici (`kpi`, `diagnosis`, `salesia`, `supabaseClient`).
- **Fase 3 — UI React & Charts:** Implementazione `layout/`, `pages/` (4 tab), `charts/`, `modals/`, `ToastContainer`, `@media print`.
- **Fase 4 — Containerizzazione & QA:** Aggiunta `Dockerfile` + `nginx.conf` per Cloud Run, aggiornamento `qa_audit.py` e audit UX/E2E completo.
