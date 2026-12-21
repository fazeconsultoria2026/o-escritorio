-- Permite conceder pacotes a contatos do CRM e reservar espaços internamente.
begin;

alter table public.contacts
  add column if not exists anonymized_at timestamptz;

alter table public.space_credit_packages
  alter column client_organization_id drop not null,
  add column if not exists contact_id uuid references public.contacts(id) on delete restrict;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.space_credit_packages'::regclass
      and conname='space_credit_packages_contact_id_fkey'
  ) then
    alter table public.space_credit_packages
      add constraint space_credit_packages_contact_id_fkey
      foreign key (contact_id) references public.contacts(id) on delete restrict;
  end if;
end;
$$;

alter table public.space_credit_packages
  drop constraint if exists space_credit_packages_one_beneficiary_check;
alter table public.space_credit_packages
  add constraint space_credit_packages_one_beneficiary_check
  check (
    (client_organization_id is not null and contact_id is null)
    or (client_organization_id is null and contact_id is not null)
  );

alter table public.space_reservations
  add column if not exists beneficiary_contact_id uuid references public.contacts(id) on delete restrict;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.space_reservations'::regclass
      and conname='space_reservations_beneficiary_contact_id_fkey'
  ) then
    alter table public.space_reservations
      add constraint space_reservations_beneficiary_contact_id_fkey
      foreign key (beneficiary_contact_id) references public.contacts(id) on delete restrict;
  end if;
end;
$$;

drop policy if exists space_reservations_insert on public.space_reservations;
create policy space_reservations_insert on public.space_reservations for insert to authenticated
  with check (
    created_by=(select auth.uid())
    and status='requested'
    and (select private.has_org_role(requesting_organization_id,array['owner','admin','member']::public.organization_role[]))
    and exists (
      select 1
      from public.bookable_resources resource
      where resource.id=resource_id
        and resource.active
        and (
          resource.organization_id <> requesting_organization_id
          or beneficiary_contact_id is not null
        )
    )
    and (
      beneficiary_contact_id is null
      or exists (
        select 1
        from public.contacts contact
        where contact.id=beneficiary_contact_id
          and contact.organization_id=requesting_organization_id
          and contact.anonymized_at is null
      )
    )
  );

