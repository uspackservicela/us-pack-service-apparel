-- ============================================================
--  US PACK SERVICE - APPAREL - COLORWAY PIECES
--  Run this ONCE in the SAME project as the apparel site:
--  SQL Editor -> New query -> paste this whole file -> Run.
--  Safe to run after apparel-setup.sql. It only adds three
--  new pieces to apparel_items:
--    Panda Hoodie - Olive   (Fleece, photo img-hoodie-olive.webp)
--    Sweats Set - Bone      (Fleece, photo img-sweats-set-bone.webp)
--    Parachute Tee - Rust   (Tees,   photo img-tee-rust.webp)
--  All three are flagged New, so they show in New Drops.
--  Prices are left blank on purpose - the owner sets them
--  in the admin. Each insert checks the name first, so
--  running this file twice never makes duplicates.
--  The three photo files ship in the same update zip as
--  this file - upload them to the site with the code.
-- ============================================================

insert into public.apparel_items
  (name, price, category, sizes, details, media, is_new, sold_out, sort, created_at)
select
  'Panda Hoodie — Olive', '', 'Fleece', 'S, M, L, XL, 2X', '',
  '[{"t": "img", "u": "img-hoodie-olive.webp"}]'::jsonb,
  true, false, 1, now()
where not exists (
  select 1 from public.apparel_items where name = 'Panda Hoodie — Olive'
);

insert into public.apparel_items
  (name, price, category, sizes, details, media, is_new, sold_out, sort, created_at)
select
  'Sweats Set — Bone', '', 'Fleece', 'S, M, L, XL, 2X', '',
  '[{"t": "img", "u": "img-sweats-set-bone.webp"}]'::jsonb,
  true, false, 2, now() - interval '1 minute'
where not exists (
  select 1 from public.apparel_items where name = 'Sweats Set — Bone'
);

insert into public.apparel_items
  (name, price, category, sizes, details, media, is_new, sold_out, sort, created_at)
select
  'Parachute Tee — Rust', '', 'Tees', 'S, M, L, XL, 2X', '',
  '[{"t": "img", "u": "img-tee-rust.webp"}]'::jsonb,
  true, false, 3, now() - interval '2 minutes'
where not exists (
  select 1 from public.apparel_items where name = 'Parachute Tee — Rust'
);
