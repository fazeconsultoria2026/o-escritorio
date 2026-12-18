begin;

alter table public.organizations
  add column if not exists public_lead_slug text;

alter table public.organizations
  alter column public_lead_slug
  set default replace(gen_random_uuid()::text, '-', '');

update public.organizations
set public_lead_slug = replace(gen_random_uuid()::text, '-', '')
where public_lead_slug is null;

alter table public.organizations
  alter column public_lead_slug set not null;

create unique index if not exists organizations_public_lead_slug_unique
  on public.organizations(public_lead_slug);

alter table public.leads
  alter column created_by drop not null;

alter table public.leads
  add column if not exists public_contact_consent_at timestamptz;

revoke all on public.leads from anon;

create table if not exists private.public_lead_capture_rate_limits (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  fingerprint text not null,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 1 check (request_count > 0),
  primary key (organization_id, fingerprint)
);

alter table private.public_lead_capture_rate_limits enable row level security;
revoke all on table private.public_lead_capture_rate_limits from public, anon, authenticated;

create table if not exists public.lead_activity_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  lead_id uuid,
  actor_id uuid references auth.users(id) on delete set null,
  activity_type text not null,
  created_at timestamptz not null default now(),
  constraint lead_activity_events_lead_same_org foreign key (organization_id, lead_id)
    references public.leads(organization_id, id) on delete set null (lead_id)
);

alter table public.lead_activity_events
  drop constraint if exists lead_activity_events_activity_type_check;
alter table public.lead_activity_events
  add constraint lead_activity_events_activity_type_check
  check (activity_type in ('lead_created', 'whatsapp_opened', 'whatsapp_sent', 'followup_completed'));

create index if not exists lead_activity_events_org_time_idx
  on public.lead_activity_events(organization_id, created_at desc);
create index if not exists lead_activity_events_org_type_time_idx
  on public.lead_activity_events(organization_id, activity_type, created_at desc);

alter table public.lead_activity_events enable row level security;
revoke all on public.lead_activity_events from anon, authenticated;
grant select on public.lead_activity_events to authenticated;

drop policy if exists lead_activity_events_read on public.lead_activity_events;
create policy lead_activity_events_read on public.lead_activity_events
  for select to authenticated
  using ((select private.is_org_member(organization_id)));

create or replace function private.log_lead_created_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.lead_activity_events(organization_id, lead_id, actor_id, activity_type)
  values (new.organization_id, new.id, new.created_by, 'lead_created');
  return new;
end;
$$;

revoke all on function private.log_lead_created_activity() from public, anon, authenticated;

drop trigger if exists leads_activity_after_insert on public.leads;
create trigger leads_activity_after_insert
  after insert on public.leads
  for each row execute function private.log_lead_created_activity();

create or replace function private.log_followup_completed_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'done' and old.status is distinct from new.status then
    insert into public.lead_activity_events(organization_id, actor_id, activity_type)
    values (new.organization_id, (select auth.uid()), 'followup_completed');
  end if;
  return new;
end;
$$;

revoke all on function private.log_followup_completed_activity() from public, anon, authenticated;

drop trigger if exists tasks_followup_activity_after_complete on public.tasks;
create trigger tasks_followup_activity_after_complete
  after update of status on public.tasks
  for each row execute function private.log_followup_completed_activity();

