// Lets the billing screen open when there is no internet. It only handles the admin (billing) page and its
// scripts: always the newest from the server first, and the copy saved on this device when that fails.
const CACHE = 'envedine-pos-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = /^\/r\/[a-z0-9-]+\/admin\.html$/.test(u.pathname);
  if (!page && !u.pathname.startsWith('/static/js/')) return;
  e.respondWith((async () => {
    const saved = () => caches.open(CACHE).then((c) => c.match(u.pathname, { ignoreVary: true }));
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
    try {
      const r = await fetch(e.request, { signal: stop.signal });
      if (r.status < 502) return r;
      return (await saved()) || r;
    } catch (err) {
      return (await saved()) || Response.error();
    } finally { clearTimeout(t); }
  })());
});
