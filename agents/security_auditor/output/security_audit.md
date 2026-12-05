# Application & Cloud Security Audit — Corporate Account Intelligence & Whitespace Radar

**Auditor:** `security_auditor`  
**Data:** 2026-12-05  
**Scope:** `apps/radar/src/**`, `apps/radar/public/**`, `supabase/functions/salesia-llm/index.ts`, `supabase/migrations/*.sql`, `.github/workflows/*.yml`, `Dockerfile`, `cloudbuild.yaml`, `scripts/**`  
**Verdetto Complessivo:** **NON IDONEO ALLA PRODUZIONE (CRITICAL RISK)** — L'applicazione espone pubblicamente dati aziendali e personali reali di 1.428 imprese italiane nel bundle statico e su Supabase senza autenticazione, e espone la Edge Function `salesia-llm` senza verifica dell'identità utente.

---

## 1. Executive Summary & Matrice dei Rischi

| ID | Severità | Titolo | Componente / File | Impatto |
|---|---|---|---|---|
| **SEC-01** | **CRITICAL** | Esposizione pubblica di 1.428 aziende reali, dati finanziari e PII nel bundle statico (`dist/`) | `apps/radar/src/data/realWatchlist.json` (5.8 MB), `apps/radar/public/similarityCache.json` (9.7 MB), `deploy-pages.yml` | Data breach immediato: chiunque visiti GitHub Pages o Cloud Run scarica l'intero dataset in chiaro |
| **SEC-02** | **CRITICAL** | Assenza totale di Autenticazione & RLS non applicata/incompleta su Supabase (`anon` key pubblica) | `apps/radar/src/App.tsx`, `supabaseClient.ts`, `001_auth_rls_hardening.sql`, `002`, `003`, `supabase-sql.yml` | Lettura/scrittura/cancellazione non autenticata sull'intero DB Postgres via PostgREST |
| **SEC-03** | **CRITICAL** | Edge Function `salesia-llm` priva di verifica JWT/ruolo utente | `supabase/functions/salesia-llm/index.ts`, `salesia.ts` | Abuso illimitato della quota `GEMINI_API_KEY` (DoS economico), proxy LLM aperto, prompt injection |
| **SEC-04** | **HIGH** | CORS wildcard (`*`), assenza di limiti payload e information disclosure in `salesia-llm` | `supabase/functions/salesia-llm/index.ts` (L3-7, L25-67, L166, L193) | Richieste cross-origin da siti terzi, token inflation su Gemini, leak di stack/errori API |
| **SEC-05** | **HIGH** | Persistenza in chiaro su `localStorage` e assenza di teardown sessione | `apps/radar/src/engine/store.ts`, `supabaseClient.ts` | Dati sensibili e ticket restano nel browser anche dopo chiusura; rischio su postazioni condivise |
| **SEC-06** | **MEDIUM** | Hook globali `window.Radar*` e validazione debole su Import JSON | `store.ts`, `supabaseClient.ts`, `salesia.ts`, `kpi.ts`, `constants.ts` | Superficie di manipolazione stato client-side e import di payload malformati verso Supabase |
| **SEC-07** | **MEDIUM** | Assenza di HTTP Security Headers (CSP, X-Frame-Options, nosniff) & Cloud Run `--allow-unauthenticated` | `apps/radar/nginx.conf`, `apps/radar/index.html`, `cloudbuild.yaml` | Esposizione a clickjacking e assenza di defense-in-depth contro XSS |
| **SEC-08** | **MEDIUM** | Pipeline CI/CD: `001_auth_rls_hardening.sql` esclusa da `supabase-sql.yml` e `similarity-batch.yml` pubblica dati su `main` | `.github/workflows/supabase-sql.yml`, `similarity-batch.yml`, `scripts/import_watchlist.py` | Drift di sicurezza tra repo e DB live; persistenza dati reali nella history Git |

---

## 2. Analisi Dettagliata delle Vulnerabilità

