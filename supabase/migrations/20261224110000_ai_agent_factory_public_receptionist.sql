begin;

create table if not exists public.ai_agents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 100),
  role_type text not null check (role_type in ('receptionist', 'commercial', 'post_sale', 'custom')),
  segment text not null default 'services',
  tone text not null default 'acolhedor e profissional' check (char_length(trim(tone)) between 2 and 120),
  knowledge_base text not null default '' check (char_length(knowledge_base) <= 4000),
  is_public_default boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not is_public_default or active)
);

create index if not exists ai_agents_organization_idx
  on public.ai_agents (organization_id, active, created_at);
create unique index if not exists ai_agents_one_native_role_per_org
  on public.ai_agents (organization_id, role_type)
  where role_type <> 'custom';
create unique index if not exists ai_agents_one_public_default_per_org
  on public.ai_agents (organization_id)
  where is_public_default;

alter table public.ai_agents enable row level security;
revoke all on public.ai_agents from anon, authenticated;
grant select, insert, update, delete on public.ai_agents to authenticated;

drop policy if exists ai_agents_read on public.ai_agents;
create policy ai_agents_read on public.ai_agents for select to authenticated
  using ((select private.is_org_member(organization_id)));

drop policy if exists ai_agents_insert on public.ai_agents;
create policy ai_agents_insert on public.ai_agents for insert to authenticated
  with check ((select private.has_org_role(organization_id, array['owner','admin']::public.organization_role[])));

drop policy if exists ai_agents_update on public.ai_agents;
create policy ai_agents_update on public.ai_agents for update to authenticated
  using ((select private.has_org_role(organization_id, array['owner','admin']::public.organization_role[])))
  with check ((select private.has_org_role(organization_id, array['owner','admin']::public.organization_role[])));

drop policy if exists ai_agents_delete on public.ai_agents;
create policy ai_agents_delete on public.ai_agents for delete to authenticated
  using ((select private.has_org_role(organization_id, array['owner','admin']::public.organization_role[])));

create or replace function private.sync_ai_agent_segment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select case
    when organization.segment = 'other' then coalesce(nullif(trim(organization.custom_segment), ''), 'Outro segmento')
    else organization.segment::text
  end
  into new.segment
  from public.organizations as organization
  where organization.id = new.organization_id;

  if new.segment is null then
    raise exception 'Organização do agente não encontrada.' using errcode = '23503';
  end if;
  return new;
end;
$$;

drop trigger if exists ai_agents_sync_segment on public.ai_agents;
create trigger ai_agents_sync_segment
  before insert or update of organization_id, segment on public.ai_agents
  for each row execute function private.sync_ai_agent_segment();

create or replace function private.sync_ai_agents_for_organization_segment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.segment is distinct from old.segment
    or new.custom_segment is distinct from old.custom_segment then
    update public.ai_agents as agent
    set segment = case
      when new.segment = 'other' then coalesce(nullif(trim(new.custom_segment), ''), 'Outro segmento')
      else new.segment::text
    end,
    updated_at = now()
    where agent.organization_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists organizations_sync_ai_agents_segment on public.organizations;
create trigger organizations_sync_ai_agents_segment
  after update of segment, custom_segment on public.organizations
  for each row execute function private.sync_ai_agents_for_organization_segment();

drop trigger if exists ai_agents_touch on public.ai_agents;
create trigger ai_agents_touch before update on public.ai_agents
  for each row execute function private.touch_updated_at();

