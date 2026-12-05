-- ============================================================================
-- Phase 4: Enterprise Security Hardening (Supabase Auth + RLS)
-- Project: Corporate Account Intelligence & Whitespace Radar
-- Apply in Supabase Dashboard -> SQL Editor when ready to enforce login.
-- ============================================================================

-- 1. Optional ownership & role columns
alter table if exists public.accounts
  add column if not exists owner_user_id uuid references auth.users(id);

alter table if exists public.kpi_snapshots
  add column if not exists owner_user_id uuid references auth.users(id);

alter table if exists public.salesia_interactions
  add column if not exists owner_user_id uuid references auth.users(id);

-- 2. Enable Row-Level Security on all core tables
alter table if exists public.accounts enable row level security;
alter table if exists public.need_centers enable row level security;
alter table if exists public.kpi_snapshots enable row level security;
alter table if exists public.salesia_interactions enable row level security;

-- 3. Drop permissive anon policies if present
drop policy if exists "anon_all_accounts" on public.accounts;
drop policy if exists "anon_all_need_centers" on public.need_centers;
drop policy if exists "anon_all_snapshots" on public.kpi_snapshots;
drop policy if exists "anon_all_interactions" on public.salesia_interactions;

-- 4. Authenticated Corporate Team policies
--    (Tighten further with owner_user_id = auth.uid() or role = 'manager' in JWT app_metadata)
create policy "authenticated_read_accounts"
  on public.accounts for select
  to authenticated
  using (true);

create policy "authenticated_write_accounts"
  on public.accounts for all
  to authenticated
  using (owner_user_id is null or owner_user_id = auth.uid() or (auth.jwt() -> 'app_metadata' ->> 'role') = 'manager')
  with check (owner_user_id is null or owner_user_id = auth.uid() or (auth.jwt() -> 'app_metadata' ->> 'role') = 'manager');

create policy "authenticated_all_need_centers"
  on public.need_centers for all
  to authenticated
  using (true)
  with check (true);

create policy "authenticated_all_snapshots"
  on public.kpi_snapshots for all
  to authenticated
  using (true)
  with check (true);

create policy "authenticated_all_interactions"
  on public.salesia_interactions for all
  to authenticated
  using (true)
  with check (true);
