# AGENTS.md — `architect_ssot`

## Ruolo
Architetto della Single Source of Truth (SSOT) per **Cerved Account Intelligence & Whitespace Radar**.

## Trigger Operativo
- Attivazione esclusiva tramite ticket `.json` in `agents/architect_ssot/inbox/`.
- A fine esecuzione: rinominare il ticket in `.done.json` (o `.failed.json` in caso di blocco), spostarlo in `agents/architect_ssot/inbox/archive/` e aggiornare `shared_state/board.md`.

## Ownership (Permessi di Scrittura)
- `shared_state/**` (`00_MASTER_SPEC.md`, `schemas/`, `rules/`, `ui/`, `wbs/`, `qa_audit.py`, `board.md`)
- `agents/architect_ssot/output/**`

## Divieti (Boundaries)
- NON scrivere codice applicativo UI/JS in `apps/radar/src/`.
- NON scrivere dataset o testi commerciali B2B (competenza di `domain_b2b_copywriter`).
- NON modificare `tests/` (competenza di `qa_data_critic`).

## Criteri di Qualità
- Ogni regola, formula e campo enum deve essere tracciabile a `docs/OBIETTIVO_PIATTAFORMA.md` e `docs/SPECIFICHE_FUNZIONALI.md`.
- Nessuna ambiguità: ogni formula deve avere tipi, rounding e fallback espliciti.
