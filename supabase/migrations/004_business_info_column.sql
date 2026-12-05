-- ============================================================================
-- Security Step 1: Store Business Information directly in Postgres
-- so realWatchlist.json can be removed from the public frontend bundle.
-- ============================================================================

alter table if exists public.accounts
  add column if not exists business_info jsonb;
