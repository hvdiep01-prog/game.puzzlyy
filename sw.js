/* Puzzly service worker: keeps the game playable offline.
   The game's own files and the Google Fonts are kept in a cache. Each visit shows the kept copy at once
   and fetches a fresh one in the background, so a new version shows up on the next visit.
   Videos and video sites (YouTube, TikTok…) are never kept: they always come from the network.
   Change VERSION when files are removed or renamed, so old caches are cleared. */
const VERSION = 'puzzly-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-64.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const u = new URL(r.url);
  const own = u.origin === self.location.origin, font = FONT_HOSTS.includes(u.hostname);
  if (!own && !font) return;
  if (own && /\.(mp4|m4v|webm|mov|ogv|mp3|m4a)$/i.test(u.pathname)) return;
  /* the game's page, with or without index.html in the address, is kept as one copy */
  const scope = new URL('./', self.location).pathname;
  const page = r.mode === 'navigate' && (u.pathname === scope || u.pathname === scope + 'index.html');
  const key = page ? './index.html' : r;
  e.respondWith(caches.open(VERSION).then(async c => {
    const kept = await c.match(key, { ignoreSearch: page });
    const fresh = fetch(r).then(res => {
      if (res && (res.ok || res.type === 'opaque')) c.put(key, res.clone());
      return res;
    }).catch(() => kept || Response.error());
    if (kept) { e.waitUntil(fresh.catch(() => {})); return kept; }
    return fresh;
  }));
});
