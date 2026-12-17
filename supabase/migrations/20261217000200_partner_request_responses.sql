-- Respostas a solicitações da rede, validadas pelo lado que recebeu o pedido.
begin;

create or replace function public.respond_partner_request(p_request_id uuid,p_response text)
returns void
language plpgsql
security definer
set search_path=''
as $$
declare
  v_partner_org uuid;
  v_status text;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;
  if p_response not in ('accepted','declined') then
    raise exception 'Response must be accepted or declined' using errcode='22023';
  end if;
  select partner_organization_id,status into v_partner_org,v_status
    from public.partner_requests where id=p_request_id for update;
  if v_partner_org is null then
    raise exception 'Request not found' using errcode='P0002';
  end if;
  if not (select private.has_org_role(v_partner_org,array['owner','admin','member']::public.organization_role[])) then
    raise exception 'Only the receiving organization can respond' using errcode='42501';
  end if;
  if v_status <> 'submitted' then
    raise exception 'This request has already been answered' using errcode='22023';
  end if;
  update public.partner_requests set status=p_response,updated_at=now() where id=p_request_id;
end;
$$;

revoke all on function public.respond_partner_request(uuid,text) from public,anon;
grant execute on function public.respond_partner_request(uuid,text) to authenticated;
commit;

