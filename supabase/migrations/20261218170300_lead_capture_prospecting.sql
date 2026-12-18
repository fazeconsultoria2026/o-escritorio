begin;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 160),
  company_name text check (company_name is null or char_length(trim(company_name)) <= 160),
  phone text check (phone is null or char_length(trim(phone)) <= 40),
  email text check (email is null or char_length(trim(email)) <= 254),
  city text not null default 'Garanhuns' check (char_length(trim(city)) between 1 and 100),
  state char(2) not null default 'PE' check (state = upper(state)),
  segment public.segment_type not null default 'services',
  custom_segment text,
  source text not null default 'bpo_outreach'
    check (source in ('referral','instagram_traffic','coworking_visit','bpo_outreach','website_form','partner_network')),
  temperature text not null default 'warm'
    check (temperature in ('cold','warm','hot')),
  status text not null default 'new'
    check (status in ('new','contacted','qualified','forwarded','converted','discarded')),
  assigned_to uuid,
  notes text check (notes is null or char_length(notes) <= 2000),
  converted_contact_id uuid,
  converted_opportunity_id uuid,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  check (
    (segment = 'other' and custom_segment is not null and char_length(trim(custom_segment)) between 2 and 80)
    or (segment <> 'other' and custom_segment is null)
  ),
  constraint leads_assignee_same_org foreign key (organization_id, assigned_to)
    references public.organization_memberships(organization_id, user_id)
    on delete set null (assigned_to),
  constraint leads_contact_same_org foreign key (organization_id, converted_contact_id)
    references public.contacts(organization_id, id)
    on delete set null (converted_contact_id),
  constraint leads_opportunity_same_org foreign key (organization_id, converted_opportunity_id)
    references public.opportunities(organization_id, id)
    on delete set null (converted_opportunity_id)
);

create index if not exists leads_org_created_idx
  on public.leads (organization_id, created_at desc);
create index if not exists leads_org_status_idx
  on public.leads (organization_id, status, created_at desc);
create index if not exists leads_org_segment_idx
  on public.leads (organization_id, segment);
create index if not exists leads_org_assignee_idx
  on public.leads (organization_id, assigned_to) where assigned_to is not null;

alter table public.leads enable row level security;
revoke all on public.leads from anon, authenticated;
grant select, insert on public.leads to authenticated;
grant update (name, company_name, phone, email, city, state, segment, custom_segment,
  source, temperature, assigned_to, notes) on public.leads to authenticated;

drop policy if exists leads_read on public.leads;
create policy leads_read on public.leads for select to authenticated
  using ((select private.is_org_member(organization_id)));

drop policy if exists leads_insert on public.leads;
create policy leads_insert on public.leads for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select private.has_org_role(organization_id, array['owner','admin','member']::public.organization_role[]))
  );

drop policy if exists leads_update on public.leads;
create policy leads_update on public.leads for update to authenticated
  using ((select private.has_org_role(organization_id, array['owner','admin','member']::public.organization_role[])))
  with check ((select private.has_org_role(organization_id, array['owner','admin','member']::public.organization_role[])));

drop trigger if exists leads_touch on public.leads;
create trigger leads_touch before update on public.leads
  for each row execute function private.touch_updated_at();

drop trigger if exists leads_audit on public.leads;
create trigger leads_audit after insert or update or delete on public.leads
  for each row execute function private.write_audit_log();

