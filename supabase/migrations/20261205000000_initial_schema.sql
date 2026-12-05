create extension if not exists pgcrypto;

create type public.workspace_role as enum (
  'Administrator',
  'ICT Support',
  'Viewer'
);

create type public.asset_status as enum (
  'Assigned',
  'Available',
  'Repair',
  'Retired'
);

create type public.asset_category as enum (
  'Laptop',
  'Mobile',
  'Monitor',
  'Tablet',
  'Other'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  department text not null default 'Unassigned',
  role public.workspace_role not null default 'Viewer',
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.assets (
  id text primary key,
  name text not null,
  category public.asset_category not null,
  serial_number text not null unique,
  assigned_to text not null default 'Unassigned',
  department text not null default 'ICT',
  location text not null default 'Not specified',
  status public.asset_status not null default 'Available',
  purchase_date date,
  purchase_value numeric(12, 2) not null default 0 check (purchase_value >= 0),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index assets_status_idx on public.assets (status);
create index assets_category_idx on public.assets (category);
create index assets_department_idx on public.assets (department);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger assets_set_updated_at
before update on public.assets
for each row execute function public.set_updated_at();

create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      split_part(coalesce(new.email, new.phone, 'new-user'), '@', 1)
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

create function public.is_active_workspace_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and is_active
  );
$$;

create function public.has_workspace_role(allowed_roles public.workspace_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and is_active
      and role = any (allowed_roles)
  );
$$;

revoke all on function public.is_active_workspace_member() from public;
revoke all on function public.has_workspace_role(public.workspace_role[]) from public;
grant execute on function public.is_active_workspace_member() to authenticated;
grant execute on function public.has_workspace_role(public.workspace_role[]) to authenticated;

alter table public.profiles enable row level security;
alter table public.assets enable row level security;

create policy "Active members can read their own profile"
on public.profiles for select
to authenticated
using (
  id = (select auth.uid())
  or (select public.has_workspace_role(array['Administrator']::public.workspace_role[]))
);

create policy "Administrators can update member profiles"
on public.profiles for update
to authenticated
using ((select public.has_workspace_role(array['Administrator']::public.workspace_role[])))
with check ((select public.has_workspace_role(array['Administrator']::public.workspace_role[])));

create policy "Active members can read assets"
on public.assets for select
to authenticated
using ((select public.is_active_workspace_member()));

create policy "ICT staff can add assets"
on public.assets for insert
to authenticated
with check (
  (select public.has_workspace_role(array['Administrator', 'ICT Support']::public.workspace_role[]))
  and (created_by is null or created_by = (select auth.uid()))
);

create policy "ICT staff can update assets"
on public.assets for update
to authenticated
using ((select public.has_workspace_role(array['Administrator', 'ICT Support']::public.workspace_role[])))
with check ((select public.has_workspace_role(array['Administrator', 'ICT Support']::public.workspace_role[])));

create policy "Administrators can delete assets"
on public.assets for delete
to authenticated
using ((select public.has_workspace_role(array['Administrator']::public.workspace_role[])));

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.assets to authenticated;
