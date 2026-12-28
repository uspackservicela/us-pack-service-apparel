// US Pack Service - Apparel owner admin. All changes go straight to your own project.
(function () {
  // Pull-to-refresh for the installed (standalone) app: iOS gives no
  // swipe-down reload there, so a pull past ~80px at the very top of the
  // page reloads with a cache-busting query, re-fetching even the HTML.
  // Pulls that start inside a fixed overlay or a scrollable sub-area are
  // ignored, so normal use is never hijacked.
  (function () {
    var startY = null, pull = 0, ok = false;
    function inOverlay(el) {
      while (el && el !== document.body) {
        var s = window.getComputedStyle(el);
        if (s.position === 'fixed') return true;
        if ((s.overflowY === 'auto' || s.overflowY === 'scroll') &&
            el.scrollHeight > el.clientHeight) return true;
        el = el.parentElement;
      }
      return false;
    }
    document.addEventListener('touchstart', function (e) {
      startY = null; pull = 0; ok = false;
      if (window.scrollY > 0 || e.touches.length !== 1) return;
      if (inOverlay(e.target)) return;
      startY = e.touches[0].clientY; ok = true;
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!ok || startY === null) return;
      if (window.scrollY > 0) { ok = false; return; }
      pull = e.touches[0].clientY - startY;
    }, { passive: true });
    document.addEventListener('touchend', function () {
      if (ok && pull > 80) {
        location.replace(location.pathname + '?r=' + Date.now() + location.hash);
      }
      startY = null; pull = 0; ok = false;
    });
  })();

  var cfg = window.USPS_CONFIG || {};
  var status = document.getElementById('status');
  function say(msg) { status.textContent = msg; }
  function setDash(id, n) {
    var el = document.getElementById(id);
    if (el) el.textContent = (n == null ? '-' : String(n));
  }

  if (!cfg.SUPABASE_URL || cfg.SUPABASE_URL.indexOf('PASTE') === 0) {
    document.getElementById('login-status').textContent =
      'Setup not finished: paste your two values into config.js first (see README).';
    return;
  }
  var db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  var CATS = ['Fleece', 'Tees', 'Shorts', "Women's", 'Slides'];
  var editMedia = [];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function showAdmin(on) {
    document.getElementById('login-panel').classList.toggle('hidden', on);
    document.getElementById('admin-panel').classList.toggle('hidden', !on);
  }
  // ---------- two-tap delete confirm ----------
  // First tap arms a delete button for 3 seconds; only a second tap
  // while it is armed actually deletes. No browser confirm dialogs,
  // so a stray tap mid-scroll can never delete anything.
  var armTimers = {};
  function armDelete(btn, key) {
    if (!btn) return true;
    if (btn.getAttribute('data-armed') === '1') {
      btn.removeAttribute('data-armed');
      btn.classList.remove('armed');
      if (armTimers[key]) { clearTimeout(armTimers[key]); delete armTimers[key]; }
      return true;
    }
    btn.setAttribute('data-armed', '1');
    if (!btn.getAttribute('data-orig-text')) btn.setAttribute('data-orig-text', btn.textContent);
    btn.textContent = 'TAP AGAIN TO CONFIRM DELETE';
    btn.classList.add('armed');
    if (armTimers[key]) clearTimeout(armTimers[key]);
    armTimers[key] = setTimeout(function () {
      delete armTimers[key];
      if (!btn.isConnected) return;
      btn.removeAttribute('data-armed');
      btn.classList.remove('armed');
      var orig = btn.getAttribute('data-orig-text');
      if (orig) btn.textContent = orig;
    }, 3000);
    return false;
  }

  document.getElementById('login-btn').addEventListener('click', function () {
    var email = document.getElementById('login-email').value.trim();
    var pw = document.getElementById('login-password').value;
    db.auth.signInWithPassword({ email: email, password: pw }).then(function (r) {
      if (r.error) document.getElementById('login-status').textContent = 'Login failed: ' + r.error.message;
      else { showAdmin(true); loadAll(); }
    });
  });
  document.getElementById('logout-btn').addEventListener('click', function () {
    db.auth.signOut().then(function () { showAdmin(false); });
  });
  db.auth.getSession().then(function (r) {
    if (r.data.session) { showAdmin(true); loadAll(); }
  });

  // ---------- collapsible sections ----------
  // Every major section folds shut from its heading. Sections start
  // closed except Add / edit; the open/closed layout is kept in
  // sessionStorage, so a reload during this visit keeps his layout.
  var SEC_KEY = 'usps_apparel_admin_secs';
  function secState() {
    try { return JSON.parse(sessionStorage.getItem(SEC_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function saveSecState() {
    try {
      var map = {};
      Array.prototype.forEach.call(document.querySelectorAll('.admin-sec'), function (sec) {
        map[sec.getAttribute('data-sec')] = !sec.classList.contains('closed');
      });
      sessionStorage.setItem(SEC_KEY, JSON.stringify(map));
    } catch (e) { /* storage unavailable: sections still toggle */ }
  }
  function setSecOpen(sec, open) {
    if (!sec) return;
    sec.classList.toggle('closed', !open);
    var head = sec.querySelector('.sec-toggle');
    if (head) head.setAttribute('aria-expanded', open ? 'true' : 'false');
    saveSecState();
  }
  function openSectionFor(el) {
    if (!el || !el.closest) return;
    var sec = el.closest('.admin-sec');
    if (sec && sec.classList.contains('closed')) setSecOpen(sec, true);
  }
  Array.prototype.forEach.call(document.querySelectorAll('.sec-toggle'), function (head) {
    function toggle() {
      var sec = head.closest('.admin-sec');
      if (sec) setSecOpen(sec, sec.classList.contains('closed'));
    }
    head.addEventListener('click', toggle);
    head.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
    });
  });
  (function applySecState() {
    var map = secState();
    Array.prototype.forEach.call(document.querySelectorAll('.admin-sec'), function (sec) {
      var key = sec.getAttribute('data-sec');
      var open = (key in map) ? !!map[key] : (key === 'add');
      setSecOpen(sec, open);
    });
  })();

  // ---------- dashboard navigation ----------
  // The stat boxes are shortcuts: tapping one scrolls to its section
  // and flashes it so it is obvious where you landed.
  function flashSection(h) {
    var targets = [h];
    if (h.nextElementSibling) targets.push(h.nextElementSibling);
    targets.forEach(function (t) { t.classList.remove('sec-flash'); });
    void h.offsetWidth; // restart the animation on repeat taps
    targets.forEach(function (t) { t.classList.add('sec-flash'); });
    setTimeout(function () {
      targets.forEach(function (t) { t.classList.remove('sec-flash'); });
    }, 1600);
  }
  Array.prototype.forEach.call(document.querySelectorAll('.dash-cell[data-goto]'), function (cell) {
    function go() {
      var h = document.getElementById(cell.getAttribute('data-goto'));
      if (!h) return;
      openSectionFor(h);
      h.scrollIntoView({ behavior: 'smooth', block: 'start' });
      flashSection(h);
    }
    cell.addEventListener('click', go);
    cell.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    });
  });

  function loadAll() { loadCats(); loadItems(); loadMessages(); loadEmails(); loadSettings(); }

  function loadCats() {
    return db.from('apparel_categories').select('*').order('sort').then(function (r) {
      if (r.data && r.data.length) CATS = r.data.map(function (c) { return c.name; });
      setDash('dash-cats', CATS.length);
      document.getElementById('item-category').innerHTML = CATS.map(function (c) {
        return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
      }).join('');
    });
  }

  // ---------- media picker ----------
  function renderThumbs() {
    document.getElementById('media-current').innerHTML = editMedia.map(function (m, i) {
      var inner = m.t === 'vid'
        ? '<video src="' + esc(m.u) + '" muted playsinline></video>'
        : '<img src="' + esc(m.u) + '" alt="">';
      return '<span class="thumb">' + inner +
        '<button type="button" data-rm="' + i + '" aria-label="Remove">&times;</button></span>';
    }).join('');
  }
  document.getElementById('media-current').addEventListener('click', function (e) {
    var rm = e.target.getAttribute('data-rm');
    if (rm === null) return;
    editMedia.splice(parseInt(rm, 10), 1);
    renderThumbs();
  });

  // ---------- items ----------
  function clearForm() {
    ['item-id', 'item-name', 'item-price', 'item-sizes', 'item-details'].forEach(function (id) {
      document.getElementById(id).value = '';
    });
    document.getElementById('item-new').checked = false;
    document.getElementById('item-sold').checked = false;
    document.getElementById('item-sort').value = 0;
    document.getElementById('item-media').value = '';
    editMedia = [];
    renderThumbs();
  }
  document.getElementById('item-clear').addEventListener('click', clearForm);

  document.getElementById('item-save').addEventListener('click', function () {
    var btn = this;
    var name = document.getElementById('item-name').value.trim();
    if (!name) { say('Give the piece a name first.'); return; }
    btn.disabled = true;
    var picked = Array.prototype.slice.call(document.getElementById('item-media').files);
    var images = picked.filter(function (f) { return f.type.indexOf('image') === 0; });
    var videos = picked.filter(function (f) { return f.type.indexOf('video') === 0; });
    var jobs = images.concat(videos).map(function (f) {
      return { f: f, t: f.type.indexOf('video') === 0 ? 'vid' : 'img' };
    });
    var added = [];
    function uploadNext(i) {
      if (i >= jobs.length) { finishSave(); return; }
      say('Uploading ' + (i + 1) + ' of ' + jobs.length + '...');
      var job = jobs[i];
      var ext = (job.f.name.split('.').pop() || 'bin').toLowerCase();
      var path = 'items/' + Date.now() + '-' + i + '.' + ext;
      db.storage.from('apparel-photos').upload(path, job.f).then(function (r) {
        if (r.error) { say('Upload failed: ' + r.error.message); btn.disabled = false; return; }
        added.push({ t: job.t, u: db.storage.from('apparel-photos').getPublicUrl(path).data.publicUrl });
        uploadNext(i + 1);
      });
    }
    function finishSave() {
      var row = {
        name: name,
        price: document.getElementById('item-price').value.trim(),
        category: document.getElementById('item-category').value,
        sizes: document.getElementById('item-sizes').value.trim(),
        details: document.getElementById('item-details').value.trim(),
        media: editMedia.concat(added),
        is_new: document.getElementById('item-new').checked,
        sold_out: document.getElementById('item-sold').checked,
        sort: parseInt(document.getElementById('item-sort').value, 10) || 0
      };
      var id = document.getElementById('item-id').value;
      var q = id ? db.from('apparel_items').update(row).eq('id', id)
                 : db.from('apparel_items').insert(row);
      q.then(function (r) {
        btn.disabled = false;
        if (r.error) { say('Save failed: ' + r.error.message); return; }
        say('Saved - "' + name + '" is live. Form is clear, add the next one.');
        clearForm();
        loadItems();
      });
    }
    if (jobs.length) uploadNext(0); else finishSave();
  });

  function loadItems() {
    db.from('apparel_items').select('*').order('sort').order('created_at').then(function (r) {
      var items = r.data || [];
      window._items = items;
      setDash('dash-items', items.length);
      document.getElementById('items-list').innerHTML = items.map(function (i) {
        return '<div class="admin-item"><span><strong>' + esc(i.name) + '</strong> ' + esc(i.price || '') +
          '<br><span class="note">' + esc(i.category || '') + (i.sold_out ? ' - SOLD OUT' : '') + (i.is_new ? ' - NEW' : '') + '</span></span>' +
          '<span><button class="btn btn-small btn-line" data-edit="' + i.id + '">Edit</button> ' +
          '<button class="btn btn-small btn-danger" data-del="' + i.id + '">Delete</button></span></div>';
      }).join('') || '<p class="note">No pieces yet - add your first one above.</p>';
      renderTileRows();
      renderHouseBlock();
    });
  }
  document.getElementById('items-list').addEventListener('click', function (e) {
    var edit = e.target.getAttribute('data-edit');
    var del = e.target.getAttribute('data-del');
    if (edit) {
      var it = (window._items || []).filter(function (i) { return i.id === edit; })[0];
      if (!it) return;
      document.getElementById('item-id').value = it.id;
      document.getElementById('item-name').value = it.name || '';
      document.getElementById('item-price').value = it.price || '';
      document.getElementById('item-category').value = it.category || CATS[0];
      document.getElementById('item-sizes').value = it.sizes || '';
      document.getElementById('item-details').value = it.details || '';
      document.getElementById('item-new').checked = !!it.is_new;
      document.getElementById('item-sold').checked = !!it.sold_out;
      document.getElementById('item-sort').value = it.sort || 0;
      document.getElementById('item-media').value = '';
      editMedia = (it.media || []).slice();
      renderThumbs();
      var addSec = document.querySelector('.admin-sec[data-sec="add"]');
      if (addSec) setSecOpen(addSec, true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      say('Editing "' + it.name + '" - change anything, then Save piece.');
    }
    if (del) {
      if (!armDelete(e.target, 'item:' + del)) return;
      db.from('apparel_items').delete().eq('id', del).then(function (r) {
        if (r.error) say('Delete failed: ' + r.error.message);
        else { say('Piece deleted.'); loadItems(); }
      });
    }
  });

  // ---------- house pieces (built into the site) ----------
  // The garments and accessories below are built into the site
  // itself. The accessories mirror ACC_MOCKUPS + ACC_MOCKUPS_EXTRA
  // in app.js, the teaser cards the home page Accessories rail shows
  // until real Accessories pieces exist. The garments (the Panda
  // Hoodie, the tees, the shorts, the sets, the slides) never existed
  // as pieces at all - they only appear as lookbook photos and
  // collection tile photos, so there was nowhere to price or size
  // them. None of them were database rows, so they never appeared in
  // Your pieces and their photos could not be changed here. Bringing
  // them in inserts each one as a real apparel_items row (photo = its
  // built-in photo file, as a one-photo media list, sizes filled in
  // for the garments, price left empty for the owner), after which it
  // edits and deletes like any other piece. The storefront never
  // shows a piece twice: the shop grid reads the database only, the
  // Accessories rail switches to the real pieces the moment any
  // exist, and the lookbook rows are separate content that stays as
  // it is. Running the import again is safe - any name already in
  // Your pieces is skipped.
  // Categories use the site's own names: the hoodie and the sweats
  // set live in Fleece (there is no Hoodies or Sets category), the
  // rest match the category names used by the tiles and the shop.
  var HOUSE_PIECES = [
    { img: 'img-hoodie.webp', name: 'Panda Hoodie', cat: 'Fleece', sizes: 'S, M, L, XL, 2X' },
    { img: 'img-parachute-tee.webp', name: 'Parachute Tee', cat: 'Tees', sizes: 'S, M, L, XL, 2X' },
    { img: 'img-fleece-shorts.webp', name: 'Fleece Shorts', cat: 'Shorts', sizes: 'S, M, L, XL, 2X' },
    { img: 'img-sweats-set.webp', name: 'Sweats Set', cat: 'Fleece', sizes: 'S, M, L, XL, 2X' },
    { img: 'img-mesh-shorts.webp', name: 'Mesh Shorts', cat: 'Shorts', sizes: 'S, M, L, XL, 2X' },
    { img: 'img-monogram-shorts.webp', name: 'Monogram Shorts', cat: 'Shorts', sizes: 'S, M, L, XL, 2X' },
    { img: 'img-womens-set.webp', name: "Women's Set", cat: "Women's", sizes: 'S, M, L, XL' },
    { img: 'img-slides.webp', name: 'Slides', cat: 'Slides', sizes: '7, 8, 9, 10, 11, 12, 13' },
    { img: 'img-acc-beanie.webp', name: 'Beanie', cat: 'Accessories', sizes: '' },
    { img: 'img-acc-trucker-cap.webp', name: 'Trucker Cap', cat: 'Accessories', sizes: '' },
    { img: 'img-acc-socks.webp', name: 'Crew Socks', cat: 'Accessories', sizes: '' },
    { img: 'img-acc-duffel.webp', name: 'Duffel Bag', cat: 'Accessories', sizes: '' },
    { img: 'img-acc-keychain-set.webp', name: 'Keychain Set', cat: 'Accessories', sizes: '' },
    { img: 'img-acc-sticker-pack.webp', name: 'Sticker Pack', cat: 'Accessories', sizes: '' },
    { img: 'img-acc-phonecase.webp', name: 'Phone Case', cat: 'Accessories', sizes: '' },
    { img: 'img-acc-plush.webp', name: 'Plush Panda Charm', cat: 'Accessories', sizes: '' },
    { img: 'img-acc-tote.webp', name: 'Tote Bag', cat: 'Accessories', sizes: '' },
    { img: 'img-acc-freshener.webp', name: 'Badge Air Freshener', cat: 'Accessories', sizes: '' }
  ];
  function houseImported(hp) {
    return (window._items || []).some(function (i) {
      return String(i.name || '').trim().toLowerCase() === hp.name.toLowerCase();
    });
  }
  function renderHouseBlock() {
    var box = document.getElementById('house-block');
    if (!box) return;
    var missing = HOUSE_PIECES.filter(function (hp) { return !houseImported(hp); });
    var rows = HOUSE_PIECES.map(function (hp) {
      return '<div class="admin-item"><span class="house-piece">' +
        '<img class="house-thumb" src="' + esc(hp.img) + '" alt="">' +
        '<span><strong>' + esc(hp.name) + '</strong><br>' +
        '<span class="note">' + esc(hp.cat) + (houseImported(hp) ? ' - in your pieces' : ' - built in only, not in your pieces yet') + '</span></span></span></div>';
    }).join('');
    box.innerHTML = '<h3 class="house-title">HOUSE PIECES (BUILT INTO THE SITE)</h3>' +
      '<p class="note">These pieces are built into the site itself, so they were never in your pieces list. Bring them in and they become real pieces - same names, same order - that you can edit or delete like any other.</p>' +
      '<p class="note">The hoodie is the Panda Hoodie below — once it\'s in Your Pieces, its photo, price and sizes are edited there like any piece.</p>' +
      rows +
      (missing.length
        ? '<button type="button" class="btn btn-dark" id="house-import" style="margin-top:12px">BRING ALL HOUSE PIECES INTO MY ADMIN</button>'
        : '<p class="note" style="margin-top:12px">Done — they\'re in Your Pieces above, edit them like any piece.</p>');
  }
  document.getElementById('house-block').addEventListener('click', function (e) {
    if (!e.target || e.target.id !== 'house-import') return;
    var btn = e.target;
    var missing = HOUSE_PIECES.filter(function (hp) { return !houseImported(hp); });
    if (!missing.length) { renderHouseBlock(); return; }
    btn.disabled = true;
    say('Bringing house pieces in...');
    var chain = Promise.resolve();
    missing.forEach(function (hp) {
      var i = HOUSE_PIECES.indexOf(hp);
      var row = {
        name: hp.name,
        price: '',
        category: hp.cat,
        sizes: hp.sizes,
        details: '',
        media: [{ t: 'img', u: hp.img }],
        is_new: false,
        sold_out: false,
        sort: i + 1,
        // Staggered so the home page rails keep the built-in order
        // (rails show newest first, so the first piece listed in
        // HOUSE_PIECES gets the newest time).
        created_at: new Date(Date.now() - i * 60000).toISOString()
      };
      chain = chain.then(function () {
        return db.from('apparel_items').insert(row).then(function (r) {
          if (r.error) throw new Error(r.error.message);
        });
      });
    });
    chain.then(function () {
      say('Done - the house pieces are in Your Pieces above.');
      loadItems();
    }).catch(function (err) {
      say('Import stopped: ' + err.message + ' Pieces already brought in stay - tap the button again to bring in the rest.');
      loadItems();
    });
  });

  // ---------- contact messages (read only) ----------
  function loadMessages() {
    db.from('apparel_messages').select('*').order('created_at', { ascending: false }).then(function (r) {
      var rows = r.data || [];
      setDash('dash-messages', rows.length);
      document.getElementById('messages-list').innerHTML = rows.map(function (p) {
        return '<div class="admin-item"><span><strong>' + esc(p.name) + '</strong> - ' + esc(p.contact) +
          '<br>' + esc(p.message) +
          '<br><span class="note">' + new Date(p.created_at).toLocaleString() + '</span></span></div>';
      }).join('') || '<p class="note">No messages yet. Messages sent from the GET IN CONTACT form on the site appear here.</p>';
    });
  }

  // ---------- email list (read only) ----------
  function loadEmails() {
    db.from('apparel_emails').select('*').order('created_at', { ascending: false }).then(function (r) {
      var rows = r.data || [];
      setDash('dash-emails', rows.length);
      document.getElementById('emails-list').innerHTML = rows.map(function (p) {
        return '<div class="admin-item"><span><strong>' + esc(p.email) + '</strong>' +
          '<br><span class="note">' + new Date(p.created_at).toLocaleString() + '</span></span></div>';
      }).join('') || '<p class="note">No emails yet. People who join from the STAY UPDATED block on the site appear here.</p>';
    });
  }

  // ---------- hero photo ----------
  // Stored as hero_text on the settings row, a single line:
  // photo link | Caption. It is the big photo at the top of the
  // home page. The default below is the photo the site ships with;
  // it shows in this editor until the first Save hero photo, and
  // clearing the photo + saving brings the built-in one back.
  var HERO_DEFAULT = { u: 'img-hoodie.webp', c: 'The back-print hoodie - USPS by Sossa' };
  var heroRow = { u: HERO_DEFAULT.u, c: HERO_DEFAULT.c };
  function parseHero(text) {
    var line = String(text || '').split('\n')[0];
    var i = line.indexOf('|');
    var u = (i === -1 ? line : line.slice(0, i)).trim();
    var c = i === -1 ? '' : line.slice(i + 1).trim();
    return { u: u, c: c };
  }
  function renderHeroCard() {
    var thumb = heroRow.u
      ? '<a class="card-thumb" href="' + esc(heroRow.u) + '" target="_blank" rel="noopener">' +
        '<img class="edit-thumb-lg" src="' + esc(heroRow.u) + '" alt=""></a>'
      : '<div class="edit-thumb-lg thumb-empty">Built-in photo</div>';
    document.getElementById('hero-card').innerHTML =
      '<div class="edit-card look-card">' + thumb +
      '<div class="card-fields">' +
      '<label>Photo link — you don\'t need to type here; uploading a photo fills it in</label>' +
      '<input type="text" id="hero-url" value="' + esc(heroRow.u) + '" placeholder="Photo link (or upload below)">' +
      '<label>Caption</label>' +
      '<input type="text" id="hero-cap" value="' + esc(heroRow.c) + '" placeholder="Caption">' +
      '<button type="button" class="btn btn-line card-btn" id="hero-clear">Clear — back to the built-in photo</button>' +
      '</div></div>';
  }
  document.getElementById('hero-card').addEventListener('input', function (e) {
    if (e.target.id === 'hero-url') heroRow.u = e.target.value;
    if (e.target.id === 'hero-cap') heroRow.c = e.target.value;
  });
  document.getElementById('hero-card').addEventListener('change', function (e) {
    if (e.target.id === 'hero-url') renderHeroCard();
  });
  document.getElementById('hero-card').addEventListener('click', function (e) {
    if (e.target.id !== 'hero-clear') return;
    heroRow = { u: '', c: '' };
    renderHeroCard();
    say('Hero photo cleared — tap Save hero photo and the built-in hoodie photo comes back.');
  });
  document.getElementById('hero-upload-btn').addEventListener('click', function () {
    var picked = document.getElementById('hero-upload').files;
    if (!picked || !picked.length) { say('Pick a photo first, then tap Upload + use this photo.'); return; }
    var f = picked[0];
    var btn = this;
    btn.disabled = true;
    say('Uploading photo...');
    var ext = (f.name.split('.').pop() || 'jpg').toLowerCase();
    var path = 'hero/' + Date.now() + '.' + ext;
    db.storage.from('apparel-photos').upload(path, f).then(function (r) {
      btn.disabled = false;
      if (r.error) { say('Upload failed: ' + r.error.message); return; }
      heroRow.u = db.storage.from('apparel-photos').getPublicUrl(path).data.publicUrl;
      renderHeroCard();
      document.getElementById('hero-upload').value = '';
      say('Photo uploaded — set the caption, then Save hero photo.');
    });
  });
  document.getElementById('hero-save').addEventListener('click', function () {
    var u = heroRow.u.trim(), c = heroRow.c.trim();
    var line = u ? (u + (c ? ' | ' + c : '')) : '';
    db.from('apparel_settings').update({ hero_text: line }).eq('id', 1).then(function (r) {
      if (r.error) {
        say('Save failed: ' + r.error.message + ' (If this mentions hero_text, run the one-time add-hero paste first, then save again.)');
        return;
      }
      say(line ? 'Hero photo saved — the home page shows the new photo.' : 'Hero saved — the built-in hoodie photo is back on the home page.');
    });
  });

  // ---------- lookbook ----------
  // Stored as lookbook_text on the settings row, one photo per line:
  // photo link | Caption. The four below are what the site ships with;
  // they only show in this editor until the first Save lookbook.
  var LOOK_DEFAULTS = [
    { u: 'img-parachute-tee.webp', c: 'Parachute Tee' },
    { u: 'img-sweats-set.webp', c: 'Sweats Set' },
    { u: 'img-fleece-shorts.webp', c: 'Fleece Shorts' },
    { u: 'img-monogram-shorts.webp', c: 'Monogram Shorts' }
  ];
  var lookRows = [];
  function parseLookbook(text) {
    var rows = [];
    String(text || '').split('\n').forEach(function (line) {
      var i = line.indexOf('|');
      var u = (i === -1 ? line : line.slice(0, i)).trim();
      var c = i === -1 ? '' : line.slice(i + 1).trim();
      if (u) rows.push({ u: u, c: c });
    });
    return rows;
  }
  function renderLookRows() {
    document.getElementById('look-rows').innerHTML = lookRows.map(function (r, i) {
      var thumb = r.u
        ? '<a class="card-thumb" href="' + esc(r.u) + '" target="_blank" rel="noopener">' +
          '<img class="edit-thumb-lg" src="' + esc(r.u) + '" alt=""></a>'
        : '<div class="edit-thumb-lg thumb-empty">No photo yet</div>';
      return '<div class="edit-card look-card">' + thumb +
        '<div class="card-fields">' +
        '<label>Photo link — you don\'t need to type here; uploading a photo fills it in</label>' +
        '<input type="text" data-look-url="' + i + '" value="' + esc(r.u) + '" placeholder="Photo link (or upload below)">' +
        '<label>Caption</label>' +
        '<input type="text" data-look-cap="' + i + '" value="' + esc(r.c) + '" placeholder="Caption">' +
        '<button type="button" class="btn btn-danger card-btn" data-look-del="' + i + '">Delete this photo</button>' +
        '</div></div>';
    }).join('') || '<p class="note">No lookbook photos yet - add a row or upload a photo.</p>';
  }
  document.getElementById('look-rows').addEventListener('input', function (e) {
    var ui = e.target.getAttribute('data-look-url');
    var ci = e.target.getAttribute('data-look-cap');
    if (ui !== null) lookRows[parseInt(ui, 10)].u = e.target.value;
    if (ci !== null) lookRows[parseInt(ci, 10)].c = e.target.value;
  });
  document.getElementById('look-rows').addEventListener('click', function (e) {
    var del = e.target.getAttribute('data-look-del');
    if (del === null) return;
    if (!armDelete(e.target, 'look:' + del)) return;
    lookRows.splice(parseInt(del, 10), 1);
    renderLookRows();
  });
  document.getElementById('look-add').addEventListener('click', function () {
    lookRows.push({ u: '', c: '' });
    renderLookRows();
  });
  document.getElementById('look-upload-btn').addEventListener('click', function () {
    var picked = document.getElementById('look-upload').files;
    if (!picked || !picked.length) { say('Pick a photo first, then tap Upload + add photo.'); return; }
    var f = picked[0];
    var btn = this;
    btn.disabled = true;
    say('Uploading photo...');
    var ext = (f.name.split('.').pop() || 'jpg').toLowerCase();
    var path = 'lookbook/' + Date.now() + '.' + ext;
    db.storage.from('apparel-photos').upload(path, f).then(function (r) {
      btn.disabled = false;
      if (r.error) { say('Upload failed: ' + r.error.message); return; }
      var url = db.storage.from('apparel-photos').getPublicUrl(path).data.publicUrl;
      lookRows.push({ u: url, c: '' });
      renderLookRows();
      document.getElementById('look-upload').value = '';
      say('Photo uploaded and added to the lookbook list - give it a caption, then Save lookbook.');
    });
  });
  document.getElementById('look-save').addEventListener('click', function () {
    var lines = lookRows.filter(function (r) { return r.u.trim(); }).map(function (r) {
      return r.u.trim() + (r.c.trim() ? ' | ' + r.c.trim() : '');
    });
    db.from('apparel_settings').update({ lookbook_text: lines.join('\n') }).eq('id', 1).then(function (r) {
      say(r.error ? 'Save failed: ' + r.error.message : 'Lookbook saved - the home page shows the new photos.');
    });
  });

  // ---------- collection tiles ----------
  // Stored as tiles_text on the settings row, one line per category:
  // Category | pin photo | base photo. Either photo may be empty and
  // old lines with only "Category | pin photo" still parse. On the
  // home page a pin wins; with no pin the base photo shows; with
  // neither, the tile follows the newest piece in the category, then
  // the house photo in TILE_IMG below.
  var TILE_CATS = ['Fleece', 'Tees', 'Shorts', "Women's", 'Slides', 'Accessories'];
  var TILE_IMG = {
    'Fleece': 'img-sweats-set.webp',
    'Tees': 'img-parachute-tee.webp',
    'Shorts': 'img-mesh-shorts.webp',
    "Women's": 'img-womens-set.webp',
    'Slides': 'img-slides.webp',
    'Accessories': 'img-acc-sticker-pack.webp'
  };
  var tilePins = {};
  var tileBases = {};
  function canonTileCat(c) {
    return (c === "Women's" || c === 'USPS Ladies') ? "Women's" : c;
  }
  function parseTileText(text) {
    var pins = {};
    var bases = {};
    String(text || '').split('\n').forEach(function (line) {
      var parts = line.split('|');
      if (parts.length < 2) return;
      var c = parts[0].trim();
      var pin = (parts[1] || '').trim();
      var base = (parts[2] || '').trim();
      if (!c) return;
      if (pin) pins[canonTileCat(c)] = pin;
      if (base) bases[canonTileCat(c)] = base;
    });
    return { pins: pins, bases: bases };
  }
  function newestTileCover(cat) {
    var key = canonTileCat(cat);
    var mine = (window._items || []).filter(function (i) {
      return canonTileCat(i.category) === key;
    }).sort(function (a, b) {
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });
    for (var k = 0; k < mine.length; k++) {
      var img = (mine[k].media || []).filter(function (m) { return m.t === 'img'; })[0];
      if (img) return img.u;
    }
    return '';
  }
  function effectiveTile(cat) {
    var key = canonTileCat(cat);
    if (tilePins[key]) return { u: tilePins[key], how: 'Pinned by you' };
    if (tileBases[key]) return { u: tileBases[key], how: 'Base photo set by you' };
    var auto = newestTileCover(cat);
    if (auto) return { u: auto, how: 'Automatic - newest piece' };
    return { u: TILE_IMG[key] || '', how: 'House photo' };
  }
  function renderTileRows() {
    var box = document.getElementById('tile-rows');
    if (!box) return;
    box.innerHTML = TILE_CATS.map(function (c) {
      var key = canonTileCat(c);
      var eff = effectiveTile(c);
      var pinned = !!tilePins[key];
      var base = tileBases[key] || '';
      var thumb = eff.u
        ? '<a class="card-thumb" href="' + esc(eff.u) + '" target="_blank" rel="noopener">' +
          '<img class="edit-thumb-lg" src="' + esc(eff.u) + '" alt=""></a>'
        : '<div class="edit-thumb-lg thumb-empty">No photo yet</div>';
      return '<div class="edit-card tile-card">' + thumb +
        '<div class="card-fields">' +
        '<div class="tile-cat">' + esc(c) + '</div>' +
        '<p class="tile-source">' + eff.how + '</p>' +
        '<label>Pin your own photo to this collection</label>' +
        '<input type="file" accept="image/*" data-tile-pin-file="' + esc(c) + '">' +
        '<button type="button" class="btn btn-line card-btn" data-tile-pin="' + esc(c) + '">Pin this photo</button>' +
        (pinned ? '<button type="button" class="btn btn-danger card-btn" data-tile-clear="' + esc(c) + '">Clear pin — back to automatic</button>' : '') +
        '<label>Base photo — shows when nothing is pinned (you don\'t need to type here; uploading a photo fills it in)</label>' +
        '<input type="text" data-tile-base="' + esc(c) + '" value="' + esc(base) + '" placeholder="House photo: ' + esc(TILE_IMG[key] || '') + '">' +
        '<input type="file" accept="image/*" data-tile-base-file="' + esc(c) + '">' +
        '<button type="button" class="btn btn-line card-btn" data-tile-base-upload="' + esc(c) + '">Upload base photo</button>' +
        (base ? '<button type="button" class="btn btn-danger card-btn" data-tile-base-clear="' + esc(c) + '">Clear base — back to house photo</button>' : '') +
        '</div></div>';
    }).join('');
  }
  document.getElementById('tile-rows').addEventListener('input', function (e) {
    var bc = e.target.getAttribute('data-tile-base');
    if (bc === null) return;
    var key = canonTileCat(bc);
    var v = e.target.value.trim();
    if (v) tileBases[key] = v; else delete tileBases[key];
  });
  document.getElementById('tile-rows').addEventListener('click', function (e) {
    var pin = e.target.getAttribute('data-tile-pin');
    var clear = e.target.getAttribute('data-tile-clear');
    var baseUp = e.target.getAttribute('data-tile-base-upload');
    var baseClear = e.target.getAttribute('data-tile-base-clear');
    if (pin !== null) {
      var row = e.target.closest('.tile-card');
      var input = row ? row.querySelector('[data-tile-pin-file]') : null;
      if (!input || !input.files || !input.files.length) {
        say('Pick a photo for ' + pin + ' first, then tap Pin photo.');
        return;
      }
      var f = input.files[0];
      var btn = e.target;
      btn.disabled = true;
      say('Uploading tile photo...');
      var ext = (f.name.split('.').pop() || 'jpg').toLowerCase();
      var path = 'tiles/' + Date.now() + '.' + ext;
      db.storage.from('apparel-photos').upload(path, f).then(function (r) {
        btn.disabled = false;
        if (r.error) { say('Upload failed: ' + r.error.message); return; }
        tilePins[canonTileCat(pin)] = db.storage.from('apparel-photos').getPublicUrl(path).data.publicUrl;
        renderTileRows();
        say('Photo pinned to ' + pin + ' - now tap Save collection tiles.');
      });
    }
    if (clear !== null) {
      if (!armDelete(e.target, 'tile:' + canonTileCat(clear))) return;
      delete tilePins[canonTileCat(clear)];
      renderTileRows();
      say(clear + ' tile is automatic again - now tap Save collection tiles.');
    }
    if (baseUp !== null) {
      var brow = e.target.closest('.tile-card');
      var binput = brow ? brow.querySelector('[data-tile-base-file]') : null;
      if (!binput || !binput.files || !binput.files.length) {
        say('Pick a photo for the ' + baseUp + ' base first, then tap Upload base photo.');
        return;
      }
      var bf = binput.files[0];
      var bbtn = e.target;
      bbtn.disabled = true;
      say('Uploading base photo...');
      var bext = (bf.name.split('.').pop() || 'jpg').toLowerCase();
      var bpath = 'tiles/' + Date.now() + '.' + bext;
      db.storage.from('apparel-photos').upload(bpath, bf).then(function (r) {
        bbtn.disabled = false;
        if (r.error) { say('Upload failed: ' + r.error.message); return; }
        tileBases[canonTileCat(baseUp)] = db.storage.from('apparel-photos').getPublicUrl(bpath).data.publicUrl;
        renderTileRows();
        say('Base photo set for ' + baseUp + ' - now tap Save collection tiles.');
      });
    }
    if (baseClear !== null) {
      if (!armDelete(e.target, 'tilebase:' + canonTileCat(baseClear))) return;
      delete tileBases[canonTileCat(baseClear)];
      renderTileRows();
      say(baseClear + ' base photo cleared - now tap Save collection tiles.');
    }
  });
  document.getElementById('tiles-save').addEventListener('click', function () {
    var lines = TILE_CATS.filter(function (c) {
      var k = canonTileCat(c);
      return tilePins[k] || tileBases[k];
    }).map(function (c) {
      var k = canonTileCat(c);
      var pin = tilePins[k] || '';
      var base = tileBases[k] || '';
      return base ? c + ' | ' + pin + ' | ' + base : c + ' | ' + pin;
    });
    db.from('apparel_settings').update({ tiles_text: lines.join('\n') }).eq('id', 1).then(function (r) {
      say(r.error ? 'Save failed: ' + r.error.message : 'Collection tiles saved - the home page uses the new photos.');
    });
  });

  // ---------- built-in content (accessories teasers) ----------
  // The ten accessory mockups below are built into the site itself:
  // they mirror ACC_MOCKUPS + ACC_MOCKUPS_EXTRA in app.js, the
  // teaser cards the home page Accessories rail shows until real
  // Accessories pieces exist. They are not products, so until now
  // their photos could not be changed and they could not be taken
  // off the site without importing them as pieces first. This
  // section edits them in place instead. Changes are stored as
  // content_text on the settings row, one piece per line:
  // piece id | replacement photo link | hide
  // The id is the built-in photo's file name without its extension.
  // The photo link and the hide word are both optional - a line
  // only exists for a piece the owner changed, and clearing both
  // brings the built-in photo back. Hiding is a toggle, never a
  // delete: untick it and the piece comes back.
  var CONTENT_BUILTINS = [
    { id: 'img-acc-beanie', img: 'img-acc-beanie.webp', name: 'Beanie' },
    { id: 'img-acc-trucker-cap', img: 'img-acc-trucker-cap.webp', name: 'Trucker Cap' },
    { id: 'img-acc-socks', img: 'img-acc-socks.webp', name: 'Crew Socks' },
    { id: 'img-acc-duffel', img: 'img-acc-duffel.webp', name: 'Duffel Bag' },
    { id: 'img-acc-keychain-set', img: 'img-acc-keychain-set.webp', name: 'Keychain Set' },
    { id: 'img-acc-sticker-pack', img: 'img-acc-sticker-pack.webp', name: 'Sticker Pack' },
    { id: 'img-acc-phonecase', img: 'img-acc-phonecase.webp', name: 'Phone Case' },
    { id: 'img-acc-plush', img: 'img-acc-plush.webp', name: 'Plush Panda Charm' },
    { id: 'img-acc-tote', img: 'img-acc-tote.webp', name: 'Tote Bag' },
    { id: 'img-acc-freshener', img: 'img-acc-freshener.webp', name: 'Badge Air Freshener' }
  ];
  var contentEdits = defaultContentEdits();
  function defaultContentEdits() {
    var map = {};
    CONTENT_BUILTINS.forEach(function (b) { map[b.id] = { img: '', hide: false }; });
    return map;
  }
  function parseContentEdits(text) {
    var map = defaultContentEdits();
    String(text || '').split('\n').forEach(function (line) {
      var parts = line.split('|');
      if (parts.length < 2) return;
      var id = parts[0].trim();
      if (!map.hasOwnProperty(id)) return;
      var img = (parts[1] || '').trim();
      var state = (parts[2] || '').trim();
      if (img) map[id].img = img;
      if (state === 'hide') map[id].hide = true;
    });
    return map;
  }
  function serializeContentEdits() {
    return CONTENT_BUILTINS.filter(function (b) {
      var e = contentEdits[b.id];
      return e && (e.img || e.hide);
    }).map(function (b) {
      var e = contentEdits[b.id];
      return b.id + ' | ' + e.img + ' | ' + (e.hide ? 'hide' : '');
    }).join('\n');
  }
  function renderContentRows() {
    var box = document.getElementById('content-rows');
    if (!box) return;
    box.innerHTML = CONTENT_BUILTINS.map(function (b) {
      var e = contentEdits[b.id] || { img: '', hide: false };
      var eff = e.img || b.img;
      var thumb = '<a class="card-thumb" href="' + esc(eff) + '" target="_blank" rel="noopener">' +
        '<img class="edit-thumb-lg" src="' + esc(eff) + '" alt=""></a>';
      return '<div class="edit-card look-card">' + thumb +
        '<div class="card-fields">' +
        '<div class="tile-cat">' + esc(b.name) + '</div>' +
        '<p class="tile-source">' + (e.hide ? 'Hidden from the site' : (e.img ? 'Your photo' : 'Built-in photo')) + '</p>' +
        '<label>Photo link — you don\'t need to type here; uploading a photo fills it in</label>' +
        '<input type="text" data-content-url="' + esc(b.id) + '" value="' + esc(e.img) + '" placeholder="Built-in photo: ' + esc(b.img) + '">' +
        '<input type="file" accept="image/*" data-content-file="' + esc(b.id) + '">' +
        '<button type="button" class="btn btn-line card-btn" data-content-upload="' + esc(b.id) + '">Upload + use this photo</button>' +
        '<label class="check"><input type="checkbox" data-content-hide="' + esc(b.id) + '"' + (e.hide ? ' checked' : '') + '> Hide this from the site</label>' +
        '</div></div>';
    }).join('');
  }
  document.getElementById('content-rows').addEventListener('input', function (e) {
    var id = e.target.getAttribute('data-content-url');
    if (id === null) return;
    contentEdits[id].img = e.target.value.trim();
  });
  document.getElementById('content-rows').addEventListener('change', function (e) {
    var hid = e.target.getAttribute('data-content-hide');
    if (hid !== null) {
      contentEdits[hid].hide = e.target.checked;
      renderContentRows();
      return;
    }
    if (e.target.getAttribute('data-content-url') !== null) renderContentRows();
  });
  document.getElementById('content-rows').addEventListener('click', function (e) {
    var up = e.target.getAttribute('data-content-upload');
    if (up === null) return;
    var card = e.target.closest('.edit-card');
    var input = card ? card.querySelector('[data-content-file]') : null;
    if (!input || !input.files || !input.files.length) {
      say('Pick a photo first, then tap Upload + use this photo.');
      return;
    }
    var f = input.files[0];
    var btn = e.target;
    btn.disabled = true;
    say('Uploading photo...');
    var ext = (f.name.split('.').pop() || 'jpg').toLowerCase();
    var path = 'content/' + Date.now() + '.' + ext;
    db.storage.from('apparel-photos').upload(path, f).then(function (r) {
      btn.disabled = false;
      if (r.error) { say('Upload failed: ' + r.error.message); return; }
      contentEdits[up].img = db.storage.from('apparel-photos').getPublicUrl(path).data.publicUrl;
      renderContentRows();
      say('Photo uploaded — now tap Save built-in content.');
    });
  });
  document.getElementById('content-save').addEventListener('click', function () {
    db.from('apparel_settings').update({ content_text: serializeContentEdits() }).eq('id', 1).then(function (r) {
      if (r.error) {
        say('Save failed: ' + r.error.message + ' (If this mentions content_text, run the one-time add-content paste first, then save again.)');
        return;
      }
      say('Built-in content saved — the home page shows your changes.');
    });
  });

  // ---------- drop calendar editor ----------
  // Saved back into drops_text (YYYY-MM-DD | Label per line), the exact
  // format the public calendar already reads - no site change needed.
  var dropRows = [];
  function parseDropRows(text) {
    var rows = [];
    String(text || '').split('\n').forEach(function (line) {
      var i = line.indexOf('|');
      if (i === -1) return;
      var d = line.slice(0, i).trim();
      var label = line.slice(i + 1).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && label) rows.push({ d: d, label: label });
    });
    return rows;
  }
  function renderDropRows() {
    document.getElementById('drop-rows').innerHTML = dropRows.map(function (r, i) {
      return '<div class="edit-card drop-card">' +
        '<label>Drop day</label>' +
        '<input type="date" data-drop-date="' + i + '" value="' + esc(r.d) + '">' +
        '<label>What drops that day</label>' +
        '<textarea rows="2" data-drop-label="' + i + '" placeholder="What drops that day — e.g. Green Hoodie + Monogram Shorts">' + esc(r.label) + '</textarea>' +
        '<button type="button" class="btn btn-danger card-btn" data-drop-del="' + i + '">Delete this drop day</button></div>';
    }).join('') || '<p class="note">No drop days yet - add one below.</p>';
  }
  document.getElementById('drop-rows').addEventListener('input', function (e) {
    var di = e.target.getAttribute('data-drop-date');
    var li = e.target.getAttribute('data-drop-label');
    if (di !== null) dropRows[parseInt(di, 10)].d = e.target.value;
    if (li !== null) dropRows[parseInt(li, 10)].label = e.target.value;
  });
  document.getElementById('drop-rows').addEventListener('click', function (e) {
    var del = e.target.getAttribute('data-drop-del');
    if (del === null) return;
    if (!armDelete(e.target, 'drop:' + del)) return;
    dropRows.splice(parseInt(del, 10), 1);
    renderDropRows();
  });
  document.getElementById('drop-add').addEventListener('click', function () {
    dropRows.push({ d: '', label: '' });
    renderDropRows();
  });
  document.getElementById('drops-save').addEventListener('click', function () {
    var lines = dropRows.filter(function (r) { return r.d && r.label.trim(); }).map(function (r) {
      return r.d + ' | ' + r.label.trim();
    });
    db.from('apparel_settings').update({ drops_text: lines.join('\n') }).eq('id', 1).then(function (r) {
      say(r.error ? 'Save failed: ' + r.error.message : 'Calendar saved - drop days show as orange dots on the site.');
    });
  });

  // ---------- settings ----------
  function loadSettings() {
    db.from('apparel_settings').select('*').eq('id', 1).single().then(function (r) {
      if (!r.data) return;
      document.getElementById('set-announcement').value = r.data.announcement || '';
      document.getElementById('set-about').value = r.data.about_text || '';
      document.getElementById('set-instagram').value = r.data.instagram || '';
      dropRows = parseDropRows(r.data.drops_text);
      renderDropRows();
      lookRows = parseLookbook(r.data.lookbook_text);
      if (!lookRows.length) lookRows = LOOK_DEFAULTS.slice();
      renderLookRows();
      var hp = parseHero(r.data.hero_text);
      heroRow = hp.u ? hp : { u: HERO_DEFAULT.u, c: HERO_DEFAULT.c };
      renderHeroCard();
      var tt = parseTileText(r.data.tiles_text);
      tilePins = tt.pins;
      tileBases = tt.bases;
      renderTileRows();
      // content_text only exists after the one-time add-content
      // paste; until then the section shows its hint and the site
      // keeps the built-in photos untouched.
      if (!('content_text' in r.data)) {
        document.getElementById('content-hint').classList.remove('hidden');
      }
      contentEdits = parseContentEdits(r.data.content_text);
      renderContentRows();
    });
  }
  document.getElementById('settings-save').addEventListener('click', function () {
    db.from('apparel_settings').update({
      announcement: document.getElementById('set-announcement').value.trim(),
      about_text: document.getElementById('set-about').value.trim(),
      instagram: document.getElementById('set-instagram').value.trim().replace(/^@/, '')
    }).eq('id', 1).then(function (r) {
      say(r.error ? 'Save failed: ' + r.error.message : 'Site details saved.');
    });
  });
})();
