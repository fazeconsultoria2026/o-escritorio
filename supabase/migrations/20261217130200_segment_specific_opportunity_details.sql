begin;

alter table public.opportunities
  add column if not exists details jsonb not null default '{}'::jsonb;

alter table public.opportunities
  add constraint opportunities_details_object_check
  check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 16384);

grant update(details) on public.opportunities to authenticated;

create or replace function public.create_opportunity_with_details(
  p_organization_id uuid,
  p_contact_name text,
  p_title text,
  p_company_name text default null,
  p_stage text default 'lead_received',
  p_expected_value numeric default 0,
  p_source text default null,
  p_next_action_at timestamptz default null,
  p_details jsonb default '{}'::jsonb
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_contact_id uuid;
  v_opportunity_id uuid;
  v_details jsonb := coalesce(p_details, '{}'::jsonb);
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if not private.has_org_role(p_organization_id, array['owner','admin','member']::public.organization_role[]) then
    raise exception 'You cannot create records in this organization' using errcode = '42501';
  end if;
  if p_contact_name is null or char_length(trim(p_contact_name)) not between 1 and 160 then
    raise exception 'Contact name must contain 1 to 160 characters' using errcode = '22023';
  end if;
  if p_title is null or char_length(trim(p_title)) not between 1 and 180 then
    raise exception 'Opportunity title must contain 1 to 180 characters' using errcode = '22023';
  end if;
  if p_expected_value is null or p_expected_value < 0 then
    raise exception 'Expected value must be zero or greater' using errcode = '22023';
  end if;
  if jsonb_typeof(v_details) <> 'object' or pg_column_size(v_details) > 16384 then
    raise exception 'Opportunity details must be a small JSON object' using errcode = '22023';
  end if;

  insert into public.contacts(organization_id, display_name, company_name, contact_kind, source, created_by)
    values(p_organization_id, trim(p_contact_name), nullif(trim(coalesce(p_company_name, '')), ''),
      case when nullif(trim(coalesce(p_company_name, '')), '') is null then 'person' else 'company' end,
      p_source, v_uid)
    returning id into v_contact_id;

  insert into public.opportunities(organization_id, contact_id, title, stage, expected_value, source, next_action_at, details, created_by)
    values(p_organization_id, v_contact_id, trim(p_title), coalesce(nullif(trim(p_stage), ''), 'lead_received'),
      p_expected_value, p_source, p_next_action_at, v_details, v_uid)
    returning id into v_opportunity_id;

  return v_opportunity_id;
end;
$$;

revoke all on function public.create_opportunity_with_details(uuid, text, text, text, text, numeric, text, timestamptz, jsonb) from public, anon;
grant execute on function public.create_opportunity_with_details(uuid, text, text, text, text, numeric, text, timestamptz, jsonb) to authenticated;

commit;

