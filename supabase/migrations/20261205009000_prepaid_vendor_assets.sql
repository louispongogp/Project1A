alter type public.asset_category
  add value if not exists 'Prepaid-Vendors';

alter table public.assets
  alter column serial_number drop not null,
  add column if not exists metering_systems text[] not null default '{}',
  add column if not exists gps text,
  add column if not exists owner_name text,
  add column if not exists telephone_number text,
  add column if not exists vpn_name text;
