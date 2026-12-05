alter type public.asset_category
  add value if not exists 'Network infrastructure';

alter table public.assets
  add column if not exists device_type text,
  add column if not exists manufacturer text,
  add column if not exists picture_url text,
  add column if not exists number_of_ports integer check (number_of_ports between 0 and 999);
