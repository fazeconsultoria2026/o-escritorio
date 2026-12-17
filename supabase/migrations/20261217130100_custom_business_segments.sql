begin;

alter table public.organizations
  add column if not exists custom_segment text;

alter table public.organizations
  add constraint organizations_custom_segment_check
  check (
    (segment = 'other' and custom_segment is not null and char_length(trim(custom_segment)) between 2 and 80)
    or (segment <> 'other' and custom_segment is null)
  );

create or replace function public.create_organization_with_segment_label(
  p_name text,
  p_segment public.segment_type,
  p_custom_segment text
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
  v_custom_segment text := nullif(trim(coalesce(p_custom_segment, '')), '');
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_name is null or char_length(trim(p_name)) not between 2 and 120 then
    raise exception 'Organization name must contain 2 to 120 characters' using errcode = '22023';
  end if;
  if p_segment is null then
    raise exception 'A business segment is required' using errcode = '22023';
  end if;
  if p_segment = 'other' and (v_custom_segment is null or char_length(v_custom_segment) not between 2 and 80) then
    raise exception 'Provide a custom segment name from 2 to 80 characters' using errcode = '22023';
  end if;
  if p_segment <> 'other' and v_custom_segment is not null then
    raise exception 'A custom segment name is only allowed for the other segment' using errcode = '22023';
  end if;

  insert into public.organizations(display_name, segment, custom_segment, owner_id)
    values(trim(p_name), p_segment, v_custom_segment, v_uid)
    returning id into v_id;
  insert into public.organization_memberships(organization_id, user_id, role)
    values(v_id, v_uid, 'owner');
  return v_id;
end;
$$;

revoke all on function public.create_organization_with_segment_label(text, public.segment_type, text) from public, anon;
grant execute on function public.create_organization_with_segment_label(text, public.segment_type, text) to authenticated;

commit;

