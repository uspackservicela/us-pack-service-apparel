-- ============================================================
--  US PACK SERVICE - APPAREL - VICE HOODIE PIECE
--  Run this ONCE in the SAME project as the apparel site:
--  SQL Editor -> New query -> paste this whole file -> Run.
--  Safe to run after apparel-setup.sql and add-colorways.sql.
--  It only adds one new piece to apparel_items:
--    Panda Hoodie - Vice   (Fleece, photo img-hoodie-vice.webp)
--  It is flagged New, so it shows in New Drops, after the
--  three colorway pieces. The price is left blank on
--  purpose - the owner sets it in the admin. The insert
--  checks the name first, so running this file twice
--  never makes a duplicate.
--  The photo file ships in the same update zip as this
--  file - upload it to the site with the code.
-- ============================================================

insert into public.apparel_items
  (name, price, category, sizes, details, media, is_new, sold_out, sort, created_at)
select
  'Panda Hoodie — Vice', '', 'Fleece', 'S, M, L, XL, 2X', '',
  '[{"t": "img", "u": "img-hoodie-vice.webp"}]'::jsonb,
  true, false, 4, now() - interval '3 minutes'
where not exists (
  select 1 from public.apparel_items where name = 'Panda Hoodie — Vice'
);
