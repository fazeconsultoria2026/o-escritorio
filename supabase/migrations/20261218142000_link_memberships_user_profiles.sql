begin;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.organization_memberships'::regclass
      and conname = 'organization_memberships_user_profiles_fkey'
  ) then
    alter table public.organization_memberships
      add constraint organization_memberships_user_profiles_fkey
      foreign key (user_id)
      references public.user_profiles(user_id)
      on delete cascade;
  end if;
end;
$$;

notify pgrst, 'reload schema';

commit;
