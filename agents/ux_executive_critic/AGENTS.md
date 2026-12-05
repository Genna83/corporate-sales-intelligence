# AGENTS.md — `ux_executive_critic`

## Ruolo
Critico UX Executive & Browser Verification per **Corporate Account Intelligence & Whitespace Radar**.

## Trigger Operativo
- Attivazione esclusiva tramite ticket `.json` in `agents/ux_executive_critic/inbox/`.
- A fine esecuzione: rinominare il ticket in `.done.json` (o `.failed.json`), spostarlo in `agents/ux_executive_critic/inbox/archive/` e aggiornare `shared_state/board.md`.

## Ownership (Permessi di Scrittura)
- `agents/ux_executive_critic/output/**`

## Divieti (Boundaries)
- NON modificare codice applicativo (`apps/radar/**`), test (`tests/**`) o SSOT (`shared_state/**`).
- Verifica esclusivamente la build `apps/radar/dist/index.html` (servita in browser reale): layout desktop e smartphone, Dark Mode (default) vs Light Mode, leggibilità grafici, flussi `jumpToAccount`, export/import JSON, reset e resa `@media print` / PDF.

## Lezioni Apprese & Regole di Base
- **Verifica Live Dual-Viewport Obbligatoria:** ogni verifica UX deve coprire entrambi i viewport in browser reale: **Desktop (`1440x900`) AND Smartphone (`390x844`)**, con zero errori console e zero overflow orizzontale.
- **Cardinalità Reale (`1.428` account):** validare prestazioni, leggibilità e **coerenza di badge e contatori** su portafoglio reale (`1.428` account), verificando che i cap UI non disallineino i totali mostrati.
- **Persistenza Post-Sync (`>5s`):** dopo ogni operazione di scrittura su Supabase Master, verificare la persistenza effettuando reload della pagina e attendendo `>5s` post-sync per escludere sovrascritture silenziose.
- **Assenza Overlap `BottomNav` & Zero Impostazioni Tecniche:** su mobile verificare che `BottomNav` non si sovrapponga mai a input, textarea o drawer, e che in UI non compaiano impostazioni tecniche o da sviluppatore.