create or replace function private.seed_ai_agents_for_organization(p_org_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.ai_agents (
    organization_id, name, role_type, segment, tone, knowledge_base, is_public_default, active
  )
  select
    organization.id,
    defaults.name,
    defaults.role_type,
    organization.segment::text,
    defaults.tone,
    defaults.knowledge_base,
    defaults.is_public_default,
    true
  from public.organizations as organization
  cross join (values
    ('receptionist', 'Clara · Recepção', 'acolhedor, cordial e objetivo',
      'Acolha quem entrar em contato, identifique a necessidade com uma pergunta por vez e indique o próximo passo. Não solicite documentos nem dados pessoais sensíveis. Confirme com a equipe qualquer informação que não esteja no caderno da empresa.', true),
    ('commercial', 'Consultor Comercial', 'consultivo e profissional',
      'Entenda o objetivo, a urgência e os critérios de escolha. Apresente próximos passos claros. Não prometa preços, prazos, disponibilidade ou resultados sem confirmação no caderno da empresa.', false),
    ('post_sale', 'Pós-Venda · Retorno', 'atencioso e respeitoso',
      'Verifique se a necessidade foi resolvida, ofereça um próximo passo adequado e respeite a preferência da pessoa sobre novos contatos. Não invente informações sobre pedidos ou serviços.', false)
  ) as defaults(role_type, name, tone, knowledge_base, is_public_default)
  where organization.id = p_org_id
  on conflict (organization_id, role_type) where role_type <> 'custom' do nothing;
$$;

revoke all on function private.seed_ai_agents_for_organization(uuid) from public, anon, authenticated;

create or replace function private.seed_ai_agents_after_organization_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.seed_ai_agents_for_organization(new.id);
  return new;
end;
$$;

drop trigger if exists organizations_seed_ai_agents on public.organizations;
create trigger organizations_seed_ai_agents
  after insert on public.organizations
  for each row execute function private.seed_ai_agents_after_organization_insert();

select private.seed_ai_agents_for_organization(organization.id)
from public.organizations as organization;

create or replace function public.set_public_ai_agent(p_agent_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org_id uuid;
begin
  select agent.organization_id
    into v_org_id
  from public.ai_agents as agent
  where agent.id = p_agent_id
    and agent.active;

  if v_org_id is null then
    raise exception 'Selecione um agente ativo desta organização.' using errcode = '22023';
  end if;
  if not private.has_org_role(v_org_id, array['owner','admin']::public.organization_role[]) then
    raise exception 'Somente proprietários e administradores podem definir o atendente público.' using errcode = '42501';
  end if;

  update public.ai_agents
  set is_public_default = false
  where organization_id = v_org_id
    and is_public_default;

  update public.ai_agents
  set is_public_default = true
  where id = p_agent_id
    and organization_id = v_org_id;
end;
$$;

revoke all on function public.set_public_ai_agent(uuid) from public, anon;
grant execute on function public.set_public_ai_agent(uuid) to authenticated;

create or replace function private.redact_public_agent_text(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(trim(regexp_replace(
    regexp_replace(coalesce(p_text, ''), '[[:alnum:]._%+-]+@[[:alnum:].-]+[.][[:alpha:]]{2,}', '[dado omitido]', 'gi'),
    '[+]?[0-9][0-9() ./-]{7,}[0-9]', '[dado omitido]', 'g')), '');
$$;

create or replace function public.get_public_receptionist_context(p_org_slug_or_id text)
returns table (
  company_name text,
  segment text,
  agent_name text,
  agent_tone text,
  agent_knowledge_base text,
  company_notebook jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(
      private.redact_public_agent_text(profile.public_name),
      private.redact_public_agent_text(organization.display_name)
    ),
    case
      when organization.segment = 'other' then coalesce(nullif(trim(organization.custom_segment), ''), 'Outro segmento')
      else organization.segment::text
    end,
    private.redact_public_agent_text(agent.name),
    private.redact_public_agent_text(agent.tone),
    private.redact_public_agent_text(agent.knowledge_base),
    jsonb_strip_nulls(jsonb_build_object(
      'services_pricing', private.redact_public_agent_text(organization.ai_company_notebook ->> 'services_pricing'),
      'hours_address', private.redact_public_agent_text(organization.ai_company_notebook ->> 'hours_address'),
      'payment_methods', private.redact_public_agent_text(organization.ai_company_notebook ->> 'payment_methods'),
      'rules_limits', private.redact_public_agent_text(organization.ai_company_notebook ->> 'rules_limits')
    ))
  from public.organizations as organization
  join public.ai_agents as agent
    on agent.organization_id = organization.id
   and agent.active
   and agent.is_public_default
  left join public.partner_profiles as profile
    on profile.organization_id = organization.id
   and profile.status = 'published'
  where p_org_slug_or_id is not null
    and (
      organization.public_lead_slug = trim(p_org_slug_or_id)
      or organization.id::text = trim(p_org_slug_or_id)
    )
  limit 1;
$$;

revoke all on function public.get_public_receptionist_context(text) from public, anon, authenticated;
grant execute on function public.get_public_receptionist_context(text) to anon, authenticated;

commit;

notify pgrst, 'reload schema';
