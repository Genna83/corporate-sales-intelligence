-- ============================================================================
-- Security Step 2A: Admin-Only Row-Level Security across ALL 8 tables
-- Dynamically drops ANY pre-existing permissive policies before applying
-- strict admin-only policies.
-- ============================================================================

do $$
declare
  pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'accounts',
        'need_centers',
        'kpi_snapshots',
        'salesia_interactions',
        'account_archetypes',
        'account_similarity_matches',
        'support_tickets',
        'support_ticket_events'
      )
  loop
    execute format('drop policy if exists %I on %I.%I;', pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end $$;

alter table if exists public.accounts enable row level security;
alter table if exists public.need_centers enable row level security;
alter table if exists public.kpi_snapshots enable row level security;
alter table if exists public.salesia_interactions enable row level security;
alter table if exists public.account_archetypes enable row level security;
alter table if exists public.account_similarity_matches enable row level security;
alter table if exists public.support_tickets enable row level security;
alter table if exists public.support_ticket_events enable row level security;

create policy "admin_only_accounts"
  on public.accounts for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_need_centers"
  on public.need_centers for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_kpi_snapshots"
  on public.kpi_snapshots for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_salesia_interactions"
  on public.salesia_interactions for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_account_archetypes"
  on public.account_archetypes for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_account_similarity_matches"
  on public.account_similarity_matches for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_support_tickets"
  on public.support_tickets for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy "admin_only_support_ticket_events"
  on public.support_ticket_events for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
