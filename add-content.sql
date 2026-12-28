-- ============================================================
--  US PACK SERVICE - APPAREL - BUILT-IN CONTENT
--  Run this ONCE in the SAME project as the apparel site:
--  SQL Editor -> New query -> paste this whole file -> Run.
--  Safe to run after apparel-setup.sql, add-accessories.sql,
--  add-drops.sql, add-lookbook.sql, add-tiles.sql and
--  add-hero.sql. Only adds one new thing: a content_text
--  column on the settings row. The owner edits it in the
--  admin BUILT-IN CONTENT section; one built-in piece per
--  line:
--  piece id | replacement photo link | hide
--  (example: img-acc-duffel | https://.../new-duffel.jpg | )
--  The photo link and the hide word are both optional - a
--  line only carries what the owner changed. Empty means
--  the site keeps showing the built-in accessory photos on
--  the home page exactly as it ships, so nothing changes
--  until the owner edits something in the admin.
--  All text below is plain ASCII on purpose (phone paste safe).
-- ============================================================

alter table public.apparel_settings
  add column if not exists content_text text not null default '';
