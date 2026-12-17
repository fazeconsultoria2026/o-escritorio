-- O Escritório: multi-tenant PostgreSQL foundation for Supabase Auth.
-- Keep service-role credentials on trusted servers only.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create type public.segment_type as enum ('services','clinic','legal','accounting','retail','solar');
create type public.organization_role as enum ('owner','admin','member','viewer');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (char_length(trim(display_name)) between 2 and 120),
  segment public.segment_type not null default 'services',
  owner_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_memberships (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.organization_role not null default 'member',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (organization_id,user_id)
);
create index organization_memberships_user_idx on public.organization_memberships(user_id,active,organization_id);

create table public.organization_invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  invited_email text not null check (invited_email=lower(trim(invited_email)) and position('@' in invited_email)>1),
  invited_role public.organization_role not null check (invited_role in ('admin','member','viewer')),
  invited_by uuid not null references auth.users(id),
  expires_at timestamptz not null default (now() + make_interval(days => 7)),
  accepted_at timestamptz,
  accepted_user_id uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check ((accepted_at is null and accepted_user_id is null) or (accepted_at is not null and accepted_user_id is not null))
);
create index organization_invites_org_idx on public.organization_invites(organization_id,created_at desc);

create or replace function private.has_org_role(p_org_id uuid,p_roles public.organization_role[] default null)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists (
    select 1 from public.organization_memberships m
    where m.organization_id=p_org_id and m.user_id=(select auth.uid()) and m.active
      and (p_roles is null or m.role=any(p_roles))
  );
$$;
create or replace function private.is_org_member(p_org_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select private.has_org_role(p_org_id,null); $$;
revoke all on function private.has_org_role(uuid,public.organization_role[]) from public,anon;
revoke all on function private.is_org_member(uuid) from public,anon;
grant execute on function private.has_org_role(uuid,public.organization_role[]) to authenticated;
grant execute on function private.is_org_member(uuid) to authenticated;

create or replace function public.create_organization(p_name text,p_segment public.segment_type default 'services')
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid := (select auth.uid()); v_id uuid;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if p_name is null or char_length(trim(p_name)) not between 2 and 120 then
    raise exception 'Organization name must contain 2 to 120 characters' using errcode='22023';
  end if;
  insert into public.organizations(display_name,segment,owner_id)
    values(trim(p_name),coalesce(p_segment,'services'),v_uid) returning id into v_id;
  insert into public.organization_memberships(organization_id,user_id,role) values(v_id,v_uid,'owner');
  return v_id;
end;
$$;

create or replace function public.create_organization_invite(p_org_id uuid,p_email text,p_role public.organization_role default 'member')
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_actor public.organization_role; v_invite_id uuid; v_email text:=lower(trim(p_email));
begin
  select role into v_actor from public.organization_memberships
    where organization_id=p_org_id and user_id=(select auth.uid()) and active;
  if v_actor is null or v_actor not in ('owner','admin') then
    raise exception 'Only an owner or admin can invite members' using errcode='42501';
  end if;
  if v_email is null or position('@' in v_email)<2 or position('.' in split_part(v_email,'@',2))<2 then
    raise exception 'A valid email address is required' using errcode='22023';
  end if;
  if p_role='owner' then raise exception 'Owner assignment is reserved' using errcode='42501'; end if;
  if v_actor='admin' and p_role not in ('member','viewer') then
    raise exception 'Admins may invite members or viewers only' using errcode='42501';
  end if;
  insert into public.organization_invites(organization_id,invited_email,invited_role,invited_by)
    values(p_org_id,v_email,p_role,(select auth.uid())) returning id into v_invite_id;
  return v_invite_id;
end;
$$;

create or replace function public.accept_organization_invite(p_invite_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=(select auth.uid()); v_email text:=lower(coalesce(auth.jwt()->>'email',''));
  v_org uuid; v_role public.organization_role; v_confirmed timestamptz;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select email_confirmed_at into v_confirmed from auth.users where id=v_uid;
  if v_confirmed is null then raise exception 'Confirm this email before accepting an invitation' using errcode='42501'; end if;
  select organization_id,invited_role into v_org,v_role from public.organization_invites
    where id=p_invite_id and lower(invited_email)=v_email and accepted_at is null and expires_at>now()
    for update;
  if v_org is null then raise exception 'Invitation is invalid, expired or belongs to another email' using errcode='P0002'; end if;
  insert into public.organization_memberships(organization_id,user_id,role,active)
    values(v_org,v_uid,v_role,true)
    on conflict(organization_id,user_id) do update set role=excluded.role,active=true
    where public.organization_memberships.role <> 'owner';
  if not found then raise exception 'Owner membership cannot be changed through an invitation' using errcode='42501'; end if;
  update public.organization_invites set accepted_at=now(),accepted_user_id=v_uid where id=p_invite_id;
  return v_org;
end;
$$;

create or replace function public.remove_organization_member(p_org_id uuid,p_user_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare v_actor public.organization_role; v_target public.organization_role;
begin
  select role into v_actor from public.organization_memberships
    where organization_id=p_org_id and user_id=(select auth.uid()) and active;
  select role into v_target from public.organization_memberships
    where organization_id=p_org_id and user_id=p_user_id and active;
  if v_actor is null or v_actor not in ('owner','admin') then
    raise exception 'Only an owner or admin can remove members' using errcode='42501';
  end if;
  if v_target is null then raise exception 'Active membership not found' using errcode='P0002'; end if;
  if v_target='owner' then raise exception 'Owner cannot be removed here' using errcode='42501'; end if;
  if v_actor='admin' and v_target not in ('member','viewer') then
    raise exception 'Admins may remove members or viewers only' using errcode='42501';
  end if;
  delete from public.organization_memberships where organization_id=p_org_id and user_id=p_user_id;
end;
$$;

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 160),
  company_name text,
  contact_kind text not null default 'person' check(contact_kind in ('person','company')),
  email text, phone text, source text, contact_consent_at timestamptz, notes text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(organization_id,id)
);
create index contacts_org_created_idx on public.contacts(organization_id,created_at desc);

create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  contact_id uuid,
  title text not null check(char_length(trim(title)) between 1 and 180),
  stage text not null default 'lead_received' check(char_length(stage) between 1 and 80),
  status text not null default 'open' check(status in ('open','won','lost','archived')),
  expected_value numeric(14,2) not null default 0 check(expected_value>=0),
  source text, next_action_at timestamptz, assigned_to uuid, loss_reason text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(organization_id,id),
  constraint opportunity_contact_same_org foreign key(organization_id,contact_id)
    references public.contacts(organization_id,id) on delete set null (contact_id),
  constraint opportunity_assignee_same_org foreign key(organization_id,assigned_to)
    references public.organization_memberships(organization_id,user_id) on delete set null (assigned_to)
);
create index opportunities_org_status_idx on public.opportunities(organization_id,status,updated_at desc);
create index opportunities_org_stage_idx on public.opportunities(organization_id,stage);

