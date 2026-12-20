-- AAKAR Expo Navigator: core schema. Every object is prefixed expo_ so it can live in a shared project.
create table if not exists public.expo_sectors (
  slug text primary key, name text not null, color text not null default '#94a3b8', sort int not null default 0, created_at timestamptz not null default now()
);
create table if not exists public.expo_halls (id int primary key, name text not null);
create table if not exists public.expo_exhibitors (
  id uuid primary key default gen_random_uuid(), slug text not null unique, name text not null, description text,
  products text[] not null default '{}', phone text, whatsapp text, email text, website text, logo_url text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists expo_exhibitors_name_idx on public.expo_exhibitors (lower(name));
create table if not exists public.expo_exhibitor_sectors (
  exhibitor_id uuid not null references public.expo_exhibitors(id) on delete cascade,
  sector_slug text not null references public.expo_sectors(slug) on update cascade on delete cascade,
  primary key (exhibitor_id, sector_slug)
);
create index if not exists expo_exhibitor_sectors_sector_idx on public.expo_exhibitor_sectors (sector_slug);
create table if not exists public.expo_stalls (
  id text primary key,                 -- stall number as printed, e.g. '1402B', 'A1'
  numbers text[] not null,             -- merged stalls carry several numbers
  hall int not null references public.expo_halls(id),
  x numeric(7,2) not null, y numeric(7,2) not null, w numeric(6,2) not null, h numeric(6,2) not null,  -- metres
  size text not null, area numeric(7,1) not null,
  status text not null default 'available' check (status in ('available','booked','blocked')),
  premium boolean not null default false,    -- red star on the plan
  highlight boolean not null default false,  -- yellow on the plan
  exhibitor_id uuid references public.expo_exhibitors(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists expo_stalls_exhibitor_idx on public.expo_stalls (exhibitor_id);
create index if not exists expo_stalls_hall_idx on public.expo_stalls (hall);
create table if not exists public.expo_pois (
  id text primary key, kind text not null, name text not null,
  x numeric(7,2) not null, y numeric(7,2) not null, w numeric(6,2) not null default 0, h numeric(6,2) not null default 0
);
create table if not exists public.expo_events (
  id bigserial primary key,
  type text not null check (type in ('search','view_stall','navigate','view_3d','scan_qr','sector')),
  stall_id text, sector text, query text, meta jsonb not null default '{}', created_at timestamptz not null default now()
);
create index if not exists expo_events_type_time_idx on public.expo_events (type, created_at desc);
create table if not exists public.expo_admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'staff' check (role in ('owner','staff')),
  created_at timestamptz not null default now()
);
create or replace function public.expo_touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists expo_exhibitors_touch on public.expo_exhibitors;
create trigger expo_exhibitors_touch before update on public.expo_exhibitors for each row execute function public.expo_touch_updated_at();
drop trigger if exists expo_stalls_touch on public.expo_stalls;
create trigger expo_stalls_touch before update on public.expo_stalls for each row execute function public.expo_touch_updated_at();
insert into storage.buckets (id, name, public) values ('expo-logos', 'expo-logos', true) on conflict (id) do nothing;
