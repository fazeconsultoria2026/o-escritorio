begin;

alter table public.contacts
  add column if not exists anonymized_at timestamptz;

drop policy if exists contacts_update on public.contacts;
create policy contacts_update on public.contacts for update to authenticated
  using (
    anonymized_at is null
    and (select private.has_org_role(organization_id, array['owner','admin','member']::public.organization_role[]))
  )
  with check (
    anonymized_at is null
    and (select private.has_org_role(organization_id, array['owner','admin','member']::public.organization_role[]))
  );

create or replace function public.anonymize_contact(p_contact_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_contact public.contacts%rowtype;
begin
  select * into v_contact
  from public.contacts
  where id = p_contact_id
  for update;

  if not found then
    raise exception 'Contato não encontrado.' using errcode = 'P0002';
  end if;
  if not private.has_org_role(v_contact.organization_id, array['owner','admin']::public.organization_role[]) then
    raise exception 'Somente proprietários e administradores podem anonimizar contatos.' using errcode = '42501';
  end if;
  if v_contact.anonymized_at is not null then
    return;
  end if;

  update public.contacts
  set display_name = 'Contato anonimizado ' || left(v_contact.id::text, 8),
      company_name = null,
      email = null,
      phone = null,
      notes = null,
      anonymized_at = now()
  where id = v_contact.id;

  update public.opportunities
  set title = 'Oportunidade anonimizada ' || left(id::text, 8),
      details = '{}'::jsonb
  where organization_id = v_contact.organization_id
    and contact_id = v_contact.id;

  update public.tasks
  set title = 'Tarefa anonimizada ' || left(id::text, 8),
      description = null
  where organization_id = v_contact.organization_id
    and opportunity_id in (
      select id
      from public.opportunities
      where organization_id = v_contact.organization_id
        and contact_id = v_contact.id
    );

  if to_regclass('public.receivables') is not null then
    execute $statement$
      update public.receivables
      set description = 'Lançamento financeiro anonimizado ' || left(id::text, 8)
      where organization_id = $1
        and (
          contact_id = $2
          or opportunity_id in (
            select id from public.opportunities
            where organization_id = $1 and contact_id = $2
          )
        )
    $statement$ using v_contact.organization_id, v_contact.id;
  end if;

  if to_regclass('public.leads') is not null then
    execute $statement$
      update public.leads
      set name = 'Lead anonimizado ' || left(id::text, 8),
          company_name = null,
          phone = null,
          email = null,
          notes = null
      where organization_id = $1
        and converted_contact_id = $2
    $statement$ using v_contact.organization_id, v_contact.id;
  end if;

  insert into public.audit_log(organization_id, actor_id, entity_name, record_id, action)
  values (v_contact.organization_id, (select auth.uid()), 'contact_lgpd_anonymization', v_contact.id, 'UPDATE');
end;
$$;

revoke all on function public.anonymize_contact(uuid) from public, anon;
grant execute on function public.anonymize_contact(uuid) to authenticated;

create extension if not exists btree_gist;

do $$
begin
  if to_regclass('public.space_reservations') is not null
    and not exists (
      select 1
      from pg_constraint
      where conrelid = 'public.space_reservations'::regclass
        and conname = 'space_reservations_no_overlap'
    ) then
    execute $statement$
      alter table public.space_reservations
      add constraint space_reservations_no_overlap
      exclude using gist (
        resource_id with =,
        tstzrange(starts_at, ends_at, '[)') with &&
      )
      where (status in ('requested','confirmed'))
    $statement$;
  end if;
end;
$$;

create or replace function public.check_space_reservation_conflict(
  p_requesting_organization_id uuid,
  p_resource_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_starts_at is null or p_ends_at is null or p_starts_at >= p_ends_at then
    raise exception 'Informe um período de reserva válido.' using errcode = '22023';
  end if;
  if not private.has_org_role(p_requesting_organization_id, array['owner','admin','member']::public.organization_role[]) then
    raise exception 'Sua conta não tem permissão para solicitar reservas nesta organização.' using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.bookable_resources
    where id = p_resource_id
      and active
      and organization_id <> p_requesting_organization_id
  ) then
    raise exception 'O espaço selecionado não está disponível para reserva.' using errcode = '22023';
  end if;

  return exists (
    select 1
    from public.space_reservations
    where resource_id = p_resource_id
      and status in ('requested','confirmed')
      and tstzrange(starts_at, ends_at, '[)') && tstzrange(p_starts_at, p_ends_at, '[)')
  );
end;
$$;

revoke all on function public.check_space_reservation_conflict(uuid, uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.check_space_reservation_conflict(uuid, uuid, timestamptz, timestamptz) to authenticated;

create or replace function private.guard_receivable_opportunity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_opportunity_contact_id uuid;
begin
  if new.opportunity_id is null then
    return new;
  end if;

  select contact_id into v_opportunity_contact_id
  from public.opportunities
  where organization_id = new.organization_id
    and id = new.opportunity_id;

  if not found then
    raise exception 'A oportunidade vinculada não existe nesta organização.' using errcode = '23503';
  end if;

  new.contact_id := v_opportunity_contact_id;

  if new.status <> 'cancelled' then
    perform pg_advisory_xact_lock(hashtext(new.organization_id::text || ':' || new.opportunity_id::text));
    if exists (
      select 1
      from public.receivables existing
      where existing.organization_id = new.organization_id
        and existing.opportunity_id = new.opportunity_id
        and existing.status <> 'cancelled'
        and existing.id is distinct from new.id
    ) then
      raise exception 'Já existe um lançamento ativo para esta oportunidade.' using errcode = '23505';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.guard_receivable_opportunity() from public, anon, authenticated;

do $$
begin
  if to_regclass('public.receivables') is not null then
    execute 'drop trigger if exists receivables_opportunity_guard on public.receivables';
    execute 'create trigger receivables_opportunity_guard before insert or update of opportunity_id, contact_id, status on public.receivables for each row execute function private.guard_receivable_opportunity()';

    if not exists (
      select 1
      from public.receivables
      where opportunity_id is not null
        and status <> 'cancelled'
      group by organization_id, opportunity_id
      having count(*) > 1
    ) then
      execute 'create unique index if not exists receivables_opportunity_active_unique on public.receivables (organization_id, opportunity_id) where opportunity_id is not null and status <> ''cancelled''';
    end if;
  end if;
end;
$$;

commit;

notify pgrst, 'reload schema';