### SEC-01 [CRITICAL] — Esposizione Dati Reali nel Bundle Pubblico (GitHub Pages & Cloud Run)
- **Evidenze:**
  - `apps/radar/src/data/realWatchlist.ts` importa staticamente `apps/radar/src/data/realWatchlist.json` (**5.8 MB**).
  - `apps/radar/src/hooks/useRadarStore.ts` (L2, L33, L40) e `apps/radar/src/engine/store.ts` (L18) includono `REAL_WATCHLIST_ACCOUNTS` e `BUSINESS_INFO_BY_ID` nel bundle Vite.
  - Il build di produzione (`apps/radar/dist/assets/index-CBoGxYy_.js`) pesa **5.4 MB** perché incorpora l'intero JSON in chiaro.
  - `apps/radar/public/similarityCache.json` (**9.7 MB**) viene copiato integralmente in `apps/radar/dist/similarityCache.json` ed esposto come asset statico pubblico.
  - `.github/workflows/deploy-pages.yml` pubblica `apps/radar/dist` su GitHub Pages; `cloudbuild.yaml` (L29) pubblica il container Nginx con `--allow-unauthenticated`.
- **Dati esposti (verificati sul file):**
  - **1.428 aziende reali** (es. Saras S.p.A., Lidl Italia S.r.l., Ferrari S.p.A., Italiana Petroli S.p.A., ecc.) con Partita IVA (`piva`), sede, fatturato, `acvAttuale`, `potenzialeStimato`, `kamOwner`, `noteStrategiche` e matrice `needCenters`.
  - **1.040 indirizzi email**, **1.116 numeri di telefono**, **1.145 nominativi di `titolareEffettivo`** (persone fisiche -> dato personale GDPR), **1.324 record finanziari** (`ebitda`, `pfn`, `dscr`, `pfnEbitda`, `patrimonioNetto`, `cgsScore`, `eventiNegativi`).
- **Nota critica:** Aggiungere una schermata di Login in React **NON risolve** questo problema se `realWatchlist.json` resta importato nel bundle JS o se `similarityCache.json` resta in `public/`: qualsiasi utente non autenticato può scaricare `assets/index-*.js` e `/similarityCache.json` direttamente via HTTP/DevTools.

---

### SEC-02 [CRITICAL] — Assenza di Autenticazione & RLS Incompleta/Non Applicata su Supabase
- **Evidenze:**
  - `apps/radar/src/engine/supabaseClient.ts` (L7-12, L188-193) contiene `SUPABASE_CONFIG.url`, `publishableKey` e `anonJwt` (JWT firmato con `role: "anon"`). Tutte le chiamate PostgREST (`supabaseFetch`) usano `Authorization: Bearer ${SUPABASE_CONFIG.anonJwt}` senza sessione utente.
  - `apps/radar/src/App.tsx` renderizza immediatamente tutte le viste (`ExecutiveDashboard`, `AccountDetail`, `OpportunityRadar`, `SalesiaCopilot`, `BattlecardsView`) senza alcun gate di autenticazione.
  - `.github/workflows/supabase-sql.yml` (L18) esegue **solo** `002_similarity_archetypes.sql` e `003_support_tickets_analytics.sql`, saltando `001_auth_rls_hardening.sql`.
  - Anche qualora `001_auth_rls_hardening.sql` venisse applicata, presenta **lacune gravi**:
    1. **Tabelle scoperte senza RLS:** `account_archetypes`, `account_similarity_matches` (`002`) e `support_tickets`, `support_ticket_events` (`003`) non hanno `ENABLE ROW LEVEL SECURITY` né policy. Con la `anon` key pubblica restano leggibili/scrivibili da chiunque via `/rest/v1/`.
    2. **Policy permissive in `001`:** `authenticated_read_accounts` ha `using (true)`; `authenticated_write_accounts` consente scrittura se `owner_user_id is null` (vero per tutte le righe seedate); `need_centers`, `kpi_snapshots`, `salesia_interactions` hanno `using (true) with check (true)` per qualsiasi utente `authenticated`.
    3. **Auto-seeding lato client:** `syncWithSupabaseMaster` (`store.ts` L306-322) chiama `upsertAccountsToSupabase(fallbackAccounts)` dal browser se la tabella `accounts` è vuota — pattern incompatibile con una RLS sicura.
    4. **Script CLI con chiave pubblica:** `scripts/import_watchlist.py` (L19) usa `sb_publishable_...` invece di `SUPABASE_SERVICE_ROLE_KEY`.

