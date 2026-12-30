// The installed app always fetches the newest game entry points; deliberately
// don't precache game builds, score/account data or multiplayer state.
const CACHE = 'hrc-pwa-offline-v1';
const SCOPE = new URL(self.registration.scope);
const OFFLINE = new URL('pwa-offline.html', SCOPE).href;
const GAME_PAGES = new Set(['', 'play.html', 'index.html', 'motorway-mayhem.html', 'car-football.html']);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add(new Request(OFFLINE, {cache:'reload'}))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('hrc-pwa-offline-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname) || !GAME_PAGES.has(url.pathname.slice(SCOPE.pathname.length))) return;

  event.respondWith((async () => {
    try {
      // Revalidate even when launching from the same app icon. No stale game
      // code and no cache-first navigation that would pin players to old builds.
      const response = await fetch(request, {cache:'no-cache'});
      if (response.status < 500) return response;
    } catch (_) {}
    return (await caches.match(OFFLINE)) || new Response('Hancock Racing needs an internet connection. Reconnect and reopen the app.', {status:503,headers:{'Content-Type':'text/plain;charset=UTF-8'}});
  })());
});
