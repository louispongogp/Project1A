alter table public.assets
  add column if not exists domain_name text;
