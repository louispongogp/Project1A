create or replace function public.has_workspace_role(allowed_roles public.workspace_role[])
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
        p.role = any (allowed_roles)
        or (
          p.role::text = 'Regional ICT Support'
          and exists (
            select 1
            from unnest(allowed_roles) as allowed_role(role)
            where allowed_role.role::text = 'Administrator'
          )
        )
      )
  );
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
        p.role::text in ('Administrator', 'Regional ICT Support')
        or (
          p.region = asset_region
          and (
            asset_district = any(p.districts)
            or (cardinality(p.districts) = 0 and p.district = asset_district)
          )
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
        p.role::text in ('Administrator', 'Regional ICT Support')
        or (
          p.role = 'ICT Support'
          and p.region = asset_region
          and (
            asset_district = any(p.districts)
            or (cardinality(p.districts) = 0 and p.district = asset_district)
          )
        )
      )
  );
$$;

revoke all on function public.can_access_asset_scope(text, text) from public;
revoke all on function public.can_manage_asset_scope(text, text) from public;
revoke all on function public.has_workspace_role(public.workspace_role[]) from public;
grant execute on function public.can_access_asset_scope(text, text) to authenticated;
grant execute on function public.can_manage_asset_scope(text, text) to authenticated;
grant execute on function public.has_workspace_role(public.workspace_role[]) to authenticated;
