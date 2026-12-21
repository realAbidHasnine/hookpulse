-- HookPulse studio tables. The judge demo is unauthenticated and goes through
-- service_role server routes. anon has no grants. authenticated is owner-only.
-- Demo rows use owner_id 'demo' and do not reference auth."user".

create table public.endpoint (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null default auth.uid(),
  name text not null,
  target_url text not null,
  signing_secret text not null,
  circuit_state text not null default 'closed'
    check (circuit_state in ('closed', 'half-open', 'open')),
  failure_count integer not null default 0,
  last_failure_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index endpoint_owner_idx on public.endpoint (owner_id);

alter table public.endpoint enable row level security;

create policy "endpoint_select_own" on public.endpoint for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "endpoint_insert_own" on public.endpoint for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "endpoint_update_own" on public.endpoint for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "endpoint_delete_own" on public.endpoint for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.endpoint to authenticated;

create table public.webhook_event (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null default auth.uid(),
  endpoint_id uuid not null references public.endpoint (id),
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  signature text,
  status text not null
    check (status in ('queued', 'retrying', 'dead', 'delivered')),
  attempt_count integer not null,
  http_status integer,
  response_body text,
  latency_ms integer,
  timeline jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index webhook_event_owner_idx on public.webhook_event (owner_id);
create index webhook_event_endpoint_idx on public.webhook_event (endpoint_id);

alter table public.webhook_event enable row level security;

create policy "webhook_event_select_own" on public.webhook_event for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "webhook_event_insert_own" on public.webhook_event for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "webhook_event_update_own" on public.webhook_event for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "webhook_event_delete_own" on public.webhook_event for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.webhook_event to authenticated;

create table public.simulator_config (
  id smallint primary key default 1 check (id = 1),
  owner_id text not null default auth.uid(),
  mode text not null default 'healthy'
    check (mode in ('healthy', 'flaky', 'down')),
  request_count integer not null default 0
);

alter table public.simulator_config enable row level security;

create policy "simulator_config_select_own" on public.simulator_config for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "simulator_config_insert_own" on public.simulator_config for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "simulator_config_update_own" on public.simulator_config for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "simulator_config_delete_own" on public.simulator_config for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.simulator_config to authenticated;

insert into public.simulator_config (id, owner_id, mode, request_count)
values (1, 'demo', 'healthy', 0);

insert into public.endpoint (owner_id, name, target_url, signing_secret)
values
  ('demo', 'Payments', '/api/v1/simulator/target', 'hookpulse-payments-secret'),
  ('demo', 'CRM', '/api/v1/simulator/target', 'hookpulse-crm-secret'),
  ('demo', 'Ledger', '/api/v1/simulator/target', 'hookpulse-ledger-secret');

-- Atomic flaky counter. public is executable by default; keep it off the Data API
-- for the publishable key and for signed-in users. service_role (server routes) calls it.
create function public.bump_simulator()
returns table (mode text, request_count integer)
language sql
volatile
security definer
set search_path = ''
as $$
  update public.simulator_config
  set request_count = simulator_config.request_count + 1
  where id = 1
  returning simulator_config.mode, simulator_config.request_count;
$$;

revoke execute on function public.bump_simulator() from public, anon, authenticated;
grant execute on function public.bump_simulator() to service_role;
