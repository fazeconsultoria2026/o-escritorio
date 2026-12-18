-- Display names for workspace members and timestamps for support/operations.
begin;

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 120),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;
revoke all on public.user_profiles from anon, authenticated;
grant select on public.user_profiles to authenticated;
grant update(display_name) on public.user_profiles to authenticated;

create policy user_profiles_read_self_or_colleague on public.user_profiles
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1
      from public.organization_memberships mine
      join public.organization_memberships colleague
        on colleague.organization_id = mine.organization_id
      where mine.user_id = (select auth.uid())
        and mine.active
        and colleague.user_id = user_profiles.user_id
        and colleague.active
    )
  );

create policy user_profiles_update_self on public.user_profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function private.sync_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(trim(split_part(coalesce(new.email, ''), '@', 1)), ''),
    'Integrante'
  );
  insert into public.user_profiles(user_id, display_name)
  values (new.id, left(v_name, 120))
  on conflict (user_id) do update
    set display_name = excluded.display_name,
        updated_at = now();
  return new;
end;
$$;
revoke all on function private.sync_user_profile() from public, anon, authenticated;

drop trigger if exists auth_user_profile_insert on auth.users;
create trigger auth_user_profile_insert
  after insert on auth.users
  for each row execute function private.sync_user_profile();

drop trigger if exists auth_user_profile_update on auth.users;
create trigger auth_user_profile_update
  after update of email, raw_user_meta_data on auth.users
  for each row execute function private.sync_user_profile();

insert into public.user_profiles(user_id, display_name)
select id,
  left(coalesce(
    nullif(trim(raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(raw_user_meta_data ->> 'name'), ''),
    nullif(trim(split_part(coalesce(email, ''), '@', 1)), ''),
    'Integrante'
  ), 120)
from auth.users
on conflict (user_id) do nothing;

create index if not exists organization_memberships_active_directory_idx
  on public.organization_memberships(organization_id, active, user_id);

commit;