---

### SEC-03 [CRITICAL] — Edge Function `salesia-llm` Aperta Senza Verifica JWT / Ruolo
- **Evidenze:**
  - `supabase/functions/salesia-llm/index.ts` non legge né valida l'header `Authorization`.
  - `apps/radar/src/engine/salesia.ts` (L926-927) invia `Authorization: Bearer ${SUPABASE_CONFIG.anonJwt}`.
  - La Edge Function utilizza `Deno.env.get("GEMINI_API_KEY")` (L17) per chiamare `generativelanguage.googleapis.com` (`gemini-3.5-flash-lite`).
- **Impatto:**
  - Anche con la verifica JWT standard del gateway Supabase attiva, l'`anonJwt` (che è pubblico nel bundle JS) è un JWT valido firmato da Supabase (`role: "anon"`). Un attaccante può invocare direttamente `POST /functions/v1/salesia-llm` usando l'`anonJwt` estratto dal frontend, consumando l'intera quota `GEMINI_API_KEY` (danno economico / DoS del servizio AI).
  - Inoltre, il client invia nel body `accounts`, `kpis`, `battlecards`, `recentInteractions`, `chatHistory` che vengono serializzati direttamente dentro `systemInstruction` (L60-82): un attaccante può inviare prompt arbitrari sfruttando l'endpoint come proxy Gemini gratuito.

---

### SEC-04 [HIGH] — CORS Permissivo, Assenza Input Validation & Error Disclosure (`salesia-llm`)
- **Evidenze in `supabase/functions/salesia-llm/index.ts`:**
  - **CORS Wildcard (L4):** `"Access-Control-Allow-Origin": "*"` permette chiamate da qualsiasi dominio terzo.
  - **Assenza di limiti su payload e array (L25-67, L133-141):** `message` non ha `maxLength`; `accounts` non ha limite di cardinalità (vengono mappati tutti gli elementi in `dbContext`), consentendo payload enormi e prompt bloat.
  - **Information Disclosure (L166, L193):** Gli errori di Gemini (`errText`) e le eccezioni runtime (`String(err)`) vengono restituiti nel body HTTP al client.

---

### SEC-05 [HIGH] — Sicurezza `localStorage` e Persistenza Dati Sensibili
- **Evidenze:**
  - `apps/radar/src/engine/store.ts` salva in `localStorage` (`radar_accounts_v1`, `radar_snapshots_v1`) e `supabaseClient.ts` salva `radar_support_tickets_v1` e `radar_salesia_feedback_v1`.
  - Non esiste alcuna logica di pulizia (`localStorage.clear()` / `removeItem`) su logout o cambio utente.
  - Anche se `saveAccounts` rimuove `businessInfo` prima del salvataggio su `localStorage` (L91), `loadAccounts` lo re-idrata da `BUSINESS_INFO_BY_ID` (`realWatchlist.ts`). Rimosso `realWatchlist.json` dal bundle, i dati di portafoglio resterebbero comunque in `radar_accounts_v1` se non vengono cancellati al `signOut()`.

---

### SEC-06 [MEDIUM] — XSS, Sanitizzazione Input/Link & Oggetti Globali `window`
- **XSS:** Verifica statica positiva — **nessun** uso di `dangerouslySetInnerHTML`, `innerHTML`, `eval()`, `new Function()` o `document.write()` in `apps/radar/src/`. React esegue l'escaping automatico su JSX (chat Salesia, note, ticket, nomi account).
- **Link `mailto:` / `tel:` (`AccountDetail.tsx` L636, L645):** Il prefisso `mailto:` / `tel:` è hardcoded (non permette `javascript:`), ma i valori `bi.email` e `bi.telefono` non sono validati contro caratteri di controllo/newline o formati anomali in caso di import JSON.
- **Import JSON (`store.ts` L33-67, `useRadarStore.ts` L274-284):** `validateImportedAccounts` verifica solo `id`, `accountName` e `needCenters.length === 6`. Manca un limite di dimensione file/record e una validazione rigorosa dei tipi/campi prima di eseguire `upsertAccountsToSupabase`.
- **Global Namespace:** `window.RadarSupabase`, `window.RadarStore`, `window.RadarKPI`, `window.RadarConstants`, `window.SalesiaEngine` espongono configurazione e metodi direttamente in console/DOM. Rimuovere in produzione.

