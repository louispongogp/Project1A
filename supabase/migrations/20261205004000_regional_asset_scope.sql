alter table public.assets
  add column if not exists region text,
  add column if not exists district text;

alter table public.assets
  drop constraint if exists assets_region_allowed,
  drop constraint if exists assets_district_allowed;

alter table public.assets
  add constraint assets_region_allowed
  check (region is null or region in ('Eastern', 'Volta', 'Tema')),
  add constraint assets_district_allowed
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

create index if not exists assets_region_district_idx
  on public.assets (region, district);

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
          and p.district = asset_district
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
          and p.district = asset_district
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

drop policy if exists "Active members can read assets" on public.assets;
drop policy if exists "ICT staff can add assets" on public.assets;
drop policy if exists "ICT staff can update assets" on public.assets;

create policy "Users can read assets in assigned scope"
on public.assets for select
to authenticated
using ((select public.can_access_asset_scope(region, district)));

create policy "ICT staff can add assets within assigned scope"
on public.assets for insert
to authenticated
with check (
  (select public.can_manage_asset_scope(region, district))
  and (created_by is null or created_by = (select auth.uid()))
);

create policy "ICT staff can update assets within assigned scope"
on public.assets for update
to authenticated
using ((select public.can_manage_asset_scope(region, district)))
with check ((select public.can_manage_asset_scope(region, district)));
