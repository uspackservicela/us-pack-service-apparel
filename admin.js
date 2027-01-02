// US Pack Service - Apparel owner admin. All changes go straight to your own project.
(function () {
  // ---------- wrong-repo tripwire ----------
  // If these admin files ever get uploaded into the OTHER site's
  // repo, the admin still opens (both shops share one database),
  // but nothing lines up with the shop a visitor sees. Shout about
  // it at the very top. On the right host - and on localhost /
  // file:// previews - nothing shows and nothing changes.
  var SITE_ID = 'apparel';
  var SITE_LABEL = 'APPAREL';
  var OTHER_LABEL = 'MENU';
  var OTHER_HOST = 'us-pack-service.uspackservicela.workers.dev';
  (function () {
    var h = location.hostname || '';
    if (!h || h === 'localhost' || h === '127.0.0.1' || location.protocol === 'file:') return;
    if (h !== OTHER_HOST) return;
    var bar = document.createElement('div');
    bar.id = 'tripwire-banner';
    bar.textContent = '⚠ These are the ' + SITE_LABEL + ' admin files on the ' + OTHER_LABEL +
      ' address — wrong repo. Nothing here will work right until the correct files are uploaded.';
    bar.style.cssText = 'background:#ff4d00;color:#fff;font:800 15px/1.45 Archivo,system-ui,sans-serif;' +
      'text-align:center;padding:12px 16px;position:sticky;top:0;z-index:99999;';
    if (document.body) document.body.insertBefore(bar, document.body.firstChild);
  })();

  // Pull-to-refresh for the installed (standalone) app: iOS gives no
  // swipe-down reload there, and the page's overscroll handling
  // suppresses the browser's own — so the gesture lives here. At the
  // very top of the page, a firm, mostly-vertical pull drags the
  // pill in; letting go past the threshold refreshes the DATA
  // (loadAll - the same loaders the page boots with) instead of
  // reloading the page, so an open draft is never at risk: the
  // draft lives in localStorage and the loaders re-apply it over
  // the fresh rows. If the data refresh ever throws, it falls back
  // to the old cache-busting reload. The gesture's direction is
  // decided from its first real movement: a sideways swipe is never
  // a pull, and pulls that start inside a fixed overlay (the
  // editor sheet, the draft bar) or a scrollable sub-area - a
  // vertical scroller, or a horizontal rail/gallery - are
  // ignored, so normal use is never hijacked.
  (function () {
    var THRESHOLD = 72;
    var startX = 0, startY = 0, pull = 0;
    var tracking = false, decided = false, vertical = false, refreshing = false;
    var pill = null;
    function ensurePill() {
      if (pill) return pill;
      pill = document.createElement('div');
      pill.className = 'ptr-pill';
      pill.textContent = 'Pull to refresh';
      document.body.appendChild(pill);
      return pill;
    }
    function inOverlay(el) {
      while (el && el !== document.body) {
        var s = window.getComputedStyle(el);
        if (s.position === 'fixed') return true;
        if ((s.overflowY === 'auto' || s.overflowY === 'scroll') &&
            el.scrollHeight > el.clientHeight) return true;
        if (s.overflowX === 'auto' || s.overflowX === 'scroll') return true;
        el = el.parentElement;
      }
      return false;
    }
    function showPill() {
      var p = ensurePill();
      var armed = pull >= THRESHOLD;
      p.textContent = armed ? 'Release to refresh' : 'Pull to refresh';
      p.classList.toggle('armed', armed);
      p.classList.add('show');
      p.style.transform = 'translate(-50%,' + Math.min(pull * 0.55, 58) + 'px)';
    }
    function hidePill() {
      if (!pill) return;
      pill.classList.remove('show', 'armed');
      pill.style.transform = '';
    }
    function doRefresh() {
      refreshing = true;
      var p = ensurePill();
      p.textContent = 'Refreshing\u2026';
      p.classList.add('show');
      p.classList.remove('armed');
      p.style.transform = 'translate(-50%,0)';
      setTimeout(function () {
        try {
          loadAll();
          say('Refreshed — pulled the latest from the site.');
        } catch (err) {
          location.replace(location.pathname + '?r=' + Date.now() + location.hash);
          return;
        }
        setTimeout(function () { hidePill(); refreshing = false; }, 700);
      }, 180);
    }
    document.addEventListener('touchstart', function (e) {
      if (refreshing) return;
      tracking = false; decided = false; vertical = false; pull = 0;
      if (window.scrollY > 0 || e.touches.length !== 1) return;
      if (window.__uspsDragActive) return;
      if (inOverlay(e.target)) return;
      var ap = document.getElementById('admin-panel');
      if (!ap || ap.classList.contains('hidden')) return;
      startX = e.touches[0].clientX; startY = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!tracking || e.touches.length !== 1) return;
      if (window.scrollY > 0) { tracking = false; hidePill(); return; }
      var dx = e.touches[0].clientX - startX;
      var dy = e.touches[0].clientY - startY;
      if (!decided) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        decided = true;
        vertical = dy > 0 && Math.abs(dy) > Math.abs(dx);
        if (!vertical) { tracking = false; return; }
      }
      pull = dy;
      if (pull <= 0) { hidePill(); return; }
      if (e.cancelable) e.preventDefault();
      showPill();
    }, { passive: false });
    document.addEventListener('touchend', function () {
      if (!tracking) return;
      tracking = false;
      if (window.__uspsDragActive) { pull = 0; hidePill(); return; }
      if (pull >= THRESHOLD) doRefresh();
      else hidePill();
      pull = 0;
    });
    document.addEventListener('touchcancel', function () {
      tracking = false; pull = 0; hidePill();
    });
  })();

  var cfg = window.USPS_CONFIG || {};
  var status = document.getElementById('status');
  function say(msg) { status.textContent = msg; }
  // The #status line sits at the very top of the panel - far above the
  // Save piece button on a phone, so a "Save failed" there is easy to
  // miss. Piece-save messages ALSO land in #item-save-msg, right under
  // the button, colored red on failure / green on success.
  var itemSaveMsg = document.getElementById('item-save-msg');
  function sayItem(msg, isErr) {
    say(msg);
    if (itemSaveMsg) {
      itemSaveMsg.textContent = msg;
      itemSaveMsg.className = 'save-msg ' + (isErr ? 'err' : 'ok');
    }
  }
  // ---------- session guard ----------
  // The database only lets a LOGGED-IN admin write; everyone else can
  // read but every save/upload is refused with "new row violates
  // row-level security policy". If this page sits open until the
  // login session dies, saves start failing exactly like that while
  // the pieces still load - it looks like the site "isn't updating".
  // So: before a save, confirm the session is alive (refreshing it
  // if we can), and translate any auth/RLS refusal into plain words.
  var SESSION_MSG = 'Your login session expired - log out and back in, then try again.';
  function isAuthError(err) {
    var m = (err && err.message) || '';
    return /row-level security|jwt|not authenticated|permission denied/i.test(m);
  }
  function ensureSession() {
    if (!db || !db.auth) return Promise.resolve(false);
    return db.auth.getSession().then(function (r) {
      if (r && r.data && r.data.session) return true;
      return db.auth.refreshSession().then(function (r2) {
        return !!(r2 && r2.data && r2.data.session);
      });
    }).catch(function () { return false; });
  }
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
  var editFocal = ''; // '' = automatic center; else "X% Y%" set in the editor
  var editClosetCat = ''; // '' = no Closet section; else one of CLOSET_SECTIONS
  var editCondition = ''; // '' = no grade; else a grade or a Custom typing
  var editConditionCustom = false; // true while the Custom chip is the picker

  // ---------- draft: preview before publish ----------
  // Piece changes (add / edit / delete / reorder, photos included)
  // no longer write to the live shop the moment they are saved.
  // They stage into a draft kept in localStorage on this phone -
  // the same phone runs the admin and the shop, and the shop has a
  // preview mode that reads this same draft. Publish pushes the
  // staged changes through the exact save paths this file always
  // used (storage uploads + apparel_items writes); Discard throws
  // the draft away and the shop never changed. Settings, hero,
  // tiles, calendar and the other text sections are NOT part of
  // the draft - they still save live, as before.
  // Draft shape: { upserts: {id: row}, inserts: [row...],
  // deletes: [id...], order: [id...] | null, uploads: [path...] }.
  // New pieces carry a temporary "draft-..." id until publish
  // gives them a real one. New photos/videos upload to storage
  // the moment they are added in the editor (upload-on-stage):
  // the draft stores only the resulting links, never the file
  // itself - a few full-size phone photos as data URLs used to
  // blow the localStorage quota and the save died with "draft
  // too big". An uploaded file is invisible on the shop until
  // Publish writes a row pointing at it. uploads[] tracks the
  // storage paths created while staging: Publish untracks them
  // (the rows reference them now); Discard deletes them
  // best-effort so orphans do not pile up. Drafts saved by the
  // old code may still carry data URLs in their rows - publish
  // still uploads those, exactly as before.
  var DRAFT_KEY = 'usps-apparel-draft-v1';
  function emptyDraft() { return { upserts: {}, inserts: [], deletes: [], order: null, uploads: [] }; }
  var draft = (function () {
    try {
      var d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (d && d.upserts && d.inserts && d.deletes) {
        if (!Array.isArray(d.uploads)) d.uploads = [];
        return d;
      }
    } catch (e) {}
    return emptyDraft();
  })();
  function saveDraft() {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); return true; }
    catch (e) { return false; } // quota: the draft is links + text only now, so this is a metadata edge case
  }
  function draftCount() {
    return draft.inserts.length + draft.deletes.length +
      Object.keys(draft.upserts).length + (draft.order ? 1 : 0);
  }
  function isDraftInsert(id) {
    return draft.inserts.some(function (r) { return String(r.id) === String(id); });
  }
  function findMerged(id) {
    return (window._items || []).filter(function (i) { return String(i.id) === String(id); })[0] || null;
  }
  // The list the admin works on: live rows with the draft laid
  // over them - upserts replace, deletes vanish, inserts append,
  // and a staged order rearranges the whole list.
  function mergedItems() {
    var del = {};
    draft.deletes.forEach(function (id) { del[String(id)] = true; });
    var out = [];
    (window._liveItems || []).forEach(function (it) {
      if (del[String(it.id)]) return;
      out.push(draft.upserts[String(it.id)] || it);
    });
    draft.inserts.forEach(function (r) { out.push(r); });
    if (draft.order) {
      var pos = {}, fb = {};
      draft.order.forEach(function (id, i) { pos[String(id)] = i; });
      out.forEach(function (it, i) { fb[String(it.id)] = i; });
      out.sort(function (a, b) {
        var pa = String(a.id) in pos ? pos[String(a.id)] : 100000 + fb[String(a.id)];
        var pb = String(b.id) in pos ? pos[String(b.id)] : 100000 + fb[String(b.id)];
        return pa - pb;
      });
    }
    return out;
  }
  function applyDraftToView() { window._items = mergedItems(); }
  function renderDraftBar() {
    var bar = document.getElementById('draft-bar');
    if (!bar) return;
    var n = draftCount();
    bar.classList.toggle('hidden', !n);
    if (n) document.getElementById('draft-status').textContent =
      'Draft: ' + n + (n === 1 ? ' change' : ' changes') + ' not live';
  }
  // True once the focal column exists on apparel_items (the
  // add-focal paste). Detected from the rows themselves: select *
  // only returns the key when the column is there. Until then a
  // piece simply carries no focal key on publish, so nothing breaks.
  function focalSupported() {
    return (window._liveItems || []).some(function (i) { return i && ('focal' in i); });
  }
  // Same idea for the hidden flag (the add-hidden paste): true
  // once the column exists on apparel_items. Until then a piece
  // carries hidden only when it is actually set - see prepRow.
  function hiddenSupported() {
    return (window._liveItems || []).some(function (i) { return i && ('hidden' in i); });
  }
  // Closet-name matching is apostrophe-proof, the same rule the
  // shop uses: a curly apostrophe or stray spaces in the category
  // name must still read as the closet.
  function normCatName(c) {
    return String(c == null ? '' : c).replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
  }
  function isClosetCat(c) {
    return normCatName(c) === "Sossa's Closet";
  }
  // Display name for the closet category: it renders as "Sossa's
  // Collection" wherever a person reads it (chips, list rows).
  // The stored category value does not change - labels only.
  function catDisplay(c) {
    return isClosetCat(c) ? "Sossa's Collection" : c;
  }
  // The closet page's own sections, and the same detect-from-the-
  // rows support test as focal/hidden for the closet_cat column
  // (the closet-cat paste). Until the column exists, a piece
  // carries closet_cat only when a section is actually picked -
  // see prepRow.
  var CLOSET_SECTIONS = ['Tops', 'Bottoms', 'Shoes', 'Accessories'];
  function closetCatSupported() {
    return (window._liveItems || []).some(function (i) { return i && ('closet_cat' in i); });
  }
  function canonClosetCat(v) {
    var raw = normCatName(v).toLowerCase();
    for (var i = 0; i < CLOSET_SECTIONS.length; i++) {
      if (CLOSET_SECTIONS[i].toLowerCase() === raw) return CLOSET_SECTIONS[i];
    }
    return '';
  }
  // The condition grades a Closet piece can carry (the
  // closet-condition paste adds the column). Three grades and
  // nothing else: no wear counts (a stated "worn 1x" goes
  // stale the moment the piece is worn or posted again, and
  // buyers doubt it) and no tag claims (his pieces carry brand
  // tags, never retail tags - a tag fact belongs in the
  // Details notes, never in the grade). Same detect-from-the-
  // rows support test as closet_cat.
  var CONDITION_GRADES = ['New', 'Excellent', 'Worn'];
  function conditionSupported() {
    return (window._liveItems || []).some(function (i) { return i && ('condition' in i); });
  }
  function isConditionGrade(v) {
    return CONDITION_GRADES.indexOf(v) !== -1;
  }
  // ---------- column probes (conditional paste notes) ----------
  // The editor's focal/hidden paste notes only earn their place
  // while a column is genuinely missing. At load, probe each one
  // with a limit-1 select of just that column: PostgREST answers
  // with an error when the column is not there, and only then
  // does the matching note show. A probe that fails outright
  // (offline) proves nothing, so the note keeps its state.
  // Publish keeps its own row-based gating either way.
  function probeColumn(col, noteId) {
    var note = document.getElementById(noteId);
    if (!note || !db) return;
    try {
      var q = db.from('apparel_items').select(col);
      if (q && typeof q.limit === 'function') q = q.limit(1);
      q.then(function (r) {
        note.classList.toggle('hidden', !r.error);
      }, function () { /* probe failed: leave the note as it is */ });
    } catch (e) { /* same */ }
  }
  function probeColumns() {
    probeColumn('focal', 'focal-paste-note');
    probeColumn('hidden', 'hidden-paste-note');
    probeColumn('closet_cat', 'closet-cat-paste-note');
    probeColumn('condition', 'condition-paste-note');
  }
  function fileToDataURL(f) {
    return new Promise(function (res) {
      var r = new FileReader();
      r.onload = function () { res(r.result); };
      r.onerror = function () { res(null); };
      r.readAsDataURL(f);
    });
  }
  function dataUrlToBlob(u) {
    var parts = String(u).split(',');
    var mime = (parts[0].match(/:(.*?);/) || [])[1] || 'application/octet-stream';
    var bin = atob(parts[1] || '');
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }
  function extForMime(mime) {
    return { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
      'image/gif': 'gif', 'video/mp4': 'mp4', 'video/quicktime': 'mov',
      'video/webm': 'webm' }[mime] || 'bin';
  }

  // ---------- upload-on-stage ----------
  // A photo or video picked in the editor uploads to storage
  // right away, under the same items/ path publish always used;
  // only its link rides in the draft. Before the upload, images
  // are lightly prepared: capped at 2048px on the long edge so a
  // full-size phone photo does not crawl up on mobile data.
  // Re-encoding only happens when a resize is needed - JPEG at
  // quality 0.87, PNG stays PNG (transparency survives), GIF and
  // anything the browser cannot decode (e.g. HEIC in some
  // browsers) uploads exactly as picked. Videos upload as-is.
  function prepMediaFile(f) {
    var isImg = !!(f && f.type && f.type.indexOf('image/') === 0);
    if (!isImg || f.type === 'image/gif') return Promise.resolve(f);
    return new Promise(function (resolve) {
      var settled = false;
      function fin(b) { if (!settled) { settled = true; resolve(b || f); } }
      var url = null;
      try {
        if (typeof Image === 'undefined' || !URL.createObjectURL) return fin(f);
        url = URL.createObjectURL(f);
        var img = new Image();
        img.onload = function () {
          try {
            var w = img.naturalWidth || img.width || 0;
            var h = img.naturalHeight || img.height || 0;
            if (url) URL.revokeObjectURL(url);
            if (!w || !h) return fin(f);
            var scale = Math.min(1, 2048 / Math.max(w, h));
            if (scale >= 1) return fin(f); // small enough: upload untouched
            var cv = document.createElement('canvas');
            cv.width = Math.round(w * scale);
            cv.height = Math.round(h * scale);
            var cx = cv.getContext && cv.getContext('2d');
            if (!cx || !cv.toBlob) return fin(f);
            cx.drawImage(img, 0, 0, cv.width, cv.height);
            var type = f.type === 'image/png' ? 'image/png' : 'image/jpeg';
            cv.toBlob(function (b) { fin(b); }, type, type === 'image/jpeg' ? 0.87 : undefined);
          } catch (e) { fin(f); }
        };
        img.onerror = function () {
          if (url) { try { URL.revokeObjectURL(url); } catch (e) {} }
          fin(f);
        };
        img.src = url;
      } catch (e) { fin(f); }
    });
  }
  // Uploads one picked file to storage NOW and resolves with
  // { t, u, path } - the media entry plus its storage path.
  // Rejects on any failure; nothing falls back to a data URL.
  function uploadStagedFile(f) {
    return ensureSession().then(function (ok) {
      if (!ok) throw new Error(SESSION_MSG);
      return prepMediaFile(f).then(function (blob) {
        var mime = (blob && blob.type) || f.type || '';
        var path = 'items/' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '.' + extForMime(mime);
        return db.storage.from('apparel-photos').upload(path, blob).then(function (r) {
          if (r.error) throw r.error;
          return {
            t: f.type.indexOf('video') === 0 ? 'vid' : 'img',
            u: db.storage.from('apparel-photos').getPublicUrl(path).data.publicUrl,
            path: path
          };
        });
      });
    });
  }
  function trackStagedUpload(path) {
    if (!path || draft.uploads.indexOf(path) !== -1) return;
    draft.uploads.push(path);
    saveDraft();
  }
  function untrackStagedUploads(paths) {
    if (!paths || !paths.length) return;
    draft.uploads = draft.uploads.filter(function (p) { return paths.indexOf(p) === -1; });
  }
  // Best-effort storage cleanup for files a draft staged but
  // never published. A failed delete never blocks anything -
  // the file just stays in the bucket, unreferenced.
  function deleteStagedUploads(paths) {
    if (!paths || !paths.length || !db || !db.storage) return;
    try {
      var sb = db.storage.from('apparel-photos');
      if (sb && typeof sb.remove === 'function') {
        Promise.resolve(sb.remove(paths.slice())).catch(function () {});
      }
    } catch (e) { /* best effort */ }
  }
  function uploadErrorText(err) {
    if (err && err.message === SESSION_MSG) return SESSION_MSG;
    if (isAuthError(err)) return SESSION_MSG;
    return 'That file could not be uploaded — check your connection, then pick it again. Nothing was added.';
  }

  // ---------- publish / discard / preview ----------
  var publishing = false;
  function publishDraft() {
    if (publishing || !draftCount()) return;
    publishing = true;
    say('Checking your login...');
    ensureSession().then(function (ok) {
      if (!ok) { publishing = false; say(SESSION_MSG); return; }
      say('Publishing your draft...');
      var idMap = {};       // temporary draft id -> real id, for the order pass
      var uploadCache = {}; // the same data URL can sit in media AND a color row - upload it once
      function uploadDataUrl(u) {
        if (!uploadCache[u]) {
          uploadCache[u] = Promise.resolve().then(function () {
            var blob = dataUrlToBlob(u);
            var path = 'items/' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '.' + extForMime(blob.type);
            return db.storage.from('apparel-photos').upload(path, blob).then(function (r) {
              if (r.error) throw r.error;
              return db.storage.from('apparel-photos').getPublicUrl(path).data.publicUrl;
            });
          });
        }
        return uploadCache[u];
      }
      // A staged row with every data: photo swapped for its
      // uploaded storage link - the same links the old save wrote.
      function resolveMedia(row) {
        var out = JSON.parse(JSON.stringify(row));
        var jobs = [];
        (out.media || []).forEach(function (m) {
          if (m.u && m.u.indexOf('data:') === 0) {
            jobs.push(uploadDataUrl(m.u).then(function (url) { m.u = url; }));
          }
        });
        (out.variants || []).forEach(function (v) {
          if (v.image && v.image.indexOf('data:') === 0) {
            jobs.push(uploadDataUrl(v.image).then(function (url) { v.image = url; }));
          }
          (v.images || []).forEach(function (u, j) {
            if (u && u.indexOf('data:') === 0) {
              jobs.push(uploadDataUrl(u).then(function (url) { v.images[j] = url; }));
            }
          });
        });
        return Promise.all(jobs).then(function () {
          // image stays the first shot, whatever the uploads did.
          (out.variants || []).forEach(function (v) {
            if (v.images && v.images.length) v.image = v.images[0];
          });
          return out;
        });
      }
      function prepRow(row, keepSort) {
        var r = {};
        Object.keys(row).forEach(function (k) { if (k !== 'id') r[k] = row[k]; });
        if (!keepSort) delete r.sort;
        // No focal column yet and nothing to set: leave the key
        // off entirely so the write cannot fail on it. A focal
        // that IS set goes in - and if the column is missing the
        // write errors and the message below names the paste.
        if (r.focal == null && !focalSupported()) delete r.focal;
        // Same pattern for hidden: an unset flag is left off the
        // write entirely until the column exists, so nothing
        // breaks; a flag that IS set goes in, and if the column
        // is missing the write errors and the message below
        // names the add-hidden paste.
        if (!hiddenSupported() && !r.hidden) delete r.hidden;
        // And for closet_cat: only closet pieces carry the key
        // at all (see the editor save); an unset section is left
        // off the write until the column exists, and a section
        // that IS picked goes in - if the column is missing the
        // write errors and the message below names the
        // closet-cat paste.
        if (r.closet_cat == null && !closetCatSupported()) delete r.closet_cat;
        // And for condition: only closet pieces carry the key
        // at all (see the editor save); an unset grade is left
        // off the write until the column exists, and a grade
        // that IS picked goes in - if the column is missing
        // the write errors and the message below names the
        // closet-condition paste.
        if (r.condition == null && !conditionSupported()) delete r.condition;
        return r;
      }
      // Each staged change is struck off the draft the moment it
      // lands, so if a later step fails, Publish again only
      // retries what is left - nothing is ever written twice.
      var chain = Promise.resolve();
      draft.inserts.slice().forEach(function (row) {
        chain = chain.then(function () {
          return resolveMedia(row).then(function (resolved) {
            return db.from('apparel_items').insert(prepRow(resolved, true)).select('id').then(function (res) {
              if (res.error) throw res.error;
              if (res.data && res.data[0]) idMap[String(row.id)] = res.data[0].id;
              draft.inserts = draft.inserts.filter(function (r) { return r !== row; });
              saveDraft();
            });
          });
        });
      });
      Object.keys(draft.upserts).forEach(function (key) {
        var row = draft.upserts[key];
        chain = chain.then(function () {
          return resolveMedia(row).then(function (resolved) {
            return db.from('apparel_items').update(prepRow(resolved, false)).eq('id', row.id).then(function (res) {
              if (res.error) throw res.error;
              delete draft.upserts[key];
              saveDraft();
            });
          });
        });
      });
      draft.deletes.slice().forEach(function (id) {
        chain = chain.then(function () {
          return db.from('apparel_items').delete().eq('id', id).then(function (res) {
            if (res.error) throw res.error;
            draft.deletes = draft.deletes.filter(function (x) { return String(x) !== String(id); });
            saveDraft();
          });
        });
      });
      chain = chain.then(function () {
        if (!draft.order) return;
        var gone = {};
        draft.deletes.forEach(function (id) { gone[String(id)] = true; });
        var finalIds = draft.order
          .map(function (id) { return idMap[String(id)] || id; })
          .filter(function (id) { return !gone[String(id)]; });
        return Promise.all(finalIds.map(function (id, idx) {
          return db.from('apparel_items').update({ sort: (idx + 1) * 10 }).eq('id', id)
            .then(function (res) { if (res.error) throw res.error; });
        })).then(function () { draft.order = null; saveDraft(); });
      });
      chain.then(function () {
        publishing = false;
        // The staged uploads are referenced by the live rows
        // now - resetting the draft untracks them, nothing is
        // deleted.
        draft = emptyDraft();
        try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
        renderDraftBar();
        say('Published — your changes are live on the shop now.');
        loadItems();
      }, function (err) {
        publishing = false;
        var msg = (err && err.message) || 'unknown error';
        if (/focal/i.test(msg)) msg += ' — run the add-focal paste once (SQL Editor, paste add-focal.txt, Run), then tap Publish again.';
        if (/hidden/i.test(msg)) msg += ' — run the add-hidden paste once (SQL Editor, paste add-hidden.txt, Run), then tap Publish again.';
        if (/closet_cat/i.test(msg)) msg += ' — run the closet-cat paste once (SQL Editor, paste closet-cat.txt, Run), then tap Publish again.';
        if (/condition/i.test(msg)) msg += ' — run the closet-condition paste once (SQL Editor, paste closet-condition.txt, Run), then tap Publish again.';
        say('Publish hit a problem: ' + msg + ' — your draft is still saved, nothing was discarded.');
        renderDraftBar();
      });
    });
  }
  document.getElementById('draft-publish').addEventListener('click', publishDraft);
  document.getElementById('draft-preview').addEventListener('click', function () {
    window.open('index.html?preview=1', '_blank');
  });
  document.getElementById('draft-discard').addEventListener('click', function () {
    if (!armDelete(this, 'draft-discard', 'Tap again to throw the draft away')) return;
    // Files this draft uploaded while staging are referenced by
    // nothing once the draft is gone - delete them best-effort
    // so the bucket does not fill with orphans. Never blocks.
    var staged = (draft.uploads || []).slice();
    draft = emptyDraft();
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
    deleteStagedUploads(staged);
    applyDraftToView();
    renderItems();
    renderDraftBar();
    say('Draft discarded — the live shop never changed.');
  });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function showAdmin(on) {
    document.getElementById('login-panel').classList.toggle('hidden', on);
    document.getElementById('admin-panel').classList.toggle('hidden', !on);
  }
  // ---------- drag to reorder ----------
  // Pointer-based dragging, so it works with a finger on the phone
  // as well as a mouse: press the drag handle (or the photo
  // thumbnail itself), drag, let go. The list re-sorts live under
  // the pointer; onDone fires once on release with the container
  // already in its new order. axis 'y' is for full-width rows,
  // 'grid' for wrapped thumbnails. While a drag runs it sets
  // window.__uspsDragActive so the pull-to-refresh above stands down.
  // The handle/thumb CSS carries touch-action:none, and the pointer
  // is captured on press (setPointerCapture) so iOS Safari keeps
  // streaming moves to the drag instead of taking the gesture back
  // for scrolling mid-drag.
  function makeDraggable(container, itemSel, handleSel, axis, onDone) {
    if (!container) return;
    container.addEventListener('pointerdown', function (e) {
      if (e.isPrimary === false) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!e.target.closest) return;
      var el = e.target.closest(itemSel);
      if (!el || el.parentElement !== container) return;
      if (handleSel) {
        if (!e.target.closest(handleSel)) return;
      } else if (e.target.closest('button')) {
        return; // buttons inside a draggable (the photo x) keep their tap
      }
      e.preventDefault();
      var pid = e.pointerId;
      var startX = e.clientX, startY = e.clientY;
      var startLX = el.offsetLeft, startLY = el.offsetTop;
      var moved = false;
      window.__uspsDragActive = true;
      // Pin the pointer to the handle (or the thumbnail itself) so
      // the move/up stream keeps arriving even when the finger
      // slides off the element — without capture, iOS Safari can
      // hand the gesture back to the page and the drag just stops.
      var capEl = handleSel ? e.target.closest(handleSel) : el;
      if (capEl && capEl.setPointerCapture) {
        try { capEl.setPointerCapture(pid); } catch (err) { /* no capture: the document listeners below still carry the drag */ }
      }
      el.classList.add('dragging');
      el.style.position = 'relative';
      el.style.zIndex = '6';
      el.style.pointerEvents = 'none';
      function paint(ev) {
        el.style.transform = 'translate(' +
          ((ev.clientX - startX) - (el.offsetLeft - startLX)) + 'px,' +
          ((ev.clientY - startY) - (el.offsetTop - startLY)) + 'px)';
      }
      function onMove(ev) {
        if (ev.pointerId !== pid) return;
        if (Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) > 4) moved = true;
        paint(ev);
        if (ev.clientY < 80) window.scrollBy(0, -12);
        else if (ev.clientY > window.innerHeight - 80) window.scrollBy(0, 12);
        var t = document.elementFromPoint(ev.clientX, ev.clientY);
        var over = (t && t.closest) ? t.closest(itemSel) : null;
        if (!over || over === el || over.parentElement !== container) return;
        var r = over.getBoundingClientRect();
        var before;
        if (axis === 'y') before = ev.clientY < r.top + r.height / 2;
        else if (ev.clientY < r.top) before = true;
        else if (ev.clientY > r.bottom) before = false;
        else before = ev.clientX < r.left + r.width / 2;
        if (before) container.insertBefore(el, over);
        else container.insertBefore(el, over.nextSibling);
        paint(ev);
      }
      function onUp(ev) {
        if (ev.pointerId !== pid) return;
        if (capEl && capEl.releasePointerCapture) {
          try { capEl.releasePointerCapture(pid); } catch (err) { /* capture already released on pointerup */ }
        }
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointercancel', onUp);
        window.__uspsDragActive = false;
        el.classList.remove('dragging');
        el.style.transform = '';
        el.style.position = '';
        el.style.zIndex = '';
        el.style.pointerEvents = '';
        if (moved && typeof onDone === 'function') onDone(container);
      }
      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
      document.addEventListener('pointercancel', onUp);
    });
  }
  // ---------- two-tap delete confirm ----------
  // First tap arms a delete button for 3 seconds; only a second tap
  // while it is armed actually deletes. No browser confirm dialogs,
  // so a stray tap mid-scroll can never delete anything.
  var armTimers = {};
  function armDelete(btn, key, armText) {
    if (!btn) return true;
    if (btn.getAttribute('data-armed') === '1') {
      btn.removeAttribute('data-armed');
      btn.classList.remove('armed');
      if (armTimers[key]) { clearTimeout(armTimers[key]); delete armTimers[key]; }
      return true;
    }
    btn.setAttribute('data-armed', '1');
    if (!btn.getAttribute('data-orig-text')) btn.setAttribute('data-orig-text', btn.textContent);
    btn.textContent = armText || 'TAP AGAIN TO CONFIRM DELETE';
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
  // ---------- top-level tabs ----------
  // Pieces / Site / Messages / Email list: one tap switches the
  // whole view instead of one endless scroll. The dashboard
  // cells below jump through the same switcher.
  function showTab(name) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-tab-panel]'), function (p) {
      p.classList.toggle('hidden', p.getAttribute('data-tab-panel') !== name);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.tab-btn[data-tab]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === name);
    });
    // Landing on Messages, the Email list or Order taps opens its
    // section - there is nothing else on those tabs to look at.
    if (name === 'messages' || name === 'emails' || name === 'orders') {
      var sec = document.querySelector('.admin-sec[data-sec="' + name + '"]');
      if (sec) setSecOpen(sec, true);
    }
  }
  Array.prototype.forEach.call(document.querySelectorAll('.tab-btn[data-tab]'), function (b) {
    b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
  });

  Array.prototype.forEach.call(document.querySelectorAll('.dash-cell[data-goto]'), function (cell) {
    function go() {
      var h = document.getElementById(cell.getAttribute('data-goto'));
      if (!h) return;
      var panel = h.closest ? h.closest('[data-tab-panel]') : null;
      if (panel) showTab(panel.getAttribute('data-tab-panel'));
      openSectionFor(h);
      h.scrollIntoView({ behavior: 'smooth', block: 'start' });
      flashSection(h);
    }
    cell.addEventListener('click', go);
    cell.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    });
  });

  function loadAll() { loadCats(); loadItems(); loadMessages(); loadEmails(); loadSettings(); loadOrders(); probeColumns(); }

  function loadCats() {
    return db.from('apparel_categories').select('*').order('sort').then(function (r) {
      if (r.data && r.data.length) CATS = r.data.map(function (c) { return c.name; });
      setDash('dash-cats', CATS.length);
      document.getElementById('item-category').innerHTML = CATS.map(function (c) {
        return '<option value="' + esc(c) + '">' + esc(catDisplay(c)) + '</option>';
      }).join('');
      renderCatChips();
      if (typeof renderItems === 'function' && window._items) renderItems();
    });
  }

  // ---------- category chips (piece editor) ----------
  // Categories are picked by tapping a chip, not from a dropdown.
  // The hidden select underneath stays the single source the save
  // path reads, so nothing about how a piece is stored changes.
  function renderCatChips() {
    var box = document.getElementById('item-cat-chips');
    if (!box) return;
    var sel = document.getElementById('item-category');
    var cur = sel ? sel.value : '';
    if (!cur && CATS.length) cur = CATS[0];
    box.innerHTML = CATS.map(function (c) {
      return '<button type="button" class="chip' + (c === cur ? ' on' : '') +
        '" data-cat="' + esc(c) + '">' + esc(catDisplay(c)) + '</button>';
    }).join('');
    renderClosetSection();
    renderCondition();
  }
  // ---------- closet section (piece editor) ----------
  // Only a Sossa's Closet piece has a section on the Closet
  // page, so the picker exists only while the picked category
  // is the closet (apostrophe-proof, like the shop). The choice
  // rides the staged row as closet_cat through the draft and
  // publish, gated like focal/hidden until the column exists.
  function renderClosetSection() {
    var group = document.getElementById('closet-cat-group');
    if (!group) return;
    var sel = document.getElementById('item-category');
    var closet = isClosetCat(sel ? sel.value : '');
    group.classList.toggle('hidden', !closet);
    if (!closet) return;
    var box = document.getElementById('item-closet-chips');
    if (!box) return;
    box.innerHTML = [''].concat(CLOSET_SECTIONS).map(function (s) {
      return '<button type="button" class="chip' + (editClosetCat === s ? ' on' : '') +
        '" data-ccat="' + esc(s) + '">' + esc(s || 'None') + '</button>';
    }).join('');
  }
  document.getElementById('item-closet-chips').addEventListener('click', function (e) {
    var chip = e.target.closest ? e.target.closest('[data-ccat]') : null;
    if (!chip) return;
    editClosetCat = chip.getAttribute('data-ccat') || '';
    renderClosetSection();
  });
  // ---------- condition grade (piece editor) ----------
  // A Closet piece's condition is a grade picked from bubbles,
  // not a sentence typed into Details: grades stay true (a
  // wear count decays the moment the piece is worn or posted
  // again), and the picked grade shows on the shop as a filled
  // bubble in a Condition row next to Color and Size. Only a
  // closet piece shows the picker, like the Closet section
  // above. Custom is the escape hatch for a wording the three
  // grades do not cover - it stores exactly what he types, so
  // nothing he writes is ever trapped.
  function renderCondition() {
    var group = document.getElementById('condition-group');
    if (!group) return;
    var sel = document.getElementById('item-category');
    var closet = isClosetCat(sel ? sel.value : '');
    group.classList.toggle('hidden', !closet);
    if (!closet) return;
    var box = document.getElementById('item-condition-chips');
    if (!box) return;
    box.innerHTML = [''].concat(CONDITION_GRADES).map(function (g) {
      var on = !editConditionCustom && editCondition === g;
      return '<button type="button" class="chip' + (on ? ' on' : '') +
        '" data-cond="' + esc(g) + '">' + esc(g || 'None') + '</button>';
    }).join('') + '<button type="button" class="chip' + (editConditionCustom ? ' on' : '') +
      '" data-cond="__custom">Custom</button>';
    var inp = document.getElementById('item-condition-custom');
    if (inp) {
      inp.classList.toggle('hidden', !editConditionCustom);
      if (editConditionCustom && inp.value !== editCondition) inp.value = editCondition;
    }
  }
  document.getElementById('item-condition-chips').addEventListener('click', function (e) {
    var chip = e.target.closest ? e.target.closest('[data-cond]') : null;
    if (!chip) return;
    var v = chip.getAttribute('data-cond') || '';
    if (v === '__custom') {
      editConditionCustom = true;
      if (isConditionGrade(editCondition)) editCondition = '';
      renderCondition();
      var inp = document.getElementById('item-condition-custom');
      if (inp) inp.focus();
      return;
    }
    editConditionCustom = false;
    editCondition = v;
    renderCondition();
  });
  document.getElementById('item-condition-custom').addEventListener('input', function () {
    editCondition = this.value;
  });
  document.getElementById('item-cat-chips').addEventListener('click', function (e) {
    var chip = e.target.closest ? e.target.closest('[data-cat]') : null;
    if (!chip) return;
    document.getElementById('item-category').value = chip.getAttribute('data-cat');
    renderCatChips();
  });

  // ---------- media picker ----------
  function renderThumbs() {
    document.getElementById('media-current').innerHTML = editMedia.map(function (m, i) {
      var inner = m.t === 'vid'
        ? '<video src="' + esc(m.u) + '" muted playsinline></video>'
        : '<img src="' + esc(m.u) + '" alt="">';
      return '<span class="thumb">' + inner + (i === 0 ? '<span class="thumb-tag">COVER</span>' : '') +
        '<button type="button" data-rm="' + i + '" aria-label="Remove">&times;</button></span>';
    }).join('');
    // The color editor's photo pickers list these photos - keep
    // them in step whenever the piece's photos change.
    if (typeof renderVariantRows === 'function') renderVariantRows();
    // The photo-center editor follows the cover photo.
    if (typeof renderFocal === 'function') renderFocal();
  }
  document.getElementById('media-current').addEventListener('click', function (e) {
    var rm = e.target.getAttribute('data-rm');
    if (rm === null) return;
    editMedia.splice(parseInt(rm, 10), 1);
    renderThumbs();
  });
  // Drag a thumbnail to reorder the piece's photos; the first one
  // is the cover. The new order lands in editMedia and is written
  // when the piece is saved, exactly as picked order was before.
  makeDraggable(document.getElementById('media-current'), '.thumb', null, 'grid', function (container) {
    var old = editMedia.slice();
    var order = Array.prototype.map.call(container.querySelectorAll('.thumb'), function (th) {
      var btn = th.querySelector('[data-rm]');
      return btn ? parseInt(btn.getAttribute('data-rm'), 10) : -1;
    });
    if (order.length !== old.length || order.indexOf(-1) !== -1) { renderThumbs(); return; }
    editMedia = order.map(function (n) { return old[n]; });
    renderThumbs();
    say('Photo order set — the first photo is the cover. Save the piece to stage it in your draft.');
  });

  // ---------- item colors (variants) ----------
  // The storefront reads item.variants as [{label, image, images}, ...]:
  // one listing per design, the colors are options inside it. Each
  // color carries as many shots as the owner gives it (images);
  // image stays the first shot, which is the shop-grid cover when
  // the color is first. This editor is where colors are written -
  // before it existed they could only be set by a SQL paste, and
  // saving a piece here simply left them untouched.
  // A color's shots are plain links, the same kind the storefront
  // puts in an <img src>: the piece's own photos (picked from the
  // list, which is fed by the Photos picker above), pasted links,
  // or new photos uploaded from the color row itself - those
  // uploads also join the piece's photos.
  var editVariants = [];
  function shotsOfRow(x) {
    var out = [];
    var list = (x && Array.isArray(x.images)) ? x.images : [];
    list.forEach(function (u) {
      u = String(u || '').trim();
      if (u && out.indexOf(u) === -1) out.push(u);
    });
    if (!out.length && x && x.image) out.push(String(x.image).trim());
    return out;
  }
  function variantsFromItem(item) {
    var v = (item && item.variants) || [];
    if (!Array.isArray(v)) return [];
    return v.map(function (x) {
      var shots = shotsOfRow(x);
      return { label: (x && x.label) || '', image: shots[0] || '', images: shots };
    });
  }
  // Rows become the saved variants: order is kept (first row is the
  // cover), names and links are trimmed, and a row missing either
  // its name or all its shots is skipped - the storefront would
  // ignore it anyway. No complete rows = variants [], and the piece
  // shows with no color picker.
  function collectVariants(rows) {
    var out = [];
    (rows || []).forEach(function (r) {
      var label = String((r && r.label) || '').trim();
      var shots = shotsOfRow(r);
      if (label && shots.length) out.push({ label: label, image: shots[0], images: shots });
    });
    return out;
  }
  // Add a shot to a color row (never twice) and keep image synced
  // to the first shot.
  function addShot(idx, url) {
    var v = editVariants[idx];
    if (!v || !url) return;
    v.images = shotsOfRow(v);
    if (v.images.indexOf(url) === -1) v.images.push(url);
    v.image = v.images[0] || '';
  }
  function variantPhotoOptions() {
    var seen = {};
    var opts = ['<option value="">- pick a photo to add -</option>'];
    editMedia.forEach(function (m, i) {
      if (m.t !== 'img' || !m.u || seen[m.u]) return;
      seen[m.u] = true;
      opts.push('<option value="' + esc(m.u) + '">' +
        'Photo ' + (i + 1) + ' - ' + esc(m.u.split('/').pop()) + '</option>');
    });
    return opts.join('');
  }
  function renderVariantRows() {
    var box = document.getElementById('variant-rows');
    if (!box) return;
    box.innerHTML = editVariants.map(function (v, i) {
      var shots = shotsOfRow(v);
      var thumb = shots.length
        ? '<a class="card-thumb" href="' + esc(shots[0]) + '" target="_blank" rel="noopener">' +
          '<img class="edit-thumb-lg" src="' + esc(shots[0]) + '" alt=""></a>'
        : '<div class="edit-thumb-lg thumb-empty">No photo yet</div>';
      var strip = shots.length
        ? '<div class="var-shots">' + shots.map(function (u, j) {
            return '<span class="var-shot"><img src="' + esc(u) + '" alt="">' +
              (j === 0 ? '<span class="var-shot-tag">COVER</span>' : '') +
              '<button type="button" class="var-shot-x" data-var-shot-del="' + i + ':' + j + '" aria-label="Remove this shot">&times;</button></span>';
          }).join('') + '</div>'
        : '';
      return '<div class="edit-card var-card">' + thumb +
        '<div class="card-fields">' +
        '<p class="tile-source">Color ' + (i + 1) + (i === 0 ? ' - first color, its first shot is the shop cover' : '') + '</p>' +
        '<label>Color name</label>' +
        '<input type="text" data-var-label="' + i + '" value="' + esc(v.label) + '" placeholder="Color name - e.g. Rust">' +
        '<label>Shots for this color - add as many as you want; shoppers swipe through them</label>' +
        strip +
        '<label>Add one of this piece\'s photos</label>' +
        '<select data-var-pick="' + i + '">' + variantPhotoOptions() + '</select>' +
        '<label>Or paste a photo link to add</label>' +
        '<input type="text" data-var-image="' + i + '" value="" placeholder="Photo link - adding fills the shots above">' +
        '<input type="file" accept="image/*" data-var-file="' + i + '">' +
        '<button type="button" class="btn btn-line card-btn" data-var-upload="' + i + '">Upload + add this photo</button>' +
        '<button type="button" class="btn btn-danger card-btn" data-var-del="' + i + '">Remove this color</button>' +
        '</div></div>';
    }).join('') || '<p class="note">No colors - this piece shows as a single color.</p>';
  }
  document.getElementById('variant-rows').addEventListener('input', function (e) {
    var li = e.target.getAttribute('data-var-label');
    if (li !== null) editVariants[parseInt(li, 10)].label = e.target.value;
  });
  document.getElementById('variant-rows').addEventListener('change', function (e) {
    var pi = e.target.getAttribute('data-var-pick');
    if (pi !== null) {
      if (e.target.value) {
        addShot(parseInt(pi, 10), e.target.value);
        renderVariantRows();
      }
      return;
    }
    var ii = e.target.getAttribute('data-var-image');
    if (ii !== null) {
      var url = String(e.target.value || '').trim();
      if (url) {
        addShot(parseInt(ii, 10), url);
        renderVariantRows();
      }
    }
  });
  document.getElementById('variant-rows').addEventListener('click', function (e) {
    var up = e.target.getAttribute('data-var-upload');
    if (up !== null) {
      var idx = parseInt(up, 10);
      var card = e.target.closest('.var-card');
      var input = card ? card.querySelector('[data-var-file]') : null;
      if (!input || !input.files || !input.files.length) {
        say('Pick a photo for this color first, then tap Upload + add this photo.');
        return;
      }
      var f = input.files[0];
      var btn = e.target;
      btn.disabled = true;
      say('Uploading color photo...');
      // Upload-on-stage, like the piece's own photos: the file
      // goes to storage now and only its link rides in the
      // draft - never the photo itself as a data URL.
      uploadStagedFile(f).then(function (res) {
        btn.disabled = false;
        trackStagedUpload(res.path);
        addShot(idx, res.u);
        if (!editMedia.some(function (m) { return m.u === res.u; })) {
          editMedia.push({ t: 'img', u: res.u });
          renderThumbs();
        }
        renderVariantRows();
        say('Shot added to this color - it is also in the piece\'s photos above. It goes live when you publish the piece.');
      }, function (err) {
        btn.disabled = false;
        say(uploadErrorText(err));
      });
      return;
    }
    var shotDel = e.target.getAttribute('data-var-shot-del');
    if (shotDel !== null) {
      if (!armDelete(e.target, 'shot:' + shotDel, '×')) return;
      var parts = shotDel.split(':');
      var row = editVariants[parseInt(parts[0], 10)];
      if (row) {
        row.images = shotsOfRow(row);
        row.images.splice(parseInt(parts[1], 10), 1);
        row.image = row.images[0] || '';
      }
      renderVariantRows();
      return;
    }
    var del = e.target.getAttribute('data-var-del');
    if (del !== null) {
      if (!armDelete(e.target, 'var:' + del)) return;
      editVariants.splice(parseInt(del, 10), 1);
      renderVariantRows();
    }
  });
  document.getElementById('variant-add').addEventListener('click', function () {
    editVariants.push({ label: '', image: '', images: [] });
    renderVariantRows();
  });
  renderVariantRows();

  // ---------- photo center (focal) ----------
  // The shop crops every cover photo into a square. Where the
  // crop centers decides what survives it - a face near the top
  // of a tall photo needs the center high, not in the middle.
  // The owner taps the cover photo (or drags the two sliders) and
  // the point is stored on the piece as focal "X% Y%"; the shop's
  // card() uses it ahead of its built-in filename defaults.
  // Empty focal = automatic (the shop's defaults / dead center).
  function parseFocal(f) {
    var m = String(f || '').match(/(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%/);
    return m ? { x: parseFloat(m[1]), y: parseFloat(m[2]) } : null;
  }
  function renderFocal() {
    var box = document.getElementById('focal-box');
    if (!box) return;
    var note = document.getElementById('focal-nophoto');
    var cover = null;
    editMedia.forEach(function (m) { if (!cover && m.t === 'img') cover = m.u; });
    if (!cover) {
      box.classList.add('hidden');
      if (note) note.classList.remove('hidden');
      return;
    }
    box.classList.remove('hidden');
    if (note) note.classList.add('hidden');
    var img = document.getElementById('focal-img');
    if (img.getAttribute('src') !== cover) img.src = cover;
    img.style.objectPosition = editFocal || '50% 50%';
    var xy = parseFocal(editFocal);
    var dot = document.getElementById('focal-dot');
    dot.style.left = (xy ? xy.x : 50) + '%';
    dot.style.top = (xy ? xy.y : 50) + '%';
    document.getElementById('focal-x').value = xy ? xy.x : 50;
    document.getElementById('focal-y').value = xy ? xy.y : 50;
    document.getElementById('focal-state').textContent = editFocal
      ? 'Center set by you: ' + editFocal + ' — the shop crops the cover photo around this point.'
      : 'Automatic center right now. Tap the photo — or use the sliders — to choose where it centers.';
  }
  function setFocal(x, y) {
    x = Math.max(0, Math.min(100, Math.round(x)));
    y = Math.max(0, Math.min(100, Math.round(y)));
    editFocal = x + '% ' + y + '%';
    renderFocal();
  }
  document.getElementById('focal-frame').addEventListener('click', function (e) {
    var r = this.getBoundingClientRect();
    if (!r.width || !r.height) return;
    setFocal((e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100);
  });
  document.getElementById('focal-x').addEventListener('input', function () {
    var xy = parseFocal(editFocal);
    setFocal(parseInt(this.value, 10), xy ? xy.y : 50);
  });
  document.getElementById('focal-y').addEventListener('input', function () {
    var xy = parseFocal(editFocal);
    setFocal(xy ? xy.x : 50, parseInt(this.value, 10));
  });
  document.getElementById('focal-reset').addEventListener('click', function () {
    editFocal = '';
    renderFocal();
  });

  // ---------- items ----------
  function clearForm() {
    ['item-id', 'item-name', 'item-price', 'item-sizes', 'item-details'].forEach(function (id) {
      document.getElementById(id).value = '';
    });
    document.getElementById('item-new').checked = false;
    document.getElementById('item-sold').checked = false;
    document.getElementById('item-hidden').checked = false;
    document.getElementById('item-media').value = '';
    editMedia = [];
    editVariants = [];
    editFocal = '';
    editClosetCat = '';
    editCondition = '';
    editConditionCustom = false;
    renderThumbs();
    renderVariantRows();
    renderClosetSection();
    renderCondition();
  }
  document.getElementById('item-clear').addEventListener('click', clearForm);

  // A new piece goes at the end of its category: one step past the
  // highest sort already in that category, in the same 10, 20, 30...
  // spacing the reorder save uses.
  function nextSortFor(cat) {
    var max = 0;
    (window._items || []).forEach(function (i) {
      if ((i.category || '') === cat && typeof i.sort === 'number' && i.sort > max) max = i.sort;
    });
    return max + 10;
  }

  document.getElementById('item-save').addEventListener('click', function () {
    var btn = this;
    var name = document.getElementById('item-name').value.trim();
    if (!name) { sayItem('Give the piece a name first.', true); return; }
    btn.disabled = true;
    sayItem('Adding to your draft...');
    stageItemSave(btn, name);
  });

  // Saving a piece stages it in the draft - no piece row is
  // written until Publish. Picked photos/videos upload to
  // storage first (upload-on-stage) so the draft carries only
  // their links; the shop cannot see an uploaded file until
  // Publish writes the row that points at it. If an upload
  // fails, the files this save already uploaded are taken back
  // down and nothing is staged - never a data URL fallback.
  function stageItemSave(btn, name) {
    var picked = Array.prototype.slice.call(document.getElementById('item-media').files);
    var added = [];
    var batchPaths = [];
    var i = 0;
    function next() {
      if (i >= picked.length) { finishStage(); return; }
      var f = picked[i++];
      sayItem('Uploading photo ' + i + ' of ' + picked.length + '...');
      uploadStagedFile(f).then(function (res) {
        added.push({ t: res.t, u: res.u });
        batchPaths.push(res.path);
        trackStagedUpload(res.path);
        next();
      }, function (err) {
        untrackStagedUploads(batchPaths);
        saveDraft();
        deleteStagedUploads(batchPaths);
        btn.disabled = false;
        sayItem(uploadErrorText(err), true);
      });
    }
    function finishStage() {
      var row = {
        name: name,
        price: document.getElementById('item-price').value.trim(),
        category: document.getElementById('item-category').value,
        sizes: document.getElementById('item-sizes').value.trim(),
        details: document.getElementById('item-details').value.trim(),
        media: editMedia.concat(added),
        variants: collectVariants(editVariants),
        is_new: document.getElementById('item-new').checked,
        sold_out: document.getElementById('item-sold').checked,
        hidden: document.getElementById('item-hidden').checked,
        focal: editFocal || null
      };
      // Only a closet piece carries a Closet-page section or
      // a condition grade. Any other piece never writes the
      // closet_cat or condition keys at all.
      if (isClosetCat(row.category)) {
        row.closet_cat = editClosetCat || null;
        row.condition = String(editCondition || '').trim() || null;
      }
      // No sort in the row on purpose: ordering is set ONLY by
      // dragging / the move buttons in Your pieces. An edit leaves
      // the piece's saved sort untouched, and a brand-new piece is
      // appended at the end of its category below.
      var id = document.getElementById('item-id').value;
      if (id && isDraftInsert(id)) {
        // Re-saving a piece that only exists in the draft yet:
        // replace its staged row, keeping its id and place.
        draft.inserts = draft.inserts.map(function (r) {
          if (String(r.id) !== String(id)) return r;
          row.id = r.id;
          row.sort = r.sort;
          return row;
        });
      } else if (id) {
        var existing = findMerged(id);
        row.id = existing ? existing.id : id;
        draft.upserts[String(row.id)] = row;
      } else {
        row.id = 'draft-' + Date.now();
        row.sort = nextSortFor(row.category);
        draft.inserts.push(row);
        if (draft.order) draft.order.push(row.id);
      }
      btn.disabled = false;
      if (!saveDraft()) {
        sayItem('Your draft is too big to keep on this phone — photos and videos are heavy. Publish what you have, then add the rest.', true);
        return;
      }
      applyDraftToView();
      renderItems();
      renderDraftBar();
      sayItem('In your draft — "' + name + '" is NOT live yet. Preview it above, then Publish.');
      clearForm();
    }
    next();
  }

  // ---------- your pieces: filter, drag + button reorder ----------
  // The list can be narrowed to one category with the chips on top.
  // Reordering (drag the handle, or the up/down buttons) works on
  // what is visible: the visible pieces trade places among their
  // own slots in the full order, everything else stays put. A new
  // order renumbers the sort field 10, 20, 30... across the whole
  // list and saves itself — the storefront reads that same field.
  var itemFilter = 'All';
  var itemSearch = '';
  function visibleItems() {
    var items = window._items || [];
    return items.filter(function (i) {
      if (itemFilter !== 'All' && (i.category || '') !== itemFilter) return false;
      if (itemSearch && String(i.name || '').toLowerCase().indexOf(itemSearch) === -1) return false;
      return true;
    });
  }
  document.getElementById('items-search').addEventListener('input', function () {
    itemSearch = this.value.trim().toLowerCase();
    renderItems();
  });
  function renderFilterChips() {
    var box = document.getElementById('items-filter');
    if (!box) return;
    var items = window._items || [];
    box.innerHTML = ['All'].concat(CATS).map(function (c) {
      var n = c === 'All' ? items.length
        : items.filter(function (i) { return (i.category || '') === c; }).length;
      return '<button type="button" class="chip' + (itemFilter === c ? ' on' : '') +
        '" data-filter="' + esc(c) + '">' + esc(catDisplay(c)) + ' <span class="cnt">' + n + '</span></button>';
    }).join('');
  }
  function coverOf(i) {
    if (i.variants && i.variants.length && i.variants[0].image) return { t: 'img', u: i.variants[0].image };
    return (i.media || [])[0] || null;
  }
  function isStagedPiece(i) {
    return isDraftInsert(i.id) || !!draft.upserts[String(i.id)];
  }
  function renderItems() {
    renderFilterChips();
    var vis = visibleItems();
    var all = window._items || [];
    document.getElementById('items-list').innerHTML = vis.map(function (i, vi) {
      var cov = coverOf(i);
      var photo;
      if (cov && cov.t === 'vid') photo = '<video src="' + esc(cov.u) + '" muted playsinline></video>';
      else if (cov) photo = '<img src="' + esc(cov.u) + '" alt=""' + (i.focal ? ' style="object-position:' + esc(i.focal) + '"' : '') + '>';
      else photo = '<div class="pcard-nophoto">No photo yet</div>';
      var meta = esc(catDisplay(i.category || '')) + (i.is_new ? ' - NEW' : '') +
        ((i.variants && i.variants.length) ? ' - ' + i.variants.length + ' COLORS' : '');
      return '<div class="admin-item pcard' + (i.sold_out ? ' is-sold' : '') + (i.hidden ? ' is-hidden' : '') + '" data-row-id="' + i.id + '">' +
        '<div class="pcard-photo" data-edit="' + i.id + '" role="button" aria-label="Edit ' + esc(i.name) + '">' + photo +
        '<span class="drag-handle" data-drag-handle aria-label="Drag to reorder" title="Drag to reorder">&#10495;</span>' +
        (isStagedPiece(i) ? '<span class="pcard-pill">In draft</span>' : '') +
        (i.sold_out ? '<span class="pcard-tag">Sold out</span>' : '') +
        (i.hidden ? '<span class="pcard-tag tag-hidden">Hidden</span>' : '') +
        '</div>' +
        '<div class="pcard-main">' +
        '<div class="pcard-info"><strong class="pcard-name">' + esc(i.name) + '</strong>' +
        '<span class="pcard-price">' + esc(i.price || '') + '</span>' +
        '<span class="note">' + meta + '</span></div>' +
        '<button type="button" class="pcard-menubtn" data-menu-btn="' + i.id + '" aria-label="More actions for ' + esc(i.name) + '" aria-haspopup="true" aria-expanded="false">&#8226;&#8226;&#8226;</button>' +
        '<div class="pcard-menu" role="menu">' +
        '<button type="button" class="mbtn" data-edit="' + i.id + '">Edit</button>' +
        '<button type="button" class="mbtn" data-sold-toggle="' + i.id + '">Sold out: ' + (i.sold_out ? 'On' : 'Off') + '</button>' +
        '<button type="button" class="mbtn" data-hide-toggle="' + i.id + '">Hidden: ' + (i.hidden ? 'On' : 'Off') + '</button>' +
        '<button type="button" class="mbtn" data-dup="' + i.id + '">Duplicate</button>' +
        '<button type="button" class="mbtn" data-move-up="' + i.id + '"' + (vi === 0 ? ' disabled' : '') + '>Move up</button>' +
        '<button type="button" class="mbtn" data-move-down="' + i.id + '"' + (vi === vis.length - 1 ? ' disabled' : '') + '>Move down</button>' +
        '<button type="button" class="mbtn mbtn-danger" data-del="' + i.id + '">Delete</button>' +
        '</div>' +
        '</div></div>';
    }).join('') || ('<p class="note">' + (all.length
      ? (itemSearch
        ? 'No pieces match "' + esc(itemSearch) + '"' + (itemFilter !== 'All' ? ' in ' + esc(catDisplay(itemFilter)) : '') + '.'
        : 'Nothing in ' + esc(catDisplay(itemFilter)) + ' yet.')
      : 'No pieces yet - add your first one with the Add a piece button.') + '</p>');
  }
  function applyVisibleOrder(newVis) {
    var items = window._items || [];
    var inVis = {};
    newVis.forEach(function (i) { inVis[String(i.id)] = true; });
    var merged = [], k = 0;
    items.forEach(function (it) { merged.push(inVis[String(it.id)] ? newVis[k++] : it); });
    window._items = merged;
  }
  // Reordering stages into the draft like every other piece
  // change: the full new order is remembered, and Publish writes
  // the sort numbers (10, 20, 30...) through in one pass.
  function persistItemOrder() {
    var items = window._items || [];
    items.forEach(function (it, idx) { it.sort = (idx + 1) * 10; });
    draft.order = items.map(function (it) { return it.id; });
    if (!saveDraft()) {
      say('Your draft is too big to keep on this phone — publish what you have, then reorder.');
      return;
    }
    renderDraftBar();
    renderItems();
    say('New order is in your draft — Publish to make it live.');
  }
  function moveItem(id, dir) {
    var vis = visibleItems();
    var idx = -1;
    vis.forEach(function (i, k) { if (String(i.id) === String(id)) idx = k; });
    var j = idx + dir;
    if (idx < 0 || j < 0 || j >= vis.length) return;
    var tmp = vis[idx]; vis[idx] = vis[j]; vis[j] = tmp;
    applyVisibleOrder(vis);
    renderItems();
    persistItemOrder();
  }
  document.getElementById('items-filter').addEventListener('click', function (e) {
    var chip = e.target.closest ? e.target.closest('[data-filter]') : null;
    if (!chip) return;
    itemFilter = chip.getAttribute('data-filter');
    renderItems();
  });
  makeDraggable(document.getElementById('items-list'), '.admin-item', '.drag-handle', 'grid', function (container) {
    var byId = {};
    (window._items || []).forEach(function (i) { byId[String(i.id)] = i; });
    var newVis = Array.prototype.map.call(container.querySelectorAll('.admin-item'), function (row) {
      return byId[row.getAttribute('data-row-id')];
    }).filter(Boolean);
    if (newVis.length !== visibleItems().length) { renderItems(); return; }
    applyVisibleOrder(newVis);
    renderItems();
    persistItemOrder();
  });

  function loadItems() {
    db.from('apparel_items').select('*').order('sort').order('created_at').then(function (r) {
      var items = r.data || [];
      window._liveItems = items;
      applyDraftToView();
      setDash('dash-items', (window._items || []).length);
      renderItems();
      renderTileRows();
      renderDraftBar();
    });
  }
  // ---------- piece editor sheet ----------
  // The editor lives in a slide-over sheet: tapping a piece's
  // photo (or its Edit button) opens it filled; Add a piece
  // opens it cleared. Closing keeps whatever is typed, exactly
  // like the old always-on form did.
  function openEditor(it) {
    document.getElementById('sheet-title').textContent = it ? ('Editing: ' + (it.name || 'piece')) : 'Add a piece';
    document.getElementById('editor-sheet').classList.remove('sheet-closed');
    document.getElementById('sheet-scrim').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function closeEditor() {
    document.getElementById('editor-sheet').classList.add('sheet-closed');
    document.getElementById('sheet-scrim').classList.add('hidden');
    document.body.style.overflow = '';
  }
  document.getElementById('sheet-close').addEventListener('click', closeEditor);
  document.getElementById('sheet-scrim').addEventListener('click', closeEditor);
  document.getElementById('add-piece-btn').addEventListener('click', function () {
    clearForm();
    openEditor(null);
  });
  function fillAndOpenEditor(id) {
    var it = (window._items || []).filter(function (i) { return String(i.id) === String(id); })[0];
    if (!it) return;
    document.getElementById('item-id').value = it.id;
    document.getElementById('item-name').value = it.name || '';
    document.getElementById('item-price').value = it.price || '';
    document.getElementById('item-category').value = it.category || CATS[0];
    editClosetCat = canonClosetCat(it.closet_cat);
    editCondition = String(it.condition || '').trim();
    editConditionCustom = !!editCondition && !isConditionGrade(editCondition);
    renderCatChips();
    document.getElementById('item-sizes').value = it.sizes || '';
    document.getElementById('item-details').value = it.details || '';
    document.getElementById('item-new').checked = !!it.is_new;
    document.getElementById('item-sold').checked = !!it.sold_out;
    document.getElementById('item-hidden').checked = !!it.hidden;
    document.getElementById('item-media').value = '';
    editMedia = (it.media || []).slice();
    editVariants = variantsFromItem(it);
    editFocal = it.focal || '';
    renderThumbs();
    renderVariantRows();
    openEditor(it);
    say('Editing "' + it.name + '" - change anything, then Save piece to draft.');
  }

  // ---------- quick actions on the grid cards ----------
  // Sold out / Hidden flip straight from a card, no editor: the
  // flip stages into the draft like every other piece change.
  function rowFromItem(it) {
    var row = {};
    Object.keys(it).forEach(function (k) {
      if (k !== 'id' && k !== 'sort' && k !== 'created_at') row[k] = it[k];
    });
    if (!('hidden' in row)) row.hidden = false;
    if (!('focal' in row)) row.focal = null;
    if (!('closet_cat' in row)) row.closet_cat = null;
    if (!('condition' in row)) row.condition = null;
    row.id = it.id;
    return row;
  }
  function stageFlag(id, key) {
    var it = findMerged(id);
    if (!it) return;
    var val = !it[key];
    if (isDraftInsert(id)) {
      draft.inserts.forEach(function (r) { if (String(r.id) === String(id)) r[key] = val; });
    } else if (draft.upserts[String(it.id)]) {
      draft.upserts[String(it.id)][key] = val;
    } else {
      var row = rowFromItem(it);
      row[key] = val;
      draft.upserts[String(it.id)] = row;
    }
    if (!saveDraft()) {
      say('Your draft is too big to keep on this phone — publish what you have first.');
      return;
    }
    applyDraftToView();
    renderItems();
    renderDraftBar();
    var what = key === 'sold_out'
      ? (val ? 'marked SOLD OUT' : 'back on sale')
      : (val ? 'hidden' : 'visible again');
    say('"' + it.name + '" is ' + what + ' in your draft — Publish to make it live.');
  }
  // Duplicate stages a copy as a brand-new draft piece at the
  // end of its category; he renames it in the editor.
  function duplicateItem(id) {
    var it = findMerged(id);
    if (!it) return;
    var row = JSON.parse(JSON.stringify(it));
    delete row.created_at;
    row.id = 'draft-' + Date.now();
    row.sort = nextSortFor(row.category);
    draft.inserts.push(row);
    if (draft.order) draft.order.push(row.id);
    if (!saveDraft()) {
      say('Your draft is too big to keep on this phone — publish what you have first.');
      return;
    }
    applyDraftToView();
    renderItems();
    renderDraftBar();
    say('Copy of "' + it.name + '" is in your draft — tap Edit on it to rename, then Publish.');
  }

  // Deleting stages too: the piece leaves the admin list and the
  // preview right away, but the live row is only deleted when
  // the draft is published. Discarding the draft brings it back.
  function stageDelete(id) {
    var it = findMerged(id);
    var label = it ? it.name : 'Piece';
    if (isDraftInsert(id)) {
      draft.inserts = draft.inserts.filter(function (r) { return String(r.id) !== String(id); });
    } else {
      var realId = it ? it.id : id;
      if (!draft.deletes.some(function (x) { return String(x) === String(realId); })) {
        draft.deletes.push(realId);
      }
      delete draft.upserts[String(realId)];
    }
    if (draft.order) {
      draft.order = draft.order.filter(function (x) { return String(x) !== String(id); });
    }
    if (!saveDraft()) {
      say('Your draft is too big to keep on this phone — publish what you have first.');
      return;
    }
    applyDraftToView();
    renderItems();
    renderDraftBar();
    say('"' + label + '" is in your draft to be deleted — Publish to make it final, Discard to keep it.');
  }
  // Card action menus: one open at a time; a tap anywhere else
  // on the page closes them. The actions themselves keep the
  // exact same data-* attributes (and draft staging) as the old
  // on-card buttons - they just live in the popover now.
  function closeCardMenus() {
    Array.prototype.forEach.call(document.querySelectorAll('.pcard-menu.open'), function (m) {
      m.classList.remove('open');
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-menu-btn][aria-expanded="true"]'), function (b) {
      b.setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('[data-menu-btn]') || e.target.closest('.pcard-menu')) return;
    closeCardMenus();
  });
  document.getElementById('items-list').addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('.drag-handle')) return; // the handle drags; it never edits
    var menuBtn = e.target.closest('[data-menu-btn]');
    if (menuBtn) {
      var mCard = menuBtn.closest('.pcard');
      var mMenu = mCard ? mCard.querySelector('.pcard-menu') : null;
      var willOpen = !!(mMenu && !mMenu.classList.contains('open'));
      closeCardMenus();
      if (mMenu && willOpen) {
        mMenu.classList.add('open');
        menuBtn.setAttribute('aria-expanded', 'true');
      }
      return;
    }
    var mvUp = e.target.closest('[data-move-up]');
    if (mvUp) { moveItem(mvUp.getAttribute('data-move-up'), -1); return; }
    var mvDn = e.target.closest('[data-move-down]');
    if (mvDn) { moveItem(mvDn.getAttribute('data-move-down'), 1); return; }
    var soldT = e.target.closest('[data-sold-toggle]');
    if (soldT) { stageFlag(soldT.getAttribute('data-sold-toggle'), 'sold_out'); return; }
    var hideT = e.target.closest('[data-hide-toggle]');
    if (hideT) { stageFlag(hideT.getAttribute('data-hide-toggle'), 'hidden'); return; }
    var dup = e.target.closest('[data-dup]');
    if (dup) { duplicateItem(dup.getAttribute('data-dup')); return; }
    var del = e.target.closest('[data-del]');
    if (del) {
      if (!armDelete(del, 'item:' + del.getAttribute('data-del'))) return;
      stageDelete(del.getAttribute('data-del'));
      return;
    }
    var edit = e.target.closest('[data-edit]');
    if (edit) fillAndOpenEditor(edit.getAttribute('data-edit'));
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

  // ---------- order taps ----------
  // The shop logs a row into apparel_order_events every time a
  // customer taps SEND ORDER or DM to Order. A tap is not proof
  // the message was sent - it proves the pipe was opened with the
  // order ready. The badge on the Orders tab counts the unseen
  // ones; this list is refreshed by loadAll (and therefore by
  // pull-to-refresh) - no live feed needed.
  function setOrdersBadge(n) {
    var b = document.getElementById('orders-badge');
    if (!b) return;
    b.textContent = n;
    b.classList.toggle('hidden', !n);
  }
  function channelLabel(c) {
    return { text: 'Text', dm: 'DM', appointment: 'Appointment' }[c] || (c || 'Order');
  }
  function loadOrders() {
    db.from('apparel_order_events').select('*').order('created_at', { ascending: false }).then(function (r) {
      var list = document.getElementById('orders-list');
      if (r.error) {
        setOrdersBadge(0);
        if (list) list.innerHTML = '<p class="note">Order taps are not switched on yet: run the apparel-order-events paste once (SQL Editor — paste apparel-order-events.txt and tap Run), then taps land here on their own.</p>';
        return;
      }
      var rows = r.data || [];
      setOrdersBadge(rows.filter(function (e) { return !e.seen; }).length);
      if (!list) return;
      list.innerHTML = rows.slice(0, 50).map(function (e) {
        return '<div class="admin-item order-row' + (e.seen ? '' : ' unseen') + '"><span><strong>' +
          esc(channelLabel(e.channel)) + '</strong> — ' + esc(new Date(e.created_at).toLocaleString()) +
          (e.seen ? '' : ' · <span class="order-new">NEW</span>') +
          '<br>' + esc(e.summary || '').replace(/\n/g, '<br>') + '</span></div>';
      }).join('') || '<p class="note">No order taps yet. When a customer taps SEND ORDER or DM to Order on the shop, it lands here.</p>';
    });
  }
  document.getElementById('orders-seen-btn').addEventListener('click', function () {
    db.from('apparel_order_events').update({ seen: true }).eq('seen', false).then(function (r) {
      if (r.error) { say('Could not mark order taps seen: ' + r.error.message); return; }
      loadOrders();
    });
  });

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
      if (r.error) { say(isAuthError(r.error) ? SESSION_MSG : 'Upload failed: ' + r.error.message); return; }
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

  // ---------- sossa's closet ----------
  // Stored as lookbook_text on the settings row, one piece per line:
  // photo link | Caption. The editor seeds ONLY from the saved rows —
  // the closet starts empty on purpose: the owner stocks it with his
  // own designer pieces; while the closet is empty, the home page
  // shows a simple centered 'Coming Soon' text block in the section
  // so it builds anticipation instead of disappearing.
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
    }).join('') || '<p class="note">No collection pieces yet - add a row or upload a photo.</p>';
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
      if (r.error) { say(isAuthError(r.error) ? SESSION_MSG : 'Upload failed: ' + r.error.message); return; }
      var url = db.storage.from('apparel-photos').getPublicUrl(path).data.publicUrl;
      lookRows.push({ u: url, c: '' });
      renderLookRows();
      document.getElementById('look-upload').value = '';
      say('Photo uploaded and added to the collection list - give it a caption, then Save collection.');
    });
  });
  document.getElementById('look-save').addEventListener('click', function () {
    var lines = lookRows.filter(function (r) { return r.u.trim(); }).map(function (r) {
      return r.u.trim() + (r.c.trim() ? ' | ' + r.c.trim() : '');
    });
    db.from('apparel_settings').update({ lookbook_text: lines.join('\n') }).eq('id', 1).then(function (r) {
      say(r.error ? 'Save failed: ' + r.error.message : 'Collection saved - the home page shows the new pieces.');
    });
  });

  // ---------- collection tiles ----------
  // Stored as tiles_text on the settings row, one line per category:
  // Category | pin photo | base photo. Either photo may be empty and
  // old lines with only "Category | pin photo" still parse. On the
  // home page a pin wins; with no pin the base photo shows; with
  // neither, the tile keeps its dedicated house photo in TILE_IMG
  // below. Tiles never borrow a listing photo.
  var TILE_CATS = ['Fleece', 'Tees', 'Shorts', "Women's", 'Slides', 'Accessories'];
  var TILE_IMG = {
    'Fleece': 'img-sweats-set.webp',
    'Tees': 'img-parachute-tee.webp',
    'Shorts': 'img-monogram-shorts-blue.webp',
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
  function effectiveTile(cat) {
    var key = canonTileCat(cat);
    if (tilePins[key]) return { u: tilePins[key], how: 'Pinned by you' };
    if (tileBases[key]) return { u: tileBases[key], how: 'Base photo set by you' };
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
        '<label>Pin your own photo to this department</label>' +
        '<input type="file" accept="image/*" data-tile-pin-file="' + esc(c) + '">' +
        '<button type="button" class="btn btn-line card-btn" data-tile-pin="' + esc(c) + '">Pin this photo</button>' +
        (pinned ? '<button type="button" class="btn btn-danger card-btn" data-tile-clear="' + esc(c) + '">Clear pin — back to base / house photo</button>' : '') +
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
        if (r.error) { say(isAuthError(r.error) ? SESSION_MSG : 'Upload failed: ' + r.error.message); return; }
        tilePins[canonTileCat(pin)] = db.storage.from('apparel-photos').getPublicUrl(path).data.publicUrl;
        renderTileRows();
        say('Photo pinned to ' + pin + ' - now tap Save department tiles.');
      });
    }
    if (clear !== null) {
      if (!armDelete(e.target, 'tile:' + canonTileCat(clear))) return;
      delete tilePins[canonTileCat(clear)];
      renderTileRows();
      say(clear + ' pin cleared - now tap Save department tiles.');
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
        if (r.error) { say(isAuthError(r.error) ? SESSION_MSG : 'Upload failed: ' + r.error.message); return; }
        tileBases[canonTileCat(baseUp)] = db.storage.from('apparel-photos').getPublicUrl(bpath).data.publicUrl;
        renderTileRows();
        say('Base photo set for ' + baseUp + ' - now tap Save department tiles.');
      });
    }
    if (baseClear !== null) {
      if (!armDelete(e.target, 'tilebase:' + canonTileCat(baseClear))) return;
      delete tileBases[canonTileCat(baseClear)];
      renderTileRows();
      say(baseClear + ' base photo cleared - now tap Save department tiles.');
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
      say(r.error ? 'Save failed: ' + r.error.message : 'Department tiles saved - the home page uses the new photos.');
    });
  });

  // ---------- built-in content (home page pieces) ----------
  // The ten accessory mockups below are built into the site itself:
  // they mirror ACC_MOCKUPS + ACC_MOCKUPS_EXTRA in app.js, the
  // teaser cards the home page Accessories rail shows until real
  // Accessories pieces exist. They are not products; this section
  // manages them in place - change a photo, hide one, delete one,
  // or add a piece of your own - without making anything a product.
  // Changes are stored as content_text on the settings row, one
  // piece per line:
  // piece id | photo link | state | name
  // The id is the built-in photo's file name without its extension.
  // State is hide (off the site, still listed here), gone (deleted:
  // off the site and out of this list), or empty. The name field is
  // only used by pieces the owner adds; their ids start with
  // custom-. A line only exists for a built-in the owner changed -
  // clearing a line's photo and state brings the built-in photo
  // back - while every custom piece always has a line, and deleting
  // a custom piece removes its line entirely. The Reset button at
  // the bottom of the section clears content_text back to empty:
  // every built-in returns with its built-in photo and the custom
  // pieces are removed.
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
  var contentCustoms = [];
  function defaultContentEdits() {
    var map = {};
    CONTENT_BUILTINS.forEach(function (b) { map[b.id] = { img: '', hide: false, gone: false }; });
    return map;
  }
  function parseContentEdits(text) {
    var map = defaultContentEdits();
    var customs = [];
    String(text || '').split('\n').forEach(function (line) {
      var parts = line.split('|');
      if (parts.length < 2) return;
      var id = parts[0].trim();
      var img = (parts[1] || '').trim();
      var state = (parts[2] || '').trim();
      if (id.indexOf('custom-') === 0) {
        if (state === 'gone') return;
        customs.push({ id: id, img: img, name: parts.slice(3).join('|').trim(), hide: state === 'hide' });
        return;
      }
      if (!map.hasOwnProperty(id)) return;
      if (img) map[id].img = img;
      if (state === 'hide') map[id].hide = true;
      if (state === 'gone') map[id].gone = true;
    });
    contentCustoms = customs;
    return map;
  }
  function serializeContentEdits() {
    var lines = CONTENT_BUILTINS.filter(function (b) {
      var e = contentEdits[b.id];
      return e && (e.img || e.hide || e.gone);
    }).map(function (b) {
      var e = contentEdits[b.id];
      return b.id + ' | ' + e.img + ' | ' + (e.gone ? 'gone' : (e.hide ? 'hide' : ''));
    });
    contentCustoms.forEach(function (c) {
      lines.push(c.id + ' | ' + c.img + ' | ' + (c.hide ? 'hide' : '') + ' | ' + c.name);
    });
    return lines.join('\n');
  }
  function findCustom(id) {
    for (var i = 0; i < contentCustoms.length; i++) {
      if (contentCustoms[i].id === id) return contentCustoms[i];
    }
    return null;
  }
  function renderContentRows() {
    var box = document.getElementById('content-rows');
    if (!box) return;
    var html = CONTENT_BUILTINS.filter(function (b) {
      var e = contentEdits[b.id];
      return !e || !e.gone;
    }).map(function (b) {
      var e = contentEdits[b.id] || { img: '', hide: false, gone: false };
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
        '<button type="button" class="btn btn-danger card-btn" data-content-del="' + esc(b.id) + '">Delete this piece</button>' +
        '</div></div>';
    }).join('');
    html += contentCustoms.map(function (c) {
      var thumb = c.img
        ? '<a class="card-thumb" href="' + esc(c.img) + '" target="_blank" rel="noopener">' +
          '<img class="edit-thumb-lg" src="' + esc(c.img) + '" alt=""></a>'
        : '<div class="edit-thumb-lg thumb-empty">No photo yet</div>';
      return '<div class="edit-card look-card">' + thumb +
        '<div class="card-fields">' +
        '<div class="tile-cat">' + esc(c.name) + '</div>' +
        '<p class="tile-source">' + (c.hide ? 'Added by you — hidden from the site' : 'Added by you') + '</p>' +
        '<label>Photo link — you don\'t need to type here; uploading a photo fills it in</label>' +
        '<input type="text" data-custom-url="' + esc(c.id) + '" value="' + esc(c.img) + '" placeholder="Photo link (or upload below)">' +
        '<input type="file" accept="image/*" data-custom-file="' + esc(c.id) + '">' +
        '<button type="button" class="btn btn-line card-btn" data-custom-upload="' + esc(c.id) + '">Upload + use this photo</button>' +
        '<label class="check"><input type="checkbox" data-custom-hide="' + esc(c.id) + '"' + (c.hide ? ' checked' : '') + '> Hide this from the site</label>' +
        '<button type="button" class="btn btn-danger card-btn" data-custom-del="' + esc(c.id) + '">Delete this piece</button>' +
        '</div></div>';
    }).join('');
    box.innerHTML = html || '<p class="note">Nothing here right now — add a piece above, or Reset below to bring the built-in pieces back.</p>';
  }
  function uploadContentPhoto(file, btn, done) {
    btn.disabled = true;
    say('Uploading photo...');
    var ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    var path = 'content/' + Date.now() + '.' + ext;
    db.storage.from('apparel-photos').upload(path, file).then(function (r) {
      btn.disabled = false;
      if (r.error) { say(isAuthError(r.error) ? SESSION_MSG : 'Upload failed: ' + r.error.message); return; }
      done(db.storage.from('apparel-photos').getPublicUrl(path).data.publicUrl);
    });
  }
  function pickedContentFile(e, attr) {
    var card = e.target.closest('.edit-card');
    var input = card ? card.querySelector('[' + attr + ']') : null;
    if (!input || !input.files || !input.files.length) {
      say('Pick a photo first, then tap Upload + use this photo.');
      return null;
    }
    return input.files[0];
  }
  document.getElementById('content-rows').addEventListener('input', function (e) {
    var id = e.target.getAttribute('data-content-url');
    if (id !== null) {
      if (contentEdits[id]) contentEdits[id].img = e.target.value.trim();
      return;
    }
    var cid = e.target.getAttribute('data-custom-url');
    if (cid !== null) {
      var c = findCustom(cid);
      if (c) c.img = e.target.value.trim();
    }
  });
  document.getElementById('content-rows').addEventListener('change', function (e) {
    var hid = e.target.getAttribute('data-content-hide');
    if (hid !== null) {
      if (contentEdits[hid]) contentEdits[hid].hide = e.target.checked;
      renderContentRows();
      return;
    }
    var chid = e.target.getAttribute('data-custom-hide');
    if (chid !== null) {
      var c = findCustom(chid);
      if (c) c.hide = e.target.checked;
      renderContentRows();
      return;
    }
    if (e.target.getAttribute('data-content-url') !== null ||
        e.target.getAttribute('data-custom-url') !== null) renderContentRows();
  });
  document.getElementById('content-rows').addEventListener('click', function (e) {
    var up = e.target.getAttribute('data-content-upload');
    if (up !== null) {
      var f = pickedContentFile(e, 'data-content-file');
      if (!f) return;
      uploadContentPhoto(f, e.target, function (url) {
        if (contentEdits[up]) contentEdits[up].img = url;
        renderContentRows();
        say('Photo uploaded — now tap Save built-in content.');
      });
      return;
    }
    var cup = e.target.getAttribute('data-custom-upload');
    if (cup !== null) {
      var cf = pickedContentFile(e, 'data-custom-file');
      if (!cf) return;
      uploadContentPhoto(cf, e.target, function (url) {
        var c = findCustom(cup);
        if (c) c.img = url;
        renderContentRows();
        say('Photo uploaded — now tap Save built-in content.');
      });
      return;
    }
    var del = e.target.getAttribute('data-content-del');
    if (del !== null) {
      if (!armDelete(e.target, 'content:' + del)) return;
      if (contentEdits[del]) contentEdits[del].gone = true;
      renderContentRows();
      say('Piece deleted from the list — tap Save built-in content to take it off the site. Reset at the bottom of the section brings it back.');
      return;
    }
    var cdel = e.target.getAttribute('data-custom-del');
    if (cdel !== null) {
      if (!armDelete(e.target, 'custom:' + cdel)) return;
      contentCustoms = contentCustoms.filter(function (c) { return c.id !== cdel; });
      renderContentRows();
      say('Piece deleted — tap Save built-in content to make it final.');
    }
  });
  document.getElementById('content-add-upload').addEventListener('click', function () {
    var input = document.getElementById('content-add-file');
    if (!input || !input.files || !input.files.length) {
      say('Pick a photo first, then tap Upload + use this photo.');
      return;
    }
    uploadContentPhoto(input.files[0], this, function (url) {
      document.getElementById('content-add-url').value = url;
      say('Photo uploaded — give the piece a name, then tap ADD TO THE HOME PAGE.');
    });
  });
  document.getElementById('content-add-btn').addEventListener('click', function () {
    var name = document.getElementById('content-add-name').value.trim().replace(/[\r\n]+/g, ' ');
    var img = document.getElementById('content-add-url').value.trim();
    if (!name) { say('Give the new piece a name first.'); return; }
    if (!img) { say('Add a photo link or upload a photo first.'); return; }
    contentCustoms.push({ id: 'custom-' + Date.now().toString(36), img: img, name: name, hide: false });
    document.getElementById('content-add-name').value = '';
    document.getElementById('content-add-url').value = '';
    document.getElementById('content-add-file').value = '';
    renderContentRows();
    say('Added — it is in the list below. Tap Save built-in content to put it on the home page.');
  });
  document.getElementById('content-reset').addEventListener('click', function () {
    var btn = this;
    if (!armDelete(btn, 'content-reset', 'TAP AGAIN TO RESET ALL BUILT-IN CONTENT')) return;
    btn.textContent = btn.getAttribute('data-orig-text') || 'Reset built-in content to original';
    contentEdits = defaultContentEdits();
    contentCustoms = [];
    renderContentRows();
    say('Built-in content is back to the original — tap Save built-in content to make it live.');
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
