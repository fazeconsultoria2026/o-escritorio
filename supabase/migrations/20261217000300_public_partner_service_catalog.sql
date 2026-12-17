-- Active services are visible only when their organization publishes a partner profile.
begin;
create policy service_catalog_public_read on public.service_catalog for select to authenticated
  using (active and exists (
    select 1 from public.partner_profiles p
    where p.organization_id=service_catalog.organization_id and p.status='published'
  ));
commit;

