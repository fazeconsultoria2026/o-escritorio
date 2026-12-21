begin;

alter table public.organizations
  add column if not exists pix_key text,
  add column if not exists pix_key_type text,
  add column if not exists pix_beneficiary_name text;

alter table public.partner_profiles
  add column if not exists pix_key text,
  add column if not exists pix_key_type text,
  add column if not exists pix_beneficiary_name text;

alter table public.organizations
  drop constraint if exists organizations_pix_key_type_check,
  drop constraint if exists organizations_pix_key_pair_check,
  drop constraint if exists organizations_pix_beneficiary_check;
alter table public.organizations
  add constraint organizations_pix_key_type_check
    check (pix_key_type is null or pix_key_type in ('cpf','cnpj','email','phone','random')),
  add constraint organizations_pix_key_pair_check
    check ((pix_key is null and pix_key_type is null) or (pix_key is not null and pix_key_type is not null)),
  add constraint organizations_pix_beneficiary_check
    check (pix_beneficiary_name is null or (char_length(trim(pix_beneficiary_name)) between 1 and 25 and pix_beneficiary_name !~ '[^ -~]'));

alter table public.partner_profiles
  drop constraint if exists partner_profiles_pix_key_type_check,
  drop constraint if exists partner_profiles_pix_key_pair_check,
  drop constraint if exists partner_profiles_pix_beneficiary_check;
alter table public.partner_profiles
  add constraint partner_profiles_pix_key_type_check
    check (pix_key_type is null or pix_key_type in ('cpf','cnpj','email','phone','random')),
  add constraint partner_profiles_pix_key_pair_check
    check ((pix_key is null and pix_key_type is null) or (pix_key is not null and pix_key_type is not null)),
  add constraint partner_profiles_pix_beneficiary_check
    check (pix_beneficiary_name is null or (char_length(trim(pix_beneficiary_name)) between 1 and 25 and pix_beneficiary_name !~ '[^ -~]'));

grant update (pix_key, pix_key_type, pix_beneficiary_name) on public.organizations to authenticated;
grant update (pix_key, pix_key_type, pix_beneficiary_name) on public.partner_profiles to authenticated;

alter table public.receivables
  add column if not exists payment_method text not null default 'pix_native',
  add column if not exists origin_category text not null default 'other',
  add column if not exists pix_payload text,
  add column if not exists external_payment_id text,
  add column if not exists payment_url text,
  add column if not exists partner_organization_id uuid,
  add column if not exists split_type text not null default 'none',
  add column if not exists hub_commission_percent numeric(5,2) not null default 0,
  add column if not exists hub_amount numeric(14,2) not null default 0,
  add column if not exists partner_amount numeric(14,2) not null default 0;

update public.receivables
set hub_amount = amount,
    partner_amount = 0
where split_type = 'none'
  and (hub_amount <> amount or partner_amount <> 0);

alter table public.receivables
  drop constraint if exists receivables_payment_method_check,
  drop constraint if exists receivables_origin_category_check,
  drop constraint if exists receivables_split_type_check,
  drop constraint if exists receivables_split_partner_check,
  drop constraint if exists receivables_split_amounts_check,
  drop constraint if exists receivables_partner_not_self_check;
alter table public.receivables
  add constraint receivables_payment_method_check
    check (payment_method in ('pix_native','cash','card_manual','asaas','mercadopago','efi')),
  add constraint receivables_origin_category_check
    check (origin_category in ('plan_subscription','cafeteria_pos','space_single_use','bpo_service','partner_intermediation','other')),
  add constraint receivables_split_type_check
    check (split_type in ('none','hub_receives','partner_receives')),
  add constraint receivables_split_partner_check
    check ((split_type = 'none' and partner_organization_id is null and hub_commission_percent = 0)
      or (split_type <> 'none' and partner_organization_id is not null)),
  add constraint receivables_split_amounts_check
    check (hub_commission_percent between 0 and 100 and hub_amount >= 0 and partner_amount >= 0
      and round(hub_amount + partner_amount, 2) = amount),
  add constraint receivables_partner_not_self_check
    check (partner_organization_id is null or partner_organization_id <> organization_id);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.receivables'::regclass
      and conname = 'receivables_partner_organization_id_fkey'
  ) then
    alter table public.receivables
      add constraint receivables_partner_organization_id_fkey
      foreign key (partner_organization_id)
      references public.organizations(id) on delete restrict;
  end if;
end;
$$;

grant update (
  payment_method, origin_category, pix_payload, external_payment_id, payment_url,
  partner_organization_id, split_type, hub_commission_percent, hub_amount, partner_amount
) on public.receivables to authenticated;

create or replace function private.calculate_receivable_split()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.split_type = 'none' then
    new.partner_organization_id := null;
    new.hub_commission_percent := 0;
    new.hub_amount := new.amount;
    new.partner_amount := 0;
    return new;
  end if;

  if new.partner_organization_id is null then
    raise exception 'Selecione o parceiro do split.' using errcode = '22023';
  end if;
  if new.partner_organization_id = new.organization_id then
    raise exception 'O parceiro do split deve ser outra organização.' using errcode = '22023';
  end if;
  if new.hub_commission_percent not between 0 and 100 then
    raise exception 'A comissão do O Escritório deve estar entre 0 e 100.' using errcode = '22023';
  end if;

  new.hub_amount := round(new.amount * new.hub_commission_percent / 100, 2);
  new.partner_amount := new.amount - new.hub_amount;
  return new;
end;
$$;

revoke all on function private.calculate_receivable_split() from public, anon, authenticated;
drop trigger if exists receivables_calculate_split on public.receivables;
create trigger receivables_calculate_split
  before insert or update of amount, split_type, hub_commission_percent, partner_organization_id
  on public.receivables
  for each row execute function private.calculate_receivable_split();

alter table public.payables
  add column if not exists source_receivable_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.payables'::regclass
      and conname = 'payables_source_receivable_id_fkey'
  ) then
    alter table public.payables
      add constraint payables_source_receivable_id_fkey
      foreign key (source_receivable_id)
      references public.receivables(id) on delete set null;
  end if;
end;
$$;

create unique index if not exists payables_org_source_receivable_unique
  on public.payables (organization_id, source_receivable_id)
  where source_receivable_id is not null;

create or replace function private.create_partner_split_payable()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_partner_name text;
begin
  if new.status <> 'paid'
    or new.split_type <> 'hub_receives'
    or new.partner_amount <= 0
    or (tg_op = 'UPDATE' and old.status = 'paid') then
    return new;
  end if;

  select display_name into v_partner_name
  from public.organizations
  where id = new.partner_organization_id;

  insert into public.payables (
    organization_id, supplier_name, description, amount, due_date, created_by, source_receivable_id
  )
  values (
    new.organization_id,
    left(coalesce(v_partner_name, 'Parceiro'), 160),
    'Repasse de Parceiro · ' || left(new.description, 200),
    new.partner_amount,
    current_date,
    coalesce(new.created_by, (select auth.uid())),
    new.id
  )
  on conflict (organization_id, source_receivable_id)
    where source_receivable_id is not null
    do nothing;

  return new;
end;
$$;

revoke all on function private.create_partner_split_payable() from public, anon, authenticated;
drop trigger if exists receivables_create_partner_split_payable on public.receivables;
create trigger receivables_create_partner_split_payable
  after insert or update of status on public.receivables
  for each row execute function private.create_partner_split_payable();

commit;

notify pgrst, 'reload schema';
