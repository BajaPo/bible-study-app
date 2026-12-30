// Service worker: opens the app without a connection. Must stay at the top level, beside index.html.
// App files come from the network when it answers, so an update shows on the next online visit with
// nothing to bump here. Without a connection, the last copy is used. offline.js saves the Bible text.
// Add any new file the app needs to SHELL. If a font or icon changes, give it a new file name.
const CACHE = 'bsn-shell';
const SHELL = ['./', 'data.js', 'store.js', 'offline.js', 'app.js', 'manifest.webmanifest',
  'fonts/study-display.woff2', 'fonts/quicksand.woff2', 'fonts/quicksand-ext.woff2', 'fonts/quicksand-viet.woff2',
  'fonts/yellowtail.woff2', 'fonts/yellowtail-ext.woff2', 'icons/icon-192.png'];
const WAIT = 4000;   // ms before a weak connection gives way to the saved copy

const here = new URL('./', self.location).href;
const files = new Set(SHELL.map(f => new URL(f, here).href));

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(SHELL.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  let url = e.request.url.split(/[?#]/)[0];
  if (url === here + 'index.html') url = here;
  if (url.startsWith(here + 'bible/') || url.startsWith(here + 'fonts/') || url.startsWith(here + 'icons/'))
    e.respondWith(caches.match(url, { ignoreVary: true }).then(r => r || fetch(e.request)));
  else if (files.has(url)) e.respondWith(fresh(e, url));
});

async function fresh(e, url) {
  const saved = await caches.match(url, { ignoreVary: true });
  const net = fetch(url, { cache: 'no-cache' }).then(async r => {
    if (!r.ok) throw Error(r.status);
    const copy = r.clone();
    await caches.open(CACHE).then(c => c.put(url, copy)).catch(() => {});   // storage full: still show the page
    return r;
  });
  if (!saved) return net;
  e.waitUntil(net.catch(() => {}));
  return Promise.race([net, new Promise(ok => setTimeout(ok, WAIT, saved))]).catch(() => saved);
}
