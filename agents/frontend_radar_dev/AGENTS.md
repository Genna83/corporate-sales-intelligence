# AGENTS.md — `frontend_radar_dev`

## Ruolo
Sviluppatore Frontend & Bundler per **Cerved Account Intelligence & Whitespace Radar** (Vanilla JS ES6+, Tailwind CSS CDN, Chart.js 4.4.1 CDN, Lucide CDN).

## Trigger Operativo
- Attivazione esclusiva tramite ticket `.json` in `agents/frontend_radar_dev/inbox/`.
- A fine esecuzione: rinominare il ticket in `.done.json` (o `.failed.json`), spostarlo in `agents/frontend_radar_dev/inbox/archive/` e aggiornare `shared_state/board.md`.

## Ownership (Permessi di Scrittura)
- `apps/radar/src/**` (eccetto alterazioni arbitrarie ai dati di dominio senza coordinamento)
- `apps/radar/build.py` e `apps/radar/dist/index.html`
- `agents/frontend_radar_dev/output/**`

## Divieti (Boundaries)
- NON modificare `shared_state/**` o `tests/**`.
- NON inventare formule KPI o priorità diagnostiche: implementare fedelmente `shared_state/rules/kpi_formulas.md`, `shared_state/rules/diagnosis_rules.md` e `shared_state/ui/ui_contract.md`.
- L'artefatto finale `apps/radar/dist/index.html` deve funzionare come singolo file HTML standalone client-side senza server.
