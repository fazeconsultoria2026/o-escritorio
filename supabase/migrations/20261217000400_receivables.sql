-- Local tracking of receivables. This does not collect or process payments.
begin;

create table public.receivables (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  contact_id uuid,
  opportunity_id uuid,
  description text not null check (char_length(trim(description)) between 2 and 240),
  amount numeric(14,2) not null check (amount > 0),
  due_date date not null,
  status text not null default 'open' check (status in ('open','paid','cancelled')),
  paid_at timestamptz,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,contact_id) references public.contacts(organization_id,id) on delete set null (contact_id),
  foreign key (organization_id,opportunity_id) references public.opportunities(organization_id,id) on delete set null (opportunity_id),
  check ((status='paid' and paid_at is not null) or (status<>'paid' and paid_at is null))
);
create index receivables_org_due_idx on public.receivables(organization_id,status,due_date);
alter table public.receivables enable row level security;
revoke all on public.receivables from anon,authenticated;
grant select,insert on public.receivables to authenticated;
grant update(contact_id,opportunity_id,description,amount,due_date,status,paid_at) on public.receivables to authenticated;
create policy receivables_read on public.receivables for select to authenticated
  using ((select private.is_org_member(organization_id)));
create policy receivables_insert on public.receivables for insert to authenticated
  with check (created_by=(select auth.uid()) and status='open' and paid_at is null
    and (select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])));
create policy receivables_update on public.receivables for update to authenticated
  using ((select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])))
  with check ((select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])));
create policy receivables_delete on public.receivables for delete to authenticated
  using ((select private.has_org_role(organization_id,array['owner','admin']::public.organization_role[])));
create trigger receivables_touch before update on public.receivables for each row execute function private.touch_updated_at();
create trigger receivables_audit after insert or update or delete on public.receivables for each row execute function private.write_audit_log();

create table public.payables (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  supplier_name text not null check (char_length(trim(supplier_name)) between 2 and 160),
  description text not null check (char_length(trim(description)) between 2 and 240),
  amount numeric(14,2) not null check (amount > 0),
  due_date date not null,
  status text not null default 'open' check (status in ('open','paid','cancelled')),
  paid_at timestamptz,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  check ((status='paid' and paid_at is not null) or (status<>'paid' and paid_at is null))
);
create index payables_org_due_idx on public.payables(organization_id,status,due_date);
alter table public.payables enable row level security;
revoke all on public.payables from anon,authenticated;
grant select,insert on public.payables to authenticated;
grant update(supplier_name,description,amount,due_date,status,paid_at) on public.payables to authenticated;
create policy payables_read on public.payables for select to authenticated
  using ((select private.is_org_member(organization_id)));
create policy payables_insert on public.payables for insert to authenticated
  with check (created_by=(select auth.uid()) and status='open' and paid_at is null
    and (select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])));
create policy payables_update on public.payables for update to authenticated
  using ((select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])))
  with check ((select private.has_org_role(organization_id,array['owner','admin','member']::public.organization_role[])));
create trigger payables_touch before update on public.payables for each row execute function private.touch_updated_at();
create trigger payables_audit after insert or update or delete on public.payables for each row execute function private.write_audit_log();

commit;
