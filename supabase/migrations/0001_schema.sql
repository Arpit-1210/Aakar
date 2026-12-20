-- AAKAR Expo Navigator: core schema
create extension if not exists pgcrypto;

create table if not exists public.sectors (
  slug        text primary key,
  name        text not null,
  color       text not null default '#94a3b8',
  sort        int  not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.halls (
  id    int primary key,
  name  text not null
);

create table if not exists public.exhibitors (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique,
  name         text not null,
  description  text,
  products     text[] not null default '{}',
  phone        text,
  whatsapp     text,
  email        text,
  website      text,
  logo_url     text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists exhibitors_name_idx on public.exhibitors (lower(name));

create table if not exists public.exhibitor_sectors (
  exhibitor_id  uuid not null references public.exhibitors(id) on delete cascade,
  sector_slug   text not null references public.sectors(slug) on update cascade on delete cascade,
  primary key (exhibitor_id, sector_slug)
);

create table if not exists public.stalls (
  id            text primary key,              -- stall number as printed, e.g. '1402B', 'A1'
  numbers       text[] not null,               -- merged stalls carry several numbers
  hall          int not null references public.halls(id),
  x             numeric(7,2) not null,         -- metres from the plan origin (top-left)
  y             numeric(7,2) not null,
  w             numeric(6,2) not null,
  h             numeric(6,2) not null,
  size          text not null,                 -- '12x4'
  area          numeric(7,1) not null,
  status        text not null default 'available' check (status in ('available','booked','blocked')),
  premium       boolean not null default false, -- red star on the plan (5% premium)
  highlight     boolean not null default false, -- yellow on the organiser's plan
  exhibitor_id  uuid references public.exhibitors(id) on delete set null,
  updated_at    timestamptz not null default now()
);
create index if not exists stalls_exhibitor_idx on public.stalls (exhibitor_id);
create index if not exists stalls_hall_idx on public.stalls (hall);

create table if not exists public.pois (
  id    text primary key,
  kind  text not null,          -- washroom, food, registration, zone, storage, office, entry, exit
  name  text not null,
  x     numeric(7,2) not null,
  y     numeric(7,2) not null,
  w     numeric(6,2) not null default 0,
  h     numeric(6,2) not null default 0
);

create table if not exists public.events (
  id          bigserial primary key,
  type        text not null check (type in ('search','view_stall','navigate','view_3d','scan_qr','sector')),
  stall_id    text,
  sector      text,
  query       text,
  meta        jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index if not exists events_type_time_idx on public.events (type, created_at desc);

create table if not exists public.admin_users (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  role        text not null default 'staff' check (role in ('owner','staff')),
  created_at  timestamptz not null default now()
);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists exhibitors_touch on public.exhibitors;
create trigger exhibitors_touch before update on public.exhibitors for each row execute function public.touch_updated_at();
drop trigger if exists stalls_touch on public.stalls;
create trigger stalls_touch before update on public.stalls for each row execute function public.touch_updated_at();

-- logo storage bucket (public read)
insert into storage.buckets (id, name, public) values ('logos', 'logos', true) on conflict (id) do nothing;
