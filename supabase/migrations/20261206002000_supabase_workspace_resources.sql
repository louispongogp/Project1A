alter table public.profiles
  add column if not exists email text,
  add column if not exists approval_status text not null default 'pending';

update public.profiles
set approval_status = case when is_active then 'active' else 'pending' end;

alter table public.profiles
  add constraint profiles_approval_status_allowed
  check (approval_status in ('pending', 'active', 'inactive', 'declined')),
  add constraint profiles_approval_status_matches_active
  check ((approval_status = 'active') = is_active);

create unique index if not exists profiles_email_lower_idx
  on public.profiles (lower(email))
  where email is not null;

create or replace function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = new.email
  where id = new.id;
  return new;
end;
$$;

create trigger sync_profile_email_after_auth_change
after insert or update of email on auth.users
for each row execute function public.sync_profile_email();

update public.profiles p
set email = u.email
from auth.users u
where p.id = u.id
  and p.email is distinct from u.email;

alter table public.assets
  alter column category type text using category::text,
  add column if not exists additional_data jsonb not null default '{}'::jsonb;

create table public.asset_transactions (
  id uuid primary key default gen_random_uuid(),
  asset_id text not null,
  asset_name text not null,
  action text not null,
  status public.asset_status not null,
  region text not null,
  district text not null,
  recorded_by uuid references auth.users (id) on delete set null,
  data jsonb not null default '{}'::jsonb,
  timestamp timestamptz not null default now()
);

alter table public.asset_transactions enable row level security;

create policy "Active members can read transactions in scope"
on public.asset_transactions for select
to authenticated
using ((select public.can_access_asset_scope(region, district)));

create policy "ICT staff can create transactions in scope"
on public.asset_transactions for insert
to authenticated
with check ((select public.can_manage_asset_scope(region, district)));

create policy "ICT staff can update transactions in scope"
on public.asset_transactions for update
to authenticated
using ((select public.can_manage_asset_scope(region, district)))
with check ((select public.can_manage_asset_scope(region, district)));

create policy "Administrators can delete transactions"
on public.asset_transactions for delete
to authenticated
using ((select public.has_workspace_role(array['Administrator']::public.workspace_role[])));

create table public.workspace_settings (
  id text primary key default 'default' check (id = 'default'),
  data jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create trigger workspace_settings_set_updated_at
before update on public.workspace_settings
for each row execute function public.set_updated_at();

alter table public.workspace_settings enable row level security;

create policy "Active members can read workspace settings"
on public.workspace_settings for select
to authenticated
using ((select public.is_active_workspace_member()));

create policy "Administrators can create workspace settings"
on public.workspace_settings for insert
to authenticated
with check ((select public.has_workspace_role(array['Administrator']::public.workspace_role[])));

create policy "Administrators can update workspace settings"
on public.workspace_settings for update
to authenticated
using ((select public.has_workspace_role(array['Administrator']::public.workspace_role[])))
with check ((select public.has_workspace_role(array['Administrator']::public.workspace_role[])));

create table public.category_audit_log (
  id text primary key,
  entity_type text not null,
  action text not null,
  category text not null,
  actor_id uuid references auth.users (id) on delete set null,
  previous_value text not null default '',
  new_value text not null default '',
  actor text not null,
  role text not null,
  timestamp timestamptz not null default now()
);

alter table public.category_audit_log enable row level security;

create policy "Administrators can read category audit history"
on public.category_audit_log for select
to authenticated
using ((select public.has_workspace_role(array['Administrator']::public.workspace_role[])));

create policy "Administrators can add category audit entries"
on public.category_audit_log for insert
to authenticated
with check ((select public.has_workspace_role(array['Administrator']::public.workspace_role[])));

grant select, insert, update, delete on public.asset_transactions to authenticated;
grant select, insert, update on public.workspace_settings to authenticated;
grant select, insert on public.category_audit_log to authenticated;
