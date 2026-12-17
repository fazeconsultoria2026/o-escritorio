-- Reservas de salas, mesas privativas e estúdio do O Escritório.
begin;

create extension if not exists btree_gist;

create table public.bookable_resources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  organization_label text not null check (char_length(trim(organization_label)) between 2 and 160),
  name text not null check (char_length(trim(name)) between 2 and 160),
  space_type text not null check (space_type in ('meeting_room','private_desk','podcast_studio')),
  description text,
  capacity integer not null default 1 check (capacity between 1 and 100),
  hourly_rate numeric(12,2) not null default 0 check (hourly_rate >= 0),
  opening_time time not null default '08:00',
  closing_time time not null default '18:00',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (opening_time < closing_time),
  unique (organization_id,id)
);
create index bookable_resources_active_idx on public.bookable_resources(active,space_type,organization_id);

create table public.space_reservations (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.bookable_resources(id) on delete restrict,
  requesting_organization_id uuid not null references public.organizations(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'requested' check (status in ('requested','confirmed','declined','cancelled','completed')),
  purpose text not null check (char_length(trim(purpose)) between 3 and 500),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at < ends_at),
  check (ends_at - starts_at <= interval '8 hours')
);
create index space_reservations_requester_idx on public.space_reservations(requesting_organization_id,starts_at desc);
create index space_reservations_resource_idx on public.space_reservations(resource_id,starts_at);
alter table public.space_reservations add constraint space_reservations_no_overlap
  exclude using gist (resource_id with =, tstzrange(starts_at,ends_at,'[)') with &&)
  where (status in ('requested','confirmed'));

alter table public.bookable_resources enable row level security;
alter table public.space_reservations enable row level security;
revoke all on public.bookable_resources,public.space_reservations from anon,authenticated;
grant select on public.bookable_resources,public.space_reservations to authenticated;
grant insert on public.bookable_resources,public.space_reservations to authenticated;
grant update(name,space_type,description,capacity,hourly_rate,opening_time,closing_time,active) on public.bookable_resources to authenticated;
grant update(status) on public.space_reservations to authenticated;

create policy bookable_resources_read on public.bookable_resources for select to authenticated
  using (active or (select private.is_org_member(organization_id)));
create policy bookable_resources_insert on public.bookable_resources for insert to authenticated
  with check ((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));
create policy bookable_resources_update on public.bookable_resources for update to authenticated
  using ((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])))
  with check ((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));
create policy space_reservations_read on public.space_reservations for select to authenticated
  using ((select private.is_org_member(requesting_organization_id)) or exists (
    select 1 from public.bookable_resources r where r.id=resource_id and (select private.is_org_member(r.organization_id))
  ));
create policy space_reservations_insert on public.space_reservations for insert to authenticated
  with check (created_by=(select auth.uid()) and status='requested'
    and (select private.has_org_role(requesting_organization_id,array['owner','admin','member']::public.organization_role[]))
    and exists(select 1 from public.bookable_resources r where r.id=resource_id and r.active
      and r.organization_id<>requesting_organization_id));
create policy space_reservations_host_update on public.space_reservations for update to authenticated
  using (exists(select 1 from public.bookable_resources r where r.id=resource_id
    and (select private.has_org_role(r.organization_id,array['owner','admin']::public.organization_role[]))))
  with check (exists(select 1 from public.bookable_resources r where r.id=resource_id
    and (select private.has_org_role(r.organization_id,array['owner','admin']::public.organization_role[]))));
create policy space_reservations_requester_cancel on public.space_reservations for update to authenticated
  using ((select private.has_org_role(requesting_organization_id,array['owner','admin','member']::public.organization_role[])))
  with check (status='cancelled' and (select private.has_org_role(requesting_organization_id,array['owner','admin','member']::public.organization_role[])));

create trigger bookable_resources_touch before update on public.bookable_resources for each row execute function private.touch_updated_at();
create trigger space_reservations_touch before update on public.space_reservations for each row execute function private.touch_updated_at();
commit;
