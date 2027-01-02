/* sw.js - Đường Việt: cache vỏ ứng dụng (mở được khi mất mạng) + tile bản đồ (TTL 72h, trần 1GB) */
const TILE_CACHE = 'drivekit-map-cache-v2';
const SHELL_CACHE = 'drivekit-shell-v120';
const FIREBASE_CACHE = 'dk-firebase-v1';
const TILE_CACHE_MAX_BYTES = 1024 * 1024 * 1024;
const MAP_HOSTS = [
  'api.maptiler.com',
  'maps.track-asia.com',
  'server.arcgisonline.com',
  'fonts.gstatic.com',
  'fonts.googleapis.com'
];
const MAX_AGE = 72 * 60 * 60 * 1000;

// Vỏ ứng dụng: đủ để mở app khi không có mạng (đăng nhập đã lưu vẫn dùng được)
const SHELL_FILES = [
  './',
  './index.html',
  './app.js',
  './dk-finance-export-ref.js',
  './dk-connections.js',
  './dk-lumi.js',
  './dk-lich.js',
  './styles.css',
  './prompt.js',
  './tutorial.js',
  './dictionary.js',
  './resource-router.js',
  './dk-cv-trigger.js',
  './dk-model-chip.js',
  './tv.js',
  './poi-categories.js',
  './places-pack.js',
  './noidung.html',
  './pricing-buy.html',
  './version.json',
  './maplibre-gl.js',
  './vendor-css.js',
  '../manifest.webmanifest',
  '../assets/icons/icon-192.png',
  '../assets/icons/apple-touch-icon.png',
  '../live-room/',
  '../live-room/index.html',
  '../live-room/app.js',
  '../weather.html',
  '../weather-map.html',
  '../News/',
  '../News/news.json'
];
const REMOTE_BASE = 'https://drive-kit.pages.dev/map/';

/* app.js import Firebase tu CDN gstatic. Mat mang ma chua co cac module
   nay trong bo dem thi app.js khong chay, man hinh tai dung yen. Cai dat
   khi co mang thi tai san ca module chinh lan module con no import. */
const FIREBASE_ENTRY = [
  'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js',
  'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js'
];
async function precacheFirebase() {
  const cache = await caches.open(FIREBASE_CACHE);
  const seen = new Set();
  const queue = FIREBASE_ENTRY.slice();
  while (queue.length && seen.size < 80) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    seen.add(url);
    try {
      const hit = await cache.match(url);
      const res = hit || await fetch(url, { cache: 'no-store' });
      if (!res || !res.ok) continue;
      const text = await res.clone().text();
      if (!hit) await cache.put(url, res);
      const re = /(?:from\s*|import\s*\(?\s*)["']([^"']+\.js)["']/g;
      let m;
      while ((m = re.exec(text))) {
        try {
          const next = new URL(m[1], url).href;
          if (next.startsWith('https://www.gstatic.com/firebasejs/') && !seen.has(next)) queue.push(next);
        } catch (e) {}
      }
    } catch (e) {}
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(SHELL_CACHE).then(async (cache) => {
        // Thêm từng file riêng để một file lỗi không làm hỏng cả lượt cài
        await Promise.all(SHELL_FILES.map((f) =>
          cache.add(new Request(f, { cache: 'reload' })).catch(() => {})
        ));
      }),
      precacheFirebase().catch(() => {})
    ]).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      // Mô hình biển báo sống qua cập nhật vỏ; bản cũ chỉ bị xoá trong
      // trang sau khi bản mới nhất tải/nạp thành công, không xoá ở đây
      // kẻo mất cả bản mới nhất đang dùng.
      Promise.all(keys.filter((k) => k !== TILE_CACHE && k !== SHELL_CACHE && k !== FIREBASE_CACHE && k !== 'dk-data-v3' && k !== 'dk-places-v1' && !k.startsWith('dk-sign-model-') && k !== 'dk-veh-model-v1' && k !== 'drivekit-graph-v1' && k !== 'dk-voice-v1').map((k) => caches.delete(k)))
    ).then(() => {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      return clients.claim();
    })
  );
});

