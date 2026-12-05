alter table public.profiles
  add column first_name text,
  add column last_name text,
  add column phone_number text;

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
begin
  signup_first_name := nullif(trim(new.raw_user_meta_data ->> 'first_name'), '');
  signup_last_name := nullif(trim(new.raw_user_meta_data ->> 'last_name'), '');
  signup_display_name := nullif(trim(concat_ws(' ', signup_first_name, signup_last_name)), '');

  insert into public.profiles (
    id,
    username,
    display_name,
    first_name,
    last_name,
    phone_number,
    region,
    district,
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
    nullif(trim(new.raw_user_meta_data ->> 'district'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'staff_id'), ''),
    false
  );
  return new;
end;
$$;
