-- ============================================================
--  US PACK SERVICE - APPAREL - DATABASE SETUP
--  Run this ONCE in the SAME project as the menu site:
--  SQL Editor -> New query -> paste this whole file -> Run.
--
--  IMPORTANT: this uses public.is_admin(), which was created
--  by the menu site's add-accounts.sql. That paste must have
--  been run first (it has - the menu site admin uses it).
--
--  This file only creates NEW apparel_* tables and a new
--  storage bucket. It does not touch any existing table.
--  All text below is plain ASCII on purpose (phone paste safe).
-- ============================================================

create table if not exists public.apparel_categories (
  name text primary key,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.apparel_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price text default '',
  category text default '',
  sizes text default '',
  details text default '',
  media jsonb not null default '[]'::jsonb,
  is_new boolean not null default false,
  sold_out boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.apparel_settings (
  id int primary key check (id = 1),
  announcement text not null default 'LIMITED RELEASES - NO RESTOCKS',
  about_text text not null default '',
  instagram text not null default 'uspackservicela'
);

-- The 5 starting categories
insert into public.apparel_categories (name, sort) values
  ('Fleece', 1),
  ('Tees', 2),
  ('Shorts', 3),
  ('Women''s', 4),
  ('Slides', 5)
on conflict (name) do nothing;

-- The one settings row
insert into public.apparel_settings (id) values (1)
on conflict (id) do nothing;

-- Photo/video storage bucket (public so product photos show)
insert into storage.buckets (id, name, public)
values ('apparel-photos', 'apparel-photos', true)
on conflict (id) do nothing;

-- Access rules: anyone can READ. Only your admin account can WRITE.
alter table public.apparel_categories enable row level security;
alter table public.apparel_items enable row level security;
alter table public.apparel_settings enable row level security;

drop policy if exists "public read apparel categories" on public.apparel_categories;
create policy "public read apparel categories" on public.apparel_categories
  for select using (true);
drop policy if exists "admin write apparel categories" on public.apparel_categories;
create policy "admin write apparel categories" on public.apparel_categories
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read apparel items" on public.apparel_items;
create policy "public read apparel items" on public.apparel_items
  for select using (true);
drop policy if exists "admin write apparel items" on public.apparel_items;
create policy "admin write apparel items" on public.apparel_items
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read apparel settings" on public.apparel_settings;
create policy "public read apparel settings" on public.apparel_settings
  for select using (true);
drop policy if exists "admin write apparel settings" on public.apparel_settings;
create policy "admin write apparel settings" on public.apparel_settings
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read apparel photos" on storage.objects;
create policy "public read apparel photos" on storage.objects
  for select using (bucket_id = 'apparel-photos');
drop policy if exists "admin write apparel photos" on storage.objects;
create policy "admin write apparel photos" on storage.objects
  for all to authenticated
  using (bucket_id = 'apparel-photos' and public.is_admin())
  with check (bucket_id = 'apparel-photos' and public.is_admin());
