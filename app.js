// US Pack Service - Apparel storefront. Public, no gates. Reads apparel_items.
(function () {
  var cfg = window.USPS_CONFIG || {};
  var configured = cfg.SUPABASE_URL && cfg.SUPABASE_URL.indexOf('PASTE') !== 0;
  var db = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

  var CATS = ['Fleece', 'Tees', 'Shorts', "Women's", 'Slides', 'Accessories'];
  var TILE_IMG = {
    'Fleece': 'img-sweats-set.webp',
    'Tees': 'img-parachute-tee.webp',
    'Shorts': 'img-mesh-shorts.webp',
    "Women's": 'img-womens-set.webp',
    'Slides': 'img-slides.webp',
    'Accessories': 'img-monogram-shorts.webp'
  };
  var ITEMS = [];
  var activeCat = 'All';
  var query = '';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function mediaOf(item) { return (item.media && item.media.length) ? item.media : []; }
  function coverOf(item) {
    var img = mediaOf(item).filter(function (m) { return m.t === 'img'; })[0];
    return img ? img.u : '';
  }

  // ---------- marquee ----------
  function setMarquee(text) {
    var t = (text || 'LIMITED RELEASES - NO RESTOCKS').toUpperCase();
    var chunk = '';
    for (var i = 0; i < 6; i++) chunk += '<span>' + esc(t) + '</span><span class="dot">&#9679;</span><span>USPS BY SOSSA</span><span class="dot">&#9679;</span><span>LOS ANGELES</span><span class="dot">&#9679;</span>';
    document.getElementById('marquee-track').innerHTML = chunk + chunk;
  }
  setMarquee();

  // ---------- chips + tiles ----------
  function renderChips() {
    var all = ['All'].concat(CATS);
    document.getElementById('chips').innerHTML = all.map(function (c) {
      return '<button class="chip' + (c === activeCat ? ' on' : '') + '" data-chip="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');
  }
  function renderTiles() {
    document.getElementById('tiles').innerHTML = CATS.map(function (c) {
      var img = TILE_IMG[c];
      var pic = img ? '<img src="' + img + '" alt="' + esc(c) + ' collection" loading="lazy">'
                     : '<img src="logo.png" alt="" class="tile-logo">';
      return '<button class="tile' + (c === activeCat ? ' on' : '') + '" data-cat="' + esc(c) + '">' +
        pic + '<span>' + esc(c) + '</span></button>';
    }).join('');
  }
  function setCat(c) {
    activeCat = c;
    renderChips();
    renderTiles();
    renderGrid();
  }
  document.getElementById('chips').addEventListener('click', function (e) {
    var b = e.target.closest('[data-chip]'); if (b) setCat(b.getAttribute('data-chip'));
  });
  document.getElementById('tiles').addEventListener('click', function (e) {
    var t = e.target.closest('[data-cat]'); if (!t) return;
    setCat(t.getAttribute('data-cat'));
    document.getElementById('shop').scrollIntoView({ behavior: 'smooth' });
  });
  document.getElementById('search').addEventListener('input', function (e) {
    query = e.target.value.trim().toLowerCase(); renderGrid();
  });
  function goSearch() {
    document.getElementById('shop').scrollIntoView({ behavior: 'smooth' });
    setTimeout(function () { document.getElementById('search').focus({ preventScroll: true }); }, 450);
  }
  document.getElementById('top-search').addEventListener('click', goSearch);
  document.getElementById('foot-search').addEventListener('click', function (e) {
    e.preventDefault(); goSearch();
  });

  // ---------- cards, grid, rails ----------
  function card(item) {
    var tags = '';
    if (item.sold_out) tags = '<span class="tag sold">Sold out</span>';
    else if (item.is_new) tags = '<span class="tag">New</span>';
    var cover = coverOf(item);
    var photo = cover ? '<img src="' + esc(cover) + '" alt="" loading="lazy">'
      : '<div class="no-photo"><img src="logo.png" alt=""></div>';
    return '<div class="card" data-item="' + item.id + '">' + tags + photo +
      '<div class="card-body"><div class="card-name">' + esc(item.name) + '</div>' +
      (item.price ? '<div class="card-price">' + esc(item.price) + '</div>' : '') +
      (item.category ? '<div class="card-cat">' + esc(item.category) + '</div>' : '') +
      '</div></div>';
  }
  function renderGrid() {
    var list = ITEMS.filter(function (i) {
      if (activeCat !== 'All' && i.category !== activeCat) return false;
      if (query && (i.name + ' ' + (i.category || '') + ' ' + (i.details || '')).toLowerCase().indexOf(query) === -1) return false;
      return true;
    });
    document.getElementById('grid').innerHTML = list.map(card).join('');
    document.getElementById('empty').classList.toggle('hidden', ITEMS.length > 0);
    document.getElementById('drop-count').textContent = ITEMS.length
      ? list.length + (list.length === 1 ? ' piece' : ' pieces') + ' showing' : '';
  }
  function byNewest(a, b) {
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  }
  function renderRails() {
    var flagged = ITEMS.filter(function (i) { return i.is_new; }).sort(byNewest);
    var newList = flagged.length ? flagged : ITEMS.slice().sort(byNewest).slice(0, 8);
    document.getElementById('rail-new').innerHTML = newList.map(card).join('');
    document.getElementById('new-note').classList.toggle('hidden', newList.length > 0);
    var acc = ITEMS.filter(function (i) { return i.category === 'Accessories'; }).sort(byNewest);
    document.getElementById('rail-acc').innerHTML = acc.map(card).join('');
    document.getElementById('acc-note').classList.toggle('hidden', acc.length > 0);
  }

  // ---------- modal ----------
  function openModal(item) {
    var media = mediaOf(item);
    var slides = media.map(function (m) {
      return m.t === 'vid'
        ? '<div class="mslide"><video src="' + esc(m.u) + '" controls playsinline preload="metadata"></video></div>'
        : '<div class="mslide"><img src="' + esc(m.u) + '" alt=""></div>';
    }).join('');
    if (!slides) slides = '<div class="mslide"><div class="no-photo"><img src="logo.png" alt=""></div></div>';
    var dots = '';
    for (var d = 0; d < media.length; d++) dots += '<span class="mdot' + (d === 0 ? ' on' : '') + '"></span>';
    document.getElementById('modal-media').innerHTML =
      '<div class="mtrack" id="mtrack">' + slides + '</div>' +
      (media.length > 1 ? '<div class="mdots" id="mdots">' + dots + '</div>' : '');
    if (media.length > 1) {
      var track = document.getElementById('mtrack');
      track.addEventListener('scroll', function () {
        var idx = Math.round(track.scrollLeft / track.clientWidth);
        var ds = document.getElementById('mdots').children;
        for (var i = 0; i < ds.length; i++) ds[i].className = 'mdot' + (i === idx ? ' on' : '');
        track.querySelectorAll('video').forEach(function (v) {
          if (Math.abs(v.parentElement.offsetLeft - track.scrollLeft) > track.clientWidth / 2) v.pause();
        });
      }, { passive: true });
    }
    document.getElementById('modal-tags').innerHTML =
      (item.sold_out ? '<span class="tag sold">Sold out</span>' : '') +
      (item.is_new && !item.sold_out ? '<span class="tag">New</span>' : '');
    document.getElementById('modal-name').textContent = item.name;
    document.getElementById('modal-price').textContent = item.price || '';
    document.getElementById('modal-sizes').textContent = item.sizes ? 'Sizes: ' + item.sizes : '';
    document.getElementById('modal-details').textContent = item.details || '';
    var dm = document.getElementById('modal-dm');
    dm.textContent = item.sold_out ? 'Sold Out - DM to Ask' : 'DM to Order';
    document.getElementById('modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    document.querySelectorAll('#modal-media video').forEach(function (v) { v.pause(); });
    document.getElementById('modal').classList.add('hidden');
    document.body.style.overflow = '';
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-item]');
    if (c) {
      var it = ITEMS.filter(function (i) { return i.id === c.getAttribute('data-item'); })[0];
      if (it) openModal(it);
    }
  });
  document.getElementById('modal-x').addEventListener('click', closeModal);
  document.getElementById('modal').addEventListener('click', function (e) {
    if (e.target === this) closeModal();
  });

  // ---------- drop list ----------
  document.getElementById('drop-submit').addEventListener('click', function () {
    var st = document.getElementById('drop-status');
    if (!db) { st.textContent = 'Store is not connected yet.'; return; }
    var name = document.getElementById('drop-name').value.trim();
    var phone = document.getElementById('drop-phone').value.trim();
    if (!phone) { st.textContent = 'Add your phone number first.'; return; }
    db.from('apparel_droplist').insert({ name: name, phone: phone }).then(function (r) {
      if (r.error) st.textContent = 'Could not join: ' + r.error.message;
      else {
        st.textContent = 'You are on the list. Drops hit your phone first.';
        document.getElementById('drop-name').value = '';
        document.getElementById('drop-phone').value = '';
      }
    });
  });

  // ---------- load ----------
  renderChips();
  renderTiles();
  renderGrid();
  renderRails();
  if (!db) return; // config not pasted yet - page still renders, empty state shows
  db.from('apparel_settings').select('*').eq('id', 1).single().then(function (r) {
    if (r.data) {
      if (r.data.announcement) setMarquee(r.data.announcement);
      if (r.data.about_text) document.getElementById('about-text').textContent = r.data.about_text;
      if (r.data.instagram) {
        var ig = 'https://ig.me/m/' + String(r.data.instagram).replace(/^@/, '');
        document.querySelectorAll('.ig-link').forEach(function (a) { a.setAttribute('href', ig); });
      }
    }
  });
  db.from('apparel_categories').select('*').order('sort').then(function (r) {
    if (r.data && r.data.length) {
      CATS = r.data.map(function (c) { return c.name; });
      renderChips(); renderTiles();
    }
  });
  db.from('apparel_items').select('*').order('sort').order('created_at').then(function (r) {
    ITEMS = r.data || [];
    renderGrid();
    renderRails();
  });
})();
