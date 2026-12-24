begin;

create or replace function public.get_public_portal_lead_slug()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when count(*) = 1 then max(organization.public_lead_slug)
    else null
  end
  from public.organizations as organization
where lower(btrim(organization.display_name)) in (lower('O Escritório'), lower('FAZE Consultoria'))
$$;

revoke all on function public.get_public_portal_lead_slug() from public, anon, authenticated;
grant execute on function public.get_public_portal_lead_slug() to anon, authenticated;

commit;

notify pgrst, 'reload schema';
