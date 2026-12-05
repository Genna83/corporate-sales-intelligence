-- ============================================================================
-- Step 3: Salesia Analytics Telemetry & Support Ticket Management (State Machine)
-- Project: Corporate Account Intelligence & Whitespace Radar
-- ============================================================================

-- 1. Extend public.salesia_interactions with optional analytics columns
alter table if exists public.salesia_interactions
  add column if not exists intent_type text default 'chat',
  add column if not exists response_time_ms int,
  add column if not exists model_used text,
  add column if not exists feedback_rating smallint,
  add column if not exists topic_tags jsonb default '[]'::jsonb;

create index if not exists idx_salesia_interactions_intent_type
  on public.salesia_interactions(intent_type);

-- 2. Support Tickets table (Bug & Enhancement lifecycle)
create table if not exists public.support_tickets (
  id text primary key,
  ticket_code text not null,
  type text not null check (type in ('bug', 'enhancement')),
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  area text not null,
  title text not null,
  description text not null,
  source_message text not null,
  status text not null default 'open' check (status in ('open', 'triaged', 'in_progress', 'resolved', 'wont_fix')),
  l2_feedback text,
  resolution_action text,
  created_by text default 'KAM',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_support_tickets_status_created
  on public.support_tickets(status, created_at desc);

-- 3. Support Ticket Events table (Audit trail / State Machine transitions)
create table if not exists public.support_ticket_events (
  id text primary key,
  ticket_id text references public.support_tickets(id) on delete cascade,
  from_status text,
  to_status text not null,
  actor text not null,
  note text,
  created_at timestamptz default now()
);

create index if not exists idx_support_ticket_events_ticket_id
  on public.support_ticket_events(ticket_id, created_at asc);
