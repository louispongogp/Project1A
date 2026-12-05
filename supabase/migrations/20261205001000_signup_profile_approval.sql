alter table public.profiles
  add column username text,
  add column region text,
  add column district text,
  add column staff_id text;

alter table public.profiles
  add constraint profiles_region_allowed
  check (region is null or region in ('Eastern', 'Volta', 'Tema'));

alter table public.profiles
  add constraint profiles_district_allowed
  check (
    district is null
    or region is null
    or (
      region = 'Eastern'
      and district in (
        'Koforidua', 'Regional Office', 'Asesewa', 'Tafo', 'Begoro', 'Nkawkwa',
        'Mpraeso', 'Donkokrom', 'New Abirem', 'Kade', 'Akwatia', 'Asamankese',
        'Suhum', 'Oda', 'regional Warehouse'
      )
    )
    or (region = 'Volta' and district = 'Volta')
    or (region = 'Tema' and district = 'Tema')
  );

alter table public.profiles
  alter column is_active set default false;

update public.profiles
set is_active = false
where is_active;

create unique index profiles_username_lower_idx
  on public.profiles (lower(username))
  where username is not null;

create unique index profiles_staff_id_lower_idx
  on public.profiles (lower(staff_id))
  where staff_id is not null;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  signup_username text;
begin
  signup_username := nullif(trim(new.raw_user_meta_data ->> 'username'), '');

  insert into public.profiles (
    id,
    username,
    display_name,
    region,
    district,
    staff_id,
    is_active
  )
  values (
    new.id,
    signup_username,
    coalesce(
      signup_username,
      split_part(coalesce(new.email, new.phone, 'new-user'), '@', 1)
    ),
    nullif(trim(new.raw_user_meta_data ->> 'region'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'district'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'staff_id'), ''),
    false
  );
  return new;
end;
$$;
