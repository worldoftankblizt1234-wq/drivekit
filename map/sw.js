/* sw.js - Đường Việt: cache gạch 36h + gói ngoại tuyến không hết hạn + vỏ app (v201) */
const CACHE_NAME = 'drivekit-map-cache-v2'; // Đổi version để xoá cache cũ
const OFFLINE_CACHE = 'drivekit-offline-v1'; // Gói ngoại tuyến do người dùng tải
const SHELL_CACHE = 'drivekit-shell-v1'; // Vỏ app (index/app.js/css) để mở được khi mất mạng
const MAP_HOSTS = [
  'api.maptiler.com',
  'maps.track-asia.com',
  'tiles.track-asia.com'
];

// Thời gian sống của cache: 36 giờ tính bằng mili-giây
// Gói ngoại tuyến KHÔNG hết hạn (quyết định của Lê 2026-12-05): chỉ mất khi
// người dùng xoá tay hoặc trình duyệt thu hồi vì hết chỗ. Đọc cache gói/vỏ
// app với TTL vô hạn; cache gạch lướt thường vẫn 36h.
const MAX_AGE = 36 * 60 * 60 * 1000;

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await clients.claim();
    // Dọn cache cũ của DriveKit, giữ lại 3 cache đang dùng
    try {
      const keep = [CACHE_NAME, OFFLINE_CACHE, SHELL_CACHE];
      const names = await caches.keys();
      await Promise.all(names.map((n) => {
        if (n.indexOf('drivekit-') === 0 && keep.indexOf(n) < 0) return caches.delete(n);
        return null;
      }));
    } catch (e) {}
  })());
});

function stampHeaders(headers) {
  const h = new Headers(headers);
  h.delete('content-encoding');
  h.delete('content-length');
  h.set('sw-cached-at', Date.now().toString());
  return h;
}

// Đọc cache, trả null nếu chưa có hoặc đã quá hạn (quá hạn thì xoá luôn)
async function freshIn(cacheName, request, ttl) {
  try {
    const cache = await caches.open(cacheName);
    const hit = await cache.match(request);
    if (!hit) return null;
    const at = hit.headers.get('sw-cached-at');
    if (at && (Date.now() - parseInt(at, 10) >= ttl)) {
      await cache.delete(request);
      return null;
    }
    return hit;
  } catch (e) { return null; }
}

function classify(url) {
  // Gạch lấy trực tiếp từ MapTiler / TrackAsia
  if (MAP_HOSTS.some((host) => url.hostname.includes(host))) return 'tile';
  // Style, font chữ, icon đi qua Worker (không phải API động)
  if (url.hostname.indexOf('workers.dev') >= 0 && (url.pathname.indexOf('/api/style') === 0 || url.pathname.indexOf('/api/maptiler/') >= 0 || url.pathname.indexOf('/api/trackasia/') >= 0)) return 'asset';
  // Vỏ app cùng origin, trong thư mục /map/
  if (url.origin === self.location.origin && url.pathname.indexOf('/map/') === 0 && /\.(html|js|css|json|png|webmanifest)$/.test(url.pathname)) return 'shell';
  return null;
}

async function tileStrategy(request) {
  // 1. Gói ngoại tuyến (không hết hạn) 2. Cache gạch 36h 3. Mạng (lưu vào cache 36h)
  const off = await freshIn(OFFLINE_CACHE, request, Infinity);
  if (off) return off;
  const old = await freshIn(CACHE_NAME, request, MAX_AGE);
  if (old) return old;
  const res = await fetch(request);
  if (res && (res.status === 200 || res.status === 0)) {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, new Response(res.clone().body, {
        status: res.status, statusText: res.statusText, headers: stampHeaders(res.headers)
      }));
    } catch (e) {}
  }
  return res;
}

// Stale-while-revalidate: có cache thì trả ngay, đồng thời tải mới nền để lần sau tươi.
// Vỏ app ưu tiên SHELL_CACHE (luôn tươi), asset (style/font/icon) ưu tiên gói ngoại tuyến.
async function swrStrategy(request, kind, event) {
  const first = kind === 'shell' ? SHELL_CACHE : OFFLINE_CACHE;
  const second = kind === 'shell' ? OFFLINE_CACHE : SHELL_CACHE;
  let cached = await freshIn(first, request, Infinity);
  if (!cached) cached = await freshIn(second, request, Infinity);
  const doRefresh = async () => {
    try {
      const res = await fetch(request);
      if (res && res.status === 200) {
        const cache = await caches.open(SHELL_CACHE);
        await cache.put(request, new Response(res.clone().body, {
          status: res.status, statusText: res.statusText, headers: stampHeaders(res.headers)
        }));
      }
      return res;
    } catch (e) { return null; }
  };
  if (cached) {
    if (event && event.waitUntil) event.waitUntil(doRefresh());
    return cached;
  }
  const net = await doRefresh();
  if (net) return net;
  throw new Error('DriveKit offline: no cached copy');
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const kind = classify(url);
  if (!kind) return; // API động (tìm kiếm, chỉ đường, thời tiết...) đi thẳng mạng
  if (kind === 'tile') {
    event.respondWith(tileStrategy(event.request));
    return;
  }
  event.respondWith(swrStrategy(event.request, kind, event));
});
