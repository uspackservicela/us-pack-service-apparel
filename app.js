// US Pack Service - Apparel storefront. Public, no gates. Reads apparel_items.
(function () {
  // ---------- wrong-repo tripwire + config guard ----------
  // These files belong to ONE site. If they ever get uploaded into
  // the menu repo (or the config values were never filled in),
  // a visitor must never see this shop's innards or a setup error:
  // the page becomes a plain branded maintenance screen before
  // anything renders and before any data call is made. Localhost
  // and file:// previews never trip it, and neither does the
  // owner's own ?preview=1 visit from the admin.
  var SITE_ID = 'apparel';
  var SITE_HOST = 'us-pack-service-apparel.uspackservicela.workers.dev';
  var OTHER_HOST = 'us-pack-service.uspackservicela.workers.dev';
  function twIsLocal() {
    var h = location.hostname || '';
    return !h || h === 'localhost' || h === '127.0.0.1' || location.protocol === 'file:';
  }
  function twConfigOk() {
    var c = window.USPS_CONFIG;
    if (!c) return false;
    var u = String(c.SUPABASE_URL || '');
    var k = String(c.SUPABASE_ANON_KEY || '');
    if (!u || !k) return false;
    if (u.indexOf('PASTE') !== -1 || k.indexOf('PASTE') !== -1) return false;
    return true;
  }
  function twMaintenance() {
    document.title = 'US Pack Service';
    if (document.documentElement) document.documentElement.style.background = '#0a0a0a';
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', twMaintenance);
      return;
    }
    document.body.style.margin = '0';
    document.body.style.background = '#0a0a0a';
    document.body.innerHTML =
      '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0a0a0a;color:#f5f0e6;font-family:Archivo,system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box;">' +
        '<div>' +
          '<div style="font-family:\'Alfa Slab One\',Georgia,serif;font-size:32px;letter-spacing:1px;margin-bottom:14px;">US PACK SERVICE</div>' +
          '<p style="font-size:16px;line-height:1.5;margin:0 0 18px;">We\'re making a quick update \u2014 back in a few minutes.</p>' +
          '<a href="https://instagram.com/uspackservicela" style="color:#ff8c1a;font-weight:700;text-decoration:none;">@uspackservicela on Instagram</a>' +
        '</div>' +
      '</div>';
  }
  if (!twIsLocal() && !/[?&]preview=1/.test(location.search)) {
    if (location.hostname === OTHER_HOST || !twConfigOk()) {
      twMaintenance();
      return;
    }
  }

  // ---------- appearance: Auto (system) / Light / Dark ----------
  // The <head> inline script set data-theme before first paint
  // (stored choice, else the system preference). This module keeps
  // it live: in Auto a system flip re-themes the page mid-visit,
  // and the Appearance segmented control (account view on the
  // menu site, the drawer on apparel) reads + writes the stored
  // choice. Auto is the default and clears the stored key. The
  // admin never loads this file, so it is never themed.
  var THEME_KEY = 'usps-theme';
  var THEME_DEFAULT = 'light';
  var themeMq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function themePref() {
    try {
      var t = localStorage.getItem(THEME_KEY);
      return (t === 'light' || t === 'dark') ? t : null;
    } catch (e) { return null; }
  }
  function themeResolved() {
    var p = themePref();
    if (p) return p;
    if (themeMq) return themeMq.matches ? 'dark' : 'light';
    return THEME_DEFAULT;
  }
  function applyTheme() {
    var t = themeResolved();
    document.documentElement.setAttribute('data-theme', t);
    var mode = themePref() || 'auto';
    var btns = document.querySelectorAll('[data-theme-choice]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-theme-choice') === mode;
      btns[i].classList.toggle('on', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  if (themeMq) {
    var onThemeFlip = function () { if (!themePref()) applyTheme(); };
    if (themeMq.addEventListener) themeMq.addEventListener('change', onThemeFlip);
    else if (themeMq.addListener) themeMq.addListener(onThemeFlip);
  }
  document.addEventListener('click', function (ev) {
    var el = ev.target;
    var b = el && el.closest ? el.closest('[data-theme-choice]') : null;
    if (!b) return;
    var choice = b.getAttribute('data-theme-choice');
    try {
      if (choice === 'light' || choice === 'dark') localStorage.setItem(THEME_KEY, choice);
      else localStorage.removeItem(THEME_KEY);
    } catch (e) {}
    applyTheme();
  });
  applyTheme();

  // Pull-to-refresh for the installed (standalone) app: iOS gives no
  // swipe-down reload there, and the page's overscroll handling
  // suppresses the browser's own — so the gesture lives here. At the
  // very top of the page, a firm, mostly-vertical pull drags the
  // pill in; letting go past the threshold reloads with a
  // cache-busting query, re-fetching even the HTML. The gesture's
  // direction is decided from its first real movement: a sideways
  // swipe (a rail swipe) is never a pull, and pulls that start
  // inside a fixed overlay (lightbox, drawers, modal) or a
  // scrollable sub-area - a vertical scroller, or a horizontal
  // rail/gallery - are ignored, so normal use is never hijacked.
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
        location.replace(location.pathname + '?r=' + Date.now() + location.hash);
      }, 180);
    }
    document.addEventListener('touchstart', function (e) {
      if (refreshing) return;
      tracking = false; decided = false; vertical = false; pull = 0;
      if (window.scrollY > 0 || e.touches.length !== 1) return;
      if (window.__uspsDragActive) return;
      if (inOverlay(e.target)) return;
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
  var configured = cfg.SUPABASE_URL && cfg.SUPABASE_URL.indexOf('PASTE') !== 0;
  var db = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

  var CATS = ['Fleece', 'Tees', 'Shorts', "Women's", 'Slides', 'Accessories'];
  var TILE_IMG = {
    'Fleece': 'img-sweats-set.webp',
    'Tees': 'img-parachute-tee.webp',
    'Shorts': 'img-monogram-shorts-blue.webp',
    "Women's": 'img-womens-set.webp',
    'USPS Ladies': 'img-womens-set.webp',
    'Slides': 'img-slides.webp',
    'Accessories': 'img-acc-sticker-pack.webp'
  };
  // The women's category may be named "Women's" or "USPS Ladies" in the
  // database - both mean the same category everywhere in the code.
  function canonCat(c) {
    return (c === "Women's" || c === 'USPS Ladies') ? "Women's" : c;
  }
  // Sossa's Closet pieces are ordinary items in their own category.
  // They get their own slider section and their own page, and never
  // mix into the shop grid, the category filters, search, or the
  // New Drops / Accessories rails.
  var CLOSET_CAT = "Sossa's Closet";
  // Closet-name matching is apostrophe-proof: a curly apostrophe
  // (a phone keyboard in the admin will happily type one) or stray
  // spaces must still read as the closet. A name that slips past
  // this test slips past every filter below, and the closet leaks
  // back into the shop as a tile and a filter chip.
  function normCatName(c) {
    return String(c == null ? '' : c).replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
  }
  function isClosetCat(c) {
    return normCatName(c) === CLOSET_CAT;
  }
  function isCloset(item) {
    return !!item && isClosetCat(item.category);
  }
  // Display name for the closet category: the section renders as
  // "Sossa's Collection" everywhere a person reads it (card
  // eyebrow included). The stored category value (CLOSET_CAT)
  // does not change - this only maps the label at render time.
  var CLOSET_DISPLAY = "Sossa's Collection";
  function catDisplay(c) {
    return isClosetCat(c) ? CLOSET_DISPLAY : c;
  }
  // The shop's category list with the closet stripped out. Every
  // renderer that turns categories into UI runs its list through
  // this itself, so the closet cannot reappear as a tile, a chip
  // or a drawer category even if the raw category rows change
  // underneath them.
  function shopCats() {
    return CATS.filter(function (c) { return !isClosetCat(c); });
  }
  // The owner's Hide switch (admin) flags a piece hidden: it stays
  // in the database but must never reach the shop. Every surface
  // renders from ITEMS, and ITEMS only ever holds visible pieces -
  // rows are filtered where they land (applyItems and the snapshot
  // load), so the grid, both rails, the closet rail and page,
  // search and the modal all agree without each renderer having
  // to re-check. Pieces saved before the hidden column existed
  // have no flag at all and render exactly as they always did.
  function isHidden(item) {
    return !!item && !!item.hidden;
  }
  function visibleItems(rows) {
    return (rows || []).filter(function (i) { return !isHidden(i); });
  }
  var ACC_MOCKUPS = [
    { img: 'img-acc-beanie.webp', name: 'Beanie' },
    { img: 'img-acc-trucker-cap.webp', name: 'Trucker Cap' },
    { img: 'img-acc-socks.webp', name: 'Crew Socks' },
    { img: 'img-acc-duffel.webp', name: 'Duffel Bag' },
    { img: 'img-acc-keychain-set.webp', name: 'Keychain Set' },
    { img: 'img-acc-sticker-pack.webp', name: 'Sticker Pack' }
  ];
  // Second wave of accessory mockups. Each one joins the rail only
  // once its photo file is actually on the server (probed below),
  // always in this order, after the six above.
  var ACC_MOCKUPS_EXTRA = [
    { img: 'img-acc-phonecase.webp', name: 'Phone Case' },
    { img: 'img-acc-plush.webp', name: 'Plush Panda Charm' },
    { img: 'img-acc-tote.webp', name: 'Tote Bag' },
    { img: 'img-acc-freshener.webp', name: 'Badge Air Freshener' }
  ];
  var ITEMS = [];
  var activeCat = 'All';
  var onlyNew = false;
  var query = '';
  var pendingFilter = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function mediaOf(item) { return (item.media && item.media.length) ? item.media : []; }
  // Colorways live on the item as variants: [{label, image, images}, ...].
  // One listing per design - the colors are options inside it, not
  // separate listings. A color can carry several shots: images is
  // the full set, image stays its first shot (the cover the grid,
  // the cart and the tier rail read). Guarded: items saved before
  // the variants column existed simply have no colors, and colors
  // saved with a single photo simply have no images list.
  function shotsOf(v) {
    var out = [];
    var list = (v && Array.isArray(v.images)) ? v.images : [];
    list.forEach(function (u) {
      u = String(u || '').trim();
      if (u && out.indexOf(u) === -1) out.push(u);
    });
    if (!out.length && v && v.image) out.push(v.image);
    return out;
  }
  function variantsOf(item) {
    var v = (item && item.variants) || [];
    if (!Array.isArray(v)) return [];
    return v.filter(function (x) { return x && x.label && shotsOf(x).length; });
  }
  // The MYSTERY PACK's variants are its size tiers, not colors -
  // the site names them tiers wherever a shopper reads them.
  function isMysteryPack(item) {
    return String((item && item.name) || '').trim().toUpperCase() === 'MYSTERY PACK';
  }
  function variantWord(item) { return isMysteryPack(item) ? 'tiers' : 'colors'; }
  // The modal's slides for a colorway piece are every color's
  // shots laid end to end; this maps a color to its first slide.
  function firstSlideOf(vs, ci) {
    var n = 0;
    for (var i = 0; i < ci; i++) n += shotsOf(vs[i]).length;
    return n;
  }
  function coverOf(item) {
    var vs = variantsOf(item);
    if (vs.length) return shotsOf(vs[0])[0] || '';
    var img = mediaOf(item).filter(function (m) { return m.t === 'img'; })[0];
    return img ? img.u : '';
  }

  // ---------- marquee ----------
  function setMarquee(text) {
    var t = (text || 'LIMITED RELEASES - NO RESTOCKS').toUpperCase();
    var chunk = '';
    for (var i = 0; i < 6; i++) chunk += '<span>' + esc(t) + '</span><span class="dot">&#9679;</span><span>USPS BY SOSSA</span><span class="dot">&#9679;</span><span>LOS ANGELES</span><span class="dot">&#9679;</span>';
    var mt = document.getElementById('marquee-track');
    var mhtml = chunk + chunk;
    if (mt.innerHTML !== mhtml) mt.innerHTML = mhtml;
  }
  setMarquee();

  // ---------- drawer menu ----------
  var drawer = document.getElementById('drawer');
  var backdrop = document.getElementById('drawer-backdrop');
  function openDrawer() {
    closeCartDrawer();
    drawer.classList.add('open');
    backdrop.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function closeDrawer() {
    drawer.classList.remove('open');
    backdrop.classList.add('hidden');
    collapseShopMenu();
    if (document.getElementById('modal').classList.contains('hidden')) document.body.style.overflow = '';
  }
  function collapseShopMenu() {
    var wrap = document.getElementById('drawer-cats-wrap');
    var toggle = document.getElementById('drawer-shop-toggle');
    if (!wrap || !toggle) return;
    wrap.classList.add('hidden');
    toggle.setAttribute('aria-expanded', 'false');
    document.getElementById('drawer-chevron').textContent = '+';
  }
  document.getElementById('drawer-shop-toggle').addEventListener('click', function () {
    var wrap = document.getElementById('drawer-cats-wrap');
    var opening = wrap.classList.contains('hidden');
    wrap.classList.toggle('hidden', !opening);
    this.setAttribute('aria-expanded', opening ? 'true' : 'false');
    document.getElementById('drawer-chevron').textContent = opening ? '\u2212' : '+';
  });
  document.getElementById('menu-btn').addEventListener('click', openDrawer);
  document.getElementById('drawer-x').addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', function () { closeDrawer(); closeCartDrawer(); });
  drawer.addEventListener('click', function (e) { if (e.target.closest('a')) closeDrawer(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeDrawer(); closeCartDrawer(); closeLightbox(); closeSearch(); }
  });
  function renderDrawerCats() {
    var el = document.getElementById('drawer-cats');
    var html = shopCats().map(function (c) {
      return '<a href="#/shop" data-drawer-cat="' + esc(c) + '">' + esc(c) + '</a>';
    }).join('');
    if (el.innerHTML !== html) el.innerHTML = html;
  }
  document.getElementById('drawer-cats').addEventListener('click', function (e) {
    var a = e.target.closest('[data-drawer-cat]'); if (a) goShop(a.getAttribute('data-drawer-cat'));
  });
  document.getElementById('drawer-shopall').addEventListener('click', function () { goShop('All'); });

  // ---------- cart ----------
  var CART_KEY = 'usps-apparel-cart';
  var cart = [];
  try {
    var savedCart = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    if (Array.isArray(savedCart)) cart = savedCart;
  } catch (e) { cart = []; }
  var cartDrawer = document.getElementById('cart-drawer');
  function priceNum(p) {
    var n = parseFloat(String(p == null ? '' : p).replace(/[^0-9.]/g, ''));
    return isNaN(n) ? 0 : n;
  }
  function fmtPrice(n) {
    n = Number(n) || 0;
    return (n % 1 === 0)
      ? '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 })
      : '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function cartCount() {
    return cart.reduce(function (sum, l) { return sum + (l.qty || 0); }, 0);
  }
  function cartTotal() {
    return cart.reduce(function (sum, l) { return sum + priceNum(l.price) * (l.qty || 0); }, 0);
  }
  function updateBadge() {
    var badge = document.getElementById('cart-count');
    var n = cartCount();
    badge.textContent = n;
    badge.classList.toggle('hidden', n === 0);
  }
  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {}
    updateBadge();
  }
  function clearCart() {
    cart = [];
    saveCart();
    renderCart();
  }
  function addToCart(item, size, qty, color) {
    size = size || '';
    color = color || '';
    qty = Math.max(1, Math.min(9, qty || 1));
    var oneOfOne = isCloset(item);
    if (oneOfOne) qty = 1; // closet pieces exist once - never more
    var found = cart.filter(function (l) {
      return String(l.id) === String(item.id) && (l.size || '') === size && (l.color || '') === color;
    })[0];
    if (found) { if (!oneOfOne) found.qty += qty; }
    else {
      var img = coverOf(item);
      if (color) {
        var v = variantsOf(item).filter(function (x) { return x.label === color; })[0];
        if (v) img = shotsOf(v)[0] || img;
      }
      cart.push({ id: item.id, name: item.name, price: priceNum(item.price), size: size, color: color, qty: qty, image: img, closet: oneOfOne ? 1 : 0 });
    }
    saveCart();
    renderCart();
  }
  function renderCart() {
    var box = document.getElementById('cart-items');
    document.getElementById('cart-empty').classList.toggle('hidden', cart.length > 0);
    document.getElementById('cart-foot').classList.toggle('hidden', cart.length === 0);
    document.getElementById('cart-sent').classList.add('hidden');
    box.innerHTML = cart.map(function (l, i) {
      var thumb = l.image ? '<img class="cart-thumb" src="' + esc(l.image) + '" alt="">'
                          : '<img class="cart-thumb" src="logo.png" alt="">';
      var meta = (l.color ? 'Color ' + esc(l.color) + ' - ' : '') + (l.size ? 'Size ' + esc(l.size) + ' - ' : '') + fmtPrice(l.price);
      return '<div class="cart-line">' + thumb +
        '<div class="cart-info"><div class="cart-name">' + esc(l.name) + '</div>' +
        '<div class="cart-meta">' + meta + '</div>' +
        '<div class="cart-qty">' + (l.closet
          ? '<span>1</span>'
          : '<button data-dec="' + i + '" aria-label="One less">&#8722;</button>' +
            '<span>' + l.qty + '</span>' +
            '<button data-inc="' + i + '" aria-label="One more">+</button>') + '</div></div>' +
        '<div class="cart-side"><button class="cart-remove" data-remove="' + i + '" aria-label="Remove from cart">&times;</button>' +
        '<div class="cart-linetotal">' + fmtPrice(priceNum(l.price) * l.qty) + '</div></div></div>';
    }).join('');
    document.getElementById('cart-subtotal').textContent = fmtPrice(cartTotal());
    updateBadge();
  }
  function openCartDrawer() {
    closeDrawer();
    cartDrawer.classList.add('open');
    backdrop.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    renderCart();
  }
  function closeCartDrawer() {
    cartDrawer.classList.remove('open');
    backdrop.classList.add('hidden');
    if (document.getElementById('modal').classList.contains('hidden')) document.body.style.overflow = '';
  }
  document.getElementById('cart-btn').addEventListener('click', openCartDrawer);
  document.getElementById('cart-x').addEventListener('click', closeCartDrawer);
  cartDrawer.addEventListener('click', function (e) { if (e.target.closest('a')) closeCartDrawer(); });
  document.getElementById('cart-items').addEventListener('click', function (e) {
    var inc = e.target.closest('[data-inc]');
    var dec = e.target.closest('[data-dec]');
    var rem = e.target.closest('[data-remove]');
    if (inc) { cart[parseInt(inc.getAttribute('data-inc'), 10)].qty += 1; }
    else if (dec) {
      var line = cart[parseInt(dec.getAttribute('data-dec'), 10)];
      line.qty = Math.max(1, line.qty - 1);
    }
    else if (rem) { cart.splice(parseInt(rem.getAttribute('data-remove'), 10), 1); }
    else return;
    saveCart();
    renderCart();
  });
  // ---------- order tap log ----------
  // Orders finish inside the customer's own DM app, so the shop
  // can never see whether one actually went out. What it CAN see
  // is the tap: SEND ORDER and DM to Order each drop a best-effort
  // row into apparel_order_events, which the admin reads as
  // "Order taps". Fire-and-forget - never blocks the copy or the
  // IG handoff, and any failure (the apparel-order-events paste
  // not run yet, offline) is silent to the customer.
  function logOrderTap(channel, summary) {
    try {
      if (!db) return;
      db.from('apparel_order_events').insert({
        channel: channel,
        summary: String(summary || '').slice(0, 500)
      }).then(function () {}, function () {});
    } catch (e) {}
  }
  document.getElementById('modal-dm').addEventListener('click', function (e) {
    if (!curItem) return;
    // Same gate as Add to Cart: an unpicked color/size nudges and
    // stops everything - no IG handoff, no tap logged. (Sold-out
    // pieces keep their DM-to-Ask flow, which needs no pick.)
    if (!curItem.sold_out && !modalPickGate()) { e.preventDefault(); return; }
    logOrderTap('dm', curItem.name +
      (curColor ? ' — ' + curColor : '') +
      (curSize ? ' — Size ' + curSize : '') +
      (curQty > 1 ? ' — x' + curQty : '') +
      (curItem.price ? ' — ' + curItem.price : '') +
      (curItem.sold_out ? ' (sold out — DM to ask)' : ''));
  });

  function buildOrderText() {
    var lines = ['USPS APPAREL ORDER:'];
    cart.forEach(function (l) {
      lines.push(l.qty + 'x ' + l.name + (l.color ? ' \u2014 ' + l.color : '') +
        (l.size ? ' \u2014 ' + l.size : '') +
        ' - ' + fmtPrice(priceNum(l.price) * l.qty));
    });
    lines.push('Total: ' + fmtPrice(cartTotal()));
    return lines.join('\n');
  }
  function showCartSent(copied, orderText) {
    document.getElementById('cart-sent').classList.remove('hidden');
    document.getElementById('cart-sent-line').classList.toggle('hidden', !copied);
    document.getElementById('cart-order-box-wrap').classList.toggle('hidden', copied);
    if (!copied) {
      var ta = document.getElementById('cart-order-text');
      ta.value = orderText;
      ta.focus();
      ta.select();
    }
  }
  document.getElementById('cart-send').addEventListener('click', function () {
    if (!cart.length) return;
    var orderText = buildOrderText();
    logOrderTap('dm', orderText);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(orderText).then(
        function () { showCartSent(true, orderText); },
        function () { showCartSent(false, orderText); }
      );
    } else {
      showCartSent(false, orderText);
    }
  });
  document.getElementById('cart-clear').addEventListener('click', function () {
    clearCart();
  });

  // ---------- tiles ----------
  // Resolution order per category: (1) the owner's pinned photo,
  // (2) the owner's base photo, (3) the dedicated house photo in
  // TILE_IMG. Tiles NEVER borrow a listing photo — each collection
  // keeps its own artwork, so the tiles never duplicate the pieces
  // in New Drops or the shop. Pins and bases live in tiles_text on
  // the settings row as "Category | pin | base" lines (managed in
  // the admin COLLECTION TILES section); older two-field lines
  // ("Category | photo link") still read as a pin.
  var TILE_PINS = {};
  var TILE_BASES = {};
  function parseTiles(text) {
    TILE_PINS = {};
    TILE_BASES = {};
    String(text || '').split('\n').forEach(function (line) {
      var parts = line.split('|');
      if (parts.length < 2) return;
      var c = parts[0].trim();
      var pin = (parts[1] || '').trim();
      var base = (parts[2] || '').trim();
      if (!c) return;
      if (isClosetCat(c)) return; // the closet is never a collection tile - a tiles_text line cannot resurrect it
      if (pin) TILE_PINS[canonCat(c)] = pin;
      if (base) TILE_BASES[canonCat(c)] = base;
    });
  }
  function tileImgFor(c) {
    var key = canonCat(c);
    if (TILE_PINS[key]) return TILE_PINS[key];
    if (TILE_BASES[key]) return TILE_BASES[key];
    return TILE_IMG[c] || TILE_IMG[key] || '';
  }
  function renderTiles() {
    var el = document.getElementById('tiles');
    var html = shopCats().map(function (c) {
      var img = tileImgFor(c);
      var pic = img ? '<img src="' + esc(img) + '" alt="' + esc(c) + ' department" loading="lazy">'
                     : '<img src="logo.png" alt="" class="tile-logo">';
      return '<button class="tile" data-cat="' + esc(c) + '">' +
        pic + '<span>' + esc(c) + '</span></button>';
    }).join('');
    if (el.innerHTML !== html) el.innerHTML = html;
  }
  document.getElementById('tiles').addEventListener('click', function (e) {
    var t = e.target.closest('[data-cat]'); if (!t) return;
    goShop(t.getAttribute('data-cat'));
  });

  // ---------- shop view: chips + filters ----------
  function setCat(c) {
    activeCat = canonCat(c);
    onlyNew = false;
    renderChips();
    renderGrid();
  }
  function setNewFilter() {
    activeCat = 'All';
    onlyNew = true;
    renderChips();
    renderGrid();
  }
  function applyFilter(f) {
    if (f === '__new') setNewFilter();
    else setCat(f || 'All');
  }
  function renderChips() {
    var names = ['All', 'New'].concat(shopCats());
    var el = document.getElementById('shop-chips');
    var html = names.map(function (c) {
      var on = (c === 'New') ? onlyNew : (!onlyNew && canonCat(c) === activeCat);
      return '<button class="chip' + (on ? ' on' : '') + '" data-chip="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');
    if (el.innerHTML !== html) el.innerHTML = html;
  }
  document.getElementById('shop-chips').addEventListener('click', function (e) {
    var b = e.target.closest('[data-chip]'); if (!b) return;
    var c = b.getAttribute('data-chip');
    if (c === 'New') setNewFilter(); else setCat(c);
  });
  function goShop(filter) {
    pendingFilter = filter;
    if (currentRoute() === 'shop') { applyRoute(); }
    else location.hash = '#/shop';
  }
  document.querySelectorAll('[data-goto]').forEach(function (a) {
    a.addEventListener('click', function () { pendingFilter = a.getAttribute('data-goto'); });
  });

  // ---------- header search strip ----------
  var searchStrip = document.getElementById('search-strip');
  var searchInput = document.getElementById('search');
  var searchBtn = document.getElementById('top-search');
  function closeSearch() {
    searchStrip.classList.add('hidden');
    searchBtn.setAttribute('aria-expanded', 'false');
  }
  searchBtn.addEventListener('click', function () {
    var opening = searchStrip.classList.contains('hidden');
    searchStrip.classList.toggle('hidden', !opening);
    searchBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
    if (opening) searchInput.focus({ preventScroll: true });
  });
  searchInput.addEventListener('input', function (e) {
    query = e.target.value.trim().toLowerCase();
    setCat('All');
    if (currentRoute() !== 'shop') location.hash = '#/shop';
  });

  // ---------- cards, grid, rails ----------
  // Every card photo sits in the same square frame (cover crop, see
  // style.css). A few of the owner's tall phone photos need their
  // crop window shifted so the piece stays in frame - keyed by photo
  // file name; anything not listed crops from the center. A focal
  // set on the piece itself in the admin overrides this map.
  var CARD_FOCAL = {
    'closet-hermes-belt.jpg': 'center 40%',
    'closet-fendi-shorts.jpg': 'center 55%',
    'closet-celine-pants.jpg': 'center 30%'
  };
  function focalOf(item, url) {
    // A focal set on the piece itself in the admin ("X% Y%") wins
    // over the built-in filename defaults below.
    if (item && item.focal) {
      var f = String(item.focal).trim();
      if (f) return f;
    }
    var base = String(url || '').split('/').pop().split('?')[0];
    return CARD_FOCAL[base] || '';
  }
  function card(item) {
    var tags = '';
    if (item.is_new && !item.sold_out) tags = '<span class="tag">New</span>';
    // Sold out is not a corner tag anymore: the photo itself gets
    // stamped (see .sold-stamp in style.css) and desaturated.
    var stamp = item.sold_out ? '<span class="sold-stamp">Sold</span>' : '';
    var cover = coverOf(item);
    var focal = cover ? focalOf(item, cover) : '';
    var photo = cover ? '<img src="' + esc(cover) + '" alt="" loading="lazy"' +
      (focal ? ' style="object-position:' + focal + '"' : '') + '>'
      : '<div class="no-photo"><img src="logo.png" alt=""></div>';
    var vcount = variantsOf(item).length;
    return '<div class="card' + (item.sold_out ? ' soldout' : '') + '" data-item="' + item.id + '">' + tags +
      '<div class="card-photo">' + photo + stamp + '</div>' +
      '<div class="card-body"><div class="card-name">' + esc(item.name) + '</div>' +
      (item.price ? '<div class="card-price">' + esc(item.price) + '</div>' : '') +
      (vcount > 1 ? '<div class="card-colors">+' + vcount + ' ' + variantWord(item) + '</div>' : '') +
      (item.category ? '<div class="card-cat">' + esc(catDisplay(item.category)) + '</div>' : '') +
      '</div></div>';
  }
  function renderGrid() {
    var list = ITEMS.filter(function (i) {
      if (isCloset(i)) return false; // the closet lives on its own page
      if (onlyNew && !i.is_new) return false;
      if (activeCat !== 'All' && canonCat(i.category) !== activeCat) return false;
      if (query && (i.name + ' ' + (i.category || '') + ' ' + (i.details || '') + ' ' + variantsOf(i).map(function (v) { return v.label; }).join(' ')).toLowerCase().indexOf(query) === -1) return false;
      return true;
    });
    var gridEl = document.getElementById('grid');
    var gridHtml = list.map(card).join('');
    if (gridEl.innerHTML !== gridHtml) gridEl.innerHTML = gridHtml;
    document.getElementById('empty').classList.toggle('hidden',
      ITEMS.some(function (i) { return !isCloset(i); }));
    document.getElementById('drop-count').textContent = ITEMS.length
      ? list.length + (list.length === 1 ? ' piece' : ' pieces') + ' showing' : '';
  }
  // One order everywhere pieces are listed: the owner's drag order
  // (sort ascending), with created_at ascending only as a tiebreak -
  // the same order the items query loads and the shop grid shows.
  // The homepage rails used to re-sort by created_at (newest first),
  // so a drag in the admin never changed the front page.
  function bySort(a, b) {
    var sa = (a.sort === null || a.sort === undefined) ? null : Number(a.sort);
    var sb = (b.sort === null || b.sort === undefined) ? null : Number(b.sort);
    if (sa !== sb) {
      if (sa === null) return 1;
      if (sb === null) return -1;
      return sa - sb;
    }
    return String(a.created_at || '').localeCompare(String(b.created_at || ''));
  }
  function viewCard(m) {
    // View-only teaser card (mockup): name under the image, tap zooms.
    return '<div class="card view-card" data-look="' + esc(m.img) + '">' +
      '<img src="' + esc(m.img) + '" alt="" loading="lazy">' +
      '<div class="card-body"><div class="card-name">' + esc(m.name) + '</div></div></div>';
  }
  // ---------- built-in content overrides (owner-managed) ----------
  // content_text lines: piece id | photo link | state | name.
  // For a built-in teaser the id is its photo's file name without
  // the extension (img-acc-duffel for img-acc-duffel.webp); state is
  // hide or gone, both of which keep the teaser off the rail, and
  // the photo link swaps its picture. Pieces the owner adds in the
  // admin have ids starting with custom-, carry their name in the
  // fourth field, and render after the built-ins. The owner manages
  // all of this in the admin BUILT-IN CONTENT section, without
  // turning anything into a product. Empty or missing content_text
  // leaves the teasers exactly as built in.
  var CONTENT_OVERRIDES = {};
  var CONTENT_CUSTOMS = [];
  function parseContent(text) {
    CONTENT_OVERRIDES = {};
    CONTENT_CUSTOMS = [];
    String(text || '').split('\n').forEach(function (line) {
      var parts = line.split('|');
      if (parts.length < 2) return;
      var id = parts[0].trim();
      var img = (parts[1] || '').trim();
      var state = (parts[2] || '').trim();
      if (!id) return;
      if (id.indexOf('custom-') === 0) {
        if (img && state !== 'hide' && state !== 'gone') {
          CONTENT_CUSTOMS.push({ img: img, name: parts.slice(3).join('|').trim() });
        }
        return;
      }
      if (img || state === 'hide' || state === 'gone') {
        CONTENT_OVERRIDES[id] = { img: img, hide: state === 'hide' || state === 'gone' };
      }
    });
  }
  function teaserId(img) {
    return String(img || '').split('/').pop().replace(/\.[a-z0-9]+$/i, '');
  }
  function visibleTeasers() {
    var list = ACC_MOCKUPS.map(function (m) {
      var o = CONTENT_OVERRIDES[teaserId(m.img)];
      if (o && o.hide) return null;
      return { img: (o && o.img) ? o.img : m.img, name: m.name };
    }).filter(function (m) { return m; });
    CONTENT_CUSTOMS.forEach(function (c) { list.push({ img: c.img, name: c.name }); });
    return list;
  }
  // Homepage rails are a taste, not the whole shelf: each one
  // shows at most the first RAIL_CAP pieces in the owner's order
  // (7 - the 710 nod). The rest live behind the View All links and
  // the section pages, which always stay complete.
  var RAIL_CAP = 7;
  function renderRails() {
    // New Drops shows only when flagged pieces exist.
    var flagged = ITEMS.filter(function (i) { return i.is_new && !isCloset(i); }).sort(bySort);
    document.getElementById('new').classList.toggle('hidden', flagged.length === 0);
    var rnEl = document.getElementById('rail-new');
    var rnHtml = flagged.slice(0, RAIL_CAP).map(card).join('');
    if (rnEl.innerHTML !== rnHtml) rnEl.innerHTML = rnHtml;
    // Featured rails are always visible: real product cards once the
    // category has products, mockup teaser cards until then.
    var acc = ITEMS.filter(function (i) { return i.category === 'Accessories'; }).sort(bySort);
    var teasers = acc.length ? [] : visibleTeasers();
    var raEl = document.getElementById('rail-acc');
    var raHtml = acc.length ? acc.slice(0, RAIL_CAP).map(card).join('') : teasers.map(viewCard).join('');
    if (raEl.innerHTML !== raHtml) raEl.innerHTML = raHtml;
    // If every teaser is hidden and no real pieces exist, the whole
    // Accessories section folds away instead of showing an empty rail.
    document.getElementById('accessories').classList.toggle('hidden', acc.length === 0 && teasers.length === 0);
    renderMystery();
  }
  // ---------- mystery pack rail ----------
  // One product, five sizes: the rail is a built-in stage for the
  // owner's MYSTERY PACK listing, not a product of its own. The
  // whole section stays hidden until a piece with that exact name
  // exists in the live feed (hidden pieces are already filtered
  // out of ITEMS); the moment it exists, the five tier cards show,
  // each with its own box photo. Tapping a tier opens that piece's
  // page with the matching colorway already showing - the modal's
  // slides ARE the colorways, so the existing goSlide steps to it.
  var MYSTERY_TIERS = [
    { label: 'Small', price: '$100', img: 'mystery-pack-small.webp', keys: ['small'] },
    { label: 'Medium', price: '$250', img: 'mystery-pack-medium.webp', keys: ['medium'] },
    { label: 'Large', price: '$500', img: 'mystery-pack-large.webp', keys: ['large'] },
    { label: 'XL', price: '$1000', img: 'mystery-pack-xl.webp', keys: ['xl', 'extra large'] },
    { label: '2X', price: '$2500', img: 'mystery-pack-2x.webp', keys: ['2x'] }
  ];
  function mysteryItem() {
    return ITEMS.filter(function (i) {
      return String(i.name || '').trim().toUpperCase() === 'MYSTERY PACK';
    })[0] || null;
  }
  function renderMystery() {
    var sec = document.getElementById('mystery');
    var rail = document.getElementById('rail-mystery');
    if (!sec || !rail) return;
    var item = mysteryItem();
    sec.classList.toggle('hidden', !item);
    if (!item) { if (rail.innerHTML) rail.innerHTML = ''; return; }
    // The rail mirrors the listing itself: a tier card exists only
    // while the listing carries that colorway, wearing the
    // colorway's own photo and price - so an admin edit (new photo,
    // new price, a tier removed) moves the front and the product
    // page together. The bundled box photos and prices remain only
    // as the fallback for a listing with no colorways at all.
    var vs = variantsOf(item);
    var html = MYSTERY_TIERS.map(function (t, i) {
      var img = t.img;
      var price = t.price;
      if (vs.length) {
        var match = null;
        vs.forEach(function (v) {
          if (match) return;
          var lbl = String(v.label || '').toLowerCase();
          t.keys.forEach(function (k) { if (lbl.indexOf(k) !== -1) match = v; });
        });
        if (!match && vs.length === MYSTERY_TIERS.length) match = vs[i];
        if (!match) return '';
        img = shotsOf(match)[0] || img;
        var tail = String(match.label || '').split(' - ').pop().trim();
        if (tail.charAt(0) === '$') price = tail;
      }
      return '<div class="card" data-mystery-tier="' + i + '">' +
        '<div class="card-photo"><img src="' + img + '" alt="" loading="lazy"></div>' +
        '<div class="card-body"><div class="card-name">' + t.label + '</div>' +
        '<div class="card-price">' + price + '</div>' +
        '<div class="card-cat">Mystery Pack</div></div></div>';
    }).join('');
    if (rail.innerHTML !== html) rail.innerHTML = html;
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-mystery-tier]');
    if (!c) return;
    var item = mysteryItem();
    if (!item) return;
    var ti = parseInt(c.getAttribute('data-mystery-tier'), 10);
    var tier = MYSTERY_TIERS[ti];
    openModal(item);
    // Preselect the tapped tier's colorway when the piece carries
    // colorways: match by label first (a tier name inside the
    // colorway's name), then by position when the piece has
    // exactly one colorway per tier. No match: the page simply
    // opens on the first colorway, as any other piece does.
    var vs = variantsOf(item);
    if (tier && vs.length > 1) {
      var idx = -1;
      vs.forEach(function (v, i) {
        if (idx !== -1) return;
        var lbl = String(v.label || '').toLowerCase();
        tier.keys.forEach(function (k) { if (lbl.indexOf(k) !== -1) idx = i; });
      });
      if (idx === -1 && vs.length === MYSTERY_TIERS.length) idx = ti;
      if (idx > 0) goSlide(firstSlideOf(vs, idx));
    }
  });
  // Probe the second-wave accessory photos: when a file loads, its
  // card takes its place in the rail (order preserved by splice slot).
  ACC_MOCKUPS_EXTRA.forEach(function (m, idx) {
    var probe = new Image();
    probe.onload = function () {
      ACC_MOCKUPS.splice(6 + idx, 0, m);
      renderRails();
    };
    probe.src = m.img;
  });

  // ---------- modal + zoom lightbox ----------
  var curMedia = [];
  var curSlideColor = []; // per slide: which color index it belongs to (colorway pieces)
  var curIdx = 0;
  var curItem = null;
  var curSize = null;
  var curColor = null;
  var curQty = 1;
  // Item-to-item navigation inside the modal: the sequence is the
  // rendered order of the list the shopper opened the piece from
  // (a rail, the shop grid, the closet grid), captured at the tap.
  // The arrows step through it without closing the modal; the ends
  // stop (no wrap) and a one-piece list shows no arrows at all.
  var curSeq = null;
  var curSeqIdx = -1;
  function seqFromCard(c) {
    var box = c.closest('.rail, .grid');
    if (!box) return null;
    var out = [];
    box.querySelectorAll('[data-item]').forEach(function (el) {
      var m = ITEMS.filter(function (i) { return i.id === el.getAttribute('data-item'); })[0];
      if (m && out.indexOf(m) === -1) out.push(m);
    });
    return out.length ? out : null;
  }
  function goItem(d) {
    if (!curSeq || curSeq.length < 2) return;
    var n = curSeqIdx + d;
    if (n < 0 || n >= curSeq.length) return; // ends stop - no wrap-around
    openModal(curSeq[n], curSeq);
  }
  function sizeList(item) {
    if (!item || !item.sizes || /one\s*size/i.test(String(item.sizes))) return [];
    var parts = String(item.sizes).split(/[,\/]/).map(function (s) { return s.trim(); })
      .filter(function (s) { return s; });
    if (parts.length === 1 && /\s/.test(parts[0])) {
      parts = parts[0].split(/\s+/).filter(function (s) { return s; });
    }
    // No cap on the number of options: phone cases carry one option
    // per phone model (8+ long names), and a cap here used to silently
    // hide ALL sizes on the piece's page once a list passed 8 entries -
    // the piece looked like it never updated.
    return parts;
  }
  // The options a piece's page actually offers. A closet piece is
  // one-of-one: its whole sizes value IS the single option ("EU 42",
  // "Men's M") and must never be split into pieces by the parser.
  function sizeOptions(item) {
    if (isCloset(item)) {
      var s = String((item && item.sizes) || '').trim();
      return s ? [s] : [];
    }
    return sizeList(item);
  }
  // Gallery thumb labels never guess at angles: the owner's
  // photos are not ordered front/back, so a position label lied
  // (a neckline close-up wore a BACK tag). The first photo is the
  // COVER - the same word the admin tags it with - and the rest
  // are plain numbers.
  function angleLabel(i) { return i === 0 ? 'COVER' : String(i + 1); }
  function syncModalUI() {
    var ds = document.getElementById('mdots');
    if (ds) for (var i = 0; i < ds.children.length; i++) ds.children[i].className = 'mdot' + (i === curIdx ? ' on' : '');
    var th = document.getElementById('mthumbs');
    if (th) for (var j = 0; j < th.children.length; j++) th.children[j].classList.toggle('on', j === curIdx);
    var z = document.getElementById('mzoom');
    if (z) z.style.display = (curMedia[curIdx] && curMedia[curIdx].t === 'img') ? 'flex' : 'none';
    // Colorway pieces: every slide belongs to a color, so whichever
    // color the showing slide belongs to is the selected color -
    // keep the chips in step.
    var vs = variantsOf(curItem);
    var sci = curSlideColor[curIdx];
    if (vs.length && sci !== undefined && vs[sci]) {
      curColor = vs[sci].label;
      var cc = document.getElementById('modal-colors');
      if (cc) for (var k = 0; k < cc.children.length; k++) {
        var ci = cc.children[k].getAttribute ? cc.children[k].getAttribute('data-color') : null;
        if (ci !== null && ci !== undefined) {
          cc.children[k].classList.toggle('on', parseInt(ci, 10) === sci);
        }
      }
    }
  }
  function goSlide(idx) {
    var track = document.getElementById('mtrack'); if (!track) return;
    curIdx = Math.max(0, Math.min(curMedia.length - 1, idx));
    track.scrollTo({ left: curIdx * track.clientWidth, behavior: 'smooth' });
    syncModalUI();
  }
  function openModal(item, seq) {
    if (!item || isHidden(item)) return; // a hidden piece never opens
    curSeq = (seq && seq.length) ? seq : [item];
    curSeqIdx = curSeq.indexOf(item);
    if (curSeqIdx === -1) { curSeq = [item]; curSeqIdx = 0; }
    curItem = item; // set first: syncModalUI reads it during setup
    var vs = variantsOf(item);
    // Colorway pieces get one slide per shot, the colors laid end
    // to end: swiping walks a color's shots and then steps into
    // the next color, and tapping a color jumps to its first shot.
    // The first color is preselected.
    curSlideColor = [];
    curMedia = vs.length ? (function () {
      var out = [];
      vs.forEach(function (v, ci) {
        shotsOf(v).forEach(function (u) {
          curSlideColor.push(ci);
          out.push({ t: 'img', u: u });
        });
      });
      return out;
    })() : mediaOf(item);
    curIdx = 0;
    curColor = vs.length ? vs[0].label : null;
    var media = curMedia;
    var slides = media.map(function (m) {
      return m.t === 'vid'
        ? '<div class="mslide"><video src="' + esc(m.u) + '" controls playsinline preload="metadata"></video></div>'
        : '<div class="mslide"><img src="' + esc(m.u) + '" alt=""></div>';
    }).join('');
    if (!slides) slides = '<div class="mslide"><div class="no-photo"><img src="logo.png" alt=""></div></div>';
    var dots = '';
    for (var d = 0; d < media.length; d++) dots += '<span class="mdot' + (d === 0 ? ' on' : '') + '"></span>';
    var multi = media.length > 1;
    var thumbs = '';
    if (multi) {
      var shotSeen = {};
      thumbs = '<div class="mthumbs" id="mthumbs">' + media.map(function (m, i) {
        var pic = m.t === 'vid'
          ? '<span class="mthumb-vid">&#9654;</span>'
          : '<img src="' + esc(m.u) + '" alt="">';
        var lbl;
        if (vs.length) {
          var sci = curSlideColor[i];
          shotSeen[sci] = (shotSeen[sci] || 0) + 1;
          lbl = shotSeen[sci] === 1 ? esc(vs[sci].label) : String(shotSeen[sci]);
        } else {
          lbl = angleLabel(i);
        }
        return '<button class="mthumb' + (i === 0 ? ' on' : '') + '" data-thumb="' + i + '">' + pic +
          '<span class="mthumb-label">' + lbl + '</span></button>';
      }).join('') + '</div>';
    }
    document.getElementById('modal-media').innerHTML =
      '<div class="mtrack" id="mtrack">' + slides + '</div>' +
      (multi ? '<button class="mnav prev" id="mprev" aria-label="Previous angle">&#8249;</button>' +
               '<button class="mnav next" id="mnext" aria-label="Next angle">&#8250;</button>' : '') +
      '<button class="mzoom" id="mzoom" aria-label="Zoom photo">&#8853;</button>' +
      (curSeq.length > 1 ? '<button class="mnav item-prev" id="mitem-prev" aria-label="Previous item"' +
               (curSeqIdx <= 0 ? ' disabled' : '') + '>&#8249;</button>' +
               '<button class="mnav item-next" id="mitem-next" aria-label="Next item"' +
               (curSeqIdx >= curSeq.length - 1 ? ' disabled' : '') + '>&#8250;</button>' : '') +
      (multi ? '<div class="mdots" id="mdots">' + dots + '</div>' : '') +
      (item.sold_out ? '<div class="stamp-layer"><span class="sold-stamp big">Sold</span></div>' : '') +
      thumbs;
    document.getElementById('modal-media').classList.toggle('soldout', !!item.sold_out);
    var track = document.getElementById('mtrack');
    track.addEventListener('scroll', function () {
      curIdx = Math.max(0, Math.min(curMedia.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
      syncModalUI();
      track.querySelectorAll('video').forEach(function (v) {
        if (Math.abs(v.parentElement.offsetLeft - track.scrollLeft) > track.clientWidth / 2) v.pause();
      });
    }, { passive: true });
    if (multi) {
      document.getElementById('mprev').addEventListener('click', function () { goSlide(curIdx - 1); });
      document.getElementById('mnext').addEventListener('click', function () { goSlide(curIdx + 1); });
      document.getElementById('mthumbs').addEventListener('click', function (e) {
        var b = e.target.closest('[data-thumb]'); if (b) goSlide(parseInt(b.getAttribute('data-thumb'), 10));
      });
    }
    document.getElementById('mzoom').addEventListener('click', function () {
      var m = curMedia[curIdx];
      if (m && m.t === 'img') openLightbox(m.u);
    });
    var itemPrev = document.getElementById('mitem-prev');
    var itemNext = document.getElementById('mitem-next');
    if (itemPrev) itemPrev.addEventListener('click', function () { goItem(-1); });
    if (itemNext) itemNext.addEventListener('click', function () { goItem(1); });
    syncModalUI();
    document.getElementById('modal-tags').innerHTML =
      (item.is_new && !item.sold_out ? '<span class="tag">New</span>' : '');
    document.getElementById('modal-name').textContent = item.name;
    document.getElementById('modal-price').textContent = item.price || '';
    curItem = item;
    curSize = null;
    curQty = 1;
    document.getElementById('qty-num').textContent = '1';
    // A details line can open with "Color: <value> · " - the color
    // then gets its own labeled row next to Size (below) and the
    // rest stays the details paragraph. No prefix: details render
    // exactly as written.
    var detText = String(item.details || '');
    var detColor = '';
    if (detText.indexOf('Color: ') === 0) {
      var detRest = detText.slice(7);
      var detCut = detRest.indexOf(' · ');
      var detVal = (detCut === -1 ? detRest : detRest.slice(0, detCut)).trim();
      if (detVal) {
        detColor = detVal;
        detText = detCut === -1 ? '' : detRest.slice(detCut + 3);
      }
    }
    // One-of-one closet pieces have no quantity to pick: the row hides.
    document.getElementById('modal-qty').classList.toggle('hidden', isCloset(item));
    var sizes = sizeOptions(item);
    var szEl = document.getElementById('modal-sizes');
    szEl.classList.remove('need');
    if (sizes.length) {
      // A piece with exactly one option shows it already picked -
      // there is nothing else it could be.
      if (sizes.length === 1) curSize = sizes[0];
      // One-of-one closet pieces: the single size is information,
      // not a choice - a prefilled static chip, never a button.
      var staticSize = isCloset(item) && sizes.length === 1;
      szEl.innerHTML = '<span class="size-label">Size:</span>' + sizes.map(function (s) {
        if (staticSize) return '<span class="size-chip on static">' + esc(s) + '</span>';
        return '<button class="size-chip' + (sizes.length === 1 ? ' on' : '') + '" data-size="' + esc(s) + '">' + esc(s) + '</button>';
      }).join('');
    } else {
      szEl.innerHTML = '';
    }
    var colEl = document.getElementById('modal-colors');
    colEl.classList.remove('need');
    if (vs.length > 1) {
      colEl.innerHTML = '<span class="size-label">' + (isMysteryPack(item) ? 'Tier:' : 'Color:') + '</span>' + vs.map(function (v, i) {
        return '<button class="size-chip' + (i === 0 ? ' on' : '') + '" data-color="' + i + '">' + esc(v.label) + '</button>';
      }).join('');
    } else if (detColor) {
      // No colorways to pick from, but the details named the color:
      // show it as a static, already-picked chip in the same row.
      colEl.innerHTML = '<span class="size-label">Color:</span>' +
        '<span class="size-chip on static">' + esc(detColor) + '</span>';
    } else {
      colEl.innerHTML = '';
    }
    // A Closet piece's condition grade gets its own labeled row
    // in the same filled-bubble style as Color and Size above -
    // a settled fact about a one-of-one piece, never a picker.
    // The grade lives in its own column (the closet-condition
    // paste); the Details text no longer carries it as a typed
    // sentence. No grade set: the row stays empty, as before.
    var condEl = document.getElementById('modal-condition');
    if (condEl) {
      var condVal = String(item.condition || '').trim();
      condEl.innerHTML = condVal
        ? '<span class="size-label">Condition:</span>' +
          '<span class="size-chip on static">' + esc(condVal) + '</span>'
        : '';
    }
    // Spec-row compaction: a row holding a single prefilled static
    // chip (a one-of-one piece's settled Color / Size / Condition)
    // is marked spec-static, and the stylesheet pairs those groups
    // two per line so the description and order buttons stay in
    // view. Real pickers (button chips) keep full-width rows.
    ['modal-colors', 'modal-sizes', 'modal-condition'].forEach(function (id) {
      var rowEl = document.getElementById(id);
      if (rowEl) rowEl.classList.toggle('spec-static',
        !!rowEl.querySelector('.size-chip.static') && !rowEl.querySelector('button.size-chip'));
    });
    document.getElementById('modal-error').classList.add('hidden');
    var addBtn = document.getElementById('modal-add');
    addBtn.disabled = !!item.sold_out;
    addBtn.textContent = item.sold_out ? 'Sold Out' : 'Add to Cart';
    document.getElementById('modal-details').textContent = detText;
    var dm = document.getElementById('modal-dm');
    dm.textContent = item.sold_out ? 'Sold Out - DM to Ask' : 'DM to Order';
    document.getElementById('modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    // Every open (first tap or an item-to-item step) starts at the
    // top of the card with the first photo showing.
    var mcard = document.querySelector('#modal .modal-card');
    if (mcard) mcard.scrollTop = 0;
    var mbody = document.querySelector('#modal .modal-body');
    if (mbody) mbody.scrollTop = 0;
  }
  function closeModal() {
    document.querySelectorAll('#modal-media video').forEach(function (v) { v.pause(); });
    closeLightbox();
    document.getElementById('modal').classList.add('hidden');
    document.body.style.overflow = '';
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-item]');
    if (c) {
      var it = ITEMS.filter(function (i) { return i.id === c.getAttribute('data-item'); })[0];
      if (it) openModal(it, seqFromCard(c));
    }
  });
  // Desktop keyboards: left/right arrows step through the same
  // sequence while the modal is up. The zoom lightbox owns the
  // arrows while it is open, and typing keeps them.
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (document.getElementById('modal').classList.contains('hidden')) return;
    if (!document.getElementById('lightbox').classList.contains('hidden')) return;
    goItem(e.key === 'ArrowLeft' ? -1 : 1);
  });
  // Closet cards + mockup teaser cards open the zoom lightbox.
  document.addEventListener('click', function (e) {
    var f = e.target.closest('[data-look]');
    if (f) openLightbox(f.getAttribute('data-look'));
  });
  document.getElementById('modal-x').addEventListener('click', closeModal);
  document.getElementById('modal').addEventListener('click', function (e) {
    if (e.target === this) closeModal();
  });
  document.getElementById('modal-sizes').addEventListener('click', function (e) {
    var b = e.target.closest('[data-size]'); if (!b) return;
    curSize = b.getAttribute('data-size');
    this.querySelectorAll('.size-chip').forEach(function (ch) {
      ch.classList.toggle('on', ch === b);
    });
    document.getElementById('modal-error').classList.add('hidden');
    document.getElementById('modal-sizes').classList.remove('need');
  });
  document.getElementById('modal-colors').addEventListener('click', function (e) {
    var b = e.target.closest('[data-color]'); if (!b) return;
    var idx = parseInt(b.getAttribute('data-color'), 10);
    var vs = variantsOf(curItem);
    if (vs[idx]) curColor = vs[idx].label;
    document.getElementById('modal-error').classList.add('hidden');
    document.getElementById('modal-colors').classList.remove('need');
    goSlide(firstSlideOf(vs, idx));
  });
  function setQty(n) {
    curQty = Math.max(1, Math.min(9, n));
    document.getElementById('qty-num').textContent = String(curQty);
  }
  document.getElementById('qty-minus').addEventListener('click', function () { setQty(curQty - 1); });
  document.getElementById('qty-plus').addEventListener('click', function () { setQty(curQty + 1); });
  // The modal's pick gate, shared by Add to Cart and DM to Order:
  // an unpicked color or size shows its nudge and returns false.
  function modalPickGate() {
    if (variantsOf(curItem).length && !curColor) {
      var cerr = document.getElementById('modal-error');
      cerr.textContent = isMysteryPack(curItem) ? 'Pick a tier first' : 'Pick a color first';
      cerr.classList.remove('hidden');
      document.getElementById('modal-colors').classList.add('need');
      return false;
    }
    if (sizeOptions(curItem).length && !curSize) {
      var err = document.getElementById('modal-error');
      err.textContent = 'Pick a size first';
      err.classList.remove('hidden');
      document.getElementById('modal-sizes').classList.add('need');
      return false;
    }
    return true;
  }
  document.getElementById('modal-add').addEventListener('click', function () {
    if (!curItem || curItem.sold_out) return;
    if (!modalPickGate()) return;
    addToCart(curItem, curSize, curQty, curColor);
    var btn = this;
    btn.disabled = true;
    btn.textContent = 'Added';
    setTimeout(function () {
      btn.disabled = false;
      btn.textContent = 'Add to Cart';
    }, 1200);
  });

  // ---------- lightbox zoom (pinch / double-tap / drag) ----------
  var lb = document.getElementById('lightbox');
  var lbImg = document.getElementById('lb-img');
  var lbScale = 1, lbX = 0, lbY = 0;
  function lbApply() {
    lbImg.style.transform = 'translate(' + lbX + 'px,' + lbY + 'px) scale(' + lbScale + ')';
  }
  function lbReset() { lbScale = 1; lbX = 0; lbY = 0; lbApply(); }
  function openLightbox(src) {
    lbImg.src = src;
    lbReset();
    lb.classList.remove('hidden');
  }
  function closeLightbox() {
    if (lb.classList.contains('hidden')) return;
    lb.classList.add('hidden');
    lbReset();
  }
  document.getElementById('lb-x').addEventListener('click', closeLightbox);
  lb.addEventListener('click', function (e) { if (e.target === lb || e.target.id === 'lb-stage') closeLightbox(); });

  var pinchD = 0, dragId = null, dragSX = 0, dragSY = 0, baseX = 0, baseY = 0, lastTap = 0;
  function touchDist(t) {
    var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }
  lbImg.addEventListener('touchstart', function (e) {
    if (e.touches.length === 2) { pinchD = touchDist(e.touches); dragId = null; }
    else if (e.touches.length === 1) {
      var now = Date.now();
      if (now - lastTap < 300) { // double-tap toggles zoom
        if (lbScale > 1) lbReset(); else { lbScale = 2.2; lbApply(); }
        lastTap = 0;
        e.preventDefault();
        return;
      }
      lastTap = now;
      dragId = e.touches[0].identifier; dragSX = e.touches[0].clientX; dragSY = e.touches[0].clientY;
      baseX = lbX; baseY = lbY;
    }
  }, { passive: false });
  lbImg.addEventListener('touchmove', function (e) {
    if (e.touches.length === 2 && pinchD > 0) {
      var d = touchDist(e.touches);
      lbScale = Math.max(1, Math.min(4, lbScale * (d / pinchD)));
      pinchD = d;
      if (lbScale === 1) { lbX = 0; lbY = 0; }
      lbApply();
      e.preventDefault();
    } else if (e.touches.length === 1 && dragId !== null && lbScale > 1) {
      lbX = baseX + (e.touches[0].clientX - dragSX);
      lbY = baseY + (e.touches[0].clientY - dragSY);
      lbApply();
      e.preventDefault();
    }
  }, { passive: false });
  lbImg.addEventListener('touchend', function (e) {
    if (e.touches.length < 2) pinchD = 0;
    if (e.touches.length === 0) dragId = null;
  });
  lbImg.addEventListener('wheel', function (e) {
    e.preventDefault();
    lbScale = Math.max(1, Math.min(4, lbScale + (e.deltaY < 0 ? 0.25 : -0.25)));
    if (lbScale === 1) { lbX = 0; lbY = 0; }
    lbApply();
  }, { passive: false });
  lbImg.addEventListener('dblclick', function () {
    if (lbScale > 1) lbReset(); else { lbScale = 2.2; lbApply(); }
  });

  // ---------- install sheet ("Get the app") ----------
  // Shows once per phone: a dismissal is stamped and the sheet stays
  // away for 30 days. Once the app is installed (standalone display
  // mode, navigator.standalone, or the appinstalled event) it never
  // shows again. Timing: on the second visit it comes up right away;
  // on a first visit it waits about 12 seconds - and only ever on
  // the home view, never over the cart, a piece, or the zoom.
  var INSTALL_STAMP = 'usps-apparel-install-dismissed';
  var INSTALL_DONE = 'usps-apparel-installed';
  var VISITS_KEY = 'usps-apparel-visits';
  var deferredPrompt = null;
  var installShown = false;
  var installAttempts = 0;
  function isInstalled() {
    try {
      if (localStorage.getItem(INSTALL_DONE) === '1') return true;
    } catch (e) {}
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
  }
  function installDismissedRecently() {
    try {
      var t = parseInt(localStorage.getItem(INSTALL_STAMP) || '0', 10);
      return !!t && (Date.now() - t) < 30 * 24 * 3600 * 1000;
    } catch (e) { return false; }
  }
  function stampInstallDismissed() {
    try { localStorage.setItem(INSTALL_STAMP, String(Date.now())); } catch (e) {}
  }
  function stampInstalled() {
    try { localStorage.setItem(INSTALL_DONE, '1'); } catch (e) {}
  }
  // ---------- in-app browser detection + install guide bar ----------
  // Most traffic arrives from Instagram via Linktree, i.e. inside an
  // in-app WebView - and a WebView can never install a web app, so
  // the install sheet is useless there (its "Add to Home Screen"
  // steps point at a Share menu the WebView does not have). In-app
  // visitors get a slim guide bar instead, telling them to open the
  // page in a real browser. detectInApp() names the host app from
  // the user agent ('' = a real browser).
  function detectInApp(ua) {
    ua = String(ua || '');
    if (/Instagram/i.test(ua)) return 'instagram';
    if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return 'facebook';
    if (/TikTok|musical_ly|BytedanceWebview/i.test(ua)) return 'tiktok';
    if (/Snapchat/i.test(ua)) return 'snapchat';
    if (/Twitter/i.test(ua)) return 'twitter';
    if (/;\s*wv\)/.test(ua)) return 'webview';
    return '';
  }
  function installGuideText(ua) {
    ua = String(ua || '');
    if (/Android/i.test(ua)) return 'Want the app? Tap \u22EE \u2192 Open in Chrome \u2014 the install button lives there.';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'Want the app? Tap \u22EF \u2192 Open in Safari \u2014 the install button lives there.';
    return 'Want the app? Tap \u22EF (or Share) \u2192 Open in Safari / Chrome \u2014 the install button lives there.';
  }
  var IN_APP = detectInApp(navigator.userAgent);
  // Dismissal is remembered for the session only - next visit in the
  // WebView, the bar offers the way out again.
  var GUIDE_STAMP = 'usps-apparel-guide-dismissed';
  var guideShown = false;
  var guideAttempts = 0;
  function guideDismissed() {
    try { return sessionStorage.getItem(GUIDE_STAMP) === '1'; } catch (e) { return false; }
  }
  function maybeShowGuide() {
    if (guideShown || isInstalled() || guideDismissed()) return;
    var blocked = currentRoute() !== 'home' ||
      !document.getElementById('modal').classList.contains('hidden') ||
      !document.getElementById('lightbox').classList.contains('hidden') ||
      drawer.classList.contains('open') || cartDrawer.classList.contains('open');
    if (blocked) {
      guideAttempts++;
      if (guideAttempts <= 3) setTimeout(maybeShowGuide, 5000);
      return;
    }
    guideShown = true;
    showGuide();
  }
  function showGuide() {
    document.getElementById('install-guide-text').textContent =
      installGuideText(navigator.userAgent);
    document.getElementById('install-guide').classList.remove('hidden');
    updateTopBubble();
  }
  function closeGuide() {
    try { sessionStorage.setItem(GUIDE_STAMP, '1'); } catch (e) {}
    document.getElementById('install-guide').classList.add('hidden');
    updateTopBubble();
  }
  document.getElementById('install-guide-x').addEventListener('click', closeGuide);

  // ---------- back-to-top bubble ----------
  // House-style bubble, bottom right: fades/slides in once the visitor
  // has scrolled ~600px, hides again near the top, and smooth-scrolls
  // back up on tap. While the install guide bar is visible the bubble
  // stacks above it (.above-guide) so the two never collide; the cart
  // and menu drawers ride at a higher z-index and cover it when open.
  var TOP_BUBBLE_AT = 600;
  function topBubbleVisible(scrollY) { return scrollY > TOP_BUBBLE_AT; }
  function updateTopBubble() {
    var bubble = document.getElementById('top-bubble');
    if (!bubble) return;
    var y = window.scrollY || window.pageYOffset || 0;
    bubble.classList.toggle('show', topBubbleVisible(y));
    var guide = document.getElementById('install-guide');
    var guideUp = !!guide && !guide.classList.contains('hidden');
    bubble.classList.toggle('above-guide', guideUp);
  }
  document.getElementById('top-bubble').addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  window.addEventListener('scroll', updateTopBubble, { passive: true });
  updateTopBubble();
  // ---------- end back-to-top bubble ----------
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
  });
  window.addEventListener('appinstalled', function () {
    stampInstalled();
    closeInstall();
  });
  function showInstall() {
    var sheet = document.getElementById('install-sheet');
    document.getElementById('install-backdrop').classList.remove('hidden');
    sheet.classList.remove('hidden');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { sheet.classList.add('open'); });
    });
  }
  function closeInstall() {
    var sheet = document.getElementById('install-sheet');
    if (!sheet || sheet.classList.contains('hidden')) return;
    sheet.classList.remove('open');
    document.getElementById('install-backdrop').classList.add('hidden');
    setTimeout(function () { sheet.classList.add('hidden'); }, 320);
  }
  function maybeShowInstall() {
    if (IN_APP) return; // WebView - guide bar only, never the sheet
    if (installShown || isInstalled() || installDismissedRecently()) return;
    var blocked = currentRoute() !== 'home' ||
      !document.getElementById('modal').classList.contains('hidden') ||
      !document.getElementById('lightbox').classList.contains('hidden') ||
      drawer.classList.contains('open') || cartDrawer.classList.contains('open');
    if (blocked) {
      installAttempts++;
      if (installAttempts <= 3) setTimeout(maybeShowInstall, 8000);
      return;
    }
    installShown = true;
    showInstall();
  }
  var visitCount = 0;
  try {
    visitCount = parseInt(localStorage.getItem(VISITS_KEY) || '0', 10) + 1;
    localStorage.setItem(VISITS_KEY, String(visitCount));
  } catch (e) {}
  if (IN_APP) {
    // In-app WebView: no sheet, ever - the guide bar instead.
    if (!isInstalled() && !guideDismissed()) setTimeout(maybeShowGuide, 1200);
  } else if (!isInstalled() && !installDismissedRecently()) {
    if (visitCount >= 2) setTimeout(maybeShowInstall, 1500);
    else setTimeout(maybeShowInstall, 12000);
  }
  document.getElementById('install-go').addEventListener('click', function () {
    if (deferredPrompt) {
      var dp = deferredPrompt;
      deferredPrompt = null;
      dp.prompt();
      dp.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') stampInstalled();
        else stampInstallDismissed();
        closeInstall();
      });
    } else {
      // iOS (and any browser with no install prompt): two-step how-to.
      document.getElementById('install-main').classList.add('hidden');
      document.getElementById('install-steps').classList.remove('hidden');
    }
  });
  document.getElementById('install-notnow').addEventListener('click', function () {
    stampInstallDismissed();
    closeInstall();
  });
  document.getElementById('install-done').addEventListener('click', function () {
    stampInstallDismissed();
    closeInstall();
  });
  document.getElementById('install-backdrop').addEventListener('click', function () {
    stampInstallDismissed();
    closeInstall();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && installShown &&
        !document.getElementById('install-sheet').classList.contains('hidden')) {
      stampInstallDismissed();
      closeInstall();
    }
  });

  // ---------- drop calendar ----------
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DROPS = {}; // 'YYYY-MM-DD' -> label, from settings drops_text
  var calView = new Date(); calView.setDate(1);
  var calSel = '';
  function parseDrops(text) {
    DROPS = {};
    String(text || '').split('\n').forEach(function (line) {
      var i = line.indexOf('|');
      if (i === -1) return;
      var d = line.slice(0, i).trim();
      var label = line.slice(i + 1).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && label) DROPS[d] = label;
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function renderCalendar() {
    var y = calView.getFullYear(), m = calView.getMonth();
    document.getElementById('cal-month').textContent = MONTHS[m] + ' ' + y;
    var offset = (new Date(y, m, 1).getDay() + 6) % 7; // weeks start on Monday
    var days = new Date(y, m + 1, 0).getDate();
    var cells = '';
    for (var b = 0; b < offset; b++) cells += '<div class="cal-cell blank"></div>';
    for (var d = 1; d <= days; d++) {
      var key = y + '-' + pad2(m + 1) + '-' + pad2(d);
      if (DROPS.hasOwnProperty(key)) {
        cells += '<button class="cal-cell has-drop' + (key === calSel ? ' sel' : '') +
          '" data-day="' + key + '">' + d + '<span class="cal-dot"></span></button>';
      } else {
        cells += '<div class="cal-cell">' + d + '</div>';
      }
    }
    var calEl = document.getElementById('cal-grid');
    if (calEl.innerHTML !== cells) calEl.innerHTML = cells;
  }
  document.getElementById('cal-grid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-day]'); if (!b) return;
    var key = b.getAttribute('data-day');
    calSel = key;
    renderCalendar();
    var p = key.split('-');
    var label = MONTHS_SHORT[parseInt(p[1], 10) - 1] + ' ' + parseInt(p[2], 10) + ' \u2014 ' + DROPS[key];
    document.getElementById('cal-label').textContent = label;
  });
  document.getElementById('cal-prev').addEventListener('click', function () {
    calView.setMonth(calView.getMonth() - 1); renderCalendar();
  });
  document.getElementById('cal-next').addEventListener('click', function () {
    calView.setMonth(calView.getMonth() + 1); renderCalendar();
  });

  // ---------- contact form ----------
  function looksLikeEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s); }
  document.getElementById('ct-submit').addEventListener('click', function () {
    var st = document.getElementById('ct-status');
    var name = document.getElementById('ct-name').value.trim();
    var contact = document.getElementById('ct-contact').value.trim();
    var message = document.getElementById('ct-message').value.trim();
    if (!name || !looksLikeEmail(contact) || !message) {
      st.textContent = 'Fill in your name, a valid email, and a comment first.';
      return;
    }
    if (!db) { st.textContent = 'Could not send — try again in a moment.'; return; }
    var btn = this;
    btn.disabled = true;
    st.textContent = 'Sending...';
    db.from('apparel_messages').insert({ name: name, contact: contact, message: message }).then(function (r) {
      btn.disabled = false;
      if (r.error) { st.textContent = 'Could not send: ' + r.error.message; return; }
      document.getElementById('contact-area').innerHTML =
        '<p class="ct-success">Message received. We reply by email - watch your inbox.</p>';
    });
  });

  // ---------- stay updated (email list) ----------
  document.getElementById('su-submit').addEventListener('click', function () {
    var st = document.getElementById('su-status');
    var email = document.getElementById('su-email').value.trim();
    if (!looksLikeEmail(email)) {
      st.textContent = 'Enter a valid email to join the list.';
      return;
    }
    if (!db) { st.textContent = 'Could not join — try again in a moment.'; return; }
    var btn = this;
    btn.disabled = true;
    db.from('apparel_emails').insert({ email: email }).then(function (r) {
      btn.disabled = false;
      if (r.error && r.error.code !== '23505') { // 23505 = already on the list
        st.textContent = 'Could not join: ' + r.error.message;
        return;
      }
      document.getElementById('su-area').innerHTML =
        '<p class="su-success">You are on the list.</p>';
    });
  });

  // ---------- hash router ----------
  // #/ = home, #/shop, #/closet, #/about, #/faq, #/contact are views.
  // #/closet is the closet's own page - it is NOT one of the shop
  // categories and never mixes with the shop grid.
  // Plain home anchors (#new, #collections, #calendar,
  // #stay-updated, #top) show home and scroll to the section.
  var ROUTES = { shop: 'view-shop', closet: 'view-closet', about: 'view-about', faq: 'view-faq', contact: 'view-contact' };
  function currentRoute() {
    var h = location.hash.replace(/^#\/?/, '');
    return ROUTES[h] ? h : 'home';
  }
  function applyRoute() {
    var route = currentRoute();
    var targetId = route === 'home' ? 'view-home' : ROUTES[route];
    document.querySelectorAll('.pageview').forEach(function (v) {
      v.classList.toggle('hidden', v.id !== targetId);
    });
    if (route === 'shop' && pendingFilter !== null) {
      applyFilter(pendingFilter);
      pendingFilter = null;
    }
    if (route === 'home') {
      var anchor = location.hash.replace(/^#\/?/, '');
      var el = anchor && document.getElementById(anchor);
      if (el && document.getElementById('view-home').contains(el)) {
        el.scrollIntoView();
        return;
      }
      if (anchor === 'top' || anchor === '') window.scrollTo(0, 0);
      return;
    }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', applyRoute);

  // ---------- sossa's closet (real listings, own page) ----------
  // Closet pieces are ordinary apparel_items in the "Sossa's Closet"
  // category - real listings with a price and an Add to Cart, not
  // caption cards. The home section is a slider rail of the same
  // product cards the rest of the store uses (tap opens the piece,
  // like any other listing); the whole rotation lives on its own
  // page at #/closet. With no closet pieces stocked yet, the rail
  // space carries the centered "Coming Soon" block instead. The
  // closet used to render from the lookbook_text settings value
  // (photo | caption lines); that mechanism is retired - the field
  // stays in the settings row but nothing reads it for the closet.
  function closetItems() {
    return ITEMS.filter(isCloset).sort(bySort);
  }
  function closetSoonBlock() {
    return '<div class="closet-soon-block">' +
      '<div class="closet-soon-title">Coming Soon</div>' +
      '<div class="closet-soon-line">The rotation opens soon.</div></div>';
  }
  // The closet page splits into its own little sections - Tops,
  // Bottoms, Shoes, Accessories - from each piece's closet_cat
  // (set in the admin; the closet-cat paste adds the column).
  // Matching is forgiving about case and stray spaces, the same
  // way closet-name matching is. A piece with no section (or a
  // value that names none of these) shows under All only. The
  // filter lives ONLY on the closet page: the home rail is never
  // filtered, and closet pieces stay out of the shop grid, the
  // shop chips and search exactly as before.
  var CLOSET_SECTIONS = ['Tops', 'Bottoms', 'Shoes', 'Accessories'];
  var closetFilter = 'All';
  function closetSectionOf(item) {
    var raw = normCatName(item && item.closet_cat).toLowerCase();
    if (!raw) return '';
    for (var i = 0; i < CLOSET_SECTIONS.length; i++) {
      if (CLOSET_SECTIONS[i].toLowerCase() === raw) return CLOSET_SECTIONS[i];
    }
    return '';
  }
  function renderCloset() {
    var list = closetItems();
    var el = document.getElementById('closet-row');
    var html = list.length ? list.slice(0, RAIL_CAP).map(card).join('') : closetSoonBlock();
    if (el.innerHTML !== html) el.innerHTML = html;
    document.getElementById('closet').classList.remove('hidden');
    // Section chips: All plus one chip per section that actually
    // has a piece in it. If the picked section empties out (a
    // piece moved or was hidden), the filter falls back to All.
    var present = CLOSET_SECTIONS.filter(function (s) {
      return list.some(function (i) { return closetSectionOf(i) === s; });
    });
    if (closetFilter !== 'All' && present.indexOf(closetFilter) === -1) closetFilter = 'All';
    var chipsEl = document.getElementById('closet-chips');
    if (chipsEl) {
      chipsEl.classList.toggle('hidden', present.length === 0);
      var chtml = ['All'].concat(present).map(function (s) {
        return '<button class="chip' + (closetFilter === s ? ' on' : '') +
          '" data-cchip="' + esc(s) + '">' + esc(s) + '</button>';
      }).join('');
      if (chipsEl.innerHTML !== chtml) chipsEl.innerHTML = chtml;
    }
    var grid = document.getElementById('closet-grid');
    if (grid) {
      var shown = closetFilter === 'All' ? list
        : list.filter(function (i) { return closetSectionOf(i) === closetFilter; });
      var ghtml = shown.map(card).join('');
      if (grid.innerHTML !== ghtml) grid.innerHTML = ghtml;
    }
    var va = document.getElementById('closet-viewall-row');
    if (va) va.classList.toggle('hidden', list.length === 0);
  }
  var closetChipsEl = document.getElementById('closet-chips');
  if (closetChipsEl) {
    closetChipsEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cchip]'); if (!b) return;
      closetFilter = b.getAttribute('data-cchip');
      renderCloset();
    });
  }

  // ---------- hero photo (owner-managed in the admin) ----------
  // hero_text is one line: photo link | Caption. When it names a
  // photo, that photo and caption are the hero; when it is empty
  // (or the column does not exist yet) the built-in hoodie photo
  // is the hero instead. The figure in the HTML starts EMPTY -
  // just the purple placeholder band - and the winning photo is
  // preloaded, then faded in, so a refresh can never flash the
  // wrong photo before the settings arrive.
  var HERO_FALLBACK_SRC = 'img-hoodie.webp';
  var HERO_FALLBACK_ALT = 'USPS back-print hoodie, front and back';
  var HERO_FALLBACK_CAP = 'The back-print hoodie - USPS by Sossa';
  var heroShown = false;
  var heroSrc = null;
  function showHero(src, capText, altText) {
    // Same photo as already shown: nothing to do. A DIFFERENT photo
    // (the owner changed it since the snapshot was taken) is allowed
    // through and swaps in once preloaded - the old one stays up
    // until then, so there is still never a wrong-photo flash.
    if (heroShown && heroSrc === src) return;
    var fig = document.getElementById('hero-fig-el');
    var img = document.getElementById('hero-img-el');
    if (!img) { heroShown = true; return; }
    var pre = new Image();
    pre.onload = function () {
      heroShown = true;
      heroSrc = src;
      img.src = src;
      img.alt = altText || capText || '';
      var cap = document.getElementById('hero-cap-el');
      if (cap) {
        cap.textContent = capText || '';
        cap.classList.toggle('hidden', !capText);
      }
      if (fig) fig.classList.remove('is-loading');
      img.classList.add('is-in');
    };
    pre.onerror = function () {
      if (src !== HERO_FALLBACK_SRC) {
        showHero(HERO_FALLBACK_SRC, HERO_FALLBACK_CAP, HERO_FALLBACK_ALT);
      } else if (fig) {
        heroShown = true;
        heroSrc = src;
        fig.classList.remove('is-loading');
      }
    };
    pre.src = src;
  }
  function renderHero(text) {
    var line = String(text || '').split('\n')[0];
    var i = line.indexOf('|');
    var u = (i === -1 ? line : line.slice(0, i)).trim();
    var c = i === -1 ? '' : line.slice(i + 1).trim();
    if (!u) { showHero(HERO_FALLBACK_SRC, HERO_FALLBACK_CAP, HERO_FALLBACK_ALT); return; }
    showHero(u, c, c);
  }

  // ---------- admin draft preview ----------
  // The owner edits pieces in the admin into a draft (localStorage,
  // this same phone) and opens the shop with ?preview=1 to see it
  // before publishing. When the flag is set AND a non-empty draft
  // exists, items render from the draft merged over the live rows,
  // a PREVIEW bar rides at the bottom of the screen, and nothing
  // merged is ever written into the shop's own snapshot cache -
  // the real shop on this phone stays the real shop.
  var DRAFT_KEY = 'usps-apparel-draft-v1';
  var previewDraft = null;
  try {
    if (/[?&]preview=1/.test(location.search)) {
      var pd = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (pd && ((pd.inserts && pd.inserts.length) ||
          (pd.deletes && pd.deletes.length) ||
          (pd.upserts && Object.keys(pd.upserts).length) || pd.order)) {
        previewDraft = pd;
      }
    }
  } catch (e) {}
  function mergeDraftItems(rows) {
    var del = {};
    (previewDraft.deletes || []).forEach(function (id) { del[String(id)] = true; });
    var ups = previewDraft.upserts || {};
    var out = [];
    (rows || []).forEach(function (it) {
      if (del[String(it.id)]) return;
      out.push(ups[String(it.id)] || it);
    });
    (previewDraft.inserts || []).forEach(function (r) { out.push(r); });
    if (previewDraft.order) {
      var pos = {}, fb = {};
      previewDraft.order.forEach(function (id, i) { pos[String(id)] = i; });
      out.forEach(function (it, i) { fb[String(it.id)] = i; });
      out.sort(function (a, b) {
        var pa = String(a.id) in pos ? pos[String(a.id)] : 100000 + fb[String(a.id)];
        var pb = String(b.id) in pos ? pos[String(b.id)] : 100000 + fb[String(b.id)];
        return pa - pb;
      });
      // The rails order by the sort field, so keep it in step
      // with the staged order (in-memory only - never persisted).
      out.forEach(function (it, i) { it.sort = (i + 1) * 10; });
    }
    return out;
  }

  // ---------- load ----------
  // Refresh-glitch fix. The page used to ship empty shells (empty
  // rails, empty tiles, a "Coming Soon" closet, an empty grid) and
  // rebuild every section via innerHTML as each of the three
  // Supabase fetches landed at its own moment - so a refresh while
  // scrolled down showed the page collapse, ghost and repaint in
  // stages, and the browser clamped the scroll as heights vanished.
  // Now the last good data is kept in a localStorage snapshot and
  // rendered synchronously on load, so the page is whole before
  // first paint and scroll restoration has full height to land on.
  // The fresh fetch then applies ONLY the slices whose data actually
  // changed (every render function also skips its innerHTML write
  // when the HTML would be identical), and a changed slice pins the
  // scroll position across its re-render so nothing jumps under a
  // scrolled visitor.
  var SNAP_KEY = 'usps-apparel-snapshot-v1';
  var snap = { settings: null, cats: null, items: null };
  var snapFP = { settings: '', cats: '', items: '' };
  function fpOf(v) { try { return JSON.stringify(v || null); } catch (e) { return ''; } }
  function settingsSubset(d) {
    if (!d) return null;
    return {
      announcement: d.announcement || '', about_text: d.about_text || '',
      hero_text: d.hero_text || '', lookbook_text: d.lookbook_text || '',
      content_text: d.content_text || '', tiles_text: d.tiles_text || '',
      drops_text: d.drops_text || '', instagram: d.instagram || ''
    };
  }
  function persistSnap() {
    try { localStorage.setItem(SNAP_KEY, JSON.stringify(snap)); } catch (e) {}
  }
  function applySettings(d) {
    var s = settingsSubset(d);
    if (!s) { renderHero(''); return; }
    if (s.announcement) setMarquee(s.announcement);
    if (s.about_text) document.getElementById('about-text').textContent = s.about_text;
    renderHero(s.hero_text);
    parseContent(s.content_text);
    renderRails();
    parseTiles(s.tiles_text);
    renderTiles();
    parseDrops(s.drops_text);
    renderCalendar();
    if (s.instagram) {
      var ig = 'https://ig.me/m/' + String(s.instagram).replace(/^@/, '');
      document.querySelectorAll('.ig-link').forEach(function (a) { a.setAttribute('href', ig); });
    }
  }
  function applyItems(rows) {
    ITEMS = visibleItems(rows);
    renderGrid();
    renderRails();
    renderTiles();
    renderCloset();
  }
  // 1) Snapshot first: the last good page, rendered synchronously.
  try {
    var savedSnap = JSON.parse(localStorage.getItem(SNAP_KEY) || 'null');
    if (savedSnap) {
      snap.settings = savedSnap.settings || null;
      snap.cats = savedSnap.cats || null;
      snap.items = savedSnap.items || null;
      snapFP.settings = fpOf(snap.settings);
      snapFP.cats = fpOf(snap.cats);
      snapFP.items = fpOf(snap.items);
      if (snap.items) ITEMS = visibleItems(previewDraft ? mergeDraftItems(snap.items) : snap.items);
      if (snap.cats && snap.cats.length) CATS = snap.cats.filter(function (n) { return !isClosetCat(n); });
    }
  } catch (e) {}
  if (snap.settings) applySettings(snap.settings);
  renderDrawerCats();
  renderTiles();
  renderChips();
  renderGrid();
  renderRails();
  renderCloset();
  renderCart();
  renderCalendar();
  applyRoute();
  if (previewDraft) {
    var pb = document.createElement('div');
    pb.className = 'preview-bar';
    pb.innerHTML = 'Preview — not live <a href="index.html">See the real shop</a>';
    document.body.appendChild(pb);
  }
  if (!db) { if (!snap.settings) renderHero(''); return; } // config not pasted yet - page still renders, built-in hero shows
  // 2) Fresh fetch: apply only the slices that actually changed.
  function applyFresh(kind, data, apply) {
    var fp = fpOf(data);
    if (snap[kind] !== null && fp === snapFP[kind]) return; // unchanged - leave the DOM (and the scroll) alone
    var y = window.scrollY || window.pageYOffset || 0;
    snap[kind] = data;
    snapFP[kind] = fp;
    persistSnap();
    apply(data);
    if ((window.scrollY || window.pageYOffset || 0) !== y) window.scrollTo(0, y);
  }
  db.from('apparel_settings').select('*').eq('id', 1).single().then(function (r) {
    if (r.data) applyFresh('settings', settingsSubset(r.data), applySettings);
    else if (!snap.settings) renderHero('');
  }, function () { if (!snap.settings) renderHero(''); });
  db.from('apparel_categories').select('*').order('sort').then(function (r) {
    if (r.data && r.data.length) {
      applyFresh('cats', r.data.map(function (c) { return c.name; }), function (names) {
        // The closet category exists in the table for the admin, but
        // it is not a shop collection: no tile, no chip, no drawer link.
        CATS = names.filter(function (n) { return !isClosetCat(n); });
        renderDrawerCats(); renderTiles(); renderChips();
      });
    }
  });
  db.from('apparel_items').select('*').order('sort').order('created_at').then(function (r) {
    if (r.data) {
      if (previewDraft) {
        // Preview: render the draft over the fresh live rows, but
        // keep the snapshot cache holding the LIVE rows only.
        snap.items = r.data;
        snapFP.items = fpOf(r.data);
        persistSnap();
        applyItems(mergeDraftItems(r.data));
      } else {
        applyFresh('items', r.data, applyItems);
      }
    }
  });
})();