// Lấy bản mới của một file vỏ: trong app Android (localhost) thì lấy từ web chính,
// trên web thì lấy cùng nguồn. Trả về Response dùng được cho cache cùng nguồn.
async function fetchShellFresh(url) {
  if (self.location.hostname === 'localhost') {
    const name = url.pathname.split('/').pop() || 'index.html';
    const inLiveRoom = url.pathname.includes('/live-room/');
    const isWeather = name === 'weather.html' || name === 'weather-map.html';
    const remote = inLiveRoom
      ? 'https://drive-kit.pages.dev/live-room/' + name
      : isWeather
        ? 'https://drive-kit.pages.dev/' + name
        : REMOTE_BASE + name;
    const res = await fetch(remote, { cache: 'no-store' });
    if (!res.ok) throw new Error('remote ' + res.status);
    const _ct = res.headers.get('Content-Type') || '';
    if (_ct.includes('text/html') && !name.endsWith('.html')) throw new Error('remote html fallback');
    const body = await res.arrayBuffer();
    return new Response(body, { status: 200, headers: { 'Content-Type': res.headers.get('Content-Type') || 'text/plain' } });
  }
  const res = await fetch(url.href, { cache: 'no-store' });
  // pages.dev chuyen huong .html -> URL sach (308). Tra thang response da
  // chuyen huong cho dieu huong iframe thi Chrome chan (trang trang loi),
  // nen dong goi lai thanh response moi de xoa co redirected.
  if (res.redirected) {
    const body = await res.arrayBuffer();
    return new Response(body, { status: 200, headers: { 'Content-Type': res.headers.get('Content-Type') || 'text/html; charset=utf-8' } });
  }
  return res;
}

/* Giữ bộ đệm bản đồ trong trần 1GB và hạn 72 giờ: xoá mục quá hạn
   trước, còn vượt trần thì xoá mục cũ nhất. Trần thật còn bị giới hạn
   bởi hạn mức trình duyệt cấp cho trang. */