create or replace function public.update_lead_status(
  p_lead_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead public.leads%rowtype;
begin
  if p_status not in ('new','contacted','qualified','discarded') then
    raise exception 'O status informado não pode ser definido manualmente.' using errcode = '22023';
  end if;

  select * into v_lead
  from public.leads
  where id = p_lead_id
  for update;

  if not found then
    raise exception 'Lead não encontrado.' using errcode = 'P0002';
  end if;
  if not private.has_org_role(v_lead.organization_id, array['owner','admin','member']::public.organization_role[]) then
    raise exception 'Sua conta não tem permissão para atualizar este lead.' using errcode = '42501';
  end if;
  if v_lead.status in ('forwarded','converted') then
    raise exception 'O status deste lead já foi encerrado.' using errcode = '23514';
  end if;

  update public.leads
  set status = p_status
  where id = v_lead.id;
end;
$$;

revoke all on function public.update_lead_status(uuid, text) from public, anon;
grant execute on function public.update_lead_status(uuid, text) to authenticated;

create or replace function public.convert_lead_to_opportunity(
  p_lead_id uuid,
  p_opportunity_title text,
  p_contact_consent_confirmed boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead public.leads%rowtype;
  v_contact_id uuid;
  v_opportunity_id uuid;
  v_title text := trim(coalesce(p_opportunity_title, ''));
begin
  if p_contact_consent_confirmed is not true then
    raise exception 'Confirme a autorização para registrar os dados no CRM.' using errcode = '22023';
  end if;
  if char_length(v_title) not between 2 and 180 then
    raise exception 'O título da oportunidade deve ter entre 2 e 180 caracteres.' using errcode = '22023';
  end if;

  select * into v_lead
  from public.leads
  where id = p_lead_id
  for update;

  if not found then
    raise exception 'Lead não encontrado neste espaço de trabalho.' using errcode = 'P0002';
  end if;
  if not private.has_org_role(v_lead.organization_id, array['owner','admin','member']::public.organization_role[]) then
    raise exception 'Sua conta não tem permissão para converter este lead.' using errcode = '42501';
  end if;

  if v_lead.status = 'converted' then
    if v_lead.converted_contact_id is null or v_lead.converted_opportunity_id is null then
      raise exception 'O lead já foi convertido, mas os registros vinculados não estão disponíveis.' using errcode = '23514';
    end if;
    return jsonb_build_object(
      'contact_id', v_lead.converted_contact_id,
      'opportunity_id', v_lead.converted_opportunity_id
    );
  end if;

  if v_lead.status in ('forwarded','discarded') then
    raise exception 'Este lead não pode ser convertido no status atual.' using errcode = '23514';
  end if;

  insert into public.contacts (
    organization_id, display_name, company_name, contact_kind, email, phone,
    source, notes, contact_consent_at, created_by
  )
  values (
    v_lead.organization_id, v_lead.name, v_lead.company_name, 'person',
    v_lead.email, v_lead.phone, v_lead.source, v_lead.notes, now(), (select auth.uid())
  )
  returning id into v_contact_id;

  insert into public.opportunities (
    organization_id, contact_id, title, stage, status, expected_value, source, created_by
  )
  values (
    v_lead.organization_id, v_contact_id, v_title, 'lead_received', 'open', 0,
    v_lead.source, (select auth.uid())
  )
  returning id into v_opportunity_id;

  update public.leads
  set status = 'converted',
      converted_contact_id = v_contact_id,
      converted_opportunity_id = v_opportunity_id
  where id = v_lead.id;

  return jsonb_build_object(
    'contact_id', v_contact_id,
    'opportunity_id', v_opportunity_id
  );
end;
$$;

revoke all on function public.convert_lead_to_opportunity(uuid, text, boolean) from public, anon;
grant execute on function public.convert_lead_to_opportunity(uuid, text, boolean) to authenticated;

create or replace function public.forward_lead_to_partner(
  p_lead_id uuid,
  p_partner_organization_id uuid,
  p_need_summary text,
  p_approved_share boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead public.leads%rowtype;
  v_request_id uuid;
  v_summary text := trim(coalesce(p_need_summary, ''));
begin
  if p_approved_share is not true then
    raise exception 'Confirme a autorização para compartilhar o resumo com o parceiro.' using errcode = '22023';
  end if;
  if char_length(v_summary) not between 5 and 1000 then
    raise exception 'O resumo do pedido deve ter entre 5 e 1.000 caracteres.' using errcode = '22023';
  end if;

  select * into v_lead
  from public.leads
  where id = p_lead_id
  for update;

  if not found then
    raise exception 'Lead não encontrado neste espaço de trabalho.' using errcode = 'P0002';
  end if;
  if not private.has_org_role(v_lead.organization_id, array['owner','admin','member']::public.organization_role[]) then
    raise exception 'Sua conta não tem permissão para encaminhar este lead.' using errcode = '42501';
  end if;
  if v_lead.status in ('forwarded','converted','discarded') then
    raise exception 'Este lead não pode ser encaminhado no status atual.' using errcode = '23514';
  end if;
  if p_partner_organization_id = v_lead.organization_id then
    raise exception 'Escolha outra organização da rede de parceiros.' using errcode = '22023';
  end if;
  if not exists (
    select 1
    from public.partner_profiles
    where organization_id = p_partner_organization_id
      and status = 'published'
  ) then
    raise exception 'O parceiro selecionado não tem perfil publicado.' using errcode = '23503';
  end if;

  insert into public.partner_requests (
    requesting_organization_id, partner_organization_id, need_summary,
    approved_share, approved_by, status
  )
  values (
    v_lead.organization_id, p_partner_organization_id, v_summary,
    true, (select auth.uid()), 'submitted'
  )
  returning id into v_request_id;

  update public.leads
  set status = 'forwarded'
  where id = v_lead.id;

  return v_request_id;
end;
$$;

revoke all on function public.forward_lead_to_partner(uuid, uuid, text, boolean) from public, anon;
grant execute on function public.forward_lead_to_partner(uuid, uuid, text, boolean) to authenticated;

commit;

notify pgrst, 'reload schema';