-- Create the contact and its opportunity atomically, with an explicit tenant check.
create or replace function public.create_opportunity(
  p_organization_id uuid,
  p_contact_name text,
  p_title text,
  p_company_name text default null,
  p_stage text default 'lead_received',
  p_expected_value numeric default 0,
  p_source text default null,
  p_next_action_at timestamptz default null
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=(select auth.uid()); v_contact_id uuid; v_opportunity_id uuid;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if not private.has_org_role(p_organization_id,array['owner','admin','member']::public.organization_role[]) then
    raise exception 'You cannot create records in this organization' using errcode='42501';
  end if;
  if p_contact_name is null or char_length(trim(p_contact_name)) not between 1 and 160 then
    raise exception 'Contact name must contain 1 to 160 characters' using errcode='22023';
  end if;
  if p_title is null or char_length(trim(p_title)) not between 1 and 180 then
    raise exception 'Opportunity title must contain 1 to 180 characters' using errcode='22023';
  end if;
  if p_expected_value is null or p_expected_value < 0 then
    raise exception 'Expected value must be zero or greater' using errcode='22023';
  end if;

  insert into public.contacts(organization_id,display_name,company_name,contact_kind,source,created_by)
    values(p_organization_id,trim(p_contact_name),nullif(trim(coalesce(p_company_name,'')),''),
      case when nullif(trim(coalesce(p_company_name,'')),'') is null then 'person' else 'company' end,
      p_source,v_uid)
    returning id into v_contact_id;

  insert into public.opportunities(organization_id,contact_id,title,stage,expected_value,source,next_action_at,created_by)
    values(p_organization_id,v_contact_id,trim(p_title),coalesce(nullif(trim(p_stage),''),'lead_received'),
      p_expected_value,p_source,p_next_action_at,v_uid)
    returning id into v_opportunity_id;

  return v_opportunity_id;
end;
$$;

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  opportunity_id uuid,
  title text not null check(char_length(trim(title)) between 1 and 180),
  description text, due_at timestamptz,
  status text not null default 'open' check(status in ('open','in_progress','done','cancelled')),
  assigned_to uuid, created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint task_opportunity_same_org foreign key(organization_id,opportunity_id)
    references public.opportunities(organization_id,id) on delete set null (opportunity_id),
  constraint task_assignee_same_org foreign key(organization_id,assigned_to)
    references public.organization_memberships(organization_id,user_id) on delete set null (assigned_to)
);
create index tasks_org_due_idx on public.tasks(organization_id,status,due_at);