create or replace function public.record_lead_whatsapp_approach(p_lead_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead public.leads%rowtype;
  v_actor uuid := (select auth.uid());
begin
  if v_actor is null then
    raise exception 'Entre na sua conta para registrar uma abordagem.' using errcode = '28000';
  end if;

  select * into v_lead
  from public.leads
  where id = p_lead_id
  for update;

  if not found then
    raise exception 'Lead não encontrado.' using errcode = 'P0002';
  end if;
  if not private.has_org_role(v_lead.organization_id, array['owner','admin','member']::public.organization_role[]) then
    raise exception 'Sua conta não tem permissão para abordar este lead.' using errcode = '42501';
  end if;
  if v_lead.status = 'new' then
    update public.leads
    set status = 'contacted'
    where id = v_lead.id;
  end if;

  insert into public.lead_activity_events(organization_id, lead_id, actor_id, activity_type)
  values (v_lead.organization_id, v_lead.id, v_actor, 'whatsapp_opened');
end;
$$;

revoke all on function public.record_lead_whatsapp_approach(uuid) from public, anon;
grant execute on function public.record_lead_whatsapp_approach(uuid) to authenticated;

create or replace function public.record_lead_whatsapp_sent(p_lead_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead public.leads%rowtype;
  v_actor uuid := (select auth.uid());
begin
  if v_actor is null then
    raise exception 'Entre na sua conta para registrar o envio.' using errcode = '28000';
  end if;

  select * into v_lead
  from public.leads
  where id = p_lead_id
  for update;

  if not found then
    raise exception 'Lead não encontrado.' using errcode = 'P0002';
  end if;
  if not private.has_org_role(v_lead.organization_id, array['owner','admin','member']::public.organization_role[]) then
    raise exception 'Sua conta não tem permissão para registrar esta abordagem.' using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.lead_activity_events
    where organization_id = v_lead.organization_id
      and lead_id = v_lead.id
      and actor_id = v_actor
      and activity_type = 'whatsapp_opened'
      and created_at >= now() - interval '30 minutes'
  ) then
    raise exception 'Abra primeiro a conversa deste lead no WhatsApp.' using errcode = '22023';
  end if;
  if exists (
    select 1
    from public.lead_activity_events
    where organization_id = v_lead.organization_id
      and lead_id = v_lead.id
      and actor_id = v_actor
      and activity_type = 'whatsapp_sent'
      and created_at >= now() - interval '30 seconds'
  ) then
    return;
  end if;

  insert into public.lead_activity_events(organization_id, lead_id, actor_id, activity_type)
  values (v_lead.organization_id, v_lead.id, v_actor, 'whatsapp_sent');
end;
$$;

revoke all on function public.record_lead_whatsapp_sent(uuid) from public, anon;
grant execute on function public.record_lead_whatsapp_sent(uuid) to authenticated;

create or replace function public.submit_public_lead(
  p_slug text,
  p_name text,
  p_company_name text,
  p_phone text,
  p_email text,
  p_city text,
  p_state text,
  p_segment public.segment_type,
  p_custom_segment text,
  p_source text,
  p_need text,
  p_consent boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_organization_id uuid;
  v_name text := trim(coalesce(p_name, ''));
  v_company_name text := nullif(trim(coalesce(p_company_name, '')), '');
  v_phone text := trim(coalesce(p_phone, ''));
  v_phone_digits text;
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_city text := coalesce(nullif(trim(coalesce(p_city, '')), ''), 'Garanhuns');
  v_state text := upper(trim(coalesce(p_state, 'PE')));
  v_custom_segment text := nullif(trim(coalesce(p_custom_segment, '')), '');
  v_source text := coalesce(nullif(trim(coalesce(p_source, '')), ''), 'website_form');
  v_need text := trim(coalesce(p_need, ''));
  v_headers jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  v_client_ip text;
  v_fingerprint text;
  v_attempt_count integer;
begin
  if p_slug is null or p_slug !~ '^[0-9a-f]{32}$' then
    raise exception 'Link de captação inválido ou indisponível.' using errcode = 'P0002';
  end if;

  select id into v_organization_id
  from public.organizations
  where public_lead_slug = p_slug;

  if v_organization_id is null then
    raise exception 'Link de captação inválido ou indisponível.' using errcode = 'P0002';
  end if;

  if p_consent is not true then
    raise exception 'Confirme a autorização para o uso dos dados nesta solicitação.' using errcode = '22023';
  end if;
  if char_length(v_name) not between 2 and 160 then
    raise exception 'Informe seu nome completo (2 a 160 caracteres).' using errcode = '22023';
  end if;
  if v_company_name is not null and char_length(v_company_name) > 160 then
    raise exception 'O nome da empresa deve ter até 160 caracteres.' using errcode = '22023';
  end if;
  if char_length(v_phone) > 40 then
    raise exception 'O WhatsApp deve ter até 40 caracteres.' using errcode = '22023';
  end if;
  v_phone_digits := regexp_replace(v_phone, '[^0-9]', '', 'g');
  if char_length(v_phone_digits) not between 8 and 15 then
    raise exception 'Informe um WhatsApp válido com código de área.' using errcode = '22023';
  end if;
  if v_email is not null and (
    char_length(v_email) > 254
    or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  ) then
    raise exception 'Informe um e-mail válido.' using errcode = '22023';
  end if;
  if char_length(v_city) > 100 or v_state !~ '^[A-Z]{2}$' then
    raise exception 'Informe uma cidade e uma UF válida.' using errcode = '22023';
  end if;
  if p_segment is null then
    raise exception 'Selecione um segmento.' using errcode = '22023';
  end if;
  if p_segment = 'other' and (v_custom_segment is null or char_length(v_custom_segment) not between 2 and 80) then
    raise exception 'Informe o nome do outro segmento (2 a 80 caracteres).' using errcode = '22023';
  end if;
  if p_segment <> 'other' and v_custom_segment is not null then
    raise exception 'O segmento personalizado só pode ser informado para Outro segmento.' using errcode = '22023';
  end if;
  if v_source not in ('referral', 'instagram_traffic', 'coworking_visit', 'website_form', 'partner_network') then
    raise exception 'A origem informada não é válida.' using errcode = '22023';
  end if;
  if char_length(v_need) not between 5 and 2000 then
    raise exception 'Descreva sua necessidade principal (5 a 2.000 caracteres).' using errcode = '22023';
  end if;

  v_client_ip := coalesce(
    nullif(trim(v_headers ->> 'cf-connecting-ip'), ''),
    nullif(trim(v_headers ->> 'x-real-ip'), ''),
    nullif(trim(split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1)), '')
  );
  v_fingerprint := md5(v_organization_id::text || ':' || coalesce(v_client_ip, coalesce(v_email, v_phone)));

  delete from private.public_lead_capture_rate_limits
  where organization_id = v_organization_id
    and window_started_at < now() - interval '24 hours';

  insert into private.public_lead_capture_rate_limits as rate_limit
    (organization_id, fingerprint, window_started_at, request_count)
  values (v_organization_id, v_fingerprint, now(), 1)
  on conflict (organization_id, fingerprint) do update
  set window_started_at = case
        when rate_limit.window_started_at <= now() - interval '15 minutes' then now()
        else rate_limit.window_started_at
      end,
      request_count = case
        when rate_limit.window_started_at <= now() - interval '15 minutes' then 1
        else rate_limit.request_count + 1
      end
  returning request_count into v_attempt_count;

  if v_attempt_count > 12 then
    raise exception 'Muitos envios em pouco tempo. Aguarde alguns minutos e tente novamente.' using errcode = 'P0001';
  end if;

  insert into public.leads(
    organization_id, name, company_name, phone, email, city, state, segment,
    custom_segment, source, temperature, status, notes, created_by, public_contact_consent_at
  )
  values (
    v_organization_id, v_name, v_company_name, v_phone, v_email, v_city, v_state,
    p_segment, v_custom_segment, v_source, 'warm', 'new', v_need, (select auth.uid()), now()
  );
end;
$$;

revoke all on function public.submit_public_lead(text, text, text, text, text, text, text, public.segment_type, text, text, text, boolean)
  from public, anon, authenticated;
grant execute on function public.submit_public_lead(text, text, text, text, text, text, text, public.segment_type, text, text, text, boolean)
  to anon, authenticated;

commit;

notify pgrst, 'reload schema';
