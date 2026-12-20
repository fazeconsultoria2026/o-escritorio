-- Pacotes de horas, controle de créditos e check-in para reservas de espaços.
begin;

create table if not exists public.space_credit_packages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_organization_id uuid not null references public.organizations(id) on delete cascade,
  client_organization_label text not null,
  package_name text not null check (char_length(trim(package_name)) between 2 and 160),
  package_period text not null default 'one_off' check (package_period in ('monthly','one_off')),
  resource_type text not null default 'all' check (resource_type in ('all','meeting_room','private_desk','podcast_studio')),
  total_hours numeric(10,4) not null check (total_hours > 0),
  used_hours numeric(10,4) not null default 0 check (used_hours >= 0 and used_hours <= total_hours),
  valid_until date not null,
  status text not null default 'active' check (status in ('active','exhausted','expired')),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (organization_id <> client_organization_id),
  unique (id, organization_id, client_organization_id)
);

create index if not exists space_credit_packages_owner_client_idx
  on public.space_credit_packages(organization_id, client_organization_id, status, valid_until);
create index if not exists space_credit_packages_client_idx
  on public.space_credit_packages(client_organization_id, status, valid_until);

alter table public.space_reservations
  add column if not exists credit_package_id uuid,
  add column if not exists billed_hours numeric(10,4) not null default 0,
  add column if not exists credits_charged_at timestamptz,
  add column if not exists credits_refunded_at timestamptz,
  add column if not exists check_in_code text,
  add column if not exists checked_in_at timestamptz,
  add column if not exists checked_in_by uuid references auth.users(id) on delete set null;

update public.space_reservations
set check_in_code = replace(gen_random_uuid()::text, '-', '')
where check_in_code is null;

alter table public.space_reservations
  alter column check_in_code set default replace(gen_random_uuid()::text, '-', ''),
  alter column check_in_code set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.space_reservations'::regclass and conname='space_reservations_credit_package_fkey') then
    alter table public.space_reservations
      add constraint space_reservations_credit_package_fkey
      foreign key (credit_package_id) references public.space_credit_packages(id) on delete restrict;
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.space_reservations'::regclass and conname='space_reservations_billed_hours_check') then
    alter table public.space_reservations
      add constraint space_reservations_billed_hours_check check (billed_hours >= 0);
  end if;
end;
$$;

create unique index if not exists space_reservations_check_in_code_idx
  on public.space_reservations(check_in_code);
create index if not exists space_reservations_credit_package_idx
  on public.space_reservations(credit_package_id) where credit_package_id is not null;

alter table public.space_credit_packages enable row level security;
revoke all on public.space_credit_packages from anon, authenticated;
grant select on public.space_credit_packages to authenticated;

drop policy if exists space_credit_packages_read on public.space_credit_packages;
create policy space_credit_packages_read on public.space_credit_packages for select to authenticated
  using (
    (select private.is_org_member(organization_id))
    or (select private.is_org_member(client_organization_id))
  );

