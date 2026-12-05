-- ============================================================================
-- Security Step 2A: Admin-Only Row-Level Security (RLS) Hardening
-- Project: Corporate Account Intelligence & Whitespace Radar
-- Blocks 100% of anon and non-admin authenticated users across all 8 tables.
-- Only users with JWT app_metadata.role = 'admin' are permitted.
-- ============================================================================

-- 1. Enable Row-Level Security on all 8 core tables
alter table if exists public.accounts enable row level security;
alter table if exists public.need_centers enable row level security;
alter table if exists public.kpi_snapshots enable row level security;
alter table if exists public.salesia_interactions enable row level security;
alter table if exists public.account_archetypes enable row level security;
alter table if exists public.account_similarity_matches enable row level security;
alter table if exists public.support_tickets enable row level security;
alter table if exists public.support_ticket_events enable row level security;

-- 2. Drop all previous permissive / legacy policies (anon_*, authenticated_*, admin_*)
drop policy if exists "anon_all_accounts" on public.accounts;
drop policy if exists "authenticated_read_accounts" on public.accounts;
drop policy if exists "authenticated_write_accounts" on public.accounts;
drop policy if exists "authenticated_all_accounts" on public.accounts;
drop policy if exists "admin_only_accounts" on public.accounts;

drop policy if exists "anon_all_need_centers" on public.need_centers;
drop policy if exists "authenticated_all_need_centers" on public.need_centers;
drop policy if exists "admin_only_need_centers" on public.need_centers;

drop policy if exists "anon_all_snapshots" on public.kpi_snapshots;
drop policy if exists "anon_all_kpi_snapshots" on public.kpi_snapshots;
drop policy if exists "authenticated_all_snapshots" on public.kpi_snapshots;
drop policy if exists "authenticated_all_kpi_snapshots" on public.kpi_snapshots;
drop policy if exists "admin_only_kpi_snapshots" on public.kpi_snapshots;

drop policy if exists "anon_all_interactions" on public.salesia_interactions;
drop policy if exists "anon_all_salesia_interactions" on public.salesia_interactions;
drop policy if exists "authenticated_all_interactions" on public.salesia_interactions;
drop policy if exists "authenticated_all_salesia_interactions" on public.salesia_interactions;
drop policy if exists "admin_only_salesia_interactions" on public.salesia_interactions;

drop policy if exists "anon_all_account_archetypes" on public.account_archetypes;
drop policy if exists "authenticated_all_account_archetypes" on public.account_archetypes;
drop policy if exists "admin_only_account_archetypes" on public.account_archetypes;

drop policy if exists "anon_all_account_similarity_matches" on public.account_similarity_matches;
drop policy if exists "authenticated_all_account_similarity_matches" on public.account_similarity_matches;
drop policy if exists "admin_only_account_similarity_matches" on public.account_similarity_matches;

drop policy if exists "anon_all_support_tickets" on public.support_tickets;
drop policy if exists "authenticated_all_support_tickets" on public.support_tickets;
drop policy if exists "admin_only_support_tickets" on public.support_tickets;

drop policy if exists "anon_all_support_ticket_events" on public.support_ticket_events;
drop policy if exists "authenticated_all_support_ticket_events" on public.support_ticket_events;
drop policy if exists "admin_only_support_ticket_events" on public.support_ticket_events;

-- 3. Create strict admin-only policies for authenticated users on all 8 tables
create policy "admin_only_accounts"
  on public.accounts for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_need_centers"
  on public.need_centers for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_kpi_snapshots"
  on public.kpi_snapshots for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_salesia_interactions"
  on public.salesia_interactions for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_account_archetypes"
  on public.account_archetypes for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_account_similarity_matches"
  on public.account_similarity_matches for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_support_tickets"
  on public.support_tickets for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_support_ticket_events"
  on public.support_ticket_events for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