async function dkTrimTileCache(cache) {
  try {
    let cap = TILE_CACHE_MAX_BYTES;
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      if (est && est.quota) cap = Math.min(cap, Math.floor(est.quota * 0.8));
    }
    const keys = await cache.keys();
    const items = [];
    let total = 0;
    for (const k of keys) {
      const r = await cache.match(k);
      const at = r ? parseInt(r.headers.get('sw-cached-at') || '0', 10) : 0;
      const size = r ? parseInt(r.headers.get('sw-size') || '0', 10) : 0;
      items.push({ k, at, size });
      total += size;
    }
    const now = Date.now();
    items.sort((a, b) => a.at - b.at);
    for (const it of items) {
      if (now - it.at > MAX_AGE || total > cap) {
        await cache.delete(it.k);
        total -= it.size;
      }
    }
  } catch (e) {}
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Module Firebase tu CDN: bo dem truoc, co mang thi lam moi o nen.
  if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    event.respondWith(
      caches.open(FIREBASE_CACHE).then(async (cache) => {
        const cached = await cache.match(event.request);
        const revalidate = fetch(event.request).then((res) => {
          if (res && res.ok) cache.put(event.request, res.clone());
          return res;
        }).catch(() => null);
        if (cached) { event.waitUntil(revalidate); return cached; }
        const fresh = await revalidate;
        if (fresh) return fresh;
        return new Response('', { status: 504, statusText: 'offline' });
      })
    );
    return;
  }

  // [v114] Goi dia diem Supabase: dem chung moi tab 72 gio, het han moi tai lai.
  if (url.hostname.endsWith('.supabase.co') && url.pathname.includes('/storage/v1/object/public/places/')) {
    event.respondWith(
      caches.open('dk-places-v1').then(async (cache) => {
        const cached = await cache.match(event.request.url);
        const at = cached && +(cached.headers.get('x-dk-at') || 0);
        if (cached && at && Date.now() - at < 72 * 60 * 60 * 1000) return cached;
        try {
          const res = await fetch(event.request);
          if (res && res.ok) {
            const buf = await res.clone().arrayBuffer();
            const hdrs = new Headers(res.headers); hdrs.set('x-dk-at', String(Date.now()));
            await cache.put(event.request.url, new Response(buf, { status: res.status, headers: hdrs }));
          }
          return res;
        } catch (e) {
          if (cached) return cached;
          throw e;
        }
      })
    );
    return;
  }

  /* Tile + style/glyph/sprite bản đồ: lưu khu vực đã lái/xem 72 giờ,
     trần 1GB, xoá cũ nhất trước. Mất mạng thì dùng bản đã lưu kể cả
     quá hạn, không để trắng bản đồ. */
  const isMapStyle = url.pathname.endsWith('/api/style');
  if (isMapStyle || MAP_HOSTS.some((host) => url.hostname.includes(host))) {
    event.respondWith(
      caches.open(TILE_CACHE).then(async (cache) => {
        const cachedResponse = await cache.match(event.request);
        const cachedAt = cachedResponse && cachedResponse.headers.get('sw-cached-at');
        const fresh = cachedAt && (Date.now() - parseInt(cachedAt, 10) < MAX_AGE);
        if (cachedResponse && (fresh || (self.navigator && self.navigator.onLine === false))) {
          return cachedResponse;
        }
        try {
          const networkResponse = await fetch(event.request);
          if (networkResponse.status === 200 || networkResponse.status === 0) {
            const buf = await networkResponse.clone().arrayBuffer();
            const headers = new Headers(networkResponse.headers);
            headers.delete('content-encoding');
            headers.delete('content-length');
            headers.set('sw-cached-at', Date.now().toString());
            headers.set('sw-size', String(buf.byteLength));
            await cache.put(event.request, new Response(buf, {
              status: networkResponse.status,
              statusText: networkResponse.statusText,
              headers: headers
            }));
            event.waitUntil(dkTrimTileCache(cache));
          }
          return networkResponse;
        } catch (e) {
          if (cachedResponse) return cachedResponse;
          throw e;
        }
      })
    );
    return;
  }

  // Vỏ ứng dụng cùng nguồn: trả cache ngay (mở nhanh, mất mạng vẫn mở),
  // đồng thời tải bản mới ở nền để lần mở sau là bản mới nhất.
  // Chỉ xử lý file trong /map/ và /live-room/; ảnh và file khác để trình
  // duyệt tự tải thẳng, tránh bộ nhớ đệm làm hỏng ảnh.
  const inShellPath = url.pathname.includes('/map/') || url.pathname.includes('/live-room/') || url.pathname.endsWith('/weather.html') || url.pathname.endsWith('/weather-map.html');
  // File du lieu (khong con tren repo, ban that o Supabase): khong qua cache vo,
  // tranh pages.dev tra HTML trang chu roi bi luu thanh "du lieu" hong.
  const DK_DATA_FILES = ['voice-lexicon-vi.txt','mandatory_places.json','toll_stations.json','hospital.js','market.js','pharmacy.js','vaccine.js','cameras.js','convenience.js','camera-icons.js'];
  if (DK_DATA_FILES.some((f) => url.pathname.endsWith('/' + f))) return;
  if (url.origin === self.location.origin && event.request.method === 'GET' && inShellPath) {
    const isNav = event.request.mode === 'navigate';
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        // [Fix 2026-12-13] Live Room/thoi tiet co khoa cache RIENG: truoc day
        // dieu huong /live-room/ dung chung khoa ./index.html cua ban do nen
        // iframe Live Room nhan trang ban do (trang toi) va cache trang chu bi
        // ghi de bang HTML Live Room.
        const isIndexNav = isNav && (url.pathname.endsWith('/map/') || url.pathname.endsWith('/map/index.html'));
        const isLiveRoomNav = isNav && (url.pathname.endsWith('/live-room/') || url.pathname.endsWith('/live-room/index.html'));
        /* Khoa bo dem chuan hoa bo ?v=...: vo ung dung luu file khong hau to,
           trang lai xin file co hau to ban. Khong chuan hoa thi mat mang
           la app.js/styles.css khong tim thay trong bo dem va dung man hinh tai. */
        const cleanUrl = new URL(url.href); cleanUrl.search = '';
        const cacheKey = isIndexNav
          ? new Request(new URL('./index.html', self.location.href).href)
          : isLiveRoomNav
            ? new Request(new URL('../live-room/index.html', self.location.href).href)
            : new Request(cleanUrl.href);
        let cached = await cache.match(cacheKey, { ignoreSearch: true });
        /* Mat mang ma da co vo ung dung: vao ngay, khong cho mang treo. */
        if (cached && self.navigator && self.navigator.onLine === false) return cached;
        const revalidate = fetchShellFresh(url)
          .then((fresh) => { if (fresh && fresh.status === 200) cache.put(cacheKey, fresh.clone()); return fresh; })
          .catch(() => null);
        if (url.pathname.endsWith('/version.json')) {
          const freshVersion = await Promise.race([
            revalidate,
            new Promise((r) => setTimeout(() => r(null), 1500))
          ]);
          if (freshVersion && freshVersion.status === 200) return freshVersion;
          if (cached) return cached;
        } else if (isNav) {
          // Mở app: ưu tiên bản mới từ mạng (chờ tối đa 2,5 giây) để lần mở
          // đầu tiên đã là bản mới nhất; mạng chậm hoặc mất mạng thì dùng
          // bản đã lưu.
          const freshFirst = await Promise.race([
            revalidate,
            new Promise((r) => setTimeout(() => r(null), 2500))
          ]);
          if (freshFirst && freshFirst.status === 200) return freshFirst;
          if (cached) return cached;
        } else if (cached) {
          const freshFirst = await Promise.race([
            revalidate,
            new Promise((r) => setTimeout(() => r(null), 2000))
          ]);
          if (freshFirst && freshFirst.status === 200) return freshFirst;
          event.waitUntil(revalidate);
          return cached;
        }
        const fresh = await revalidate;
        if (fresh) return fresh;
        if (isNav) {
          const fbUrl = isLiveRoomNav ? new URL('../live-room/index.html', self.location.href).href : new URL('./index.html', self.location.href).href;
          const fallback = await cache.match(fbUrl);
          if (fallback) return fallback;
        }
        return fetch(event.request);
      })
    );
  }
});