drop function if exists public.check_space_reservation_conflict(uuid,uuid,timestamptz,timestamptz);
create or replace function public.check_space_reservation_conflict(
  p_requesting_organization_id uuid,
  p_resource_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_beneficiary_contact_id uuid default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_resource_owner uuid;
begin
  if p_starts_at is null or p_ends_at is null or p_starts_at >= p_ends_at then
    raise exception 'Informe um período de reserva válido.' using errcode='22023';
  end if;
  if not private.has_org_role(p_requesting_organization_id,array['owner','admin','member']::public.organization_role[]) then
    raise exception 'Sua conta não tem permissão para solicitar reservas nesta organização.' using errcode='42501';
  end if;

  select organization_id into v_resource_owner
  from public.bookable_resources
  where id=p_resource_id and active;
  if v_resource_owner is null then
    raise exception 'O espaço selecionado não está disponível para reserva.' using errcode='22023';
  end if;

  if p_beneficiary_contact_id is not null and not exists (
    select 1
    from public.contacts contact
    where contact.id=p_beneficiary_contact_id
      and contact.organization_id=p_requesting_organization_id
      and contact.anonymized_at is null
  ) then
    raise exception 'Selecione um contato ativo desta organização.' using errcode='22023';
  end if;
  if v_resource_owner=p_requesting_organization_id and p_beneficiary_contact_id is null then
    raise exception 'Uma reserva interna precisa estar vinculada a um contato ativo.' using errcode='22023';
  end if;

  return exists (
    select 1
    from public.space_reservations reservation
    where reservation.resource_id=p_resource_id
      and reservation.status in ('requested','confirmed')
      and tstzrange(reservation.starts_at,reservation.ends_at,'[)')
        && tstzrange(p_starts_at,p_ends_at,'[)')
  );
end;
$$;

revoke all on function public.check_space_reservation_conflict(uuid,uuid,timestamptz,timestamptz,uuid) from public, anon;
grant execute on function public.check_space_reservation_conflict(uuid,uuid,timestamptz,timestamptz,uuid) to authenticated;

drop function if exists public.grant_space_credit_package(uuid,uuid,text,text,text,numeric,date);
create or replace function public.grant_space_credit_package(
  p_organization_id uuid,
  p_client_organization_id uuid,
  p_contact_id uuid,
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
  if not private.has_org_role(p_organization_id,array['owner','admin']::public.organization_role[]) then
    raise exception 'Somente proprietários e administradores do espaço podem conceder pacotes.' using errcode='42501';
  end if;
  if (p_client_organization_id is null and p_contact_id is null)
    or (p_client_organization_id is not null and p_contact_id is not null) then
    raise exception 'Selecione uma empresa parceira ou um contato, mas não ambos.' using errcode='22023';
  end if;
  if p_client_organization_id=p_organization_id then
    raise exception 'A empresa parceira precisa ser diferente da organização do espaço.' using errcode='22023';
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

  if p_contact_id is not null then
    select case
      when nullif(trim(contact.company_name),'') is null then contact.display_name
      else concat(contact.display_name, ' · ', trim(contact.company_name))
    end
    into v_client_label
    from public.contacts contact
    where contact.id=p_contact_id
      and contact.organization_id=p_organization_id
      and contact.anonymized_at is null;
    if v_client_label is null then
      raise exception 'O contato não existe nesta organização ou foi anonimizado.' using errcode='P0002';
    end if;
  else
    select display_name into v_client_label
    from public.organizations
    where id=p_client_organization_id;
    if v_client_label is null then
      raise exception 'A organização cliente não foi encontrada.' using errcode='P0002';
    end if;
  end if;

  insert into public.space_credit_packages(
    organization_id, client_organization_id, contact_id, client_organization_label,
    package_name, package_period, resource_type, total_hours, valid_until, created_by
  )
  values (
    p_organization_id, p_client_organization_id, p_contact_id, v_client_label,
    trim(p_package_name), p_package_period, p_resource_type, p_total_hours, p_valid_until, (select auth.uid())
  )
  returning id into v_package_id;

  return v_package_id;
end;
$$;

revoke all on function public.grant_space_credit_package(uuid,uuid,uuid,text,text,text,numeric,date) from public, anon;
grant execute on function public.grant_space_credit_package(uuid,uuid,uuid,text,text,text,numeric,date) to authenticated;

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
  new.billed_hours := round((extract(epoch from (new.ends_at-new.starts_at))/3600)::numeric,2);
  if new.billed_hours <= 0 then
    raise exception 'A duração da reserva precisa ser maior que zero.' using errcode='22023';
  end if;

  if tg_op='INSERT' then
    new.check_in_code := replace(gen_random_uuid()::text,'-','');
    new.checked_in_at := null;
    new.checked_in_by := null;
    new.credits_charged_at := null;
    new.credits_refunded_at := null;
    return new;
  end if;
  new.check_in_code := old.check_in_code;
  new.beneficiary_contact_id := old.beneficiary_contact_id;

  if new.status is distinct from old.status and not (
    (old.status='requested' and new.status in ('confirmed','declined','cancelled'))
    or (old.status='confirmed' and new.status in ('cancelled','completed'))
  ) then
    raise exception 'Esta mudança de status da reserva não é permitida.' using errcode='22023';
  end if;

  if old.status='requested' and new.status='confirmed' then
    select organization_id,space_type into v_resource_owner,v_resource_type
    from public.bookable_resources
    where id=new.resource_id and active;
    if v_resource_owner is null then
      raise exception 'O espaço não está mais disponível.' using errcode='22023';
    end if;
    if not private.has_org_role(v_resource_owner,array['owner','admin']::public.organization_role[]) then
      raise exception 'Somente proprietários e administradores do espaço podem confirmar a reserva.' using errcode='42501';
    end if;
    if new.beneficiary_contact_id is not null and not exists (
      select 1 from public.contacts contact
      where contact.id=new.beneficiary_contact_id
        and contact.organization_id=new.requesting_organization_id
        and contact.anonymized_at is null
    ) then
      raise exception 'O contato vinculado à reserva está indisponível.' using errcode='22023';
    end if;

    if new.credit_package_id is not null then
      select * into v_package
      from public.space_credit_packages
      where id=new.credit_package_id
      for update;
      if not found or v_package.organization_id<>v_resource_owner then
        raise exception 'O pacote não pertence à organização responsável pelo espaço.' using errcode='22023';
      end if;
      if v_package.status<>'active' or v_package.valid_until<current_date then
        raise exception 'O pacote está inativo ou fora da validade.' using errcode='22023';
      end if;
      if v_package.resource_type<>'all' and v_package.resource_type<>v_resource_type then
        raise exception 'Este pacote não permite o tipo de espaço reservado.' using errcode='22023';
      end if;
      if new.starts_at::date>v_package.valid_until then
        raise exception 'A reserva começa depois da validade do pacote.' using errcode='22023';
      end if;

      if v_package.contact_id is not null then
        if new.requesting_organization_id<>v_resource_owner
          or new.beneficiary_contact_id is distinct from v_package.contact_id then
          raise exception 'Este pacote só pode ser usado em reservas internas para o contato beneficiário.' using errcode='22023';
        end if;
      elsif v_package.client_organization_id is null
        or v_package.client_organization_id<>new.requesting_organization_id then
        raise exception 'O pacote não pertence à organização solicitante.' using errcode='22023';
      end if;

      if v_package.total_hours-v_package.used_hours<new.billed_hours then
        raise exception 'Saldo insuficiente no pacote de horas.' using errcode='22023';
      end if;

      update public.space_credit_packages
      set used_hours=used_hours+new.billed_hours,
          status=case when used_hours+new.billed_hours>=total_hours then 'exhausted' else 'active' end,
          updated_at=now()
      where id=v_package.id;
      new.credits_charged_at := now();
      new.credits_refunded_at := null;
    end if;
  elsif old.status='confirmed' and new.status='cancelled'
    and old.credit_package_id is not null
    and old.credits_charged_at is not null
    and old.credits_refunded_at is null
    and old.starts_at>now() then
    select * into v_package
    from public.space_credit_packages
    where id=old.credit_package_id
    for update;
    if found then
      update public.space_credit_packages
      set used_hours=greatest(0,used_hours-old.billed_hours),
          status=case
            when valid_until<current_date then 'expired'
            when greatest(0,used_hours-old.billed_hours)>=total_hours then 'exhausted'
            else 'active'
          end,
          updated_at=now()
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

commit;

notify pgrst, 'reload schema';
