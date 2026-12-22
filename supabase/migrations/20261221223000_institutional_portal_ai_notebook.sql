begin;

alter table public.organizations
  add column if not exists ai_company_notebook jsonb not null default '{}'::jsonb;

alter table public.organizations
  drop constraint if exists organizations_ai_company_notebook_shape_check;
alter table public.organizations
  add constraint organizations_ai_company_notebook_shape_check
  check (
    jsonb_typeof(ai_company_notebook) = 'object'
    and (
      not (ai_company_notebook ? 'services_pricing')
      or (jsonb_typeof(ai_company_notebook -> 'services_pricing') = 'string'
        and char_length(ai_company_notebook ->> 'services_pricing') <= 500)
    )
    and (
      not (ai_company_notebook ? 'hours_address')
      or (jsonb_typeof(ai_company_notebook -> 'hours_address') = 'string'
        and char_length(ai_company_notebook ->> 'hours_address') <= 500)
    )
    and (
      not (ai_company_notebook ? 'payment_methods')
      or (jsonb_typeof(ai_company_notebook -> 'payment_methods') = 'string'
        and char_length(ai_company_notebook ->> 'payment_methods') <= 500)
    )
    and (
      not (ai_company_notebook ? 'rules_limits')
      or (jsonb_typeof(ai_company_notebook -> 'rules_limits') = 'string'
        and char_length(ai_company_notebook ->> 'rules_limits') <= 500)
    )
  );

grant update (ai_company_notebook) on public.organizations to authenticated;

create or replace function public.get_public_portal_partners()
returns table (
  organization_id uuid,
  public_name text,
  summary text,
  categories text[],
  service_regions text[],
  public_contact text,
  city text,
  state char(2),
  segment public.segment_type,
  custom_segment text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    profile.organization_id,
    profile.public_name,
    profile.summary,
    profile.categories,
    profile.service_regions,
    profile.public_contact,
    profile.city,
    profile.state,
    organization.segment,
    organization.custom_segment
  from public.partner_profiles as profile
  join public.organizations as organization
    on organization.id = profile.organization_id
  where profile.status = 'published'
  order by profile.public_name
  limit 24;
$$;

revoke all on function public.get_public_portal_partners() from public, anon, authenticated;
grant execute on function public.get_public_portal_partners() to anon, authenticated;

commit;

notify pgrst, 'reload schema';
