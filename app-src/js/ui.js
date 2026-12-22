/* Shared helpers for all pages. */
(function () {
  'use strict';
  var UI = {};
  UI.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  UI.money = function (n, cur) {
    n = Number(n) || 0;
    var s = Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
    return (n < 0 ? '−' : '') + (cur == null ? '₹' : String(cur).replace(/[<>&"']/g, '')) + s;
  };
  UI.time = function (iso) { return iso ? new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''; };
  UI.dateTime = function (iso) {
    return iso ? new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  };
  UI.ago = function (iso) {
    var m = Math.max(0, Math.floor(((window.DB ? DB.now() : Date.now()) - Date.parse(iso)) / 6e4));
    return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min ago';
  };
  UI.param = function (k) { return new URLSearchParams(location.search).get(k) || ''; };
  UI.toast = function (msg) {
    var t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  };
  UI.local = function (k, v) {
    try {
      if (v === undefined) { var x = localStorage.getItem(k); return x == null ? null : JSON.parse(x); }
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v));
    } catch (e) { return null; }
  };
  UI.session = function (k, v) {
    try {
      if (v === undefined) return sessionStorage.getItem(k);
      if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v);
    } catch (e) { return null; }
  };
  // QR code as inline SVG (uses js/qrcode.js)
  UI.qrSvg = function (text) {
    var q = qrcode(0, 'M'); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  };
  // UPI payment link understood by GPay, PhonePe, Paytm, BHIM etc.
  UI.upiLink = function (s, amount, note) {
    if (!s.upiId) return '';
    return 'upi://pay?pa=' + encodeURIComponent(s.upiId) + '&pn=' + encodeURIComponent(s.upiName || s.name) +
      '&am=' + Number(amount).toFixed(2) + '&cu=INR&tn=' + encodeURIComponent(note || 'Bill');
  };
  // Resize a photo the owner picks so it stays small (stored in the browser for this demo).
  UI.readImage = function (file, max, type) {
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type)) return rej(new Error('Please choose a photo (JPG or PNG).'));
      var fr = new FileReader();
      fr.onerror = function () { rej(new Error('Could not read that photo.')); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { rej(new Error('Could not open that photo.')); };
        img.onload = function () {
          var k = Math.min(1, max / Math.max(img.width, img.height));
          var c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL(type || 'image/jpeg', 0.8));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  };
  // Sounds (browsers allow sound only after the first tap on the page)
  var ctx = null;
  UI.unlockAudio = function () {
    try { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) {}
  };
  // Kitchen, waiter and owner screens: tell staff when a guest cancels their order.
  // Food Cart: "pack for home" is kept at the start of the order note, so every screen sees it.
  UI.PACK = '🥡 PACK FOR HOME';
  UI.packNote = function (pack, note) { note = (note || '').trim(); return pack ? UI.PACK + (note ? ' · ' + note : '') : note; };
  UI.isPack = function (o) { return !!(o && o.note && o.note.indexOf(UI.PACK) === 0); };
  // ---- Phone back button: closes the open popup or goes back one tab instead of leaving the website.
  var bStack = [], bSkip = 0;
  UI.backPush = function (close) { bStack.push(close); try { history.pushState({ edb: bStack.length }, ''); } catch (e) {} };
  UI.backDrop = function (close) {
    var i = bStack.lastIndexOf(close); if (i < 0) return;
    bStack.splice(i, 1);
    if (history.state && history.state.edb) { bSkip++; history.back(); }
  };
  window.addEventListener('popstate', function () {
    if (bSkip) { bSkip--; return; }
    var f = bStack.pop();
    if (f) f();
    else if (history.state && history.state.edb) history.back(); // an old popup step: skip it
  });
  // Watches a page's popup layer: opening it adds a back step, closing it removes the step.
  UI.topFix = function (el) {
    if (!el) return;
    var set = function () { document.documentElement.style.setProperty('--toph', el.offsetHeight + 'px'); };
    set();
    if (window.ResizeObserver) { if (UI._tfo) UI._tfo.disconnect(); UI._tfo = new ResizeObserver(set); UI._tfo.observe(el); }
  };
  UI.backLayer = function (el, close) {
    var on = false, fn = function () { on = false; close(); };
    new MutationObserver(function () {
      var has = !!el.innerHTML.trim();
      if (has && !on) { on = true; UI.backPush(fn); } else if (!has && on) { on = false; UI.backDrop(fn); }
    }).observe(el, { childList: true });
  };

  // Food Cart: Open / Closed button for the kitchen and owner screens.
  UI.openBtn = function (S, cls) {
    var on = S.cartOpen !== false;
    if (!document.getElementById('openbtn-css')) {
      var st = document.createElement('style'); st.id = 'openbtn-css';
      st.textContent = '.openbtn{display:inline-flex;align-items:center;gap:10px;padding:6px 12px 6px 6px;border-radius:999px;border:0;font:inherit;font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap}' +
        '.openbtn i{position:relative;width:46px;height:26px;border-radius:999px;background:#c9c2ba;transition:background .2s}' +
        '.openbtn i:after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .2s}' +
        '.openbtn.is-open{background:#e3f6e8;color:#14692f}.openbtn.is-open i{background:#22a447}.openbtn.is-open i:after{transform:translateX(20px)}' +
        '.openbtn.is-closed{background:#fde4e2;color:#a8281f}';
      document.head.appendChild(st);
    }
    return '<button class="' + (cls || '') + ' openbtn ' + (on ? 'is-open' : 'is-closed') + '" data-open="' + (on ? '0' : '1') + '" role="switch" aria-checked="' + on + '" aria-label="Cart open or closed"><i></i>' + (on ? 'Open' : 'Closed') + '</button>';
  };
  UI.toggleOpen = function (btn) {
    var open = btn.dataset.open === '1';
    if (!confirm(open ? 'Open the cart? Customers can order by QR.' : 'Close the cart? Customers cannot order until you open it again.')) return;
    btn.disabled = true;
    DB.setOpen(open).then(function () { UI.toast(open ? '🟢 Cart is open · taking orders' : '🔴 Cart is closed'); }, function (er) { btn.disabled = false; UI.toast(er.userMessage || 'Could not save'); });
  };
  UI.cancelAlerts = function () {
    var seen = null;
    function check() {
      var now = DB.now(), list = DB.orders(now - 6 * 36e5).filter(function (o) { return o.cancelled_at; });
      if (seen) list.forEach(function (o) {
        if (seen[o.id]) return;
        UI.toast('✕ ' + UI.tableLabel(o.table) + ' cancelled by customer' + (o.refund_due ? ' · give back ' + UI.money(o.refund_due, (DB.settings() || {}).currency) + ' cash' : '')); UI.beep(o.refund_due ? 3 : 2, 440);
      });
      seen = {}; list.forEach(function (o) { seen[o.id] = 1; });
    }
    check(); DB.onChange(check);
  };
  UI.beep = function (times, freq) {
    if (!ctx) return;
    for (var i = 0; i < (times || 1); i++) {
      var t0 = ctx.currentTime + i * 0.28, o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = freq || 880;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + 0.25);
    }
  };
  // Apply the restaurant's brand colour
  // Plan colours for the staff screens (no background pictures): Starter = cream, Growth = sage, Pro = dark green and gold.
  // The demo can show any of them with ?theme=starter|growth|pro.
  // Demo pages can preview a plan with ?plan=cart|starter|growth|pro (live pages get the plan from the server).
  UI.plan = function () {
    var c = window.QM_CONFIG || (window.QM_CONFIG = {}), m = location.search.match(/[?&]plan=(cart|starter|growth|pro)\b/);
    if (!c.api && m) c.plan = m[1];
    return c.plan || '';
  };
  UI.cart = function () { return UI.plan() === 'cart'; };
  // Owner's panel colour: repaints the top bar (and the active tab line) on staff panels. '' keeps the plan's colour.
  UI.panelColor = function (c) {
    var el = document.getElementById('ed-pc');
    if (!/^#[0-9a-f]{6}$/i.test(c || '')) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('style'); el.id = 'ed-pc'; document.head.appendChild(el); }
    el.textContent = 'header{background:' + c + ' !important}nav button.on{border-bottom-color:' + c + '}';
  };
  UI.theme = function (page) {
    var q = (location.search.match(/[?&]theme=(cart|starter|growth|pro)/) || [])[1];
    var plan = q || (window.QM_CONFIG && window.QM_CONFIG.plan) || 'growth';
    if (['cart', 'starter', 'growth', 'pro'].indexOf(plan) < 0) plan = 'growth';
    var T = {
      cart: { hd: '#3d2b1c', bg: '#f7efe3', card: '#fffcf7', line: '#eadbc6', head: 'rgba(52,36,22,.72)', bodyFade: 'rgba(247,239,227,.88)', accent: '#c0712a', nav: 'rgba(255,252,247,.92)' },
      starter: { hd: '#3a4338', bg: '#f4efe6', card: '#fffdf9', line: '#e4dccf', head: 'rgba(38,44,36,.72)', bodyFade: 'rgba(246,241,233,.86)', accent: '#5f7a5a', nav: 'rgba(255,253,249,.92)' },
      growth: { hd: '#2e4d3b', bg: '#eef1e6', card: '#fdfefb', line: '#dbe2d0', head: 'rgba(32,58,44,.70)', bodyFade: 'rgba(238,242,230,.88)', accent: '#3f6b51', nav: 'rgba(250,252,246,.92)' },
      pro: { hd: '#10261a', bg: '#f3f0e6', card: '#fffdf7', line: '#e3dcc8', head: 'rgba(8,24,14,.15)', bodyFade: 'rgba(245,241,231,.90)', accent: '#b8913a', nav: 'rgba(255,253,247,.94)' }
    }[plan];
    var css = page === 'kitchen'
      ? 'body{background:#141814}header{background:#17241b}'
      : ':root{--bg:' + T.bg + ';--card:' + T.card + ';--line:' + T.line + ';--accent:' + T.accent + '}' +
        (plan === 'pro' ? 'html,body{min-height:100%}html{background:' + T.bg + '}body{background:radial-gradient(ellipse at top,#fbf8ef,' + T.bg + ') fixed}' : 'body{background:' + T.bg + '}') +
        'header{background:' + T.hd + ' !important;color:#fff}' +
        'nav{background:' + T.nav + ';backdrop-filter:blur(8px)}' +
        'nav button.on{border-bottom-color:' + T.accent + '}' +
        '.tbl.closed{--top:rgba(255,255,255,.62);--c:#cbc2b4}.tbl.closed .st{background:rgba(255,255,255,.8)}' +
        (plan === 'pro' ? 'header{box-shadow:inset 0 -2px 0 #b8913a}header .who{background:rgba(184,145,58,.25);color:#f3dfa6}' : '');
    // Frosted glass on cards, lists, pop-ups and bars, so the theme shows through softly. Browsers without
    // backdrop-filter keep the solid look.
    var bf = function (b) { return 'backdrop-filter:' + b + ';-webkit-backdrop-filter:' + b + ';'; };
    var glass = page === 'kitchen'
      ? '.ticket{background:rgba(38,34,29,.58);' + bf('blur(16px) saturate(1.3)') + 'border:1px solid rgba(255,255,255,.08);box-shadow:0 10px 30px rgba(0,0,0,.35)}' +
        'header{' + bf('blur(10px)') + '}.empty,.col .empty{background:rgba(255,255,255,.03);' + bf('blur(6px)') + '}'
      : '.card,.row,.item,.pend,.tabs,.login form{background:rgba(255,255,255,.6);' + bf('blur(16px) saturate(1.4)') + 'border-color:rgba(255,255,255,.75);box-shadow:0 6px 24px rgba(28,40,30,.08)}' +
        '.modal{background:rgba(255,255,255,.8);' + bf('blur(24px) saturate(1.5)') + 'border:1px solid rgba(255,255,255,.85);box-shadow:0 24px 60px rgba(10,20,14,.25)}' +
        '.scrim{background:rgba(18,26,20,.3);' + bf('blur(6px)') + '}' +
        '.field{background:rgba(255,255,255,.78)}.ord{background:rgba(255,255,255,.5)}' +
        'nav{' + bf('blur(14px) saturate(1.4)') + '}' +
        (plan === 'pro' ? '.card,.row,.item,.pend{border-color:rgba(184,145,58,.22)}' : '');
    css += '@supports ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){' + glass + '}';
    var st = document.createElement('style'); st.id = 'plan-theme'; st.textContent = '@media screen{' + css + '}'; // never on printed bills and KOTs
    document.head.appendChild(st);
    document.documentElement.setAttribute('data-plan', plan);
  };
  UI.brand = function (s) {
    if (s && /^#[0-9a-f]{6}$/i.test(s.color)) document.documentElement.style.setProperty('--brand', s.color);
  };
  // Printable 80 mm receipt (thermal printer size); also used on screen.
  // Bills made without internet carry their own series, e.g. F1-7.
  UI.receipt = function (b, s) {
    var m = function (n) { return UI.money(n, s.currency); }, e = UI.esc;
    var upi = b.status !== 'paid' && b.status !== 'cancelled' ? UI.upiLink(s, b.total, 'Bill ' + b.number) : '';
    return '<div class="receipt">' +
      (s.logo ? '<img class="r-logo" src="' + e(s.logo) + '" alt="">' : '') +
      '<div class="r-name">' + e(s.name) + '</div>' +
      '<div class="r-small">' + e(s.address) + (s.phone ? '<br>Ph: ' + e(s.phone) : '') + (s.gstin ? '<br>GSTIN: ' + e(s.gstin) : '') + (s.fssai ? '<br>FSSAI: ' + e(s.fssai) : '') + '</div>' +
      '<div class="r-title">' + (b.status === 'cancelled' ? 'CANCELLED BILL' : b.gst_rate && s.gstin ? 'TAX INVOICE' : s.gstin ? 'BILL OF SUPPLY' : 'BILL') + '</div>' +
      (b.gst_rate && s.gstin ? '<div class="r-small">SAC 996331 · Restaurant service</div>' : '') +
      '<div class="r-row r-small"><span>Bill No: ' + b.number + '</span><span>' + e(UI.isTakeaway(b.table) ? 'TAKEAWAY #' + String(b.table).slice(3) : 'Table: ' + b.table) + '</span></div>' +
      '<div class="r-row r-small"><span>' + UI.dateTime(b.created_at) + '</span><span>' + (b.customer ? e(b.customer) : '') + '</span></div>' +
      '<table class="r-items"><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amt</th></tr></thead><tbody>' +
      b.lines.map(function (l) { return '<tr><td>' + e(l.name) + '</td><td>' + l.qty + '</td><td>' + l.price + '</td><td>' + l.amount.toFixed(2) + '</td></tr>'; }).join('') +
      '</tbody></table>' +
      '<div class="r-row"><span>Sub total</span><span>' + m(b.subtotal) + '</span></div>' +
      (b.discount ? '<div class="r-row"><span>Discount</span><span>−' + m(b.discount) + '</span></div>' : '') +
      (b.gst_rate ? '<div class="r-row"><span>CGST @ ' + b.gst_rate / 2 + '%</span><span>' + m(b.cgst) + '</span></div><div class="r-row"><span>SGST @ ' + b.gst_rate / 2 + '%</span><span>' + m(b.sgst) + '</span></div>' : '') +
      (b.round_off ? '<div class="r-row"><span>Round off</span><span>' + (b.round_off > 0 ? '+' : '') + b.round_off.toFixed(2) + '</span></div>' : '') +
      '<div class="r-row r-total"><span>TOTAL</span><span>' + m(b.total) + '</span></div>' +
      (b.reward ? '<div class="r-row r-small"><span>Loyalty reward used</span><span>' + e(b.reward) + '</span></div>' : '') +
      (b.status === 'paid' ? '<div class="r-paid">PAID · ' + e(b.method) + '</div>' : '') +
      (b.points != null && s.loyaltyGoal ? '<div class="r-small" style="margin-top:6px">⭐ Loyalty points: ' + b.points + ' of ' + s.loyaltyGoal + (b.points >= s.loyaltyGoal ? '<br>🎁 Reward unlocked for your next visit!' : '<br>' + (s.loyaltyGoal - b.points) + ' more visit' + (s.loyaltyGoal - b.points > 1 ? 's' : '') + ' to unlock your reward') + '</div>' :
        b.status === 'unpaid' && (b.phone || b.loyal) ? '<div class="r-small" style="margin-top:6px">⭐ You earn 1 loyalty point when you pay this bill</div>' : '') +
      (upi ? '<div class="r-upi">' + UI.qrSvg(upi) + '<div class="r-small">Scan with any UPI app to pay ' + m(b.total) + '<br>' + e(s.upiId) + '</div></div>' : '') +
      (!b.gst_rate && s.gstin ? '<div class="r-small" style="margin-top:6px">Composition taxable person, not eligible to collect tax on supplies</div>' : '') +
      '<div class="r-small r-foot">' + e(s.billFooter || '') + '</div></div>';
  };
  // "TA-5" is takeaway token 5; anything else is a table name.
  UI.isTakeaway = function (t) { return /^TA-/.test(String(t || '')); };
  // Halls (Pro plan): AC, Rooftop, Family… Table "AC-3" is table 3 of the hall with code AC.
  UI.halls = function (s) {
    var pro = !(window.DB && DB.live) || (window.QM_CONFIG && QM_CONFIG.plan === 'pro');
    return pro && s && s.halls && s.halls.length ? s.halls : [];
  };
  UI.hallOf = function (t) {
    var m = /^([A-Z]{1,5})-(\d+)$/.exec(String(t || '')); if (!m || m[1] === 'TA') return null;
    var s = null; try { s = UI._s || (UI._s = DB.settings()); } catch (e) {}
    var h = (s && s.halls || []).filter(function (x) { return x.code === m[1]; })[0];
    return { name: h ? h.name : m[1], code: m[1], n: m[2] };
  };
  // Every table id, hall by hall: [{ hall: {name, code} | null, tables: ['AC-1', …] }]
  UI.tableGroups = function (s) {
    if (UI.cart()) return []; // a food cart has no tables, only token orders
    var hs = UI.halls(s);
    if (!hs.length) { var t = []; for (var i = 1; i <= (s.tables || 12); i++) t.push(String(i)); return [{ hall: null, tables: t }]; }
    return hs.map(function (h) { var t = []; for (var i = 1; i <= h.tables; i++) t.push(h.code + '-' + i); return { hall: h, tables: t }; });
  };
  UI.allTables = function (s) { return [].concat.apply([], UI.tableGroups(s).map(function (g) { return g.tables; })); };
  UI.tableLabel = function (t) {
    t = String(t || ''); if (t.toUpperCase() === 'TA') return UI.cart() ? 'Token order' : 'Takeaway';
    if (UI.isTakeaway(t)) return (UI.cart() ? 'Token #' : 'Takeaway #') + t.slice(3);
    var h = UI.hallOf(t); return h ? h.name + ' · Table ' + h.n : 'Table ' + t;
  };
  // The guest's note for one dish, shown under its name on staff screens and on the KOT.
  UI.lnote = function (l) { return l.note ? '<small style="display:block;font-weight:700">✎ ' + UI.esc(l.note) + '</small>' : ''; };
  // KOT (Kitchen Order Ticket) for an 80 mm thermal printer. Several orders print one after another.
  UI.kot = function (o, s) {
    var e = UI.esc, n = o.items.reduce(function (a, l) { return a + l.qty; }, 0);
    return '<div class="kot">' +
      '<div class="k-name">' + e(s.name || '') + '</div>' +
      '<div class="k-title">KOT · KITCHEN ORDER</div>' +
      '<div class="k-row"><span>KOT No: <b>' + o.number + '</b></span><span class="k-tbl">' + e(UI.tableLabel(o.table)) + '</span></div>' +
      '<div class="k-row k-small"><span>' + UI.dateTime(o.created_at) + '</span><span>' + e(o.name || '') + '</span></div>' +
      '<table class="k-items"><thead><tr><th>Qty</th><th>Item</th></tr></thead><tbody>' +
      o.items.map(function (l) { return '<tr><td>' + l.qty + '</td><td>' + e(l.name) + UI.lnote(l) + '</td></tr>'; }).join('') + '</tbody></table>' +
      (o.note ? '<div class="k-note">Note: ' + e(o.note) + '</div>' : '') +
      '<div class="k-row k-small"><span>Total items: ' + n + '</span><span>' + (o.status === 'pending' ? 'Waiting for confirmation' : '') + '</span></div></div>';
  };
  // Prints the given html only (bill, KOT, QR cards). The rest of the page is hidden while printing.
  UI.print = function (html) {
    var a = document.getElementById('printArea');
    if (!a) { a = document.createElement('div'); a.id = 'printArea'; document.body.appendChild(a); }
    if (!document.getElementById('printCss')) {
      var st = document.createElement('style'); st.id = 'printCss';
      st.textContent = '#printArea{display:none}@media print{@page{margin:4mm}body>*:not(#printArea){display:none!important}#printArea{display:block!important}' +
        'html,body{background:#fff!important;background-image:none!important}.receipt,.kot{border:0!important}}' + UI.receiptCss;
      document.head.appendChild(st);
    }
    a.innerHTML = html;
    setTimeout(function () { try { window.print(); } catch (er) {} }, 60);
  };
  UI.receiptCss =
    '.receipt{width:302px;max-width:100%;margin:0 auto;background:#fff;color:#000;font:13px/1.35 ui-monospace,Menlo,Consolas,monospace;padding:16px 14px;border:1px dashed #bbb}' +
    '.receipt .r-logo{display:block;max-width:90px;max-height:70px;margin:0 auto 6px}' +
    '.receipt .r-name{text-align:center;font-weight:800;font-size:17px}' +
    '.receipt .r-small{font-size:11px;text-align:center}' +
    '.receipt .r-title{text-align:center;font-weight:700;margin:10px 0 6px;border-top:1px dashed #000;border-bottom:1px dashed #000;padding:4px 0}' +
    '.receipt .r-row{display:flex;justify-content:space-between;gap:8px;text-align:left;padding:1px 0}' +
    '.receipt .r-row.r-small{font-size:11px}' +
    '.receipt table{width:100%;border-collapse:collapse;margin:6px 0;border-top:1px dashed #000;border-bottom:1px dashed #000}' +
    '.receipt th,.receipt td{font-size:12px;padding:3px 0;text-align:right;font-weight:400}' +
    '.receipt th:first-child,.receipt td:first-child{text-align:left;width:50%}' +
    '.receipt th{font-weight:700;border-bottom:1px dashed #000}' +
    '.receipt .r-total{font-weight:800;font-size:16px;border-top:1px dashed #000;margin-top:4px;padding-top:5px}' +
    '.receipt .r-paid{text-align:center;font-weight:800;margin-top:8px;border:2px solid #000;padding:4px}' +
    '.receipt .r-upi{text-align:center;margin-top:10px}' +
    '.receipt .r-upi svg{width:150px;height:150px}' +
    '.receipt .r-foot{margin-top:10px}' +
    '.kot{width:302px;max-width:100%;margin:0 auto;background:#fff;color:#000;font:14px/1.35 ui-monospace,Menlo,Consolas,monospace;padding:12px 12px;border:1px dashed #bbb;page-break-after:always;break-after:page}' +
    '.kot:last-child{page-break-after:auto;break-after:auto}' +
    '.kot .k-name{text-align:center;font-weight:800;font-size:15px}' +
    '.kot .k-title{text-align:center;font-weight:800;margin:6px 0;border-top:1px dashed #000;border-bottom:1px dashed #000;padding:4px 0;letter-spacing:.06em}' +
    '.kot .k-row{display:flex;justify-content:space-between;gap:8px;padding:1px 0}' +
    '.kot .k-tbl{font-weight:800;font-size:17px}' +
    '.kot .k-small{font-size:11px}' +
    '.kot table{width:100%;border-collapse:collapse;margin:6px 0;border-top:1px dashed #000;border-bottom:1px dashed #000}' +
    '.kot th{text-align:left;font-size:12px;border-bottom:1px dashed #000;padding:3px 0}' +
    '.kot td{font-size:16px;font-weight:700;padding:4px 0;vertical-align:top}' +
    '.kot td:first-child,.kot th:first-child{width:44px}' +
    '.kot .k-note{font-weight:700;border:1px solid #000;padding:4px 6px;margin:4px 0}';
  // Full screen button for every staff panel. Hidden where the browser cannot do it (iPhone Safari).
  function fsOn() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function fsLabel() { return fsOn() ? '✕ Exit full screen' : '⛶ Full screen'; }
  UI.fsBtn = function (cls) {
    var ok = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    return ok ? '<button type="button" class="' + (cls || '') + '" data-fs="1">' + fsLabel() + '</button>' : '';
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-fs]'); if (!b) return;
    var d = document.documentElement;
    try {
      if (!fsOn()) (d.requestFullscreen || d.webkitRequestFullscreen).call(d);
      else (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } catch (er) {}
  });
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) {
    document.addEventListener(ev, function () { [].forEach.call(document.querySelectorAll('[data-fs]'), function (b) { if (b.getAttribute('data-fs') === 'icon') b.outerHTML = UI.fsIcon(); else b.textContent = fsLabel(); }); });
  });

  // Hand-drawn style line icons for the panel top bar. Each icon draws itself in, and moves on hover.
  var IC = {
    account: '<path d="M4.5 19.5c.6-3.4 3.6-5.6 7.6-5.5 3.8.1 6.6 2.3 7.4 5.4"/><path d="M12.2 3.6c2.4-.1 4.2 1.9 4.1 4.2-.1 2.3-1.9 4.1-4.2 4-2.3 0-4-1.9-3.9-4.2.1-2.2 1.8-3.9 4-4z"/><path class="ic-m" d="M3 9.5 1.6 11 3 12.6"/>',
    owner: '<path d="M3.6 17.6 2.8 7.4l5.1 4.3 4.2-6.9 4 7 5.2-4.4-.9 10.4z"/><path d="M3.9 20.4c5.4-.6 10.6-.6 16.3 0"/><circle class="ic-m" cx="12.1" cy="3.4" r="1.1"/>',
    manager: '<path d="M8.2 4.6H6.4c-1 0-1.7.8-1.7 1.8l.2 13c0 1 .8 1.7 1.8 1.7l10.6-.1c1 0 1.7-.8 1.7-1.8l-.1-13c0-1-.8-1.7-1.8-1.7h-1.6"/><rect x="8.3" y="2.8" width="7.3" height="3.6" rx="1.3"/><path class="ic-m" d="m8.4 12.4 1.8 1.9 3.9-4"/><path d="M8.6 17.3h6.6"/>',
    cashier: '<path d="M3.4 10.6h17.2l-1.2 9.6H4.6z"/><path d="M6.6 10.4 7.6 4h8.8l1 6.4"/><path d="M9.6 6.9h4.8"/><path class="ic-m" d="M8.2 15.3h.1M12 15.3h.1M15.8 15.3h.1"/>',
    waiter: '<path d="M3 17.6c-.2-5 4-8.8 9-8.8s9.2 3.9 9 8.8"/><path d="M1.8 17.8c6.8-.4 13.6-.4 20.4 0"/><path d="M12 6.1v2.6"/><circle cx="12" cy="5.2" r="1"/><path class="ic-m" d="M7.4 14.1c.5-1.6 1.7-2.7 3.2-3.1"/>',
    kitchen: '<path d="M7 14.2c-2.4-.2-4-2.1-3.8-4.3.2-2.1 2.1-3.6 4.2-3.4.7-2 2.4-3.3 4.6-3.3s4 1.4 4.6 3.4c2.1-.2 4 1.3 4.2 3.4.2 2.2-1.4 4.1-3.8 4.3"/><path d="M7 14l.3 6.4h9.5l.2-6.4"/><path class="ic-m" d="M10.2 17v1.2M13.8 17v1.2"/>',
    menu: '<rect x="6" y="2.6" width="12" height="18.8" rx="2.6"/><path d="M10.6 18.8h2.8"/><path class="ic-m" d="M9.3 6.8h2.2v2.2H9.3zM12.6 6.8h2.2v2.2h-2.2zM9.3 10.2h2.2v2.2H9.3zM13.6 11.2h.1"/>',
    full: '<path d="M3.6 8.6V4.1h4.6"/><path d="M15.8 3.9h4.6v4.6"/><path d="M20.4 15.6v4.5h-4.6"/><path d="M8.2 20.2H3.7v-4.6"/><path class="ic-m" d="M9.4 9.6 6.3 6.5M14.6 9.6l3.1-3.1M14.6 14.4l3.1 3.1M9.4 14.4l-3.1 3.1"/>',
    unfull: '<path d="M8.4 3.6v4.8H3.6"/><path d="M20.4 8.4h-4.8V3.6"/><path d="M15.6 20.4v-4.8h4.8"/><path d="M3.6 15.6h4.8v4.8"/>',
    home: '<rect x="3.4" y="3.6" width="7.4" height="7.4" rx="2"/><rect x="13.2" y="3.4" width="7.4" height="7.4" rx="2"/><rect x="3.6" y="13.2" width="7.4" height="7.4" rx="2"/><rect class="ic-m" x="13.4" y="13.4" width="7.2" height="7.2" rx="3.6"/>',
    bills: '<path d="M5.6 2.8h12.8v18.4l-2.2-1.4-2.1 1.4-2.1-1.4-2.1 1.4-2.1-1.4-2.2 1.4z"/><path d="M8.6 7.6h6.8M8.6 11h6.8"/><path class="ic-m" d="M8.6 14.6h3.6"/>',
    book: '<path d="M3.2 5.2c3-1 6.2-.8 8.8 1 2.6-1.8 5.8-2 8.8-1v13.6c-3-.9-6.2-.7-8.8 1.1-2.6-1.8-5.8-2-8.8-1.1z"/><path d="M12 6.2v13.6"/><path class="ic-m" d="M6 9.2c1.4-.3 2.6-.2 3.6.3M14.4 9.5c1-.5 2.2-.6 3.6-.3"/>',
    box: '<path d="M3.4 7.4 12 3.2l8.6 4.2v9.4L12 21l-8.6-4.2z"/><path d="M3.6 7.6 12 11.8l8.4-4.2"/><path d="M12 11.8V21"/><path class="ic-m" d="m7.6 5.4 8.6 4.3"/>',
    wallet: '<path d="M3.4 7.2c0-1.4 1.1-2.4 2.4-2.4h11.4v2.4"/><rect x="3.4" y="7.2" width="17.4" height="12.6" rx="2.4"/><path class="ic-m" d="M16.4 13.4h.1"/>',
    staff: '<rect x="3.4" y="4.6" width="17.2" height="16" rx="2.6"/><path d="M3.6 9.4h16.8M8 2.6v3.6M16 2.6v3.6"/><path class="ic-m" d="m8.6 14.6 2.2 2.2 4.4-4.4"/>',
    chart: '<path d="M3.6 3.6v16.8h16.8"/><path class="ic-m" d="m6.8 15.2 3.8-4.6 3.4 2.8 5.2-6.4"/>',
    star: '<path d="M12 3.2l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.5l6-.7z"/><path class="ic-m" d="M12 9.6v3.4"/>',
    gift: '<rect x="3.4" y="8.4" width="17.2" height="4" rx="1.2"/><path d="M4.8 12.4v8h14.4v-8M12 8.4v12"/><path class="ic-m" d="M12 8.2C10.6 4.6 6.8 4.4 7 6.6c.2 1.6 3.2 1.6 5 1.6 1.8 0 4.8 0 5-1.6.2-2.2-3.6-2-5 1.6z"/>',
    qr: '<rect x="3.4" y="3.4" width="6.8" height="6.8" rx="1.4"/><rect x="13.8" y="3.4" width="6.8" height="6.8" rx="1.4"/><rect x="3.4" y="13.8" width="6.8" height="6.8" rx="1.4"/><path class="ic-m" d="M14 14h2.6v2.6H14zM18.4 18.4h2.2M18.4 14v.1M14 20.4h.1"/>',
    team: '<circle cx="9" cy="8" r="3.4"/><path d="M2.8 19.6c.6-3.4 3.2-5.4 6.2-5.4s5.6 2 6.2 5.4"/><path class="ic-m" d="M15.8 4.8c1.8.2 3 1.6 2.9 3.4-.1 1.6-1.2 2.8-2.8 3M17.6 14.4c2 .6 3.4 2.4 3.8 5"/>',
    gear: '<circle class="ic-m" cx="12" cy="12" r="3"/><path d="M12 2.8l1.6 2.4 2.8-.6.6 2.8 2.4 1.6-1.4 2.6 1.4 2.6-2.4 1.6-.6 2.8-2.8-.6L12 21.2l-1.6-2.4-2.8.6-.6-2.8-2.4-1.6L6 12.4 4.6 9.8 7 8.2l.6-2.8 2.8.6z"/>',
    bag: '<path d="M4.6 8.2h14.8l-1.2 12.4H5.8z"/><path class="ic-m" d="M8.6 10.6V6.8c0-2 1.5-3.6 3.4-3.6s3.4 1.6 3.4 3.6v3.8"/>',
    spark: '<path d="M12 2.8c.6 4.6 2.6 6.6 7.2 7.2-4.6.6-6.6 2.6-7.2 7.2-.6-4.6-2.6-6.6-7.2-7.2 4.6-.6 6.6-2.6 7.2-7.2z"/><path class="ic-m" d="M19 16.4c.3 1.8 1 2.5 2.6 2.8-1.6.3-2.3 1-2.6 2.6-.3-1.6-1-2.3-2.6-2.6 1.6-.3 2.3-1 2.6-2.8z"/>',
    lock: '<rect x="4.4" y="10.6" width="15.2" height="10.2" rx="2.4"/><path class="ic-m" d="M7.8 10.4V7.6c0-2.4 1.9-4.3 4.2-4.3s4.2 1.9 4.2 4.3v2.8"/><path d="M12 14.6v2.4"/>'
  };
  UI.icon = function (k) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (IC[k] || '') + '</svg>'; };
  // A round icon button or link with a label that shows on hover/long-press.
  UI.ibtn = function (k, label, attrs, tag) {
    tag = tag || 'button';
    return '<' + tag + ' class="ib" aria-label="' + label + '" data-tip="' + label + '" ' + (attrs || '') + (tag === 'button' ? ' type="button"' : '') + '>' + UI.icon(k) + '<span class="ib-l">' + label + '</span></' + tag + '>';
  };
  UI.fsIcon = function () {
    var ok = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    return ok ? UI.ibtn(fsOn() ? 'unfull' : 'full', fsOn() ? 'Exit full screen' : 'Full screen', 'data-fs="icon"') : '';
  };
  UI.loader = window.EDLoader;   // the bill loading screen lives in loader.js
  window.UI = UI;
})();
