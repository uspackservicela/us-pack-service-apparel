# US Pack Service - Apparel Site

Your public apparel store. Plain files, no building step.
You deploy it yourself, same as the menu site. Do the steps in order, one at a time.

## Deploy

1. **Run the database paste.** Open your existing project (the same one the
   menu site uses). Go to SQL Editor -> New query. Paste the whole
   `apparel-setup.sql` file and tap Run. "Success" means it worked.
   This only adds new apparel tables - it does not touch the menu site.

2. **Make the repo.** On GitHub, create a new public repository named
   `us-pack-apparel`.

3. **Upload the files.** In the new repo, upload every file from this folder
   (including the `img` folder, `logo.png` and the icon files), all at the top
   level of the repo, same as last time.

4. **Paste your two values.** Open `config.js` in the repo and replace the two
   PASTE lines with the SAME Project URL and publishable key you used in the
   menu site's config.js. Save (commit) the change.

5. **Connect the host.** In Cloudflare, create a new Worker from the
   `us-pack-apparel` GitHub repo, same as the menu site: deploy command
   `npx wrangler deploy`, build command empty. Wait for the green success.

6. **Open your admin page.** Your store is live at the address Cloudflare
   gives you. This site has its OWN admin page - go to your store's
   address + `/admin.html`. Log in with the same owner account you use
   for the menu site. That page is only for this apparel site: pieces,
   the announcement and the About text live there. It is managed
   separately from the menu site's admin - the two admins do not mix.
   Save the admin page to your home screen and it shows up as
   "Apparel Admin" with an orange icon, so you can tell it apart from
   the menu admin at a glance.

## Notes

- No gates on this site - it is the public face. Anyone can look.
- Two sites, two admins: this apparel admin (orange icon, "Apparel
  Admin") runs this store only. The menu site keeps its own admin.
- Orders come through Instagram DM (@uspackservicela). There is no checkout.
- Pieces are limited releases: mark Sold Out in the admin when a run is gone.
- Videos: keep each one under about 50MB or the upload will fail.
