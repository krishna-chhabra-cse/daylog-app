// Daylog service worker: lets the app open with no connection and shows reminders.
// Same-origin files: network first (so updates arrive straight away), cached copy when offline or slow.
// Fonts and the sync library: cache first. Supabase API calls are never cached.
const VERSION = 'daylog-v1';
const SHELL = ['./', 'index.html', 'app.js', 'styles.css', 'config.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const timeout = (ms, p) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('slow')), ms); p.then(v => { clearTimeout(t); res(v); }, err => { clearTimeout(t); rej(err); }); });

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.hostname.endsWith('supabase.co')) return;

  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const net = fetch(req).then(r => { if (r.ok) cache.put(req.mode === 'navigate' ? 'index.html' : req, r.clone()); return r; });
      try { return await timeout(3000, net); } catch {
        const hit = await cache.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true });
        return hit || net;
      }
    })());
    return;
  }

  if (/fonts\.(googleapis|gstatic)\.com$|cdn\.jsdelivr\.net$/.test(url.hostname)) {
    e.respondWith(caches.open(VERSION).then(async cache => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') cache.put(req, r.clone());
      return r;
    }));
  }
});

// A reminder from the server (meals, morning plan, night review, water, nudges, focus timers). Works with the app closed.
// d.actions: up to two buttons. d.act: {url, u, d, sig} lets a button save its answer on the server without opening Daylog.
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
      body: JSON.stringify({ action: 'do', what, u: a.u, d: a.d, sig: a.sig }) });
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
  if (e.action) return e.waitUntil(answer(n, e.action));
  e.waitUntil(openApp(n.data?.url));
});
