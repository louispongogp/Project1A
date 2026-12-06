alter type public.asset_category
  add value if not exists 'Printer';

alter table public.assets
  add column if not exists assignee_staff_id text;