create table public.service_catalog (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check(char_length(trim(name)) between 1 and 160),
  description text, price_from numeric(14,2) check(price_from is null or price_from>=0),
  active boolean not null default true, created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(organization_id,id)
);

create table public.partner_profiles (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  public_name text not null check(char_length(trim(public_name)) between 1 and 160),
  summary text, categories text[] not null default '{}', service_regions text[] not null default '{}',
  public_contact text, status text not null default 'draft' check(status in ('draft','published','paused')),
  updated_at timestamptz not null default now()
);

create table public.partner_requests (
  id uuid primary key default gen_random_uuid(),
  requesting_organization_id uuid not null references public.organizations(id) on delete cascade,
  partner_organization_id uuid not null references public.organizations(id) on delete restrict,
  need_summary text not null check(char_length(trim(need_summary)) between 5 and 1000),
  approved_share boolean not null check(approved_share),
  approved_by uuid not null default auth.uid() references auth.users(id),
  status text not null default 'submitted' check(status in ('submitted','accepted','declined','cancelled','completed')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check(requesting_organization_id <> partner_organization_id)
);
create index partner_requests_from_idx on public.partner_requests(requesting_organization_id,created_at desc);
create index partner_requests_to_idx on public.partner_requests(partner_organization_id,status,created_at desc);

create table public.audit_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  entity_name text not null, record_id uuid not null,
  action text not null check(action in ('INSERT','UPDATE','DELETE')),
  happened_at timestamptz not null default now()
);
create index audit_log_org_time_idx on public.audit_log(organization_id,happened_at desc);

alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.organization_invites enable row level security;
alter table public.contacts enable row level security;
alter table public.opportunities enable row level security;
alter table public.tasks enable row level security;
alter table public.service_catalog enable row level security;
alter table public.partner_profiles enable row level security;
alter table public.partner_requests enable row level security;
alter table public.audit_log enable row level security;

revoke all on public.organizations,public.organization_memberships,public.organization_invites,public.contacts,public.opportunities,
  public.tasks,public.service_catalog,public.partner_profiles,public.partner_requests,public.audit_log from anon,authenticated;
grant select on public.organizations,public.organization_memberships to authenticated;
grant update(display_name,segment) on public.organizations to authenticated;
grant select,insert on public.contacts,public.opportunities,public.tasks,public.service_catalog to authenticated;
grant update(display_name,company_name,contact_kind,email,phone,source,contact_consent_at,notes) on public.contacts to authenticated;
grant update(contact_id,title,stage,status,expected_value,source,next_action_at,assigned_to,loss_reason) on public.opportunities to authenticated;
grant update(opportunity_id,title,description,due_at,status,assigned_to) on public.tasks to authenticated;
grant update(name,description,price_from,active) on public.service_catalog to authenticated;
grant delete on public.contacts,public.opportunities,public.tasks,public.service_catalog to authenticated;
grant select,insert,delete on public.partner_profiles to authenticated;
grant update(public_name,summary,categories,service_regions,public_contact,status) on public.partner_profiles to authenticated;
grant select,insert on public.partner_requests to authenticated;
grant select on public.audit_log to authenticated;

create policy organizations_read on public.organizations for select to authenticated
  using((select private.is_org_member(id)));
create policy organizations_update on public.organizations for update to authenticated
  using((select private.has_org_role(id,array['owner','admin']::public.organization_role[])))
  with check((select private.has_org_role(id,array['owner','admin']::public.organization_role[])));
create policy memberships_read on public.organization_memberships for select to authenticated
  using((select private.is_org_member(organization_id)));

create policy contacts_read on public.contacts for select to authenticated
  using((select private.is_org_member(organization_id)));
create policy contacts_insert on public.contacts for insert to authenticated
  with check(created_by=(select auth.uid()) and (select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])));
create policy contacts_update on public.contacts for update to authenticated
  using((select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])))
  with check((select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])));
create policy contacts_delete on public.contacts for delete to authenticated
  using((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));

create policy opportunities_read on public.opportunities for select to authenticated
  using((select private.is_org_member(organization_id)));
