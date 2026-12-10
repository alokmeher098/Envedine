// Envedine loading screen: a POS bill made on the screen, printed, and put on the bill spike, in a short loop
// that runs only while a page is loading. Used by the restaurant screens and the website.
(function () {
  // Loading screen: a POS bill. The bill is made on the POS screen, sent to the printer, printed, torn off and pushed onto
  // the bill spike, in a short loop that repeats only while the page is loading. It goes away as soon as the page is
  // ready, and does not show at all when the page opens in under half a second.
  // Any element with data-loading="text" inside #app turns it on; when #app shows real content it finishes.
  window.EDLoader = (function () {
    var el = null, raf = 0, T = 0, last = 0, showT = 0, CYCLE = 2.1, SCENES = [[0, 0.75], [0.75, 1.45], [1.45, 2.1]];
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var PX = 133;   // left edge of the paper in the printer
    var ln = function (x, y, w, c, cls) { return '<rect' + (cls ? ' class="' + cls + '"' : '') + ' x="' + x + '" y="' + y + '" width="' + w + '" height="3" rx="1.5" fill="' + (c || '#c9c3b6') + '"/>'; };
    var BILL = '<rect x="' + PX + '" y="18" width="54" height="74" fill="#fffef9" stroke="#e2dccd"/>' +
      '<rect x="' + (PX + 14) + '" y="24" width="26" height="4" rx="2" fill="#3a3a3a"/>' + ln(PX + 6, 33, 30) + '<path d="M' + (PX + 4) + ' 40h46" stroke="#bdb6a6" stroke-dasharray="2 2"/>' +
      ln(PX + 6, 45, 26) + ln(PX + 6, 51, 34) + ln(PX + 6, 57, 22) + ln(PX + 6, 63, 30) + '<path d="M' + (PX + 4) + ' 70h46" stroke="#bdb6a6" stroke-dasharray="2 2"/>' +
      '<rect x="' + (PX + 6) + '" y="74" width="16" height="4" rx="2" fill="#3a3a3a"/><rect x="' + (PX + 32) + '" y="74" width="16" height="4" rx="2" fill="#2e7d4f"/>' +
      '<path d="M' + PX + ' 92' + ' l4.5 -4 l4.5 4'.repeat(6) + '" fill="#fffef9" stroke="#e2dccd"/>';
    var SCREEN = ['<g class="s-l">' + ln(26, 46, 34, '#3a3a3a') + '</g>', '<g class="s-l">' + ln(26, 54, 50) + '<rect x="84" y="54" width="8" height="3" rx="1.5" fill="#c9c3b6"/></g>',
      '<g class="s-l">' + ln(26, 61, 42) + '<rect x="84" y="61" width="8" height="3" rx="1.5" fill="#c9c3b6"/></g>', '<g class="s-l">' + ln(26, 68, 46) + '<rect x="84" y="68" width="8" height="3" rx="1.5" fill="#c9c3b6"/></g>',
      '<g class="s-l"><path d="M26 76h66" stroke="#cfc8b8" stroke-dasharray="2 2"/>' + ln(26, 80, 20, '#3a3a3a') + '<rect x="76" y="80" width="16" height="3" rx="1.5" fill="#2e7d4f"/></g>'];
    // Three scenes, shown one after another in the same spot: 1 the POS screen, 2 the printer, 3 the bill spike.
    var SVG = '<svg viewBox="0 0 130 170" class="ld-svg" aria-hidden="true"><defs><clipPath id="ldSlot"><rect x="100" y="0" width="120" height="99"/></clipPath></defs>' +
      '<g class="ld-sc" data-x="5">' +
        '<rect x="46" y="118" width="28" height="22" fill="#3d444a"/><rect x="32" y="138" width="56" height="8" rx="4" fill="#2c3136"/>' +
        '<rect x="12" y="30" width="96" height="92" rx="9" fill="#2c3136"/><rect x="18" y="36" width="84" height="76" rx="4" fill="#fbfaf6"/>' +
        SCREEN.join('') + '<g class="s-btn"><rect x="30" y="92" width="60" height="14" rx="7" fill="#2e7d4f"/><rect x="44" y="97.5" width="32" height="3" rx="1.5" fill="#fff"/></g></g>' +
      '<g class="ld-sc" data-x="-95">' +
        '<rect x="118" y="128" width="84" height="10" rx="3" fill="rgba(0,0,0,.12)"/><rect x="120" y="98" width="80" height="38" rx="9" fill="#2c3136"/>' +
        '<rect x="126" y="94" width="68" height="8" rx="4" fill="#3d444a"/><rect x="130" y="97" width="60" height="3" rx="1.5" fill="#111"/>' +
        '<circle cx="188" cy="118" r="3" class="ld-led" fill="#46d17a"/><rect x="128" y="112" width="30" height="4" rx="2" fill="#454c53"/><rect x="128" y="120" width="20" height="4" rx="2" fill="#454c53"/>' +
        '<g clip-path="url(#ldSlot)"><g class="ld-paper">' + BILL + '</g></g></g>' +
      '<g class="ld-sc" data-x="-187">' +
        '<ellipse cx="252" cy="152" rx="26" ry="6" fill="rgba(0,0,0,.15)"/><rect x="230" y="142" width="44" height="9" rx="4.5" fill="#5a4636"/><rect x="250.5" y="50" width="3" height="94" fill="#8d959c"/>' +
        '<g class="ld-fly">' + BILL + '</g>' +
        '<g class="ld-tip"><rect x="250.5" y="44" width="3" height="22" fill="#9aa2a9"/><circle cx="252" cy="66" r="3" fill="#e9e4d8" stroke="#cfc8b8"/></g></g></svg>';
    function css() {
      if (document.getElementById('ld-css')) return;
      var st = document.createElement('style'); st.id = 'ld-css';
      st.textContent = '.ld{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;transition:opacity .25s}' +
        '.ld.out{opacity:0;pointer-events:none}.ld-svg{width:150px;height:auto;overflow:visible}' +
        '.ld-sc{opacity:0}.ld .s-l,.ld-fly,.ld-tip{opacity:0}.ld .s-l.on{opacity:1;transition:opacity .15s}.ld .s-btn{transform-box:fill-box;transform-origin:center}.ld .s-btn.on{animation:ldTap .3s}' +
        '@keyframes ldTap{50%{transform:scale(.9);filter:brightness(1.3)}}' +
        '.ld-fly{transform-box:view-box;transform-origin:160px 55px}.ld.spike .ld-paper{opacity:0}.ld.spike .ld-fly{opacity:1;animation:ldFly .4s cubic-bezier(.45,0,.3,1) forwards}' +
        '.ld.spike .ld-tip{animation:ldTip .05s .34s forwards}' +
        '@keyframes ldFly{0%{opacity:0;transform:translate(92px,-60px) rotate(14deg)}30%{opacity:1}80%{transform:translate(92px,46px) rotate(-6deg)}100%{opacity:1;transform:translate(92px,40px) rotate(-4deg)}}' +
        '@keyframes ldTip{to{opacity:1}}.ld.printing .ld-led{animation:ldLed .5s steps(2) infinite}@keyframes ldLed{50%{fill:#1f6b3d}}' +
        '.ld p{margin:0;font:600 14px system-ui,sans-serif;opacity:.7}';
      document.head.appendChild(st);
    }
    // One round (seconds): scene 1 (0–0.75) the bill is made on the screen and Print is tapped; scene 2 (0.75–1.45)
    // the printer prints it; scene 3 (1.45–2.1) the bill drops onto the spike. Then the next round starts.
    function frame(t) {
      var dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      T += dt; if (T >= CYCLE) T = 0;
      var sc = el.querySelectorAll('.ld-sc');
      SCENES.forEach(function (w, n) {
        var a = (T - w[0]) / 0.1, b = (w[1] - T) / 0.1, o = Math.max(0, Math.min(1, a, b)), slide = a < 1 ? 14 * (1 - a) : b < 1 ? -14 * (1 - b) : 0;
        sc[n].style.opacity = o; sc[n].setAttribute('transform', 'translate(' + (+sc[n].getAttribute('data-x') + slide).toFixed(1) + ' 0)');
      });
      var ls = el.querySelectorAll('.s-l');
      for (var i = 0; i < ls.length; i++) ls[i].classList.toggle('on', T > 0.08 + i * 0.08);
      el.querySelector('.s-btn').classList.toggle('on', T > 0.5 && T < 0.7);
      var p = Math.max(0, Math.min(1, (T - 0.85) / 0.5));
      el.classList.toggle('printing', T > 0.85 && T < 1.35);
      el.querySelector('.ld-paper').setAttribute('transform', 'translate(0 ' + (82 * (1 - p)).toFixed(1) + ')');
      el.classList.toggle('spike', T >= 1.5);
      raf = requestAnimationFrame(frame);
    }
    function hide() { cancelAnimationFrame(raf); raf = 0; if (!el) return; el.classList.add('out'); var x = el; setTimeout(function () { if (x.parentNode) x.remove(); }, 220); el = null; }
    function start(text) {
      start.text = text;
      if (el) { el.querySelector('p').textContent = text || 'Loading…'; return; }
      if (!showT) showT = setTimeout(show, 500);
    }
    function show() {
      showT = 0; var text = start.text; css();
      if (!el) {
        el = document.createElement('div'); el.className = 'ld'; el.setAttribute('role', 'status');
        var dark = /kitchen/.test(location.pathname), bg = getComputedStyle(document.body).backgroundColor;
        el.style.background = dark ? '#141814' : !bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'rgb(255, 255, 255)' ? '#f4efe6' : bg;
        el.style.color = dark ? '#eef1e6' : '#1f2a22';
        el.innerHTML = SVG + '<p></p>'; document.body.appendChild(el); T = 0; last = 0;
      }
      el.querySelector('p').textContent = text || 'Loading…';
      if (still) { [].forEach.call(el.querySelectorAll('.s-l'), function (x) { x.classList.add('on'); }); el.querySelector('.ld-paper').setAttribute('transform', 'translate(0 20)'); return; }
      if (!raf) raf = requestAnimationFrame(frame);
    }
    function stop() { clearTimeout(showT); showT = 0; hide(); }
    // Watch the page: a data-loading placeholder starts the bill, real content finishes it.
    // What the page is: "Loading the admin…", "Loading the manager…" and so on.
    function pageText(href) {
      var u = new URL(href || location.href, location.href), p = u.pathname, as = (/[?&]as=(manager|cashier)\b/.exec(u.search) || [])[1];
      if (/admin\.html$/.test(p)) return as ? 'Loading the ' + as + '…' : 'Loading the admin…';
      if (/kitchen\.html$/.test(p)) return 'Loading the kitchen…';
      if (/waiter\.html$/.test(p)) return 'Loading the waiter…';
      if (/menu\.html$/.test(p)) return 'Loading the menu…';
      if (/^\/account/.test(p)) return 'Loading your account…';
      if (/^\/superadmin/.test(p)) return 'Loading the super admin…';
      if (/^\/staff/.test(p)) return 'Loading staff login…';
      if (/^\/join/.test(p)) return 'Loading your team invite…';
      if (/^\/login/.test(p)) return 'Loading login…';
      if (/^\/signup/.test(p)) return 'Loading sign up…';
      if (/^\/demo/.test(p)) return 'Loading the demo…';
      return 'Loading Envedine…';
    }
    function watch() {
      var app = document.getElementById('app'); if (!app) return;
      var check = function () { var h = app.querySelector('[data-loading]'); if (h) start(h.getAttribute('data-loading') || pageText()); else if (app.children.length) stop(); };
      new MutationObserver(check).observe(app, { childList: true });
      if (!app.children.length) start(pageText()); else check();
    }
    if (document.getElementById('app') || document.readyState !== 'loading') watch(); else document.addEventListener('DOMContentLoaded', watch);
    // Clicking a link to another page of this website: show the loading screen until the new page appears.
    // (Links the page handles itself, new tabs and downloads are left alone.)
    document.addEventListener('click', function (e) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      var u = new URL(a.href, location.href);
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
      setTimeout(function () { if (!e.defaultPrevented) start(pageText(u.href)); }, 0);
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted) stop(); });
    return { start: start, stop: stop, pageText: pageText };
  })();
})();
