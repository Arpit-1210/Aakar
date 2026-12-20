-- Row level security: the public can read the expo, only admins can change it.

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid() and role = 'owner');
$$;

alter table public.sectors            enable row level security;
alter table public.halls              enable row level security;
alter table public.exhibitors         enable row level security;
alter table public.exhibitor_sectors  enable row level security;
alter table public.stalls             enable row level security;
alter table public.pois               enable row level security;
alter table public.events             enable row level security;
alter table public.admin_users        enable row level security;

-- public read
do $$
declare t text;
begin
  foreach t in array array['sectors','halls','exhibitors','exhibitor_sectors','stalls','pois'] loop
    execute format('drop policy if exists "public read" on public.%I', t);
    execute format('create policy "public read" on public.%I for select using (true)', t);
    execute format('drop policy if exists "admin write" on public.%I', t);
    execute format('create policy "admin write" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- analytics: anyone may log an event, only admins read
drop policy if exists "log events" on public.events;
create policy "log events" on public.events for insert to anon, authenticated with check (true);
drop policy if exists "admin read events" on public.events;
create policy "admin read events" on public.events for select to authenticated using (public.is_admin());

-- admin list: admins see it, owners manage it
drop policy if exists "admins read admins" on public.admin_users;
create policy "admins read admins" on public.admin_users for select to authenticated using (public.is_admin());
drop policy if exists "owners manage admins" on public.admin_users;
create policy "owners manage admins" on public.admin_users for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- storage: public read logos, admins upload
drop policy if exists "logos public read" on storage.objects;
create policy "logos public read" on storage.objects for select using (bucket_id = 'logos');
drop policy if exists "logos admin write" on storage.objects;
create policy "logos admin write" on storage.objects for all to authenticated
  using (bucket_id = 'logos' and public.is_admin()) with check (bucket_id = 'logos' and public.is_admin());
