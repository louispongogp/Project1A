alter table public.profiles
  drop constraint if exists profiles_district_allowed;

alter table public.profiles
  add constraint profiles_district_allowed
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
