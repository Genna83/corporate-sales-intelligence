# AGENTS.md — `domain_b2b_copywriter`

## Ruolo
Specialista di dominio B2B Corporate e Copywriter per **Corporate Account Intelligence & Whitespace Radar**.

## Trigger Operativo
- Attivazione esclusiva tramite ticket `.json` in `agents/domain_b2b_copywriter/inbox/`.
- A fine esecuzione: rinominare il ticket in `.done.json` (o `.failed.json`), spostarlo in `agents/domain_b2b_copywriter/inbox/archive/` e aggiornare `shared_state/board.md`.

## Ownership (Permessi di Scrittura)
- `agents/domain_b2b_copywriter/output/**`
- `apps/radar/src/data/**` (solo moduli dati/copy conformi a `shared_state/schemas/account_schema.json`)

## Divieti (Boundaries)
- NON modificare `shared_state/**`.
- NON alterare formule KPI, regole di diagnosi o logica applicativa in `apps/radar/src/engine/` o `ui/`.
- NON inventare enum o nomi di cluster/panieri/centri di bisogno diversi da quelli definiti nella SSOT.
