alter table public.profiles
  add column districts text[] not null default array[]::text[];

update public.profiles
set districts = array[district]
where district is not null
  and region is not null
  and cardinality(districts) = 0;

alter table public.profiles
  add constraint profiles_districts_max_two
  check (cardinality(districts) <= 2),
  add constraint profiles_districts_allowed
  check (
    cardinality(districts) = 0
    or (
      region = 'Eastern'
      and districts <@ array[
        'Koforidua', 'Regional Office', 'Asesewa', 'Tafo', 'Begoro', 'Nkawkwa',
        'Mpraeso', 'Donkokrom', 'New Abirem', 'Kade', 'Akwatia', 'Asamankese',
        'Suhum', 'Oda', 'regional Warehouse'
      ]::text[]
    )
    or (region = 'Volta' and districts <@ array['Volta']::text[])
    or (region = 'Tema' and districts <@ array['Tema']::text[])
  );

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  signup_first_name text;
  signup_last_name text;
  signup_display_name text;
  signup_districts text[];
begin
  signup_first_name := nullif(trim(new.raw_user_meta_data ->> 'first_name'), '');
  signup_last_name := nullif(trim(new.raw_user_meta_data ->> 'last_name'), '');
  signup_display_name := nullif(trim(concat_ws(' ', signup_first_name, signup_last_name)), '');

  if jsonb_typeof(new.raw_user_meta_data -> 'districts') = 'array' then
    select coalesce(
      array_agg(nullif(trim(selected.value), '') order by selected.ordinality)
        filter (where nullif(trim(selected.value), '') is not null),
      array[]::text[]
    )
    into signup_districts
    from jsonb_array_elements_text(new.raw_user_meta_data -> 'districts')
      with ordinality as selected(value, ordinality);
  else
    signup_districts := array[]::text[];
  end if;

  if cardinality(signup_districts) = 0 then
    signup_districts := array_remove(
      array[nullif(trim(new.raw_user_meta_data ->> 'district'), '')],
      null
    );
  end if;

  insert into public.profiles (
    id,
    username,
    display_name,
    first_name,
    last_name,
    phone_number,
    region,
    district,
    districts,
    staff_id,
    is_active
  )
  values (
    new.id,
    null,
    coalesce(
      signup_display_name,
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(coalesce(new.email, new.phone, 'new-user'), '@', 1)
    ),
    signup_first_name,
    signup_last_name,
    nullif(trim(new.raw_user_meta_data ->> 'phone_number'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'region'), ''),
    signup_districts[1],
    signup_districts,
    nullif(trim(new.raw_user_meta_data ->> 'staff_id'), ''),
    false
  );
  return new;
end;
$$;

create or replace function public.can_access_asset_scope(asset_region text, asset_district text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active
      and (
        p.role = 'Administrator'
        or p.role = 'Viewer'
        or (
          p.role = 'ICT Support'
          and p.region = asset_region
          and (
            asset_district = any(p.districts)
            or (cardinality(p.districts) = 0 and p.district = asset_district)
          )
        )
        or (
          p.role::text = 'Regional ICT Support'
          and p.region = asset_region
        )
      )
  );
$$;

create or replace function public.can_manage_asset_scope(asset_region text, asset_district text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active
      and (
        p.role = 'Administrator'
        or (
          p.role = 'ICT Support'
          and p.region = asset_region
          and (
            asset_district = any(p.districts)
            or (cardinality(p.districts) = 0 and p.district = asset_district)
          )
        )
        or (
          p.role::text = 'Regional ICT Support'
          and p.region = asset_region
        )
      )
  );
$$;

revoke all on function public.can_access_asset_scope(text, text) from public;
revoke all on function public.can_manage_asset_scope(text, text) from public;
grant execute on function public.can_access_asset_scope(text, text) to authenticated;
grant execute on function public.can_manage_asset_scope(text, text) to authenticated;
