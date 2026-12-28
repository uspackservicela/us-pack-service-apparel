-- ============================================================
--  US PACK SERVICE - APPAREL - HERO PHOTO
--  Run this ONCE in the SAME project as the apparel site:
--  SQL Editor -> New query -> paste this whole file -> Run.
--  Safe to run after apparel-setup.sql, add-accessories.sql,
--  add-drops.sql, add-lookbook.sql and add-tiles.sql. Only
--  adds one new thing: a hero_text column on the settings
--  row. The owner edits it in the admin HERO PHOTO section;
--  it is a single line:
--  photo link | Caption
--  (example: img-hoodie.webp | The back-print hoodie)
--  Empty means the site keeps the built-in hero photo it
--  ships with, so nothing changes on the site until the
--  owner edits it in the admin.
--  All text below is plain ASCII on purpose (phone paste safe).
-- ============================================================

alter table public.apparel_settings
  add column if not exists hero_text text not null default '';
