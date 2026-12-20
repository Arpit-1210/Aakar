-- Row level security: the public can read the expo, only admins can change it.
create or replace function public.expo_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.expo_admin_users where user_id = (select auth.uid()));
$$;
create or replace function public.expo_is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.expo_admin_users where user_id = (select auth.uid()) and role = 'owner');
$$;

alter table public.expo_sectors enable row level security;
alter table public.expo_halls enable row level security;
alter table public.expo_exhibitors enable row level security;
alter table public.expo_exhibitor_sectors enable row level security;
alter table public.expo_stalls enable row level security;
alter table public.expo_pois enable row level security;
alter table public.expo_events enable row level security;
alter table public.expo_admin_users enable row level security;

do $$
declare t text;
begin
  foreach t in array array['expo_sectors','expo_halls','expo_exhibitors','expo_exhibitor_sectors','expo_stalls','expo_pois'] loop
    execute format('drop policy if exists "expo public read" on public.%I', t);
    execute format('create policy "expo public read" on public.%I for select using (true)', t);
    execute format('drop policy if exists "expo admin insert" on public.%I', t);
    execute format('create policy "expo admin insert" on public.%I for insert to authenticated with check ((select public.expo_is_admin()))', t);
    execute format('drop policy if exists "expo admin update" on public.%I', t);
    execute format('create policy "expo admin update" on public.%I for update to authenticated using ((select public.expo_is_admin())) with check ((select public.expo_is_admin()))', t);
    execute format('drop policy if exists "expo admin delete" on public.%I', t);
    execute format('create policy "expo admin delete" on public.%I for delete to authenticated using ((select public.expo_is_admin()))', t);
  end loop;
end $$;

-- analytics: anyone may log an event, only admins read
drop policy if exists "expo log events" on public.expo_events;
create policy "expo log events" on public.expo_events for insert to anon, authenticated
  with check (type in ('search','view_stall','navigate','view_3d','scan_qr','sector') and length(coalesce(query,'')) <= 120);
drop policy if exists "expo admin read events" on public.expo_events;
create policy "expo admin read events" on public.expo_events for select to authenticated using ((select public.expo_is_admin()));

-- admin list: you can see your own row, admins see all, owners manage it
drop policy if exists "expo admins read admins" on public.expo_admin_users;
create policy "expo admins read admins" on public.expo_admin_users for select to authenticated
  using (user_id = (select auth.uid()) or (select public.expo_is_admin()));
drop policy if exists "expo owners manage admins" on public.expo_admin_users;
create policy "expo owners manage admins" on public.expo_admin_users for all to authenticated
  using ((select public.expo_is_owner())) with check ((select public.expo_is_owner()));

-- storage: public read logos, admins upload
drop policy if exists "expo logos public read" on storage.objects;
create policy "expo logos public read" on storage.objects for select using (bucket_id = 'expo-logos');
drop policy if exists "expo logos admin insert" on storage.objects;
create policy "expo logos admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'expo-logos' and (select public.expo_is_admin()));
drop policy if exists "expo logos admin update" on storage.objects;
create policy "expo logos admin update" on storage.objects for update to authenticated
  using (bucket_id = 'expo-logos' and (select public.expo_is_admin()));