---

### SEC-07 [MEDIUM] — Security Headers Mancanti & Deploy Pubblico
- `apps/radar/nginx.conf` non imposta `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
- `apps/radar/index.html` non definisce `<meta http-equiv="Content-Security-Policy" ...>` (necessario per GitHub Pages dove non si controllano gli header HTTP).

---

### SEC-08 [MEDIUM] — CI/CD & History Git
- `.github/workflows/deploy-supabase.yml` e `supabase-sql.yml` usano correttamente `${{ secrets.SUPABASE_ACCESS_TOKEN }}`, e `.gitignore` esclude `.env*`, `*.pem`, `*.key`.
- Tuttavia:
  - `similarity-batch.yml` ha `permissions: contents: write` e committa `apps/radar/public/similarityCache.json` su `main`, rendendo pubblico il dataset su GitHub Pages.
  - `realWatchlist.json` e `similarityCache.json` sono già presenti nella **history Git** del repository: se il repository è pubblico (o accessibile a terzi), è necessario renderlo **Private** e, in caso di esposizione precedente, eseguire `git filter-repo` + rotazione di eventuali segreti/chiavi.

---

## 3. Architettura Esatta per Ruolo Unico `admin` Iniziale

L'obiettivo è blindare l'intera piattaforma con un **ruolo unico `admin` iniziale** (predisposto per future estensioni RBAC `kam` / `manager`), garantendo che **nessun dato aziendale o endpoint AI sia accessibile senza login valido**.

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Browser (GitHub Pages / Cloud Run — ZERO dati reali nel bundle dist/)   │
│                                                                         │
│  [1] App Mount -> supabase.auth.getSession()                            │
│      ├─ Nessuna sessione / role !== 'admin' -> <LoginScreen />          │
│      └─ Sessione valida (role === 'admin') -> Fetch dati da Supabase    │
│                                                                         │
│  [2] Tutte le chiamate REST & Edge usano:                               │
│      Authorization: Bearer <session.access_token>  (NO anonJwt!)        │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ HTTPS + User JWT
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Supabase Cloud                                                          │
│                                                                         │
│  [A] Auth (GoTrue)                                                      │
│      - Public Signup: DISABLED                                          │
│      - Utente Admin creato da Dashboard/Admin API con:                  │
│        app_metadata: { "role": "admin" }                                │
│                                                                         │
│  [B] PostgREST + Postgres RLS (FORCE ROW LEVEL SECURITY su 8 tabelle)   │
│      - Policy unica su tutte le tabelle:                                │
│        to authenticated                                                 │
│        using (public.is_admin()) with check (public.is_admin())         │
│      - anon: 0 permessi (accesso negato su tutto)                       │
│                                                                         │
│  [C] Edge Function `salesia-llm`                                        │
│      - Verifica `supabase.auth.getUser(jwt)`                            │
│      - Controlla `user.app_metadata?.role === "admin"` (401/403)        │
│      - CORS ristretto a ALLOWED_ORIGIN                                  │
│      - Validazione input (maxLength, maxAccounts) + errori sanitizzati  │
└─────────────────────────────────────────────────────────────────────────┘
```

### Step 1 — Rimozione Dataset Sensibile dal Bundle Pubblico
1. **Rimuovere `apps/radar/src/data/realWatchlist.json`** dal codice sorgente frontend (spostarlo in `scripts/seed_data/realWatchlist.json` e aggiungerlo a `.gitignore`, oppure mantenerlo solo in storage privato).
2. **Rimuovere `apps/radar/public/similarityCache.json`** dalla cartella `public/` (e aggiornare `similarity-batch.yml` affinché scriva i risultati direttamente su Postgres `account_archetypes` / `account_similarity_matches` tramite `SUPABASE_SERVICE_ROLE_KEY`, non su GitHub Pages).
3. In `apps/radar/src/data/realWatchlist.ts`, esportare array vuoto `[]` (o usare `demoAccounts.ts` solo in modalità test/dev esplicita `import.meta.env.DEV`).
4. In `useRadarStore.ts` e `store.ts`:
   - Rimuovere l'inizializzazione sincrona con `REAL_WATCHLIST_ACCOUNTS` e l'auto-seeding client-side (`upsertAccountsToSupabase(fallbackAccounts)`).
   - Avviare `syncWithSupabaseMaster()` **solo dopo** che l'autenticazione `admin` è confermata.
   - Aggiungere la colonna `business_info jsonb default '{}'::jsonb` su `public.accounts` (o tabella dedicata) così `businessInfo` viene caricato da Postgres post-login invece che da un JSON statico nel bundle.
