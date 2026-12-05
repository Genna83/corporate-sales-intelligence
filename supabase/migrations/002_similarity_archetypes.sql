-- ============================================================================
-- Step 1: Similarity & Archetype Engine Tables
-- Project: Corporate Account Intelligence & Whitespace Radar
-- ============================================================================

create table if not exists public.account_archetypes (
  account_id text primary key references public.accounts(id) on delete cascade,
  archetype_id text not null,
  archetype_label text not null,
  confidence numeric(4,2) not null default 0.80,
  strategy_summary text not null,
  feature_vector jsonb not null default '{}'::jsonb,
  computed_at timestamptz not null default now()
);

create table if not exists public.account_similarity_matches (
  id text primary key,
  source_account_id text not null references public.accounts(id) on delete cascade,
  target_account_id text not null references public.accounts(id) on delete cascade,
  rank int not null,
  similarity_pct int not null,
  is_success_model boolean not null default false,
  drivers jsonb not null default '[]'::jsonb,
  winning_playbook text,
  computed_at timestamptz not null default now()
);

create index if not exists idx_sim_matches_source
  on public.account_similarity_matches(source_account_id, rank);