create policy opportunities_insert on public.opportunities for insert to authenticated
  with check(created_by=(select auth.uid()) and (select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])));
create policy opportunities_update on public.opportunities for update to authenticated
  using((select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])))
  with check((select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])));
create policy opportunities_delete on public.opportunities for delete to authenticated
  using((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));

create policy tasks_read on public.tasks for select to authenticated
  using((select private.is_org_member(organization_id)));
create policy tasks_insert on public.tasks for insert to authenticated
  with check(created_by=(select auth.uid()) and (select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])));
create policy tasks_update on public.tasks for update to authenticated
  using((select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])))
  with check((select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])));
create policy tasks_delete on public.tasks for delete to authenticated
  using((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));

create policy service_catalog_read on public.service_catalog for select to authenticated
  using((select private.is_org_member(organization_id)));
create policy service_catalog_insert on public.service_catalog for insert to authenticated
  with check(created_by=(select auth.uid()) and (select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));
create policy service_catalog_update on public.service_catalog for update to authenticated
  using((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])))
  with check((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));
create policy service_catalog_delete on public.service_catalog for delete to authenticated
  using((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));

create policy partner_profile_read on public.partner_profiles for select to authenticated
  using(status='published' or (select private.is_org_member(organization_id)));
create policy partner_profile_insert on public.partner_profiles for insert to authenticated
  with check((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));
create policy partner_profile_update on public.partner_profiles for update to authenticated
  using((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])))
  with check((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));
create policy partner_profile_delete on public.partner_profiles for delete to authenticated
  using((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));

create policy partner_requests_read on public.partner_requests for select to authenticated
  using((select private.is_org_member(requesting_organization_id)) or (select private.is_org_member(partner_organization_id)));
create policy partner_requests_insert on public.partner_requests for insert to authenticated
  with check(status='submitted' and approved_share and approved_by=(select auth.uid())
    and (select private.has_org_role(requesting_organization_id,array['owner','admin','member']::public.organization_role[])));
create policy audit_log_read on public.audit_log for select to authenticated
  using((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path=''
as $$ begin new.updated_at:=now(); return new; end; $$;
create or replace function private.write_audit_log()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_org uuid; v_id uuid;
begin
  if tg_op='DELETE' then v_org:=old.organization_id; v_id:=old.id;
  else v_org:=new.organization_id; v_id:=new.id; end if;
  insert into public.audit_log(organization_id,actor_id,entity_name,record_id,action)
    values(v_org,(select auth.uid()),tg_table_name,v_id,tg_op);
  return null;
end;
$$;
revoke all on function private.touch_updated_at() from public,anon,authenticated;
revoke all on function private.write_audit_log() from public,anon,authenticated;

create trigger organizations_touch before update on public.organizations for each row execute function private.touch_updated_at();
create trigger contacts_touch before update on public.contacts for each row execute function private.touch_updated_at();
create trigger opportunities_touch before update on public.opportunities for each row execute function private.touch_updated_at();
create trigger tasks_touch before update on public.tasks for each row execute function private.touch_updated_at();
create trigger services_touch before update on public.service_catalog for each row execute function private.touch_updated_at();
create trigger partners_touch before update on public.partner_profiles for each row execute function private.touch_updated_at();
create trigger partner_requests_touch before update on public.partner_requests for each row execute function private.touch_updated_at();
create trigger contacts_audit after insert or update or delete on public.contacts for each row execute function private.write_audit_log();
create trigger opportunities_audit after insert or update or delete on public.opportunities for each row execute function private.write_audit_log();
create trigger tasks_audit after insert or update or delete on public.tasks for each row execute function private.write_audit_log();

revoke all on function public.create_organization(text,public.segment_type) from public,anon;
revoke all on function public.create_opportunity(uuid,text,text,text,text,numeric,text,timestamptz) from public,anon;
revoke all on function public.create_organization_invite(uuid,text,public.organization_role) from public,anon;
revoke all on function public.accept_organization_invite(uuid) from public,anon;
revoke all on function public.remove_organization_member(uuid,uuid) from public,anon;
grant execute on function public.create_organization(text,public.segment_type) to authenticated;
grant execute on function public.create_opportunity(uuid,text,text,text,text,numeric,text,timestamptz) to authenticated;
grant execute on function public.create_organization_invite(uuid,text,public.organization_role) to authenticated;
grant execute on function public.accept_organization_invite(uuid) to authenticated;
grant execute on function public.remove_organization_member(uuid,uuid) to authenticated;

commit;