5. Aggiornare `scripts/import_watchlist.py` per leggere `SUPABASE_SERVICE_ROLE_KEY` da variabile d'ambiente (`os.environ["SUPABASE_SERVICE_ROLE_KEY"]`) e popolare il DB offline/CI.

### Step 2 — Supabase Auth + Login Screen (Ruolo `admin`)
1. **Configurazione Supabase Dashboard:**
   - `Authentication -> Providers -> Email`: abilitare Email/Password, **disabilitare "Enable Signups"** (nessuno può auto-registrarsi).
   - Creare l'utente admin iniziale e impostare via SQL/Admin API:
     ```sql
     update auth.users
     set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
     where email = 'admin@<tuodominio>.it';
     ```
     *(Nota: usare **sempre** `app_metadata`, mai `user_metadata`, perché `user_metadata` è modificabile dall'utente stesso via `supabase.auth.updateUser()`).*
2. **Frontend Auth (`apps/radar/src/engine/auth.ts` + `<LoginScreen />`):**
   - Integrare `@supabase/supabase-js` (o wrapper leggero su `/auth/v1/token?grant_type=password`, `/auth/v1/logout`, `/auth/v1/user` con refresh token automatico).
   - Esporre `getAccessToken()` che restituisce il `session.access_token` corrente (mai `anonJwt`!).
   - In `App.tsx`:
     - Mostrare `<LoginScreen />` finché `authState.status !== "authenticated"` o `authState.role !== "admin"`.
     - Aggiungere pulsante **Esci (Logout)** in `Sidebar` / `Header` che esegue `signOut()` e **pulisce tutte le chiavi dati in `localStorage`** (`radar_accounts_v1`, `radar_snapshots_v1`, `radar_support_tickets_v1`, `radar_salesia_feedback_v1`).

### Step 3 — Hardening Supabase RLS (`supabase/migrations/004_admin_only_rls.sql`)
Creare e applicare tramite `supabase-sql.yml` la migration `004_admin_only_rls.sql` per blindare **tutte le 8 tabelle**:

```sql
-- Funzione helper immutabile su claim JWT server-side (app_metadata)
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

-- Abilita & forza RLS su tutte le tabelle (incluse 002 e 003)
alter table if exists public.accounts enable row level security;
alter table if exists public.need_centers enable row level security;
alter table if exists public.kpi_snapshots enable row level security;
alter table if exists public.salesia_interactions enable row level security;
alter table if exists public.account_archetypes enable row level security;
alter table if exists public.account_similarity_matches enable row level security;
alter table if exists public.support_tickets enable row level security;
alter table if exists public.support_ticket_events enable row level security;

-- Rimozione policy permissive precedenti
drop policy if exists "authenticated_read_accounts" on public.accounts;
drop policy if exists "authenticated_write_accounts" on public.accounts;
drop policy if exists "authenticated_all_need_centers" on public.need_centers;
drop policy if exists "authenticated_all_snapshots" on public.kpi_snapshots;
drop policy if exists "authenticated_all_interactions" on public.salesia_interactions;

-- Policy rigorose: solo utenti authenticated con app_metadata.role = 'admin'
create policy "admin_all_accounts" on public.accounts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin_all_need_centers" on public.need_centers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin_all_kpi_snapshots" on public.kpi_snapshots
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin_all_salesia_interactions" on public.salesia_interactions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin_all_account_archetypes" on public.account_archetypes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin_all_similarity_matches" on public.account_similarity_matches
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin_all_support_tickets" on public.support_tickets
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin_all_support_ticket_events" on public.support_ticket_events
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
```

### Step 4 — Hardening Edge Function `salesia-llm/index.ts`
1. **Verifica JWT + Ruolo `admin` obbligatoria:**
   ```ts
   import { createClient } from "jsr:@supabase/supabase-js@2";

   const authHeader = req.headers.get("Authorization") || "";
   const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
   if (!token) {
     return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: corsHeaders });
   }

   const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
   const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
   const authClient = createClient(supabaseUrl, supabaseAnonKey, {
     global: { headers: { Authorization: `Bearer ${token}` } }
   });
   const { data: { user }, error: authError } = await authClient.auth.getUser(token);
   if (authError || !user) {
     return new Response(JSON.stringify({ error: "invalid_token" }), { status: 401, headers: corsHeaders });
   }
   if (user.app_metadata?.role !== "admin") {
     return new Response(JSON.stringify({ error: "forbidden" }), { status: 403, headers: corsHeaders });
   }
   ```
2. **CORS Ristretto:** Sostituire `"*"` con `Deno.env.get("ALLOWED_ORIGIN") || "https://genna83.github.io"` (gestendo una allowlist se presenti sia GitHub Pages che Cloud Run/localhost).
3. **Input Validation & Limiti:**
   - `message.trim().length > 0 && message.length <= 4000`
   - `accounts` max 50 elementi (oppure leggere gli account pertinenti direttamente da Postgres via `authClient` RLS, eliminando il passaggio del portafoglio dal client).
   - `chatHistory` max 8 messaggi, ciascuno max 2000 caratteri.
4. **Error Handling:** Loggare `errText` lato server con `console.error`, restituire al client solo `{ error: "llm_unavailable", fallback: true }`.

### Step 5 — Hardening Client, Nginx & CI/CD
1. **Client (`supabaseClient.ts` & `salesia.ts`):**
   - Sostituire `Authorization: Bearer ${SUPABASE_CONFIG.anonJwt}` con `Authorization: Bearer ${accessToken}` (da sessione utente autenticata).
   - Rimuovere `window.Radar*` / `window.SalesiaEngine` (o limitarli a `import.meta.env.DEV`).
   - Aggiungere validazione RFC-like su `bi.email` (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`) e `bi.telefono` (`/^[+\d\s().-]{5,25}$/`) prima di renderizzare `mailto:` / `tel:` in `AccountDetail.tsx`.
   - In `validateImportedAccounts`: limitare dimensione file (es. <= 10 MB) e validare tipi scalari dei campi.
2. **Security Headers (`nginx.conf` e `index.html`):**
   - Aggiungere `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` e `Content-Security-Policy` ristretta (`connect-src 'self' https://joozsepyztpjmibwgyyb.supabase.co`).
3. **CI/CD & Repository:**
   - Impostare il repository GitHub su **Private** (e valutare `git filter-repo` per rimuovere `realWatchlist.json` / `similarityCache.json` dalla history se mai stato pubblico).
   - Aggiornare `.github/workflows/supabase-sql.yml` per applicare in ordine `001`, `002`, `003`, `004`.
   - Aggiornare `.github/workflows/similarity-batch.yml` per non committare dati sensibili in `apps/radar/public/`.

---

## 4. Checklist di Verifica Post-Remediation

- [ ] `apps/radar/dist/` non contiene `realWatchlist.json` né `similarityCache.json` (bundle JS < 500 KB).
- [ ] Un utente non autenticato vede esclusivamente `<LoginScreen />` e nessuna chiamata dati parte prima del login.
- [ ] Una richiesta `curl` verso `/rest/v1/accounts` (e tutte le altre 7 tabelle) con `anonJwt` restituisce `401` / `[]` (0 righe).
- [ ] Una richiesta `curl` verso `/functions/v1/salesia-llm` senza token o con `anonJwt` restituisce `401 Unauthorized`.
- [ ] Un utente autenticato senza `app_metadata.role = 'admin'` riceve `403 Forbidden` da `salesia-llm` e 0 righe da PostgREST.
- [ ] Il logout (`signOut`) svuota tutte le chiavi dati in `localStorage`.
