begin;

alter table public.partner_profiles
  add column if not exists city text;
alter table public.partner_profiles
  add column if not exists state char(2);

alter table public.partner_profiles
  drop constraint if exists partner_profiles_city_check;
alter table public.partner_profiles
  add constraint partner_profiles_city_check
  check (city is null or char_length(trim(city)) between 2 and 100);

alter table public.partner_profiles
  drop constraint if exists partner_profiles_state_check;
alter table public.partner_profiles
  add constraint partner_profiles_state_check
  check (state is null or state = upper(state));

grant update (city, state) on public.partner_profiles to authenticated;

create table if not exists public.organization_pilot_goals (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  new_client_goal integer not null default 5 check (new_client_goal between 0 and 100000),
  active_partner_goal integer not null default 10 check (active_partner_goal between 0 and 100000),
  monthly_revenue_goal numeric(14,2) not null default 10000 check (monthly_revenue_goal between 0 and 999999999),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.organization_pilot_goals enable row level security;
revoke all on public.organization_pilot_goals from anon, authenticated;
grant select on public.organization_pilot_goals to authenticated;
grant insert (organization_id, new_client_goal, active_partner_goal, monthly_revenue_goal, updated_by)
  on public.organization_pilot_goals to authenticated;
grant update (organization_id, new_client_goal, active_partner_goal, monthly_revenue_goal, updated_by)
  on public.organization_pilot_goals to authenticated;

drop policy if exists organization_pilot_goals_read on public.organization_pilot_goals;
create policy organization_pilot_goals_read on public.organization_pilot_goals
  for select to authenticated
  using ((select private.is_org_member(organization_id)));

drop policy if exists organization_pilot_goals_insert on public.organization_pilot_goals;
create policy organization_pilot_goals_insert on public.organization_pilot_goals
  for insert to authenticated
  with check (
    updated_by = (select auth.uid())
    and (select private.has_org_role(organization_id, array['owner','admin']::public.organization_role[]))
  );

drop policy if exists organization_pilot_goals_update on public.organization_pilot_goals;
create policy organization_pilot_goals_update on public.organization_pilot_goals
  for update to authenticated
  using ((select private.has_org_role(organization_id, array['owner','admin']::public.organization_role[])))
  with check (
    updated_by = (select auth.uid())
    and (select private.has_org_role(organization_id, array['owner','admin']::public.organization_role[]))
  );

drop trigger if exists organization_pilot_goals_touch on public.organization_pilot_goals;
create trigger organization_pilot_goals_touch
  before update on public.organization_pilot_goals
  for each row execute function private.touch_updated_at();

create or replace function private.seed_organization_pilot_goals()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.organization_pilot_goals(organization_id)
  values (new.id)
  on conflict (organization_id) do nothing;
  return new;
end;
$$;

revoke all on function private.seed_organization_pilot_goals() from public, anon, authenticated;

drop trigger if exists organizations_seed_pilot_goals on public.organizations;
create trigger organizations_seed_pilot_goals
  after insert on public.organizations
  for each row execute function private.seed_organization_pilot_goals();

insert into public.organization_pilot_goals(organization_id)
select id from public.organizations
on conflict (organization_id) do nothing;

alter table public.opportunities
  add column if not exists won_at timestamptz;

update public.opportunities
set won_at = updated_at
where status = 'won'
  and won_at is null;

create or replace function private.track_opportunity_won_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'won' then
      new.won_at := coalesce(new.won_at, now());
    end if;
  elsif new.status = 'won' and old.status is distinct from new.status then
    new.won_at := now();
  elsif new.status <> 'won' then
    new.won_at := null;
  end if;
  return new;
end;
$$;

revoke all on function private.track_opportunity_won_at() from public, anon, authenticated;

drop trigger if exists opportunities_track_won_at on public.opportunities;
create trigger opportunities_track_won_at
  before insert or update on public.opportunities
  for each row execute function private.track_opportunity_won_at();

create index if not exists opportunities_org_won_at_idx
  on public.opportunities(organization_id, won_at)
  where won_at is not null;

create index if not exists payables_org_created_idx
  on public.payables(organization_id, created_at);
create index if not exists receivables_org_paid_at_idx
  on public.receivables(organization_id, paid_at)
  where status = 'paid';

create or replace function public.get_pilot_dashboard_metrics(p_organization_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_month_start_date date;
  v_next_month_start_date date;
  v_month_start timestamptz;
  v_next_month_start timestamptz;
  v_leads_captured bigint := 0;
  v_leads_converted bigint := 0;
  v_open_opportunities bigint := 0;
  v_partner_requests_sent bigint := 0;
  v_partner_requests_received bigint := 0;
  v_partner_requests_completed bigint := 0;
  v_confirmed_reservations bigint := 0;
  v_receivables_forecast numeric(14,2) := 0;
  v_receivables_received numeric(14,2) := 0;
  v_payables_registered numeric(14,2) := 0;
  v_new_clients_won bigint := 0;
  v_active_partners bigint := 0;
begin
  if (select auth.uid()) is null then
    raise exception 'Entre na sua conta para consultar o Painel Piloto.' using errcode = '28000';
  end if;
  if p_organization_id is null
    or not coalesce(private.is_org_member(p_organization_id), false) then
    raise exception 'Sua conta não tem acesso a esta organização.' using errcode = '42501';
  end if;

  v_month_start_date := date_trunc('month', now() at time zone 'America/Recife')::date;
  v_next_month_start_date := (v_month_start_date + interval '1 month')::date;
  v_month_start := v_month_start_date::timestamp at time zone 'America/Recife';
  v_next_month_start := v_next_month_start_date::timestamp at time zone 'America/Recife';

  select count(*), count(*) filter (where status = 'converted')
  into v_leads_captured, v_leads_converted
  from public.leads
  where organization_id = p_organization_id
    and created_at >= v_month_start
    and created_at < v_next_month_start;

  select count(*)
  into v_open_opportunities
  from public.opportunities
  where organization_id = p_organization_id
    and status = 'open';

  select
    count(*) filter (
      where requesting_organization_id = p_organization_id
        and created_at >= v_month_start
        and created_at < v_next_month_start
    ),
    count(*) filter (
      where partner_organization_id = p_organization_id
        and created_at >= v_month_start
        and created_at < v_next_month_start
    ),
    count(*) filter (
      where status = 'completed'
        and updated_at >= v_month_start
        and updated_at < v_next_month_start
    )
  into v_partner_requests_sent, v_partner_requests_received, v_partner_requests_completed
  from public.partner_requests
  where requesting_organization_id = p_organization_id
    or partner_organization_id = p_organization_id;

  select count(*)
  into v_confirmed_reservations
  from public.space_reservations as reservation
  join public.bookable_resources as resource on resource.id = reservation.resource_id
  where resource.organization_id = p_organization_id
    and reservation.status = 'confirmed'
    and reservation.starts_at >= v_month_start
    and reservation.starts_at < v_next_month_start;

  select
    coalesce(sum(amount) filter (
      where due_date >= v_month_start_date
        and due_date < v_next_month_start_date
        and status <> 'cancelled'
    ), 0),
    coalesce(sum(amount) filter (
      where status = 'paid'
        and paid_at >= v_month_start
        and paid_at < v_next_month_start
    ), 0)
  into v_receivables_forecast, v_receivables_received
  from public.receivables
  where organization_id = p_organization_id;

  select coalesce(sum(amount), 0)
  into v_payables_registered
  from public.payables
  where organization_id = p_organization_id
    and status <> 'cancelled'
    and created_at >= v_month_start
    and created_at < v_next_month_start;

  select count(*)
  into v_new_clients_won
  from public.opportunities
  where organization_id = p_organization_id
    and status = 'won'
    and won_at >= v_month_start
    and won_at < v_next_month_start;

  select count(*)
  into v_active_partners
  from public.partner_profiles
  where status = 'published'
    and organization_id <> p_organization_id;

  return jsonb_build_object(
    'month_start', v_month_start_date,
    'leads_captured', v_leads_captured,
    'leads_converted', v_leads_converted,
    'open_opportunities', v_open_opportunities,
    'partner_requests_sent', v_partner_requests_sent,
    'partner_requests_received', v_partner_requests_received,
    'partner_requests_completed', v_partner_requests_completed,
    'confirmed_reservations', v_confirmed_reservations,
    'receivables_forecast', v_receivables_forecast,
    'receivables_received', v_receivables_received,
    'payables_registered', v_payables_registered,
    'new_clients_won', v_new_clients_won,
    'active_partners', v_active_partners
  );
end;
$$;

revoke all on function public.get_pilot_dashboard_metrics(uuid) from public, anon;
grant execute on function public.get_pilot_dashboard_metrics(uuid) to authenticated;

commit;

notify pgrst, 'reload schema';
