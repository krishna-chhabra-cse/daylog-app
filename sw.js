// Daylog service worker: lets the app open with no connection and shows reminders.
// Same-origin files: the cached copy at once (so Focus opens instantly, online or not), refreshed in the background;
// when index.html, app.js or styles.css changed, open pages are told so they can offer a refresh.
// Fonts: cache first. Supabase and /api calls are never cached. Only good (r.ok) responses are stored.
const VERSION = 'daylog-v2';
const SDK_FILE = 'vendor/supabase-2.45.4.js';
// Only used while vendor/ has no copy of the sync library yet (see SDK in app.js). Remove once the file is committed.
const SDK_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
const SHELL = ['./', 'index.html', 'app.js', 'styles.css', 'config.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
// The files whose change means a new version of the app.
const APP_FILES = new Set(['index.html', 'app.js', 'styles.css']);

self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's HTTP cache, so a new version never precaches yesterday's files.
  // The sync library is optional here: a missing vendor copy must not stop the app from installing.
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))
    .then(() => c.add(new Request(SDK_FILE, { cache: 'reload' })).catch(() => {})))
    .then(() => self.skipWaiting()));
});

// Tell every open page that a newer version is cached, so it can show "New version ready · Refresh".
const announce = () => self.clients.matchAll({ type: 'window' }).then(list => list.forEach(c => c.postMessage({ type: 'daylog-update' })));

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(async keys => {
    const old = keys.filter(k => k !== VERSION);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // An update, not the first install. v1 always fetched from the network first, so its pages are already current.
    if (old.some(k => k.startsWith('daylog-') && k !== 'daylog-v1')) await announce();
  }));
});

// The name a same-origin file is cached under: every page address is the one app page.
const keyOf = (req, url) => {
  if (req.mode === 'navigate') return 'index.html';
  const p = url.pathname.slice(self.registration.scope.length - url.origin.length);
  return p || 'index.html';
};

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.hostname.endsWith('supabase.co')) return;

  if (url.origin === location.origin) {
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_vercel/')) return;
    const key = keyOf(req, url);
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(key, { ignoreSearch: true });
      // Read the old copy now: once hit is handed to the page its body is in use and can no longer be cloned.
      const before = hit && APP_FILES.has(key) ? hit.clone().text() : null;
      const fresh = fetch(req, { cache: 'no-cache' }).then(async r => {
        if (!r.ok || r.type !== 'basic') return r;
        // Compare with what was cached before storing, so pages hear about real changes only.
        if (before) {
          const [a, b] = await Promise.all([before, r.clone().text()]);
          await cache.put(key, r.clone());
          if (a !== b) announce();
        } else await cache.put(key, r.clone());
        return r;
      });
      if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }
      return fresh;
    })());
    return;
  }

  if (/^fonts.(googleapis|gstatic).com$/.test(url.hostname) || url.href === SDK_CDN) {
    e.respondWith(caches.open(VERSION).then(async cache => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) cache.put(req, r.clone());   // never opaque responses: each one takes megabytes of the photo quota
      return r;
    }));
  }
});

// A reminder from the server (meals, morning plan, night review, water, nudges, focus timers). Works with the app closed.
// d.actions: up to two buttons. d.act: {url, u, d, slot, sig} lets a button save its answer on the server without opening Daylog.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Daylog', {
    body: d.body || '', tag: d.tag || 'daylog', renotify: true, icon: 'icon-192.png', badge: 'icon-192.png',
    data: { url: d.url || './', act: d.act || null },
    actions: Array.isArray(d.actions) ? d.actions.slice(0, 2) : [],
    // Focus timer alerts buzz longer and stay until dismissed.
    vibrate: d.sticky ? [400, 150, 400, 150, 800] : [200, 100, 200], requireInteraction: !!d.sticky,
  }));
});

function openApp(url) {
  const target = new URL(url || './', self.registration.scope).href;
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const win = list.find(c => c.url.startsWith(self.registration.scope));
    if (win) { win.navigate(target).catch(() => {}); return win.focus(); }
    return self.clients.openWindow(target);
  });
}

// A button that saves an answer (water +1, no sugar yes/no, meal eaten/skipped): send it to the server, then
// swap the notification for a quiet "Saved" line. If that fails, open Daylog on the right page instead.
async function answer(n, what) {
  const a = n.data?.act;
  try {
    if (!a?.url) throw new Error('no link');
    const r = await fetch(a.url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'do', what, u: a.u, d: a.d, slot: a.slot, sig: a.sig }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(out.error || 'failed');
    await self.registration.showNotification(out.title || 'Saved', { body: out.body || '', tag: n.tag, silent: true, renotify: false,
      icon: 'icon-192.png', badge: 'icon-192.png', data: { url: n.data?.url || './' } });
  } catch {
    await openApp(n.data?.url);
  }
}

// Tapping a reminder opens (or focuses) the app on the right page. Timer buttons open it at #timer/<what>.
self.addEventListener('notificationclick', e => {
  const n = e.notification; n.close();
  if (e.action && e.action.startsWith('timer-')) return e.waitUntil(openApp('#timer/' + e.action.slice(6)));
  if (e.action === 'focus-start') return e.waitUntil(openApp('#focus/start'));
  if (e.action === 'focus-later') return;   // "Not now" on a goal ping: just close it
  if (e.action) return e.waitUntil(answer(n, e.action));
  e.waitUntil(openApp(n.data?.url));
});