create or replace function public.grant_space_credit_package(
  p_organization_id uuid,
  p_client_organization_id uuid,
  p_package_name text,
  p_package_period text,
  p_resource_type text,
  p_total_hours numeric,
  p_valid_until date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_package_id uuid;
  v_client_label text;
begin
  if not private.has_org_role(p_organization_id, array['owner','admin']::public.organization_role[]) then
    raise exception 'Somente proprietários e administradores do espaço podem conceder pacotes.' using errcode='42501';
  end if;
  if p_client_organization_id is null or p_client_organization_id = p_organization_id then
    raise exception 'Selecione uma organização cliente diferente da organização do espaço.' using errcode='22023';
  end if;
  if not exists (select 1 from public.bookable_resources where organization_id=p_organization_id) then
    raise exception 'Cadastre ao menos um espaço antes de conceder pacotes.' using errcode='22023';
  end if;
  if p_package_name is null or char_length(trim(p_package_name)) not between 2 and 160 then
    raise exception 'O nome do pacote deve ter entre 2 e 160 caracteres.' using errcode='22023';
  end if;
  if p_package_period is null or p_package_period not in ('monthly','one_off')
    or p_resource_type is null or p_resource_type not in ('all','meeting_room','private_desk','podcast_studio') then
    raise exception 'Periodicidade ou tipo de espaço inválido.' using errcode='22023';
  end if;
  if p_total_hours is null or p_total_hours <= 0 or p_total_hours > 100000 then
    raise exception 'Informe uma quantidade de horas maior que zero e até 100.000.' using errcode='22023';
  end if;
  if p_valid_until is null or p_valid_until < current_date then
    raise exception 'A validade precisa ser hoje ou uma data futura.' using errcode='22023';
  end if;

  select display_name into v_client_label
  from public.organizations
  where id=p_client_organization_id;
  if v_client_label is null then
    raise exception 'A organização cliente não foi encontrada.' using errcode='P0002';
  end if;

  insert into public.space_credit_packages(
    organization_id, client_organization_id, client_organization_label,
    package_name, package_period, resource_type, total_hours, valid_until, created_by
  )
  values (
    p_organization_id, p_client_organization_id, v_client_label,
    trim(p_package_name), p_package_period, p_resource_type, p_total_hours, p_valid_until, (select auth.uid())
  )
  returning id into v_package_id;

  return v_package_id;
end;
$$;

revoke all on function public.grant_space_credit_package(uuid,uuid,text,text,text,numeric,date) from public, anon;
grant execute on function public.grant_space_credit_package(uuid,uuid,text,text,text,numeric,date) to authenticated;

create or replace function public.list_space_credit_clients(p_organization_id uuid)
returns table(client_organization_id uuid, client_organization_label text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_org_role(p_organization_id, array['owner','admin']::public.organization_role[]) then
    raise exception 'Somente proprietários e administradores podem consultar clientes de espaços.' using errcode='42501';
  end if;

  return query
  select distinct client.id, client.display_name
  from public.organizations client
  where client.id <> p_organization_id
    and (
      exists (
        select 1
        from public.partner_profiles profile
        where profile.organization_id=client.id and profile.status='published'
      )
      or exists (
        select 1
        from public.space_reservations reservation
        join public.bookable_resources resource on resource.id=reservation.resource_id
        where resource.organization_id=p_organization_id
          and reservation.requesting_organization_id=client.id
          and reservation.status <> 'cancelled'
      )
    )
  order by client.display_name;
end;
$$;

revoke all on function public.list_space_credit_clients(uuid) from public, anon;
grant execute on function public.list_space_credit_clients(uuid) to authenticated;

create or replace function public.expire_space_credit_packages()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expired_count integer;
begin
  if (select auth.uid()) is null then
    raise exception 'É necessário entrar no sistema para atualizar a validade dos pacotes.' using errcode='28000';
  end if;

  update public.space_credit_packages
  set status='expired', updated_at=now()
  where status in ('active','exhausted')
    and valid_until < current_date
    and (
      private.is_org_member(organization_id)
      or private.is_org_member(client_organization_id)
    );
  get diagnostics v_expired_count = row_count;
  return v_expired_count;
end;
$$;

revoke all on function public.expire_space_credit_packages() from public, anon;
grant execute on function public.expire_space_credit_packages() to authenticated;

create or replace function private.handle_space_reservation_credits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_resource_owner uuid;
  v_resource_type text;
  v_package public.space_credit_packages%rowtype;
begin
  new.billed_hours := round((extract(epoch from (new.ends_at - new.starts_at)) / 3600)::numeric, 2);
  if new.billed_hours <= 0 then
    raise exception 'A duração da reserva precisa ser maior que zero.' using errcode='22023';
  end if;

  if tg_op = 'INSERT' then
    new.check_in_code := replace(gen_random_uuid()::text, '-', '');
    new.checked_in_at := null;
    new.checked_in_by := null;
    new.credits_charged_at := null;
    new.credits_refunded_at := null;
    return new;
  end if;
  new.check_in_code := old.check_in_code;

  if new.status is distinct from old.status then
    if not (
      (old.status='requested' and new.status in ('confirmed','declined','cancelled'))
      or (old.status='confirmed' and new.status in ('cancelled','completed'))
    ) then
      raise exception 'Esta mudança de status da reserva não é permitida.' using errcode='22023';
    end if;
  end if;

  if old.status='requested' and new.status='confirmed' then
    select organization_id, space_type into v_resource_owner, v_resource_type
    from public.bookable_resources
    where id=new.resource_id and active;
    if v_resource_owner is null then
      raise exception 'O espaço não está mais disponível.' using errcode='22023';
    end if;
    if not private.has_org_role(v_resource_owner, array['owner','admin']::public.organization_role[]) then
      raise exception 'Somente a equipe responsável pelo espaço pode confirmar a reserva.' using errcode='42501';
    end if;

    if new.credit_package_id is not null then
      select * into v_package
      from public.space_credit_packages
      where id=new.credit_package_id
      for update;
      if not found
        or v_package.organization_id <> v_resource_owner
        or v_package.client_organization_id <> new.requesting_organization_id then
        raise exception 'O pacote não pertence a este espaço e à organização solicitante.' using errcode='22023';
      end if;
      if v_package.status <> 'active' or v_package.valid_until < current_date then
        raise exception 'O pacote está inativo ou fora da validade.' using errcode='22023';
      end if;
      if v_package.resource_type <> 'all' and v_package.resource_type <> v_resource_type then
        raise exception 'Este pacote não permite o tipo de espaço reservado.' using errcode='22023';
      end if;
      if new.starts_at::date > v_package.valid_until then
        raise exception 'A reserva começa depois da validade do pacote.' using errcode='22023';
      end if;
      if v_package.total_hours - v_package.used_hours < new.billed_hours then
        raise exception 'Saldo insuficiente no pacote de horas.' using errcode='22023';
      end if;

      update public.space_credit_packages
      set used_hours = used_hours + new.billed_hours,
          status = case when used_hours + new.billed_hours >= total_hours then 'exhausted' else 'active' end,
          updated_at = now()
      where id=v_package.id;
      new.credits_charged_at := now();
      new.credits_refunded_at := null;
    end if;
  elsif old.status='confirmed' and new.status='cancelled'
    and old.credit_package_id is not null
    and old.credits_charged_at is not null
    and old.credits_refunded_at is null
    and old.starts_at > now() then
    select * into v_package
    from public.space_credit_packages
    where id=old.credit_package_id
    for update;
    if found then
      update public.space_credit_packages
      set used_hours = greatest(0, used_hours - old.billed_hours),
          status = case
            when valid_until < current_date then 'expired'
            when greatest(0, used_hours - old.billed_hours) >= total_hours then 'exhausted'
            else 'active'
          end,
          updated_at = now()
      where id=v_package.id;
    end if;
    new.credits_refunded_at := now();
  end if;

  return new;
end;
$$;

revoke all on function private.handle_space_reservation_credits() from public, anon, authenticated;
drop trigger if exists space_reservations_credits on public.space_reservations;
create trigger space_reservations_credits
  before insert or update on public.space_reservations
  for each row execute function private.handle_space_reservation_credits();

create or replace function public.check_in_space_reservation(p_check_in_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reservation public.space_reservations%rowtype;
  v_resource_owner uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'É necessário entrar no sistema para validar o check-in.' using errcode='28000';
  end if;
  if p_check_in_code is null or char_length(trim(p_check_in_code)) <> 32 then
    raise exception 'Código de check-in inválido.' using errcode='22023';
  end if;

  select * into v_reservation
  from public.space_reservations
  where check_in_code=lower(trim(p_check_in_code))
  for update;
  if not found then
    raise exception 'Voucher não encontrado.' using errcode='P0002';
  end if;
  select organization_id into v_resource_owner
  from public.bookable_resources
  where id=v_reservation.resource_id;
  if not private.has_org_role(v_resource_owner, array['owner','admin','member']::public.organization_role[]) then
    raise exception 'Somente integrantes da equipe responsável pelo espaço podem validar o check-in.' using errcode='42501';
  end if;
  if v_reservation.status <> 'confirmed' then
    raise exception 'A reserva não está confirmada.' using errcode='22023';
  end if;
  if v_reservation.checked_in_at is not null then
    return jsonb_build_object('checked_in_at', v_reservation.checked_in_at, 'already_checked_in', true);
  end if;
  if now() < v_reservation.starts_at - interval '30 minutes' or now() >= v_reservation.ends_at then
    raise exception 'O check-in pode ser validado até 30 minutos antes do início e antes do término da reserva.' using errcode='22023';
  end if;

  update public.space_reservations
  set checked_in_at=now(), checked_in_by=(select auth.uid())
  where id=v_reservation.id
  returning checked_in_at into v_reservation.checked_in_at;

  return jsonb_build_object('checked_in_at', v_reservation.checked_in_at, 'already_checked_in', false);
end;
$$;

revoke all on function public.check_in_space_reservation(text) from public, anon;
grant execute on function public.check_in_space_reservation(text) to authenticated;

drop trigger if exists space_credit_packages_touch on public.space_credit_packages;
create trigger space_credit_packages_touch before update on public.space_credit_packages
  for each row execute function private.touch_updated_at();

commit;

notify pgrst, 'reload schema';
