/* dk-lich-sw.js — service worker rieng cho thong bao nhac Lich Duong Viet
   tren web (scope ./lich-push/, khong dung cham SW vo app map/sw.js va
   subscription thong bao cuoc goi). Dong tab van nhan duoc push. */
self.addEventListener('install', (event) => { self.skipWaiting(); });
self.addEventListener('activate', (event) => { event.waitUntil(self.clients.claim()); });

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  const title = String(data.title || 'Lịch Đường Việt');
  const target = new URL(data.url || './?lich=1', self.location.href).href;
  event.waitUntil(self.registration.showNotification(title, {
    body: String(data.body || 'Bạn có lịch hẹn sắp tới.'),
    icon: new URL('../assets/icons/icon-192.png', self.location.href).href,
    badge: new URL('../assets/icons/icon-192.png', self.location.href).href,
    vibrate: [200, 100, 200],
    tag: 'dk-lich-' + String(data.eventId || 'nhac'),
    renotify: true,
    timestamp: Date.now(),
    data: { url: target, type: 'dk-lich', eventId: data.eventId || null },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const d = (event.notification && event.notification.data) || {};
  const targetUrl = d.url || new URL('./?lich=1', self.location.href).href;
  event.waitUntil((async () => {
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of list) {
      try {
        const u = new URL(client.url);
        if (u.origin === self.location.origin && u.pathname.includes('/map/')) {
          await client.focus();
          try { client.postMessage({ type: 'dk-lich-push-click', eventId: d.eventId || null }); } catch (e) {}
          return;
        }
      } catch (e) {}
    }
    await clients.openWindow(targetUrl);
  })());
});

/* Trinh duyet cap lai subscription: dang ky lai bang cung khoa cu; ban ghi
   tren may chu duoc app lam moi o lan mo web ke tiep. */
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    try {
      const old = event.oldSubscription;
      const key = old && old.options ? old.options.applicationServerKey : null;
      if (key) await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    } catch (e) {}
  })());
});