/* [Web Push cuoc goi 2026-12-13] Worker calltool gui push (VAPID) khi co
   cuoc goi truc tiep, ke ca khi app da dong. Payload JSON ky vong:
   { type:'call', callerName|fromName, fromUid, channel, url? }.
   Cham thong bao -> mo/focus app voi ?call=1, man hinh cuoc goi den tu
   hien qua listener call_invites trong app.js. */
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) {
    try { data = { callerName: event.data ? event.data.text() : '' }; } catch (e2) { data = {}; }
  }
  const callerName = String(data.callerName || data.fromName || data.title || 'Tài xế');
  const title = data.type === 'call' || !data.type ? 'Cuộc gọi đến' : String(data.title || 'Đường Việt');
  const target = new URL(data.url || './?call=1', self.location.href);
  if (data.fromUid) target.searchParams.set('fromUid', String(data.fromUid));
  if (data.channel) target.searchParams.set('channel', String(data.channel));
  const opts = {
    body: callerName + ' đang gọi cho bạn',
    icon: new URL('../assets/icons/icon-192.png', self.location.href).href,
    badge: new URL('../assets/icons/icon-192.png', self.location.href).href,
    vibrate: [400, 200, 400, 200, 400],
    tag: 'dk-call',
    renotify: true,
    requireInteraction: true,
    timestamp: Date.now(),
    data: { url: target.href, callerName: callerName, fromUid: data.fromUid || null, channel: data.channel || null }
  };
  event.waitUntil((async () => {
    try {
      await self.registration.showNotification(title, Object.assign({}, opts, {
        actions: [
          { action: 'accept', title: 'Nghe máy' },
          { action: 'decline', title: 'Từ chối' }
        ]
      }));
    } catch (e) {
      /* Trinh duyet khong ho tro nut bam tren thong bao: hien ban thuong. */
      await self.registration.showNotification(title, opts);
    }
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'decline') return; /* Chi dong thong bao; tu choi that su van o man hinh cuoc goi den trong app. */
  const d = (event.notification && event.notification.data) || {};
  const targetUrl = d.url || new URL('./?call=1', self.location.href).href;
  event.waitUntil((async () => {
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of list) {
      try {
        const u = new URL(client.url);
        if (u.origin === self.location.origin && u.pathname.includes('/map/')) {
          await client.focus();
          try { client.postMessage({ type: 'dk-call-push-click', callerName: d.callerName || '', fromUid: d.fromUid || null }); } catch (e) {}
          return;
        }
      } catch (e) {}
    }
    await clients.openWindow(targetUrl);
  })());
});

/* Trinh duyet cap lai subscription: dang ky lai bang cung khoa cu (neu co)
   de push khong dut; ban ghi RTDB push_subs/<uid> duoc app lam moi o lan
   mo app ke tiep (SW khong co phien dang nhap de tu ghi). */
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    try {
      const old = event.oldSubscription;
      const key = old && old.options ? old.options.applicationServerKey : null;
      if (key) await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    } catch (e) {}
  })());
});
