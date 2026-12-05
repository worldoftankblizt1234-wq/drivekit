/* =====================================================
   Đường Việt - app.js FULL - 2026-11-22
   File duy nhat, thay cho viec noi v4 + v5 + v6 + v7 le te
   Gom:
   - Base: off-route popup (lech huong -> hoi doi huong), search pill + hamburger,
     bottom sheet 5 nut premium, top bar + sheet map var(--...) trong styles.css
   - V5: fix Located Me - tra lai nut Vi tri, ngoai bottom sheet
   - V6: fix La ban - tra lai nut #btnCompass, ngoai bottom sheet
   - V7: Sheet noi + Cum FAB dinh lien - La ban + Vi tri vao 1 pill trai (gap 2px),
     Layers + Bao cao + Tram dung vao 1 pill phai, sheet floating bo 28px
   Cach dung:
   - Thay file app.js cu bang file nay (1 file duy nhat)
   - Dung kem styles.css FULL moi nhat (da co V7)
   - KHONG can them v5/v6/v7 rieng nua - da gop san trong nay
   Thu tu chay trong file: Base (v4) -> V5 -> V6 -> V7 (V7 thang, ghi de CSS loi bottom:auto cua v4)
   ===================================================== */
/* =====================================================
   CLEANUP QUY MO LON - 2026-11-22
   Tu 9.894 -> con ~7.100 dong (giam ~2.800 dong, ~28%)
   Nguyen tac: GIU BAN CUOI CUNG THANG, XOA BAN CU BI GHI DE.
   - Minimap: da bo, chi giu 1 stub return null (xoa 3 bo ensureNavMinimap/Passive/WithControls + frame + keo + X)
   - White-arrow: chi giu ban moi nhat (cong theo goc re, fill trang), xoa V2/V3 cu
   - Doi tuyen: chi giu V8 preview 1-2-3 (Bam Chi duong -> preview -> chon -> Bat dau), xoa block "BO doi tuyen thu cong" xung dot V8
   - Top bar + Bottom sheet: chi giu FINAL v3 Premium + v4 map styles.css, xoa FINAL v2 + migration cu
   - FAB / La ban / Vi tri: chi giu V5 + V6 + V7 cluster, xoa watchdog + fix FAB mat cu
   - Recenter / Free map / Dark mode: chi giu V6/V7 + styles.css, xoa 4-5 ban fix trung nhau
   - Khong doi ten ham, khong doi thu tu chay: Core (Part 1+2) -> Google Nav -> White-arrow moi -> EndTrip -> Guard -> FINAL v3/v4 -> V5/V6/V7/V8
   Da xoa:
- L8243-8660 (418 dong): FINAL v2 Top bar + Bottom sheet cu - FINAL v3 Premium thay the, giu v3
- L7901-8242 (342 dong): BO doi tuyen thu cong + FIX mat nut + BO nut nga 3 + FIX 2 LOI - XUNG DOT V8, V8 cho chon tay trong preview
- L7560-7725 (166 dong): FIX bo han Minimap + map tu do - V6/V7 thay the
- L7406-7559 (154 dong): FIX FAB mat + Dark mode search - V7 cluster + styles.css thay the
- L7308-7405 (98 dong): FIX sau ket thuc tuyen banner + minimap frame - FINAL thay the
- L7120-7307 (188 dong): FIX banner + minimap goc duoi-trai - Minimap da bo, banner da co o Google Nav
- L6912-7119 (208 dong): FIX 4 LOI minimap keo + doi tuyen - V6/V7/V8 thay the
- L6545-6770 (226 dong): Migration La ban / bottom sheet / layer popup cu - FINAL v3/v4 thay the
- L5665-5910 (246 dong): Khoi phuc HUD + giu Minimap - Minimap da bo
- L4194-4332 (139 dong): Patch Claude sync input + openAlternativeRoutes cu - V8 fetchPreview thay the
- L4039-4193 (155 dong): V4 Xem tat ca tuyen + Minimap - da co V8 preview 1-2-3
- L3644-4038 (395 dong): Minimap V1/V2 + white-arrow V3 cu - da co white-arrow moi o 5911
   Giua lai 1 dong quan trong tu patch Claude bi xoa:
   - VEHICLE_TYPE_MAP['hd'] = 'car' (Xe CN truoc day bi nham la 'motorcycle')
   ===================================================== */
try{ if (typeof VEHICLE_TYPE_MAP !== 'undefined') VEHICLE_TYPE_MAP['hd'] = 'car'; }catch(e){}
/* Minimap: 1 stub duy nhat, code cu goi khong loi */
function __cleanMinimapStub(){ return null; }
try{ if (typeof ensureNavMinimap === 'undefined') var ensureNavMinimap = __cleanMinimapStub; }catch(e){}
try{ if (typeof window !== 'undefined'){ window.ensureNavMinimap = window.ensureNavMinimap || __cleanMinimapStub; window.ensureNavMinimapPassive = window.ensureNavMinimapPassive || __cleanMinimapStub; window.ensureNavMinimapWithControls = window.ensureNavMinimapWithControls || __cleanMinimapStub; window.syncRouteToMinimap = window.syncRouteToMinimap || function(){}; window.syncUserToMinimap = window.syncUserToMinimap || function(){}; } }catch(e){}

/* =====================================================
   Đường Việt — app.js FULL (ĐÃ SYNC DEMO MAPILLARY + FIX)
   Part 1: Config → Route → Navigation
   ===================================================== */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getDatabase, ref, set, get, onValue, remove, onDisconnect } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { getFirestore, collection, doc, addDoc, setDoc, deleteDoc, onSnapshot, query, where, getDocs, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAYxZYEnoxtzpUMaYfQXYWF3lojUX51R48",
  authDomain: "drivekit-c88ef.firebaseapp.com",
  databaseURL: "https://drivekit-c88ef-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "drivekit-c88ef",
  storageBucket: "drivekit-c88ef.firebasestorage.app",
  messagingSenderId: "1073887619343",
  appId: "1:1073887619343:web:d89a872968bc4ee871f67a"
};
/* [V4] Firebase init có guard: nếu initializeApp/getAuth/getFirestore lỗi,
   module vẫn load để bản đồ chạy được, chỉ mất dữ liệu cloud. Các handle
   giữ nguyên tên (app/auth/db/fsdb), chỉ đổi const -> let + null khi lỗi.
   Lỗi ghi vào window.__drivekitFirebaseError để loader/debug xem được. */
let app = null, auth = null, db = null, fsdb = null;
let firebaseInitError = null;
try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getDatabase(app);
  fsdb = getFirestore(app);
} catch (e) {
  firebaseInitError = e;
  try { console.warn('[Đường Việt] Firebase init failed, running map-only:', e); } catch (_) {}
  try { window.__drivekitFirebaseError = e; } catch (_) {}
}
/* [v141] Firebase POI tach rieng: project 'account-service-f81f3' chi
   luu du lieu khong lien quan acc (community_pois, rest_stops,
   avoid_zones, reports). Firebase cu (drivekit-c88ef) chi con Auth +
   users/{uid}/... + Live Room (live_rooms, public_users). Config
   Firebase client (apiKey...) la cong khai theo thiet ke cua Firebase
   (bao mat that su nam o Security Rules), giong nhu config cu da nam
   trong code web tu truoc. */
const poiFirebaseConfig = {
  apiKey: "AIzaSyD2tR1RcbzW6Xa4-1hJFDoDP2xT5aMtZ24",
  authDomain: "account-service-f81f3.firebaseapp.com",
  databaseURL: "https://account-service-f81f3-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "account-service-f81f3",
  storageBucket: "account-service-f81f3.firebasestorage.app",
  messagingSenderId: "409454376290",
  appId: "1:409454376290:web:29fbef2e37091ff643283b",
  measurementId: "G-L47GV2H841"
};
let poiApp = null, poiDb = null, poiFsdb = null;
try {
  poiApp = initializeApp(poiFirebaseConfig, 'poi');
  poiDb = getDatabase(poiApp);
  poiFsdb = getFirestore(poiApp);
} catch (e) {
  try { console.warn('[Đường Việt] Firebase POI init failed:', e); } catch (_) {}
}

/* [V2-Nhom1] Bao mat mang mat / co lai: chi toast, khong doi luong dang nhap hay ban do. */
try {
  window.addEventListener('offline', function(){ try{ if (typeof showCustomToast === 'function') showCustomToast('Mất kết nối mạng. Bản đồ và dẫn đường có thể không cập nhật.', 'warning'); }catch(e){} });
  window.addEventListener('online', function(){ try{ if (typeof showCustomToast === 'function') showCustomToast('Đã có mạng trở lại.', 'success'); }catch(e){} });
} catch(e) {}

/* ========== WORKER CONFIG ========== */
/* ============================================================
   SECURE: MapTiler / TrackAsia keys KHONG con nam o frontend.
   Frontend chi goi Worker: /api/style?provider=...
   Key that o Worker env, khong co trong file nay.
   Neu thay bat ky chuoi key nao o frontend -> la loi, phai xoa ngay.
   ============================================================ */
const WORKER_URL = 'https://map-birthday.anhminhadof123.workers.dev';
const MAPTILER_STYLE = `${WORKER_URL}/api/style?provider=maptiler`;
const TRACKASIA_STYLE = `${WORKER_URL}/api/style?provider=trackasia`;
const NEARBY_API_URL = 'https://map-birthday.anhminhadof123.workers.dev/api/nearby';

/* ========== MAPILLARY SIGNS ========== */
const MAPILLARY_VTP_URL = (z, x, y) => `${WORKER_URL}/api/mapillary-tiles/${z}/${x}/${y}`;
const MAPILLARY_SIGN_BASE = 'https://cdn.jsdelivr.net/gh/worldoftankblizt1234-wq/drivekit@main/map/mapillary_signs';
const TRAFFIC_SIGN_SOURCE_ID = 'mapillary-traffic-signs';
const TRAFFIC_SIGN_LAYER_ID  = 'mapillary-traffic-signs-layer';
const SIGN_FRAME_SOURCE_ID = 'mapillary-sign-frames';
const SIGN_FRAME_LAYER_ID = 'mapillary-sign-frames-layer';
const SIGN_FRAME_PLACEHOLDER_ID = 'dk-frame-placeholder';
let _signFramesOK = false;
let _signFramesTimer = null;
let _signFramesMoveBound = false;
let _signFramesWrapped = false;
const _signFrameImgCache = new Map();
const _signFrameImgPending = new Map();
const _signFrameIconCache = new Map();
const SIGN_FRAME_GROUP_PX = 42;
const SIGN_FRAME_MAX = 10;
const SIGN_FRAME_PER_ROW = 5;

// Cache ảnh biển báo + fallback
const _loadingSignIcons = new Map();
let _fallbackSignImageData = null;
let _signPreloadTimer = null;

// Cài đặt hiển thị biển (persist)
const signDisplaySettings = JSON.parse(localStorage.getItem('drivekit_sign_display') || 'null') || {
  show: true,
  speedOnly: false,
  size: 'medium'
};
signDisplaySettings.cats = Object.assign({ cam: true, canh_bao: true, hieu_lenh: false, chi_dan: false, other: false }, signDisplaySettings.cats || {});

function getSignIconSize() {
  if (signDisplaySettings.size === 'small') return 0.7;
  if (signDisplaySettings.size === 'large') return 1.4;
  return 1.0;
}

function getFallbackSignImageData() {
  if (_fallbackSignImageData) return _fallbackSignImageData;
  const size = 32;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ef4444';
  ctx.beginPath(); ctx.arc(size/2, size/2, size/2 - 2, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = 'white';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', size/2, size/2);
  _fallbackSignImageData = ctx.getImageData(0, 0, size, size);
  return _fallbackSignImageData;
}

/* ========== [SYNC DEMO] ICON LOADER — rasterize SVG → RGBA ========== */
const DEFAULT_SIGN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">' +
  '<circle cx="16" cy="16" r="14" fill="#e63946" stroke="#ffffff" stroke-width="2.5"/></svg>';

const CATEGORY_COLORS = {
  regulatory: '#d62828', warning: '#fcbf49',
  information: '#003049', complementary: '#003049'
};

function svgToDataUri(svg) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
function makeFallbackSvg(v) {
  const cat = (v || '').split('--')[0] || 'regulatory';
  const color = CATEGORY_COLORS[cat] || '#e63946';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">' +
    `<circle cx="16" cy="16" r="14" fill="${color}" stroke="#fff" stroke-width="2.5"/>` +
    '<circle cx="16" cy="16" r="8" fill="#fff" fill-opacity="0.25"/></svg>';
}

function loadSvgAsImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`load fail: ${url}`));
    img.src = url;
  });
}

async function rasterizeSvg(url, size = 48) {
  const img = await loadSvgAsImage(url);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size);
  return { width: size, height: size, data: new Uint8Array(data.data.buffer) };
}

async function ensureSignIcon(code) {
  if (!code || typeof code !== 'string') return null;
  if (map.hasImage(code)) return code;
  if (_loadingSignIcons.has(code)) return _loadingSignIcons.get(code);

  const promise = (async () => {
    try {
      const raster = await rasterizeSvg(`${MAPILLARY_SIGN_BASE}/${code}.svg`, 48);
      if (!map.hasImage(code)) map.addImage(code, raster, { sdf: false });
      return code;
    } catch (err) {
      try {
        const fbUrl = svgToDataUri(makeFallbackSvg(code));
        const raster = await rasterizeSvg(fbUrl, 48);
        if (!map.hasImage(code)) map.addImage(code, raster, { sdf: false });
        return code;
      } catch (e2) {
        if (!map.hasImage('sign-fallback')) {
          try { map.addImage('sign-fallback', getFallbackSignImageData()); } catch(e) {}
        }
        return 'sign-fallback';
      }
    } finally {
      _loadingSignIcons.delete(code);
    }
  })();

  _loadingSignIcons.set(code, promise);
  return promise;
}

function preloadVisibleSignIcons() {
  // [PERF 2026-11-28] Chi preload icon dang hien trong viewport (toi da 120 code).
  // Ban cu quet TOAN BO tile qua querySourceFeatures (Ha Noi co hang nghin bien) -> fetch + rasterize lien tuc, gay lag khi keo map.
  // Icon thieu da duoc nap theo nhu cau qua 'styleimagemissing', nen preload chi la bo sung.
  if (!map || !map.getSource(TRAFFIC_SIGN_SOURCE_ID)) return;
  let features = [];
  try { features = (map.getLayer(TRAFFIC_SIGN_LAYER_ID) && map.queryRenderedFeatures({ layers: [TRAFFIC_SIGN_LAYER_ID] })) || []; } catch(e) { return; }
  const codes = new Set();
  for (let i = 0; i < features.length && codes.size < 120; i++) {
    const p = features[i].properties || {};
    const v = p.object_value || p.value;
    if (v && typeof v === 'string') codes.add(v);
  }
  codes.forEach(ensureSignIcon);
}

// [FIX] Add layer NGAY sau addSource — không đợi sourcedata (sourcedata metadata về trước khi tile về,
// querySourceFeatures lúc đó = [] nên bản cũ preload 0 icon rồi mới addLayer, và quan trọng hơn:)
// [FIX] Không dùng flag _signSourceDataBound vĩnh viễn nữa.
// setStyle() xóa sạch source/layer/image custom. Lần gọi thứ 2 sau setStyle: source đã mất nên đi tiếp,
// nhưng flag cũ = true nên handler sourcedata mới không bao giờ được bind, closure cũ thì layerState='added'
// nên không bao giờ addLayer lại -> source có, layer = null, toggle im lặng return.
let _signSourcedataHandler = null;


const SIGN_CAT_PREFIX = { cam: 'regulatory--', canh_bao: 'warning--', hieu_lenh: 'mandatory--', chi_dan: 'information--' };
function getSignLayerFilter() {
  try {
    const cats = (signDisplaySettings && signDisplaySettings.cats) || {};
    const codeExpr = ['coalesce', ['get', 'object_value'], ['get', 'value'], ''];
    // FIX 2026-11-29: dung ['index-of', prefix, code] >= 0 thay vi ['in', prefix, code].
    // 'in' voi haystack la string co the khong duoc ho tro o mot so ban MapLibre -> addLayer throw -> layer khong bao gio duoc them (chan doan live: src:Y nhung L:N).
    const clauses = [];
    Object.keys(SIGN_CAT_PREFIX).forEach(function(k){ if (cats[k]) clauses.push(['>=', ['index-of', SIGN_CAT_PREFIX[k], codeExpr], 0]); });
    if (cats.other) clauses.push(['all', ['<', ['index-of', 'regulatory--', codeExpr], 0], ['<', ['index-of', 'warning--', codeExpr], 0], ['<', ['index-of', 'mandatory--', codeExpr], 0], ['<', ['index-of', 'information--', codeExpr], 0]]);
    if (!clauses.length) return ['==', codeExpr, '§no-sign§'];
    return clauses.length === 1 ? clauses[0] : ['any'].concat(clauses);
  } catch (e) { return null; }
}
function applySignLayerFilter() {
  try { if (map && map.getLayer(TRAFFIC_SIGN_LAYER_ID)) map.setFilter(TRAFFIC_SIGN_LAYER_ID, getSignLayerFilter()); } catch (e) {}
}
window.setSignCat = function(cat, on) {
  try {
    if (!signDisplaySettings.cats) signDisplaySettings.cats = {};
    signDisplaySettings.cats[cat] = !!on;
    localStorage.setItem('drivekit_sign_display', JSON.stringify(signDisplaySettings));
    applySignLayerFilter();
  } catch (e) {}
};


function signFrameCodeOfProps(p) {
  p = p || {};
  const v = p.object_value || p.value;
  return (typeof v === 'string') ? v : '';
}
function signFramePassesFilter(code) {
  try {
    const cats = (signDisplaySettings && signDisplaySettings.cats) || {};
    let ok = false;
    if (cats.cam && code.indexOf('regulatory--') !== -1) ok = true;
    if (cats.canh_bao && code.indexOf('warning--') !== -1) ok = true;
    if (cats.hieu_lenh && code.indexOf('mandatory--') !== -1) ok = true;
    if (cats.chi_dan && code.indexOf('information--') !== -1) ok = true;
    if (cats.other && code.indexOf('regulatory--') === -1 && code.indexOf('warning--') === -1 && code.indexOf('mandatory--') === -1 && code.indexOf('information--') === -1) ok = true;
    if (!ok) return false;
    if (signDisplaySettings.speedOnly && code.indexOf('speed') === -1) return false;
    return true;
  } catch (e) { return true; }
}
function signFrameSizeMul() {
  try { return getSignIconSize(); } catch (e) { return 1; }
}
function signFrameKey(codes, sizeMul) {
  const s = codes.slice().sort().join('|') + '|x' + sizeMul;
  let h1 = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h1 ^= s.charCodeAt(i); h1 = Math.imul(h1, 0x01000193); }
  return (h1 >>> 0).toString(36);
}
function signFrameRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function signFrameLoadIcon(code) {
  try {
    if (_signFrameIconCache.has(code)) return _signFrameIconCache.get(code);
    const p = loadSvgAsImage(MAPILLARY_SIGN_BASE + '/' + code + '.svg').then(
      function(img) { return img; },
      function() { return null; }
    );
    _signFrameIconCache.set(code, p);
    return p;
  } catch (e) { return Promise.resolve(null); }
}
function signFrameDrawFallback(ctx, x, y, s) {
  ctx.save();
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s / 2 - 1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold ' + Math.round(s * 0.55) + 'px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', x + s / 2, y + s / 2 + 1);
  ctx.restore();
}
function signFrameEnsureImages() {
  try {
    if (!map) return;
    _signFrameImgCache.forEach(function(rec) {
      try { if (!map.hasImage(rec.id)) map.addImage(rec.id, rec.img, { pixelRatio: rec.pixelRatio }); } catch (e) {}
    });
  } catch (e) {}
}
function signFrameMakePlaceholder() {
  try {
    if (!map || map.hasImage(SIGN_FRAME_PLACEHOLDER_ID)) return;
    const s = 30, pr = 2;
    const c = document.createElement('canvas'); c.width = s * pr; c.height = s * pr;
    const ctx = c.getContext('2d'); ctx.scale(pr, pr);
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    signFrameRoundRect(ctx, 1, 1, s - 2, s - 2, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#6b7280'; ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('...', s / 2, s / 2);
    const img = { width: c.width, height: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data };
    map.addImage(SIGN_FRAME_PLACEHOLDER_ID, img, { pixelRatio: pr });
  } catch (e) {}
}
function signFrameGenerate(key, codes, sizeMul) {
  try {
    if (_signFrameImgCache.has(key) || _signFrameImgPending.has(key)) return;
    _signFrameImgPending.set(key, true);
    Promise.all(codes.map(signFrameLoadIcon)).then(function(imgs) {
      try {
        const mini = Math.round(26 * sizeMul);
        const gap = 4, pad = 5, radius = 10, pr = 2;
        const cols = Math.min(codes.length, SIGN_FRAME_PER_ROW);
        const rows = Math.ceil(codes.length / cols);
        const w = pad * 2 + cols * mini + (cols - 1) * gap;
        const h = pad * 2 + rows * mini + (rows - 1) * gap;
        const c = document.createElement('canvas'); c.width = w * pr; c.height = h * pr;
        const ctx = c.getContext('2d'); ctx.scale(pr, pr);
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.28)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
        ctx.fillStyle = 'rgba(255,255,255,0.97)';
        signFrameRoundRect(ctx, 1, 1, w - 2, h - 2, radius); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 1;
        signFrameRoundRect(ctx, 1, 1, w - 2, h - 2, radius); ctx.stroke();
        ctx.save();
        signFrameRoundRect(ctx, 1, 1, w - 2, h - 2, radius); ctx.clip();
        for (let i = 0; i < codes.length; i++) {
          const col = i % cols, row = Math.floor(i / cols);
          const x = pad + col * (mini + gap), y = pad + row * (mini + gap);
          const img = imgs[i];
          if (img) { try { ctx.drawImage(img, x, y, mini, mini); } catch (e2) { signFrameDrawFallback(ctx, x, y, mini); } }
          else signFrameDrawFallback(ctx, x, y, mini);
        }
        ctx.restore();
        const id = 'dk-frame-' + key;
        const rec = { id: id, img: { width: c.width, height: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data }, pixelRatio: pr };
        _signFrameImgCache.set(key, rec);
        if (_signFrameImgCache.size > 80) { const fk = _signFrameImgCache.keys().next().value; _signFrameImgCache.delete(fk); }
        try { if (map && !map.hasImage(id)) map.addImage(id, rec.img, { pixelRatio: pr }); } catch (e2) {}
        _signFrameImgPending.delete(key);
        refreshSignFramesSoon(60);
      } catch (e2) { _signFrameImgPending.delete(key); }
    });
  } catch (e) {}
}
function collectSignFrameGroups() {
  const out = [];
  try {
    if (!map || !map.getSource(TRAFFIC_SIGN_SOURCE_ID) || typeof map.project !== 'function') return out;
    const feats = map.querySourceFeatures(TRAFFIC_SIGN_SOURCE_ID, { sourceLayer: 'traffic_sign' });
    const canvas = map.getCanvas();
    const w = (canvas && canvas.clientWidth) || 800, h = (canvas && canvas.clientHeight) || 600;
    const margin = 120, sizeMul = signFrameSizeMul();
    const items = [];
    for (let i = 0; i < feats.length && items.length < 500; i++) {
      const f = feats[i];
      if (!f || !f.geometry || f.geometry.type !== 'Point') continue;
      const c = f.geometry.coordinates;
      if (!c || typeof c[0] !== 'number' || typeof c[1] !== 'number') continue;
      const code = signFrameCodeOfProps(f.properties);
      if (!code || !signFramePassesFilter(code)) continue;
      let pt;
      try { pt = map.project([c[0], c[1]]); } catch (e) { continue; }
      if (!pt || pt.x < -margin || pt.x > w + margin || pt.y < -margin || pt.y > h + margin) continue;
      items.push({ code: code, lng: c[0], lat: c[1], x: pt.x, y: pt.y });
    }
    if (items.length === 0) {
      try {
        const rf = (typeof map.queryRenderedFeatures === 'function') ? (map.queryRenderedFeatures({ layers: [TRAFFIC_SIGN_LAYER_ID] }) || []) : [];
        for (let i = 0; i < rf.length && items.length < 500; i++) {
          const f = rf[i];
          if (!f || !f.geometry || f.geometry.type !== 'Point') continue;
          const c = f.geometry.coordinates;
          if (!c || typeof c[0] !== 'number' || typeof c[1] !== 'number') continue;
          const code = signFrameCodeOfProps(f.properties);
          if (!code || !signFramePassesFilter(code)) continue;
          let pt;
          try { pt = map.project([c[0], c[1]]); } catch (e) { continue; }
          if (!pt || pt.x < -margin || pt.x > w + margin || pt.y < -margin || pt.y > h + margin) continue;
          items.push({ code: code, lng: c[0], lat: c[1], x: pt.x, y: pt.y });
        }
      } catch (e) {}
    }
    const groups = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      let placed = false;
      for (let g = 0; g < groups.length; g++) {
        const gr = groups[g];
        if (gr.members.length >= SIGN_FRAME_MAX) continue;
        const dx = gr.x - it.x, dy = gr.y - it.y;
        if (dx * dx + dy * dy <= SIGN_FRAME_GROUP_PX * SIGN_FRAME_GROUP_PX) {
          gr.members.push(it);
          const n = gr.members.length;
          gr.x = (gr.x * (n - 1) + it.x) / n;
          gr.y = (gr.y * (n - 1) + it.y) / n;
          placed = true; break;
        }
      }
      if (!placed) groups.push({ x: it.x, y: it.y, members: [it] });
    }
    for (let g = 0; g < groups.length; g++) {
      if (groups[g].members.length < 2) continue;
      const codes = groups[g].members.map(function(m) { return m.code; });
      let lngLat;
      try { lngLat = map.unproject([groups[g].x, groups[g].y]); } catch (e) { continue; }
      out.push({ key: signFrameKey(codes, sizeMul), codes: codes, lng: lngLat.lng, lat: lngLat.lat, sizeMul: sizeMul });
    }
  } catch (e) {}
  return out;
}
function syncFrameLayerVisibility() {
  try {
    if (!map || !map.getLayer(SIGN_FRAME_LAYER_ID)) return;
    const showOn = !!(signDisplaySettings && signDisplaySettings.show);
    let vectorVisible = true;
    try {
      if (map.getLayer(TRAFFIC_SIGN_LAYER_ID)) vectorVisible = map.getLayoutProperty(TRAFFIC_SIGN_LAYER_ID, 'visibility') !== 'none';
    } catch (e) {}
    map.setLayoutProperty(SIGN_FRAME_LAYER_ID, 'visibility', (showOn && vectorVisible) ? 'visible' : 'none');
  } catch (e) {}
}
function refreshSignFrames() {
  try {
    if (!map || !_signFramesOK) return;
    if (map.getZoom() < 16) return; // [PERF 2026-11-28] Khung bien chi hien tu zoom 16, khoi quet 500 bien vo ich khi zoom xa
    const src = map.getSource(SIGN_FRAME_SOURCE_ID);
    if (!src || typeof src.setData !== 'function') return;
    const groups = collectSignFrameGroups();
    const features = [];
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const rec = _signFrameImgCache.get(g.key);
      const frameId = rec ? rec.id : SIGN_FRAME_PLACEHOLDER_ID;
      if (!rec) signFrameGenerate(g.key, g.codes, g.sizeMul);
      features.push({ type: 'Feature', properties: { frameId: frameId, codes: g.codes.join(','), count: g.codes.length }, geometry: { type: 'Point', coordinates: [g.lng, g.lat] } });
    }
    src.setData({ type: 'FeatureCollection', features: features });
    syncFrameLayerVisibility();
  } catch (e) {}
}
function refreshSignFramesSoon(ms) {
  try {
    if (_signFramesTimer) clearTimeout(_signFramesTimer);
    _signFramesTimer = setTimeout(refreshSignFrames, typeof ms === 'number' ? ms : 300);
  } catch (e) {}
}
var SIGN_VI_NAMES = {
  'information--filling-station': ['', 'Trạm xăng'],
  'information--gas-station': ['I.431', 'Trạm xăng'],
  'information--hospital': ['I.434a', 'Bệnh viện'],
  'information--parking': ['I.408', 'Nơi đỗ xe'],
  'information--rest-area': ['I.432', 'Trạm nghỉ'],
  'mandatory--go-straight': ['R.301a', 'Đi thẳng'],
  'mandatory--keep-left': ['', 'Đi về phía bên trái'],
  'mandatory--keep-right': ['', 'Đi về phía bên phải'],
  'mandatory--roundabout': ['R.303', 'Vòng xuyến'],
  'mandatory--turn-left': ['R.301c', 'Rẽ trái'],
  'mandatory--turn-right': ['R.301b', 'Rẽ phải'],
  'regulatory--maximum-speed-limit-100': ['P.127-100', 'Tốc độ tối đa 100'],
  'regulatory--maximum-speed-limit-30': ['P.127-30', 'Tốc độ tối đa 30'],
  'regulatory--maximum-speed-limit-40': ['P.127-40', 'Tốc độ tối đa 40'],
  'regulatory--maximum-speed-limit-50': ['P.127-50', 'Tốc độ tối đa 50'],
  'regulatory--maximum-speed-limit-60': ['P.127-60', 'Tốc độ tối đa 60'],
  'regulatory--maximum-speed-limit-70': ['P.127-70', 'Tốc độ tối đa 70'],
  'regulatory--maximum-speed-limit-80': ['P.127-80', 'Tốc độ tối đa 80'],
  'regulatory--maximum-speed-limit-90': ['P.127-90', 'Tốc độ tối đa 90'],
  'regulatory--no-bicycles': ['', 'Cấm xe đạp'],
  'regulatory--no-entry': ['P.101', 'Đường cấm'],
  'regulatory--no-heavy-goods-vehicles': ['P.106', 'Cấm xe tải'],
  'regulatory--no-horn': ['', 'Cấm bấm còi'],
  'regulatory--no-left-turn': ['P.103a', 'Cấm rẽ trái'],
  'regulatory--no-motor-vehicles': ['P.102', 'Cấm ô tô'],
  'regulatory--no-motorcycles': ['P.111a', 'Cấm xe máy'],
  'regulatory--no-overtaking': ['P.125', 'Cấm vượt'],
  'regulatory--no-parking': ['P.130', 'Cấm dừng đỗ'],
  'regulatory--no-pedestrians': ['P.112', 'Cấm người đi bộ'],
  'regulatory--no-right-turn': ['P.103b', 'Cấm rẽ phải'],
  'regulatory--no-stopping': ['P.131', 'Cấm đỗ'],
  'regulatory--no-trucks': ['P.106', 'Cấm xe tải'],
  'regulatory--no-u-turn': ['P.123c', 'Cấm quay đầu'],
  'regulatory--stop': ['P.124a', 'Dừng lại'],
  'warning--children': ['W.225', 'Trẻ em'],
  'warning--crossroads': ['W.205a', 'Giao nhau cùng cấp'],
  'warning--curve-left': ['W.201a', 'Ngoặt trái nguy hiểm'],
  'warning--curve-right': ['W.201b', 'Ngoặt phải nguy hiểm'],
  'warning--narrow-road': ['W.203a', 'Đường hẹp'],
  'warning--pedestrian-crossing': ['', 'Người đi bộ qua đường'],
  'warning--pedestrians': ['W.226', 'Người đi bộ'],
  'warning--road-work': ['W.227', 'Công trường'],
  'warning--roundabout': ['W.206', 'Vòng xuyến'],
  'warning--slippery-road': ['W.224', 'Đường trơn'],
  'warning--speed-bump': ['W.222a', 'Gờ giảm tốc'],
  'warning--traffic-signals': ['W.209', 'Đèn tín hiệu'],
  'warning--turn-left': ['', 'Cảnh báo rẽ trái'],
  'warning--turn-right': ['', 'Cảnh báo rẽ phải'],
  'warning--two-way-traffic': ['W.204', 'Đường 2 chiều'],
};

function signViName(code){
  try{
    var c = String(code || '');
    var base = c.replace(/--g[0-9]+$/, '');
    var hit = SIGN_VI_NAMES[base] || SIGN_VI_NAMES[c];
    if (hit) return { ma: hit[0], ten: hit[1] };
    var sp = base.match(/maximum-speed-limit-(\d+)/);
    if (sp) return { ma: 'P.127-' + sp[1], ten: 'Tốc độ tối đa ' + sp[1] };
    if (base.indexOf('regulatory--') === 0) return { ma: '', ten: 'Biển cấm' };
    if (base.indexOf('warning--') === 0) return { ma: '', ten: 'Biển cảnh báo' };
    if (base.indexOf('mandatory--') === 0) return { ma: '', ten: 'Biển hiệu lệnh' };
    if (base.indexOf('information--') === 0) return { ma: '', ten: 'Biển chỉ dẫn' };
    if (base.indexOf('complementary--') === 0) return { ma: '', ten: 'Biển phụ' };
    return { ma: '', ten: 'Biển báo' };
  }catch(e){ return { ma: '', ten: 'Biển báo' }; }
}
try{ if(!document.getElementById('dkSignPopupCss')){ var _dkCss=document.createElement('style'); _dkCss.id='dkSignPopupCss'; _dkCss.textContent='.dk-sign-popup .maplibregl-popup-content{background:#ffffff !important;color:#0f172a !important;border-radius:14px !important;padding:12px 14px !important;box-shadow:0 12px 32px rgba(15,23,42,.28) !important}.dk-sign-popup .maplibregl-popup-tip{border-top-color:#ffffff !important;border-bottom-color:#ffffff !important}.dk-sign-popup .maplibregl-popup-close-button{color:#64748b !important}.dk-sign-title{font-weight:800;color:#0f172a;margin-bottom:6px}.dk-sign-row{display:flex;align-items:center;gap:10px;padding:7px 0;border-top:1px solid #e2e8f0}.dk-sign-row:first-of-type{border-top:0}.dk-sign-row img{width:36px;height:36px;flex:none}.dk-sign-row b{color:#0f172a;font-size:14px}.dk-sign-row small{color:#64748b;font-size:12px}.dk-sign-single{text-align:center}.dk-sign-single b{display:block;color:#0f172a;font-size:15px;margin-bottom:6px}.dk-sign-single img{width:56px;height:56px}.dk-sign-single small{color:#64748b}'; document.head.appendChild(_dkCss); } }catch(e){}
function showSignFramePopup(f, lngLat) {
  try {
    if (!f || !f.properties) return;
    const codes = String(f.properties.codes || '').split(',').filter(Boolean);
    if (!codes.length) return;
    let items = '';
    codes.forEach(function(code) {
      const nm = signViName(code);
      items += '<div class="dk-sign-row"><img src="' + MAPILLARY_SIGN_BASE + '/' + code + '.svg" onerror="this.style.display=\'none\'"><span><b>' + nm.ten + '</b>' + (nm.ma ? '<br><small>' + nm.ma + '</small>' : '') + '</span></div>';
    });
    new maplibregl.Popup({ offset: 12, className: 'dk-sign-popup' }).setLngLat(lngLat)
      .setHTML('<div class="dk-sign-title">' + codes.length + ' biển báo tại đây</div>' + items)
      .addTo(map);
  } catch (e) {}
}
function signFramesWrapSettings() {
  try {
    if (_signFramesWrapped) return;
    _signFramesWrapped = true;
    const wrap = function(name, after) {
      try {
        const orig = window[name];
        if (typeof orig !== 'function') return;
        window[name] = function() {
          let r;
          try { r = orig.apply(null, arguments); } catch (e) {}
          try { after(); } catch (e2) {}
          return r;
        };
      } catch (e) {}
    };
    wrap('setSignCat', function() { refreshSignFramesSoon(150); });
    wrap('setSignShowMapillary', function() { syncFrameLayerVisibility(); refreshSignFramesSoon(150); });
    wrap('setSignSpeedOnly', function() { refreshSignFramesSoon(150); });
    wrap('setSignSize', function() { refreshSignFramesSoon(150); });
    wrap('toggleMapillarySigns', function() { syncFrameLayerVisibility(); });
  } catch (e) {}
}
function initSignFrames() {
  try {
    if (!map || !map.isStyleLoaded()) return false;
    signFramesWrapSettings();
    signFrameMakePlaceholder();
    signFrameEnsureImages();
    if (!map.getSource(SIGN_FRAME_SOURCE_ID)) {
      map.addSource(SIGN_FRAME_SOURCE_ID, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    }
    if (!map.getLayer(SIGN_FRAME_LAYER_ID)) {
      map.addLayer({
        id: SIGN_FRAME_LAYER_ID, type: 'symbol', source: SIGN_FRAME_SOURCE_ID,
        minzoom: 16,
        layout: {
          'icon-image': ['get', 'frameId'],
          'icon-allow-overlap': false,
          'icon-ignore-placement': false,
          'icon-padding': 4,
          'icon-anchor': 'center'
        },
        paint: { 'icon-opacity': 1 }
      });
    }
    map.off('click', SIGN_FRAME_LAYER_ID);
    map.on('click', SIGN_FRAME_LAYER_ID, function(ev) {
      try{ if (document.body && document.body.classList.contains('rp-preview-open')) return; }catch(e){}
      // [STREETVIEW-360 2026-11-26]
      try{ if (typeof dk360HandleTap === 'function' && dk360HandleTap(ev.lngLat)) return; }catch(_){}
      try{ if (touchMarker && touchMarker.getPopup && touchMarker.getPopup() && touchMarker.getPopup().isOpen() && typeof closePopupSmoothly === 'function') closePopupSmoothly(touchMarker); }catch(e){}
      try { if (ev.features && ev.features[0]) showSignFramePopup(ev.features[0], ev.lngLat); } catch (e) {}
    });
    map.off('mouseenter', SIGN_FRAME_LAYER_ID);
    map.off('mouseleave', SIGN_FRAME_LAYER_ID);
    map.on('mouseenter', SIGN_FRAME_LAYER_ID, function() { try { map.getCanvas().style.cursor = 'pointer'; } catch (e) {} });
    map.on('mouseleave', SIGN_FRAME_LAYER_ID, function() { try { map.getCanvas().style.cursor = ''; } catch (e) {} });
    if (!_signFramesMoveBound) {
      _signFramesMoveBound = true;
      map.on('moveend', function() { refreshSignFramesSoon(150); });
      map.on('zoomend', function() { refreshSignFramesSoon(150); });
    }
    _signFramesOK = true;
    syncFrameLayerVisibility();
    refreshSignFramesSoon(50);
    setTimeout(function() { try { refreshSignFrames(); } catch (e) {} }, 600);
    setTimeout(function() { try { refreshSignFrames(); } catch (e) {} }, 1600);
    try { if (typeof map.once === 'function') map.once('idle', function() { refreshSignFramesSoon(200); }); } catch (e2) {}
    return true;
  } catch (e) {
    _signFramesOK = false;
    return false;
  }
}

function addMapillarySignsLayer() {
  if (!map || !map.isStyleLoaded()) return false;
  if (!map.hasImage('sign-fallback')) { try { map.addImage('sign-fallback', getFallbackSignImageData()); } catch(e){} }
  if (map.getLayer(TRAFFIC_SIGN_LAYER_ID)) { try { initSignFrames(); } catch (e) {} return true; }
  if (!map.getSource(TRAFFIC_SIGN_SOURCE_ID)) return false;

  let iconExpr = ['coalesce', ['get', 'object_value'], ['get', 'value'], 'sign-fallback'];
  if (signDisplaySettings.speedOnly) {
    iconExpr = ['case',
      ['in', 'speed', ['coalesce', ['get', 'object_value'], ['get', 'value'], '']],
      ['coalesce', ['get', 'object_value'], ['get', 'value'], 'sign-fallback'],
      ''
    ];
  }
  const sizeMul = getSignIconSize();
  // FIX 2026-11-29: boc addLayer trong try/catch — neu filter/expression loi thi tra false de caller retry,
  // thay vi throw pha ca initMapillarySignsLayer (lam layer khong bao gio duoc them).
  try {
  map.addLayer({
    id: TRAFFIC_SIGN_LAYER_ID, type: 'symbol', source: TRAFFIC_SIGN_SOURCE_ID,
    'source-layer': 'traffic_sign',
    minzoom: 16,
    filter: getSignLayerFilter(),
    layout: {
      'icon-image': iconExpr,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.4 * sizeMul, 18, 0.9 * sizeMul],
      'icon-allow-overlap': false,
      'icon-ignore-placement': false,
      'icon-padding': 4, // [PERF 2026-11-28] 12 -> 4: bot chi phi collision-detection khi Ha Noi co hang tram bien
      'icon-anchor': 'center'
    },
    paint: { 'icon-opacity': 0.95 }
  });
  } catch (e) { return false; }
  if (!signDisplaySettings.show) {
    map.setLayoutProperty(TRAFFIC_SIGN_LAYER_ID, 'visibility', 'none');
  }
  map.off('click', TRAFFIC_SIGN_LAYER_ID);
  map.off('mouseenter', TRAFFIC_SIGN_LAYER_ID);
  map.off('mouseleave', TRAFFIC_SIGN_LAYER_ID);
  map.on('click', TRAFFIC_SIGN_LAYER_ID, (ev) => {
    try{ if (document.body && document.body.classList.contains('rp-preview-open')) return; }catch(e){}
    // [STREETVIEW-360 2026-11-26]
    try{ if (typeof dk360HandleTap === 'function' && dk360HandleTap(ev.lngLat)) return; }catch(_){}
    try{ if (touchMarker && touchMarker.getPopup && touchMarker.getPopup() && touchMarker.getPopup().isOpen() && typeof closePopupSmoothly === 'function') closePopupSmoothly(touchMarker); }catch(e){}
    const f = ev.features[0];
    const code = (f.properties && (f.properties.object_value || f.properties.value)) || 'Không rõ';
    const nm = signViName(code);
    const imgUrl = `${MAPILLARY_SIGN_BASE}/${code}.svg`;
    new maplibregl.Popup({ offset: 12, className: 'dk-sign-popup' }).setLngLat(ev.lngLat)
      .setHTML(`<div class="dk-sign-single"><b>${nm.ten}</b><img src="${imgUrl}" onerror="this.style.display='none'">${nm.ma ? `<small>${nm.ma}</small>` : ''}</div>`)
      .addTo(map);
  });
  map.on('mouseenter', TRAFFIC_SIGN_LAYER_ID, () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', TRAFFIC_SIGN_LAYER_ID, () => { map.getCanvas().style.cursor = ''; });
  try { initSignFrames(); } catch (e) {}
  return true;
}

function initMapillarySignsLayer() {
  if (!map) return;
  // setStyle() đã xóa source -> add lại. Nếu source còn mà layer mất (trường hợp setStyle dở dang) thì addLayer lại ngay.
  if (!map.getSource(TRAFFIC_SIGN_SOURCE_ID)) {
    map.addSource(TRAFFIC_SIGN_SOURCE_ID, {
      type: 'vector',
      tiles: [MAPILLARY_VTP_URL('{z}', '{x}', '{y}')],
      minzoom: 14,
      maxzoom: 14
    });
  }
  // styleimagemissing: bind 1 lần thì được, nhưng phải kiểm tra map còn handler không sau setStyle.
  // MapLibre giữ handler qua setStyle, nên giữ flag này là OK — khác với sourcedata ở dưới.
  if (!map._signImageMissingBound) {
    map._signImageMissingBound = true;
    map.on('styleimagemissing', (e) => {
      const id = e.id;
      if (!id || id === 'sign-fallback') return;
      if (map.hasImage(id)) return;
      if (id.includes('--')) ensureSignIcon(id);
    });
  }
  // sourcedata: GỠ handler cũ rồi bind lại mỗi lần — handler mới mới có closure đúng.
  // Tile về -> đảm bảo layer tồn tại + preload icon cho vùng mới. Không block việc addLayer.
  if (_signSourcedataHandler) map.off('sourcedata', _signSourcedataHandler);
  let _signPreloadTimer = null;
  _signSourcedataHandler = (e) => {
    if (e.sourceId !== TRAFFIC_SIGN_SOURCE_ID) return;
    addMapillarySignsLayer();
    if (!e.isSourceLoaded) return;
    // [PERF 2026-11-28] Khong quet toan bo tile moi lan tile ve (Ha Noi: hang nghin bien -> fetch+rasterize lien tuc gay lag).
    // Chi top-up icon trong viewport, debounce 500ms; icon thieu that su se do 'styleimagemissing' nap theo nhu cau.
    if (_signPreloadTimer) clearTimeout(_signPreloadTimer);
    _signPreloadTimer = setTimeout(preloadVisibleSignIcons, 500);
    refreshSignFramesSoon(400);
  };
  map.on('sourcedata', _signSourcedataHandler);
  // Add layer NGAY, không đợi sourcedata — icon thiếu sẽ được nạp qua styleimagemissing.
  addMapillarySignsLayer();
  // FIX 2026-11-29: retry them layer neu chua co (vi du addLayer loi lan dau). Lam 3 lan, moi lan cach 3s.
  try{
    var _signRetryN = 0;
    var _signRetry = setInterval(function(){
      try{
        if (!map || map.getLayer(TRAFFIC_SIGN_LAYER_ID)) { clearInterval(_signRetry); return; }
        addMapillarySignsLayer();
        _signRetryN++;
        if (_signRetryN >= 3) clearInterval(_signRetry);
      }catch(_){ clearInterval(_signRetry); }
    }, 3000);
  }catch(_){}
  setTimeout(preloadVisibleSignIcons, 2000);
}

window.toggleMapillarySigns = function() {
  if (!map || !map.getLayer(TRAFFIC_SIGN_LAYER_ID)) return;
  const v = map.getLayoutProperty(TRAFFIC_SIGN_LAYER_ID, 'visibility');
  const next = v === 'none' ? 'visible' : 'none';
  map.setLayoutProperty(TRAFFIC_SIGN_LAYER_ID, 'visibility', next);
  showCustomToast(next === 'visible' ? '🚸 Đã bật biển báo' : 'Đã tắt biển báo', 'info');
};

/* ========== SIGN DISPLAY SETTINGS ========== */

function ensureSignCatControls() {
  try {
    if (document.getElementById('signCatControls')) return;
    const body = document.querySelector('#signDisplaySettingsModal .report-body');
    if (!body) return;
    const cats = (signDisplaySettings && signDisplaySettings.cats) || {};
    const rows = [
      ['cam', 'Bi\u1ec3n c\u1ea5m'],
      ['canh_bao', 'Bi\u1ec3n c\u1ea3nh b\u00e1o'],
      ['hieu_lenh', 'Bi\u1ec3n hi\u1ec7u l\u1ec7nh'],
      ['chi_dan', 'Bi\u1ec3n ch\u1ec9 d\u1eabn'],
      ['other', 'Bi\u1ec3n kh\u00e1c']
    ];
    const wrap = document.createElement('div');
    wrap.className = 'voice-setting-row';
    wrap.id = 'signCatControls';
    let html = '<span class="voice-setting-title"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#3b82f6;"><path d="M3 5 H21 L14 13.5 V20 L10 17.5 V13.5 Z"/></svg> Lo\u1ea1i bi\u1ec3n hi\u1ec7n</span>';
    rows.forEach(function(r){
      html += '<label style="display:flex;align-items:center;gap:10px;padding:6px 2px;font-size:.85rem;color:var(--text);cursor:pointer;"><input type="checkbox" ' + (cats[r[0]] ? 'checked' : '') + ' onchange="setSignCat(\'' + r[0] + '\', this.checked)" style="width:18px;height:18px;accent-color:#3b82f6;"> ' + r[1] + '</label>';
    });
    wrap.innerHTML = html;
    const closeBtn = body.querySelector('[onclick^="closeSignDisplaySettings"]');
    if (closeBtn && closeBtn.parentNode === body) body.insertBefore(wrap, closeBtn);
    else body.appendChild(wrap);
  } catch (e) {}
}

window.openSignDisplaySettings = function() {
  document.getElementById('settingsModal').classList.remove('open');
  document.getElementById('signDisplaySettingsModal').classList.add('open');
  document.getElementById('signShowSwitch').checked = signDisplaySettings.show;
  document.getElementById('signSpeedOnlySwitch').checked = signDisplaySettings.speedOnly;
  ['small', 'medium', 'large'].forEach(s => {
    const b = document.getElementById('signSize-' + s);
    if (b) b.classList.toggle('active', signDisplaySettings.size === s);
  });
  ensureSignCatControls();
};
window.closeSignDisplaySettings = function() {
  document.getElementById('signDisplaySettingsModal').classList.remove('open');
  localStorage.setItem('drivekit_sign_display', JSON.stringify(signDisplaySettings));
  document.getElementById('settingsModal').classList.add('open');
};
window.setSignShowMapillary = function(on) {
  signDisplaySettings.show = on;
  localStorage.setItem('drivekit_sign_display', JSON.stringify(signDisplaySettings));
  if (map && map.getLayer(TRAFFIC_SIGN_LAYER_ID)) {
    map.setLayoutProperty(TRAFFIC_SIGN_LAYER_ID, 'visibility', on ? 'visible' : 'none');
  }
};
window.setSignSpeedOnly = function(on) {
  signDisplaySettings.speedOnly = on;
  localStorage.setItem('drivekit_sign_display', JSON.stringify(signDisplaySettings));
  if (map && map.getLayer(TRAFFIC_SIGN_LAYER_ID)) {
    const expr = on
      ? ['case',
          ['>=', ['index-of', 'speed', ['coalesce', ['get', 'object_value'], ['get', 'value'], '']], 0],
          ['coalesce', ['get', 'object_value'], ['get', 'value'], 'sign-fallback'],
          ''
        ]
      : ['coalesce', ['get', 'object_value'], ['get', 'value'], 'sign-fallback'];
    map.setLayoutProperty(TRAFFIC_SIGN_LAYER_ID, 'icon-image', expr);
  }
};
window.setSignSize = function(size) {
  signDisplaySettings.size = size;
  ['small', 'medium', 'large'].forEach(s => {
    const b = document.getElementById('signSize-' + s);
    if (b) b.classList.toggle('active', s === size);
  });
  localStorage.setItem('drivekit_sign_display', JSON.stringify(signDisplaySettings));
  if (map && map.getLayer(TRAFFIC_SIGN_LAYER_ID)) {
    const m = getSignIconSize();
    map.setLayoutProperty(TRAFFIC_SIGN_LAYER_ID, 'icon-size', [
      'interpolate', ['linear'], ['zoom'], 14, 0.4 * m, 18, 0.9 * m
    ]);
  }
};

/* ========== WORKER API WRAPPERS ========== */
async function apiSearch(query, lat = null, lng = null, radius = null) {
  try {
    let url = `${WORKER_URL}/api/search?q=${encodeURIComponent(query)}`;
    if (lat && lng) { url += `&lat=${lat}&lng=${lng}`; if (radius) url += `&radius=${radius}`; }
    const r = await fetch(url);
    if (!r.ok) return { results: [], counts: null };
    const j = await r.json();
    return { results: j.results || [], counts: j.counts || null };
  } catch (e) { return { results: [], counts: null }; }
}

/* ========== GEOAPIFY ROUTING TU FRONTEND (v149) ========== */
/* Geoapify chan IP Cloudflare Workers (HTTP 403) nen Worker khong goi
   duoc (v148). Goi thang tu trinh duyet (IP nha mang + Referer
   drive-kit.pages.dev) thi duoc. Key nam trong code web (chap nhan nhu
   Birthday-1), da khoa theo Referer drive-kit.pages.dev + github.io
   tren dashboard Geoapify nen key chi xai duoc tu web DriveKit.
   Xoay vong 3 key khi 429/loi. Tra ve dung dinh dang web nhu Worker. */
const GEOAPIFY_FRONTEND_KEYS = [
  '93268deaaaf9489d879ec181f1384e9b',
  '4e7d216f24a14d54a8e667e28ca80989',
  'a676ffec760f48fe9a64c35989e4d0ab'
];
function geoapifyRouteModeFrontend(mode){
  const m=String(mode||'driving').toLowerCase();
  if(m==='motorcycle') return 'motorcycle';
  if(m==='hd') return 'scooter';
  if(m==='truck') return 'truck';
  if(m==='bus') return 'bus';
  if(m==='walking'||m==='pedestrian') return 'walk';
  if(m==='bicycle'||m==='bike') return 'bicycle';
  return 'drive';
}
function mapGeoapifyManeuverFrontend(text){
  const t=String(text||'').toLowerCase();
  if(t.includes('rẽ trái')||t.includes('turn left')||t.includes(' left')) return {type:'turn', modifier:'left'};
  if(t.includes('rẽ phải')||t.includes('turn right')||t.includes(' right')) return {type:'turn', modifier:'right'};
  if(t.includes('quay đầu')||t.includes('u-turn')||t.includes('uturn')) return {type:'turn', modifier:'uturn'};
  if(t.includes('vòng xuyến')||t.includes('vòng xoay')||t.includes('roundabout')) return {type:'roundabout', modifier:''};
  if(t.includes('đến nơi')||t.includes('đích đến')||t.includes('arrive')||t.includes('destination')) return {type:'arrive', modifier:''};
  if(t.includes('xuất phát')||t.includes('bắt đầu')||t.includes('depart')||t.includes('start')) return {type:'depart', modifier:''};
  return {type:'continue', modifier:''};
}
async function fetchGeoapifyRouteFrontend(from, to, mode){
  const gMode=geoapifyRouteModeFrontend(mode);
  for(const key of GEOAPIFY_FRONTEND_KEYS){
    try{
      const u=`https://api.geoapify.com/v1/routing?waypoints=${from.lat},${from.lng}|${to.lat},${to.lng}&mode=${gMode}&apiKey=${encodeURIComponent(key)}`;
      const r=await fetch(u, { headers:{ 'Accept':'application/json' }, signal:AbortSignal.timeout(8000) });
      if(!r.ok) continue;
      const j=await r.json();
      const feats=Array.isArray(j.features)?j.features:[];
      if(!feats.length) return null;
      const out=[];
      for(const f of feats){
        const props=f.properties||{};
        const geom=f.geometry||{};
        // Geoapify tra ve MultiLineString: coordinates = [ [[lon,lat],...], ... ] -> lam phang thanh 1 mang diem.
        let rawCoords=[];
        if(geom.type==='MultiLineString'&&Array.isArray(geom.coordinates)){
          for(const line of geom.coordinates){ if(Array.isArray(line)) rawCoords.push(...line); }
        }else if(Array.isArray(geom.coordinates)){
          rawCoords=geom.coordinates;
        }
        if(rawCoords.length<2) continue;
        const coords=rawCoords.map(c=>[c[1], c[0]]); // GeoJSON [lon,lat] -> web [lat,lon]
        const steps=[];
        const legs=Array.isArray(props.legs)?props.legs:[];
        for(const leg of legs){
          for(const st of (Array.isArray(leg.steps)?leg.steps:[])){
            const idx=Number.isInteger(st.from_index)?st.from_index:0;
            const c=rawCoords[idx]||rawCoords[0];
            const text=(st.instruction&&st.instruction.text)||'';
            const mapped=mapGeoapifyManeuverFrontend(text);
            steps.push({
              maneuver:{ location:[c[0], c[1]], type:mapped.type, modifier:mapped.modifier, instruction:text },
              distance:st.distance||0, duration:st.duration||0
            });
          }
        }
        out.push({
          geometry:{coordinates:coords},
          distance:Math.round(props.distance||0),
          duration:Math.round(props.time||0),
          legs:[{steps}],
          provider:'Geoapify', mode
        });
      }
      const good=out.filter(x=>x.distance>0&&x.geometry.coordinates.length>=2);
      if(good.length) return good;
      return null;
    }catch(e){ continue; }
  }
  return null;
}

async function apiRoute(origin, dest, mode, bypassCache = false, specs = null) {
  // [v149] Thu Geoapify tu frontend truoc (trinh duyet goi duoc, Worker bi chan 403).
  // Neu duoc thi tiet kiem quota TomTom; neu loi thi roi xuong Worker nhu cu.
  try{
    const gRoutes=await fetchGeoapifyRouteFrontend(origin, dest, mode);
    if(gRoutes && gRoutes.length) return gRoutes;
  }catch(e){ /* roi xuong Worker */ }
  let url = `${WORKER_URL}/api/route?fromLat=${origin.lat}&fromLng=${origin.lng}&toLat=${dest.lat}&toLng=${dest.lng}&mode=${encodeURIComponent(mode)}`;
  if (specs) {
    if (specs.seats) url += `&seats=${specs.seats}`;
    if (specs.axles) url += `&axles=${specs.axles}`;
    if (specs.bus_type) url += `&bus_type=${encodeURIComponent(specs.bus_type)}`;
    // [v147] Can nang xe tai (tan) + kich thuoc (m) + container.
    if (specs.weight) url += `&weight=${specs.weight}`;
    if (specs.length) url += `&length=${specs.length}`;
    if (specs.width) url += `&width=${specs.width}`;
    if (specs.height) url += `&height=${specs.height}`;
    if (specs.container) url += `&container=${encodeURIComponent(specs.container)}`;
  }
  if (bypassCache) url += '&nocache=1';
  let r = null, lastErr = null;
  // Valhalla 502/503 = server dang ngu / dang khoi dong lai (Codespaces / HF Spaces) -> thu lai 2 lan, moi lan cach 2s
  for(let attempt = 0; attempt < 3; attempt++){
    try{
      r = await fetch(url);
      if(r.ok) break;
      if(r.status === 502 || r.status === 503 || r.status === 504){
        lastErr = 'Máy chủ dẫn đường đang khởi động lại (HTTP ' + r.status + ')';
        if(attempt < 2) await new Promise(res => setTimeout(res, 2000));
        continue;
      }
      break;
    }catch(e){ lastErr = e.message || 'Lỗi kết nối'; if(attempt < 2) await new Promise(res => setTimeout(res, 2000)); else throw e; }
  }
  if (!r || !r.ok) {
    let errText = lastErr || ('Lỗi kết nối máy chủ (HTTP ' + (r ? r.status : '??') + ')');
    try { const j = await r.json(); if (j.error) errText = j.error; } catch(e){}
    // Doi loi ky thuat thanh loi de hieu cho dien thoai
    if(/502|503|504/.test(errText) || /502|503|504/.test(String(r && r.status))) errText = 'Máy chủ dẫn đường đang bận / đang khởi động lại. Vui lòng thử lại sau vài giây.';
    throw new Error(errText);
  }
  const j = await r.json();
  if (!j.routes) throw new Error('Không có tuyến đường trả về');
  return j.routes;
}

async function apiReverseGeocode(lat, lng) {
  try {
    const r = await fetch(`${WORKER_URL}/api/geocode?lat=${lat}&lng=${lng}`);
    if (!r.ok) return '';
    const j = await r.json();
    return j.name || '';
  } catch { return ''; }
}

// Parse toa do "lat lng" / "lat, lng" tu text (2026-12-01): dung cho AI chi
// duong + o search. Yeu cau ca 2 so deu co phan thap phan (de khong nham
// "Duong 23 Thang 8" — so nguyen khong phai toa do). Neu so dau > 90 va
// so sau <= 90 thi doi cho nhau (user go lng truoc).
function parseCoordsText(text){
  try{
    const t = String(text || '').replace(/tọa độ|toa do|toạ độ/gi, ' ').replace(/vĩ độ|vi do|kinh độ|kinh do/gi, ' ');
    const m = t.match(/(-?\d{1,3}\.\d+)\s*[,;]?\s*(-?\d{1,3}\.\d+)/);
    if (!m) return null;
    let a = parseFloat(m[1]), b = parseFloat(m[2]);
    if (isNaN(a) || isNaN(b)) return null;
    if (Math.abs(a) > 90 && Math.abs(b) <= 90){ const tmp = a; a = b; b = tmp; }
    if (Math.abs(a) > 90 || Math.abs(b) > 180) return null;
    return { lat: a, lng: b };
  }catch(e){ return null; }
}

async function checkWorkerHealth() {
  try {
    const r = await fetch(`${WORKER_URL}/`, { method: 'GET' });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

/* ========== D1 STATIC WARNINGS ========== */
async function getStaticWarnings(bounds) {
  try {
    const r = await fetch(`${WORKER_URL}/warnings?minLat=${bounds.south}&maxLat=${bounds.north}&minLng=${bounds.west}&maxLng=${bounds.east}`);
    if (!r.ok) return [];
    const j = await r.json();
    return j.warnings || [];
  } catch { return []; }
}
async function saveStaticWarning(type, lat, lng, speed, uid) {
  try {
    const r = await fetch(`${WORKER_URL}/warnings`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, lat, lng, speed, uid })
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } catch (e) { throw e; }
}

/* ========== PARSE GMAPS URL ========== */
function parseGmapsUrl(url) {
  let m = url.match(/@(-?\d+\.?\d*),(-?\d+\.?\d*)/);
  if (m) return { lat: parseFloat(m[1]), lng: parseFloat(m[2]) };
  m = url.match(/[?&](?:q|ll)=(-?\d+\.?\d*),(-?\d+\.?\d*)/);
  if (m) return { lat: parseFloat(m[1]), lng: parseFloat(m[2]) };
  m = url.match(/!3d(-?\d+\.?\d*)!4d(-?\d+\.?\d*)/);
  if (m) return { lat: parseFloat(m[1]), lng: parseFloat(m[2]) };
  m = url.match(/\/place\/([^/]+)\/@(-?\d+\.?\d*),(-?\d+\.?\d*)/);
  if (m) return { lat: parseFloat(m[2]), lng: parseFloat(m[3]), name: decodeURIComponent(m[1].replace(/\+/g, ' ')) };
  return null;
}

/* ========== GLOBAL STATE ========== */
let map = null;
let currentUser = null;
let startPoint = null;
let endPoint = null;
let userMarker = null;
let gpsCircleGeoJSON = null;
let currentRouteCoords = [];
let currentRouteData = null;
let alternativeRoutesData = [];
let watchId = null;
let lastUserPos = null;
let lastHeading = 0;
let searchContext = 'view';
let initialCenter = [21.0285, 105.8542];
// [SYNC 2026-11-28] Mo ban do o vi tri biet lan truoc (luu trong may) thay vi mac dinh Ha Noi.
try { const _lp = JSON.parse(localStorage.getItem('drivekit_last_pos') || 'null'); if (_lp && isFinite(_lp.lat) && isFinite(_lp.lng)) initialCenter = [_lp.lat, _lp.lng]; } catch (e) {}
let initialZoom = 16;
let lastSnapIndex = 0;
let smoothedSpeed = 0;
/* [MOI 2026-11-25] CAI DAT TU DONG DOI TUYEN: 'ask' = hien popup hoi, 'auto' = doi tuyen ngay khong hoi */
const ROUTE_SETTINGS_KEY = 'drivekit_route_settings';
let routeSettings = { autoReroute: 'ask' };
try { const _rs = JSON.parse(localStorage.getItem(ROUTE_SETTINGS_KEY) || 'null'); if (_rs && (_rs.autoReroute === 'ask' || _rs.autoReroute === 'auto')) routeSettings.autoReroute = _rs.autoReroute; } catch (e) {}
function getAutoRerouteMode() { return routeSettings.autoReroute === 'auto' ? 'auto' : 'ask'; }
let offRouteCount = 0;
/* ============================================================
   [MOI 2026-11-22] POPUP HOI DOI TUYEN KHI LECH HUONG
   - Cu: checkOffRoute lech >35m x 2 lan -> autoReroute NGAY, khong hoi user.
   - Moi (2026-11-25): lech >35m x 2 lan -> tuy cai dat 'Tu dong doi tuyen' (mac dinh: Hoi):
     + Hoi: hien popup "Ban co the dang di sai tuyen duong [Khong can] [OK]" - Bam OK -> autoReroute(tu vi tri hien tai); Bam Khong can -> giu tuyen cu, khong hoi lai trong 45s (hoac cho den khi user quay lai dung tuyen thi reset)
     + Tu dong doi: autoReroute ngay, khong hien popup.
   - Reroute BAT BUOC do vung cam moi (recomputeAvoidZones) van goi autoReroute() truc tiep, KHONG qua popup.
   ============================================================ */
let offRoutePopupEl = null;
let isOffRoutePopupOpen = false;
let offRoutePopupAt = 0;
let offRouteDeclinedUntil = 0;
let offRoutePendingPos = null;
let offRoutePendingDist = 0;
const OFF_ROUTE_POPUP_COOLDOWN_MS = 45000; // Sau khi bam Khong, 45s sau moi hoi lai (neu van lech)
const OFF_ROUTE_ASK_DIST_M = 35; // Giong nguong cu: lech >35m moi tinh la lech
let isRerouting = false;
let isSearchDebugMode = localStorage.getItem('drivekit_search_debug') === '1';

let voiceSettings = JSON.parse(localStorage.getItem('drivekit_voice_settings') || 'null') || {
  volume: 100, nav: 'always', warning: 'always', poi: 'vibrate', avoid: 'always'
};
let warnedReports = new Set();
let warnedAvoidZones = new Set();
let warnedPois = new Set();

let voiceEnabled = true;
let voiceRouteSteps = null;
let voiceStepIndex = 0;
let voiceCheckTimer = null;
let currentVehicleMode = 'driving';
let currentSortMode = 'fastest';
let tripStartTime = null;
let arrivalHandled = false;
const ARRIVAL_RADIUS_M = 20;
let tempPinLatLng = null;
let tempPinName = "";
const ROUTE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899'];
let tempPoiLatLng = null;
let tempPoiTag = null;
let restStopFilterActive = false;
let currentDetailPoi = null;
let allRestStops = [];
let allTollStations = [];
let allMandatoryPlaces = [];
let allMarkets = [];
let allDriverServices = [];
let allCommunityPois = [];
let allReports = {};
let allAvoidZones = [];
let previousAvoidZones = [];
let allSavedPlaces = {};
let allHistory = [];
let allSavedRoutes = [];
let allSavedTrips = [];
let allSharedLinks = [];
let _fsRestStops = [];
let _fsCommunityPois = [];
let _fsAvoidZones = [];
let _fsSavedPlaces = {};
let _fsHistory = [];
let _fsSavedRoutes = [];
let _fsSavedTrips = [];
let _rtdbReports = {};
let communityPoiMarkers = [];
let restStopMarkers = [];
let reportMarkers = [];
let savedPlacesMarkers = [];
let avoidZoneMarkers = [];
let searchResultMarkers = [];
let staticWarningMarkers = [];
let staticWarningsGridCache = {};
let staticWarningsTimer = null;
let _unsub = { fsRest:null, fsPoi:null, fsAvoid:null, fsSaved:null, fsHistory:null, fsRoutes:null, rtdbReports:null };
let liveEnabled = false;
let liveRoomCode = null;
let liveIsPublic = false;
let liveGpsInterval = null;
let liveHeartbeatInterval = null;
let liveRoomUnsub = null;
let livePublicUnsub = null;
let liveRoomMembers = [];
let livePublicUsers = [];
let liveMemberMarkers = {};
let liveMyMarker = null;
let liveMyAnimState = null;
let liveMemberAnimStates = {};
const LIVE_GPS_INTERVAL = 6000;
const LIVE_ANIM_DURATION = 6000;
const LIVE_HEARTBEAT_TIMEOUT = 120000;
let isViewingLiveTrack = false;
let touchMarker = null;
// [FIX 2026-11-24] Khai bao state dieu huong: module la strict mode, doc/gan bien chua khai bao nem ReferenceError -> tap chet ngay dong dau handler.
let isNavigating = false;
let navFollowMode = 'free';
let _isUserDraggingMap = false;
var updateNavCamera = null; // [PATCH7] khai bao: module strict, gan bien chua khai bao se throw -> camera follow chet
var _lastCamAt = 0; // [PATCH7] throttle camera, cung ly do
var _dkLastAcc = null; // [PATCH9] accuracy GPS moi nhat, dung tinh cua snap
var _gpsLastAcceptedAt = 0, _gpsLastAcceptedPos = null; // [GPS-PRECISION v157] FIX: 2 bien nay truoc day dung ma khong khai bao - module strict se throw ReferenceError trong watchPosition (giong loi PATCH7 da sua cho updateNavCamera), lam chet callback GPS
var _dkFreezePos = null; // [v191] Diem hien thi dang giu khi dung yen (chi anh huong hien thi, khong anh huong vi tri tho)
var _dkFreeSnap = null; // [v193] Diem dinh duong gan nhat tu tile tren may (chay tu do, khong tuyen)
var _dkFreeSnapReqAt = 0;
var _dkFreeSnapReqPos = null;
var _dkFreeSnapSeg = null; // [v194] Doan duong cua lan bam truoc {aLat,aLng,bLat,bLng}
var _dkFreeSnapOff = 0; // [v194] So lan lien tiep diem tho lech >12m khoi diem bam
var _dkFreeSegCache = []; // [v194] Doan duong da thay gan day (toi da 300, het han 120s)
var _dkFreeSnapClass = ''; // [v195] class cua doan vua bam
var _dkFreeSnapLevel = ''; // [v195] brunnel/structure cua doan vua bam
var _dkFreeSnapSwitch = null; // [v195] {key, callNo} ung vien doi duong dang cho xac nhan
var _dkTileSnapCallNo = 0; // [v195]
var _dkPrefetchAt = 0; // [v195]
var _dkPrefetchTiles = {}; // [v195] z/x/y -> ts da tai truoc
function dkSnapGate(){ try{ var a=_dkLastAcc; if(!a||!isFinite(a)||a<=0) return 40; return Math.max(40, Math.min(150, a)); }catch(e){ return 40; } } // [PATCH9]
function dkArrowRot(h){ try{ var mb=(typeof map!=='undefined'&&map&&map.getBearing)?(map.getBearing()||0):0; var r=((h||0)-mb)%360; if(r>180) r-=360; if(r<-180) r+=360; return r; }catch(e){ return h||0; } } // [PATCH9] goc man hinh = bearing duong - bearing map, giong rotateGoogleUserArrow
let whiteArrowMarker = null;
let whiteArrowAheadMarker = null;
let updateWhiteTurnArrow = null;
let _lastWhiteArrowAt = 0;
let _lastWhiteStepIdx = -1;

// [FIX 2026-11-25] Ham bearing con thieu: code mui ten trang goi bearingBetween() nhung chua tung co dinh nghia -> goc luon 0. Cung cong thuc nhu getRouteBearingAhead.
function bearingBetween(lat1, lng1, lat2, lng2){
  try{
    const la1 = lat1 * Math.PI/180, la2 = lat2 * Math.PI/180;
    const dLng = (lng2 - lng1) * Math.PI/180;
    const y = Math.sin(dLng) * Math.cos(la2);
    const x = Math.cos(la1)*Math.sin(la2) - Math.sin(la1)*Math.cos(la2)*Math.cos(dLng);
    const br = Math.atan2(y, x) * 180/Math.PI;
    return (br + 360) % 360;
  }catch(e){ return 0; }
}

// [v147] Xe tai: them can nang that (tan), kich thuoc that (m), container — de xep nhom phi + truyen TomTom thay mac dinh.
// Xe buyt: them so ghe (de xep nhom phi theo AI maps) + loai 'public' (buyt cong cong → Nhom 1).
let userVehicleSpecs = { type: 'car', seats: 5, axles: 2, truckWeight: null, truckLength: null, truckWidth: null, truckHeight: null, container: 'none' };
let currentCarSeats = 5;
let currentTruckAxles = 2;
let currentBusType = 'regular';
let currentBusSeats = 30;
// [v147] Luu tham so xe vao localStorage de khoi nhap lai moi lan mo app.
const VEHICLE_SPECS_KEY = 'drivekit_vehicle_specs';
function saveVehicleSpecs(){
  try{
    localStorage.setItem(VEHICLE_SPECS_KEY, JSON.stringify({ seats: userVehicleSpecs.seats, axles: userVehicleSpecs.axles, truckWeight: userVehicleSpecs.truckWeight, truckLength: userVehicleSpecs.truckLength, truckWidth: userVehicleSpecs.truckWidth, truckHeight: userVehicleSpecs.truckHeight, container: userVehicleSpecs.container, busType: currentBusType, busSeats: currentBusSeats }));
  }catch(e){}
}
function loadVehicleSpecs(){
  try{
    const s = JSON.parse(localStorage.getItem(VEHICLE_SPECS_KEY) || 'null');
    if (!s || typeof s !== 'object') return;
    if (s.seats != null && isFinite(+s.seats)){ userVehicleSpecs.seats = +s.seats; currentCarSeats = +s.seats; }
    if (s.axles != null && isFinite(+s.axles)){ userVehicleSpecs.axles = +s.axles; currentTruckAxles = +s.axles; }
    if (s.truckWeight != null && isFinite(+s.truckWeight) && +s.truckWeight > 0) userVehicleSpecs.truckWeight = +s.truckWeight;
    if (s.truckLength != null && isFinite(+s.truckLength) && +s.truckLength > 0) userVehicleSpecs.truckLength = +s.truckLength;
    if (s.truckWidth != null && isFinite(+s.truckWidth) && +s.truckWidth > 0) userVehicleSpecs.truckWidth = +s.truckWidth;
    if (s.truckHeight != null && isFinite(+s.truckHeight) && +s.truckHeight > 0) userVehicleSpecs.truckHeight = +s.truckHeight;
    if (s.container === 'under40' || s.container === 'from40' || s.container === 'none') userVehicleSpecs.container = s.container;
    if (s.busType === 'regular' || s.busType === 'sleeper' || s.busType === 'public') currentBusType = s.busType;
    if (s.busSeats != null && isFinite(+s.busSeats) && +s.busSeats > 0) currentBusSeats = Math.min(Math.max(Math.round(+s.busSeats), 1), 100);
  }catch(e){}
}
try{ loadVehicleSpecs(); }catch(e){}

let isNearbyPickingMode = false;
let nearbyCenterMarker = null;
let nearbyResultMarkers = [];
let currentNearbyCenter = null;

const POI_TAG_CONFIG = {
  supermarket: { icon: 'fa-shopping-cart', label: 'Siêu thị', color: '#10b981' },
  rest_stop: { icon: 'fa-bed', label: 'Trạm dừng nghỉ', color: '#3b82f6' },
  gas_station: { icon: 'fa-gas-pump', label: 'Cây xăng', color: '#f59e0b' },
  toll_station: { icon: 'fa-money-bill', label: 'Trạm thu phí', color: '#f59e0b' },
  cafe: { icon: 'fa-coffee', label: 'Cafe', color: '#8b5cf6' },
  restaurant: { icon: 'fa-utensils', label: 'Nhà hàng', color: '#ef4444' },
  pharmacy: { icon: 'fa-prescription-bottle-medical', label: 'Nhà thuốc', color: '#06b6d4' },
  atm: { icon: 'fa-credit-card', label: 'ATM', color: '#ec4899' },
  repair: { icon: 'fa-wrench', label: 'Sửa xe', color: '#64748b' },
  hotel: { icon: 'fa-hotel', label: 'Khách sạn', color: '#dc2626' },
  hospital: { icon: 'fa-hospital', label: 'Bệnh viện', color: '#e11d48' },
  parking: { icon: 'fa-square-parking', label: 'Bãi đỗ xe', color: '#0ea5e9' },
  ev_charging: { icon: 'fa-charging-station', label: 'Trạm sạc EV', color: '#84cc16' },
  market: { icon: 'fa-store', label: 'Chợ / Cửa hàng', color: '#f97316' },
  wc: { icon: 'fa-restroom', label: 'Nhà vệ sinh', color: '#14b8a6' },
  car_wash: { icon: 'fa-soap', label: 'Rửa xe', color: '#a855f7' },
  electronics: { icon: 'fa-mobile-screen-button', label: 'Điện thoại & Điện tử', color: '#0891b2' },
  eatery: { icon: 'fa-bowl-food', label: 'Quán ăn', color: '#ea580c' },
  other: { icon: 'fa-map-pin', label: 'Địa điểm khác', color: '#64748b' }
};
const ZOOM_CONFIG = { communityPoi: 15, restStop: 13, tollStation: 14, savedPlace: 14, report: 14, mandatoryPlace: 10, mandatoryPlaceLabel: 12, market: 12, marketLabel: 15, driverService: 12, driverServiceLabel: 15, savedPlaceAlwaysShow: ['home', 'company'] };

/* ========== DEBUG TOOL ========== */
window.toggleSearchDebug = function() {
  isSearchDebugMode = !isSearchDebugMode;
  localStorage.setItem('drivekit_search_debug', isSearchDebugMode ? '1' : '0');
  showCustomToast(isSearchDebugMode ? '🔧 Đã BẬT hiển thị nguồn Search' : 'Đã TẮT hiển thị nguồn Search', isSearchDebugMode ? 'success' : 'info');
};

/* ========== VOICE SETTINGS ========== */
window.openVoiceSettings = function() {
  document.getElementById('settingsModal').classList.remove('open');
  document.getElementById('voiceSettingsModal').classList.add('open');
  document.getElementById('voiceVolumeSlider').value = voiceSettings.volume;
  document.getElementById('voiceVolLabel').textContent = voiceSettings.volume + '%';
  updateVoiceSettingsUI();
};
window.closeVoiceSettings = function() {
  document.getElementById('voiceSettingsModal').classList.remove('open');
  localStorage.setItem('drivekit_voice_settings', JSON.stringify(voiceSettings));
  document.getElementById('settingsModal').classList.add('open');
};
window.updateVoiceVolumeLabel = function(val) {
  voiceSettings.volume = parseInt(val);
  document.getElementById('voiceVolLabel').textContent = val + '%';
  localStorage.setItem('drivekit_voice_settings', JSON.stringify(voiceSettings));
};
window.setVoiceMode = function(category, mode) {
  voiceSettings[category] = mode;
  localStorage.setItem('drivekit_voice_settings', JSON.stringify(voiceSettings));
  updateVoiceSettingsUI();
};
function updateVoiceSettingsUI() {
  ['nav', 'warning', 'poi', 'avoid'].forEach(cat => {
    const container = document.getElementById('seg-' + cat);
    if (!container) return;
    const btns = container.querySelectorAll('.seg-btn');
    btns.forEach(btn => btn.classList.remove('active'));
    const mode = voiceSettings[cat];
    if (mode === 'never' && btns[0]) btns[0].classList.add('active');
    if (mode === 'always' && btns[1]) btns[1].classList.add('active');
    if (mode === 'vibrate' && btns[2]) btns[2].classList.add('active');
  });
}

/* ========== ROUTE SETTINGS: TU DONG DOI TUYEN ========== */
window.setAutoRerouteMode = function(mode) {
  if (mode !== 'ask' && mode !== 'auto') return;
  routeSettings.autoReroute = mode;
  try { localStorage.setItem(ROUTE_SETTINGS_KEY, JSON.stringify(routeSettings)); } catch (e) {}
  updateRouteSettingsUI();
  try { if (typeof showCustomToast === 'function') showCustomToast(mode === 'auto' ? 'Đã bật tự động đổi tuyến' : 'Sẽ hỏi trước khi đổi tuyến', 'success'); } catch (e) {}
};
function updateRouteSettingsUI() {
  const container = document.getElementById('seg-autoReroute');
  if (!container) return;
  const btns = container.querySelectorAll('.seg-btn');
  btns.forEach(btn => btn.classList.remove('active'));
  const mode = getAutoRerouteMode();
  if (mode === 'ask' && btns[0]) btns[0].classList.add('active');
  if (mode === 'auto' && btns[1]) btns[1].classList.add('active');
}
window.openRouteSettings = function() {
  document.getElementById('settingsModal').classList.remove('open');
  document.getElementById('routeSettingsModal').classList.add('open');
  updateRouteSettingsUI();
};
window.closeRouteSettings = function() {
  document.getElementById('routeSettingsModal').classList.remove('open');
  document.getElementById('settingsModal').classList.add('open');
};

/* ========== SETTINGS MODAL ========== */
window.openSettings = function() {
  document.getElementById('profileModal').classList.remove('open');
  document.getElementById('settingsModal').classList.add('open');
};
window.closeSettings = function() {
  document.getElementById('settingsModal').classList.remove('open');
  document.getElementById('profileModal').classList.add('open');
};

/* ========== MENU ========== */
window.openMenu = function() {
  document.getElementById('profileModal').classList.add('open');
  renderHistoryList();
  renderSavedRoutesList();
  renderSavedTripsList();
  renderSharedLinksList();
  updateLiveUI();
};
window.closeMenu = function() {
  document.getElementById('profileModal').classList.remove('open');
  // [FIX] Dong menu xong phai hien lai FAB ngay - truoc day khong goi updateUIState nen FAB bi ket an
  try{ if(typeof updateUIState==='function') updateUIState(); }catch(e){}
  try{
    ['mainLocateBtn','mainDirBtn','btnLayerMenu','btnQuickPin','btnReport','btnRestStopFilter','btnNearbySearch'].forEach(id=>{
      const el=document.getElementById(id); if(el && !document.body.classList.contains('navigating')) el.style.display='flex';
    });
  }catch(e){}
};

/* ========== DIRECTIONS SHEET ========== */
window.openDirections = function() {
  document.getElementById('dirSheet').classList.add('open');
  updateUIState();
  if (startPoint) {
    document.getElementById('dirInputStart').value = startPoint.name;
    document.getElementById('btnClearStart').classList.remove('hidden');
  } else if (lastUserPos) {
    startPoint = { lat: lastUserPos.lat, lng: lastUserPos.lng, name: 'Vị trí của tôi' };
    document.getElementById('dirInputStart').value = 'Vị trí của tôi (GPS)';
    document.getElementById('btnClearStart').classList.remove('hidden');
  }
  if (endPoint) {
    document.getElementById('dirInputEnd').value = endPoint.name;
    document.getElementById('btnClearEnd').classList.remove('hidden');
  }
};
window.closeDirections = function() {
  document.getElementById('dirSheet').classList.remove('open');
  updateUIState();
};

/* ========== VEHICLE SELECTION + ROUTE OPTIONS ========== */
const VEHICLE_TYPE_MAP = {
  'driving': 'car', 'driving-traffic': 'car', 'hd': 'motorcycle',
  'truck': 'truck', 'bus': 'bus', 'motorcycle': 'motorcycle',
  'walking': 'walking', 'bicycle': 'bicycle'
};
const VEHICLE_LABELS = {
  'driving': 'ô tô', 'driving-traffic': 'ô tô (kẹt xe)', 'hd': 'xe công nghệ', 'truck': 'xe tải',
  'bus': 'xe buýt', 'motorcycle': 'xe máy', 'walking': 'đi bộ', 'bicycle': 'xe đạp'
};
let routeOptionBadges = [];
let routeOptionCount = 0;

function getCurrentVehicleSpecs() {
  const t = userVehicleSpecs.type;
  if (t === 'car') return { seats: userVehicleSpecs.seats };
  // [v147] Xe tai gui them can nang that (tan) + kich thuoc that (m) + container de Worker truyen TomTom thay mac dinh.
  if (t === 'truck') return { axles: userVehicleSpecs.axles, weight: userVehicleSpecs.truckWeight, length: userVehicleSpecs.truckLength, width: userVehicleSpecs.truckWidth, height: userVehicleSpecs.truckHeight, container: userVehicleSpecs.container };
  if (t === 'bus') return { bus_type: currentBusType, seats: currentBusSeats };
  return null;
}

function refreshRouteOptionsIfOpen() {
  const modal = document.getElementById('routeOptionsModal');
  if (startPoint && endPoint && modal && modal.classList.contains('open')) window.fetchAndShowRouteOptions();
}

window.setVehicleMode = function(mode, btn) {
  // [FIX 2 LOI] Dang dan ma doi loai xe (nhu trong anh: dang dan ma bam Xe dap) -> fetch lai tuyen moi -> mat tuyen cu -> toast do. Chan lai.
  const _isNavV = (typeof isNavigating!=='undefined' && isNavigating) || (document.body && (document.body.classList.contains('google-nav') || document.body.classList.contains('navigating')));
  if(_isNavV){
    if(typeof showCustomToast==='function') showCustomToast('Đang dẫn đường - không đổi loại xe được, kết thúc chuyến rồi đổi', 'warning');
    return;
  }
  currentVehicleMode = mode;
  userVehicleSpecs.type = VEHICLE_TYPE_MAP[mode] || 'car';
  document.querySelectorAll('.vehicle-mode-btn').forEach(b => {
    b.classList.toggle('active', btn ? b === btn : b.dataset.mode === mode);
  });
  const t = userVehicleSpecs.type;
  const show = (id, on) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !on); };
  show('carSeatsSelector', t === 'car');
  show('truckAxlesSelector', t === 'truck');
  show('busTypeSelector', t === 'bus');
  show('truckWarning', t === 'truck');
  if (liveEnabled && liveRoomCode) pushLivePositionToRTDB();
  refreshRouteOptionsIfOpen();
};

function markActiveSubOption(containerId, btn) {
  const box = document.getElementById(containerId);
  if (!box || !btn) return;
  box.querySelectorAll('.sub-option-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}
window.setCarSeats = function(n, btn) {
  currentCarSeats = n;
  userVehicleSpecs.seats = n;
  markActiveSubOption('carSeatsSelector', btn);
  try{ saveVehicleSpecs(); }catch(e){}
  refreshRouteOptionsIfOpen();
};
window.setTruckAxles = function(n, btn) {
  currentTruckAxles = n;
  userVehicleSpecs.axles = n;
  markActiveSubOption('truckAxlesSelector', btn);
  try{ saveVehicleSpecs(); }catch(e){}
  refreshRouteOptionsIfOpen();
};
window.setBusType = function(type, btn) {
  currentBusType = type;
  markActiveSubOption('busTypeSelector', btn);
  try{ saveVehicleSpecs(); }catch(e){}
  refreshRouteOptionsIfOpen();
};
// [v147] Can nang that (tan) / kich thuoc that (m) / container xe tai + so ghe xe buyt (nhap tay, luu localStorage).
window.setTruckWeight = function(tonnes){
  const v = parseFloat(tonnes);
  userVehicleSpecs.truckWeight = (isFinite(v) && v > 0) ? Math.min(v, 100) : null;
  try{ saveVehicleSpecs(); }catch(e){}
  refreshRouteOptionsIfOpen();
};
window.setTruckDim = function(field, val){
  const v = parseFloat(val);
  const key = field === 'length' ? 'truckLength' : field === 'width' ? 'truckWidth' : 'truckHeight';
  const max = field === 'length' ? 30 : field === 'width' ? 4 : 5;
  userVehicleSpecs[key] = (isFinite(v) && v > 0) ? Math.min(v, max) : null;
  try{ saveVehicleSpecs(); }catch(e){}
  refreshRouteOptionsIfOpen();
};
window.setTruckContainer = function(val, btn){
  userVehicleSpecs.container = (val === 'under40' || val === 'from40') ? val : 'none';
  markActiveSubOption('truckContainerSelector', btn);
  try{ saveVehicleSpecs(); }catch(e){}
  refreshRouteOptionsIfOpen();
};
window.setBusSeats = function(n){
  const v = parseInt(n);
  currentBusSeats = (isFinite(v) && v > 0) ? Math.min(Math.max(v, 1), 100) : 30;
  try{ saveVehicleSpecs(); }catch(e){}
  refreshRouteOptionsIfOpen();
};

window.changeSort = function(mode) {
  currentSortMode = mode;
  if (startPoint && endPoint) window.fetchAndShowRouteOptions();
};

window.closeRouteOptions = function() {
  const m = document.getElementById('routeOptionsModal');
  if (m) { m.classList.remove('open'); m.style.display = ''; }
};

function clearRouteOptionLayers() {
  if (map) {
    // [FIX 2 DUONG XANH] Xoa theo quet style, khong phu thuoc routeOptionCount
    try{
      const st = map.getStyle();
      const layers = (st && st.layers) ? [...st.layers] : [];
      layers.forEach(l=>{
        const id = l && l.id || '';
        if(id.startsWith('route-opt-') || id.startsWith('alt-route-') || id.startsWith('route-option-')){
          try{ if(map.getLayer(id)) map.removeLayer(id); }catch(_){}
        }
      });
      const srcs = (st && st.sources) ? Object.keys(st.sources) : [];
      srcs.forEach(sid=>{
        if(sid.startsWith('route-opt-') || sid.startsWith('alt-route-') || sid.startsWith('route-option-')){
          try{ if(map.getSource(sid)) map.removeSource(sid); }catch(_){}
        }
      });
    }catch(e){}
    for (let i = 0; i < Math.max(routeOptionCount, 15); i++) {
      try{ if (map.getLayer('route-opt-layer-' + i)) map.removeLayer('route-opt-layer-' + i); }catch(_){}
      try{ if (map.getSource('route-opt-src-' + i)) map.removeSource('route-opt-src-' + i); }catch(_){}
    }
  }
  routeOptionCount = 0;
  routeOptionBadges.forEach(m => m.remove());
  routeOptionBadges = [];
}

window.fetchAndShowRouteOptions = async function() {
  if (!startPoint || !endPoint || !startPoint.lat || !endPoint.lat) {
    showCustomToast('Vui lòng chọn đủ Điểm đi và Điểm đến!', 'warning');
    return;
  }
  const mode = currentVehicleMode || 'driving';
  const bodyEl = document.getElementById('routeOptionsBody');
  bodyEl.innerHTML = `<div style="text-align:center; padding:40px;"><svg class="dk-ic dk-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="font-size:2rem; color:var(--primary);"><path d="M12 3 a9 9 0 1 0 9 9"/></svg><p style="margin-top:10px; color:var(--text-muted);">Đang tìm tuyến (${VEHICLE_LABELS[mode] || mode})...</p></div>`;
  document.getElementById('routeOptionsModal').classList.add('open');
  // [v202] Chi duong OFFLINE: mat mang -> thu goi do thi da tai truoc; Worker loi -> thu sau khi apiRoute nem loi.
  let dkGraphOfflineRoutes = null;
  let dkGraphOfflineErr = null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    try {
      const off0 = await dkGraphTryOffline(startPoint, endPoint, mode);
      if (off0.routes) dkGraphOfflineRoutes = off0.routes; else dkGraphOfflineErr = off0.error;
    } catch (e) { dkGraphOfflineErr = 'failed'; }
  }
  try {
    let routes = dkGraphOfflineRoutes;
    if (!routes) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new Error('Không có mạng. Chỉ đường ngoại tuyến chưa sẵn sàng cho khu vực này.');
      }
      try {
        routes = await apiRoute(startPoint, endPoint, mode, false, getCurrentVehicleSpecs());
      } catch (apiErr) {
        const off = await dkGraphTryOffline(startPoint, endPoint, mode);
        if (off.routes) { routes = off.routes; dkGraphOfflineRoutes = routes; }
        else { dkGraphOfflineErr = off.error; throw apiErr; }
      }
    }
    if (dkGraphOfflineRoutes) { try { if (typeof showCustomToast === 'function') showCustomToast('Đang dùng tuyến ngoại tuyến (đồ thị đã tải).', 'info'); } catch (e) {} }
    routes = routes.filter(r => {
      const c = r.geometry && r.geometry.coordinates;
      return r.distance > 0 && Array.isArray(c) && c.length >= 2;
    });
    const total = routes.length;
    routes = routes.filter(r => !checkRouteAgainstAvoidZones(r.geometry.coordinates).blocked);
    if (routes.length === 0) {
      const why = total > 0 ? 'Tất cả tuyến đều đi qua vùng cấm với loại xe này.' : 'Không tìm được tuyến đường hợp lệ.';
      bodyEl.innerHTML = `<div style="text-align:center; padding:40px; color:var(--danger);"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="font-size:2rem; margin-bottom:10px;"><path d="M12 3.5 L22 20 H2 Z"/><line x1="12" y1="10" x2="12" y2="14.5"/><circle cx="12" cy="17.2" r="0.6"/></svg><p>${why}</p></div>`;
      return;
    }
    routes.sort((a, b) => currentSortMode === 'shortest' ? a.distance - b.distance : a.duration - b.duration);
    routes = routes.slice(0, 5);
    alternativeRoutesData = routes;

    clearRouteOptionLayers();
    if (map.getLayer('current-route-layer')) map.removeLayer('current-route-layer');
    if (map.getSource('current-route-source')) map.removeSource('current-route-source');
    const bounds = new maplibregl.LngLatBounds();
    // Vẽ tuyến phụ trước, tuyến tốt nhất sau cùng để nằm trên
    const order = routes.map((_, i) => i).reverse();
    order.forEach(index => {
      const r = routes[index];
      const lngLat = r.geometry.coordinates.map(c => [c[1], c[0]]);
      lngLat.forEach(p => bounds.extend(p));
      const isBest = index === 0;
      const color = ROUTE_COLORS[index % ROUTE_COLORS.length];
      map.addSource('route-opt-src-' + index, { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: lngLat } } });
      map.addLayer({
        id: 'route-opt-layer-' + index, type: 'line', source: 'route-opt-src-' + index,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': isBest ? color : '#94a3b8', 'line-width': isBest ? 9 : 5, 'line-opacity': isBest ? 1 : 0.7 }
      });
      map.on('click', 'route-opt-layer-' + index, () => window.selectRouteOption(index));
      const mid = lngLat[Math.floor(lngLat.length / 2)];
      const el = document.createElement('div');
      el.style.cssText = `background:${isBest ? color : 'white'}; color:${isBest ? 'white' : '#334155'}; border:3px solid ${isBest ? 'white' : color}; border-radius:50%; width:32px; height:32px; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:0.9rem; box-shadow:0 4px 10px rgba(0,0,0,0.4); cursor:pointer;`;
      el.textContent = String(index + 1);
      el.addEventListener('click', e => { e.stopPropagation(); window.selectRouteOption(index); });
      routeOptionBadges.push(new maplibregl.Marker({ element: el }).setLngLat(mid).addTo(map));
    });
    routeOptionCount = routes.length;
    map.fitBounds(bounds, { padding: { top: 80, bottom: 260, left: 40, right: 40 }, maxZoom: 17 });

    let html = `<div class="sort-bar"><button class="sort-chip ${currentSortMode === 'fastest' ? 'active' : ''}" onclick="changeSort('fastest')"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="13 2 5 13 11 13 10 22 19 10 13 10 13 2"/></svg> Nhanh nhất</button><button class="sort-chip ${currentSortMode === 'shortest' ? 'active' : ''}" onclick="changeSort('shortest')"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19 H15 a3 3 0 0 0 0-6 H9 a3 3 0 0 1 0-6 h6.5"/></svg> Ngắn nhất</button></div>`;
    routes.forEach((r, index) => {
      const dist = (r.distance / 1000).toFixed(1);
      const dur = Math.round(r.duration / 60);
      const isBest = index === 0;
      const color = ROUTE_COLORS[index % ROUTE_COLORS.length];
      html += `<div class="route-card ${isBest ? 'active' : ''}" onclick="selectRouteOption(${index})" style="border-left:4px solid ${color}; cursor:pointer;"><div class="info"><h3 style="display:flex; align-items:center; gap:8px;"><span style="background:${color}; color:white; width:24px; height:24px; border-radius:50%; display:inline-flex; align-items:center; justify-content:center; font-size:0.8rem; font-weight:900;">${index + 1}</span>Tuyến ${index + 1} ${isBest ? '(Ưu tiên)' : ''}</h3><p><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3 L10 21 M17 3 L14 21"/><path d="M12 4 v2 M12 10 v2 M12 16 v2"/></svg> ${dist} km • <svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg> ${dur} phút</p></div>${isBest ? '<span class="badge" style="background:linear-gradient(135deg,#f59e0b,#ef4444); color:white;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 L14.7 9 L20.5 9.7 L16.4 13.6 L17.4 19.5 L12 16.6 L6.6 19.5 L7.6 13.6 L3.5 9.7 L9.3 9 Z"/></svg> Đề xuất</span>' : ''}</div>`;
    });
    bodyEl.innerHTML = html;
  } catch (e) {
    console.error('fetchAndShowRouteOptions:', e);
    const msg = escapeHtml(e.message || 'Có lỗi xảy ra khi tìm tuyến. Vui lòng thử lại.');
    const isServerBusy = /đang bận|đang khởi động|502|503|504|khởi động lại/i.test(e.message || '');
    bodyEl.innerHTML = `<div style="text-align:center; padding:28px 16px; color:var(--danger);">
      <svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="font-size:2rem; margin-bottom:10px;"><path d="M12 3.5 L22 20 H2 Z"/><line x1="12" y1="10" x2="12" y2="14.5"/><circle cx="12" cy="17.2" r="0.6"/></svg>
      <p style="font-size:15px; line-height:1.5; margin:0 0 6px;">${msg}</p>
      ${isServerBusy ? '<p style="font-size:13px; color:var(--text-muted); line-height:1.5; margin:0 0 14px;">Máy chủ Valhalla (Codespaces / HF Spaces) có thể đang ngủ, bấm Thử lại sau 5-10 giây.</p>' : ''}
      <button onclick="window.fetchAndShowRouteOptions()" style="background:#0F766E; color:#fff; border:0; border-radius:999px; padding:12px 22px; font-size:15px; font-weight:800; cursor:pointer; min-height:48px;">↻ Thử lại</button>
      <button onclick="window.closeRouteOptions()" style="background:#f3f4f6; color:#334155; border:0; border-radius:999px; padding:12px 18px; font-size:15px; font-weight:700; cursor:pointer; min-height:48px; margin-left:8px;">Đóng</button>
    </div>`;
    if (dkGraphOfflineErr === 'no-packs' || dkGraphOfflineErr === 'no-coverage') {
      bodyEl.insertAdjacentHTML('beforeend', '<div style="text-align:center; padding:0 16px 24px;"><p style="font-size:13px; color:var(--text-muted); line-height:1.5; margin:0 0 12px;">Chưa có gói đồ thị đường cho khu vực này. Tải gói để chỉ đường cả khi mất mạng.</p><button onclick="window.dkOpenGraphPacks()" style="background:#0F766E; color:#fff; border:0; border-radius:999px; padding:12px 22px; font-size:15px; font-weight:800; cursor:pointer; min-height:48px;">Tải gói đồ thị</button></div>');
    }
  }
};

window.selectRouteOption = function(index) {
  // [FIX 2 LOI] Dang dan ma chon tuyen trong preview -> chan, de autoReroute lo. Khong cho clear tuyen cu.
  const _isNavSel = (typeof isNavigating!=='undefined' && isNavigating) || (document.body && (document.body.classList.contains('google-nav') || document.body.classList.contains('navigating')));
  if(_isNavSel){
    if(typeof showCustomToast==='function') showCustomToast('Đang dẫn đường - đi sai hệ thống sẽ tự đổi', 'info');
    return;
  }
  const r = alternativeRoutesData[index];
  if (!r || !r.geometry || !r.geometry.coordinates || !r.geometry.coordinates.length) {
    showCustomToast('Tuyến này đã hết, đang tải lại các tuyến...', 'warning');
    try{ if(typeof window.fetchAndShowRouteOptions==='function') window.fetchAndShowRouteOptions(); }catch(e){}
    return;
  }
  if (!Array.isArray(r.legs) || r.legs.length === 0) r.legs = [{ steps: [] }];
  if (!r.legs[0].steps) r.legs[0].steps = [];
  const _othersSel = alternativeRoutesData.filter((_, i) => i !== index);
  try{ localStorage.setItem('alternativeRoutes', JSON.stringify(_othersSel)); }catch(e){}
  // [FIX] Dong bo RAM ngay de lan doi tuyen sau khong lech index
  alternativeRoutesData = [r, ..._othersSel];
  try{ arrivalHandled = false; }catch(e){}
  currentRouteData = r;
  currentRouteCoords = r.geometry.coordinates;
  clearRouteOptionLayers();
  drawCurrentRoute();
  window.closeRouteOptions();
  startNavigationHUD();
};

function startNavigationHUD() {
  // [FIX 2 LOI] Da dang dan ma goi lai (bam nham Bat dau lan 2) -> KHONG toast do, chi return.
  const _alreadyNav = (typeof isNavigating!=='undefined' && isNavigating) || (document.body && (document.body.classList.contains('google-nav') || document.body.classList.contains('navigating')));
  if(_alreadyNav && currentRouteData && currentRouteCoords && currentRouteCoords.length > 0){ return; }
  if (!currentRouteData || !currentRouteCoords || currentRouteCoords.length === 0) {
    showCustomToast('Không thể bắt đầu dẫn đường do thiếu dữ liệu tuyến!', 'danger');
    // [FIX] Khong de ket o trang thai khong co tuyen - mo lai preview de user chon lai, khong de panel treo
    try{ if(!_alreadyNav && typeof window.fetchAndShowRouteOptions==='function') window.fetchAndShowRouteOptions(); }catch(e){}
    return;
  }
  try {
    document.getElementById('dirSheet').classList.remove('open');
    document.getElementById('suggestionsBox').classList.remove('show');
    document.body.classList.add('navigating');
    document.getElementById('hud').classList.remove('hidden');
    updateUIState();
    voiceRouteSteps = currentRouteData.legs[0].steps;
    voiceStepIndex = 0; lastSnapIndex = 0; offRouteCount = 0; try{ if(typeof hideOffRoutePopup==='function') hideOffRoutePopup(); offRouteDeclinedUntil = 0; offRoutePendingPos = null; }catch(e){} // [MOI] Bat dau chuyen moi -> reset popup lech huong
    tripStartTime = Date.now(); arrivalHandled = false;
    const dist = currentRouteData.distance || 0;
    const dur = currentRouteData.duration || 0;
    document.getElementById('hudRemainDist').textContent = (dist / 1000).toFixed(1) + ' km';
    document.getElementById('hudRemainTime').textContent = Math.round(dur / 60) + ' phút';
    document.getElementById('hudNextStopName').textContent = (endPoint && endPoint.name) || 'Điểm đến';
    // [GPS-PRECISION v157] Xin quyen la ban IMU (iOS can goi tu thao tac nguoi dung - nut Bat dau dan duong);
    // dong thoi reset moc thoi gian fix GPS de dead reckoning khong kich hoat nham luc moi bat dau.
    try{ if(typeof requestCompassPermission === 'function') requestCompassPermission(); }catch(e){}
    try{ _gpsLastAcceptedAt = Date.now(); }catch(e){}
    startWatching();
    startVoice();
    saveHistoryToFirestore(startPoint, endPoint, dist);
    if (lastUserPos) updateNextManeuverHUD(lastUserPos.lat, lastUserPos.lng);
  } catch (err) {
    console.error('startNavigationHUD:', err);
    showCustomToast('Lỗi khởi động dẫn đường: ' + err.message, 'danger');
    document.getElementById('hud').classList.add('hidden');
    document.body.classList.remove('navigating');
    updateUIState();
  }
}

/* ========== NEARBY SEARCH ========== */
window.openNearbySearchPanel = function() {
  document.getElementById('nearbySearchPanel').classList.add('open');
  if (lastUserPos && !currentNearbyCenter) {
    currentNearbyCenter = { lat: lastUserPos.lat, lon: lastUserPos.lng };
    updateNearbyCenterMarker(currentNearbyCenter.lat, currentNearbyCenter.lon);
  }
};
window.closeNearbySearchPanel = function() {
  document.getElementById('nearbySearchPanel').classList.remove('open');
  toggleNearbyPickMode(false);
};
window.setNearbyCenterToGPS = function(event) {
  if (!navigator.geolocation) return alert('Thiết bị không hỗ trợ GPS');
  const btn = event && event.target ? event.target.closest('button') : null;
  const oldText = btn ? btn.innerHTML : '';
  if (btn) btn.innerHTML = '<svg class="dk-ic dk-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 a9 9 0 1 0 9 9"/></svg> Đang lấy...';
  navigator.geolocation.getCurrentPosition(pos => {
    if (btn) btn.innerHTML = oldText;
    const lat = pos.coords.latitude, lon = pos.coords.longitude;
    currentNearbyCenter = { lat, lon };
    updateNearbyCenterMarker(lat, lon);
    map.flyTo({ center: [lon, lat], zoom: 15 });
    fetchNearbyPlaces();
  }, err => { if (btn) btn.innerHTML = oldText; alert('Lỗi GPS: ' + err.message); }, { enableHighAccuracy: true });
};
window.toggleNearbyPickMode = function(forceState) {
  isNearbyPickingMode = forceState !== undefined ? forceState : !isNearbyPickingMode;
  const btn = document.getElementById('btnPickOnMap');
  if (!btn) return;
  if (isNearbyPickingMode) {
    btn.style.background = 'var(--success)'; btn.style.color = 'white'; btn.style.borderColor = 'var(--success)';
    btn.innerHTML = '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg> Đang chọn...';
    showCustomToast('Bấm lên bản đồ để chọn tâm', 'info');
    document.getElementById('nearbySearchPanel').classList.remove('open');
  } else {
    btn.style.background = 'transparent'; btn.style.color = 'var(--text)'; btn.style.borderColor = 'var(--border)';
    btn.innerHTML = '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg> Chọn điểm khác';
  }
};
function updateNearbyCenterMarker(lat, lon) {
  if (!nearbyCenterMarker) {
    const el = document.createElement('div');
    el.className = 'nearby-center-marker';
    nearbyCenterMarker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([lon, lat]).addTo(map);
  } else { nearbyCenterMarker.setLngLat([lon, lat]); }
}
// ===== NEARBY: gop API (Worker Geoapify/LocationIQ) + POI cong dong (Firestore) =====
// Alias loai POI (cung 1 loai, 2 ten) — theo poi-categories.js
const NEARBY_FS_TAG_ALIAS = {
  superstore: ['supermarket'], supermarket: ['superstore'],
  pharmacy: ['pharmacy_and_drug_store'], pharmacy_and_drug_store: ['pharmacy'],
  ev_charging: ['ev_charging_station'], ev_charging_station: ['ev_charging'],
  wc: ['public_restroom'], public_restroom: ['wc'],
};
function nearbyNormName(s){
  return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
}
// POI cong dong (Firestore, app da tai san vao allCommunityPois) trong ban kinh + dung loai.
// POI Firestore: { lat, lng, name, tag } — tag la loai (vd gas_station, restaurant).
function nearbyCommunityPois(lat, lon, radiusKm, category){
  if(!Array.isArray(allCommunityPois) || !allCommunityPois.length) return [];
  const tags = [category, ...(NEARBY_FS_TAG_ALIAS[category]||[])];
  const out = [];
  for(const p of allCommunityPois){
    if(!p || !tags.includes(p.tag)) continue;
    if(typeof p.lat !== 'number' || typeof p.lng !== 'number' || !p.name) continue;
    const d = liveHaversine(lat, lon, p.lat, p.lng);
    if(!(d <= radiusKm)) continue;
    out.push({ name: p.name, lat: p.lat, lon: p.lng, distance_km: Math.round(d*10)/10, source: 'community' });
  }
  return out;
}
// [v168] Chuoi lon: uu tien hien truoc trong ket qua "gan toi".
// Du lieu Overture khong phan biet sieu thi that voi tap hoa nho (cung category
// grocery_store) nen chi co ten chuoi moi dua sieu thi that len dau duoc.
// Day la SAP XEP uu tien, khong phai loc bo — shop nho van hien, o duoi chuoi.
const NEARBY_CHAIN_NAMES = [
  'lotte', 'co.opmart', 'coopmart', 'big c', 'mega market', 'mm mega', 'aeon',
  'winmart', 'bach hoa xanh', 'emart', 'satra', 'go!',
  'circle k', 'gs25', '7-eleven', '7 eleven', 'familymart', 'ministop', "b's mart", 'shop&go',
  'highlands', 'the coffee house', 'starbucks', 'phuc long', 'trung nguyen',
  'pharmacity', 'long chau', 'an khang',
  'petrolimex', 'pvoil',
];
function nearbyIsChain(name){
  if(!name) return false;
  let nn;
  try{ nn = (typeof normalizeVi === 'function') ? normalizeVi(name) : name.toLowerCase(); }catch(e){ nn = String(name).toLowerCase(); }
  if(nn.indexOf('big city') !== -1) return false;
  return NEARBY_CHAIN_NAMES.some(c => nn.indexOf(c) !== -1);
}
// [v169] Chi giu sieu thi THAT trong muc Sieu thi: chuoi lon hoac ten tu nhan la sieu thi.
// (Du lieu grocery_store lan ca noi that, ca canh, vai, phun xam... — xep hang khong du, phai loc.)
const NEARBY_MARKET_HINTS = ['sieu thi', 'supermarket', 'truemart', 'true mart', 'hypermarket', 'bach hoa'];
function nearbyIsSupermarket(name){
  if(nearbyIsChain(name)) return true;
  if(!name) return false;
  let nn;
  try{ nn = (typeof normalizeVi === 'function') ? normalizeVi(name) : name.toLowerCase(); }catch(e){ nn = String(name).toLowerCase(); }
  return NEARBY_MARKET_HINTS.some(h => nn.indexOf(h) !== -1);
}
// [v170] Chi giu khach san THAT trong muc Khach san: chuoi khach san hoac ten co chi bao
// (khach san/hotel/motel/resort/nha nghi/homestay...). Loai cong ty du lich, bac si, spa...
const NEARBY_HOTEL_HINTS = ['khach san', 'hotel', 'motel', 'resort', 'nha nghi', 'homestay', 'hostel', 'villa', 'aparthotel', 'nha tro', 'muong thanh', 'vinpearl', 'sheraton', 'marriott', 'hilton', 'novotel', 'ibis', 'sofitel', 'pullman', 'hyatt', 'wyndham', 'best western', 'intercontinental'];
function nearbyIsHotel(name){
  if(!name) return false;
  let nn;
  try{ nn = (typeof normalizeVi === 'function') ? normalizeVi(name) : name.toLowerCase(); }catch(e){ nn = String(name).toLowerCase(); }
  return NEARBY_HOTEL_HINTS.some(h => nn.indexOf(h) !== -1);
}
// Gop ket qua API + POI cong dong + NEARBY ME (D1): bo trung (cung ten chuan hoa + trong 50m),
// giu ban API (ten chuan OSM), xep CHUOI truoc roi moi den khoang cach gan nhat.
function nearbyMergeResults(apiResults, fsResults, d1Results, clat, clon){
  const merged = (Array.isArray(apiResults) ? apiResults : []).map(p => ({
    name: p.name, lat: p.lat, lon: p.lon,
    distance_km: (typeof p.distance_km === 'number' && p.distance_km != null) ? p.distance_km : Math.round(liveHaversine(clat, clon, p.lat, p.lon)*10)/10,
    source: 'api'
  }));
  for(const fp of (Array.isArray(fsResults) ? fsResults : [])){
    const dup = merged.find(m => nearbyNormName(m.name) === nearbyNormName(fp.name) && liveHaversine(m.lat, m.lon, fp.lat, fp.lon) <= 0.05);
    if(!dup) merged.push(fp);
  }
  for(const dp of (Array.isArray(d1Results) ? d1Results : [])){
    const dup = merged.find(m => nearbyNormName(m.name) === nearbyNormName(dp.name) && liveHaversine(m.lat, m.lon, dp.lat, dp.lon) <= 0.05);
    if(!dup) merged.push(dp);
  }
  merged.sort((a,b) => ((nearbyIsChain(b.name)?1:0) - (nearbyIsChain(a.name)?1:0)) || (a.distance_km - b.distance_km));
  return merged;
}
// [v166] NEARBY ME (D1 Overture, 3 acc Cloudflare): diem gan user tu 3 Worker goi song song.
// Mapping THAT (file nap bi hoan doi so voi ke hoach):
//  acc 1 map-birthday: coffee, bank, convenience, atm, carwash, parking, ev
//  acc 2 Worker AI: gas, hospital, hotel, pharmacy, police, repair, supermarket
//  acc 3 birthday-maps: restaurant
const NEARBY_ME_WORKERS = [
  { url: 'https://map-birthday.anhminhadof123.workers.dev/api/nearby-me', kinds: ['coffee','bank','convenience','atm','carwash','parking','ev'] },
  { url: 'https://ai.adofminh123.workers.dev/api/nearby-me', kinds: ['gas','hospital','hotel','pharmacy','police','repair','supermarket'] },
  { url: 'https://birthday-maps.worldoftankblizt1234.workers.dev/api/nearby-me', kinds: ['restaurant'] },
];
const NEARBY_CATEGORY_KINDS = {
  gas_station: ['gas'],
  ev_charging_station: ['ev'],
  restaurant: ['restaurant'],
  cafe: ['coffee'],
  fast_food_restaurant: ['restaurant'],
  convenience_store: ['convenience'],
  superstore: ['supermarket'],
  atm: ['atm'],
  parking: ['parking'],
  hotel: ['hotel'],
  hospital: ['hospital'],
  pharmacy_and_drug_store: ['pharmacy'],
  public_restroom: [],
  police_station: ['police'],
};
async function fetchNearbyMeD1(lat, lon, radiusKm, category){
  const kinds = NEARBY_CATEGORY_KINDS[category] || [];
  if (!kinds.length) return [];
  const targets = NEARBY_ME_WORKERS.filter(w => w.kinds.some(k => kinds.includes(k)));
  if (!targets.length) return [];
  const settled = await Promise.allSettled(targets.map(async w => {
    const ks = w.kinds.filter(k => kinds.includes(k)).join(',');
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(`${w.url}?lat=${lat}&lon=${lon}&radius_km=${radiusKm}&kinds=${encodeURIComponent(ks)}`, { signal: ctrl.signal });
      if (!res.ok) return [];
      const data = await res.json();
      return (Array.isArray(data.results) ? data.results : []).map(r => ({ name: r.name, lat: r.lat, lon: r.lon, distance_km: (typeof r.dist_km === 'number') ? r.dist_km : Math.round(liveHaversine(lat, lon, r.lat, r.lon)*10)/10, source: 'nearby-me', kind: r.kind }));
    } catch(e) { console.warn('NearbyMe D1:', w.url, e); return []; }
    finally { clearTimeout(t); }
  }));
  const out = [];
  for (const s of settled) if (s.status === 'fulfilled' && Array.isArray(s.value)) out.push(...s.value);
  return out;
}
window.fetchNearbyPlaces = async function(event) {
  if (!currentNearbyCenter) return alert('Vui lòng chọn vị trí tâm trước!');
  const radius = parseFloat(document.getElementById('nearbyRadius').value) || 2;
  const category = document.getElementById('nearbyCategory').value;
  const btnSearch = event && event.target ? event.target.closest('button') : null;
  const oldText = btnSearch ? btnSearch.innerHTML : '';
  if (btnSearch) { btnSearch.innerHTML = '<svg class="dk-ic dk-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 a9 9 0 1 0 9 9"/></svg> Đang tìm...'; btnSearch.disabled = true; }
  nearbyResultMarkers.forEach(m => m.remove());
  nearbyResultMarkers = [];
  try {
    // 1) API ben ngoai qua Worker (Geoapify chinh, LocationIQ du phong).
    // Neu API loi thi van hien POI cong dong, khong bao loi.
    let apiResults = [];
    try {
      const url = `${NEARBY_API_URL}?lat=${currentNearbyCenter.lat}&lon=${currentNearbyCenter.lon}&radius=${radius}&category=${category}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        apiResults = Array.isArray(data) ? data : (data.data || []);
      }
    } catch(e) { console.warn('Nearby API:', e); }
    // 2) POI cong dong trong Firestore (da tai san).
    const fsResults = nearbyCommunityPois(currentNearbyCenter.lat, currentNearbyCenter.lon, radius, category);
    // 2b) NEARBY ME: diem Overture tu 3 Worker D1 (song song, Worker nao loi thi bo qua).
    let d1Results = [];
    try { d1Results = await fetchNearbyMeD1(currentNearbyCenter.lat, currentNearbyCenter.lon, radius, category); } catch(e) { console.warn('NearbyMe D1:', e); }
    // 3) Gop 3 nguon, bo trung, xep theo khoang cach.
    let results = nearbyMergeResults(apiResults, fsResults, d1Results, currentNearbyCenter.lat, currentNearbyCenter.lon);
    // [v169] Muc Sieu thi: loc bo shop khong phai sieu thi (noi that, ca canh, vai, phun xam...).
    if(category === 'superstore') results = results.filter(p => nearbyIsSupermarket(p.name));
    // [v170] Muc Khach san: loc bo cong ty du lich, bac si, spa... chi giu cho o that.
    if(category === 'hotel') results = results.filter(p => nearbyIsHotel(p.name));
    if (results.length === 0) { showCustomToast('Không tìm thấy địa điểm nào', 'warning'); closeNearbySearchPanel(); return; }
    const bounds = new maplibregl.LngLatBounds();
    bounds.extend([currentNearbyCenter.lon, currentNearbyCenter.lat]);
    results.forEach(place => {
      bounds.extend([place.lon, place.lat]);
      const el = document.createElement('div');
      el.innerHTML = `<div style="background:#ef4444;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 4px 8px rgba(0,0,0,0.3);cursor:pointer;" data-lat="${place.lat}" data-lon="${place.lon}"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg></div>`;
      el.addEventListener('click', () => flyToNearbyPlace(place.lat, place.lon, place.name));
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([place.lon, place.lat]).addTo(map);
      nearbyResultMarkers.push(marker);
    });
    map.fitBounds(bounds, { padding: 50, maxZoom: 16 });
    renderNearbyResultsSheet(results, category);
    closeNearbySearchPanel();
  } catch (err) { alert('Lỗi: ' + err.message); }
  finally { if (btnSearch) { btnSearch.innerHTML = oldText; btnSearch.disabled = false; } }
};
function renderNearbyResultsSheet(results, category) {
  const list = document.getElementById('nearbyResultsList');
  const title = document.getElementById('nearbyResultsTitle');
  const count = document.getElementById('nearbyResultsCount');
  const select = document.getElementById('nearbyCategory');
  title.textContent = select.options[select.selectedIndex].text;
  count.textContent = `${results.length} địa điểm`;
  list.innerHTML = '';
  results.forEach(place => {
    const div = document.createElement('div');
    div.className = 'nearby-result-item';
    div.innerHTML = `<div class="nearby-result-icon"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg></div><div class="nearby-result-info"><div class="nearby-result-name">${escapeHtml(place.name)}${place.source==='community' ? ' <span style="font-size:0.65rem;font-weight:800;color:#059669;background:#d1fae5;border-radius:6px;padding:2px 6px;vertical-align:middle;">Cộng đồng</span>' : ''}</div><div class="nearby-result-distance"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19 H15 a3 3 0 0 0 0-6 H9 a3 3 0 0 1 0-6 h6.5"/></svg> Cách đây ${place.distance_km} km</div></div><button class="nearby-result-btn"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 L19 21 L12 17 L5 21 Z"/><circle cx="12" cy="12" r="2"/></svg></button>`;
    div.querySelector('.nearby-result-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      goToLongPressLocation(place.lat, place.lon, place.name);
      closeNearbyResultsSheet();
    });
    div.onclick = () => flyToNearbyPlace(place.lat, place.lon, place.name);
    list.appendChild(div);
  });
  const sheet = document.getElementById('nearbyResultsSheet');
  const overlay = document.getElementById('nearbyResultsOverlay');
  overlay.style.display = 'block';
  requestAnimationFrame(() => { overlay.style.opacity = '1'; sheet.style.transform = 'translateY(0)'; });
}
window.closeNearbyResultsSheet = function() {
  const sheet = document.getElementById('nearbyResultsSheet');
  const overlay = document.getElementById('nearbyResultsOverlay');
  sheet.style.transform = 'translateY(100%)';
  overlay.style.opacity = '0';
  setTimeout(() => { overlay.style.display = 'none'; }, 300);
};
// [v171] Dong + XOA SACH ket qua gan toi: an X, vuot xuong hay bam overlay deu xoa het
// (an sheet, xoa pin do tren ban do, xoa danh sach) — khong de lai dau vet.
window.clearNearbyResults = function() {
  try{ closeNearbyResultsSheet(); }catch(e){}
  try{
    if(typeof nearbyResultMarkers !== 'undefined' && Array.isArray(nearbyResultMarkers)){
      nearbyResultMarkers.forEach(m => { try{ m.remove(); }catch(e){} });
      nearbyResultMarkers = [];
    }
  }catch(e){}
  try{
    const list = document.getElementById('nearbyResultsList'); if(list) list.innerHTML = '';
    const count = document.getElementById('nearbyResultsCount'); if(count) count.textContent = '0 địa điểm';
  }catch(e){}
};
window.flyToNearbyPlace = function(lat, lon, name) {
  map.flyTo({ center: [lon, lat], zoom: 17 });
  const popup = new maplibregl.Popup({ offset: 25 }).setHTML(`<b>${escapeHtml(name)}</b>`);
  new maplibregl.Marker({ element: document.createElement('div') }).setLngLat([lon, lat]).setPopup(popup).addTo(map).togglePopup();
};

/* ========== TOAST & HELPERS ========== */
function showCustomToast(message, type = 'info') {
  const colors = { success: 'linear-gradient(135deg, #10b981, #059669)', danger: 'linear-gradient(135deg, #ef4444, #b91c1c)', warning: 'linear-gradient(135deg, #f59e0b, #d97706)', info: 'linear-gradient(135deg, #3b82f6, #2563eb)' };
  const icons = { success: 'fa-check-circle', danger: 'fa-exclamation-triangle', warning: 'fa-exclamation-circle', info: 'fa-info-circle' };
  const toast = document.createElement('div');
  toast.style.cssText = `position:fixed;top:calc(80px + var(--safe-top));left:50%;transform:translateX(-50%) translateY(-20px);background:${colors[type]};color:white;padding:14px 20px;border-radius:12px;font-weight:700;font-size:0.9rem;z-index:9999;box-shadow:0 10px 30px rgba(0,0,0,0.3);display:flex;align-items:center;gap:10px;opacity:0;transition:all 0.3s cubic-bezier(0.4, 0, 0.2, 1);pointer-events:none;max-width:90vw;text-align:center;`;
  toast.innerHTML = `${dkFaSvg(icons[type], 'font-size:1.2rem;')}<span>${message}</span>`;
  document.body.appendChild(toast);
  requestAnimationFrame(() => { toast.style.opacity = '1'; toast.style.transform = 'translateX(-50%) translateY(0)'; });
  if (navigator.vibrate) navigator.vibrate(50);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(-50%) translateY(-20px)'; setTimeout(() => toast.remove(), 300); }, 4000);
}
function createTouchMarkerElement() {
  const el = document.createElement('div');
  el.className = 'map-touch-marker';
  el.innerHTML = `<div class="pulse"></div><div class="dot"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg></div>`;
  return el;
}
function closePopupSmoothly(marker) {
  if (!marker) return;
  try {
    const popup = marker.getPopup();
    if (popup) {
      const el = popup.getElement();
      if (el) {
        el.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
        el.style.opacity = '0'; el.style.transform = 'translateY(-10px) scale(0.95)';
        setTimeout(() => { try { marker.remove(); } catch(e) {} }, 200);
        return;
      }
    }
    marker.remove();
  } catch(e) { try { marker.remove(); } catch(e) {} }
}
function escapeHtml(text) {
  return String(text || '').replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
function jsSafe(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

function translateFallback(text) {
  // DICH QUA dictionary.js (file rieng) - khong de ban dich cung trong app.js.
  // dictionary.js duoc load truoc app.js trong index.html.
  try{
    if(typeof window !== 'undefined' && window.DRIVEKIT_DICT && typeof window.DRIVEKIT_DICT.translate === 'function'){
      return window.DRIVEKIT_DICT.translate(text);
    }
  }catch(e){}
  // dictionary.js chua load: tra ve nguyen van (khong dich cung o day).
  return text || '';
}

/* ========== LOADING & AUTH ========== */
let loadProgress = 0;
let loadInterval = null;
let isUserAuthChecked = false;
let isAppReadyToShow = false;
let forceFinishTimer = null;
let loadGpsSettled = false;
let loadPrefetchDone = false;
let loadHoldUntil = 0;
let loadHoldTimer = null;
let loadShown = 0;
let loadTickTimer = null;
let loadFinishing = false;
let loadPrefetchStarted = false;
let _appUIInitialized = false;

function applyScreenState() {
  const loading = document.getElementById('loadingScreen');
  const authScr = document.getElementById('authScreen');
  const appUI = document.getElementById('appUI');
  if (!loading || !authScr || !appUI) return;
  loading.classList.add('hidden');
  if (currentUser) {
    authScr.classList.add('hidden'); appUI.classList.remove('hidden');
    if (!_appUIInitialized) { _appUIInitialized = true; try { initAppUI(); } catch (e) { console.error('[initAppUI] crash:', e); } }
  } else {
    appUI.classList.add('hidden'); authScr.classList.remove('hidden');
  }
}
function loadStartTicker(){
  if (loadTickTimer) return;
  loadTickTimer = setInterval(function(){
    try{
      if (isAppReadyToShow){ clearInterval(loadTickTimer); loadTickTimer = null; return; }
      var target = Math.floor(loadProgress);
      if (loadShown < target){
        loadShown++;
        var pctEl = document.getElementById('loadingPercent');
        if (pctEl) pctEl.textContent = loadShown + '%';
      }
      if (loadFinishing && loadShown >= 100){
        clearInterval(loadTickTimer); loadTickTimer = null;
        isAppReadyToShow = true;
        var pctEl2 = document.getElementById('loadingPercent');
        var tEl = document.getElementById('loadingText');
        if (pctEl2) pctEl2.textContent = '100%';
        if (tEl) tEl.textContent = 'Hoàn tất!';
        setTimeout(applyScreenState, 300);
      }
    }catch(e){}
  }, 30);
}
function updateLoadingProgress(targetPercent, text) {
  if (isAppReadyToShow) return;
  if (targetPercent > loadProgress) loadProgress = targetPercent;
  loadStartTicker();
  if (text) { const tEl = document.getElementById('loadingText'); if (tEl) tEl.textContent = text; }
}
function checkLoadingComplete() {
  if (isUserAuthChecked && loadGpsSettled && loadPrefetchDone && loadProgress >= 90 && !isAppReadyToShow) {
    if (Date.now() < loadHoldUntil) {
      if (!loadHoldTimer) { loadHoldTimer = setTimeout(function(){ loadHoldTimer = null; checkLoadingComplete(); }, loadHoldUntil - Date.now()); }
      return;
    }
    if (loadInterval) { clearInterval(loadInterval); loadInterval = null; }
    if (forceFinishTimer) { clearTimeout(forceFinishTimer); forceFinishTimer = null; }
    loadProgress = 100;
    loadFinishing = true;
    loadStartTicker();
  }
}
function startFakeLoading() {
  forceFinishTimer = setTimeout(() => {
    if (!isAppReadyToShow) {
      if (loadInterval) { clearInterval(loadInterval); loadInterval = null; }
      loadProgress = 100; loadFinishing = true; loadStartTicker();
    }
  }, 8000);
  // Progress now follows real milestones (auth, GPS, 360 prefetch);
  // nothing invents percentages any more. The 8s timer above
  // stays only as a safety net.
}
startFakeLoading();
updateLoadingProgress(5, "Đang kiểm tra kết nối...");

onAuthStateChanged(auth, (user) => {
  const wasLoggedIn = !!currentUser;
  currentUser = user || null;
  isUserAuthChecked = true;
  // [v134] Google Calendar: neu vua di OAuth ve (co ?code=), doi token
  // qua Worker roi luu cac su kien dang cho.
  try{ gcalProcessOAuthReturn(); }catch(e){}
  updateLoadingProgress(30, "Đã kiểm tra đăng nhập...");
  if (!user) cleanupDataSubscriptions();
  if (user) {
    const pn = document.getElementById('profileName');
    const pe = document.getElementById('profileEmail');
    const pa = document.getElementById('profileAvatar');
    if (pn) pn.textContent = user.displayName || user.email.split('@')[0];
    if (pe) pe.textContent = user.email;
    if (pa && user.photoURL) pa.innerHTML = `<img src="${user.photoURL}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
    if (isAppReadyToShow && !wasLoggedIn) { applyScreenState(); return; }
    const params = new URLSearchParams(window.location.search);
    if (params.get('fromLat')) {
      startPoint = { lat: parseFloat(params.get('fromLat')), lng: parseFloat(params.get('fromLng')), name: params.get('fromName') || 'Điểm đi' };
      endPoint = { lat: parseFloat(params.get('toLat')), lng: parseFloat(params.get('toLng')), name: params.get('toName') || 'Điểm đến' };
      initialCenter = [startPoint.lat, startPoint.lng];
    }
    // [GPS-C 2026-11-27] GPS khong con chan man hinh tai: mo app ngay, vi tri
    // lay chay ngam trong dkAutoGpsOnLoad() (goi tu initAppUI). Khong bao loi
    // GPS o day nua; prefetch 360 doi co vi tri moi chay, khong doi o cua tai.
    updateLoadingProgress(90, "Đang mở bản đồ...");
    loadGpsSettled = true;
    loadHoldUntil = 0;
    loadPrefetchDone = true;
    checkLoadingComplete();
  } else {
    if (isAppReadyToShow && wasLoggedIn) { applyScreenState(); return; }
    updateLoadingProgress(90, "Chưa đăng nhập..."); loadGpsSettled = true; loadHoldUntil = 0; loadPrefetchDone = true;
    checkLoadingComplete();
  }
});

/* ========== APP INIT ========== */
function initAppUI() {
  initTheme();
  initMap();
  initDataSubscriptions();
  setupSearchInputs();
  updateVoiceSettingsUI();

  checkWorkerHealth().then(h => {
    if (!h) {
      showCustomToast('⚠️ Không kết nối được máy chủ Đường Việt', 'warning');
      return;
    }
    if (!h.mapillary) console.warn('[Đường Việt] Worker chưa cấu hình Mapillary token — biển báo sẽ trống');
    if (!h.d1)        console.warn('[Đường Việt] Worker chưa gắn D1 — biển báo tĩnh sẽ không tải được');
    if (!h.kv)        console.warn('[Đường Việt] Worker chưa gắn KV — cache sẽ tắt, chậm hơn');
    if (!h.valhalla_url) console.warn('[Đường Việt] Worker thiếu VALHALLA_URL — dùng mặc định Codespaces (có thể ngủ)');
  });

  if (lastUserPos) {
    if (!startPoint) {
      startPoint = { lat: lastUserPos.lat, lng: lastUserPos.lng, name: 'Vị trí của tôi' };
      document.getElementById('dirInputStart').value = 'Vị trí của tôi (GPS)';
      document.getElementById('btnClearStart').classList.remove('hidden');
    }
  } else dkAutoGpsOnLoad();
  const params = new URLSearchParams(window.location.search);
  if (params.get('fromLat')) {
    const toLat = parseFloat(params.get('toLat'));
    const toLng = parseFloat(params.get('toLng'));
    const toName = params.get('toName') || 'Điểm đến';
    if (startPoint) {
      document.getElementById('dirInputStart').value = startPoint.name;
      document.getElementById('dirInputEnd').value = endPoint.name;
      document.getElementById('topSearchInput').value = endPoint.name;
      document.getElementById('btnClearStart').classList.remove('hidden');
      document.getElementById('btnClearEnd').classList.remove('hidden');
      document.getElementById('searchClearBtn').classList.remove('hidden');
    }
    setTimeout(() => { showSharedLocationMarker(toLat, toLng, toName, true); }, 800);
  }
  const liveRoomParam = params.get('room');
  if (liveRoomParam) { setTimeout(() => { initViewerLiveRoom(liveRoomParam); }, 1000); }
}

function initTheme() {
  if (localStorage.getItem('theme') === 'light') {
    document.body.classList.add('light-mode');
    const t = document.getElementById('themeToggle');
    if (t) t.checked = true;
  }
  updateThemeColor();
}
function updateThemeColor() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', document.body.classList.contains('light-mode') ? '#f8fafc' : '#0f172a');
}
window.toggleTheme = function() {
  const t = document.getElementById('themeToggle');
  if (t && t.checked) { document.body.classList.add('light-mode'); localStorage.setItem('theme', 'light'); }
  else { document.body.classList.remove('light-mode'); localStorage.setItem('theme', 'dark'); }
  updateThemeColor();
};
setInterval(() => { const c = document.getElementById('profileTime'); if (c) c.textContent = new Date().toLocaleTimeString('vi-VN'); }, 1000);

/* ========== SEARCH INPUT WIRING ========== */
function setupSearchInputs() {
  const inputs = [
    document.getElementById('topSearchInput'),
    document.getElementById('dirInputStart'),
    document.getElementById('dirInputEnd')
  ];
  inputs.forEach(inp => {
    if (!inp) return;
    let debounceTimer = null;
    inp.addEventListener('input', () => {
      const q = inp.value.trim();
      if (debounceTimer) clearTimeout(debounceTimer);
      if (q.length < 2) {
        document.getElementById('suggestionsBox').innerHTML = '';
        return;
      }
      debounceTimer = setTimeout(() => doSearch(q), 300);
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeSearch();
    });
  });
}

/* ========== AUTH UI ========== */
function getAuthErrorMessage(errorCode) {
  switch (errorCode) {
    case 'auth/invalid-email': return 'Email không đúng định dạng.';
    case 'auth/user-disabled': return 'Tài khoản này đã bị khóa.';
    case 'auth/user-not-found': return 'Tài khoản không tồn tại. Vui lòng đăng ký.';
    case 'auth/wrong-password': return 'Mật khẩu không chính xác.';
    case 'auth/invalid-credential': return 'Tài khoản hoặc mật khẩu không đúng.';
    case 'auth/email-already-in-use': return 'Email này đã được đăng ký.';
    case 'auth/weak-password': return 'Mật khẩu quá yếu (phải từ 6 ký tự).';
    default: return 'Có lỗi xảy ra. Vui lòng thử lại sau.';
  }
}
let isRegisterMode = false;
const authTitle = document.getElementById('authTitle');
const authSubtitle = document.getElementById('authSubtitle');
const btnSubmitAuth = document.getElementById('btnSubmitAuth');
const authToggleText = document.getElementById('authToggleText');
const authToggleBtn = document.getElementById('authToggleBtn');
const authError = document.getElementById('authError');
if (authToggleBtn) {
  authToggleBtn.addEventListener('click', (e) => {
    e.preventDefault();
    isRegisterMode = !isRegisterMode;
    if (authError) authError.style.display = 'none';
    if (isRegisterMode) {
      authTitle.textContent = 'Tạo tài khoản 📝';
      authSubtitle.textContent = 'Đăng ký để bắt đầu hành trình';
      btnSubmitAuth.textContent = 'Đăng ký tài khoản';
      authToggleText.textContent = 'Đã có tài khoản?';
      authToggleBtn.textContent = 'Đăng nhập';
    } else {
      authTitle.textContent = 'Đường Việt 🚌';
      authSubtitle.textContent = 'Mọi hành trình, một giải pháp';
      btnSubmitAuth.textContent = 'Đăng nhập';
      authToggleText.textContent = 'Chưa có tài khoản?';
      authToggleBtn.textContent = 'Đăng ký ngay';
    }
  });
}
if (btnSubmitAuth) {
  btnSubmitAuth.addEventListener('click', async () => {
    const email = document.getElementById('authEmail').value;
    const pass = document.getElementById('authPassword').value;
    if (!email || !pass) { authError.textContent = 'Vui lòng nhập đầy đủ Email và Mật khẩu.'; authError.style.display = 'block'; return; }
    btnSubmitAuth.disabled = true; btnSubmitAuth.innerHTML = '<svg class="dk-ic dk-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 a9 9 0 1 0 9 9"/></svg>';
    authError.style.display = 'none';
    try {
      if (isRegisterMode) await createUserWithEmailAndPassword(auth, email, pass);
      else await signInWithEmailAndPassword(auth, email, pass);
    } catch (err) { authError.textContent = getAuthErrorMessage(err.code); authError.style.display = 'block'; }
    finally { btnSubmitAuth.disabled = false; btnSubmitAuth.textContent = isRegisterMode ? 'Đăng ký tài khoản' : 'Đăng nhập'; }
  });
}
const btnGoogleAuth = document.getElementById('btnGoogleAuth');
if (btnGoogleAuth) {
  btnGoogleAuth.addEventListener('click', async () => {
    try { await signInWithPopup(auth, new GoogleAuthProvider()); }
    catch (e) { authError.textContent = getAuthErrorMessage(e.code); authError.style.display = 'block'; }
  });
}
window.logout = function() {
  if (liveEnabled) stopLiveSession();
  cleanupDataSubscriptions();
  signOut(auth);
  closeMenu();
};

/* ========== DATA SUBSCRIPTIONS ========== */
function cleanupDataSubscriptions() {
  Object.keys(_unsub).forEach(k => {
    if (_unsub[k]) { try { _unsub[k](); } catch(e){} _unsub[k] = null; }
  });
}
function initDataSubscriptions() {
  if (!currentUser) return;
  cleanupDataSubscriptions();
  _unsub.fsRest = onSnapshot(collection(poiFsdb, 'rest_stops'), snap => {
    _fsRestStops = snap.docs.map(d => ({ id: d.id, _id: d.id, source: 'firestore', ...d.data() }));
    recomputeRestStops();
  }, err => console.warn('FS rest_stops:', err));
  _unsub.fsPoi = onSnapshot(collection(poiFsdb, 'community_pois'), snap => {
    _fsCommunityPois = snap.docs.map(d => ({ id: d.id, _id: d.id, source: 'firestore', ...d.data() }));
    recomputeCommunityPois();
  }, err => console.warn('FS community_pois:', err));
  _unsub.rtdbReports = onValue(ref(poiDb, 'reports'), snap => {
    const data = snap.val() || {};
    _rtdbReports = {};
    Object.entries(data).forEach(([k, v]) => {
      if (v.type === 'speed_limit' || v.type === 'speed_camera' || v.type === 'penalty_camera') return;
      _rtdbReports[k] = { id: k, _id: k, source: 'rtdb', ...v };
    });
    recomputeReports();
  }, err => console.warn('RTDB reports:', err));
  _unsub.fsAvoid = onSnapshot(collection(poiFsdb, 'avoid_zones'), snap => {
    _fsAvoidZones = snap.docs.map(d => ({ id: d.id, _id: d.id, source: 'firestore', ...d.data() }));
    recomputeAvoidZones();
  }, err => console.warn('FS avoid_zones:', err));
  _unsub.fsSaved = onSnapshot(collection(fsdb, `users/${currentUser.uid}/savedPlaces`), snap => {
    _fsSavedPlaces = {};
    snap.docs.forEach(d => { _fsSavedPlaces[d.id] = { id: d.id, _id: d.id, source: 'firestore', ...d.data() }; });
    recomputeSavedPlaces();
  }, err => console.warn('FS savedPlaces:', err));
  _unsub.fsHistory = onSnapshot(collection(fsdb, `users/${currentUser.uid}/history`), snap => {
    _fsHistory = snap.docs.map(d => ({ id: d.id, _id: d.id, source: 'firestore', ...d.data() }));
    recomputeHistory();
  }, err => console.warn('FS history:', err));
  _unsub.fsRoutes = onSnapshot(collection(fsdb, `users/${currentUser.uid}/savedRoutes`), snap => {
    _fsSavedRoutes = snap.docs.map(d => ({ id: d.id, _id: d.id, source: 'firestore', ...d.data() }));
    recomputeSavedRoutes();
  }, err => console.warn('FS savedRoutes:', err));
  _unsub.fsTrips = onSnapshot(collection(fsdb, `users/${currentUser.uid}/savedTrips`), snap => {
    _fsSavedTrips = snap.docs.map(d => ({ id: d.id, _id: d.id, source: 'firestore', ...d.data() }));
    recomputeSavedTrips();
  }, err => console.warn('FS savedTrips:', err));
}
function recomputeRestStops() { allRestStops = [..._fsRestStops]; renderCommunityPoisOnMap(); renderRestStopMarkers(); }
function recomputeCommunityPois() { allCommunityPois = [..._fsCommunityPois]; renderCommunityPoisOnMap(); }
function recomputeReports() { allReports = { ..._rtdbReports }; renderReportsOnMap(); }
function recomputeSavedPlaces() { allSavedPlaces = { ..._fsSavedPlaces }; renderSavedPlacesOnMap(); }
function recomputeHistory() {
  allHistory = [..._fsHistory].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  renderHistoryList();
}
function recomputeSavedRoutes() {
  allSavedRoutes = [..._fsSavedRoutes].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  renderSavedRoutesList();
}
function recomputeSavedTrips() {
  allSavedTrips = [..._fsSavedTrips].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  renderSavedTripsList();
}

/* ========== TIME / VEHICLE LOGIC ========== */
function isZoneCurrentlyActive(zone) {
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  if (zone.startDate && todayStr < zone.startDate) return false;
  if (zone.endDate && todayStr > zone.endDate) return false;
  if (zone.timeStart && zone.timeEnd) {
    const currentTimeStr = now.toTimeString().slice(0, 5);
    if (zone.timeStart <= zone.timeEnd) { if (currentTimeStr < zone.timeStart || currentTimeStr > zone.timeEnd) return false; }
    else { if (currentTimeStr < zone.timeStart && currentTimeStr > zone.timeEnd) return false; }
  }
  return true;
}
function isVehicleBannedByZone(zone) {
  const vType = userVehicleSpecs.type;
  const banned = zone.bannedVehicles || [];
  if (banned.length === 0) return true;
  if (banned.includes(vType)) {
    if (vType === 'car' && zone.carSeats && zone.carSeats.length > 0) {
      const isMatchSeat = zone.carSeats.includes(userVehicleSpecs.seats.toString()) || (userVehicleSpecs.seats >= 9 && zone.carSeats.includes('9'));
      if (!isMatchSeat) return false;
    }
    if (vType === 'truck' && zone.truckAxles && zone.truckAxles.length > 0) {
      if (!zone.truckAxles.includes(userVehicleSpecs.axles.toString())) return false;
    }
    // [v151] Xe buyt: so ghe o currentBusSeats (mac dinh 30). busSeats '9' = 9+ cho. [v152] '31' = tren 30 cho (Cam Lo - La Son: bao cam "tren 30 cho", xe 30 cho van duoc di).
    if (vType === 'bus' && zone.busSeats && zone.busSeats.length > 0) {
      const busSeats = (typeof currentBusSeats !== 'undefined' && currentBusSeats) || 30;
      const isMatchSeat = zone.busSeats.includes(busSeats.toString()) || (busSeats >= 9 && zone.busSeats.includes('9')) || (busSeats >= 31 && zone.busSeats.includes('31'));
      if (!isMatchSeat) return false;
    }
    return true;
  }
  return false;
}
function checkRouteAgainstAvoidZones(routeCoords) {
  if (!allAvoidZones || allAvoidZones.length === 0) return { blocked: false };
  for (const zone of allAvoidZones) {
    if (!zone.lat1 || !zone.lng1) continue;
    if (!isZoneCurrentlyActive(zone)) continue;
    if (!isVehicleBannedByZone(zone)) continue;
    let segments = [];
    if (zone.waypoints) {
      try {
        const wps = typeof zone.waypoints === 'string' ? JSON.parse(zone.waypoints) : zone.waypoints;
        if (Array.isArray(wps) && wps.length > 0) {
          const isMulti = Array.isArray(wps[0][0]);
          if (isMulti) { wps.forEach(seg => { for (let i = 0; i < seg.length - 1; i++) segments.push({ a: { lat: seg[i][0], lng: seg[i][1] }, b: { lat: seg[i+1][0], lng: seg[i+1][1] } }); }); }
          else { for (let i = 0; i < wps.length - 1; i++) segments.push({ a: { lat: wps[i][0], lng: wps[i][1] }, b: { lat: wps[i+1][0], lng: wps[i+1][1] } }); }
        }
      } catch(e) {}
    }
    if (segments.length === 0) segments.push({ a: { lat: zone.lat1, lng: zone.lng1 }, b: { lat: zone.lat2, lng: zone.lng2 } });
    for (let i = 0; i < routeCoords.length; i += 3) {
      const p = { lat: routeCoords[i][0], lng: routeCoords[i][1] }; // [FIX 2026-11-22] routeCoords là [lat,lng] như mọi chỗ khác (drawCurrentRoute map [c1,c0], checkOffRoute dùng [0]=lat). Trước đây đảo ngược -> check vùng cấm sai: tuyến cấm thì không chặn, tuyến sạch lại bị chặn oan.
      for (const seg of segments) {
        const closestPt = getClosestPointOnSegment(p, seg.a, seg.b);
        const dist = calcDist(p.lat, p.lng, closestPt.lat, closestPt.lng);
        if (dist < 30) return { blocked: true, zoneName: zone.name };
      }
    }
  }
  return { blocked: false };
}
function recomputeAvoidZones() {
  const newAvoidZones = [..._fsAvoidZones];
  const addedZones = newAvoidZones.filter(n => !previousAvoidZones.some(o => o.id === n.id));
  allAvoidZones = newAvoidZones;
  previousAvoidZones = JSON.parse(JSON.stringify(newAvoidZones));
  renderAvoidZonesOnMap();
  if (addedZones.length > 0 && document.body.classList.contains('navigating')) {
    const check = checkRouteAgainstAvoidZones(currentRouteCoords);
    if (check.blocked) {
      speak("Phát hiện tuyến đường cấm mới trên lộ trình. Đang tự động tìm đường tránh.", 'avoid');
      showCustomToast("🚫 Lộ trình bị chặn bởi tuyến cấm mới. Đang Reroute...", "danger");
      localStorage.removeItem('alternativeRoutes');
      if (lastUserPos) autoReroute(lastUserPos.lat, lastUserPos.lng, true);
    }
  }
}

/* ========== UI STATE ========== */
function updateUIState() {
  const isNav = document.body.classList.contains('navigating');
  const isDirOpen = document.getElementById('dirSheet').classList.contains('open');
  const isSearchBoxShow = document.getElementById('suggestionsBox').classList.contains('show');
  const isNearbyOpen = document.getElementById('nearbySearchPanel').classList.contains('open') || document.getElementById('nearbyResultsOverlay').style.display === 'block';
  const searchBar = document.getElementById('searchBar');
  const mainMenuBtn = document.getElementById('mainMenuBtn');
  if (isNav) { searchBar.classList.add('hidden'); mainMenuBtn.classList.add('hidden'); }
  else { searchBar.classList.remove('hidden'); mainMenuBtn.classList.remove('hidden'); }
  const fabLocate = document.getElementById('mainLocateBtn');
  const fabDir = document.getElementById('mainDirBtn');
  const fabLayers = document.getElementById('btnLayerMenu');
  const fabQuickPin = document.getElementById('btnQuickPin');
  const fabReport = document.getElementById('btnReport');
  const fabRestStop = document.getElementById('btnRestStopFilter');
  const fabNearby = document.getElementById('btnNearbySearch');
  // [FIX TRIET DE 2026-11-21] Bam 3 gach / search ma FAB bien mat: do nhanh nay an het FAB khi suggestionsBox show / dirSheet mo.
  // Yeu cau moi: FAB 2 ben LUON hien, ke ca khi mo search / menu / dirSheet. Chi an khi DANG DAN DUONG that (isNav).
  if (false && (isDirOpen || isSearchBoxShow || isNearbyOpen)) {
    if(fabLocate) fabLocate.style.display = 'none'; if(fabDir) fabDir.style.display = 'none';
    if(fabLayers) fabLayers.style.display = 'none'; if(fabQuickPin) fabQuickPin.style.display = 'none';
    if(fabReport) fabReport.style.display = 'none'; if(fabRestStop) fabRestStop.style.display = 'none';
    if(fabNearby) fabNearby.style.display = 'none';
  } else if (isNav) {
    if(fabLocate) fabLocate.style.display = 'none'; if(fabDir) fabDir.style.display = 'none';
    if(fabLayers) fabLayers.style.display = 'none'; if(fabQuickPin) fabQuickPin.style.display = 'none';
    if(fabReport) fabReport.style.display = 'flex'; if(fabRestStop) fabRestStop.style.display = 'none';
    if(fabNearby) fabNearby.style.display = 'none';
  } else {
    if(fabLocate) fabLocate.style.display = 'flex'; if(fabDir) fabDir.style.display = 'flex';
    if(fabLayers) fabLayers.style.display = 'flex'; if(fabQuickPin) fabQuickPin.style.display = 'flex';
    if(fabReport) fabReport.style.display = 'flex'; if(fabRestStop) fabRestStop.style.display = 'flex';
    if(fabNearby) fabNearby.style.display = 'flex';
  }
}

/* ========== MAP INIT ========== */
function initGpsCircleLayer() {
  if (map.getSource('gps-circle-source')) return;
  map.addSource('gps-circle-source', { type: 'geojson', data: gpsCircleGeoJSON || { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[]] } } });
  map.addLayer({ id: 'gps-circle-layer', type: 'fill', source: 'gps-circle-source', paint: { 'fill-color': '#10b981', 'fill-opacity': 0.15 } });
  map.addLayer({ id: 'gps-circle-outline', type: 'line', source: 'gps-circle-source', paint: { 'line-color': '#10b981', 'line-width': 1, 'line-opacity': 0.5 } });
}
function createCircleGeoJSON(lng, lat, radiusInMeters) {
  const points = 64;
  const km = radiusInMeters / 1000;
  const ret = [];
  const distanceX = km / (111.32 * Math.cos(lat * Math.PI / 180));
  const distanceY = km / 110.574;
  for (let i = 0; i < points; i++) {
    const theta = (i / points) * (2 * Math.PI);
    ret.push([lng + distanceX * Math.cos(theta), lat + distanceY * Math.sin(theta)]);
  }
  ret.push(ret[0]);
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ret] } };
}
function drawCurrentRoute() {
  // [FIX 2 DUONG XANH - VIDEO 2] Xoa mui ten trang truoc
  try{ if(typeof whiteArrowMarker!=='undefined' && whiteArrowMarker){ whiteArrowMarker.remove(); whiteArrowMarker=null; } }catch(e){}
  try{ if(typeof whiteArrowAheadMarker!=='undefined' && whiteArrowAheadMarker){ whiteArrowAheadMarker.remove(); whiteArrowAheadMarker=null; } }catch(e){}
  try{ if(typeof clearRouteOptionLayers==='function') clearRouteOptionLayers(); }catch(e){}
  // [FIX 2 DUONG XANH] Quet HET style de xoa moi layer/source tuyen cu, khong phu thuoc routeOptionCount (no ve 0 sau lan 1 nen lan sau khong xoa -> sot 2 duong xanh nhu video giay 5).
  // Chi giu lai gps-circle, user-marker, signs, pois - con lai cu co chu 'route' la xoa.
  try{
    if(map && map.getStyle){
      const st = map.getStyle();
      const layers = (st && st.layers) ? [...st.layers] : [];
      // Xoa layer truoc, source sau - de khong bi 'source in use'
      layers.forEach(l=>{
        const id = l && l.id || '';
        if(!id) return;
        const isRoute = id.includes('route') || id.includes('current-route') || id === 'current-route-casing';
        if(isRoute){
          try{ if(map.getLayer(id)) map.removeLayer(id); }catch(_){}
        }
      });
      const srcs = (st && st.sources) ? Object.keys(st.sources) : [];
      srcs.forEach(sid=>{
        if(sid.includes('route') || sid === 'current-route-source'){
          try{ if(map.getSource(sid)) map.removeSource(sid); }catch(_){}
        }
      });
    }
  }catch(e){}
  try{
    for(let i=0;i<15;i++){
      ['current-route-layer','current-route-source','alt-route-layer-'+i,'alt-route-source-'+i,'route-opt-layer-'+i,'route-opt-source-'+i,'route-option-layer-'+i,'route-option-source-'+i,'current-route-casing'].forEach(id=>{
        try{ if(map && map.getLayer(id)) map.removeLayer(id); }catch(_){}
        try{ if(map && map.getSource(id)) map.removeSource(id); }catch(_){}
      });
    }
  }catch(e){}
  try{ if(typeof searchResultMarkers!=='undefined' && searchResultMarkers){ searchResultMarkers.forEach(m=>{ try{m.remove();}catch(_){} }); searchResultMarkers=[]; } }catch(e){}
  try{ if(typeof touchMarker!=='undefined' && touchMarker){ try{ if(typeof closePopupSmoothly==='function') closePopupSmoothly(touchMarker); else touchMarker.remove(); }catch(_){} touchMarker=null; } }catch(e){}
  // [FIX DOI TUYEN LAN 3] Khong reset isNavigating/navFollowMode o day - ham nay chi ve duong, khong phai thoat chi duong.
  // Truoc day moi lan ve lai no set isNavigating=false -> camera + HUD lech, lan 3 tu ngat.
  try{ if(typeof _lastCamAt!=='undefined') _lastCamAt=0; }catch(e){}
  // [FIX CASING] Xoa lop vien trang truoc khi xoa source, neu khong MapLibre bao 'source in use' -> lan 3 ve do, duong xanh mat trang nhu video.
  try{ if(map && map.getLayer('current-route-casing')) map.removeLayer('current-route-casing'); }catch(e){}
  try{ if(map && map.getLayer('current-route-layer')) map.removeLayer('current-route-layer'); }catch(e){}
  try{ if(map && map.getSource('current-route-source')) map.removeSource('current-route-source'); }catch(e){}
  if (!currentRouteCoords || currentRouteCoords.length === 0) return;
  map.addSource('current-route-source', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: currentRouteCoords.map(c => [c[1], c[0]]) } } });
  map.addLayer({ id: 'current-route-layer', type: 'line', source: 'current-route-source', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#3b82f6', 'line-width': 8 } });
}
function updateCompassNeedle() {
  if (!map) return;
  const needle = document.getElementById('compassNeedle');
  const btn = document.getElementById('btnCompass');
  if (!needle || !btn) return;
  const bearing = map.getBearing() || 0;
  needle.style.transform = `rotate(${-bearing}deg)`;
  btn.classList.toggle('off-north', Math.abs(bearing) > 1);
}
window.resetNorth = function() { if (map) map.easeTo({ bearing: 0, pitch: 0, duration: 600 }); };
/* [SYNC 2026-11-28] Traffic that lay tu app.js roi (TomTom qua Worker). */
// ========== TOMTOM REALTIME TRAFFIC LAYER ==========
// Lop giao thong truc tiep tu TomTom Traffic Flow qua Worker (/api/traffic/{z}/{x}/{y}.png).
// Key TomTom giu o Worker, client chi goi Worker. Tile tu refresh moi 5 phut khi dang bat.
const TRAFFIC_SOURCE_ID = 'tomtom-traffic-source';
const TRAFFIC_LAYER_ID = 'tomtom-traffic-layer';
let _trafficOn = false;
let _trafficTimer = null;
function addTrafficLayer(){
  if(!map || map.getLayer(TRAFFIC_LAYER_ID)) return;
  if(!map.getSource(TRAFFIC_SOURCE_ID)){
    map.addSource(TRAFFIC_SOURCE_ID, {
      type: 'raster',
      tiles: [WORKER_URL + '/api/traffic/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 22
    });
  }
  // Chen duoi lop nhan (symbol) dau tien de chu tren ban do khong bi che
  let beforeId = null;
  try{
    const layers = (map.getStyle() && map.getStyle().layers) || [];
    for(const l of layers){ if(l.type === 'symbol'){ beforeId = l.id; break; } }
  }catch(e){}
  try{
    const layerDef = { id: TRAFFIC_LAYER_ID, type: 'raster', source: TRAFFIC_SOURCE_ID, paint: { 'raster-opacity': 0.85 } };
    if(beforeId) map.addLayer(layerDef, beforeId);
    else map.addLayer(layerDef);
  }catch(e){ console.warn('[Traffic] khong them duoc layer:', e); }
}
function removeTrafficLayer(){
  if(!map) return;
  try{ if(map.getLayer(TRAFFIC_LAYER_ID)) map.removeLayer(TRAFFIC_LAYER_ID); }catch(e){}
  try{ if(map.getSource(TRAFFIC_SOURCE_ID)) map.removeSource(TRAFFIC_SOURCE_ID); }catch(e){}
}
function startTrafficRefresh(){
  stopTrafficRefresh();
  _trafficTimer = setInterval(() => {
    if(!_trafficOn || !map || !map.getSource(TRAFFIC_SOURCE_ID)) return;
    try{ map.getSource(TRAFFIC_SOURCE_ID).setTiles([WORKER_URL + '/api/traffic/{z}/{x}/{y}.png?v=' + Date.now()]); }catch(e){}
  }, 5 * 60 * 1000);
}
function stopTrafficRefresh(){ if(_trafficTimer){ clearInterval(_trafficTimer); _trafficTimer = null; } }
window.toggleTraffic = function(isChecked){
  _trafficOn = !!isChecked;
  if(!map) return;
  if(_trafficOn){ addTrafficLayer(); startTrafficRefresh(); }
  else { removeTrafficLayer(); stopTrafficRefresh(); }
};

function initMap() {
  if (map) return;
  map = new maplibregl.Map({
    container: 'map', style: TRACKASIA_STYLE,
    center: [initialCenter[1], initialCenter[0]], zoom: initialZoom,
    pitch: 0, bearing: 0, attributionControl: true,
    touchZoomRotate: true, dragRotate: true,
    // Giới hạn zoom xa + vùng di chuyển (user chốt 2026-12-04): thu xa nhất mức 4,
    // chỉ kéo trong VN + một phần Lào/Campuchia/nam TQ, bao hết Hoàng Sa + Trường Sa.
    minZoom: 4,
    maxBounds: [[100, 5], [118, 29]]
  });

  // [DEBUG] expose ra window để Console truy cập
  window.map = map;

  map.on('rotate', updateCompassNeedle);
  map.on('load', updateCompassNeedle);
  map.on('load', () => {
    initGpsCircleLayer();
    // [v168] GPS live ca khi chi xem ban do (truoc day startWatching chi chay khi bat dau dan
    // duong nen mui ten hien vi tri cu, sai). Watch tu clear khi goi lai luc dan duong.
    try{ if(typeof startWatching === 'function') startWatching(); }catch(e){}
    if (lastUserPos) updateUserMarkerOnMap(lastUserPos, lastHeading);
    renderCommunityPoisOnMap();
    renderRestStopMarkers();
    loadTollStations();
    loadMandatoryPlaces();
    loadMarkets();
    renderSavedPlacesOnMap();
    renderReportsOnMap();
    renderAvoidZonesOnMap();
    initMapillarySignsLayer();
    // [v175] Ap lai toggle lop da luu (sau khi cac lop async load xong).
    setTimeout(function(){ try{ if (typeof dvApplyLayerToggles === 'function') dvApplyLayerToggles(); }catch(e){} }, 2000);
    if (typeof dk360AddCoverage === 'function') dk360AddCoverage();
    if (typeof _trafficOn !== 'undefined' && _trafficOn) addTrafficLayer();
    setTimeout(loadStaticWarnings, 1000);
  });
  map.on('contextmenu', (e) => {
    // CHE DO CHON DUONG: chi duoc keo/zoom, khong long-press
    try{ if (document.body && document.body.classList.contains('rp-preview-open')) return; }catch(e){}
    // V11 FIX POPUP: long-press (chuot phai / giu tren mobile) VAN hien popup.
    // Truoc day: dirSheet dang mo -> return, khong hien popup -> tuong loi.
    // Gio: dong sheet dang mo roi VAN hien popup o cho long-press.
    if (document.getElementById('dirSheet').classList.contains('open')) { try{ closeDirections(); }catch(_){ } }
    if (document.getElementById('suggestionsBox').classList.contains('show')) closeSearch();
    if (document.getElementById('poiDetailSheet') && document.getElementById('poiDetailSheet').classList.contains('open')) { try{ closePoiDetail(); }catch(_){ } }
    if (touchMarker) { try{ touchMarker.remove(); }catch(_){ } touchMarker = null; }
    showLocationPopup(e.lngLat);
  });
  // [v188] Quy tac "cham lan 2 tat": khi bat ky sheet/tab nao dang mo, cham map
  // chi DONG het, KHONG mo popup moi o cho cham (quay lai quy tac 2026-11-24,
  // mo rong cho moi sheet thay vi chi dirSheet/suggestionsBox nhu truoc).
  function dkDismissOpenOverlays() {
    let closed = false;
    // Popup dat ten goi offline: dang mo thi chi dong popup, khong dong them gi khac.
    try { if (typeof dkOffNamePopOpen !== 'undefined' && dkOffNamePopOpen) { window.dkOffCloseNamePop(); return true; } } catch (_) {}
    const closeById = (id, fn) => {
      try {
        const el = document.getElementById(id);
        if (el && el.classList.contains('open')) { fn(); closed = true; }
      } catch (_) {}
    };
    closeById('dirSheet', () => window.closeDirections());
    closeById('poiSheet', () => window.closePoiSheet());
    closeById('poiDetailSheet', () => window.closePoiDetail());
    closeById('aiSheet', () => window.closeAiSheet());
    closeById('vehicleParamsSheet', () => window.closeVehicleParamsSheet());
    closeById('nearbySearchPanel', () => window.closeNearbySearchPanel());
    // suggestionsBox dung class 'show', khong phai 'open'
    try {
      const sb = document.getElementById('suggestionsBox');
      if (sb && sb.classList.contains('show')) { window.closeSearch(); closed = true; }
    } catch (_) {}
    // nearbyResultsSheet mo bang style/overlay, khong co class 'open'
    try {
      const ov = document.getElementById('nearbyResultsOverlay');
      if (ov && ov.style.display === 'block') { window.closeNearbyResultsSheet(); closed = true; }
    } catch (_) {}
    // dkOffSheet mo bang transform, khong co class 'open'
    try {
      if (typeof dkOffOpen !== 'undefined' && dkOffOpen) { window.dkCloseOffline(); closed = true; }
    } catch (_) {}
    // dkGraphSheet mo bang transform, khong co class 'open'
    try {
      if (typeof dkGraphOpen !== 'undefined' && dkGraphOpen) { window.dkCloseGraphPacks(); closed = true; }
    } catch (_) {}
    // Bang Lop (layerMenu) dung class 'show'
    try {
      const lm = document.getElementById('layerMenu');
      if (lm && lm.classList.contains('show')) { lm.classList.remove('show'); closed = true; }
    } catch (_) {}
    // Cac modal bao cao/bien bao: go truc tiep class, tranh side-effect quay lui
    // cua closeSignsMenu/closeSpeedLimitMenu (chung mo lai modal truoc).
    ['reportModal', 'signsMenuModal', 'speedLimitModal'].forEach(id => {
      try {
        const el = document.getElementById(id);
        if (el && el.classList.contains('open')) { el.classList.remove('open'); closed = true; }
      } catch (_) {}
    });
    // The/tam thoi tiet: ham san co tra ve true neu vua dong
    try { if (typeof window.wxCloseCardOnMapTap === 'function' && window.wxCloseCardOnMapTap()) closed = true; } catch (_) {}
    try { if (typeof window.wxCloseSheetOnMapTap === 'function' && window.wxCloseSheetOnMapTap()) closed = true; } catch (_) {}
    return closed;
  }
  map.on('click', (e) => {
    // CHE DO CHON DUONG (2026-11-25): dang xem truoc tuyen -> chi duoc keo/zoom map,
    // khong popup. Bam tuyen van chon duoc (handler layer rp-route chay rieng, chay truoc).
    try{ if (document.body && document.body.classList.contains('rp-preview-open')) return; }catch(e){}
    // [STREETVIEW-360 2026-11-26] Che do 360: cham map -> nhay anh gan nhat, khong mo popup.
    try{ if (typeof dk360HandleTap === 'function' && dk360HandleTap(e.lngLat)) return; }catch(_){}
    // [FIX 2026-11-25] Bam trung khung gom / bien bao: handler cua layer da mo popup bien -> khong mo popup vi tri nua.
    try{
      if (typeof map !== 'undefined' && map && typeof map.queryRenderedFeatures === 'function' && e && e.point){
        var _dkHitLayers = [];
        try{ if (map.getLayer(SIGN_FRAME_LAYER_ID)) _dkHitLayers.push(SIGN_FRAME_LAYER_ID); }catch(_){}
        try{ if (map.getLayer(TRAFFIC_SIGN_LAYER_ID)) _dkHitLayers.push(TRAFFIC_SIGN_LAYER_ID); }catch(_){}
        if (_dkHitLayers.length){
          var _dkHit = map.queryRenderedFeatures(e.point, { layers: _dkHitLayers });
          if (_dkHit && _dkHit.length) return;
        }
      }
    }catch(_){}
    // [v188] Sheet/tab dang mo -> cham map chi dong het, KHONG mo popup moi.
    if (dkDismissOpenOverlays()) return;
    const _inNav = !!(document.body && document.body.classList.contains('google-nav')) || !!isNavigating;
    // Mo lai click khi dang dan duong: bam map van geocoding, chi an nut "Toi cho nay" trong popup
    // Dung follow de popup khong bi camera keo di
    if (_inNav) { try{ navFollowMode = 'free'; _isUserDraggingMap = false; /* [FIX Claude] Bo map.stop() - stop lam chet cu keo */ if(typeof showRecenterBtn === 'function') showRecenterBtn(); }catch(err){} }
    if (isNearbyPickingMode) {
      const lat = e.lngLat.lat, lon = e.lngLat.lng;
      currentNearbyCenter = { lat, lon };
      updateNearbyCenterMarker(lat, lon);
      toggleNearbyPickMode(false);
      document.getElementById('nearbySearchPanel').classList.add('open');
      fetchNearbyPlaces();
      return;
    }
    // [v188] Cham lan 2 khi popup dang mo -> chi dong popup, khong mo popup moi o cho cham.
    // (Sheet/tab dang mo da duoc dkDismissOpenOverlays() xu ly o tren.)
    try { if (touchMarker && touchMarker.getPopup && touchMarker.getPopup() && touchMarker.getPopup().isOpen()) { if (typeof closePopupSmoothly === 'function') closePopupSmoothly(touchMarker); else { try { touchMarker.remove(); } catch (_) {} } touchMarker = null; return; } } catch (_) {}
    if (touchMarker) { try{ touchMarker.remove(); }catch(_){ } touchMarker = null; }

    showLocationPopup(e.lngLat);
  });
  map.on('moveend', () => {
    scheduleMarkerRerender();
    if (map.getZoom() < 13) { staticWarningMarkers.forEach(m => m.remove()); staticWarningMarkers = []; return; }
    if (staticWarningsTimer) clearTimeout(staticWarningsTimer);
    staticWarningsTimer = setTimeout(loadStaticWarnings, 600);
  });
  map.on('zoomend', () => {
    scheduleMarkerRerender();
    const z = map.getZoom();
    if (z < Math.min(ZOOM_CONFIG.communityPoi, ZOOM_CONFIG.savedPlace, ZOOM_CONFIG.report)) showZoomHint();
  });
}

/* ========== STATIC WARNINGS (D1) ========== */
async function loadStaticWarnings() {
  if (!map || map.getZoom() < 13) return;
  const b = map.getBounds();
  const bounds = { south: b.getSouth(), north: b.getNorth(), west: b.getWest(), east: b.getEast() };
  const gridKey = `${bounds.south.toFixed(2)}_${bounds.west.toFixed(2)}_${bounds.north.toFixed(2)}_${bounds.east.toFixed(2)}`;
  if (staticWarningsGridCache[gridKey]) { renderStaticWarningsOnMap(staticWarningsGridCache[gridKey]); return; }
  const warnings = await getStaticWarnings(bounds);
  staticWarningsGridCache[gridKey] = warnings;
  renderStaticWarningsOnMap(warnings);
}
function renderStaticWarningsOnMap(warnings) {
  staticWarningMarkers.forEach(m => m.remove());
  staticWarningMarkers = [];
  if (!warnings || warnings.length === 0 || !map || map.getZoom() < 13) return;
  warnings.forEach(w => {
    const el = document.createElement('div');
    if (w.type === 'speed_limit') { el.className = 'speed-limit-marker'; el.textContent = w.speed || '?'; }
    else if (w.type === 'speed_camera') { el.innerHTML = `<div style="background:#e11d48;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 4px 8px rgba(0,0,0,0.3);"><i class="fas fa-camera" style="font-size:1.1rem;"></i></div>`; }
    else if (w.type === 'penalty_camera') { el.innerHTML = `<div style="background:#8b5cf6;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 4px 8px rgba(0,0,0,0.3);"><i class="fas fa-video" style="font-size:1.1rem;"></i></div>`; }
    else return;
    let title = 'Cảnh báo';
    if (w.type === 'speed_limit') title = `Tốc độ: ${w.speed} km/h`;
    if (w.type === 'speed_camera') title = 'Camera tốc độ';
    if (w.type === 'penalty_camera') title = 'Camera phạt nguội';
    const popup = new maplibregl.Popup({ offset: 15 }).setHTML(`<b>${title}</b><br><small>Cảnh báo cộng đồng (D1)</small>`);
    const marker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([w.lng, w.lat]).setPopup(popup).addTo(map);
    staticWarningMarkers.push(marker);
  });
}

/* ========== POPUP & MARKERS ========== */
function showLocationPopup(lngLat) {
  const pixel = map.project(lngLat);
  const ripple = document.createElement('div');
  ripple.className = 'map-ripple';
  ripple.style.left = pixel.x + 'px'; ripple.style.top = pixel.y + 'px';
  document.body.appendChild(ripple);
  setTimeout(() => ripple.remove(), 600);
  if (navigator.vibrate) navigator.vibrate(30);
  const loadingHtml = `<div style="text-align:center; padding:8px; color:var(--text); min-width: 140px;"><svg class="dk-ic dk-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--primary); font-size:1.2rem; margin-bottom:6px;"><path d="M12 3 a9 9 0 1 0 9 9"/></svg><br><span style="font-size:0.85rem; font-weight:600;">Đang lấy địa chỉ...</span></div>`;
  const popup = new maplibregl.Popup({ offset: 10, maxWidth: '300px', closeOnClick: false, closeButton: false }).setLngLat([lngLat.lng, lngLat.lat]).setHTML(loadingHtml);
  const el = createTouchMarkerElement();
  touchMarker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([lngLat.lng, lngLat.lat]).setPopup(popup).addTo(map);
  touchMarker.togglePopup();
  const markerRef = touchMarker;
  (async () => {
    let name = '';
    try { const raw = await apiReverseGeocode(lngLat.lat, lngLat.lng); if (raw) name = raw.split(',').slice(0, 3).join(', '); } catch (e) {}
    const displayName = name || `Tọa độ: ${lngLat.lat.toFixed(5)}, ${lngLat.lng.toFixed(5)}`;
    const safeName = jsSafe(displayName);
    // Dang dan duong: popup chi 3 nut - Ghim / Them moi / Share (an nut Toi cho nay)
    const _inNavPopup = !!(document.body && document.body.classList.contains('google-nav')) || !!isNavigating;
    const _goBtn = _inNavPopup ? '' : `<button onclick="event.stopPropagation(); goToLongPressLocation(${lngLat.lat}, ${lngLat.lng}, '${safeName}')" style="width: 100%; padding: 10px; background: #3b82f6; color: white; border: none; border-radius: 8px; font-weight: 800; font-size: 0.9rem; cursor: pointer; margin-bottom: 6px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L19 21 L12 17 L5 21 Z"/></svg> Tới chỗ này</button>`;
    const popupHtml = `
      <div style="min-width: 180px;">
        <div style="font-weight: 800; font-size: 0.9rem; margin-bottom: 8px; line-height: 1.3; color: var(--text);">${escapeHtml(displayName)}</div>
        <button onclick="event.stopPropagation(); openSavePlaceModal(${lngLat.lat}, ${lngLat.lng}, '${safeName}')" style="width: 100%; padding: 10px; background: var(--success); color: white; border: none; border-radius: 8px; font-weight: 800; font-size: 0.9rem; cursor: pointer; margin-bottom: 6px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3 H18 V21 L12 16.5 L6 21 Z"/></svg> Ghim địa điểm</button>
        <button onclick="event.stopPropagation(); openPoiSheet(${lngLat.lat}, ${lngLat.lng}, '${safeName}')" style="width: 100%; padding: 10px; background: linear-gradient(135deg,#10b981,#059669); color: white; border: none; border-radius: 8px; font-weight: 800; font-size: 0.9rem; cursor: pointer; margin-bottom: 6px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg> Thêm địa điểm mới</button>
        ${_goBtn}
        <button onclick="event.stopPropagation(); shareLocation(${lngLat.lat}, ${lngLat.lng}, '${safeName}')" style="width: 100%; padding: 10px; background: var(--card-2); color: var(--text); border: 1px solid var(--border); border-radius: 8px; font-weight: 800; font-size: 0.9rem; cursor: pointer;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><line x1="8.2" y1="10.8" x2="15.8" y2="6.2"/><line x1="8.2" y1="13.2" x2="15.8" y2="17.8"/></svg> Chia sẻ</button>
      </div>`;
    if (touchMarker === markerRef) { try { popup.setHTML(popupHtml); } catch(e) {} }
  })();
}
function showSharedLocationMarker(lat, lng, name, isDestination = false) {
  const el = document.createElement('div');
  el.innerHTML = `<div style="position: relative; width: 24px; height: 24px;"><div style="position: absolute; inset: 0; background: #f97316; border-radius: 50%; opacity: 0.5; animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div><div style="position: absolute; inset: 4px; background: #f97316; border-radius: 50%; border: 3px solid white;"></div></div>`;
  const label = isDestination ? '📍 Điểm đến được chia sẻ' : '📍 Vị trí được chia sẻ';
  const popup = new maplibregl.Popup().setHTML(`<b>${label}</b><br><small>${escapeHtml(name)}</small>`);
  new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([lng, lat]).setPopup(popup).addTo(map).togglePopup();
  map.flyTo({ center: [lng, lat], zoom: 16 });
}

/* ========== MARKERS RENDERING ========== */
function createSavedPlacePin(place) {
  const icons = { home: { icon: 'fa-home', color: '#10b981' }, cafe: { icon: 'fa-coffee', color: '#f59e0b' }, restaurant: { icon: 'fa-utensils', color: '#ef4444' }, company: { icon: 'fa-building', color: '#3b82f6' }, school: { icon: 'fa-school', color: '#8b5cf6' }, other: { icon: 'fa-map-marker-alt', color: '#64748b' } };
  const conf = icons[place.type] || icons.other;
  const wrapper = document.createElement('div');
  wrapper.style.width = '30px'; wrapper.style.height = '30px'; wrapper.style.position = 'relative';
  wrapper.innerHTML = `<div class="custom-pin" style="width: 30px; height: 30px; background: ${conf.color}; border-color: ${conf.color};">${dkFaIcon(conf.icon, 'color: white;')}</div><div class="custom-pin-close" data-del-id="${place._id}" title="Xoá"><i class="fas fa-times"></i></div>`;
  wrapper.querySelector('.custom-pin-close').addEventListener('click', (e) => {
    e.stopPropagation();
    deleteSavedPlace(place.source, place._id);
  });
  return wrapper;
}
// Chi ve marker DOM cho diem DANG TRONG khung hinh (2026-12-01): truoc day
// moi lan zoom lai xoa + tao lai marker cho TOAN BO POI/bai bao ca nuoc
// (ca tram km ngoai khung hinh) nen zoom ra xa la lag tren dien thoai.
// Gio chi tao marker cho diem trong bounds (+ le 0.05 do), va re-render
// (debounce) khi pan/zoom xong de hien diem moi vao khung hinh.
function isInViewport(lat, lng){
  try{
    if (!map || typeof lat !== 'number' || typeof lng !== 'number') return false;
    const b = map.getBounds();
    const m = 0.05;
    return lat >= b.getSouth() - m && lat <= b.getNorth() + m && lng >= b.getWest() - m && lng <= b.getEast() + m;
  }catch(e){ return true; }
}
let markerRerenderTimer = null;
function scheduleMarkerRerender(){
  if (markerRerenderTimer) clearTimeout(markerRerenderTimer);
  markerRerenderTimer = setTimeout(() => {
    try{ renderCommunityPoisOnMap(); }catch(e){}
    try{ renderRestStopMarkers(); }catch(e){}
    try{ renderSavedPlacesOnMap(); }catch(e){}
    try{ renderReportsOnMap(); }catch(e){}
    try{ renderAvoidZonesOnMap(); }catch(e){}
  }, 200);
}
function renderSavedPlacesOnMap() {
  savedPlacesMarkers.forEach(m => m.remove());
  savedPlacesMarkers = [];
  const currentZoom = map ? map.getZoom() : 17;
  for (const key in allSavedPlaces) {
    const place = allSavedPlaces[key];
    const alwaysShow = ZOOM_CONFIG.savedPlaceAlwaysShow.includes(place.type);
    if (!alwaysShow && currentZoom < ZOOM_CONFIG.savedPlace) continue;
    if (!isInViewport(place.lat, place.lng)) continue;
    const el = createSavedPlacePin(place);
    const popup = new maplibregl.Popup({ offset: 25 }).setHTML(`<b>${escapeHtml((place.address || '').split(',')[0])}</b>`);
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([place.lng, place.lat]).setPopup(popup).addTo(map);
    savedPlacesMarkers.push(marker);
  }
}
window.openSavePlaceModal = function(lat, lng, addr) {
  tempPinLatLng = { lat, lng }; tempPinName = addr;
  document.getElementById('savePlaceAddress').textContent = addr;
  document.getElementById('savePlaceModal').classList.add('open');
};
window.openQuickPin = function() {
  if (!lastUserPos) return alert('Chưa lấy được vị trí GPS!');
  tempPinLatLng = { lat: lastUserPos.lat, lng: lastUserPos.lng };
  document.getElementById('savePlaceAddress').textContent = "Đang lấy địa chỉ...";
  document.getElementById('savePlaceModal').classList.add('open');
  apiReverseGeocode(lastUserPos.lat, lastUserPos.lng).then(raw => {
    tempPinName = raw ? raw.split(',').slice(0, 3).join(', ') : `Vị trí GPS (${lastUserPos.lat.toFixed(4)}, ${lastUserPos.lng.toFixed(4)})`;
    document.getElementById('savePlaceAddress').textContent = tempPinName;
  }).catch(() => { tempPinName = `Vị trí GPS`; document.getElementById('savePlaceAddress').textContent = tempPinName; });
};
window.closeSavePlaceModal = function() { document.getElementById('savePlaceModal').classList.remove('open'); };
window.submitSavePlace = async function(type) {
  if (!currentUser || !tempPinLatLng) return;
  closeSavePlaceModal();
  try {
    await addDoc(collection(fsdb, `users/${currentUser.uid}/savedPlaces`), { lat: tempPinLatLng.lat, lng: tempPinLatLng.lng, address: tempPinName, type, timestamp: Date.now() });
    showCustomToast('Đã ghim địa điểm!', 'success');
  } catch (e) { alert('Lỗi lưu địa điểm: ' + e.message); }
};
window.deleteSavedPlace = async function(source, id) {
  if (!confirm('Bạn có chắc muốn xoá ghim này?')) return;
  try { await deleteDoc(doc(fsdb, `users/${currentUser.uid}/savedPlaces/${id}`)); } catch(e) { alert('Lỗi xoá: ' + e.message); }
};
function renderRestStopMarkers() {
  restStopMarkers.forEach(m => m.remove());
  restStopMarkers = [];
  if (typeof dvLayers !== 'undefined' && dvLayers.rest === false) return; // [v175] Lop tram dung nghi da tat
  const z = map ? map.getZoom() : 17;
  if (z < ZOOM_CONFIG.restStop) return;
  allRestStops.forEach(poi => {
    if (!isInViewport(poi.lat, poi.lng)) return;
    if (restStopFilterActive && poi.tag !== 'rest_stop' && poi.tag !== 'gas_station') return;
    const el = document.createElement('div');
    el.style.width = '40px'; el.style.height = '40px';
    el.innerHTML = `<div class="community-poi-pin rest-stop-pin"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18 V7"/><path d="M3 13 H21 V18"/><path d="M3 13 a3 3 0 0 1 3-3 h7 a3 3 0 0 1 3 3"/><circle cx="7" cy="11.5" r="1"/></svg><div class="verified-badge"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6.5"/></svg></div></div>`;
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([poi.lng, poi.lat]).addTo(map);
    el.addEventListener('click', (ev) => { ev.stopPropagation(); openPoiDetail(poi.source, poi._id); });
    restStopMarkers.push(marker);
  });
}
// Tram thu phi (v86/v89): du lieu tinh tu OSM (map/toll_stations.json, 515 tram sau khi gom trung).
// v89: KHONG dung marker DOM nua — 515 marker DOM lam do web khi zoom (v86) va loc theo khung
// hinh van chua du (v88). Dua tram len lop ban do (GeoJSON source + symbol layer) de GPU ve,
// giong cach ban do nen ve: du lieu van o tren may (file JSON tren Cloudflare Pages), chi doi
// cach ve — ban do ve thay vi tao 515 cuc DOM. Bam vao icon tram mo popup ten + toa do.
const TOLL_SRC_ID = 'toll-stations-src';
const TOLL_ICON_LAYER = 'toll-stations-icon';
const TOLL_LABEL_LAYER = 'toll-stations-label';
let tollLayerClickBound = false;
async function loadTollStations() {
  if (allTollStations.length) { addTollStationLayer(); return; }
  try {
    const r = await fetch('toll_stations.json');
    const d = await r.json();
    allTollStations = (d.stations || []).filter(s => s && typeof s.lat === 'number' && typeof s.lng === 'number');
    addTollStationLayer();
  } catch (e) { console.warn('Toll stations:', e); }
}
function tollStationsGeoJSON() {
  return { type: 'FeatureCollection', features: allTollStations.map(st => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [st.lng, st.lat] }, properties: { name: st.name || 'Trạm thu phí (chưa có tên)', lat: st.lat, lng: st.lng } })) };
}
function makeTollStationIcon() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.beginPath(); ctx.arc(32, 32, 28, 0, Math.PI * 2);
  ctx.fillStyle = '#f59e0b'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('₫', 32, 34);
  return ctx.getImageData(0, 0, size, size);
}
function addTollStationLayer() {
  if (!map || !allTollStations.length) return;
  try {
    if (!map.getSource(TOLL_SRC_ID)) {
      map.addSource(TOLL_SRC_ID, { type: 'geojson', data: tollStationsGeoJSON() });
    } else {
      map.getSource(TOLL_SRC_ID).setData(tollStationsGeoJSON());
    }
    if (!map.hasImage('toll-station-icon')) {
      map.addImage('toll-station-icon', makeTollStationIcon(), { pixelRatio: 2 });
    }
    if (!map.getLayer(TOLL_ICON_LAYER)) {
      map.addLayer({ id: TOLL_ICON_LAYER, type: 'symbol', source: TOLL_SRC_ID, minzoom: ZOOM_CONFIG.tollStation, layout: { 'icon-image': 'toll-station-icon', 'icon-size': 1, 'icon-allow-overlap': true } });
    }
    if (!tollLayerClickBound) {
      tollLayerClickBound = true;
      map.on('click', TOLL_ICON_LAYER, (e) => {
        const f = e.features && e.features[0];
        if (!f) return;
        const p = f.properties || {};
        const coords = f.geometry && f.geometry.coordinates;
        if (!coords) return;
        new maplibregl.Popup({ offset: 18 })
          .setLngLat(coords)
          .setHTML(`<div style="font-weight:700">${escapeHtml(p.name || 'Trạm thu phí')}</div><div style="font-size:0.75rem;color:#666">Trạm thu phí · ${Number(p.lat).toFixed(5)}, ${Number(p.lng).toFixed(5)}</div><button onclick="openTollCalculator()" style="margin-top:8px;width:100%;padding:8px;border:0;border-radius:8px;background:#f59e0b;color:#fff;font-weight:800;cursor:pointer"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M5.5 9.5h.01M18.5 14.5h.01"/></svg> Tra cứu phí cao tốc</button>`)
          .addTo(map);
      });
    }
    if (!map.getLayer(TOLL_LABEL_LAYER)) {
      map.addLayer({ id: TOLL_LABEL_LAYER, type: 'symbol', source: TOLL_SRC_ID, minzoom: 15, layout: { 'text-field': ['get', 'name'], 'text-size': 11, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-allow-overlap': false }, paint: { 'text-color': '#92400e', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } });
    }
    if (typeof dvSyncLayerVis === 'function') dvSyncLayerVis('toll', TOLL_ICON_LAYER, TOLL_LABEL_LAYER); // [v175] Ap lai toggle lop
  } catch (e) { console.warn('Toll layer:', e); }
}

/* ========== DIA DIEM DU LICH BAT BUOC (v118, 2026-12-02) ==========
   Dataset 174 cho du lich ca nuoc (52 tinh, 3 mien) — map/mandatory_places.json.
   Hien pin tren ban do (lop GeoJSON + symbol, GPU ve, giong tram thu phi —
   KHONG dung marker DOM de tranh do web khi zoom). Bam pin mo popup ten +
   dia chi + mo ta ngan. AI doc dataset khi lap ke hoach / tra loi (xem
   aiBuildAppContext + aiMandatoryPlacesForCity).
   43 cho co toa do 'approx' (cho noi, con, dao, nui...) — pin van hien,
   can xac nhan lai toa do sau, khong chan code.
   ===================================================================== */
const MANDATORY_SRC_ID = 'mandatory-places-src';
const MANDATORY_ICON_LAYER = 'mandatory-places-icon';
const MANDATORY_LABEL_LAYER = 'mandatory-places-label';
let mandatoryLayerClickBound = false;
async function loadMandatoryPlaces() {
  if (allMandatoryPlaces.length) { addMandatoryPlacesLayer(); return; }
  try {
    const r = await fetch('mandatory_places.json');
    const d = await r.json();
    allMandatoryPlaces = (d.places || []).filter(p => p && typeof p.lat === 'number' && typeof p.lon === 'number');
    addMandatoryPlacesLayer();
  } catch (e) { console.warn('Mandatory places:', e); }
}
function mandatoryPlacesGeoJSON() {
  return { type: 'FeatureCollection', features: allMandatoryPlaces.map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { id: p.id || '', name: p.name, address: p.address || '', desc: p.desc || '', province: p.province || '', region: p.region || '' } })) };
}
function makeMandatoryPlaceIcon() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.beginPath(); ctx.arc(32, 32, 28, 0, Math.PI * 2);
  ctx.fillStyle = '#0d9488'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★', 32, 34);
  return ctx.getImageData(0, 0, size, size);
}
function addMandatoryPlacesLayer() {
  if (!map || !allMandatoryPlaces.length) return;
  try {
    if (!map.getSource(MANDATORY_SRC_ID)) {
      map.addSource(MANDATORY_SRC_ID, { type: 'geojson', data: mandatoryPlacesGeoJSON() });
    } else {
      map.getSource(MANDATORY_SRC_ID).setData(mandatoryPlacesGeoJSON());
    }
    if (!map.hasImage('mandatory-place-icon')) {
      map.addImage('mandatory-place-icon', makeMandatoryPlaceIcon(), { pixelRatio: 2 });
    }
    if (!map.getLayer(MANDATORY_ICON_LAYER)) {
      map.addLayer({ id: MANDATORY_ICON_LAYER, type: 'symbol', source: MANDATORY_SRC_ID, minzoom: ZOOM_CONFIG.mandatoryPlace, layout: { 'icon-image': 'mandatory-place-icon', 'icon-size': 1, 'icon-allow-overlap': true } });
    }
    if (!mandatoryLayerClickBound) {
      mandatoryLayerClickBound = true;
      map.on('click', MANDATORY_ICON_LAYER, (e) => {
        const f = e.features && e.features[0];
        if (!f) return;
        const p = f.properties || {};
        const coords = f.geometry && f.geometry.coordinates;
        if (!coords) return;
        openMandatoryPlaceDetail(p.id, p, coords);
      });
    }
    if (!map.getLayer(MANDATORY_LABEL_LAYER)) {
      map.addLayer({ id: MANDATORY_LABEL_LAYER, type: 'symbol', source: MANDATORY_SRC_ID, minzoom: ZOOM_CONFIG.mandatoryPlaceLabel, layout: { 'text-field': ['get', 'name'], 'text-size': 11, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-allow-overlap': false }, paint: { 'text-color': '#0f766e', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } });
    }
    if (typeof dvSyncLayerVis === 'function') dvSyncLayerVis('library', MANDATORY_ICON_LAYER, MANDATORY_LABEL_LAYER); // [v175] Ap lai toggle lop
  } catch (e) { console.warn('Mandatory layer:', e); }
}
/* ========== CHO / SIEU THI / CUA HANG TIEN LOI (market.js, du lieu tinh) ==========
   Du lieu tinh trong map/market.js (classic script, load TRUOC app.js nen
   window.DRIVEKIT_MARKETS co san dong bo): 2142 diem {name, lat, lng, kind,
   src, id}; kind = supermarket | market | convenience. Hien LUON tren ban
   do, khong nut bat/tat, khong vao tim kiem. Neu file chua load duoc (vd
   Pages chua deploy) thi bo qua em, khong loi. */
const MARKET_SRC_ID = 'markets-src';
const MARKET_ICON_LAYER = 'markets-icon';
const MARKET_LABEL_LAYER = 'markets-label';
const MARKET_KIND_CONFIG = {
  supermarket: { label: 'Siêu thị', color: '#10b981', icon: 'fa-shopping-cart', emoji: '🛒' },
  market: { label: 'Chợ', color: '#ef4444', icon: 'fa-store', emoji: '🛍️' },
  convenience: { label: 'Cửa hàng tiện lợi', color: '#0ea5e9', icon: 'fa-bag-shopping', emoji: '🏪' }
};
let marketLayerClickBound = false;
function loadMarkets() {
  if (allMarkets.length) { addMarketsLayer(); return; }
  const raw = (typeof window !== 'undefined' && Array.isArray(window.DRIVEKIT_MARKETS)) ? window.DRIVEKIT_MARKETS : [];
  allMarkets = raw.filter(p => p && typeof p.lat === 'number' && typeof p.lng === 'number' && p.name);
  if (allMarkets.length) addMarketsLayer();
}
function marketsGeoJSON() {
  return { type: 'FeatureCollection', features: allMarkets.map(p => {
    const kind = MARKET_KIND_CONFIG[p.kind] ? p.kind : 'supermarket';
    return { type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: { id: p.id || '', name: p.name, kind, icon: 'market-icon-' + kind } };
  }) };
}
// [v162] Icon SVG cho 3 loai cho — thay canvas+emoji (user yeu cau dung SVG
// cho net). Glyph trang ve bang SVG tren nen tron mau; nap bat dong bo qua
// map.loadImage (data URI) roi moi them layer icon.
const MARKET_SVG_GLYPHS = {
  // Xe day sieu thi: tay cam + gio hang + 2 banh.
  supermarket: '<path d="M13 14 L20 22" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none"/><path d="M20 22 L46 22 L42 38 L24 38 Z" fill="#fff"/><circle cx="27" cy="44" r="3.5" fill="#fff"/><circle cx="39" cy="44" r="3.5" fill="#fff"/>',
  // Cua hang: mai hien + than nha + cua (cua dung mau nen de tao khoet).
  market: '<path d="M15 20 L49 20 L45 28 L19 28 Z" fill="#fff"/><rect x="20" y="28" width="24" height="18" fill="#fff"/><rect x="29" y="36" width="6" height="10" fill="{COLOR}"/>',
  // Tui mua sam: quai vong + than tui.
  convenience: '<path d="M26 24 v-3 a6 6 0 0 1 12 0 v3" fill="none" stroke="#fff" stroke-width="3"/><path d="M20 24 h24 l-2.5 22 h-19 z" fill="#fff"/>'
};
function marketSvgDataUri(kind) {
  const conf = MARKET_KIND_CONFIG[kind] || MARKET_KIND_CONFIG.supermarket;
  const glyph = (MARKET_SVG_GLYPHS[kind] || MARKET_SVG_GLYPHS.supermarket).replaceAll('{COLOR}', conf.color);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="' + conf.color + '" stroke="#ffffff" stroke-width="4"/>' + glyph + '</svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
function loadMarketSvgIcons() {
  // Nap ca 3 icon SVG vao map. Resolve khi xong (ke ca khi loi — layer van
  // them duoc, chi la pin tam khong co icon cho den khi nap lai).
  const kinds = Object.keys(MARKET_KIND_CONFIG);
  return Promise.all(kinds.map(kind => new Promise(resolve => {
    const name = 'market-icon-' + kind;
    if (map.hasImage(name)) return resolve(true);
    try {
      map.loadImage(marketSvgDataUri(kind), (err, img) => {
        if (!err && img) { try { map.addImage(name, img, { pixelRatio: 2 }); } catch (e) {} }
        resolve(!err && !!img);
      });
    } catch (e) { resolve(false); }
  })));
}
function addMarketsLayer() {
  if (!map || !allMarkets.length) return;
  try {
    if (!map.getSource(MARKET_SRC_ID)) {
      map.addSource(MARKET_SRC_ID, { type: 'geojson', data: marketsGeoJSON() });
    } else {
      map.getSource(MARKET_SRC_ID).setData(marketsGeoJSON());
    }
    // Nap icon SVG truoc roi moi them layer icon (de pin khong mat icon).
    loadMarketSvgIcons().then(() => {
      if (!map.getLayer(MARKET_ICON_LAYER)) {
        try { map.addLayer({ id: MARKET_ICON_LAYER, type: 'symbol', source: MARKET_SRC_ID, minzoom: ZOOM_CONFIG.market, layout: { 'icon-image': ['get', 'icon'], 'icon-size': 1, 'icon-allow-overlap': true } }); } catch (e) {}
      }
      if (typeof dvSyncLayerVis === 'function') dvSyncLayerVis('markets', MARKET_ICON_LAYER, MARKET_LABEL_LAYER); // [v175] Ap lai toggle lop
    });
    if (!marketLayerClickBound) {
      marketLayerClickBound = true;
      map.on('click', MARKET_ICON_LAYER, (e) => {
        const f = e.features && e.features[0];
        if (!f) return;
        const p = f.properties || {};
        const coords = f.geometry && f.geometry.coordinates;
        if (!coords) return;
        openMarketDetail(p, coords);
      });
    }
    if (!map.getLayer(MARKET_LABEL_LAYER)) {
      map.addLayer({ id: MARKET_LABEL_LAYER, type: 'symbol', source: MARKET_SRC_ID, minzoom: ZOOM_CONFIG.marketLabel, layout: { 'text-field': ['get', 'name'], 'text-size': 11, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-allow-overlap': false }, paint: { 'text-color': '#334155', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } });
    }
  } catch (e) { console.warn('Market layer:', e); }
}
/* [v160] Bam pin cho/sieu thi/cua hang tien loi -> bottom sheet (tai dung
   poiDetailSheet + nut "Di toi dia diem nay" nhu thu vien dia diem). */
window.openMarketDetail = function(props, coords) {
  const conf = MARKET_KIND_CONFIG[props.kind] || MARKET_KIND_CONFIG.supermarket;
  const lng = coords[0], lat = coords[1];
  currentDetailPoi = { lat, lng, name: props.name || '' };
  const content = document.getElementById('poiDetailContent');
  content.innerHTML = `
    <div class="poi-detail-header">
      <div class="poi-detail-icon" style="background: linear-gradient(135deg, ${conf.color}, ${conf.color}dd);">${dkFaIcon(conf.icon)}</div>
      <div class="poi-detail-header-text">
        <div class="poi-detail-name">${escapeHtml(props.name || '')}</div>
        <span class="poi-detail-tag-badge" style="background:${conf.color};">${dkFaIcon(conf.icon)} ${conf.label}</span>
      </div>
    </div>
    <div class="poi-detail-coords">
      <svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>
      <div class="poi-detail-coords-text">${lat.toFixed(6)}, ${lng.toFixed(6)}</div>
      <button onclick="copyPoiCoords()" style="background:transparent; color:var(--primary); font-size:1.1rem; padding:4px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15 H4 a2 2 0 0 1-2-2 V4 a2 2 0 0 1 2-2 h9 a2 2 0 0 1 2 2 v1"/></svg></button>
    </div>
    <div class="poi-detail-actions">
      <button class="poi-detail-btn primary" onclick="goToPoiFromDetail()"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L19 21 L12 17 L5 21 Z"/></svg> Đi tới địa điểm này</button>
    </div>`;
  document.getElementById('poiDetailSheet').classList.add('open');
  if (typeof touchMarker !== 'undefined' && touchMarker) touchMarker.remove();
};
// Tim dia diem bat buoc gan 1 diem (dung cho AI): tra ve [{p, d}] sap theo km (d = met).
function mandatoryPlacesNear(lat, lon, maxKm, maxN){
  if (!allMandatoryPlaces.length || lat == null || lon == null) return [];
  const out = [];
  for (const p of allMandatoryPlaces){
    const d = (typeof calcDist === 'function') ? calcDist(lat, lon, p.lat, p.lon) : 999999;
    if (d <= maxKm * 1000) out.push({ p, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, maxN || 8);
}
// Cho / sieu thi gan 1 diem (dung cho AI): tra ve [{p, d}] sap theo km (d = met).
// Giong mandatoryPlacesNear nhung cho/sieu thi dung p.lng (khong phai p.lon).
function marketsNear(lat, lon, maxKm, maxN){
  if (!allMarkets.length || lat == null || lon == null) return [];
  const out = [];
  for (const p of allMarkets){
    const d = (typeof calcDist === 'function') ? calcDist(lat, lon, p.lat, p.lng) : 999999;
    if (d <= maxKm * 1000) out.push({ p, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, maxN || 5);
}
// Thanh pho du lich -> tinh (chi can khi ten thanh pho khac ten tinh, vd Da Lat o Lam Dong,
// Hue o Thua Thien Hue). Dung de AI tim dung cho cua thanh pho do, tranh nham ten duong
// (vd 'Nguyen Hue' o Sai Gon khong phai Hue) va khong sot cho (vd Langbiang o Da Lat).
const MANDATORY_CITY_PROVINCE = {
  'da lat': 'Lâm Đồng', 'hue': 'Thừa Thiên Huế', 'nha trang': 'Khánh Hòa',
  'hoi an': 'Quảng Nam', 'sa pa': 'Lào Cai', 'ha long': 'Quảng Ninh',
  'cat ba': 'Hải Phòng', 'moc chau': 'Sơn La', 'mu cang chai': 'Yên Bái',
  'phong nha': 'Quảng Bình', 'dong hoi': 'Quảng Bình', 'sam son': 'Thanh Hóa',
  'cua lo': 'Nghệ An', 'thien cam': 'Hà Tĩnh', 'ly son': 'Quảng Ngãi',
  'quy nhon': 'Bình Định', 'tuy hoa': 'Phú Yên', 'phan thiet': 'Bình Thuận',
  'mui ne': 'Bình Thuận', 'phan rang': 'Ninh Thuận', 'buon ma thuot': 'Đắk Lắk',
  'pleiku': 'Gia Lai', 'mang den': 'Kon Tum', 'tam dao': 'Vĩnh Phúc',
  'mai chau': 'Hòa Bình', 'trang an': 'Ninh Bình', 'vung tau': 'Bà Rịa - Vũng Tàu',
  'chau doc': 'An Giang', 'sa dec': 'Đồng Tháp', 'ben tre': 'Bến Tre', 'my tho': 'Tiền Giang'
};
// Tim dia diem bat buoc theo ten thanh pho / tinh (dung khi AI lap ke hoach).
function mandatoryPlacesForCity(city){
  if (!city || !allMandatoryPlaces.length) return [];
  // 'Đ/đ' la chu cai rieng (khong phai dau), tollNormalize xoa no thanh khoang
  // trang nen phai doi sang 'd' truoc khi chuan hoa (vd 'Đà Lạt' -> 'da lat').
  const norm = (s) => {
    const pre = String(s || '').replace(/[Đđ]/g, 'd');
    return (typeof tollNormalize === 'function') ? tollNormalize(pre) : pre.toLowerCase();
  };
  const c = norm(city);
  if (c.length < 2) return [];
  const prov = MANDATORY_CITY_PROVINCE[c];
  let hits;
  if (prov){
    const tp = norm(prov);
    hits = allMandatoryPlaces.filter(p => norm(p.province) === tp);
  } else {
    hits = allMandatoryPlaces.filter(p => norm(p.province) === c || norm(p.name).indexOf(c) !== -1 || norm(p.address).indexOf(c) !== -1);
  }
  return hits.slice(0, 10);
}
/* [v154] AI doc du lieu: tim dia diem trong thu vien theo ten (hoac ten goi khac)
   xuat hien trong cau hoi — de AI tra loi bang du lieu that thay vi doan.
   Bo dau + bo khoang trang nen 'sapa', 'kinhthanh' deu bat duoc. */
function mandatoryPlacesByName(text) {
  if (!text || !allMandatoryPlaces.length) return [];
  const q = normalizeVi(text);
  const qNoSpace = q.replace(/\s+/g, '');
  const hits = [];
  for (const p of allMandatoryPlaces) {
    const names = [p.name, ...((p.aliases || []))];
    for (const n of names) {
      const nn = normalizeVi(n);
      if (nn.length < 4) continue;
      const nnNoSpace = nn.replace(/\s+/g, '');
      if (q.includes(nn) || qNoSpace.includes(nnNoSpace)) { hits.push(p); break; }
    }
    if (hits.length >= 3) break;
  }
  return hits;
}
/* [v161] AI doc du lieu: tim cho/sieu thi/cua hang tien loi theo ten xuat hien
   trong cau hoi — giong mandatoryPlacesByName (bo dau + bo khoang trang). */
function marketsByName(text) {
  if (!text || !allMarkets.length) return [];
  const q = normalizeVi(text);
  const qNoSpace = q.replace(/\s+/g, '');
  const hits = [];
  for (const p of allMarkets) {
    const nn = normalizeVi(p.name || '');
    if (nn.length < 4) continue;
    const nnNoSpace = nn.replace(/\s+/g, '');
    if (q.includes(nn) || qNoSpace.includes(nnNoSpace)) hits.push(p);
    if (hits.length >= 3) break;
  }
  return hits;
}

/* ========== DICH VU LAI XE TU OVERTURE (v164) ==========
   Du lieu: map/overture_driver.js (92580 diem, window.DRIVEKIT_OVERTURE_DRIVER)
   — 1 chuoi duy nhat, moi dong "ten<TAB>lat_x100000<TAB>lng_x100000<TAB>ma_loai",
   ma loai 1 ky tu (g/a/h/p/k/r/w/o/f/t/e). Lam theo dung mau cho/sieu thi
   v160/v161/v162: hien LUON tren ban do (khong nut bat/tat), vao search + AI.
   Ten da chuan hoa truoc khi load (_nn/_nnNoSpace) vi 92k diem ma normalize
   moi lan go se cham. Thieu data thi bo qua em, khong loi. */
const DRIVER_SRC_ID = 'driver-src';
const DRIVER_ICON_LAYER = 'driver-icon';
const DRIVER_LABEL_LAYER = 'driver-label';
// Ma 1 ky tu trong file data -> kind day du.
const DRIVER_KIND_BY_CODE = { g: 'gas', a: 'atm', h: 'hospital', p: 'pharmacy', k: 'parking', r: 'repair', w: 'carwash', o: 'police', f: 'fire', t: 'restroom', e: 'rental' };
const DRIVER_KIND_CONFIG = {
  gas: { label: 'Cây xăng', color: '#f59e0b', icon: 'fa-gas-pump', aliases: ['trạm xăng', 'đổ xăng', 'xăng dầu', 'xăng', 'cây xăn'] },
  atm: { label: 'ATM', color: '#8b5cf6', icon: 'fa-credit-card', aliases: ['rút tiền', 'cây atm'] },
  hospital: { label: 'Bệnh viện', color: '#ef4444', icon: 'fa-hospital', aliases: ['khám bệnh', 'cấp cứu'] },
  pharmacy: { label: 'Nhà thuốc', color: '#10b981', icon: 'fa-pills', aliases: ['hiệu thuốc', 'mua thuốc', 'quầy thuốc'] },
  parking: { label: 'Bãi đỗ xe', color: '#3b82f6', icon: 'fa-parking', aliases: ['bãi đỗ', 'giữ xe', 'đỗ xe'] },
  repair: { label: 'Sửa xe', color: '#f97316', icon: 'fa-wrench', aliases: ['sửa chữa', 'bảo dưỡng xe', 'thay lốp', 'vá xe', 'gara'] },
  carwash: { label: 'Rửa xe', color: '#06b6d4', icon: 'fa-tint', aliases: [] },
  police: { label: 'Công an', color: '#1e40af', icon: 'fa-shield', aliases: ['đồn công an', 'cảnh sát'] },
  fire: { label: 'Cứu hỏa', color: '#dc2626', icon: 'fa-fire-extinguisher', aliases: ['cứu hỏa', 'phòng cháy'] },
  restroom: { label: 'Nhà vệ sinh', color: '#64748b', icon: 'fa-restroom', aliases: ['nhà vệ sinh', 'wc', 'toilet'] },
  rental: { label: 'Thuê xe', color: '#a855f7', icon: 'fa-car', aliases: [] }
};
// Nhan loai + tu khoa phu da chuan hoa (tinh 1 lan, dung cho search).
const DRIVER_KIND_KEYS = {};
try {
  for (const k of Object.keys(DRIVER_KIND_CONFIG)) {
    const conf = DRIVER_KIND_CONFIG[k];
    const keys = [conf.label].concat(conf.aliases || []).map(s => {
      const n = (typeof normalizeVi === 'function') ? normalizeVi(s) : String(s).toLowerCase();
      return { n, ns: n.replace(/\s+/g, '') };
    });
    DRIVER_KIND_KEYS[k] = keys;
  }
} catch (e) {}
let driverLayerClickBound = false;
function loadDriverServices() {
  if (allDriverServices.length) { addDriverServicesLayer(); return; }
  const raw = (typeof window !== 'undefined' && typeof window.DRIVEKIT_OVERTURE_DRIVER === 'string') ? window.DRIVEKIT_OVERTURE_DRIVER : '';
  if (!raw) return;
  const list = [];
  const lines = raw.split('\n');
  for (const ln of lines) {
    if (!ln) continue;
    const parts = ln.split('\t');
    if (parts.length < 4) continue;
    const kind = DRIVER_KIND_BY_CODE[parts[3]] || null;
    if (!kind) continue;
    const lat = parseInt(parts[1], 10) / 100000;
    const lng = parseInt(parts[2], 10) / 100000;
    if (!parts[0] || !isFinite(lat) || !isFinite(lng)) continue;
    const name = parts[0];
    // Chuan hoa truoc de search/AI khong phai normalize 92k diem moi lan.
    let nn = '', nnNoSpace = '';
    try { nn = (typeof normalizeVi === 'function') ? normalizeVi(name) : name.toLowerCase(); nnNoSpace = nn.replace(/\s+/g, ''); } catch (e) { nn = name.toLowerCase(); nnNoSpace = nn.replace(/\s+/g, ''); }
    list.push({ name, lat, lng, kind, _nn: nn, _nnNoSpace: nnNoSpace });
  }
  allDriverServices = list;
  if (allDriverServices.length) addDriverServicesLayer();
}
function driverServicesGeoJSON() {
  return { type: 'FeatureCollection', features: allDriverServices.map(p => {
    const kind = DRIVER_KIND_CONFIG[p.kind] ? p.kind : 'gas';
    return { type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: { name: p.name, kind, icon: 'driver-icon-' + kind } };
  }) };
}
// [v164] Icon SVG cho 11 loai dich vu lai xe — giong MARKET_SVG_GLYPHS:
// glyph trang ve bang SVG tren nen tron mau; nap bat dong bo qua map.loadImage.
const DRIVER_SVG_GLYPHS = {
  // Cay xang: than tram + man hinh + voi bom.
  gas: '<rect x="21" y="12" width="16" height="32" rx="2" fill="#fff"/><rect x="25" y="17" width="8" height="6" fill="{COLOR}"/><path d="M37 20 v12 a6 6 0 0 1 -6 6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>',
  // ATM: may rut tien + man hinh + khe the.
  atm: '<rect x="16" y="14" width="32" height="36" rx="3" fill="#fff"/><rect x="21" y="20" width="22" height="8" fill="{COLOR}"/><rect x="21" y="33" width="14" height="4" fill="{COLOR}"/><rect x="38" y="33" width="5" height="4" fill="{COLOR}"/>',
  // Benh vien: dau cong.
  hospital: '<path d="M27 14 h10 v13 h13 v10 h-13 v13 h-10 v-13 h-13 v-10 h13 z" fill="#fff"/>',
  // Nha thuoc: vong tron trang + dau cong mau nen.
  pharmacy: '<circle cx="32" cy="32" r="17" fill="#fff"/><path d="M28 23 h8 v9 h9 v8 h-9 v9 h-8 v-9 h-9 v-8 h9 z" fill="{COLOR}"/>',
  // Bai do xe: chu P.
  parking: '<text x="32" y="44" font-size="32" font-weight="bold" fill="#fff" text-anchor="middle" font-family="Arial, sans-serif">P</text>',
  // Sua xe: co le mo + tay cam.
  repair: '<circle cx="42" cy="19" r="10" fill="#fff"/><circle cx="42" cy="19" r="4" fill="{COLOR}"/><path d="M36 25 L22 41" stroke="#fff" stroke-width="7" stroke-linecap="round"/>',
  // Rua xe: giot nuoc.
  carwash: '<path d="M32 12 C32 12 18 30 18 38 a14 14 0 0 0 28 0 C46 30 32 12 32 12 Z" fill="#fff"/>',
  // Cong an: khien + tam giac giua.
  police: '<path d="M32 12 L48 18 V32 C48 42 40 48 32 52 C24 48 16 42 16 32 V18 Z" fill="#fff"/><path d="M32 22 L38 26 V32 C38 36 35 39 32 41 C29 39 26 36 26 32 V26 Z" fill="{COLOR}"/>',
  // Cuu hoa: ngon lua.
  fire: '<path d="M32 12 C36 20 44 24 44 34 a12 12 0 0 1 -24 0 C20 26 26 22 26 16 C28 18 30 18 32 12 Z" fill="#fff"/>',
  // Nha ve sinh: hinh nguoi.
  restroom: '<circle cx="32" cy="19" r="6" fill="#fff"/><path d="M24 29 h16 l2 19 h-6 l-2 -12 h-4 l-2 12 h-6 z" fill="#fff"/>',
  // Thue xe: xe o to nhin ngang.
  rental: '<path d="M14 34 L19 25 a4 4 0 0 1 4 -3 h18 a4 4 0 0 1 4 3 l5 9 v7 h-7 v-3 h-22 v3 h-7 z" fill="#fff"/><circle cx="23" cy="42" r="3.5" fill="#fff"/><circle cx="41" cy="42" r="3.5" fill="#fff"/>'
};
function driverSvgDataUri(kind) {
  const conf = DRIVER_KIND_CONFIG[kind] || DRIVER_KIND_CONFIG.gas;
  const glyph = (DRIVER_SVG_GLYPHS[kind] || DRIVER_SVG_GLYPHS.gas).replaceAll('{COLOR}', conf.color);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="' + conf.color + '" stroke="#ffffff" stroke-width="4"/>' + glyph + '</svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
function loadDriverSvgIcons() {
  // Nap ca 11 icon SVG vao map. Resolve khi xong (ke ca khi loi — layer van
  // them duoc, chi la pin tam khong co icon cho den khi nap lai).
  const kinds = Object.keys(DRIVER_KIND_CONFIG);
  return Promise.all(kinds.map(kind => new Promise(resolve => {
    const name = 'driver-icon-' + kind;
    if (map.hasImage(name)) return resolve(true);
    try {
      map.loadImage(driverSvgDataUri(kind), (err, img) => {
        if (!err && img) { try { map.addImage(name, img, { pixelRatio: 2 }); } catch (e) {} }
        resolve(!err && !!img);
      });
    } catch (e) { resolve(false); }
  })));
}
function addDriverServicesLayer() {
  if (!map || !allDriverServices.length) return;
  try {
    if (!map.getSource(DRIVER_SRC_ID)) {
      map.addSource(DRIVER_SRC_ID, { type: 'geojson', data: driverServicesGeoJSON() });
    } else {
      map.getSource(DRIVER_SRC_ID).setData(driverServicesGeoJSON());
    }
    // Nap icon SVG truoc roi moi them layer icon (de pin khong mat icon).
    loadDriverSvgIcons().then(() => {
      if (!map.getLayer(DRIVER_ICON_LAYER)) {
        try { map.addLayer({ id: DRIVER_ICON_LAYER, type: 'symbol', source: DRIVER_SRC_ID, minzoom: ZOOM_CONFIG.driverService, layout: { 'icon-image': ['get', 'icon'], 'icon-size': 1, 'icon-allow-overlap': true } }); } catch (e) {}
      }
    });
    if (!driverLayerClickBound) {
      driverLayerClickBound = true;
      map.on('click', DRIVER_ICON_LAYER, (e) => {
        const f = e.features && e.features[0];
        if (!f) return;
        const p = f.properties || {};
        const coords = f.geometry && f.geometry.coordinates;
        if (!coords) return;
        openDriverDetail(p, coords);
      });
    }
    if (!map.getLayer(DRIVER_LABEL_LAYER)) {
      map.addLayer({ id: DRIVER_LABEL_LAYER, type: 'symbol', source: DRIVER_SRC_ID, minzoom: ZOOM_CONFIG.driverServiceLabel, layout: { 'text-field': ['get', 'name'], 'text-size': 11, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-allow-overlap': false }, paint: { 'text-color': '#334155', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } });
    }
  } catch (e) { console.warn('Driver layer:', e); }
}
/* [v164] Bam pin dich vu lai xe -> bottom sheet (tai dung poiDetailSheet +
   nut "Di toi dia diem nay" nhu cho/sieu thi). */
window.openDriverDetail = function(props, coords) {
  const conf = DRIVER_KIND_CONFIG[props.kind] || DRIVER_KIND_CONFIG.gas;
  const lng = coords[0], lat = coords[1];
  currentDetailPoi = { lat, lng, name: props.name || '' };
  const content = document.getElementById('poiDetailContent');
  content.innerHTML = `
    <div class="poi-detail-header">
      <div class="poi-detail-icon" style="background: linear-gradient(135deg, ${conf.color}, ${conf.color}dd);">${dkFaIcon(conf.icon)}</div>
      <div class="poi-detail-header-text">
        <div class="poi-detail-name">${escapeHtml(props.name || '')}</div>
        <span class="poi-detail-tag-badge" style="background:${conf.color};">${dkFaIcon(conf.icon)} ${conf.label}</span>
      </div>
    </div>
    <div class="poi-detail-coords">
      <svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>
      <div class="poi-detail-coords-text">${lat.toFixed(6)}, ${lng.toFixed(6)}</div>
      <button onclick="copyPoiCoords()" style="background:transparent; color:var(--primary); font-size:1.1rem; padding:4px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15 H4 a2 2 0 0 1-2-2 V4 a2 2 0 0 1 2-2 h9 a2 2 0 0 1 2 2 v1"/></svg></button>
    </div>
    <div class="poi-detail-actions">
      <button class="poi-detail-btn primary" onclick="goToPoiFromDetail()"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L19 21 L12 17 L5 21 Z"/></svg> Đi tới địa điểm này</button>
    </div>`;
  document.getElementById('poiDetailSheet').classList.add('open');
  if (typeof touchMarker !== 'undefined' && touchMarker) touchMarker.remove();
};
// Dich vu lai xe gan 1 diem (dung cho AI): tra ve [{p, d}] sap theo km (d = met).
// Giong marketsNear nhung co loc bbox truoc khi tinh khoang cach (92k diem).
function driverServicesNear(lat, lon, maxKm, maxN){
  if (!allDriverServices.length || lat == null || lon == null) return [];
  const out = [];
  const maxDeg = maxKm / 111 + 0.01;
  for (const p of allDriverServices){
    if (Math.abs(p.lat - lat) > maxDeg || Math.abs(p.lng - lon) > maxDeg) continue;
    const d = (typeof calcDist === 'function') ? calcDist(lat, lon, p.lat, p.lng) : 999999;
    if (d <= maxKm * 1000) out.push({ p, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, maxN || 5);
}
/* [v164] AI doc du lieu: tim dich vu lai xe theo ten xuat hien trong cau hoi —
   giong marketsByName (dung ten da chuan hoa truoc _nn/_nnNoSpace). */
function driverServicesByName(text) {
  if (!text || !allDriverServices.length) return [];
  const q = normalizeVi(text);
  const qNoSpace = q.replace(/\s+/g, '');
  const hits = [];
  for (const p of allDriverServices) {
    const nn = p._nn || '';
    if (nn.length < 4) continue;
    const nnNoSpace = p._nnNoSpace || '';
    if (q.includes(nn) || qNoSpace.includes(nnNoSpace)) hits.push(p);
    if (hits.length >= 3) break;
  }
  return hits;
}

/* ========== GIA PHI CAO TOC TU GAS + GOOGLE SHEET (2026-12-01) ==========
   Nguon gia: GAS exec (Sheet 'Gia', 127 dong da duyet) — KHONG hard-code gia
   trong app.js, sua gia chi can sua Sheet, app tu doc lai (cache 24h).
   DU LIEU CHI CO GIA TOAN TUYEN / CAP VAO-RA (vd Km6 <-> Km237), KHONG co
   gia tung tram le. Vi vay app KHONG tu cong tien tung tram: chi hien gia
   khi ca 2 dau cua 1 cap trong bang deu la tram tren tuyen dang chon, hoac
   khi ten tuyen trong buoc chi duong khop ten tuyen trong bang (gia toan
   tuyen). Khong khop thi hien "chua co gia" + nut tra cuu, khong bia gia.
   Nhom phi 1-5 (theo tram thu phi): N1 xe con <12 cho / tai <2 tan;
   N2 12-30 cho / tai 2-4 tan; N3 >30 cho / tai 4-10 tan;
   N4 tai 10-18 tan / container 20ft; N5 tai >18 tan / container 40ft.
   App chi biet so cho (xe con) / loai xe (xe buyt) — xe tai khong co khoi
   luong trong app nen khong tu xep nhom duoc, de user chon trong bang tra cuu.
   ===================================================================== */
const TOLL_GAS_URL = 'https://script.google.com/macros/s/AKfycby9NHo4OXVriTIFxW3IfHbyzpiNn-q_JlmtvEV_C6QzSl7snO2l6xZQYSZ2Bvs0-EdU/exec';
const TOLL_PRICE_CACHE_KEY = 'drivekit_toll_prices_v1';
const TOLL_PRICE_CACHE_MS = 24 * 60 * 60 * 1000;
let tollPricesCache = null;
let tollPricesPromise = null;
function tollNormalize(s){
  try{
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }catch(e){ return String(s || '').toLowerCase(); }
}
async function loadTollPrices(){
  if (tollPricesCache && tollPricesCache.length) return tollPricesCache;
  if (tollPricesPromise) return tollPricesPromise;
  tollPricesPromise = (async () => {
    try{
      const raw = localStorage.getItem(TOLL_PRICE_CACHE_KEY);
      if (raw){
        const saved = JSON.parse(raw);
        if (saved && Array.isArray(saved.data) && saved.data.length && Date.now() - saved.at < TOLL_PRICE_CACHE_MS){
          tollPricesCache = saved.data;
          return tollPricesCache;
        }
      }
    }catch(e){}
    try{
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 10000);
      let r;
      try{ r = await fetch(TOLL_GAS_URL, { signal: ctrl.signal }); }
      finally{ clearTimeout(timer); }
      const d = await r.json();
      if (!Array.isArray(d) || !d.length) throw new Error('empty');
      tollPricesCache = d;
      try{ localStorage.setItem(TOLL_PRICE_CACHE_KEY, JSON.stringify({ at: Date.now(), data: d })); }catch(e){}
      return tollPricesCache;
    }catch(e){
      try{
        const raw = localStorage.getItem(TOLL_PRICE_CACHE_KEY);
        if (raw){
          const saved = JSON.parse(raw);
          if (saved && Array.isArray(saved.data) && saved.data.length){ tollPricesCache = saved.data; return tollPricesCache; }
        }
      }catch(e2){}
      tollPricesCache = [];
      return tollPricesCache;
    }
  })();
  return tollPricesPromise;
}
// [v147] Xep nhom phi theo dung bang AI maps (5 nhom):
// - Xe buyt: buyt cong cong → N1; con lai theo so ghe (31+ → N3, 12–30 → N2, <12 → N1).
// - Xe tai: theo can nang that (tan) + container (<40 feet → N4, ≥40 feet → N5); lay nhom cao hon neu ca 2 co.
//   Chua nhap can nang + khong co container → tra null (hien nut nhap can nang).
// - O to: sua nguong Nhom 3 tu 30 → 31 ghe (AI maps: Nhom 2 la 12–30 ghe, Nhom 3 tu 31 ghe).
function tollGroupForCurrentVehicle(){
  try{
    const mode = (typeof currentVehicleMode !== 'undefined' && currentVehicleMode) || 'driving';
    if (mode === 'motorcycle' || mode === 'walking' || mode === 'bicycle') return { group: 0, label: 'Xe máy / đi bộ / xe đạp — không mất phí cao tốc' };
    if (mode === 'bus'){
      if (typeof currentBusType !== 'undefined' && currentBusType === 'public') return { group: 1, label: 'Xe buýt công cộng — Nhóm 1' };
      const seats = (typeof currentBusSeats !== 'undefined' && currentBusSeats) || 30;
      if (seats >= 31) return { group: 3, label: 'Xe buýt ' + seats + ' chỗ — Nhóm 3' };
      if (seats >= 12) return { group: 2, label: 'Xe buýt ' + seats + ' chỗ — Nhóm 2' };
      return { group: 1, label: 'Xe buýt ' + seats + ' chỗ — Nhóm 1' };
    }
    if (mode === 'truck'){
      const w = parseFloat(userVehicleSpecs.truckWeight);
      let gW = null;
      if (isFinite(w) && w > 0){
        if (w >= 18) gW = 5;
        else if (w >= 10) gW = 4;
        else if (w >= 4) gW = 3;
        else if (w >= 2) gW = 2;
        else gW = 1;
      }
      let gC = null;
      const cont = userVehicleSpecs.container;
      if (cont === 'under40') gC = 4;
      else if (cont === 'from40') gC = 5;
      const g = Math.max(gW || 0, gC || 0);
      if (g){
        const parts = [];
        if (isFinite(w) && w > 0) parts.push(w + ' tấn');
        if (cont === 'under40') parts.push('container <40 feet');
        else if (cont === 'from40') parts.push('container ≥40 feet');
        return { group: g, label: 'Xe tải' + (parts.length ? ' (' + parts.join(', ') + ')' : '') + ' — Nhóm ' + g };
      }
      return { group: null, label: 'Xe tải — chưa rõ nhóm (nhập cân nặng xe để tự tính phí)' };
    }
    const seats = (typeof currentCarSeats !== 'undefined' && currentCarSeats) || (typeof userVehicleSpecs !== 'undefined' && userVehicleSpecs.seats) || 5;
    if (seats >= 31) return { group: 3, label: 'Ô tô ' + seats + ' chỗ — Nhóm 3' };
    if (seats >= 12) return { group: 2, label: 'Ô tô ' + seats + ' chỗ — Nhóm 2' };
    return { group: 1, label: 'Ô tô ' + seats + ' chỗ — Nhóm 1' };
  }catch(e){ return { group: 1, label: 'Nhóm 1' }; }
}
function tollPriceFor(item, group){
  if (!item || !group) return null;
  const p = item.prices ? item.prices[group - 1] : (item.price !== undefined ? item.price : null);
  return (typeof p === 'number' && isFinite(p)) ? p : null;
}
function tollFormatVND(n){ try{ return Number(n).toLocaleString('vi-VN') + 'đ'; }catch(e){ return String(n) + 'đ'; } }
function tollStationsNearCoords(coordsLatLng, radiusM){
  const out = [];
  try{
    if (!coordsLatLng || coordsLatLng.length < 2 || !allTollStations.length) return out;
    const radius = radiusM || 300;
    for (const st of allTollStations){
      if (distToPolyline(st.lat, st.lng, coordsLatLng, radius) <= radius) out.push(st);
    }
  }catch(e){}
  return out;
}
// Khoang cach ngan nhat tu 1 diem toi tuyen (polyline [lat,lng]). Dung
// bounding box de bo qua nhanh cac diem tuyen o xa (tuyen dai co hang chuc
// nghin diem). Tra ve Infinity neu khong co diem nao trong ban kinh.
// [v129] Sua loi lay mau thua (truoc day chi lay toi da 300 diem tuyen nen
// tuyen dai nhu Ha Noi bi thua, tram ngay canh duong van bi bo sot.
function distToPolyline(lat, lng, coords, radiusM){
  let best = Infinity;
  try{
    if (!coords || coords.length < 2) return best;
    const r = radiusM || 300;
    const latR = (r * 1.5) / 111000;
    const lngR = (r * 1.5) / (111000 * Math.cos(lat * Math.PI / 180));
    for (let i = 0; i < coords.length; i++){
      const p = coords[i];
      if (p[0] < lat - latR || p[0] > lat + latR) continue;
      if (p[1] < lng - lngR || p[1] > lng + lngR) continue;
      const d = calcDist(lat, lng, p[0], p[1]);
      if (d < best) best = d;
      if (best <= 10) break;
    }
  }catch(e){}
  return best;
}
// Tram dung nghi gan tuyen (giong tollStationsNearCoords, ban kinh mac dinh
// 2 km vi tram dung nghi nam canh duong chu khong ngay tren duong).
function restStopsNearCoords(coordsLatLng, radiusM){
  const out = [];
  try{
    if (!coordsLatLng || coordsLatLng.length < 2 || !allRestStops.length) return out;
    const radius = radiusM || 2000;
    for (const st of allRestStops){
      if (typeof st.lat !== 'number' || typeof st.lng !== 'number') continue;
      if (distToPolyline(st.lat, st.lng, coordsLatLng, radius) <= radius) out.push(st);
    }
  }catch(e){}
  return out;
}
// Tra gia cho 1 tuyen: coords [lat,lng], routeText = ten diem + buoc chi duong.
// pairs: ca 2 dau cap deu la tram tren tuyen. fullRoutes: ten tuyen khop het
// cac dia danh trong ten tuyen (chi lay dong toan tuyen dau tien cua tuyen do).
async function tollMatchPrices(coordsLatLng, routeText, group){
  const prices = await loadTollPrices();
  const result = { pairs: [], fullRoutes: [], stations: [], total: 0 };
  if (!prices.length || !group) return result;
  if (!allTollStations.length && typeof loadTollStations === 'function'){
    try{ await Promise.race([loadTollStations(), new Promise(r => setTimeout(r, 3000))]); }catch(e){}
  }
  const stations = tollStationsNearCoords(coordsLatLng, 300);
  result.stations = stations;
  const stationText = stations.map(s => tollNormalize(s.name)).join(' | ');
  const seenRoute = {};
  for (const item of prices){
    if (seenRoute[item.route] && !item.pair) continue;
    const price = tollPriceFor(item, group);
    if (price === null) continue;
    const ends = String(item.pair || '').split('↔').map(x => tollNormalize(x)).filter(Boolean);
    if (ends.length === 2){
      const hit = ends.filter(en => en.length >= 3 && stationText.indexOf(en) !== -1);
      if (hit.length === 2){ result.pairs.push({ item, price }); seenRoute[item.route] = true; continue; }
    }
    if (!seenRoute[item.route]){
      const places = String(item.route || '').split('(')[0].split(/–|-/).map(x => tollNormalize(x)).filter(x => x.length >= 3);
      const text = tollNormalize(routeText || '');
      if (places.length >= 2 && places.every(pl => text.indexOf(pl) !== -1)){
        result.fullRoutes.push({ item, price });
        seenRoute[item.route] = true;
      }
    }
  }
  result.total = result.pairs.reduce((s, x) => s + x.price, 0) + result.fullRoutes.reduce((s, x) => s + x.price, 0);
  return result;
}
function tollRouteTextFor(coordsRoute){
  try{
    const parts = [];
    if (typeof startPoint !== 'undefined' && startPoint && startPoint.name) parts.push(startPoint.name);
    if (typeof endPoint !== 'undefined' && endPoint && endPoint.name) parts.push(endPoint.name);
    const r = coordsRoute && coordsRoute.route;
    const steps = (r && r.legs && r.legs[0] && r.legs[0].steps) || [];
    steps.forEach(s => { const ins = (s.maneuver && s.maneuver.instruction) || s.instruction || ''; if (ins) parts.push(ins); });
    return parts.join(' ');
  }catch(e){ return ''; }
}
/* --- Dong phi trong sheet xem truoc tuyen (GON: 1 dong tong, bam de mo chi tiet) --- */
let tollPreviewToken = 0;
// Bam de mo/gap chi tiet phi cao toc (mac dinh gap de khong che cac tuyen khac).
function toggleRpTollDetail(){
  try{
    const el = document.getElementById('rpToll');
    if (!el) return;
    const d = el.querySelector('.rp-toll-detail');
    const a = el.querySelector('.rp-toll-actions');
    const c = el.querySelector('.rp-toll-chev');
    if (!d) return;
    const isOpen = d.style.display !== 'none';
    d.style.display = isOpen ? 'none' : '';
    if (a) a.style.display = isOpen ? 'none' : '';
    if (c) c.style.transform = isOpen ? '' : 'rotate(180deg)';
  }catch(e){}
}
async function renderPreviewToll(route){
  const el = document.getElementById('rpToll');
  if (!el || !route) return;
  const token = ++tollPreviewToken;
  const g = tollGroupForCurrentVehicle();
  el.style.display = '';
  if (g.group === 0){
    el.innerHTML = '<span class="rp-toll-free"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#16a34a"><circle cx="12" cy="12" r="9"/><polyline points="8 12.5 11 15.5 16 9"/></svg> Không mất phí cao tốc</span>';
    return;
  }
  if (g.group === null){
    // [v147] Chua co can nang xe → mo sheet tham so xe tai de nhap (van co nut chon nhom tay trong may tinh phi).
    el.innerHTML = '<span class="rp-toll-none"><svg class="dk-ic rp-toll-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M5.5 9.5h.01M18.5 14.5h.01"/></svg> Xe tải: nhập cân nặng xe để tự tính phí</span> <button type="button" class="rp-toll-btn" onclick="window.openVehicleParamsSheet && window.openVehicleParamsSheet(\'truck\')">Nhập cân nặng xe</button> <button type="button" class="rp-toll-btn" onclick="openTollCalculator()">Chọn nhóm 1–5 để tra cứu</button>';
    return;
  }
  el.innerHTML = '<span class="rp-toll-loading"><svg class="dk-ic rp-toll-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M5.5 9.5h.01M18.5 14.5h.01"/></svg> Đang tải giá phí…</span>';
  try{
    // geometry trong app nay la [lat, lng] (drawPreviewRoutes phai dao lai
    // thanh [lng, lat] moi ve duoc len MapLibre) — giu nguyen, khong dao.
    const coords = (route.geometry && route.geometry.coordinates ? route.geometry.coordinates.slice() : []);
    const match = await tollMatchPrices(coords, tollRouteTextFor({ route }), g.group);
    if (token !== tollPreviewToken) return; // user da chon tuyen khac
    if (!match.pairs.length && !match.fullRoutes.length){
      el.innerHTML = '<span class="rp-toll-none"><svg class="dk-ic rp-toll-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M5.5 9.5h.01M18.5 14.5h.01"/></svg> Chưa có giá phí cho tuyến này trong bảng (127 dòng)</span> <button type="button" class="rp-toll-btn" onclick="openTollCalculator()">Tra cứu phí cao tốc</button>';
      return;
    }
    const lines = [];
    match.pairs.forEach(x => lines.push(escapeHtml(x.item.route) + ' · ' + escapeHtml(x.item.pair) + ': <b>' + tollFormatVND(x.price) + '</b>'));
    match.fullRoutes.forEach(x => lines.push(escapeHtml(x.item.route) + ' · toàn tuyến: <b>' + tollFormatVND(x.price) + '</b>'));
    const totalTxt = match.total ? 'Tổng: <b>' + tollFormatVND(match.total) + '</b>' : '';
    el.innerHTML = '<button type="button" class="rp-toll-head" onclick="toggleRpTollDetail()"><svg class="dk-ic rp-toll-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M5.5 9.5h.01M18.5 14.5h.01"/></svg><span class="rp-toll-title">Phí cao tốc (' + escapeHtml(g.label) + ')</span><span class="rp-toll-total">' + totalTxt + '</span><svg class="dk-ic rp-toll-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></button><div class="rp-toll-detail" style="display:none">' + lines.join('<br>') + '</div><div class="rp-toll-actions" style="display:none"><button type="button" class="rp-toll-btn" onclick="openTollCalculator()">Tra cứu phí cao tốc</button></div>';
  }catch(e){
    if (token !== tollPreviewToken) return;
    el.innerHTML = '<span class="rp-toll-none"><svg class="dk-ic rp-toll-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M5.5 9.5h.01M18.5 14.5h.01"/></svg> Không tải được bảng giá phí lúc này</span> <button type="button" class="rp-toll-btn" onclick="openTollCalculator()">Tra cứu phí cao tốc</button>';
  }
}
/* --- Bang tra cuu phi cao toc --- */
function ensureTollCalcSheet(){
  let sheet = document.getElementById('tollCalcSheet');
  if (sheet) return sheet;
  sheet = document.createElement('div');
  sheet.id = 'tollCalcSheet';
  sheet.className = 'toll-calc-sheet';
  sheet.innerHTML = `
    <div class="toll-calc-handle"></div>
    <div class="toll-calc-head"><h3><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M5.5 9.5h.01M18.5 14.5h.01"/></svg> Tra cứu phí cao tốc</h3><button type="button" class="toll-calc-close" id="tollCalcClose">✕</button></div>
    <label class="toll-calc-label">Tuyến cao tốc</label>
    <select id="tollCalcRoute" class="toll-calc-select"></select>
    <label class="toll-calc-label">Nhóm xe</label>
    <select id="tollCalcGroup" class="toll-calc-select">
      <option value="1">Nhóm 1 — xe con &lt;12 chỗ / tải &lt;2 tấn</option>
      <option value="2">Nhóm 2 — 12–30 chỗ / tải 2–4 tấn</option>
      <option value="3">Nhóm 3 — &gt;30 chỗ / tải 4–10 tấn</option>
      <option value="4">Nhóm 4 — tải 10–18 tấn / container 20ft</option>
      <option value="5">Nhóm 5 — tải &gt;18 tấn / container 40ft</option>
    </select>
    <div class="toll-calc-result" id="tollCalcResult">Đang tải bảng giá…</div>
    <div class="toll-calc-note">Giá lấy trực tiếp từ Google Sheet qua GAS (127 dòng đã duyệt). Giá là toàn tuyến / cặp vào–ra, sửa giá chỉ cần sửa Sheet.</div>
  `;
  document.body.appendChild(sheet);
  sheet.querySelector('#tollCalcClose').addEventListener('click', () => sheet.classList.remove('open'));
  const update = () => {
    try{
      const sel = sheet.querySelector('#tollCalcRoute');
      const gsel = sheet.querySelector('#tollCalcGroup');
      const res = sheet.querySelector('#tollCalcResult');
      const item = tollPricesCache && tollPricesCache[parseInt(sel.value, 10)];
      const group = parseInt(gsel.value, 10);
      if (!item){ res.textContent = 'Chưa tải được bảng giá, thử lại sau.'; return; }
      const price = tollPriceFor(item, group);
      res.innerHTML = '<div><b>' + escapeHtml(item.route) + '</b></div><div>' + escapeHtml(item.pair) + '</div><div class="toll-calc-price">' + (price === null ? 'Chưa có giá nhóm này' : tollFormatVND(price) + ' · Nhóm ' + group) + '</div>' + (item.note ? '<div class="toll-calc-note2">' + escapeHtml(item.note) + '</div>' : '');
    }catch(e){}
  };
  sheet.querySelector('#tollCalcRoute').addEventListener('change', update);
  sheet.querySelector('#tollCalcGroup').addEventListener('change', update);
  sheet._tollUpdate = update;
  return sheet;
}
async function openTollCalculator(){
  const sheet = ensureTollCalcSheet();
  const sel = sheet.querySelector('#tollCalcRoute');
  const gsel = sheet.querySelector('#tollCalcGroup');
  const res = sheet.querySelector('#tollCalcResult');
  const g = tollGroupForCurrentVehicle();
  if (g.group) gsel.value = String(g.group);
  sheet.classList.add('open');
  try{
    const prices = await loadTollPrices();
    if (!prices.length){ res.textContent = 'Không tải được bảng giá phí lúc này, kiểm tra mạng rồi thử lại.'; return; }
    const cur = sel.value;
    sel.innerHTML = prices.map((it, i) => '<option value="' + i + '">' + escapeHtml(it.route + ' · ' + it.pair) + '</option>').join('');
    if (cur !== '' && prices[parseInt(cur, 10)]) sel.value = cur;
    if (sheet._tollUpdate) sheet._tollUpdate();
  }catch(e){
    res.textContent = 'Không tải được bảng giá phí lúc này, kiểm tra mạng rồi thử lại.';
  }
}
window.openTollCalculator = openTollCalculator;
// v121 2026-12-02: app.js chay dang module nen onclick trong HTML khong thay
// ham noi bo — phai gan len window nhu openTollCalculator (nut mui ten o hop phi cao toc).
window.toggleRpTollDetail = toggleRpTollDetail;
function renderCommunityPoisOnMap() {
  communityPoiMarkers.forEach(m => m.remove());
  communityPoiMarkers = [];
  if (typeof dvLayers !== 'undefined' && dvLayers.community === false) return; // [v175] Lop cong dong da tat
  const currentZoom = map ? map.getZoom() : 17;
  if (currentZoom < ZOOM_CONFIG.communityPoi) return;
  allCommunityPois.forEach(poi => {
    if (!isInViewport(poi.lat, poi.lng)) return;
    const conf = POI_TAG_CONFIG[poi.tag] || POI_TAG_CONFIG.supermarket;
    const el = document.createElement('div');
    el.style.width = '32px'; el.style.height = '32px';
    el.innerHTML = `<div class="community-poi-pin">${dkFaIcon(conf.icon)}<div class="verified-badge"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6.5"/></svg></div></div>`;
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([poi.lng, poi.lat]).addTo(map);
    el.addEventListener('click', (ev) => { ev.stopPropagation(); openPoiDetail(poi.source, poi._id); });
    communityPoiMarkers.push(marker);
  });
}
function renderReportsOnMap() {
  reportMarkers.forEach(m => m.remove());
  reportMarkers = [];
  const now = Date.now();
  const currentZoom = map ? map.getZoom() : 17;
  if (currentZoom < ZOOM_CONFIG.report) return;
  for (const key in allReports) {
    const rep = allReports[key];
    if (now > rep.expiresAt) continue;
    if (!isInViewport(rep.lat, rep.lng)) continue;
    if (rep.type === 'speed_limit' || rep.type === 'speed_camera' || rep.type === 'penalty_camera') continue;
    const icons = {
      police: '<div style="background:#3b82f6;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 4px 8px rgba(0,0,0,0.3);"><i class="fas fa-shield-alt" style="font-size:1.1rem;"></i></div>',
      toll: '<div style="background:#f59e0b;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 4px 8px rgba(0,0,0,0.3);"><i class="fas fa-money-bill" style="font-size:1.1rem;"></i></div>',
      accident: '<div style="background:#ef4444;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 4px 8px rgba(0,0,0,0.3);"><i class="fas fa-car-crash" style="font-size:1.1rem;"></i></div>',
      traffic: '<div style="background:#f97316;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 4px 8px rgba(0,0,0,0.3);"><i class="fas fa-traffic-light" style="font-size:1.1rem;"></i></div>',
      pothole: '<div style="background:#f59e0b;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 4px 8px rgba(0,0,0,0.3);"><i class="fas fa-exclamation-circle" style="font-size:1.1rem;"></i></div>',
      flood: '<div style="background:#06b6d4;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 4px 8px rgba(0,0,0,0.3);"><i class="fas fa-tint" style="font-size:1.1rem;"></i></div>',
      bridge_collapse: '<div style="background:#dc2626;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 4px 8px rgba(0,0,0,0.3);"><i class="fas fa-road-circle-xmark" style="font-size:1.1rem;"></i></div>',
      road_collapse: '<div style="background:#b91c1c;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 4px 8px rgba(0,0,0,0.3);"><i class="fas fa-exclamation-triangle" style="font-size:1.1rem;"></i></div>'
    };
    const el = document.createElement('div');
    el.innerHTML = icons[rep.type] || icons.pothole;
    let title = rep.type === 'police' ? 'CSGT' : rep.type === 'toll' ? 'Trạm thu phí' : rep.type === 'accident' ? 'Tai nạn' : rep.type === 'traffic' ? 'Kẹt xe' : rep.type === 'flood' ? 'Ngập nước' : rep.type === 'bridge_collapse' ? 'Sập cầu' : rep.type === 'road_collapse' ? 'Sập đường' : 'Ổ gà';
    const popup = new maplibregl.Popup({ offset: 15 }).setHTML(`<b>${title}</b><br><small>Cảnh báo động (RTDB)</small>`);
    const marker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([rep.lng, rep.lat]).setPopup(popup).addTo(map);
    reportMarkers.push(marker);
  }
}
function renderAvoidZonesOnMap() {
  avoidZoneMarkers.forEach(m => m.remove());
  avoidZoneMarkers = [];
  if (map.getLayer('avoid-zones-line')) map.removeLayer('avoid-zones-line');
  if (map.getSource('avoid-zones')) map.removeSource('avoid-zones');
  if (typeof dvLayers !== 'undefined' && dvLayers.avoid === false) return; // [v175] Lop vung tranh da tat
  if (allAvoidZones.length === 0) return;
  const features = [];
  allAvoidZones.forEach(zone => {
    if (!zone.lat1 || !zone.lng1) return;
    const isActive = isZoneCurrentlyActive(zone);
    let coordsForMarker = [];
    let hasWaypoints = false;
    if (zone.waypoints) {
      try {
        const wps = typeof zone.waypoints === 'string' ? JSON.parse(zone.waypoints) : zone.waypoints;
        if (Array.isArray(wps) && wps.length > 0) {
          const isMulti = Array.isArray(wps[0][0]);
          if (isMulti) {
            wps.forEach(seg => {
              if (seg && seg.length > 1) {
                features.push({ type: 'Feature', properties: { name: zone.name, isActive: isActive }, geometry: { type: 'LineString', coordinates: seg.map(p => [p[1], p[0]]) } });
              }
            });
            coordsForMarker = wps[0];
          } else {
            features.push({ type: 'Feature', properties: { name: zone.name, isActive: isActive }, geometry: { type: 'LineString', coordinates: wps.map(p => [p[1], p[0]]) } });
            coordsForMarker = wps;
          }
          hasWaypoints = true;
        }
      } catch (e) {}
    }
    if (!hasWaypoints) features.push({ type: 'Feature', properties: { name: zone.name, isActive: isActive }, geometry: { type: 'LineString', coordinates: [[zone.lng1, zone.lat1], [zone.lng2, zone.lat2]] } });
    let midLat = (zone.lat1 + zone.lat2) / 2;
    let midLng = (zone.lng1 + zone.lng2) / 2;
    if (coordsForMarker && coordsForMarker.length > 0) {
      const midIdx = Math.floor(coordsForMarker.length / 2);
      midLat = coordsForMarker[midIdx][0];
      midLng = coordsForMarker[midIdx][1];
    }
    const el = document.createElement('div');
    el.className = 'avoid-zone-pin';
    el.innerHTML = `<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="5.5" y1="5.5" x2="18.5" y2="18.5"/></svg>`;
    if (!isActive) el.style.opacity = '0.5';
    el.addEventListener('click', (ev) => { ev.stopPropagation(); openAvoidZoneDetail(zone); });
    const marker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([midLng, midLat]).addTo(map);
    avoidZoneMarkers.push(marker);
  });
  if (features.length === 0) return;
  map.addSource('avoid-zones', { type: 'geojson', data: { type: 'FeatureCollection', features } });
  map.addLayer({
    id: 'avoid-zones-line', type: 'line', source: 'avoid-zones',
    paint: {
      'line-color': ['case', ['get', 'isActive'], '#ef4444', '#64748b'],
      'line-width': 8,
      'line-opacity': ['case', ['get', 'isActive'], 0.85, 0.4],
      'line-dasharray': [2, 2]
    }
  });
}

/* ========== REPORT & SIGNS ========== */
window.openReportMenu = function() { document.getElementById('reportModal').classList.add('open'); };
window.closeReportMenu = function() { document.getElementById('reportModal').classList.remove('open'); };
window.openSignsMenu = function() {
  document.getElementById('reportModal').classList.remove('open');
  document.getElementById('signsMenuModal').classList.add('open');
};
window.closeSignsMenu = function() {
  document.getElementById('signsMenuModal').classList.remove('open');
  document.getElementById('reportModal').classList.add('open');
};
window.closeSpeedLimitMenu = function() {
  document.getElementById('speedLimitModal').classList.remove('open');
  document.getElementById('signsMenuModal').classList.add('open');
};
window.selectSignsType = function(type) {
  if (type === 'speed_limit') {
    document.getElementById('signsMenuModal').classList.remove('open');
    document.getElementById('speedLimitModal').classList.add('open');
  } else { submitSignReport(type); }
};
window.submitSpeedLimit = async function(speed) {
  document.getElementById('speedLimitModal').classList.remove('open');
  if (!lastUserPos) return alert('Chưa lấy được vị trí GPS!');
  try {
    await saveStaticWarning('speed_limit', lastUserPos.lat, lastUserPos.lng, speed, currentUser?.uid);
    showCustomToast(`Đã ghim biển báo tốc độ ${speed} km/h!`, 'success');
    loadStaticWarnings();
  } catch (e) { alert('Lỗi: ' + e.message); }
};
async function submitSignReport(type) {
  if (!lastUserPos) return alert('Chưa lấy được vị trí GPS!');
  closeSignsMenu();
  const now = Date.now();
  try {
    if (type === 'speed_camera' || type === 'penalty_camera') {
      await saveStaticWarning(type, lastUserPos.lat, lastUserPos.lng, null, currentUser?.uid);
      showCustomToast('Đã gửi cảnh báo Camera!', 'success');
      loadStaticWarnings();
    } else if (type === 'toll') {
      const ttl = 86400000 * 30;
      await set(ref(poiDb, `reports/${now}_${currentUser.uid}`), { lat: lastUserPos.lat, lng: lastUserPos.lng, type: 'toll', timestamp: now, expiresAt: now + ttl, uid: currentUser.uid });
      showCustomToast('Đã gửi cảnh báo Trạm thu phí!', 'success');
    }
  } catch (e) { alert('Lỗi: ' + e.message); }
}
window.submitReport = async function(type) {
  if (!lastUserPos) return alert('Chưa lấy được vị trí GPS, không thể báo cáo!');
  closeReportMenu();
  const now = Date.now();
  let ttl = 3600000;
  if (type === 'pothole') ttl = 86400000;
  else if (type === 'flood') ttl = 10800000;
  else if (type === 'traffic') ttl = 1800000;
  else if (type === 'bridge_collapse' || type === 'road_collapse') ttl = 604800000;
  try {
    await set(ref(poiDb, `reports/${now}_${currentUser.uid}`), { lat: lastUserPos.lat, lng: lastUserPos.lng, type, timestamp: now, expiresAt: now + ttl, uid: currentUser.uid });
    showCustomToast('Đã gửi báo cáo!', 'success');
  } catch (e) { alert('Lỗi: ' + e.message); }
};
/* =====================================================
   Đường Việt — app.js FULL (ĐÃ SYNC DEMO MAPILLARY)
   Part 2: Search → GPS → POI → Live → Menu → Share → Nav
   ===================================================== */

/* ========== SEARCH UI ========== */
window.activateSearch = function(ctx) {
  searchContext = ctx;
  document.getElementById('suggestionsBox').classList.add('show');
  updateUIState();
  let input;
  if (ctx === 'start') input = document.getElementById('dirInputStart');
  else if (ctx === 'end') input = document.getElementById('dirInputEnd');
  else input = document.getElementById('topSearchInput');
  if (input) {
    input.readOnly = false;
    input.focus();
    if (input.value && input.value.length >= 2) doSearch(input.value);
  }
};
window.closeSearch = function() {
  document.getElementById('suggestionsBox').classList.remove('show');
  // [FIX] Dong search xong phai tra lai nut - neu dirSheet khong mo thi hien lai FAB
  try{
    setTimeout(()=>{
      const dirOpen = document.getElementById('dirSheet') && document.getElementById('dirSheet').classList.contains('open');
      if(!dirOpen){
        const ids2 = ['mainLocateBtn','mainDirBtn','btnLayerMenu','btnQuickPin','btnReport','btnRestStopFilter','btnNearbySearch'];
        ids2.forEach(id=>{ const el=document.getElementById(id); if(el) el.style.display='flex'; });
      }
    }, 50);
  }catch(e){}
  searchResultMarkers.forEach(m => m.remove());
  searchResultMarkers = [];
  const ti = document.getElementById('topSearchInput');
  if (ti) ti.readOnly = true;
  // Dang dan duong: dong luon overlay search de tra lai banner dan duong
  try{ const fs = document.querySelector('.floating-search'); if(fs) fs.classList.remove('show-in-nav'); }catch(e){}
  updateUIState();
};
window.clearPoint = function(which) {
  if (which === 'start') {
    startPoint = null;
    document.getElementById('dirInputStart').value = '';
    document.getElementById('btnClearStart').classList.add('hidden');
  } else if (which === 'end') {
    endPoint = null;
    document.getElementById('dirInputEnd').value = '';
    document.getElementById('topSearchInput').value = '';
    document.getElementById('btnClearEnd').classList.add('hidden');
    document.getElementById('searchClearBtn').classList.add('hidden');
  }
};
window.clearTopSearch = function() {
  searchResultMarkers.forEach(m => m.remove());
  searchResultMarkers = [];
  if (touchMarker) { closePopupSmoothly(touchMarker); touchMarker = null; }
  document.getElementById('topSearchInput').value = '';
  document.getElementById('searchClearBtn').classList.add('hidden');
  clearPoint('end');
  closeSearch();
};

function renderSearchResultMarkers(results, originalQuery) {
  searchResultMarkers.forEach(m => m.remove());
  searchResultMarkers = [];
  if (!results || results.length === 0) return;
  const center = results[0];
  if (!center?.lat || !center?.lng) return;
  const MAX_DIST = 1000;
  results.forEach((r) => {
    if (!r.lat || !r.lng) return;
    const dist = calcDist(center.lat, center.lng, r.lat, r.lng);
    if (dist <= MAX_DIST || r === center) {
      const el = document.createElement('div');
      el.className = 'search-result-pin';
      let displayName = r.name.split(',')[0];
      if (displayName.length > 25) displayName = displayName.substring(0, 25) + '...';
      let labelHtml = `<div style="font-weight:800; font-size:0.75rem; color:var(--text);">${escapeHtml(displayName)}</div>`;
      if (originalQuery && !displayName.toLowerCase().includes(originalQuery.toLowerCase())) {
        labelHtml += `<div style="font-size:0.6rem; color:#f59e0b; font-weight:800; margin-top:4px; background:rgba(245,158,11,0.15); padding:2px 6px; border-radius:4px; display:inline-block;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg> ${escapeHtml(originalQuery)}</div>`;
      }
      el.innerHTML = `<div class="search-result-label" style="padding:8px 10px; text-align:center;">${labelHtml}</div><div class="search-result-dot"></div>`;
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([r.lng, r.lat]).addTo(map);
      el.addEventListener('click', (ev) => { ev.stopPropagation(); selectLocation(r.lat, r.lng, r.name); });
      searchResultMarkers.push(marker);
    }
  });
}

/* [v154] Tim kiem khong dau: go 'hue' van ra 'Huế', 'kinh thanh' ra 'Kinh thành'. */
function normalizeVi(s) {
  return (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}
/* [v155] Nut 'Hiện thêm — còn X kết quả': khi 1 chủ đề còn kết quả chưa hiện hết,
   bấm vào thì hiện nốt số kết quả còn lại của chủ đề đó. */
function appendShowMoreBtn(box, remainingItems, renderItem) {
  if (!remainingItems.length) return;
  const btn = document.createElement('div');
  btn.className = 'sug-item sug-more-btn';
  btn.innerHTML = `<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--primary);"><polyline points="6 9 12 15 18 9"/></svg><div style="flex:1;font-weight:700;color:var(--primary);">Hiện thêm — còn ${remainingItems.length} kết quả</div>`;
  btn.onclick = () => {
    remainingItems.forEach(it => box.appendChild(renderItem(it)));
    btn.remove();
  };
  box.appendChild(btn);
}

/* [v154] Bam ket qua tim kiem thu vien dia diem: bay toi cho + mo bottom sheet (anh + nut Di toi). */
function selectMandatoryPlace(place) {
  if (!place) return;
  searchResultMarkers.forEach(m => m.remove());
  searchResultMarkers = [];
  if (touchMarker) { try { touchMarker.remove(); } catch(e) {} touchMarker = null; }
  const input = document.getElementById('topSearchInput');
  if (input) { input.value = place.name; input.readOnly = true; }
  const clearBtn = document.getElementById('searchClearBtn');
  if (clearBtn) clearBtn.classList.remove('hidden');
  closeSearch();
  map.flyTo({ center: [place.lon, place.lat], zoom: 16 });
  if (searchContext === 'start') {
    startPoint = { lat: place.lat, lng: place.lon, name: place.name };
    document.getElementById('dirInputStart').value = place.name;
    document.getElementById('btnClearStart').classList.remove('hidden');
  } else if (searchContext === 'end') {
    endPoint = { lat: place.lat, lng: place.lon, name: place.name };
    document.getElementById('dirInputEnd').value = place.name;
    if (input) input.value = place.name;
    document.getElementById('btnClearEnd').classList.remove('hidden');
  } else {
    openMandatoryPlaceDetail(place.id, { name: place.name }, [place.lon, place.lat]);
  }
}

/* [v161] Bam ket qua tim kiem cho/sieu thi: bay toi cho + mo bottom sheet (tai dung openMarketDetail). */
function selectMarket(place) {
  if (!place) return;
  searchResultMarkers.forEach(m => m.remove());
  searchResultMarkers = [];
  if (touchMarker) { try { touchMarker.remove(); } catch(e) {} touchMarker = null; }
  const input = document.getElementById('topSearchInput');
  if (input) { input.value = place.name; input.readOnly = true; }
  const clearBtn = document.getElementById('searchClearBtn');
  if (clearBtn) clearBtn.classList.remove('hidden');
  closeSearch();
  map.flyTo({ center: [place.lng, place.lat], zoom: 16 });
  if (searchContext === 'start') {
    startPoint = { lat: place.lat, lng: place.lng, name: place.name };
    document.getElementById('dirInputStart').value = place.name;
    document.getElementById('btnClearStart').classList.remove('hidden');
  } else if (searchContext === 'end') {
    endPoint = { lat: place.lat, lng: place.lng, name: place.name };
    document.getElementById('dirInputEnd').value = place.name;
    if (input) input.value = place.name;
    document.getElementById('btnClearEnd').classList.remove('hidden');
  } else {
    openMarketDetail({ name: place.name, kind: place.kind }, [place.lng, place.lat]);
  }
}

/* [v164] Bam ket qua tim kiem dich vu lai xe: bay toi dich vu + mo bottom sheet (tai dung openDriverDetail). */
function selectDriverService(place) {
  if (!place) return;
  searchResultMarkers.forEach(m => m.remove());
  searchResultMarkers = [];
  if (touchMarker) { try { touchMarker.remove(); } catch(e) {} touchMarker = null; }
  const input = document.getElementById('topSearchInput');
  if (input) { input.value = place.name; input.readOnly = true; }
  const clearBtn = document.getElementById('searchClearBtn');
  if (clearBtn) clearBtn.classList.remove('hidden');
  closeSearch();
  map.flyTo({ center: [place.lng, place.lat], zoom: 16 });
  if (searchContext === 'start') {
    startPoint = { lat: place.lat, lng: place.lng, name: place.name };
    document.getElementById('dirInputStart').value = place.name;
    document.getElementById('btnClearStart').classList.remove('hidden');
  } else if (searchContext === 'end') {
    endPoint = { lat: place.lat, lng: place.lng, name: place.name };
    document.getElementById('dirInputEnd').value = place.name;
    if (input) input.value = place.name;
    document.getElementById('btnClearEnd').classList.remove('hidden');
  } else {
    openDriverDetail({ name: place.name, kind: place.kind }, [place.lng, place.lat]);
  }
}

async function doSearch(query) {
  const box = document.getElementById('suggestionsBox');
  // Go toa do vao o search -> hien dia diem luon (2026-12-01): tra nguoc
  // qua Worker /api/geocode, bam vao thi chon vi tri do.
  const _coords = (typeof parseCoordsText === 'function') ? parseCoordsText(query) : null;
  if (_coords){
    box.innerHTML = '';
    box.classList.add('show');
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'sug-item';
    loadingDiv.innerHTML = '<svg class="dk-ic dk-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 a9 9 0 1 0 9 9"/></svg> Đang tra địa điểm...';
    box.appendChild(loadingDiv);
    try{
      const name = await apiReverseGeocode(_coords.lat, _coords.lng);
      loadingDiv.remove();
      const label = name || ('Tọa độ ' + _coords.lat.toFixed(5) + ', ' + _coords.lng.toFixed(5));
      const div = document.createElement('div');
      div.className = 'sug-item';
      div.innerHTML = `<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#ef4444;font-size:1.1rem;"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg><div style="flex:1;"><div style="font-weight:700;">${escapeHtml(label)}</div><div style="font-size:0.7rem;color:#64748b;font-weight:700;margin-top:2px;">Tọa độ ${_coords.lat.toFixed(5)}, ${_coords.lng.toFixed(5)}</div></div>`;
      div.onclick = () => selectLocation(_coords.lat, _coords.lng, label);
      box.appendChild(div);
    }catch(e){
      loadingDiv.remove();
      box.innerHTML = '<div class="sug-item" style="color:var(--danger)">Lỗi kết nối</div>';
    }
    return;
  }
  if (query.startsWith('http://') || query.startsWith('https://')) {
    if (query.includes('google.com/maps') || query.includes('goo.gl/maps')) {
      const coords = parseGmapsUrl(query);
      if (coords) {
        box.innerHTML = '';
        const div = document.createElement('div');
        div.className = 'sug-item';
        div.innerHTML = `<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg><div>${escapeHtml(coords.name || 'Vị trí từ Google Maps')}</div>`;
        div.onclick = () => selectLocation(coords.lat, coords.lng, coords.name || 'Vị trí từ Google Maps');
        box.appendChild(div);
      } else {
        box.innerHTML = '<div class="sug-item" style="color:var(--danger);line-height:1.4;">Không đọc được toạ độ từ link rút gọn.</div>';
      }
      box.classList.add('show');
      return;
    }
  }
  const q = query.toLowerCase().trim();
  box.innerHTML = '';
  box.classList.add('show');

  /* [v173] Gop chung: khong con phan loai, 1 danh sach duy nhat (thu tu uu tien:
     thu vien -> cho/sieu thi -> dich vu lai xe -> tram dung nghi -> tram thu phi ->
     dia diem cong dong -> dia diem khac). Moi ket qua giu icon + nhan nho cua no. */
  const mergedItems = []; // [{render: () => element}]
  const FIRST_N = 20;

  /* [v154] Thu vien dia diem: tim theo ten / tinh / dia chi / mo ta / ten goi khac,
     khong can go dau, khong can go dung khoang trang ('sapa' ra 'Sa Pa', 'kinh thanh' ra 'Đại Nội Huế'). */
  const qNorm = normalizeVi(q);
  const qNoSpace = qNorm.replace(/\s+/g, '');
  const mandatoryMatches = allMandatoryPlaces.filter(p => {
    if (!p.name) return false;
    const fields = [p.name, p.province || '', p.address || '', p.desc || '', ...((p.aliases || []))];
    return fields.some(f => {
      const fn = normalizeVi(f);
      return fn.includes(qNorm) || fn.replace(/\s+/g, '').includes(qNoSpace);
    });
  });
  mandatoryMatches.forEach(place => mergedItems.push({ render: () => {
    const div = document.createElement('div');
    div.className = 'sug-item';
    div.innerHTML = `<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#0d9488;font-size:1.1rem;"><path d="M12 3.5 L14.7 9 L20.5 9.7 L16.4 13.6 L17.4 19.5 L12 16.6 L6.6 19.5 L7.6 13.6 L3.5 9.7 L9.3 9 Z"/></svg><div style="flex:1;"><div style="font-weight:700;">${escapeHtml(place.name)}</div><div style="font-size:0.7rem;color:#0d9488;font-weight:700;margin-top:2px;">Thư viện địa điểm${place.province ? ' • ' + escapeHtml(place.province) : ''}</div></div>`;
    div.onclick = () => selectMandatoryPlace(place);
    return div;
  }}));
  /* [v161] Cho / sieu thi / cua hang tien loi: tim theo ten (uu tien) + nhan loai
     (khong dau, khong khoang trang) — vd 'cho long binh', 'sieu thi', 'coopmart'. */
  const marketNameHits = [];
  const marketKindHits = [];
  for (const p of allMarkets) {
    if (!p.name) continue;
    const nn = normalizeVi(p.name);
    if (nn.includes(qNorm) || nn.replace(/\s+/g, '').includes(qNoSpace)) { marketNameHits.push(p); continue; }
    const conf = MARKET_KIND_CONFIG[p.kind] || MARKET_KIND_CONFIG.supermarket;
    const kl = normalizeVi(conf.label);
    const klNoSpace = kl.replace(/\s+/g, '');
    // Khop loai theo 2 chieu: go 'cho' ra tat ca cho; go 'cho long binh' (co chu
    // 'cho' trong cau) cung ra cho. Ten khop uu tien truoc (nameHits dung truoc).
    if (qNorm.length >= 3 && (kl.includes(qNorm) || qNorm.includes(kl) || klNoSpace.includes(qNoSpace) || qNoSpace.includes(klNoSpace))) marketKindHits.push(p);
  }
  const marketMatches = marketNameHits.concat(marketKindHits);
  marketMatches.forEach(place => mergedItems.push({ render: () => {
    const conf = MARKET_KIND_CONFIG[place.kind] || MARKET_KIND_CONFIG.supermarket;
    const div = document.createElement('div');
    div.className = 'sug-item';
    const distTxt = (typeof lastUserPos !== 'undefined' && lastUserPos && lastUserPos.lat && typeof calcDist === 'function')
      ? ' • ' + (calcDist(lastUserPos.lat, lastUserPos.lng, place.lat, place.lng) / 1000).toFixed(1) + ' km' : '';
    div.innerHTML = `${dkFaIcon(conf.icon, 'color:' + conf.color + ';font-size:1.1rem;')}<div style="flex:1;"><div style="font-weight:700;">${escapeHtml(place.name)}</div><div style="font-size:0.7rem;color:${conf.color};font-weight:700;margin-top:2px;">${conf.label}${distTxt}</div></div>`;
    div.onclick = () => selectMarket(place);
    return div;
  }}));
  /* [v164] Dich vu lai xe (Overture): tim theo ten (uu tien) + nhan loai / tu
     khoa phu (khong dau, khong khoang trang) — vd 'cay xang', 'tram xang',
     'benh vien', 'nha thuoc', 'atm', 'sua xe', 'rua xe', 'bai do xe'. Ten
     dung _nn/_nnNoSpace chuan hoa truoc (92k diem). */
  const driverNameHits = [];
  const driverKindHits = [];
  for (const p of allDriverServices) {
    if (!p.name) continue;
    const nn = p._nn || normalizeVi(p.name);
    const nnNoSpace = p._nnNoSpace || nn.replace(/\s+/g, '');
    // Khop khong-khoang-trang chi khi query >= 4 ky tu: query ngan (vd 'atm')
    // de trung lap vat khi bo khoang trang noi 2 tu lai (vd 'wat mai' -> 'watmai'
    // chua 'atm'). Khop co khoang trang thi khong can gioi han.
    if (nn.includes(qNorm) || (qNoSpace.length >= 4 && nnNoSpace.includes(qNoSpace))) { driverNameHits.push(p); continue; }
    const keys = DRIVER_KIND_KEYS[p.kind] || DRIVER_KIND_KEYS.gas;
    let hit = false;
    for (const k of keys) {
      if (qNorm.length >= 3 && (k.n.includes(qNorm) || qNorm.includes(k.n) || k.ns.includes(qNoSpace) || qNoSpace.includes(k.ns))) { hit = true; break; }
    }
    if (hit) driverKindHits.push(p);
  }
  const driverMatches = driverNameHits.concat(driverKindHits);
  driverMatches.forEach(place => mergedItems.push({ render: () => {
    const conf = DRIVER_KIND_CONFIG[place.kind] || DRIVER_KIND_CONFIG.gas;
    const div = document.createElement('div');
    div.className = 'sug-item';
    const distTxt = (typeof lastUserPos !== 'undefined' && lastUserPos && lastUserPos.lat && typeof calcDist === 'function')
      ? ' • ' + (calcDist(lastUserPos.lat, lastUserPos.lng, place.lat, place.lng) / 1000).toFixed(1) + ' km' : '';
    div.innerHTML = `${dkFaIcon(conf.icon, 'color:' + conf.color + ';font-size:1.1rem;')}<div style="flex:1;"><div style="font-weight:700;">${escapeHtml(place.name)}</div><div style="font-size:0.7rem;color:${conf.color};font-weight:700;margin-top:2px;">${conf.label}${distTxt}</div></div>`;
    div.onclick = () => selectDriverService(place);
    return div;
  }}));
  const restStopMatches = allRestStops.filter(p => p.name && p.name.toLowerCase().includes(q));
  restStopMatches.forEach(poi => mergedItems.push({ render: () => {
    const div = document.createElement('div');
    div.className = 'sug-item';
    div.innerHTML = `<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#3b82f6;font-size:1.1rem;"><path d="M3 18 V7"/><path d="M3 13 H21 V18"/><path d="M3 13 a3 3 0 0 1 3-3 h7 a3 3 0 0 1 3 3"/><circle cx="7" cy="11.5" r="1"/></svg><div style="flex:1;"><div style="font-weight:700;">${escapeHtml(poi.name)}</div><div style="font-size:0.7rem;color:#3b82f6;font-weight:700;margin-top:2px;">Trạm dừng nghỉ</div></div>`;
    div.onclick = () => selectLocation(poi.lat, poi.lng, poi.name);
    return div;
  }}));
  const tollMatches = (typeof allTollStations !== 'undefined' ? allTollStations : []).filter(s => s.name && s.name.toLowerCase().includes(q));
  tollMatches.forEach(st => mergedItems.push({ render: () => {
    const div = document.createElement('div');
    div.className = 'sug-item';
    div.innerHTML = `<i class="fas fa-money-bill" style="color:#f59e0b;font-size:1.1rem;"></i><div style="flex:1;"><div style="font-weight:700;">${escapeHtml(st.name)}</div><div style="font-size:0.7rem;color:#f59e0b;font-weight:700;margin-top:2px;">Trạm thu phí</div></div>`;
    div.onclick = () => selectLocation(st.lat, st.lng, st.name);
    return div;
  }}));
  const poiMatches = allCommunityPois.filter(p => p.name && p.name.toLowerCase().includes(q));
  poiMatches.forEach(poi => mergedItems.push({ render: () => {
    const conf = POI_TAG_CONFIG[poi.tag] || POI_TAG_CONFIG.supermarket;
    const div = document.createElement('div');
    div.className = 'sug-item';
    div.innerHTML = `<i class="fas fa-user-check" style="color:var(--success);"></i><div style="flex:1;"><div style="font-weight:700;">${escapeHtml(poi.name)}</div><div style="font-size:0.7rem;color:${conf.color};font-weight:700;margin-top:2px;">${conf.label}</div></div>`;
    div.onclick = () => selectLocation(poi.lat, poi.lng, poi.name);
    return div;
  }}));
  // Hien 20 ket qua dau cua danh sach gop (chua them nut Hien them — doi ket qua
  // dia diem khac ve roi moi tinh tong, de chi co 1 nut duy nhat).
  mergedItems.slice(0, FIRST_N).forEach(it => box.appendChild(it.render()));
  let renderedCount = Math.min(mergedItems.length, FIRST_N);
  const localRemaining = mergedItems.slice(FIRST_N);
  const loadingDiv = document.createElement('div');
  loadingDiv.className = 'sug-item';
  loadingDiv.innerHTML = '<svg class="dk-ic dk-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 a9 9 0 1 0 9 9"/></svg> Đang tìm địa điểm khác...';
  box.appendChild(loadingDiv);
  try {
    const { results, counts } = await apiSearch(query);
    loadingDiv.remove();
    // [v161] Moi muc hien toi da 20, vuot qua moi co nut "Hien them" — [v173] gio ap
    // cho TOAN BO danh sach gop: hien toi da 20, vuot qua thi 1 nut duy nhat.
    const renderExtItem = (r) => {
      const div = document.createElement('div');
      div.className = 'sug-item';
      const isPoi = r.type === 'poi';
      const typeIcon = isPoi ? 'fa-map-marker-alt' : (r.type === 'address' ? 'fa-location-dot' : (r.type === 'place' ? 'fa-map-location-dot' : 'fa-road'));
      const typeLabel = isPoi ? (r.category ? r.category : 'Địa điểm') : r.type === 'address' ? 'Địa chỉ' : r.type === 'place' ? 'Địa danh' : (r.type === 'street' ? 'Đường' : 'Khác');
      const typeColor = isPoi ? '#10b981' : '#94a3b8';
      const sourceColors = { tomtom: '#ef4444', photon: '#3b82f6', maptiler: '#f59e0b', duckdb: '#8b5cf6' };
      const sourceBadge = (isSearchDebugMode && r._source) ? `<span style="display:inline-block; font-size:0.55rem; font-weight:900; padding:1px 4px; border-radius:4px; background:${sourceColors[r._source] || '#64748b'}; color:white; margin-left:6px; vertical-align:middle;">${r._source.toUpperCase()}</span>` : '';
      div.innerHTML = `${dkFaIcon(typeIcon, 'color:' + typeColor + '; font-size:1rem;')}<div style="flex:1; min-width:0;"><div style="font-weight:700; white-space:normal; word-break:break-word;">${escapeHtml(r.name)} ${sourceBadge}</div><div style="font-size:0.65rem; color:${typeColor}; font-weight:700; margin-top:2px;">${escapeHtml(typeLabel)}</div></div>`;
      div.onclick = () => selectLocation(r.lat, r.lng, r.name);
      return div;
    };
    const extItems = results.map(r => ({ render: () => renderExtItem(r) }));
    // Lap day 20 ket qua hien thi truoc (neu dia diem noi bo < 20).
    const spaceLeft = FIRST_N - renderedCount;
    if (spaceLeft > 0) {
      const toShow = extItems.splice(0, spaceLeft);
      toShow.forEach(it => box.appendChild(it.render()));
      renderedCount += toShow.length;
    }
    const allRemaining = localRemaining.concat(extItems);
    if (allRemaining.length > 0) appendShowMoreBtn(box, allRemaining, (it) => it.render());
    renderSearchResultMarkers(results.slice(0, 20), query);
    if (mergedItems.length === 0 && results.length === 0) {
      box.innerHTML = '<div class="sug-item">Không tìm thấy kết quả</div>';
    }
  } catch (e) {
    loadingDiv.remove();
    if (localRemaining.length > 0) appendShowMoreBtn(box, localRemaining, (it) => it.render());
    if (mergedItems.length === 0) {
      box.innerHTML = '<div class="sug-item" style="color:var(--danger)">Lỗi kết nối</div>';
    }
  }
}

async function selectLocation(lat, lng, name) {
  searchResultMarkers.forEach(m => m.remove());
  searchResultMarkers = [];
  if (touchMarker) { try { touchMarker.remove(); } catch(e) {} touchMarker = null; }
  document.getElementById('topSearchInput').value = name;
  document.getElementById('topSearchInput').readOnly = true;
  document.getElementById('searchClearBtn').classList.remove('hidden');
  closeSearch();
  map.flyTo({ center: [lng, lat], zoom: 16 });
  let finalName = name;
  try {
    const raw = await apiReverseGeocode(lat, lng);
    if (raw) finalName = raw.split(',').slice(0, 3).join(', ');
  } catch (e) {}
  const safeName = jsSafe(finalName);
  const _inNavSel = !!(document.body && document.body.classList.contains('google-nav')) || !!isNavigating;
  const _goBtnSel = _inNavSel ? '' : `<button onclick="event.stopPropagation(); goToLongPressLocation(${lat}, ${lng}, '${safeName}')" style="width: 100%; padding: 10px; background: #3b82f6; color: white; border: none; border-radius: 8px; font-weight: 800; font-size: 0.9rem; cursor: pointer; margin-bottom: 6px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L19 21 L12 17 L5 21 Z"/></svg> Tới chỗ này</button>`;
  const popupHtml = `
    <div style="min-width: 180px;">
      <div style="font-weight: 800; font-size: 0.9rem; margin-bottom: 8px; line-height: 1.3; color: var(--text);">${escapeHtml(finalName)}</div>
      <button onclick="event.stopPropagation(); openSavePlaceModal(${lat}, ${lng}, '${safeName}')" style="width: 100%; padding: 10px; background: var(--success); color: white; border: none; border-radius: 8px; font-weight: 800; font-size: 0.9rem; cursor: pointer; margin-bottom: 6px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3 H18 V21 L12 16.5 L6 21 Z"/></svg> Ghim địa điểm</button>
      <button onclick="event.stopPropagation(); openPoiSheet(${lat}, ${lng}, '${safeName}')" style="width: 100%; padding: 10px; background: linear-gradient(135deg,#10b981,#059669); color: white; border: none; border-radius: 8px; font-weight: 800; font-size: 0.9rem; cursor: pointer; margin-bottom: 6px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg> Thêm địa điểm mới</button>
      ${_goBtnSel}
      <button onclick="event.stopPropagation(); shareLocation(${lat}, ${lng}, '${safeName}')" style="width: 100%; padding: 10px; background: var(--card-2); color: var(--text); border: 1px solid var(--border); border-radius: 8px; font-weight: 800; font-size: 0.9rem; cursor: pointer;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><line x1="8.2" y1="10.8" x2="15.8" y2="6.2"/><line x1="8.2" y1="13.2" x2="15.8" y2="17.8"/></svg> Chia sẻ</button>
    </div>`;
  const popup = new maplibregl.Popup({ offset: 10, maxWidth: '300px', closeButton: false }).setLngLat([lng, lat]).setHTML(popupHtml);
  const el = createTouchMarkerElement();
  touchMarker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([lng, lat]).setPopup(popup).addTo(map);
  touchMarker.togglePopup();
  if (searchContext === 'start') {
    startPoint = { lat, lng, name: finalName };
    document.getElementById('dirInputStart').value = finalName;
    document.getElementById('btnClearStart').classList.remove('hidden');
  } else if (searchContext === 'end') {
    endPoint = { lat, lng, name: finalName };
    document.getElementById('dirInputEnd').value = finalName;
    document.getElementById('topSearchInput').value = finalName;
    document.getElementById('btnClearEnd').classList.remove('hidden');
  }
}

window.refreshGPS = function() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(pos => {
    startPoint = { lat: pos.coords.latitude, lng: pos.coords.longitude, name: 'Vị trí của tôi' };
    document.getElementById('dirInputStart').value = 'Vị trí của tôi (GPS)';
    document.getElementById('btnClearStart').classList.remove('hidden');
    lastUserPos = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, ts: Date.now() };
    try{ _dkLastAcc=pos.coords.accuracy||null; }catch(e){}
    if (map) {
      map.flyTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 16 });
      updateUserMarkerOnMap(lastUserPos, lastHeading);
    }
  }, (err) => { console.warn(err); });
};

/* [GPS-C 2026-11-27] Vi tri chay ngam sau khi app mo (thay cho GPS chan man hinh tai).
   Chi goi 1 lan tu initAppUI khi chua co lastUserPos. That bai thi im, khong toast.
   Bay ve cho user CHI khi user chua cham ban do / chua mo chi duong / chua dan duong. */
let dkMapTouchedByUser = false;
let dkAutoGpsStarted = false;
function dkAutoGpsArmTouchGuard(){
  try{
    const el = document.getElementById('map');
    if (!el || el._dkTouchGuardArmed) return;
    el._dkTouchGuardArmed = true;
    const mark = function(){ dkMapTouchedByUser = true; };
    el.addEventListener('pointerdown', mark, { capture: true, passive: true });
    el.addEventListener('wheel', mark, { capture: true, passive: true });
  }catch(e){}
}
function dkAutoGpsShouldRecenter(hadStartPoint){
  try{
    if (dkMapTouchedByUser) return false;
    if (hadStartPoint) return false;
    if (typeof isNavigating !== 'undefined' && isNavigating) return false;
    if (document.body && (document.body.classList.contains('google-nav') || document.body.classList.contains('navigating'))) return false;
    const ds = document.getElementById('dirSheet');
    if (ds && ds.classList.contains('open')) return false;
    const sb = document.getElementById('suggestionsBox');
    if (sb && sb.classList.contains('show')) return false;
    return true;
  }catch(e){ return false; }
}
function dkAutoGpsOnLoad(){
  try{
    if (dkAutoGpsStarted) return; dkAutoGpsStarted = true;
    dkAutoGpsArmTouchGuard();
    // Ghi lai TRUOC khi xin vi tri: callback chay sau se tu set startPoint,
    // khong duoc dung startPoint luc do de quyet dinh co bay ve hay khong.
    let hadStartPoint = false;
    try{ hadStartPoint = !!(typeof startPoint !== 'undefined' && startPoint); }catch(e){}
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(function(pos){
      try{
        lastUserPos = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, ts: Date.now() };
        try{ _dkLastAcc=pos.coords.accuracy||null; }catch(e){}
        lastHeading = pos.coords.heading || 0;
        if (!startPoint) {
          startPoint = { lat: pos.coords.latitude, lng: pos.coords.longitude, name: 'Vị trí của tôi' };
          const di = document.getElementById('dirInputStart');
          if (di) di.value = 'Vị trí của tôi (GPS)';
          const bc = document.getElementById('btnClearStart');
          if (bc) bc.classList.remove('hidden');
        }
        if (!loadPrefetchStarted) { loadPrefetchStarted = true; try{ dk360Prefetch360(pos.coords.longitude, pos.coords.latitude); }catch(_){ loadPrefetchDone = true; } }
        if (typeof map !== 'undefined' && map) {
          updateUserMarkerOnMap(lastUserPos, lastHeading);
          if (dkAutoGpsShouldRecenter(hadStartPoint)) { try{ map.flyTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 16 }); }catch(e){} }
        }
      }catch(e){}
    }, function(){ /* that bai thi im: app van mo, chip thoi tiet tu lay vi tri rieng */ }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }catch(e){}
}
window.centerToLocation = function() {
  // [v192] Bam nut vi tri -> follow chay lai (ca dan duong lan chay tu do)
  try{ _isUserDraggingMap = false; }catch(e){}
  if (lastUserPos) map.flyTo({ center: [lastUserPos.lng, lastUserPos.lat], zoom: 18 });
  else refreshGPS();
};

// Luu vi tri biet lan truoc de lan sau mo ban do dung ngay gan do (chi luu khi dich >100m).
function saveLastPos(lat, lng) {
  try {
    const raw = localStorage.getItem('drivekit_last_pos');
    const prev = raw ? JSON.parse(raw) : null;
    if (prev && calcDist(prev.lat, prev.lng, lat, lng) < 100) return;
    localStorage.setItem('drivekit_last_pos', JSON.stringify({ lat, lng }));
  } catch (e) {}
}

/* ========== GEO HELPERS ========== */
function getClosestPointOnSegment(p, a, b) {
  const atob = { x: b.lng - a.lng, y: b.lat - a.lat };
  const atop = { x: p.lng - a.lng, y: p.lat - a.lat };
  const len = atob.x * atob.x + atob.y * atob.y;
  if (len === 0) return { lat: a.lat, lng: a.lng };
  const dot = atop.x * atob.x + atop.y * atob.y;
  const t = Math.min(1, Math.max(0, dot / len));
  return { lat: a.lat + atob.y * t, lng: a.lng + atob.x * t };
}

function dkSnapPointOnRoute(lat, lng, gateM){
  try{
    if(!currentRouteCoords||currentRouteCoords.length<2) return null;
    var startScan=Math.max(0, lastSnapIndex-5);
    var endScan=Math.min(currentRouteCoords.length-1, lastSnapIndex+50);
    var minDist=Infinity, bestPoint=null;
    for(var i=startScan;i<endScan;i++){
      var pt=getClosestPointOnSegment({lat:lat, lng:lng}, {lat:currentRouteCoords[i][0], lng:currentRouteCoords[i][1]}, {lat:currentRouteCoords[i+1][0], lng:currentRouteCoords[i+1][1]});
      var d=calcDist(lat, lng, pt.lat, pt.lng);
      if(d<minDist){ minDist=d; bestPoint=pt; }
    }
    if(bestPoint&&minDist<((typeof gateM==='number'&&isFinite(gateM))?gateM:40)) return bestPoint;
    return null;
  }catch(e){ return null; }
}

function calcDist(lat1, lng1, lat2, lng2) {
  const R = 6371e3;
  const p1 = lat1 * Math.PI/180, p2 = lat2 * Math.PI/180;
  const dp = (lat2-lat1) * Math.PI/180, dl = (lng2-lng1) * Math.PI/180;
  const a = Math.sin(dp/2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl/2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function updateUserMarkerOnMap(pos, heading) {
  const lngLat = [pos.lng, pos.lat];
  if (!userMarker) {
    const el = document.createElement('div');
    el.style.cssText = 'width:32px;height:32px;display:flex;align-items:center;justify-content:center;';
    el.innerHTML = `<svg class="user-marker-inner" style="transform: rotate(${dkArrowRot(heading)}deg); width: 24px; height: 24px;" viewBox="0 0 24 24"><path d="M12 2L22 20L12 16L2 20L12 2Z" fill="#10b981" stroke="white" stroke-width="2" stroke-linejoin="round"/></svg>`;
    userMarker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(lngLat).addTo(map);
  } else {
    userMarker.setLngLat(lngLat);
    const inner = userMarker.getElement().querySelector('.user-marker-inner');
    if (inner) inner.style.transform = `rotate(${dkArrowRot(heading)}deg)`;
  }
  gpsCircleGeoJSON = createCircleGeoJSON(pos.lng, pos.lat, pos.accuracy || 10);
  if (map.getSource('gps-circle-source')) map.getSource('gps-circle-source').setData(gpsCircleGeoJSON);
}

function animateMarkerTo(targetPos) {
  if (!userMarker) { updateUserMarkerOnMap(targetPos, targetPos.heading); return; }
  let snappedLat = targetPos.lat, snappedLng = targetPos.lng, targetHeading = targetPos.heading;
  if (currentRouteCoords && currentRouteCoords.length > 1 && lastSnapIndex < currentRouteCoords.length - 1) {
    let minDist = Infinity, bestPoint = null, bestSegmentIndex = lastSnapIndex;
    const startScan = Math.max(0, lastSnapIndex - 5);
    const endScan = Math.min(currentRouteCoords.length - 1, lastSnapIndex + 50);
    for (let i = startScan; i < endScan; i++) {
      const pt = getClosestPointOnSegment(
        { lat: targetPos.lat, lng: targetPos.lng },
        { lat: currentRouteCoords[i][0], lng: currentRouteCoords[i][1] },
        { lat: currentRouteCoords[i+1][0], lng: currentRouteCoords[i+1][1] }
      );
      const d = calcDist(targetPos.lat, targetPos.lng, pt.lat, pt.lng);
      if (d < minDist) { minDist = d; bestPoint = pt; bestSegmentIndex = i; if (i > lastSnapIndex) lastSnapIndex = i; }
    }
    if (bestPoint && minDist < dkSnapGate()) {
      const p1 = currentRouteCoords[bestSegmentIndex];
      const p2 = currentRouteCoords[bestSegmentIndex + 1];
      const angle = Math.atan2(p2[0] - p1[0], p2[1] - p1[1]);
      snappedLat = bestPoint.lat + Math.cos(angle) * 0.00003;
      snappedLng = bestPoint.lng - Math.sin(angle) * 0.00003;
      targetHeading = (angle * 180 / Math.PI) + 90;
    }
  }
  // KHONG cat currentRouteCoords nua - cat la mat tuyen goc, doi tuyen / reroute se sai + checkOffRoute sai
  // Giu nguyen tuyen day du, chi cap nhat lastSnapIndex de biet da di toi dau
  // (Neu muon an phan da di, ve layer rieng chu khong duoc slice source of truth)
  // Huy animation cu neu GPS ve lien tuc - tranh 2-3 animation chong nhau lam cham nhay loan
  try{ if(typeof _markerAnimId !== 'undefined' && _markerAnimId) cancelAnimationFrame(_markerAnimId); }catch(e){}
  const startLat = userMarker.getLngLat().lat;
  const startLng = userMarker.getLngLat().lng;
  // Neu nhay nho (<10m) thi dat thang, khong animate de khoi lag
  if(calcDist(startLat, startLng, snappedLat, snappedLng) < 10){
    userMarker.setLngLat([snappedLng, snappedLat]);
    const inner0 = userMarker.getElement().querySelector('.user-marker-inner');
    if(inner0) inner0.style.transform = `rotate(${dkArrowRot(targetHeading)}deg)`;
  } else {
    const startTime = performance.now(), duration = 350;
    const _step = (time) => {
      const progress = Math.min((time - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      const currentLat = startLat + (snappedLat - startLat) * ease;
      const currentLng = startLng + (snappedLng - startLng) * ease;
      userMarker.setLngLat([currentLng, currentLat]);
      const inner = userMarker.getElement().querySelector('.user-marker-inner');
      if (inner) inner.style.transform = `rotate(${dkArrowRot(targetHeading)}deg)`;
      if (progress < 1) _markerAnimId = requestAnimationFrame(_step);
    };
    _markerAnimId = requestAnimationFrame(_step);
  }
  gpsCircleGeoJSON = createCircleGeoJSON(snappedLng, snappedLat, targetPos.accuracy || 10);
  if (map.getSource('gps-circle-source')) map.getSource('gps-circle-source').setData(gpsCircleGeoJSON);
}

// Loc Kalman 2D (vi tri + van toc) cho GPS: tin fix tot hon fix xau (theo accuracy),
// du doan vi tri giua cac lan do bang van toc -> mui ten dung yen, khong nhay lung tung.
// Lam viec trong he met dia phuong (goc = fix dau tien). Thay cho tron co dinh 0.65/0.35.
let _kalman = null; // { refLat, refLng, x, y, vx, vy, P:[16 so], lastTs }

function _kalmanReset(lat, lng, acc, ts){
  const a = Math.max(3, Math.min(acc || 50, 300));
  _kalman = {
    refLat: lat, refLng: lng,
    x: 0, y: 0, vx: 0, vy: 0,
    P: [a*a,0,0,0, 0,a*a,0,0, 0,0,25,0, 0,0,0,25],
    lastTs: ts
  };
}
function _kalmanToMeters(lat, lng){
  const cosLat = Math.cos(_kalman.refLat * Math.PI / 180);
  return { mx: (lng - _kalman.refLng) * 111320 * cosLat, my: (lat - _kalman.refLat) * 110540 };
}
function _kalmanToLatLng(mx, my){
  const cosLat = Math.cos(_kalman.refLat * Math.PI / 180);
  return { lat: _kalman.refLat + my / 110540, lng: _kalman.refLng + mx / (111320 * cosLat) };
}
function kalmanFilterPos(lat, lng, acc, ts){
  try{
    if(!_kalman){ _kalmanReset(lat, lng, acc, ts); return { lat: lat, lng: lng }; }
    let dt = (ts - _kalman.lastTs) / 1000;
    if(!(dt >= 0)) dt = 0;
    const m = _kalmanToMeters(lat, lng);
    // Nhay xa qua (>300m) so voi uoc luong, hoac nghi qua lau (>10s) -> khoi dong lai o diem moi
    // (doi cho that / bat dau lai), tranh keo mui ten ve cho cu.
    if(Math.hypot(m.mx - _kalman.x, m.my - _kalman.y) > 300 || dt > 10){
      _kalmanReset(lat, lng, acc, ts);
      return { lat: lat, lng: lng };
    }
    // PREDICT: x += v*dt ; P = F P F' + Q (mo hinh van toc khong doi, nhieu gia toc q=3)
    if(dt > 0){
      dt = Math.min(dt, 5);
      _kalman.x += _kalman.vx * dt;
      _kalman.y += _kalman.vy * dt;
      const P = _kalman.P;
      const q = 3;
      const dt2 = dt*dt, dt3 = dt2*dt, dt4 = dt3*dt;
      const Q = [q*dt4/4, 0, q*dt3/2, 0,  0, q*dt4/4, 0, q*dt3/2,  q*dt3/2, 0, q*dt2, 0,  0, q*dt3/2, 0, q*dt2];
      const FP = [
        P[0]+dt*P[8],  P[1]+dt*P[9],  P[2]+dt*P[10], P[3]+dt*P[11],
        P[4]+dt*P[12], P[5]+dt*P[13], P[6]+dt*P[14], P[7]+dt*P[15],
        P[8], P[9], P[10], P[11],
        P[12], P[13], P[14], P[15]
      ];
      const FPF = [
        FP[0]+dt*FP[2],  FP[1]+dt*FP[3],  FP[2], FP[3],
        FP[4]+dt*FP[6],  FP[5]+dt*FP[7],  FP[6], FP[7],
        FP[8]+dt*FP[10], FP[9]+dt*FP[11], FP[10], FP[11],
        FP[12]+dt*FP[14], FP[13]+dt*FP[15], FP[14], FP[15]
      ];
      for(let i = 0; i < 16; i++) _kalman.P[i] = FPF[i] + Q[i];
    }
    // UPDATE: do = [mx, my], R = accuracy^2 (gioi han 3..300m) -> fix xau anh huong it
    const r = Math.max(3, Math.min(acc || 50, 300));
    const R = r * r;
    const P = _kalman.P;
    const S00 = P[0] + R, S01 = P[1], S10 = P[4], S11 = P[5] + R;
    const det = S00 * S11 - S01 * S10;
    if(!det || !isFinite(det)){ return _kalmanToLatLng(_kalman.x, _kalman.y); }
    const inv00 = S11 / det, inv01 = -S01 / det, inv10 = -S10 / det, inv11 = S00 / det;
    const K00 = P[0]*inv00 + P[1]*inv10, K01 = P[0]*inv01 + P[1]*inv11;
    const K10 = P[4]*inv00 + P[5]*inv10, K11 = P[4]*inv01 + P[5]*inv11;
    const K20 = P[8]*inv00 + P[9]*inv10, K21 = P[8]*inv01 + P[9]*inv11;
    const K30 = P[12]*inv00 + P[13]*inv10, K31 = P[12]*inv01 + P[13]*inv11;
    const y0 = m.mx - _kalman.x, y1 = m.my - _kalman.y;
    _kalman.x += K00*y0 + K01*y1;
    _kalman.y += K10*y0 + K11*y1;
    _kalman.vx += K20*y0 + K21*y1;
    _kalman.vy += K30*y0 + K31*y1;
    _kalman.P = [
      P[0]-K00*P[0]-K01*P[4], P[1]-K00*P[1]-K01*P[5], P[2]-K00*P[2]-K01*P[6], P[3]-K00*P[3]-K01*P[7],
      P[4]-K10*P[0]-K11*P[4], P[5]-K10*P[1]-K11*P[5], P[6]-K10*P[2]-K11*P[6], P[7]-K10*P[3]-K11*P[7],
      P[8]-K20*P[0]-K21*P[4], P[9]-K20*P[1]-K21*P[5], P[10]-K20*P[2]-K21*P[6], P[11]-K20*P[3]-K21*P[7],
      P[12]-K30*P[0]-K31*P[4], P[13]-K30*P[1]-K31*P[5], P[14]-K30*P[2]-K31*P[6], P[15]-K30*P[3]-K31*P[7]
    ];
    _kalman.lastTs = ts;
    return _kalmanToLatLng(_kalman.x, _kalman.y);
  }catch(e){
    return { lat: lat, lng: lng };
  }
}
// === END BO LOC KALMAN GPS ===

// ================= GPS-PRECISION v157: MAP MATCHING + DEAD RECKONING + LA BAN + DO CHINH XAC =================
// lastSnappedPos: vi tri da bam len tuyen (dung cho marker/camera/HUD). lastUserPos van giu fix tho (Kalman)
// de checkOffRoute do dung khoang cach that den tuyen.
let lastSnappedPos = null; // {lat, lng, heading, distToRoute, ts} | null
let _drActive = false, _drExpired = false, _drStartTs = 0, _drLastTickTs = 0, _drSegIdx = 0, _drSpeed = 0, _drPos = null, _drWatchdogId = null;
let _compassHeading = null, _compassListenerOn = false;

// Bam 1 fix GPS len tuyen hien tai. Tra {lat, lng, dist} hoac null.
// Dung chung gate voi marker (dkSnapGate: theo accuracy, 40..150m) de marker va HUD khop nhau.
function snapPosToRoute(lat, lng){
  try{
    if(typeof isNavigating === 'undefined' || !isNavigating) return null;
    if(!currentRouteCoords || currentRouteCoords.length < 2) return null;
    const gate = (typeof dkSnapGate === 'function') ? dkSnapGate() : 40;
    const pt = dkSnapPointOnRoute(lat, lng, gate);
    if(!pt) return null;
    return { lat: pt.lat, lng: pt.lng, dist: calcDist(lat, lng, pt.lat, pt.lng) };
  }catch(e){ return null; }
}

// --- La ban IMU: huong tu cam bien khi GPS khong co heading / toc do thap. ---
function _compassOnEvent(e){
  try{
    let h = null;
    if(e && typeof e.webkitCompassHeading === 'number' && isFinite(e.webkitCompassHeading)) h = e.webkitCompassHeading;
    else if(e && e.absolute && typeof e.alpha === 'number' && isFinite(e.alpha)) h = (360 - e.alpha) % 360;
    if(h === null || !isFinite(h)) return;
    if(_compassHeading === null) _compassHeading = h;
    else { const d = ((h - _compassHeading + 540) % 360) - 180; _compassHeading = (_compassHeading + d * 0.3 + 360) % 360; }
  }catch(err){}
}
function requestCompassPermission(){
  try{
    if(_compassListenerOn) return;
    if(typeof DeviceOrientationEvent === 'undefined') return;
    const start = () => { try{ window.addEventListener('deviceorientation', _compassOnEvent, true); _compassListenerOn = true; }catch(err){} };
    if(typeof DeviceOrientationEvent.requestPermission === 'function'){
      DeviceOrientationEvent.requestPermission().then(s => { if(s === 'granted') start(); }).catch(()=>{});
    } else start();
  }catch(err){}
}
function compassHeading(){
  try{ return (typeof _compassHeading === 'number' && isFinite(_compassHeading)) ? _compassHeading : null; }catch(e){ return null; }
}

// --- Dead reckoning: chay doc tuyen khi mat GPS (ham/cau vuot). ---
function _drRouteSpeed(){
  try{
    if(typeof smoothedSpeed === 'number' && smoothedSpeed > 2) return smoothedSpeed;
    const d = (typeof currentRouteData !== 'undefined' && currentRouteData && currentRouteData.distance) || 0;
    const t = (typeof currentRouteData !== 'undefined' && currentRouteData && currentRouteData.duration) || 0;
    if(d > 0 && t > 0){ const v = d / t; if(v > 1 && v < 40) return v; }
  }catch(e){}
  return 8;
}
function _drAdvance(dtSec){
  try{
    if(!_drPos || !currentRouteCoords || currentRouteCoords.length < 2) return null;
    let remain = Math.max(0, _drSpeed) * Math.max(0, dtSec);
    let idx = Math.max(0, Math.min(_drSegIdx, currentRouteCoords.length - 2));
    let cur = { lat: _drPos.lat, lng: _drPos.lng };
    let guard = 0;
    while(remain > 0 && idx < currentRouteCoords.length - 1 && guard++ < 2000){
      const b = { lat: currentRouteCoords[idx+1][0], lng: currentRouteCoords[idx+1][1] };
      const segLen = calcDist(cur.lat, cur.lng, b.lat, b.lng);
      if(segLen <= 0.5){ idx++; cur = { lat: b.lat, lng: b.lng }; continue; }
      if(remain < segLen){
        const f = remain / segLen;
        cur = { lat: cur.lat + (b.lat - cur.lat) * f, lng: cur.lng + (b.lng - cur.lng) * f };
        remain = 0;
      } else {
        cur = { lat: b.lat, lng: b.lng };
        remain -= segLen;
        idx++;
      }
    }
    _drSegIdx = Math.min(idx, currentRouteCoords.length - 2);
    _drPos = cur;
    return { lat: cur.lat, lng: cur.lng };
  }catch(e){ return null; }
}
function _drShowLost(show, expired){
  try{
    const el = document.getElementById('hudGpsLost');
    if(!el) return;
    if(!show){ el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.textContent = expired ? '📡 Mất GPS — đã dừng ước tính' : '📡 Đang mất GPS — ước tính vị trí';
  }catch(e){}
}
function _drStop(){
  try{
    if(_drActive || _drExpired){ _drActive = false; _drExpired = false; _drPos = null; _drShowLost(false, false); }
  }catch(e){}
}
function _drTick(){
  try{
    if(typeof isNavigating === 'undefined' || !isNavigating){ _drStop(); return; }
    if(!currentRouteCoords || currentRouteCoords.length < 2){ _drStop(); return; }
    if(!_gpsLastAcceptedAt) return;
    const gap = (Date.now() - _gpsLastAcceptedAt) / 1000;
    if(gap <= 5){ _drStop(); return; }
    if(!_drActive){
      const base = (lastSnappedPos && typeof lastSnappedPos.lat === 'number') ? lastSnappedPos : lastUserPos;
      if(!base || typeof base.lat !== 'number') return;
      _drActive = true; _drExpired = false;
      _drStartTs = Date.now(); _drLastTickTs = Date.now();
      _drPos = { lat: base.lat, lng: base.lng };
      _drSegIdx = (typeof lastSnapIndex === 'number') ? lastSnapIndex : 0;
      _drSpeed = _drRouteSpeed();
      _drShowLost(true, false);
    }
    const now = Date.now();
    if((now - _drStartTs) / 1000 > 60){ _drExpired = true; _drShowLost(true, true); return; }
    const dt = (now - _drLastTickTs) / 1000;
    _drLastTickTs = now;
    const p = _drAdvance(dt);
    if(!p) return;
    const drPos = { lat: p.lat, lng: p.lng, speed: _drSpeed, accuracy: 25, heading: (lastUserPos && lastUserPos.heading) || 0, ts: now };
    try{ animateMarkerTo(drPos); }catch(e){}
    try{
      const isNavNow = (typeof isNavigating !== 'undefined' && isNavigating) || (document.body && document.body.classList.contains('google-nav'));
      if(isNavNow && typeof navFollowMode !== 'undefined' && navFollowMode === 'first-person' && typeof updateNavCamera === 'function' && !_isUserDraggingMap){
        updateNavCamera(drPos, drPos.heading || 0);
      }
    }catch(e){}
    try{ updateNextManeuverHUD(p.lat, p.lng); }catch(e){}
  }catch(e){}
}
function _drStartWatchdog(){
  try{ if(_drWatchdogId) return; _drWatchdogId = setInterval(_drTick, 1000); }catch(e){}
}

// --- Hien do chinh xac GPS tren HUD: ±Xm + Tot/Kha/Kem. ---
function updateGpsAccuracyHUD(acc){
  try{
    const el = document.getElementById('hudGpsAcc');
    if(!el) return;
    if(acc === null || acc === undefined || !isFinite(acc)){ el.textContent = 'GPS ±—'; el.className = ''; return; }
    const a = Math.round(acc);
    const lvl = (a < 10) ? 'Tốt' : (a <= 25 ? 'Khá' : 'Kém');
    el.textContent = 'GPS ±' + a + 'm · ' + lvl;
    el.className = (a < 10) ? 'acc-good' : (a <= 25 ? 'acc-fair' : 'acc-poor');
  }catch(e){}
}
// ================= END GPS-PRECISION v157 =================

// [v193] Bam len duong ngay tren may: dung geometry duong trong vector tile
// dang hien tren ban do. Ca 2 style (MapTiler 'Streets' + TrackAsia) deu co
// source-layer 'road' (da kiem chung truc tiep tu style JSON qua Worker).
// Khong goi server, khong can Codespace/Valhalla.
function dkIsRoadFeature(f){
  try{
    const sl = String((f && f.sourceLayer) || '').toLowerCase();
    if(sl === 'railway' || sl === 'road_label' || sl === 'pathway') return false;
    if(sl === 'road' || sl === 'roads' || sl === 'transportation' || sl === 'transport') return true;
    const p = (f && f.properties) || {};
    if(p.highway || p.road || p.route) return true;
    const cls = String(p.class || p.type || p.kind || '').toLowerCase();
    if(!cls) return false;
    if(cls === 'rail' || cls === 'ferry' || cls === 'aerialway' || cls === 'railway') return false;
    return ['motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','minor','service','track','residential','unclassified','living_street','road','street','path','pedestrian','cycleway','footway'].indexOf(cls) >= 0;
  }catch(e){ return false; }
}

function dkSegBearing(aLat, aLng, bLat, bLng){
  try{
    const dLng = (bLng - aLng) * Math.cos(aLat * Math.PI / 180);
    const dLat = bLat - aLat;
    if(dLng === 0 && dLat === 0) return 0;
    let brg = Math.atan2(dLng, dLat) * 180 / Math.PI;
    if(brg < 0) brg += 360;
    return brg;
  }catch(e){ return 0; }
}

// Chenh huong duong vs huong chay, khong phan biet chieu (duong 2 chieu).
function dkAngleDiff(brg, heading){
  try{
    let d = Math.abs(((brg - heading) % 180 + 180) % 180);
    if(d > 90) d = 180 - d;
    return d;
  }catch(e){ return 0; }
}

// Khoang cach gan dung giua 2 doan (min 4 khoang cach dau-mut -> doan kia).
function dkSegDist(a1, a2, b1, b2){
  try{
    const refs = [a1, a2, b1, b2];
    const cps = [
      getClosestPointOnSegment(a1, b1, b2),
      getClosestPointOnSegment(a2, b1, b2),
      getClosestPointOnSegment(b1, a1, a2),
      getClosestPointOnSegment(b2, a1, a2)
    ];
    let m = Infinity;
    for(let i = 0; i < 4; i++){
      if(!cps[i]) continue;
      const d = calcDist(refs[i].lat, refs[i].lng, cps[i].lat, cps[i].lng);
      if(d < m) m = d;
    }
    return m;
  }catch(e){ return Infinity; }
}

function dkCacheSeg(aLat, aLng, bLat, bLng){
  try{
    const k = Math.round(aLat * 1e5) + ',' + Math.round(aLng * 1e5) + ',' + Math.round(bLat * 1e5) + ',' + Math.round(bLng * 1e5);
    for(let i = 0; i < _dkFreeSegCache.length; i++){ if(_dkFreeSegCache[i].k === k) return; }
    _dkFreeSegCache.push({ k: k, aLat: aLat, aLng: aLng, bLat: bLat, bLng: bLng, ts: Date.now() });
    if(_dkFreeSegCache.length > 300) _dkFreeSegCache.splice(0, _dkFreeSegCache.length - 300);
  }catch(e){}
}

// [v195] class + tang cau/ham cua 1 feature duong (MapTiler: class/brunnel,
// TrackAsia: class/structure — da kiem chung tu style JSON cua ca 2).
function dkFeatClass(f){
  try{
    const p = (f && f.properties) || {};
    return String(p.class || p.kind || p.subclass || '').toLowerCase();
  }catch(e){ return ''; }
}
function dkFeatLevel(f){
  try{
    const p = (f && f.properties) || {};
    const v = String(p.brunnel || p.structure || '').toLowerCase();
    if(v === 'bridge' || v === 'tunnel' || v === 'ford') return v;
    return '';
  }catch(e){ return ''; }
}
function dkSegKey(seg){
  try{ return Math.round(seg.aLat * 1e5) + ',' + Math.round(seg.aLng * 1e5) + ',' + Math.round(seg.bLat * 1e5) + ',' + Math.round(seg.bLng * 1e5); }catch(e){ return ''; }
}
// Hinh chieu len DUONG THANG qua a-b (khong kep trong doan): t<0 truoc a, t>1 sau b.
function dkProjectOnLine(p, a, b){
  try{
    const kx = Math.cos(p.lat * Math.PI / 180);
    const ax = a.lng * kx, ay = a.lat, bx = b.lng * kx, by = b.lat, px = p.lng * kx, py = p.lat;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    if(len2 === 0) return { lat: a.lat, lng: a.lng, t: 0 };
    const t = ((px - ax) * dx + (py - ay) * dy) / len2;
    return { lat: ay + t * dy, lng: (ax + t * dx) / kx, t: t };
  }catch(e){ return null; }
}

// [v194] Bam tren may 3 tang: (1) khung nhin, (2) moi tile da tai, (3) bo nho
// doan duong da thay. Loc huong chay (lech >60 do bi phat diem) + lien tuc
// (doan xa doan truoc >25m bi phat diem, tru khi diem tho lech khoi diem bam
// >12m 3 lan lien tiep — xe that su doi duong).
function dkTileSnap(lat, lng, heading){
  try{
    if(!map || typeof map.queryRenderedFeatures !== 'function') return null;
    _dkTileSnapCallNo++;
    const callNo = _dkTileSnapCallNo;
    const hasHeading = (typeof heading === 'number' && isFinite(heading));
    const useContinuity = (_dkFreeSnapOff < 3);
    const lastSeg = _dkFreeSnapSeg;
    let best = null, bestScore = Infinity, bestD = Infinity, bestSeg = null;
    let bestContPen = false, bestCls = '', bestLevel = '';
    const consider = function(aLat, aLng, bLat, bLng, cacheIt, cls, level){
      const cp = getClosestPointOnSegment({ lat: lat, lng: lng }, { lat: aLat, lng: aLng }, { lat: bLat, lng: bLng });
      if(!cp) return;
      const d = calcDist(lat, lng, cp.lat, cp.lng);
      if(d > 80) return;
      if(cacheIt && d <= 100) dkCacheSeg(aLat, aLng, bLat, bLng);
      let score = d;
      if(hasHeading){
        const ang = dkAngleDiff(dkSegBearing(aLat, aLng, bLat, bLng), heading);
        if(ang > 60) score += 40;
      }
      let contPen = false;
      if(useContinuity && lastSeg){
        const nearLast = _dkFreeSnap && calcDist(_dkFreeSnap.lat, _dkFreeSnap.lng, cp.lat, cp.lng) <= 12;
        if(!nearLast){
          const sd = dkSegDist({ lat: aLat, lng: aLng }, { lat: bLat, lng: bLng }, { lat: lastSeg.aLat, lng: lastSeg.aLng }, { lat: lastSeg.bLat, lng: lastSeg.bLng });
          if(sd > 25){ score += 40; contPen = true; }
        }
      }
      if(cls && _dkFreeSnapClass && cls !== _dkFreeSnapClass) score += 25;
      if(level && _dkFreeSnapLevel && level !== _dkFreeSnapLevel) score += 25;
      if(score < bestScore){ bestScore = score; best = cp; bestD = d; bestSeg = { aLat: aLat, aLng: aLng, bLat: bLat, bLng: bLng }; bestContPen = contPen; bestCls = cls || ''; bestLevel = level || ''; }
    };
    // [v195] Chap nhan ket qua 1 tang, kem giu doi duong: ung vien doi duong
    // thang (bi phat lien tuc) phai thang 2 lan query lien tiep moi duoc nhan.
    const finish = function(gate){
      if(!best || bestD > gate) return null;
      const key = dkSegKey(bestSeg);
      const lastKey = lastSeg ? dkSegKey(lastSeg) : null;
      if(lastKey && key !== lastKey && bestContPen && useContinuity){
        if(_dkFreeSnapSwitch && _dkFreeSnapSwitch.key === key && _dkFreeSnapSwitch.callNo < callNo){
          _dkFreeSnapSwitch = null;
          return { lat: best.lat, lng: best.lng, dist: bestD, seg: bestSeg, cls: bestCls, level: bestLevel };
        }
        _dkFreeSnapSwitch = { key: key, callNo: callNo };
        return 'hold';
      }
      _dkFreeSnapSwitch = null;
      return { lat: best.lat, lng: best.lng, dist: bestD, seg: bestSeg, cls: bestCls, level: bestLevel };
    };
    const scanFeature = function(f, cacheIt){
      if(!dkIsRoadFeature(f)) return;
      const cls = dkFeatClass(f), level = dkFeatLevel(f);
      const g = f.geometry;
      if(!g) return;
      const lines = g.type === 'LineString' ? [g.coordinates] : (g.type === 'MultiLineString' ? g.coordinates : null);
      if(!lines) return;
      for(let li = 0; li < lines.length; li++){
        const line = lines[li];
        for(let si = 0; si < line.length - 1; si++){
          const a = line[si], b = line[si + 1];
          if(!a || !b) continue;
          consider(a[1], a[0], b[1], b[0], cacheIt, cls, level);
        }
      }
    };
    const zoom = (typeof map.getZoom === 'function') ? map.getZoom() : 99;
    // Tang 1: khung nhin (chinh xac nhat), zoom >= 14
    if(zoom >= 14 && typeof map.project === 'function'){
      const pt = map.project([lng, lat]);
      const R = 60;
      const feats = map.queryRenderedFeatures([[pt.x - R, pt.y - R], [pt.x + R, pt.y + R]]);
      if(feats) for(let i = 0; i < feats.length; i++) scanFeature(feats[i], true);
      const _r1 = finish(50);
      if(_r1 && _r1 !== 'hold') return _r1;
    }
    const gate = (zoom >= 14) ? 50 : 80;
    // Tang 2: moi tile da tai (ke ca ngoai man hinh), zoom >= 12
    if(zoom >= 12){
      try{
        const style = map.getStyle();
        const srcs = style ? style.sources : null;
        if(srcs){
          const ids = Object.keys(srcs);
          for(let s = 0; s < ids.length; s++){
            if(srcs[ids[s]].type !== 'vector') continue;
            let sfeats = null;
            try{ sfeats = map.querySourceFeatures(ids[s], { sourceLayer: 'road' }); }catch(e2){ sfeats = null; }
            if(!sfeats) continue;
            for(let i = 0; i < sfeats.length; i++){
              const g = sfeats[i].geometry;
              if(!g) continue;
              const lines = g.type === 'LineString' ? [g.coordinates] : (g.type === 'MultiLineString' ? g.coordinates : null);
              if(!lines) continue;
              let near = false;
              for(let li = 0; li < lines.length && !near; li++){
                const line = lines[li];
                for(let si = 0; si < line.length && !near; si++){
                  const c = line[si];
                  if(Math.abs(c[1] - lat) < 0.003 && Math.abs(c[0] - lng) < 0.003) near = true;
                }
              }
              if(!near) continue;
              scanFeature(sfeats[i], false);
            }
          }
        }
      }catch(e){}
      const _r2 = finish(gate);
      if(_r2 && _r2 !== 'hold') return _r2;
    }
    // Tang 3: bo nho doan duong da thay (120s)
    try{
      const nowC = Date.now();
      _dkFreeSegCache = _dkFreeSegCache.filter(function(s){ return (nowC - s.ts) < 120000; });
      for(let i = 0; i < _dkFreeSegCache.length; i++){
        const s = _dkFreeSegCache[i];
        const mLat = (s.aLat + s.bLat) / 2, mLng = (s.aLng + s.bLng) / 2;
        if(Math.min(Math.abs(s.aLat - lat), Math.abs(s.bLat - lat), Math.abs(mLat - lat)) > 0.002) continue;
        if(Math.min(Math.abs(s.aLng - lng), Math.abs(s.bLng - lng), Math.abs(mLng - lng)) > 0.002) continue;
        consider(s.aLat, s.aLng, s.bLat, s.bLng, false, '', '');
      }
      const _r3 = finish(50);
      if(_r3 && _r3 !== 'hold') return _r3;
    }catch(e){}
    if(!best) _dkFreeSnapSwitch = null;
    // Tang 4 [v195]: keo dai doan cu khi mat gach (gia dinh xe van tren duong cu)
    if(lastSeg && _dkFreeSnap && (Date.now() - _dkFreeSnap.ts) < 10000){
      const _a = { lat: lastSeg.aLat, lng: lastSeg.aLng }, _b = { lat: lastSeg.bLat, lng: lastSeg.bLng };
      const _pr = dkProjectOnLine({ lat: lat, lng: lng }, _a, _b);
      if(_pr){
        const _endD = Math.min(calcDist(_pr.lat, _pr.lng, _a.lat, _a.lng), calcDist(_pr.lat, _pr.lng, _b.lat, _b.lng));
        const _beyond = (_pr.t < 0 || _pr.t > 1) ? _endD : 0;
        const _d = calcDist(lat, lng, _pr.lat, _pr.lng);
        const _aligned = !hasHeading || dkAngleDiff(dkSegBearing(_a.lat, _a.lng, _b.lat, _b.lng), heading) <= 60;
        if(_d <= 30 && _beyond <= 100 && _aligned){
          return { lat: _pr.lat, lng: _pr.lng, dist: _d, seg: lastSeg, cls: _dkFreeSnapClass, level: _dkFreeSnapLevel };
        }
      }
    }
    return null;
  }catch(e){ return null; }
}

// [v195] Tai truoc gach phia truoc dau xe khi chay nhanh (toi da 12 vien/5s),
// de xe toi noi la co san du lieu bam. Dung dung template tile cua style dang
// chay (doc tu source tren map, kem maxzoom), chi fetch de lam am cache.
function dkPrefetchAhead(lat, lng, heading, speed){
  try{
    if(!map || typeof map.getStyle !== 'function' || typeof map.getZoom !== 'function') return;
    if(!(speed >= 8) || !(typeof heading === 'number' && isFinite(heading))) return;
    const now = Date.now();
    if(now - _dkPrefetchAt < 5000) return;
    _dkPrefetchAt = now;
    const style = map.getStyle();
    const srcs = style ? style.sources : null;
    if(!srcs) return;
    let tmpl = null, maxz = 14;
    const ids = Object.keys(srcs);
    for(let i = 0; i < ids.length; i++){
      const s = srcs[ids[i]];
      if(s.type !== 'vector' || !s.tiles || !s.tiles.length) continue;
      if(dkOffIsOverlayTemplate(s.tiles[0])) continue;
      tmpl = s.tiles[0];
      if(typeof s.maxzoom === 'number') maxz = s.maxzoom;
      break;
    }
    if(!tmpl){
      // Style dung TileJSON (getStyle khong tra san tiles): lay tu cache, chua co
      // thi kich hoat tai roi doi lan goi sau (toi da 5s).
      const cached = dkOffCachedTemplate(style);
      if(cached){ tmpl = cached.tmpl; maxz = cached.maxz; }
      else { try{ dkOffResolveTemplates(style, false); }catch(e){} return; }
    }
    if(!tmpl || tmpl.indexOf('{z}') < 0) return;
    let z = Math.round(map.getZoom());
    if(!(z >= 12)) z = 14;
    if(z > maxz) z = maxz;
    if(z < 12) z = 12;
    const brg = heading * Math.PI / 180;
    const ahead = Math.min(1500, Math.max(300, speed * 10));
    const cosLat = Math.cos(lat * Math.PI / 180);
    const cLat = lat + (ahead * Math.cos(brg)) / 111320;
    const cLng = lng + (ahead * Math.sin(brg)) / (111320 * cosLat);
    const half = 250;
    const cosCLat = Math.cos(cLat * Math.PI / 180);
    const corners = [
      [cLat + half / 111320, cLng - half / (111320 * cosCLat)],
      [cLat + half / 111320, cLng + half / (111320 * cosCLat)],
      [cLat - half / 111320, cLng - half / (111320 * cosCLat)],
      [cLat - half / 111320, cLng + half / (111320 * cosCLat)],
      [lat, lng]
    ];
    const toTile = function(la, ln){
      const n = Math.pow(2, z);
      const x = Math.floor((ln + 180) / 360 * n);
      const s = Math.sin(la * Math.PI / 180);
      const y = Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n);
      return [x, y];
    };
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for(let i = 0; i < corners.length; i++){
      const t = toTile(corners[i][0], corners[i][1]);
      if(t[0] < minX) minX = t[0];
      if(t[0] > maxX) maxX = t[0];
      if(t[1] < minY) minY = t[1];
      if(t[1] > maxY) maxY = t[1];
    }
    let sent = 0;
    for(let x = minX; x <= maxX && sent < 12; x++){
      for(let y = minY; y <= maxY && sent < 12; y++){
        const key = z + '/' + x + '/' + y;
        if(_dkPrefetchTiles[key] && (now - _dkPrefetchTiles[key]) < 60000) continue;
        _dkPrefetchTiles[key] = now;
        const url = tmpl.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
        try{ fetch(url).catch(function(){}); }catch(e){}
        sent++;
      }
    }
    try{
      const keys = Object.keys(_dkPrefetchTiles);
      if(keys.length > 200){ for(let i = 0; i < keys.length; i++){ if(now - _dkPrefetchTiles[keys[i]] >= 60000) delete _dkPrefetchTiles[keys[i]]; } }
    }catch(e){}
  }catch(e){}
}

/* ========== BAN DO NGOAI TUYEN KIEU GOOGLE (v196) ========== */
// Nguoi dung khoanh vung tren ban do -> tai gach + font + icon + code app vao
// Cache Storage (khong het han) -> service worker phuc vu khi mat mang.
// Offline chi xem ban do + dinh vi + bam duong; chi duong/tim kiem/AI van can mang.
const DK_OFF_CACHE = 'drivekit-offline-v1';
const DK_OFF_META = 'drivekit_offline_packs';
const DK_OFF_MAX_TILES = 6000;
const DK_OFF_ZMIN = 10;
const DK_OFF_AVG_TILE_BYTES = 35000;
var dkOffDownloading = false;
var dkOffAbort = null;
var dkOffOpen = false;
var dkOffListeners = false;
var dkOffLastEst = null;

function dkOffMeta() { try { return JSON.parse(localStorage.getItem(DK_OFF_META) || '[]'); } catch (e) { return []; } }
function dkOffSaveMeta(list) { try { localStorage.setItem(DK_OFF_META, JSON.stringify(list)); } catch (e) {} }
function dkOffEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function dkOffFmtBytes(n) {
  if (!isFinite(n) || n <= 0) return '0 KB';
  if (n < 1048576) return Math.max(1, Math.round(n / 1024)) + ' KB';
  return (n / 1048576).toFixed(n >= 10485760 ? 0 : 1) + ' MB';
}
function dkOffLngLatToTile(lng, lat, z) {
  const n = Math.pow(2, z);
  const x = Math.floor((lng + 180) / 360 * n);
  const s = Math.sin(lat * Math.PI / 180);
  const y = Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n);
  return [x, y];
}
function dkOffTileCount(bbox, zMin, zMax) {
  let total = 0;
  for (let z = zMin; z <= zMax; z++) {
    const a = dkOffLngLatToTile(bbox[0], bbox[3], z);
    const b = dkOffLngLatToTile(bbox[2], bbox[1], z);
    total += (b[0] - a[0] + 1) * (b[1] - a[1] + 1);
  }
  return total;
}
function dkOffTileList(bbox, zMin, zMax) {
  const list = [];
  for (let z = zMin; z <= zMax; z++) {
    const a = dkOffLngLatToTile(bbox[0], bbox[3], z);
    const b = dkOffLngLatToTile(bbox[2], bbox[1], z);
    for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) list.push([z, x, y]);
  }
  return list;
}
// Zoom toi da duoc phep theo maxzoom cua style (TileJSON). Kiem chung live
// 2026-12-05: TrackAsia maxzoom 16 (gach z16 ve 200), MapTiler maxzoom 15,
// ca hai deu tra 400 o z17 -> KHONG cho chon 17; gioi han theo style.
function dkOffZoomOptions(styleMaxz) {
  const cap = (typeof styleMaxz === 'number' && isFinite(styleMaxz)) ? Math.floor(styleMaxz) : 15;
  const out = [];
  [13, 14, 15, 16, 17].forEach(function (z) { if (z <= cap) out.push(z); });
  return out.length ? out : [cap];
}
function dkOffDefaultName() { return 'Gói ' + new Date().toLocaleDateString('vi-VN'); }
function dkOffEstSummary(bbox, zMax, nTemplates) {
  const count = dkOffTileCount(bbox, DK_OFF_ZMIN, zMax);
  const jobs = count * nTemplates;
  return { count: count, jobs: jobs, over: jobs > DK_OFF_MAX_TILES, bytes: jobs * DK_OFF_AVG_TILE_BYTES };
}
function dkOffRectBbox() {
  const r = document.getElementById('dkOffRect');
  const cr = r.getBoundingClientRect();
  const sw = map.unproject([cr.left, cr.bottom]);
  const ne = map.unproject([cr.right, cr.top]);
  return [sw.lng, sw.lat, ne.lng, ne.lat];
}
var dkOffTileJsonCache = {}; // url TileJSON -> {tj, at} (tj null neu lan truoc tai loi)
var DK_OFF_TILEJSON_TTL = 10 * 60 * 1000;
function dkOffIsOverlayTemplate(tmpl) { return /mapillary|\/api\/traffic\//i.test(String(tmpl || '')); }
// GIAI QUYET GOC: map.getStyle() KHONG tra san tiles cua source dung TileJSON
// (chi co url) — nen phai tai chinh TileJSON de lay template. Cac source them
// luc chay (Mapillary/traffic) co san tiles thi van lay truc tiep.
async function dkOffResolveTemplates(style, fresh) {
  const out = [];
  const seen = {};
  const srcs = (style && style.sources) || {};
  const ids = Object.keys(srcs);
  for (let i = 0; i < ids.length; i++) {
    const s = srcs[ids[i]];
    if (!s) continue;
    let tmpl = null, maxz = 14;
    if (s.tiles && s.tiles.length) {
      tmpl = s.tiles[0];
      if (typeof s.maxzoom === 'number') maxz = s.maxzoom;
    } else if (s.url) {
      try {
        let entry = dkOffTileJsonCache[s.url];
        if (!entry || fresh || (Date.now() - entry.at > DK_OFF_TILEJSON_TTL)) {
          let tj = null;
          try {
            const res = await fetch(s.url);
            if (res && res.ok) { const j = await res.json(); if (j && j.tiles && j.tiles.length) tj = j; }
          } catch (e) {}
          entry = { tj: tj, at: Date.now() };
          dkOffTileJsonCache[s.url] = entry;
        }
        if (entry.tj) {
          tmpl = entry.tj.tiles[0];
          if (typeof entry.tj.maxzoom === 'number') maxz = entry.tj.maxzoom;
        }
      } catch (e) {}
    }
    if (!tmpl || tmpl.indexOf('{z}') < 0) continue;
    if (dkOffIsOverlayTemplate(tmpl)) continue;
    if (!seen[tmpl]) { seen[tmpl] = 1; out.push({ tmpl: tmpl, maxz: maxz }); }
  }
  return out;
}
function dkOffCachedTemplate(style) {
  try {
    const srcs = (style && style.sources) || {};
    const ids = Object.keys(srcs);
    for (let i = 0; i < ids.length; i++) {
      const s = srcs[ids[i]];
      if (!s || s.type !== 'vector') continue;
      if (s.tiles && s.tiles.length) {
        if (dkOffIsOverlayTemplate(s.tiles[0])) continue;
        return { tmpl: s.tiles[0], maxz: (typeof s.maxzoom === 'number' ? s.maxzoom : 14) };
      }
      if (s.url) {
        const entry = dkOffTileJsonCache[s.url];
        if (entry && entry.tj && entry.tj.tiles && entry.tj.tiles.length && !dkOffIsOverlayTemplate(entry.tj.tiles[0])) {
          return { tmpl: entry.tj.tiles[0], maxz: (typeof entry.tj.maxzoom === 'number' ? entry.tj.maxzoom : 14) };
        }
      }
    }
  } catch (e) {}
  return null;
}
function dkOffStyleInfo() {
  let st = null;
  try { st = map.getStyle(); } catch (e) {}
  const name = (st && st.name) || 'Bản đồ';
  let provider = 'maptiler';
  if (/trackasia/i.test(name)) provider = 'trackasia';
  else if (/satellite/i.test(name)) provider = 'satellite';
  return { name: name, provider: provider, styleUrl: WORKER_URL + '/api/style?provider=' + provider, glyphs: st ? st.glyphs : null, sprite: st ? st.sprite : null, style: st };
}
function dkOffAssetUrls(info) {
  const urls = [];
  const seen = {};
  const add = function (u) { if (u && !seen[u]) { seen[u] = 1; urls.push(String(u)); } };
  add(info.styleUrl);
  const st = info.style || {};
  Object.keys(st.sources || {}).forEach(function (id) { const s = st.sources[id]; if (s && s.url) add(s.url); });
  const stacks = {};
  (st.layers || []).forEach(function (l) {
    const f = l.layout && l.layout['text-font'];
    if (Array.isArray(f)) f.forEach(function (x) { stacks[x] = 1; });
  });
  if (info.glyphs) {
    Object.keys(stacks).forEach(function (stack) {
      ['0-255', '256-511', '7680-7935'].forEach(function (range) {
        add(String(info.glyphs).replace('{fontstack}', encodeURIComponent(stack)).replace('{range}', range));
      });
    });
  }
  const sprites = Array.isArray(st.sprite) ? st.sprite : (st.sprite ? [st.sprite] : []);
  sprites.forEach(function (sp) {
    const u = typeof sp === 'string' ? sp : sp.url;
    if (!u) return;
    add(u + '.json'); add(u + '.png'); add(u + '@2x.json'); add(u + '@2x.png');
  });
  add('./'); add('./index.html');
  try {
    document.querySelectorAll('script[src]').forEach(function (el) {
      const src = el.src || '';
      if (/app\.js|dictionary\.js|market\.js|rest_area\.js|poi-categories\.js/.test(src)) add(src);
    });
    document.querySelectorAll('link[rel="stylesheet"]').forEach(function (el) { if (el.href) add(el.href); });
    const man = document.querySelector('link[rel="manifest"]');
    if (man && man.href) add(man.href);
  } catch (e) {}
  return urls;
}
var dkOffEstSeq = 0;
async function dkOffRefreshEst() {
  if (!map || !dkOffOpen) return;
  const seq = ++dkOffEstSeq;
  try {
    const bbox = dkOffRectBbox();
    const zMax = dkOffSelZoom || 14;
    const info = dkOffStyleInfo();
    const templates = await dkOffResolveTemplates(info.style, true);
    if (seq !== dkOffEstSeq || !dkOffOpen) return;
    dkOffRenderZoomOpts(templates);
    const s = dkOffEstSummary(bbox, zMax, templates.length);
    const count = s.count, jobs = s.jobs, over = s.over;
    const nameEl = document.getElementById('dkOffStyleName');
    if (nameEl) nameEl.textContent = info.name;
    const el = document.getElementById('dkOffEst');
    if (el) el.innerHTML = 'Vùng chọn: <b>' + count.toLocaleString('vi-VN') + ' viên gạch</b> • <b>' + jobs.toLocaleString('vi-VN') + ' lượt tải</b> • khoảng <b>' + dkOffFmtBytes(s.bytes) + '</b>' + (over ? '<br><span style="color:var(--danger); font-weight:600;">Vùng quá lớn, hãy thu nhỏ khung hoặc giảm zoom tối đa.</span>' : '') + (templates.length ? '' : '<br><span style="color:var(--danger); font-weight:600;">Chưa lấy được đường tải gạch, hãy đợi bản đồ tải xong rồi thử lại.</span>');
    const btn = document.getElementById('dkOffDownloadBtn');
    if (btn) btn.disabled = over || dkOffDownloading || !templates.length;
    dkOffLastEst = { bbox: bbox, zMax: zMax, count: count, jobs: jobs, over: over };
  } catch (e) {}
}
var dkOffSelZoom = 14;
var dkOffLastZoomCap = 15;
var dkOffLastZoomKey = '';
var dkOffExpanded = false;
var dkOffListShown = false;
function dkOffRenderZoomOpts(templates) {
  const wrap = document.getElementById('dkOffZoomOpts');
  if (!wrap) return;
  let cap = dkOffLastZoomCap;
  if (templates && templates.length) {
    cap = templates[0].maxz;
    for (let i = 1; i < templates.length; i++) if (templates[i].maxz < cap) cap = templates[i].maxz;
    dkOffLastZoomCap = cap;
  }
  const opts = dkOffZoomOptions(cap);
  const key = opts.join(',');
  if (dkOffLastZoomKey !== key) {
    dkOffLastZoomKey = key;
    if (opts.indexOf(dkOffSelZoom) < 0) dkOffSelZoom = opts.indexOf(14) >= 0 ? 14 : opts[opts.length - 1];
    const labels = { 13: '13 · nhẹ', 14: '14 · cân bằng', 15: '15 · chi tiết', 16: '16 · rất chi tiết', 17: '17 · tối đa' };
    wrap.innerHTML = opts.map(function (z) {
      return '<button data-dkzoom="' + z + '" onclick="dkOffPickZoom(' + z + ')" style="padding:8px 12px; border-radius:999px; border:1px solid var(--border); background:var(--bg-2); color:var(--text); font-size:0.85rem;">' + labels[z] + '</button>';
    }).join('');
  }
  const btns = wrap.querySelectorAll('[data-dkzoom]');
  for (let i = 0; i < btns.length; i++) {
    const on = parseInt(btns[i].getAttribute('data-dkzoom'), 10) === dkOffSelZoom;
    btns[i].style.borderColor = on ? 'var(--primary)' : 'var(--border)';
    btns[i].style.background = on ? 'var(--primary)' : 'var(--bg-2)';
    btns[i].style.color = on ? '#fff' : 'var(--text)';
    btns[i].style.fontWeight = on ? '700' : '500';
  }
  const note = document.getElementById('dkOffZoomNote');
  if (note && templates && templates.length) {
    if (cap < 17) {
      note.style.display = 'block';
      note.textContent = 'Kiểu bản đồ đang xem chỉ có gạch tới zoom ' + cap + ' (vượt quá sẽ phóng to từ gạch zoom ' + cap + ').';
    } else note.style.display = 'none';
  }
}
window.dkOffPickZoom = function (z) {
  dkOffSelZoom = z;
  dkOffRenderZoomOpts(null);
  dkOffRefreshEst();
};
function dkOffSyncExpand() {
  const exp = document.getElementById('dkOffExpand');
  if (!exp) return;
  if (dkOffExpanded) {
    const maxPx = Math.floor(window.innerHeight * 0.46);
    exp.style.maxHeight = Math.min(exp.scrollHeight, maxPx) + 'px';
  } else exp.style.maxHeight = '0px';
}
window.dkOffToggleExpand = function () {
  dkOffExpanded = !dkOffExpanded;
  const btn = document.getElementById('dkOffExpandBtn');
  if (btn) {
    btn.setAttribute('aria-expanded', dkOffExpanded ? 'true' : 'false');
    const ic = btn.querySelector('svg');
    if (ic) ic.style.transform = dkOffExpanded ? 'rotate(180deg)' : '';
  }
  dkOffSyncExpand();
};
function dkOffRenderListToggle() {
  const t = document.getElementById('dkOffListToggleText');
  if (!t) return;
  t.textContent = 'Gói đã tải (' + dkOffMeta().length + ')';
}
window.dkOffToggleList = function () {
  dkOffListShown = !dkOffListShown;
  const w = document.getElementById('dkOffListWrap');
  if (w) w.style.display = dkOffListShown ? 'block' : 'none';
  const btn = document.getElementById('dkOffListToggle');
  if (btn) { const ic = btn.querySelector('svg'); if (ic) ic.style.transform = dkOffListShown ? 'rotate(180deg)' : ''; }
  dkOffSyncExpand();
};
window.dkOffRefreshEst = dkOffRefreshEst;
function dkOffRenderList() {
  const el = document.getElementById('dkOffList');
  if (!el) return;
  const list = dkOffMeta();
  if (!list.length) { el.innerHTML = '<div style="text-align:center; color:var(--text-muted); font-size:0.85rem; padding:8px;">Chưa có gói nào. Khoanh vùng trên bản đồ rồi tải xuống.</div>'; dkOffRenderListToggle(); dkOffSyncExpand(); return; }
  el.innerHTML = list.map(function (p, i) {
    const date = p.createdAt ? new Date(p.createdAt).toLocaleDateString('vi-VN') : '';
    return '<div style="display:flex; align-items:center; gap:8px; padding:10px 0; border-bottom:1px solid var(--border);">'
      + '<div style="flex:1; min-width:0;"><div style="font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + dkOffEsc(p.name) + '</div>'
      + '<div style="font-size:0.8rem; color:var(--text-muted);">' + dkOffEsc(p.styleName || '') + ' • zoom ' + p.zMin + '–' + p.zMax + ' • ' + (p.tiles || 0).toLocaleString('vi-VN') + ' gạch • ' + dkOffFmtBytes(p.bytes || 0) + ' • ' + date + '</div></div>'
      + '<button onclick="dkOffUpdatePack(' + i + ')" style="padding:6px 10px; border-radius:8px; border:1px solid var(--border); background:var(--bg-2); color:var(--text);">Cập nhật</button>'
      + '<button onclick="dkOffDeletePack(' + i + ')" style="padding:6px 10px; border-radius:8px; border:1px solid var(--danger); background:transparent; color:var(--danger);">Xoá</button>'
      + '</div>';
  }).join('');
  dkOffRenderListToggle();
  dkOffSyncExpand();
}
function dkOffRenderStorage() {
  const el = document.getElementById('dkOffStorage');
  if (!el) return;
  if (!(navigator.storage && navigator.storage.estimate)) { el.textContent = ''; return; }
  navigator.storage.estimate().then(function (q) {
    el.textContent = 'Bộ nhớ DriveKit đang dùng: ' + dkOffFmtBytes(q.usage || 0) + (q.quota ? ' / ' + dkOffFmtBytes(q.quota) : '');
  }).catch(function () {});
}
window.dkOpenOffline = function () {
  try { closeMenu(); } catch (e) {}
  dkOffOpen = true;
  dkOffExpanded = false;
  dkOffListShown = false;
  dkOffCloseNamePop();
  const exp0 = document.getElementById('dkOffExpand');
  if (exp0) exp0.style.maxHeight = '0px';
  const lw0 = document.getElementById('dkOffListWrap');
  if (lw0) lw0.style.display = 'none';
  const eb0 = document.getElementById('dkOffExpandBtn');
  if (eb0) { eb0.setAttribute('aria-expanded', 'false'); const ic0 = eb0.querySelector('svg'); if (ic0) ic0.style.transform = ''; }
  const sheet = document.getElementById('dkOffSheet');
  if (sheet) sheet.style.transform = 'translateY(0)';
  const rect = document.getElementById('dkOffRect');
  if (rect) rect.style.display = 'block';
  if (!dkOffListeners && map) {
    dkOffListeners = true;
    map.on('moveend', dkOffRefreshEst);
    map.on('zoomend', dkOffRefreshEst);
  }
  dkOffRenderZoomOpts(null);
  dkOffRefreshEst();
  dkOffRenderList();
  dkOffRenderStorage();
};
window.dkCloseOffline = function () {
  dkOffOpen = false;
  dkOffCloseNamePop();
  dkOffExpanded = false;
  dkOffListShown = false;
  const sheet = document.getElementById('dkOffSheet');
  if (sheet) sheet.style.transform = 'translateY(100%)';
  const rect = document.getElementById('dkOffRect');
  if (rect) rect.style.display = 'none';
};
async function dkOffDownloadPack(opts) {
  if (dkOffDownloading) return;
  const info = dkOffStyleInfo();
  if (info.provider === 'satellite') {
    try { showCustomToast('Chưa tải được bản đồ vệ tinh, hãy chuyển sang bản đồ đường.', 'warning'); } catch (e) {}
    return;
  }
  const templates = await dkOffResolveTemplates(info.style, true);
  if (!templates.length) {
    try { showCustomToast('Chưa lấy được đường tải gạch, hãy đợi bản đồ tải xong rồi thử lại.', 'warning'); } catch (e) {}
    return;
  }
  const bbox = opts.bbox, zMax = opts.zMax;
  const name = opts.name;
  const id = opts.id || ('pack-' + Date.now());
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) {}
  dkOffDownloading = true;
  dkOffAbort = new AbortController();
  const prog = document.getElementById('dkOffProg');
  const bar = document.getElementById('dkOffBar');
  const txt = document.getElementById('dkOffProgText');
  const btn = document.getElementById('dkOffDownloadBtn');
  if (prog) prog.style.display = 'block';
  if (btn) btn.disabled = true;
  const failEl0 = document.getElementById('dkOffFailInfo');
  if (failEl0) { failEl0.style.display = 'none'; failEl0.innerHTML = ''; }
  let cache = null;
  try { cache = await caches.open(DK_OFF_CACHE); } catch (e) {}
  if (!cache) {
    try { showCustomToast('Trình duyệt không cho lưu ngoại tuyến.', 'warning'); } catch (e) {}
    dkOffDownloading = false; dkOffAbort = null;
    if (prog) prog.style.display = 'none';
    if (btn) btn.disabled = false;
    return;
  }
  const assets = dkOffAssetUrls(info);
  const assetSet = {};
  assets.forEach(function (u) { assetSet[u] = 1; });
  const tiles = dkOffTileList(bbox, DK_OFF_ZMIN, zMax);
  const jobs = [];
  const seen = {};
  assets.forEach(function (u) { if (!seen[u]) { seen[u] = 1; jobs.push(u); } });
  templates.forEach(function (entry) {
    const tmpl = entry.tmpl;
    tiles.forEach(function (t) {
      const u = tmpl.replace('{z}', String(t[0])).replace('{x}', String(t[1])).replace('{y}', String(t[2]));
      if (!seen[u]) { seen[u] = 1; jobs.push(u); }
    });
  });
  let done = 0, bytes = 0, failed = 0, idx = 0;
  const total = jobs.length;
  const failMap = {};
  const firstFails = [];
  const shortUrl = function (u) { try { const p = new URL(u, location.href); return p.hostname + p.pathname.slice(0, 60); } catch (e) { return String(u).slice(0, 60); } };
  const noteFail = function (key, u) {
    failMap[key] = (failMap[key] || 0) + 1;
    if (firstFails.length < 3) firstFails.push(key + ' — ' + shortUrl(u));
    const fi = document.getElementById('dkOffFailInfo');
    if (fi) {
      fi.style.display = 'block';
      fi.innerHTML = 'Lỗi tải: ' + Object.keys(failMap).map(function (k) { return '<b>' + dkOffEsc(k) + '</b> ×' + failMap[k]; }).join(' • ')
        + (firstFails.length ? '<br><span style="color:var(--text-muted);">Ví dụ: ' + dkOffEsc(firstFails[0]) + '</span>' : '');
    }
  };
  const update = function () {
    if (bar) bar.style.width = (total ? Math.round(done / total * 100) : 0) + '%';
    if (txt) txt.textContent = done.toLocaleString('vi-VN') + ' / ' + total.toLocaleString('vi-VN') + ' • ' + dkOffFmtBytes(bytes) + (failed ? ' • lỗi ' + failed : '');
  };
  update();
  const worker = async function () {
    while (idx < jobs.length) {
      if (dkOffAbort.signal.aborted) return;
      const url = jobs[idx++];
      let tries = 0;
      while (true) {
        tries++;
        try {
          const hit = await cache.match(url);
          if (hit) break;
          const res = await fetch(url, { signal: dkOffAbort.signal });
          if (!res.ok) {
            // 404 o font/icon: tai nguyen khong ton tai tren server (online MapLibre
            // cung nhan 404) -> bo qua lang, khong tinh la loi.
            if (res.status === 404 && assetSet[url]) break;
            failed++; noteFail('HTTP ' + res.status, url);
            break;
          }
          if (res.type === 'opaque') {
            await cache.put(url, res);
            bytes += DK_OFF_AVG_TILE_BYTES;
          } else {
            const buf = await res.clone().arrayBuffer();
            bytes += buf.byteLength;
            const headers = new Headers(res.headers);
            headers.set('sw-cached-at', Date.now().toString());
            // 204/205/304 KHONG duoc mang body: new Response(buffer, {status:204})
            // nem TypeError. Dung body null thi hop le.
            const body = (res.status === 204 || res.status === 205 || res.status === 304) ? null : buf;
            await cache.put(url, new Response(body, { status: res.status, statusText: res.statusText, headers: headers }));
          }
          break;
        } catch (e) {
          if (dkOffAbort.signal.aborted) return;
          // Loi mang thoang qua (may yeu / chuyen mang / tab bi nen): thu lai 1 lan.
          if (tries < 2) {
            await new Promise(function (r) { setTimeout(r, 400); });
            if (dkOffAbort.signal.aborted) return;
            continue;
          }
          failed++;
          noteFail('Lỗi ' + (e && e.name ? e.name : 'mạng'), url);
          break;
        }
      }
      done++; update();
    }
  };
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
  const aborted = dkOffAbort.signal.aborted;
  dkOffDownloading = false; dkOffAbort = null;
  if (prog) prog.style.display = 'none';
  if (btn) btn.disabled = false;
  if (aborted) {
    try { showCustomToast('Đã dừng tải. Tải lại sẽ bỏ qua phần đã có.', 'info'); } catch (e) {}
    dkOffRenderList();
    return;
  }
  const list = dkOffMeta();
  const rec = { id: id, name: name, styleName: info.name, provider: info.provider, bbox: bbox, zMin: DK_OFF_ZMIN, zMax: zMax, tiles: tiles.length, bytes: bytes, createdAt: Date.now(), templates: templates.map(function (e) { return e.tmpl; }), assets: assets };
  const at = list.findIndex(function (p) { return p.id === id; });
  if (at >= 0) list[at] = rec; else list.push(rec);
  dkOffSaveMeta(list);
  dkOffRenderList();
  dkOffRenderStorage();
  try { showCustomToast('Đã tải xong gói "' + name + '" (' + dkOffFmtBytes(bytes) + ').', 'success'); } catch (e) {}
}
var dkOffNamePopOpen = false;
function dkOffCloseNamePop() {
  const pop = document.getElementById('dkOffNamePop');
  if (pop) pop.style.display = 'none';
  dkOffNamePopOpen = false;
}
window.dkOffCloseNamePop = dkOffCloseNamePop;
function dkOffOpenNamePop() {
  const pop = document.getElementById('dkOffNamePop');
  const input = document.getElementById('dkOffNameInput');
  if (!pop) { dkOffStartDownload(dkOffDefaultName()); return; }
  if (input) input.value = dkOffDefaultName();
  pop.style.display = 'flex';
  dkOffNamePopOpen = true;
  setTimeout(function () { try { if (input) input.focus(); } catch (e) {} }, 60);
}
function dkOffStartDownload(name) {
  const est = dkOffLastEst;
  if (!est || est.over) {
    try { showCustomToast('Vùng quá lớn, hãy thu nhỏ khung hoặc giảm zoom tối đa.', 'warning'); } catch (e) {}
    return;
  }
  dkOffDownloadPack({ bbox: est.bbox, zMax: est.zMax, name: name });
}
window.dkOffNameSkip = function () { dkOffCloseNamePop(); dkOffStartDownload(dkOffDefaultName()); };
window.dkOffNameConfirm = function () {
  const input = document.getElementById('dkOffNameInput');
  const v = input ? (input.value || '').trim() : '';
  dkOffCloseNamePop();
  dkOffStartDownload(v || dkOffDefaultName());
};
window.dkOffDownload = function () {
  const est = dkOffLastEst;
  if (!est || est.over) {
    try { showCustomToast('Vùng quá lớn, hãy thu nhỏ khung hoặc giảm zoom tối đa.', 'warning'); } catch (e) {}
    return;
  }
  if (dkOffDownloading) return;
  dkOffOpenNamePop();
};
window.dkOffCancel = function () { try { if (dkOffAbort) dkOffAbort.abort(); } catch (e) {} };
window.dkOffUpdatePack = function (i) {
  const p = dkOffMeta()[i];
  if (!p) return;
  dkOffDownloadPack({ bbox: p.bbox, zMax: p.zMax, name: p.name, id: p.id });
};
window.dkOffDeletePack = async function (i) {
  const list = dkOffMeta();
  const p = list[i];
  if (!p) return;
  if (!window.confirm('Xoá gói "' + p.name + '" khỏi máy?')) return;
  try {
    const cache = await caches.open(DK_OFF_CACHE);
    const urls = [];
    const seen = {};
    const add = function (u) { if (u && !seen[u]) { seen[u] = 1; urls.push(String(u)); } };
    (p.assets || []).forEach(add);
    const tiles = dkOffTileList(p.bbox, p.zMin || DK_OFF_ZMIN, p.zMax);
    (p.templates || []).forEach(function (tmpl) {
      tiles.forEach(function (t) { add(tmpl.replace('{z}', String(t[0])).replace('{x}', String(t[1])).replace('{y}', String(t[2]))); });
    });
    await Promise.all(urls.map(function (u) { return cache.delete(u).catch(function () {}); }));
  } catch (e) {}
  list.splice(i, 1);
  dkOffSaveMeta(list);
  dkOffRenderList();
  dkOffRenderStorage();
  try { showCustomToast('Đã xoá gói "' + p.name + '".', 'success'); } catch (e) {}
};

function startWatching() {
  if (watchId) navigator.geolocation.clearWatch(watchId);
  try{ _drStartWatchdog(); }catch(e){} // [GPS-PRECISION v157] watchdog mat GPS (1s, chi chay khi dang dan duong)
  let lastPosForSpeed = null, lastTimeForSpeed = null;
  watchId = navigator.geolocation.watchPosition(pos => {
    const now = Date.now();
    const acc = pos.coords.accuracy || 999;
    // LOC GPS RAC: accuracy qua kem (>80m) ma da co fix tot truoc do thi bo
    if(acc > 80 && _gpsLastAcceptedPos && calcDist(_gpsLastAcceptedPos.lat, _gpsLastAcceptedPos.lng, pos.coords.latitude, pos.coords.longitude) < 200){
      return;
    }
    // LOC NHAY GPS: nhay >250m trong <3s = toc do >300km/h -> bo, khong de no keo map + reroute loan
    if(_gpsLastAcceptedPos && _gpsLastAcceptedPos.accuracy <= 80 && _gpsLastAcceptedAt){
      const jump = calcDist(_gpsLastAcceptedPos.lat, _gpsLastAcceptedPos.lng, pos.coords.latitude, pos.coords.longitude);
      const dt = (now - _gpsLastAcceptedAt) / 1000;
      if(dt > 0 && dt < 3 && jump > 250 && (jump / dt) > 80){
        return;
      }
    }
    // THROTTLE: GPS ve lien tuc qua thi chi nhan 1 cai / 800ms cho camera, tranh giat
    const isFastUpdate = (now - _gpsLastAcceptedAt) < 800;
    let speed = pos.coords.speed;
    if ((speed === null || isNaN(speed)) && lastPosForSpeed && lastTimeForSpeed) {
      const dist = calcDist(lastPosForSpeed.lat, lastPosForSpeed.lng, pos.coords.latitude, pos.coords.longitude);
      const time = (now - lastTimeForSpeed) / 1000;
      if (time > 0) speed = dist / time;
    }
    lastPosForSpeed = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    lastTimeForSpeed = now;
    const newPos = { lat: pos.coords.latitude, lng: pos.coords.longitude, speed: speed || 0, accuracy: pos.coords.accuracy || 10, heading: pos.coords.heading, ts: now };
    // [SYNC 2026-11-28] BO LOC KALMAN: thay tron co dinh 0.65/0.35 - tin fix tot hon fix xau (theo accuracy)
    // va du doan vi tri bang van toc -> cham dung yen, khong nhay.
    const kf = kalmanFilterPos(newPos.lat, newPos.lng, newPos.accuracy, now);
    if(kf){ newPos.lat = kf.lat; newPos.lng = kf.lng; }
    // [GPS-PRECISION v157] GPS tro lai sau dead reckoning -> tat che do uoc tinh.
    try{ if(_drActive || _drExpired) _drStop(); }catch(e){}
    _gpsLastAcceptedAt = now;
    _gpsLastAcceptedPos = { lat: newPos.lat, lng: newPos.lng, accuracy: newPos.accuracy };
    saveLastPos(newPos.lat, newPos.lng);
    smoothedSpeed = (0.2 * newPos.speed) + (0.8 * smoothedSpeed);
    const hs = document.getElementById('hudSpeed');
    if (hs) hs.textContent = Math.round(smoothedSpeed * 3.6) + ' km/h';
    // [GPS-PRECISION v157] Heading: GPS heading chi tin khi chay >=2m/s; toc do thap/khong co heading -> la ban IMU.
    try{
      const _spdH = (typeof newPos.speed === 'number' && isFinite(newPos.speed)) ? newPos.speed : 0;
      if((newPos.heading === null || newPos.heading === undefined || isNaN(newPos.heading)) || _spdH < 2){
        const ch = (typeof compassHeading === 'function') ? compassHeading() : null;
        if(ch !== null) newPos.heading = ch;
      }
    }catch(e){}
    if (lastUserPos && !newPos.heading) {
      const dy = newPos.lat - lastUserPos.lat, dx = newPos.lng - lastUserPos.lng;
      if (Math.abs(dy) + Math.abs(dx) > 0.00001) newPos.heading = 90 - (Math.atan2(dy, dx) * 180 / Math.PI);
    }
    // [GPS-PRECISION v157] MAP MATCHING: bam len tuyen khi dang dan duong.
    // displayPos (da bam) dung cho marker/camera/HUD; lastUserPos (tho, Kalman) giu cho checkOffRoute.
    let displayPos = newPos;
    try{
      const snap = snapPosToRoute(newPos.lat, newPos.lng);
      if(snap){
        lastSnappedPos = { lat: snap.lat, lng: snap.lng, heading: newPos.heading, distToRoute: snap.dist, ts: now };
        displayPos = { lat: snap.lat, lng: snap.lng, speed: newPos.speed, accuracy: newPos.accuracy, heading: newPos.heading, ts: now };
      } else {
        lastSnappedPos = null;
      }
    }catch(e){}
    // [v194] CHAY TU DO (khong dan duong, khong xem truoc, khong 360): bam len
    // duong gan nhat NGAY TREN MAY tu vector tile (3 tang + loc huong + lien
    // tuc). Chi khi dang chay (>=2m/s). Khong bam duoc thi giu vi tri tho.
    let _freeDriveActive = false;
    try{
      const _isNavNow2 = (typeof isNavigating !== 'undefined' && isNavigating) || (document.body && (document.body.classList.contains('google-nav') || document.body.classList.contains('navigating')));
      const _inPreview2 = !!(document.body && document.body.classList.contains('rp-preview-open'));
      const _in360 = (typeof dk360Mode !== 'undefined' && dk360Mode);
      const _spd2 = (typeof newPos.speed === 'number' && isFinite(newPos.speed)) ? newPos.speed : 0;
      if(!_isNavNow2 && !_inPreview2 && !_in360 && _spd2 >= 2){
        _freeDriveActive = true;
        // Query lai toi da 1 lan/giay va chi khi dich >=10m tu diem da query
        const _due = !_dkFreeSnapReqPos || ((now - _dkFreeSnapReqAt) >= 1000 && calcDist(_dkFreeSnapReqPos.lat, _dkFreeSnapReqPos.lng, newPos.lat, newPos.lng) >= 10);
        if(_due){
          _dkFreeSnapReqAt = now;
          _dkFreeSnapReqPos = { lat: newPos.lat, lng: newPos.lng };
          const _sn = dkTileSnap(newPos.lat, newPos.lng, displayPos.heading);
          if(_sn){
            _dkFreeSnap = { lat: _sn.lat, lng: _sn.lng, ts: now };
            if(_sn.seg) _dkFreeSnapSeg = _sn.seg;
            if(_sn.cls) _dkFreeSnapClass = _sn.cls;
            if(_sn.level) _dkFreeSnapLevel = _sn.level;
            const _off = calcDist(newPos.lat, newPos.lng, _sn.lat, _sn.lng);
            _dkFreeSnapOff = (_off > 12) ? _dkFreeSnapOff + 1 : 0;
          }
          dkPrefetchAhead(newPos.lat, newPos.lng, displayPos.heading, _spd2);
        }
        if(_dkFreeSnap && (now - _dkFreeSnap.ts) < 4000 && calcDist(newPos.lat, newPos.lng, _dkFreeSnap.lat, _dkFreeSnap.lng) <= 60){
          displayPos = { lat: _dkFreeSnap.lat, lng: _dkFreeSnap.lng, speed: displayPos.speed, accuracy: displayPos.accuracy, heading: displayPos.heading, ts: displayPos.ts };
        }
      }
    }catch(e){}
    // [v191] DUNG YEN GIU MUI TEN: chi dong bang HIEN THI (displayPos -> marker/
    // camera/HUD). Lech nho (<3m) luon giu; lech <10m + toc do <0.5m/s thi giu.
    // Diem neo KHONG cap nhat khi dang giu nen nhieu khong lam mui ten truot dan.
    // Vi tri tho (lastUserPos) van cap nhat ben duoi cho lac duong/den noi.
    try{
      const _spdF = (typeof displayPos.speed === 'number' && isFinite(displayPos.speed)) ? displayPos.speed : 0;
      if (_dkFreezePos) {
        const _movedF = calcDist(_dkFreezePos.lat, _dkFreezePos.lng, displayPos.lat, displayPos.lng);
        if (_movedF < 3 || (_movedF < 10 && _spdF < 0.5)) {
          displayPos = { lat: _dkFreezePos.lat, lng: _dkFreezePos.lng, speed: displayPos.speed, accuracy: displayPos.accuracy, heading: _dkFreezePos.heading, ts: displayPos.ts };
        } else {
          _dkFreezePos = { lat: displayPos.lat, lng: displayPos.lng, heading: displayPos.heading };
        }
      } else {
        _dkFreezePos = { lat: displayPos.lat, lng: displayPos.lng, heading: displayPos.heading };
      }
    }catch(e){}
    lastUserPos = newPos;
    try{ updateGpsAccuracyHUD(newPos.accuracy); }catch(e){}
    try{ _dkLastAcc=newPos.accuracy||null; }catch(e){}
    animateMarkerTo(displayPos);
    // CAMERA: chi 1 noi duy nhat - updateNavCamera, va chi khi dang follow + khong dang keo map + khong update qua nhanh
    // Bo dong easeTo vo dieu kien cu (no la nguyen nhan map khong keo duoc: cu 1s la giat ve giua)
    if(!_isUserDraggingMap && !isFastUpdate){
      try{
        const isNavNow = (typeof isNavigating !== 'undefined' && isNavigating) || (document.body && document.body.classList.contains('google-nav'));
        if(isNavNow && typeof navFollowMode !== 'undefined' && navFollowMode === 'first-person' && typeof updateNavCamera === 'function'){
          updateNavCamera(displayPos, displayPos.heading || 0);
        }
        else if (typeof _freeDriveActive !== 'undefined' && _freeDriveActive && typeof map !== 'undefined' && map) {
          // [v192] Chay tu do: ban do bam theo diem hien thi, giu zoom/huong hien tai.
          // Keo map thi _isUserDraggingMap=true nen khoi nay tu dung; bam nut vi
          // tri (centerToLocation) thi follow chay lai.
          try{ map.easeTo({ center: [displayPos.lng, displayPos.lat], duration: 700 }); }catch(e){}
        }
      }catch(e){}
    }
    checkReportProximity(displayPos.lat, displayPos.lng);
    // [GPS-PRECISION v157] checkOffRoute NHAN VI TRI THO (chua bam) - no tu do khoang cach that den tuyen;
    // neu dua vi tri da bam vao thi luc nao cung thay dang o tren tuyen, mat chuc nang phat hien lac duong.
    checkOffRoute(lastUserPos.lat, lastUserPos.lng);
    checkArrival(displayPos.lat, displayPos.lng);
    updateNextManeuverHUD(displayPos.lat, displayPos.lng);
    // [FIX 2026-11-25] Mui ten trang: cap nhat theo GPS (throttle 700ms, hoac ngay khi doi buoc re)
    try{
      if(isNavigating && typeof updateWhiteTurnArrow === 'function'){
        const _nowWA = Date.now();
        if(_nowWA - _lastWhiteArrowAt > 700 || voiceStepIndex !== _lastWhiteStepIdx){
          _lastWhiteArrowAt = _nowWA; _lastWhiteStepIdx = voiceStepIndex;
          updateWhiteTurnArrow();
        }
      }
    }catch(e){}
    checkPoiProximity(displayPos.lat, displayPos.lng);
    checkAvoidZoneProximity(displayPos.lat, displayPos.lng);
    updateRemainingHUD();
    try{ if(typeof window.wxOnGpsFix==='function') window.wxOnGpsFix(lastUserPos.lat, lastUserPos.lng); }catch(e){}
  }, null, { enableHighAccuracy: true, maximumAge: 0, timeout: 5000 });
}

/* ========== PROXIMITY CHECKS + VOICE ========== */
function checkReportProximity(lat, lng) {
  if (voiceSettings.warning === 'never') return;
  const now = Date.now();
  for (const key in allReports) {
    const rep = allReports[key];
    if (now > rep.expiresAt || warnedReports.has(key)) continue;
    if (calcDist(lat, lng, rep.lat, rep.lng) < 300) {
      warnedReports.add(key);
      let msg = 'sự cố';
      if (rep.type === 'police') msg = 'CSGT';
      else if (rep.type === 'toll') msg = 'Trạm thu phí';
      else if (rep.type === 'accident') msg = 'tai nạn';
      else if (rep.type === 'traffic') msg = 'kẹt xe';
      else if (rep.type === 'flood') msg = 'ngập nước';
      else if (rep.type === 'pothole') msg = 'ổ gà';
      speak(`Chú ý, phía trước có ${msg}`, 'warning');
    }
  }
}
function checkPoiProximity(lat, lng) {
  if (voiceSettings.poi === 'never' || !allRestStops) return;
  const allPois = [...allRestStops, ...allCommunityPois.filter(p => p.tag === 'gas_station')];
  allPois.forEach(poi => {
    if (warnedPois.has(poi.id)) return;
    if (calcDist(lat, lng, poi.lat, poi.lng) < 300) {
      warnedPois.add(poi.id);
      const type = poi.tag === 'gas_station' ? 'Trạm xăng' : 'Trạm dừng nghỉ';
      speak(`Sắp tới ${type}: ${poi.name}`, 'poi');
    }
  });
}
function checkAvoidZoneProximity(lat, lng) {
  if (!allAvoidZones || allAvoidZones.length === 0) return;
  for (const zone of allAvoidZones) {
    if (!zone.lat1 || !zone.lng1) continue;
    if (!isZoneCurrentlyActive(zone)) continue;
    if (!isVehicleBannedByZone(zone)) continue;
    let segments = [];
    if (zone.waypoints) {
      try {
        const wps = typeof zone.waypoints === 'string' ? JSON.parse(zone.waypoints) : zone.waypoints;
        if (Array.isArray(wps) && wps.length > 0) {
          const isMulti = Array.isArray(wps[0][0]);
          if (isMulti) {
            wps.forEach(seg => { for (let i = 0; i < seg.length - 1; i++) segments.push({ a: { lat: seg[i][0], lng: seg[i][1] }, b: { lat: seg[i+1][0], lng: seg[i+1][1] } }); });
          } else {
            for (let i = 0; i < wps.length - 1; i++) segments.push({ a: { lat: wps[i][0], lng: wps[i][1] }, b: { lat: wps[i+1][0], lng: wps[i+1][1] } });
          }
        }
      } catch(e) {}
    }
    if (segments.length === 0) segments.push({ a: { lat: zone.lat1, lng: zone.lng1 }, b: { lat: zone.lat2, lng: zone.lng2 } });
    for (const seg of segments) {
      const closestPt = getClosestPointOnSegment({ lat, lng }, seg.a, seg.b);
      const dist = calcDist(lat, lng, closestPt.lat, closestPt.lng);
      if (dist < 50) {
        if (!warnedAvoidZones.has(zone.id)) {
          warnedAvoidZones.add(zone.id);
          speak(`Chú ý, phía trước là khu vực cấm: ${zone.name}`, 'avoid');
          showCustomToast(`🚫 Đi vào vùng cấm: ${zone.name}`, 'danger');
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        }
        break;
      }
    }
  }
}
function speak(text, category = 'nav') {
  const mode = voiceSettings[category];
  if (mode === 'never') return;
  if (mode === 'vibrate') { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); return; }
  if (!window.speechSynthesis) return;
  // Không cancel nếu đang nói warning/avoid (tránh cắt lời cảnh báo)
  if (category !== 'warning' && category !== 'avoid') {
    speechSynthesis.cancel();
  }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'vi-VN';
  let vol = voiceSettings.volume / 100;
  u.volume = Math.min(Math.max(vol, 0), 1);
  speechSynthesis.speak(u);
}
function startVoice() {
  speak('Bắt đầu dẫn đường.', 'nav');
  const hv = document.getElementById('hudBtnVoice');
  if (hv) hv.classList.add('active');
  if (voiceCheckTimer) clearInterval(voiceCheckTimer);
  voiceCheckTimer = setInterval(() => {
    if (!lastUserPos || !voiceRouteSteps) return;
    for (let i = voiceStepIndex; i < Math.min(voiceRouteSteps.length, voiceStepIndex + 3); i++) {
      const step = voiceRouteSteps[i];
      if (!step?.maneuver?.location) continue;
      const d = calcDist(lastUserPos.lat, lastUserPos.lng, step.maneuver.location[1], step.maneuver.location[0]);
      if (d < 50) {
        speak(translateFallback(step.maneuver.instruction), 'nav');
        voiceStepIndex = i + 1;
        break;
      }
    }
  }, 3000);
}

/* ========== LAYER ========== */
window.toggleLayerMenu = function() {
  const menu = document.getElementById('layerMenu');
  const isShowing = menu.classList.contains('show');
  if (isShowing) menu.classList.remove('show');
  else {
    menu.classList.add('show');
    setTimeout(() => {
      const closeHandler = (e) => {
        if (!menu.contains(e.target) && e.target.id !== 'btnLayerMenu' && !e.target.closest('#btnLayerMenu') && e.target.id !== 'gNavLayerBtn' && !e.target.closest('#gNavLayerBtn')) {
          menu.classList.remove('show');
          document.removeEventListener('click', closeHandler);
          document.removeEventListener('touchstart', closeHandler);
        }
      };
      document.addEventListener('click', closeHandler);
      document.addEventListener('touchstart', closeHandler);
    }, 100);
  }
};
/* ================= [v175] BANG LOP BAN DO (giu lai o v176) =================
   Chi giu phan toggle lop du lieu; chip nhanh, cum nut phai, bottom nav cua
   v175 da bo o v176 (quay ve giao dien cu). Khong dong den logic tinh nang. */
var DV_LS_LAYERS = 'drivekit_layer_toggles';
var dvLayers = { toll: true, signs: true, markets: true, library: true, avoid: true, community: true, rest: true };
try {
  var _dvLs = localStorage.getItem(DV_LS_LAYERS);
  // [v177] Lop cho/sieu thi LUON hien: bo qua gia tri markets:false cu trong localStorage.
  if (_dvLs) { var _dvParsed = JSON.parse(_dvLs); Object.keys(dvLayers).forEach(function (k) { if (k === 'markets') return; if (typeof _dvParsed[k] === 'boolean') dvLayers[k] = _dvParsed[k]; }); dvLayers.markets = true; }
} catch (e) {}
function dvSaveLayers() { try { localStorage.setItem(DV_LS_LAYERS, JSON.stringify(dvLayers)); } catch (e) {} }
function dvSyncLayerTogglesUI() {
  var map2 = { toll: 'lyToll', signs: 'lySigns', library: 'lyLibrary', avoid: 'lyAvoid', community: 'lyCommunity', rest: 'lyRest' };
  Object.keys(map2).forEach(function (k) { var el = document.getElementById(map2[k]); if (el) el.checked = !!dvLayers[k]; });
  var sw = document.getElementById('signShowSwitch'); if (sw && typeof dvLayers.signs === 'boolean') sw.checked = dvLayers.signs;
}
function dvSetMapLayerVisible(layerId, on) {
  try { if (map && map.getLayer(layerId)) map.setLayoutProperty(layerId, 'visibility', on ? 'visible' : 'none'); } catch (e) {}
}
function dvSyncLayerVis(key, iconId, labelId) {
  try { if (!dvLayers || dvLayers[key] !== false) return; dvSetMapLayerVisible(iconId, false); dvSetMapLayerVisible(labelId, false); } catch (e) {}
}
function dvApplyLayerToggles() {
  try {
    dvSetMapLayerVisible(TOLL_ICON_LAYER, dvLayers.toll);
    dvSetMapLayerVisible(TOLL_LABEL_LAYER, dvLayers.toll);
    dvSetMapLayerVisible(MARKET_ICON_LAYER, true); // [v177] Lop cho/sieu thi luon hien
    dvSetMapLayerVisible(MARKET_LABEL_LAYER, true); // [v177] Lop cho/sieu thi luon hien
    dvSetMapLayerVisible(MANDATORY_ICON_LAYER, dvLayers.library);
    dvSetMapLayerVisible(MANDATORY_LABEL_LAYER, dvLayers.library);
    if (typeof setSignShowMapillary === 'function' && dvLayers.signs !== (signDisplaySettings && signDisplaySettings.show)) setSignShowMapillary(!!dvLayers.signs);
    if (typeof renderAvoidZonesOnMap === 'function') renderAvoidZonesOnMap();
    if (typeof renderCommunityPoisOnMap === 'function') renderCommunityPoisOnMap();
    if (typeof renderRestStopMarkers === 'function') renderRestStopMarkers();
    dvSyncLayerTogglesUI();
  } catch (e) { console.warn('[v175] apply layers:', e); }
}
window.dvToggleLayer = function (key, on) {
  if (key === 'markets') { dvLayers.markets = true; return; } // [v177] Lop cho/sieu thi luon hien, khong co cong tac tat
  dvLayers[key] = !!on; dvSaveLayers(); dvApplyLayerToggles();
};
// [v177] Bang Lop 2 nac: an/hien muc cong tac lop du lieu (mac dinh an).
window.dvToggleLayerSection = function () {
  var sec = document.getElementById('layerDataSection');
  var btn = document.getElementById('btnLayerMore');
  if (!sec) return;
  var show = sec.style.display === 'none' || !sec.style.display;
  sec.style.display = show ? 'block' : 'none';
  if (btn) {
    var lbl = btn.querySelector('.ly-more-label');
    if (lbl) lbl.textContent = show ? 'Thu gọn' : 'Thêm lớp dữ liệu';
    btn.classList.toggle('open', show);
  }
};
/* [v177] Icon line-style: FA name -> SVG (24x24, stroke currentColor).
   Dung cho cac cho render icon theo bien config (conf.icon / typeIcon...). */
var DK_FA_SVG = {"search": "<circle cx=\"11\" cy=\"11\" r=\"7\"/><line x1=\"21\" y1=\"21\" x2=\"16.5\" y2=\"16.5\"/>", "search-plus": "<circle cx=\"11\" cy=\"11\" r=\"7\"/><line x1=\"21\" y1=\"21\" x2=\"16.5\" y2=\"16.5\"/><line x1=\"11\" y1=\"8\" x2=\"11\" y2=\"14\"/><line x1=\"8\" y1=\"11\" x2=\"14\" y2=\"11\"/>", "search-location": "<circle cx=\"11\" cy=\"11\" r=\"7\"/><line x1=\"21\" y1=\"21\" x2=\"16.5\" y2=\"16.5\"/><path d=\"M11 8.5v.01M11 13.5v.01\"/>", "bars": "<line x1=\"4\" y1=\"6\" x2=\"20\" y2=\"6\"/><line x1=\"4\" y1=\"12\" x2=\"20\" y2=\"12\"/><line x1=\"4\" y1=\"18\" x2=\"20\" y2=\"18\"/>", "times": "<line x1=\"6\" y1=\"6\" x2=\"18\" y2=\"18\"/><line x1=\"18\" y1=\"6\" x2=\"6\" y2=\"18\"/>", "check": "<polyline points=\"4 12.5 9.5 18 20 6.5\"/>", "check-circle": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><polyline points=\"8 12.5 11 15.5 16 9\"/>", "circle-check": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><polyline points=\"8 12.5 11 15.5 16 9\"/>", "chevron-down": "<polyline points=\"6 9 12 15 18 9\"/>", "chevron-right": "<polyline points=\"9 6 15 12 9 18\"/>", "arrow-left": "<line x1=\"19\" y1=\"12\" x2=\"5\" y2=\"12\"/><polyline points=\"11 6 5 12 11 18\"/>", "arrow-right": "<line x1=\"5\" y1=\"12\" x2=\"19\" y2=\"12\"/><polyline points=\"13 6 19 12 13 18\"/>", "arrow-up": "<line x1=\"12\" y1=\"19\" x2=\"12\" y2=\"5\"/><polyline points=\"6 11 12 5 18 11\"/>", "plus": "<line x1=\"12\" y1=\"5\" x2=\"12\" y2=\"19\"/><line x1=\"5\" y1=\"12\" x2=\"19\" y2=\"12\"/>", "plus-circle": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><line x1=\"12\" y1=\"8\" x2=\"12\" y2=\"16\"/><line x1=\"8\" y1=\"12\" x2=\"16\" y2=\"12\"/>", "map": "<path d=\"M9 4 L3 6 v14 l6 -2 6 2 6 -2 V4 l-6 2 Z\"/><line x1=\"9\" y1=\"4\" x2=\"9\" y2=\"18\"/><line x1=\"15\" y1=\"6\" x2=\"15\" y2=\"20\"/>", "map-marker-alt": "<path d=\"M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z\"/><circle cx=\"12\" cy=\"10\" r=\"2.6\"/>", "map-pin": "<path d=\"M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z\"/><circle cx=\"12\" cy=\"10\" r=\"2.6\"/>", "location-dot": "<path d=\"M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z\"/><circle cx=\"12\" cy=\"10\" r=\"2.6\"/>", "location-arrow": "<path d=\"M12 2 L19 21 L12 17 L5 21 Z\"/>", "location-crosshairs": "<circle cx=\"12\" cy=\"12\" r=\"7\"/><line x1=\"12\" y1=\"2\" x2=\"12\" y2=\"5\"/><line x1=\"12\" y1=\"19\" x2=\"12\" y2=\"22\"/><line x1=\"2\" y1=\"12\" x2=\"5\" y2=\"12\"/><line x1=\"19\" y1=\"12\" x2=\"22\" y2=\"12\"/>", "crosshairs": "<circle cx=\"12\" cy=\"12\" r=\"7\"/><line x1=\"12\" y1=\"2\" x2=\"12\" y2=\"5\"/><line x1=\"12\" y1=\"19\" x2=\"12\" y2=\"22\"/><line x1=\"2\" y1=\"12\" x2=\"5\" y2=\"12\"/><line x1=\"19\" y1=\"12\" x2=\"22\" y2=\"12\"/>", "layer-group": "<path d=\"M12 3 L21 8 L12 13 L3 8 Z\"/><path d=\"M3 13 L12 18 L21 13\"/><path d=\"M3 17.5 L12 22 L21 17.5\"/>", "directions": "<path d=\"M12 3 L19 21 L12 17 L5 21 Z\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>", "diamond-turn-right": "<path d=\"M4 20 V10 a2 2 0 0 1 2-2 h10\"/><polyline points=\"14 4 20 8 14 12\"/>", "route": "<circle cx=\"6\" cy=\"19\" r=\"2.5\"/><circle cx=\"18\" cy=\"5\" r=\"2.5\"/><path d=\"M8.5 19 H15 a3 3 0 0 0 0-6 H9 a3 3 0 0 1 0-6 h6.5\"/>", "satellite": "<rect x=\"9\" y=\"9\" width=\"7\" height=\"7\" rx=\"1.5\" transform=\"rotate(45 12 12)\"/><line x1=\"8\" y1=\"8\" x2=\"4\" y2=\"4\"/><line x1=\"16\" y1=\"16\" x2=\"20\" y2=\"20\"/><line x1=\"7\" y1=\"17\" x2=\"4\" y2=\"20\"/><line x1=\"17\" y1=\"7\" x2=\"20\" y2=\"4\"/>", "satellite-dish": "<path d=\"M4 13 a8 8 0 0 1 11-7.5\"/><path d=\"M4 13 L12 13 L12 21\"/><line x1=\"12\" y1=\"13\" x2=\"19\" y2=\"6\"/>", "traffic-light": "<rect x=\"8\" y=\"2\" width=\"8\" height=\"20\" rx=\"2\"/><circle cx=\"12\" cy=\"6.5\" r=\"1.2\"/><circle cx=\"12\" cy=\"12\" r=\"1.2\"/><circle cx=\"12\" cy=\"17.5\" r=\"1.2\"/>", "money-bill": "<rect x=\"2\" y=\"6\" width=\"20\" height=\"12\" rx=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2.6\"/><path d=\"M5.5 9.5h.01M18.5 14.5h.01\"/>", "money-bill-wave": "<rect x=\"2\" y=\"6\" width=\"20\" height=\"12\" rx=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2.6\"/><path d=\"M5.5 9.5h.01M18.5 14.5h.01\"/>", "star": "<path d=\"M12 3.5 L14.7 9 L20.5 9.7 L16.4 13.6 L17.4 19.5 L12 16.6 L6.6 19.5 L7.6 13.6 L3.5 9.7 L9.3 9 Z\"/>", "bed": "<path d=\"M3 18 V7\"/><path d=\"M3 13 H21 V18\"/><path d=\"M3 13 a3 3 0 0 1 3-3 h7 a3 3 0 0 1 3 3\"/><circle cx=\"7\" cy=\"11.5\" r=\"1\"/>", "ban": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><line x1=\"5.5\" y1=\"5.5\" x2=\"18.5\" y2=\"18.5\"/>", "users": "<circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M2.5 20 a6.5 6.5 0 0 1 13 0\"/><path d=\"M16 5 a3.5 3.5 0 0 1 0 6.5\"/><path d=\"M17.5 14.5 a6.5 6.5 0 0 1 4 5.5\"/>", "user": "<circle cx=\"12\" cy=\"8\" r=\"3.8\"/><path d=\"M4.5 20 a7.5 7.5 0 0 1 15 0\"/>", "user-check": "<circle cx=\"11\" cy=\"8\" r=\"3.8\"/><path d=\"M4 20 a7 7 0 0 1 12-4.5\"/><polyline points=\"14.5 18.5 17 21 21 16.5\"/>", "shopping-cart": "<circle cx=\"9.5\" cy=\"20\" r=\"1.6\"/><circle cx=\"17\" cy=\"20\" r=\"1.6\"/><path d=\"M2.5 3.5 H5 L7.5 15.5 H18 L20.5 7 H5.5\"/>", "bag-shopping": "<path d=\"M5 8 H19 L18 21 H6 Z\"/><path d=\"M9 8 V6 a3 3 0 0 1 6 0 v2\"/>", "gas-pump": "<path d=\"M5 21 V5 a2 2 0 0 1 2-2 h6 a2 2 0 0 1 2 2 v16\"/><path d=\"M3 21 H21\"/><path d=\"M15 9 h2 a2 2 0 0 1 2 2 v5 a1.5 1.5 0 0 0 3 0 V9\"/><line x1=\"7.5\" y1=\"8\" x2=\"12.5\" y2=\"8\"/>", "coffee": "<path d=\"M4 9 H18 V15 a4 4 0 0 1-4 4 H8 a4 4 0 0 1-4-4 Z\"/><path d=\"M18 10 h1.5 a2.5 2.5 0 0 1 0 5 H18\"/><line x1=\"8\" y1=\"3\" x2=\"8\" y2=\"5\"/><line x1=\"12\" y1=\"3\" x2=\"12\" y2=\"5\"/>", "utensils": "<path d=\"M7 3 v7 a2 2 0 0 0 4 0 V3\"/><line x1=\"9\" y1=\"12\" x2=\"9\" y2=\"21\"/><path d=\"M17 3 c-2 0-3 2.5-3 6 v3 h3 v9\"/>", "hospital": "<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"2\"/><line x1=\"12\" y1=\"8\" x2=\"12\" y2=\"16\"/><line x1=\"8\" y1=\"12\" x2=\"16\" y2=\"12\"/>", "hotel": "<path d=\"M4 21 V5 a2 2 0 0 1 2-2 h12 a2 2 0 0 1 2 2 v16\"/><path d=\"M2 21 H22\"/><path d=\"M8 7 h2 M14 7 h2 M8 11 h2 M14 11 h2 M8 15 h2 M14 15 h2\"/>", "bus": "<rect x=\"3\" y=\"4\" width=\"18\" height=\"13\" rx=\"2\"/><line x1=\"3\" y1=\"11\" x2=\"21\" y2=\"11\"/><circle cx=\"7.5\" cy=\"19.5\" r=\"1.6\"/><circle cx=\"16.5\" cy=\"19.5\" r=\"1.6\"/>", "car": "<path d=\"M5 11 L6.5 6 a2 2 0 0 1 1.9-1.3 h7.2 a2 2 0 0 1 1.9 1.3 L19 11\"/><rect x=\"3\" y=\"11\" width=\"18\" height=\"6\" rx=\"1.5\"/><circle cx=\"7.5\" cy=\"18.5\" r=\"1.7\"/><circle cx=\"16.5\" cy=\"18.5\" r=\"1.7\"/>", "car-side": "<path d=\"M4 12 L5.5 7 a2 2 0 0 1 1.9-1.3 H15 a2 2 0 0 1 1.7 1 L19 11\"/><rect x=\"2.5\" y=\"11\" width=\"19\" height=\"5.5\" rx=\"1.5\"/><circle cx=\"7.5\" cy=\"18.5\" r=\"1.7\"/><circle cx=\"16.5\" cy=\"18.5\" r=\"1.7\"/>", "car-crash": "<path d=\"M4 11 L5.5 6.5 a2 2 0 0 1 1.9-1.3 h5 a2 2 0 0 1 1.9 1.3 L16 9\"/><path d=\"M16 11 H21 V16\"/><circle cx=\"7.5\" cy=\"18\" r=\"1.6\"/><path d=\"M17 5 L21 9 M21 5 L17 9\"/>", "truck": "<path d=\"M2 7 H14 V17 H2 Z\"/><path d=\"M14 10 H18 L21 13 V17 H14\"/><circle cx=\"6.5\" cy=\"18.5\" r=\"1.7\"/><circle cx=\"17\" cy=\"18.5\" r=\"1.7\"/>", "motorcycle": "<circle cx=\"5.5\" cy=\"17.5\" r=\"3\"/><circle cx=\"18.5\" cy=\"17.5\" r=\"3\"/><path d=\"M5.5 17.5 L9 9 H15 L18.5 17.5\"/><path d=\"M9 9 L7.5 5.5 H10.5\"/><path d=\"M15 9 L17 5.5\"/>", "bicycle": "<circle cx=\"5.5\" cy=\"17.5\" r=\"3.5\"/><circle cx=\"18.5\" cy=\"17.5\" r=\"3.5\"/><path d=\"M5.5 17.5 L9.5 9 H15 L18.5 17.5\"/><path d=\"M9.5 9 L8 5.5 H11\"/><path d=\"M15 9 L12.5 17.5\"/>", "walking": "<circle cx=\"13\" cy=\"4.5\" r=\"1.8\"/><path d=\"M13 8 L10 14 L13 21 M13 8 L16 11 L18 15 M13 8 L9 10 M10 14 L7 16\"/>", "wrench": "<path d=\"M14.5 6.5 a4 4 0 0 1 5.3-3.8 L17 5.5 L18.5 7 L21 6.5 a4 4 0 0 1-5.2 5.2 L8 19.5 a2 2 0 0 1-2.8-2.8 Z\"/>", "cog": "<circle cx=\"12\" cy=\"12\" r=\"3.2\"/><path d=\"M12 2.5 v3 M12 18.5 v3 M2.5 12 h3 M18.5 12 h3 M5 5 l2.1 2.1 M16.9 16.9 L19 19 M19 5 l-2.1 2.1 M7.1 16.9 L5 19\"/>", "gear": "<circle cx=\"12\" cy=\"12\" r=\"3.2\"/><path d=\"M12 2.5 v3 M12 18.5 v3 M2.5 12 h3 M18.5 12 h3 M5 5 l2.1 2.1 M16.9 16.9 L19 19 M19 5 l-2.1 2.1 M7.1 16.9 L5 19\"/>", "clock": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><polyline points=\"12 7 12 12 15.5 14\"/>", "calendar-alt": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><line x1=\"3\" y1=\"10\" x2=\"21\" y2=\"10\"/><line x1=\"8\" y1=\"3\" x2=\"8\" y2=\"7\"/><line x1=\"16\" y1=\"3\" x2=\"16\" y2=\"7\"/>", "history": "<path d=\"M3.5 12 a8.5 8.5 0 1 1 2.5 6\"/><polyline points=\"3.5 12 3.5 16.5 8 16.5\"/><polyline points=\"12 7.5 12 12 15 13.5\"/>", "bookmark": "<path d=\"M6 3 H18 V21 L12 16.5 L6 21 Z\"/>", "share": "<circle cx=\"18\" cy=\"5\" r=\"2.5\"/><circle cx=\"6\" cy=\"12\" r=\"2.5\"/><circle cx=\"18\" cy=\"19\" r=\"2.5\"/><line x1=\"8.2\" y1=\"10.8\" x2=\"15.8\" y2=\"6.2\"/><line x1=\"8.2\" y1=\"13.2\" x2=\"15.8\" y2=\"17.8\"/>", "share-alt": "<circle cx=\"18\" cy=\"5\" r=\"2.5\"/><circle cx=\"6\" cy=\"12\" r=\"2.5\"/><circle cx=\"18\" cy=\"19\" r=\"2.5\"/><line x1=\"8.2\" y1=\"10.8\" x2=\"15.8\" y2=\"6.2\"/><line x1=\"8.2\" y1=\"13.2\" x2=\"15.8\" y2=\"17.8\"/>", "share-nodes": "<circle cx=\"18\" cy=\"5\" r=\"2.5\"/><circle cx=\"6\" cy=\"12\" r=\"2.5\"/><circle cx=\"18\" cy=\"19\" r=\"2.5\"/><line x1=\"8.2\" y1=\"10.8\" x2=\"15.8\" y2=\"6.2\"/><line x1=\"8.2\" y1=\"13.2\" x2=\"15.8\" y2=\"17.8\"/>", "copy": "<rect x=\"9\" y=\"9\" width=\"12\" height=\"12\" rx=\"2\"/><path d=\"M5 15 H4 a2 2 0 0 1-2-2 V4 a2 2 0 0 1 2-2 h9 a2 2 0 0 1 2 2 v1\"/>", "trash": "<path d=\"M4 7 H20\"/><path d=\"M9 7 V5 a1.5 1.5 0 0 1 1.5-1.5 h3 A1.5 1.5 0 0 1 15 5 v2\"/><path d=\"M6.5 7 L7.5 21 H16.5 L17.5 7\"/><line x1=\"10\" y1=\"11\" x2=\"10\" y2=\"17\"/><line x1=\"14\" y1=\"11\" x2=\"14\" y2=\"17\"/>", "trash-alt": "<path d=\"M4 7 H20\"/><path d=\"M9 7 V5 a1.5 1.5 0 0 1 1.5-1.5 h3 A1.5 1.5 0 0 1 15 5 v2\"/><path d=\"M6.5 7 L7.5 21 H16.5 L17.5 7\"/><line x1=\"10\" y1=\"11\" x2=\"10\" y2=\"17\"/><line x1=\"14\" y1=\"11\" x2=\"14\" y2=\"17\"/>", "save": "<path d=\"M5 3 H17 L20 6 V21 H4 V3 Z\"/><path d=\"M8 3 V8 H15 V3\"/><rect x=\"8\" y=\"13\" width=\"8\" height=\"6\"/>", "link": "<path d=\"M10 14 a4 4 0 0 0 6 .4 l3-3 a4 4 0 0 0-5.6-5.6 L12 7\"/><path d=\"M14 10 a4 4 0 0 0-6-.4 l-3 3 a4 4 0 0 0 5.6 5.6 L12 17\"/>", "home": "<path d=\"M3 11 L12 3 L21 11\"/><path d=\"M5.5 9.5 V21 H18.5 V9.5\"/>", "building": "<rect x=\"5\" y=\"3\" width=\"14\" height=\"18\" rx=\"1\"/><path d=\"M9 7 h2 M13 7 h2 M9 11 h2 M13 11 h2 M9 15 h2 M13 15 h2\"/><path d=\"M3 21 H21\"/>", "school": "<path d=\"M2.5 9 L12 4.5 L21.5 9 L12 13.5 Z\"/><path d=\"M6.5 11.5 V16 a3 3 0 0 0 11 0 v-4.5\"/><line x1=\"21.5\" y1=\"9\" x2=\"21.5\" y2=\"15\"/>", "store": "<path d=\"M4 9 L5.5 4 H18.5 L20 9\"/><path d=\"M4 9 V20 H20 V9\"/><path d=\"M4 9 a2.5 2.5 0 0 0 5 0 a2.5 2.5 0 0 0 5 0 a2.5 2.5 0 0 0 5 0\"/><line x1=\"9.5\" y1=\"13\" x2=\"9.5\" y2=\"20\"/><line x1=\"14.5\" y1=\"13\" x2=\"14.5\" y2=\"20\"/>", "pills": "<rect x=\"3\" y=\"9\" width=\"11\" height=\"6\" rx=\"3\" transform=\"rotate(-35 8 12)\"/><line x1=\"8\" y1=\"9.5\" x2=\"11\" y2=\"14.5\"/><rect x=\"10\" y=\"10\" width=\"11\" height=\"6\" rx=\"3\" transform=\"rotate(35 15 13)\"/><line x1=\"14\" y1=\"10.5\" x2=\"17\" y2=\"15.5\"/>", "prescription-bottle-medical": "<path d=\"M9 3 H15 V6 H9 Z\"/><path d=\"M10 6 H14 V21 H10 Z\"/><line x1=\"12\" y1=\"10\" x2=\"12\" y2=\"16\"/><line x1=\"9.5\" y1=\"13\" x2=\"14.5\" y2=\"13\"/>", "restroom": "<circle cx=\"12\" cy=\"5\" r=\"2\"/><path d=\"M12 8 v5 M12 13 l-2.5 7 M12 13 l2.5 7 M8 10.5 h8\"/>", "parking": "<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"2\"/><path d=\"M9.5 16 V8 H13 a2.5 2.5 0 0 1 0 5 H9.5\"/>", "square-parking": "<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"2\"/><path d=\"M9.5 16 V8 H13 a2.5 2.5 0 0 1 0 5 H9.5\"/>", "charging-station": "<path d=\"M9 2 H15 V6 H9 Z\"/><path d=\"M12 6 V22\"/><path d=\"M13.5 9 L10.5 14 H13 L11 19\"/>", "bolt": "<polyline points=\"13 2 5 13 11 13 10 22 19 10 13 10 13 2\"/>", "shield": "<path d=\"M12 2.5 L20 5.5 V11 a8 8 0 0 1-16 0 V5.5 Z\"/>", "shield-alt": "<path d=\"M12 2.5 L20 5.5 V11 a8 8 0 0 1-16 0 V5.5 Z\"/><polyline points=\"9 11.5 11.2 13.7 15.5 9.5\"/>", "exclamation-triangle": "<path d=\"M12 3.5 L22 20 H2 Z\"/><line x1=\"12\" y1=\"10\" x2=\"12\" y2=\"14.5\"/><circle cx=\"12\" cy=\"17.2\" r=\"0.6\"/>", "triangle-exclamation": "<path d=\"M12 3.5 L22 20 H2 Z\"/><line x1=\"12\" y1=\"10\" x2=\"12\" y2=\"14.5\"/><circle cx=\"12\" cy=\"17.2\" r=\"0.6\"/>", "exclamation-circle": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><line x1=\"12\" y1=\"7.5\" x2=\"12\" y2=\"13.5\"/><circle cx=\"12\" cy=\"16.8\" r=\"0.6\"/>", "info-circle": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><line x1=\"12\" y1=\"11\" x2=\"12\" y2=\"16.5\"/><circle cx=\"12\" cy=\"7.8\" r=\"0.6\"/>", "flag-checkered": "<path d=\"M5 21 V3\"/><path d=\"M5 4 H19 L16.5 8 L19 12 H5\"/>", "volume-up": "<path d=\"M4 9.5 V14.5 H7.5 L12 19 V5 L7.5 9.5 Z\"/><path d=\"M15.5 9 a4.5 4.5 0 0 1 0 6\"/><path d=\"M18 6.5 a8 8 0 0 1 0 11\"/>", "expand": "<path d=\"M9 4 H4 V9\"/><path d=\"M15 4 H20 V9\"/><path d=\"M9 20 H4 V15\"/><path d=\"M15 20 H20 V15\"/>", "filter": "<path d=\"M3 5 H21 L14 13.5 V20 L10 17.5 V13.5 Z\"/>", "fire-extinguisher": "<path d=\"M10 8 H14 V21 H10 Z\"/><path d=\"M12 8 V4\"/><path d=\"M12 4 H17\"/><path d=\"M14 11 H17 a2 2 0 0 1 2 2 v2\"/><circle cx=\"12\" cy=\"12\" r=\"0.8\"/>", "water": "<path d=\"M12 3 S6 10.5 6 14.5 a6 6 0 0 0 12 0 C18 10.5 12 3 12 3 Z\"/>", "tint": "<path d=\"M12 3 S6 10.5 6 14.5 a6 6 0 0 0 12 0 C18 10.5 12 3 12 3 Z\"/>", "weight-hanging": "<circle cx=\"12\" cy=\"6\" r=\"2.5\"/><path d=\"M12 8.5 V11\"/><path d=\"M8 21 L12 11 L16 21 Z\"/>", "ruler-combined": "<path d=\"M3 16 L16 3 l5 5 L8 21 Z\"/><path d=\"M7 12 l1.5 1.5 M10 9 l1.5 1.5 M13 6 l1.5 1.5\"/>", "road": "<path d=\"M7 3 L10 21 M17 3 L14 21\"/><path d=\"M12 4 v2 M12 10 v2 M12 16 v2\"/>", "road-circle-xmark": "<path d=\"M7 3 L10 21 M17 3 L14 21\"/><path d=\"M12 4 v2 M12 10 v2 M12 16 v2\"/><circle cx=\"18.5\" cy=\"18.5\" r=\"3.5\"/><line x1=\"17\" y1=\"17\" x2=\"20\" y2=\"20\"/>", "chart-line": "<path d=\"M3 3 V21 H21\"/><polyline points=\"7 15 11 10 14 12.5 20 6\"/>", "tachometer-alt": "<path d=\"M4 14 a8 8 0 1 1 16 0\"/><line x1=\"12\" y1=\"14\" x2=\"15.5\" y2=\"9.5\"/><line x1=\"4\" y1=\"18\" x2=\"20\" y2=\"18\"/>", "camera": "<path d=\"M4 8 H7 L9 4.5 H15 L17 8 H20 a1 1 0 0 1 1 1 V20 a1 1 0 0 1-1 1 H4 a1 1 0 0 1-1-1 V9 a1 1 0 0 1 1-1 Z\"/><circle cx=\"12\" cy=\"13.5\" r=\"3.5\"/>", "video": "<rect x=\"2.5\" y=\"6\" width=\"13\" height=\"12\" rx=\"2\"/><path d=\"M15.5 10.5 L21.5 7 V17 L15.5 13.5\"/>", "comments": "<path d=\"M4 6 a2 2 0 0 1 2-2 h12 a2 2 0 0 1 2 2 v8 a2 2 0 0 1-2 2 H9 L4 20 Z\"/><path d=\"M8 9 h8 M8 12.5 h5\"/>", "paper-plane": "<path d=\"M21 3 L3 10.5 L9.5 12.5 L12.5 19 Z\"/><line x1=\"21\" y1=\"3\" x2=\"9.5\" y2=\"12.5\"/>", "moon": "<path d=\"M20 14.5 A8.5 8.5 0 0 1 9.5 4 A8.5 8.5 0 1 0 20 14.5 Z\"/>", "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\"/><line x1=\"12\" y1=\"2\" x2=\"12\" y2=\"4.5\"/><line x1=\"12\" y1=\"19.5\" x2=\"12\" y2=\"22\"/><line x1=\"2\" y1=\"12\" x2=\"4.5\" y2=\"12\"/><line x1=\"19.5\" y1=\"12\" x2=\"22\" y2=\"12\"/><line x1=\"4.9\" y1=\"4.9\" x2=\"6.7\" y2=\"6.7\"/><line x1=\"17.3\" y1=\"17.3\" x2=\"19.1\" y2=\"19.1\"/><line x1=\"4.9\" y1=\"19.1\" x2=\"6.7\" y2=\"17.3\"/><line x1=\"17.3\" y1=\"6.7\" x2=\"19.1\" y2=\"4.9\"/>", "cloud-sun": "<path d=\"M7 18 a4.5 4.5 0 0 1-.5-9 A6 6 0 0 1 18 10.5 3.5 3.5 0 0 1 17.5 18 Z\"/><line x1=\"17\" y1=\"3\" x2=\"17\" y2=\"5\"/><line x1=\"20\" y1=\"6\" x2=\"18.5\" y2=\"6\"/>", "cloud-rain": "<path d=\"M7 15 a4.5 4.5 0 0 1-.5-9 A6 6 0 0 1 18 7.5 3.5 3.5 0 0 1 17.5 15 Z\"/><line x1=\"8\" y1=\"18\" x2=\"8\" y2=\"21\"/><line x1=\"12\" y1=\"18\" x2=\"12\" y2=\"21\"/><line x1=\"16\" y1=\"18\" x2=\"16\" y2=\"21\"/>", "cloud-moon": "<path d=\"M7 18 a4.5 4.5 0 0 1-.5-9 A6 6 0 0 1 18 10.5 3.5 3.5 0 0 1 17.5 18 Z\"/><path d=\"M17 3.5 a3 3 0 0 0-2.5 4.5\"/>", "cloud-showers-heavy": "<path d=\"M7 13 a4.5 4.5 0 0 1-.5-9 A6 6 0 0 1 18 5.5 3.5 3.5 0 0 1 17.5 13 Z\"/><line x1=\"8\" y1=\"16\" x2=\"8\" y2=\"18.5\"/><line x1=\"12\" y1=\"16\" x2=\"12\" y2=\"18.5\"/><line x1=\"16\" y1=\"16\" x2=\"16\" y2=\"18.5\"/><line x1=\"10\" y1=\"20\" x2=\"10\" y2=\"21.5\"/><line x1=\"14\" y1=\"20\" x2=\"14\" y2=\"21.5\"/>", "smog": "<path d=\"M7 14 a4.5 4.5 0 0 1-.5-9 A6 6 0 0 1 18 6.5 3.5 3.5 0 0 1 17.5 14 Z\"/><line x1=\"4\" y1=\"17.5\" x2=\"20\" y2=\"17.5\"/><line x1=\"6\" y1=\"21\" x2=\"18\" y2=\"21\"/>", "snowflake": "<line x1=\"12\" y1=\"3\" x2=\"12\" y2=\"21\"/><line x1=\"4\" y1=\"7.5\" x2=\"20\" y2=\"16.5\"/><line x1=\"20\" y1=\"7.5\" x2=\"4\" y2=\"16.5\"/>", "icicles": "<line x1=\"7\" y1=\"3\" x2=\"7\" y2=\"14\"/><line x1=\"12\" y1=\"3\" x2=\"12\" y2=\"19\"/><line x1=\"17\" y1=\"3\" x2=\"17\" y2=\"11\"/>", "brain": "<path d=\"M9.5 3.5 a2.8 2.8 0 0 0-2.6 4 A2.8 2.8 0 0 0 6.5 12 a2.8 2.8 0 0 0 2.5 4.5 A2.8 2.8 0 0 0 12 20 V4 a2.8 2.8 0 0 0-2.5-.5 Z\"/><path d=\"M14.5 3.5 a2.8 2.8 0 0 1 2.6 4 A2.8 2.8 0 0 1 17.5 12 a2.8 2.8 0 0 1-2.5 4.5 A2.8 2.8 0 0 1 12 20\"/>", "box": "<path d=\"M3.5 8 L12 3.5 L20.5 8 V16 L12 20.5 L3.5 16 Z\"/><path d=\"M3.5 8 L12 12.5 L20.5 8\"/><path d=\"M12 12.5 V20.5\"/>", "bowl-food": "<path d=\"M4 12 H20 a8 8 0 0 1-16 0 Z\"/><path d=\"M8 12 a4 4 0 0 1 8 0\"/><line x1=\"7\" y1=\"5\" x2=\"7\" y2=\"8\"/><line x1=\"12\" y1=\"4\" x2=\"12\" y2=\"8\"/><line x1=\"17\" y1=\"5\" x2=\"17\" y2=\"8\"/>", "soap": "<rect x=\"3\" y=\"8\" width=\"14\" height=\"9\" rx=\"2\"/><circle cx=\"19\" cy=\"6\" r=\"1.8\"/><circle cx=\"21\" cy=\"10\" r=\"1.2\"/>", "suitcase-rolling": "<rect x=\"5\" y=\"8\" width=\"14\" height=\"13\" rx=\"2\"/><path d=\"M9 8 V6 a3 3 0 0 1 6 0 v2\"/><line x1=\"9\" y1=\"12\" x2=\"15\" y2=\"12\"/><circle cx=\"9\" cy=\"21\" r=\"0.8\"/><circle cx=\"15\" cy=\"21\" r=\"0.8\"/>", "chair": "<path d=\"M6 11 V5 a2 2 0 0 1 2-2 h8 a2 2 0 0 1 2 2 v6\"/><path d=\"M5 11 H19 V18 H5 Z\"/><line x1=\"7\" y1=\"18\" x2=\"7\" y2=\"21\"/><line x1=\"17\" y1=\"18\" x2=\"17\" y2=\"21\"/>", "mobile-screen-button": "<rect x=\"7\" y=\"2.5\" width=\"10\" height=\"19\" rx=\"2\"/><line x1=\"10.5\" y1=\"18.5\" x2=\"13.5\" y2=\"18.5\"/>", "credit-card": "<rect x=\"2.5\" y=\"5\" width=\"19\" height=\"14\" rx=\"2\"/><line x1=\"2.5\" y1=\"10\" x2=\"21.5\" y2=\"10\"/><line x1=\"6\" y1=\"15\" x2=\"10\" y2=\"15\"/>", "sign-out-alt": "<path d=\"M14 4 H20 V20 H14\"/><polyline points=\"10 8 14 12 10 16\"/><line x1=\"14\" y1=\"12\" x2=\"3\" y2=\"12\"/>", "ellipsis": "<circle cx=\"5\" cy=\"12\" r=\"1.3\"/><circle cx=\"12\" cy=\"12\" r=\"1.3\"/><circle cx=\"19\" cy=\"12\" r=\"1.3\"/>", "redo": "<path d=\"M4 10 a8 8 0 1 1 2 6\"/><polyline points=\"4 10 4 15 9 15\"/>", "undo": "<path d=\"M20 10 a8 8 0 1 0-2 6\"/><polyline points=\"20 10 20 15 15 15\"/>", "reply": "<polyline points=\"9 14 4 9 9 4\"/><path d=\"M4 9 H15 a6 6 0 0 1 6 6 v1\"/>", "sync-alt": "<path d=\"M4 12 a8 8 0 0 1 14-5.3\"/><polyline points=\"18 3 18 7.5 13.5 7.5\"/><path d=\"M20 12 a8 8 0 0 1-14 5.3\"/><polyline points=\"6 21 6 16.5 10.5 16.5\"/>", "map-marked-alt": "<path d=\"M9 4 L3 6 v14 l6 -2 6 2 6 -2 V4 l-6 2 Z\"/><line x1=\"9\" y1=\"4\" x2=\"9\" y2=\"18\"/><line x1=\"15\" y1=\"6\" x2=\"15\" y2=\"20\"/><path d=\"M15 12 a2.5 2.5 0 1 0 0.01 0\"/>", "map-location-dot": "<path d=\"M9 4 L3 6 v14 l6 -2 6 2 6 -2 V4 l-6 2 Z\"/><circle cx=\"15\" cy=\"10\" r=\"2\"/>", "street-view": "<circle cx=\"12\" cy=\"6\" r=\"2.5\"/><path d=\"M5 20 a7 7 0 0 1 14 0\"/><path d=\"M12 8.5 V13\"/><path d=\"M8.5 11.5 L12 13 L15.5 11.5\"/>", "spinner": "<path d=\"M12 3 a9 9 0 1 0 9 9\"/>"};
function dkFaSvg(name, style) {
  // [v178] Config truyen ten FA co tien to 'fa-' (vd 'fa-home') trong khi key
  // trong DK_FA_SVG khong co tien to — boc tien to truoc khi tra. Loi v177
  // lam tat ca icon theo config tra ve '' (pin cong dong, pin da luu, chi
  // tiet POI, dong ket qua search, dong hb-more... trong rong, mat icon).
  var key = String(name || '').replace(/^fa[srldb]?\s+/, '').replace(/^fa-/, '');
  var inner = (typeof DK_FA_SVG !== 'undefined' && DK_FA_SVG[key]) ? DK_FA_SVG[key] : '';
  if (!inner) return '';
  return '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' + (style ? ' style="' + style + '"' : '') + '>' + inner + '</svg>';
}
/* [v179] Icon POI ve kieu cu Font Awesome solid <i> (user khong muon icon
   POI moi line-style). Chi dung cho POI/dia diem/canh bao — icon giao
   dien khac (top bar, FAB, bottom bar, bang Lop, HUD, toast, thoi tiet)
   van dung dkFaSvg. */
function dkFaIcon(name, style) {
  var key = String(name || '').replace(/^fa[srldb]?\s+/, '').replace(/^fa-/, '');
  if (!key) return '';
  return '<i class="fas fa-' + key + '"' + (style ? ' style="' + style + '"' : '') + '></i>';
}

function changeLayer(type, btn) {
  document.querySelectorAll('.layer-option').forEach(el => el.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.getElementById('layerMenu').classList.remove('show');
  let styleUrl = MAPTILER_STYLE;
  if (type === 'trackasia-maplibre' || type === 'trackasia') styleUrl = TRACKASIA_STYLE;
  else if (type === 'satellite') styleUrl = `${WORKER_URL}/api/style?provider=satellite`;
  map.setStyle(styleUrl);
  map.once('styledata', () => {
    setTimeout(() => {
      initGpsCircleLayer();
      if (currentRouteCoords.length > 0) drawCurrentRoute();
      initMapillarySignsLayer();
      renderAvoidZonesOnMap();
      renderCommunityPoisOnMap();
      renderRestStopMarkers();
      renderSavedPlacesOnMap();
      renderReportsOnMap();
      if (typeof addTollStationLayer === 'function') addTollStationLayer();
      if (typeof _trafficOn !== 'undefined' && _trafficOn) addTrafficLayer();
      if (typeof dvApplyLayerToggles === 'function') dvApplyLayerToggles(); // [v175] Ap lai toggle lop sau khi doi nen ban do
    }, 100);
  });
}
window.goToLongPressLocation = function(lat, lng, name) {
  endPoint = { lat, lng, name };
  document.getElementById('dirInputEnd').value = name;
  document.getElementById('topSearchInput').value = name;
  document.getElementById('btnClearEnd').classList.remove('hidden');
  document.getElementById('searchClearBtn').classList.remove('hidden');
  if (touchMarker) touchMarker.remove();
  openDirections();
  if (!startPoint) refreshGPS();
};

/* ========== POI ========== */
window.openPoiSheet = function(lat, lng, addressHint) {
  if (!currentUser) { alert('Vui lòng đăng nhập để thêm địa điểm!'); return; }
  tempPoiLatLng = { lat, lng };
  tempPoiTag = null;
  document.getElementById('poiCoords').textContent = `📍 ${lat.toFixed(5)}, ${lng.toFixed(5)}${addressHint ? ' • ' + addressHint : ''}`;
  document.getElementById('poiNameInput').value = '';
  document.getElementById('poiSaveBtn').disabled = true;
  document.querySelectorAll('.poi-tag-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('poiSheet').classList.add('open');
  if (touchMarker) touchMarker.remove();
  /* Khong tu focus o ten POI khi mo sheet (ban phim tu mo gay kho chiu) — nguoi dung cham vao o moi go. */
};
window.closePoiSheet = function() { document.getElementById('poiSheet').classList.remove('open'); tempPoiLatLng = null; tempPoiTag = null; };
window.selectPoiTag = function(tag, btn) {
  tempPoiTag = tag;
  document.querySelectorAll('.poi-tag-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  updatePoiSaveBtnState();
};
function updatePoiSaveBtnState() {
  const name = document.getElementById('poiNameInput').value.trim();
  document.getElementById('poiSaveBtn').disabled = !(tempPoiTag && name.length >= 2);
}
const poiNameInputEl = document.getElementById('poiNameInput');
if (poiNameInputEl) poiNameInputEl.addEventListener('input', updatePoiSaveBtnState);

window.submitCommunityPoi = async function() {
  if (!currentUser) return alert('Chưa đăng nhập!');
  if (!tempPoiLatLng || !tempPoiTag) return alert('Vui lòng chọn loại địa điểm!');
  const name = document.getElementById('poiNameInput').value.trim();
  if (name.length < 2) return alert('Tên địa điểm quá ngắn!');
  const btn = document.getElementById('poiSaveBtn');
  btn.disabled = true;
  btn.innerHTML = '<svg class="dk-ic dk-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 a9 9 0 1 0 9 9"/></svg> Đang lưu...';
  try {
    const collectionName = tempPoiTag === 'rest_stop' ? 'rest_stops' : 'community_pois';
    await addDoc(collection(poiFsdb, collectionName), {
      lat: tempPoiLatLng.lat, lng: tempPoiLatLng.lng, name, tag: tempPoiTag,
      uid: currentUser.uid,
      authorName: currentUser.displayName || currentUser.email.split('@')[0],
      timestamp: Date.now(), upvotes: 0
    });
    closePoiSheet();
    showCustomToast('Đã thêm địa điểm!', 'success');
  } catch (e) {
    alert('Lỗi lưu: ' + e.message);
    btn.disabled = false;
    btn.innerHTML = '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6.5"/></svg> Lưu địa điểm';
  }
};

/* [v153] Thu vien dia diem: bam pin mo bottom sheet (anh + thong tin + nut Di toi). */
window.openMandatoryPlaceDetail = function(id, props, coords) {
  const place = (allMandatoryPlaces || []).find(p => p.id === id)
    || (allMandatoryPlaces || []).find(p => p.name === (props && props.name));
  if (!place) return;
  currentDetailPoi = { lat: place.lat, lng: place.lon, name: place.name };
  const content = document.getElementById('poiDetailContent');
  const imgs = Array.isArray(place.images) ? place.images.filter(x => x && x.url) : [];
  const photosHtml = imgs.length ? `
    <div class="mand-photos">${imgs.map(im => `<img src="${escapeHtml(im.url)}" alt="${escapeHtml(place.name)}" loading="lazy">`).join('')}</div>
    <div class="mand-photo-credit">Ảnh: ${escapeHtml(imgs.map(im => im.credit || 'Wikimedia Commons').join(' • '))}</div>` : '';
  content.innerHTML = `
    ${photosHtml}
    <div class="poi-detail-header">
      <div class="poi-detail-icon" style="background: linear-gradient(135deg, #0d9488, #0d9488dd);"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 L14.7 9 L20.5 9.7 L16.4 13.6 L17.4 19.5 L12 16.6 L6.6 19.5 L7.6 13.6 L3.5 9.7 L9.3 9 Z"/></svg></div>
      <div class="poi-detail-header-text">
        <div class="poi-detail-name">${escapeHtml(place.name)}</div>
        <span class="poi-detail-tag-badge" style="background:#0d9488;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg> Thư viện địa điểm</span>
      </div>
    </div>
    ${place.address ? `<div class="poi-detail-coords"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg><div class="poi-detail-coords-text">${escapeHtml(place.address)}</div></div>` : ''}
    ${place.desc ? `<div class="mand-place-desc">${escapeHtml(place.desc)}</div>` : ''}
    <div class="poi-detail-actions">
      <button class="poi-detail-btn primary" onclick="goToPoiFromDetail()"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L19 21 L12 17 L5 21 Z"/></svg> Đi tới địa điểm này</button>
    </div>`;
  document.getElementById('poiDetailSheet').classList.add('open');
  if (typeof touchMarker !== 'undefined' && touchMarker) touchMarker.remove();
};

/* [v153] Vung cam: bam nut do mo bottom sheet ghi ro xe nao bi cam + thoi gian cam. */
function avoidZoneBanLines(zone) {
  const lines = [];
  const bv = Array.isArray(zone.bannedVehicles) ? zone.bannedVehicles : [];
  const fmtDate = (s) => {
    if (!s) return '';
    const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(s);
  };
  if (bv.includes('bus')) {
    const seats = Array.isArray(zone.busSeats) ? zone.busSeats : [];
    if (seats.includes('31')) lines.push({ icon: 'fa-bus', text: 'Xe buýt trên 30 chỗ (31+ chỗ)' });
    if (seats.includes('9')) lines.push({ icon: 'fa-bus', text: 'Xe buýt từ 9 chỗ trở lên' });
    if (!seats.length) lines.push({ icon: 'fa-bus', text: 'Tất cả xe buýt' });
  }
  if (bv.includes('truck')) {
    const ax = Array.isArray(zone.truckAxles) ? zone.truckAxles : [];
    if (ax.length) {
      const min = Math.min(...ax.map(x => parseInt(x, 10)).filter(n => !isNaN(n)));
      lines.push({ icon: 'fa-truck', text: `Xe tải từ ${min} trục trở lên` });
    } else lines.push({ icon: 'fa-truck', text: 'Tất cả xe tải' });
  }
  if (bv.includes('car')) {
    const cs = Array.isArray(zone.carSeats) ? zone.carSeats : [];
    if (cs.includes('9')) lines.push({ icon: 'fa-car', text: 'Ô tô từ 9 chỗ trở lên' });
    else if (!cs.length) lines.push({ icon: 'fa-car', text: 'Tất cả ô tô' });
    else lines.push({ icon: 'fa-car', text: `Ô tô (${cs.join(', ')} chỗ)` });
  }
  return { lines, fmtDate };
}
window.openAvoidZoneDetail = function(zone) {
  if (!zone) return;
  const isActive = isZoneCurrentlyActive(zone);
  const { lines, fmtDate } = avoidZoneBanLines(zone);
  const period = zone.startDate || zone.endDate
    ? `Từ ${fmtDate(zone.startDate) || '…'} đến ${zone.endDate ? fmtDate(zone.endDate) : 'chưa có ngày hết (đang có hiệu lực)'}`
    : 'Chưa rõ thời gian';
  const timeRange = (zone.timeStart && zone.timeEnd) ? `Hàng ngày ${zone.timeStart} – ${zone.timeEnd}` : '';
  const content = document.getElementById('poiDetailContent');
  content.innerHTML = `
    <div class="poi-detail-header">
      <div class="poi-detail-icon" style="background: linear-gradient(135deg, #ef4444, #ef4444dd);"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="5.5" y1="5.5" x2="18.5" y2="18.5"/></svg></div>
      <div class="poi-detail-header-text">
        <div class="poi-detail-name">🚫 ${escapeHtml(zone.name || 'Tuyến đường cấm')}</div>
        <span class="poi-detail-tag-badge" style="background:${isActive ? '#ef4444' : '#64748b'};">${isActive ? 'Đang cấm' : 'Chưa tới giờ cấm'}</span>
      </div>
    </div>
    <div class="mand-avoid-title">Xe bị cấm:</div>
    ${lines.length ? lines.map(l => `<div class="mand-avoid-row">${dkFaIcon(l.icon)}<span>${escapeHtml(l.text)}</span></div>`).join('') : '<div class="mand-avoid-row"><span>Chưa rõ loại xe</span></div>'}
    <div class="poi-detail-coords" style="margin-top:12px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/></svg><div class="poi-detail-coords-text">${escapeHtml(period)}${timeRange ? `<br>${escapeHtml(timeRange)}` : ''}</div></div>`;
  document.getElementById('poiDetailSheet').classList.add('open');
  if (typeof touchMarker !== 'undefined' && touchMarker) touchMarker.remove();
};

window.openPoiDetail = function(source, id) {
  const poi = [...allCommunityPois, ...allRestStops].find(p => p._id === id && p.source === source);
  if (!poi) return;
  currentDetailPoi = { ...poi };
  const conf = POI_TAG_CONFIG[poi.tag] || POI_TAG_CONFIG.supermarket;
  const content = document.getElementById('poiDetailContent');
  content.innerHTML = `
    <div class="poi-detail-header">
      <div class="poi-detail-icon" style="background: linear-gradient(135deg, ${conf.color}, ${conf.color}dd);">${dkFaIcon(conf.icon)}</div>
      <div class="poi-detail-header-text">
        <div class="poi-detail-name">${escapeHtml(poi.name)}</div>
        <span class="poi-detail-tag-badge" style="background: ${conf.color};">${dkFaIcon(conf.icon)} ${conf.label}</span>
      </div>
    </div>
    <div class="poi-detail-coords">
      <svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>
      <div class="poi-detail-coords-text">${poi.lat.toFixed(6)}, ${poi.lng.toFixed(6)}</div>
      <button onclick="copyPoiCoords()" style="background:transparent; color:var(--primary); font-size:1.1rem; padding:4px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15 H4 a2 2 0 0 1-2-2 V4 a2 2 0 0 1 2-2 h9 a2 2 0 0 1 2 2 v1"/></svg></button>
    </div>
    <div class="poi-detail-meta">
      <span><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#3b82f6;"><circle cx="12" cy="12" r="9"/><polyline points="8 12.5 11 15.5 16 9"/></svg> Địa điểm cộng đồng</span>
      ${poi.authorName ? `<span><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.8"/><path d="M4.5 20 a7.5 7.5 0 0 1 15 0"/></svg> ${escapeHtml(poi.authorName)}</span>` : ''}
      ${poi.timestamp ? `<span><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg> ${new Date(poi.timestamp).toLocaleDateString('vi-VN')}</span>` : ''}
    </div>
    <div class="poi-detail-actions">
      <button class="poi-detail-btn primary" onclick="goToPoiFromDetail()"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 L19 21 L12 17 L5 21 Z"/></svg> Tới chỗ này</button>
      <button class="poi-detail-btn share" onclick="sharePoiFromDetail()"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><line x1="8.2" y1="10.8" x2="15.8" y2="6.2"/><line x1="8.2" y1="13.2" x2="15.8" y2="17.8"/></svg> Chia sẻ</button>
    </div>`;
  document.getElementById('poiDetailSheet').classList.add('open');
  if (touchMarker) touchMarker.remove();
};
window.closePoiDetail = function() { document.getElementById('poiDetailSheet').classList.remove('open'); currentDetailPoi = null; };
window.goToPoiFromDetail = function() {
  if (!currentDetailPoi) return;
  const { lat, lng, name } = currentDetailPoi;
  closePoiDetail();
  goToLongPressLocation(lat, lng, name);
};
window.sharePoiFromDetail = function() {
  if (!currentDetailPoi) return;
  shareLocation(currentDetailPoi.lat, currentDetailPoi.lng, currentDetailPoi.name);
};
window.copyPoiCoords = function() {
  if (!currentDetailPoi) return;
  const text = `${currentDetailPoi.lat.toFixed(6)}, ${currentDetailPoi.lng.toFixed(6)}`;
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => showCustomToast('Đã copy toạ độ!', 'success'));
  else prompt('Copy toạ độ:', text);
};

function setupSwipeDown(sheetId, handleId, closeFn) {
  const sheet = document.getElementById(sheetId);
  const handle = document.getElementById(handleId);
  if (!sheet || !handle || sheet._swipeBound) return;
  sheet._swipeBound = true;
  let startY = 0, currentY = 0, isDragging = false, _swRaf = 0, _swDy = 0;
  handle.addEventListener('touchstart', (e) => { startY = e.touches[0].clientY; currentY = startY; isDragging = true; sheet.style.transition = 'none'; sheet.style.willChange = 'transform'; }, { passive: true });
  handle.addEventListener('touchmove', (e) => {
    if (!isDragging) return;
    currentY = e.touches[0].clientY;
    _swDy = currentY - startY;
    if (_swDy <= 0 || _swRaf) return;
    _swRaf = requestAnimationFrame(() => { _swRaf = 0; sheet.style.transform = `translateY(${_swDy}px)`; });
  }, { passive: true });
  handle.addEventListener('touchend', () => {
    if (!isDragging) return;
    isDragging = false;
    if (_swRaf) { cancelAnimationFrame(_swRaf); _swRaf = 0; }
    sheet.style.willChange = '';
    sheet.style.transition = 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
    const deltaY = currentY - startY;
    if (deltaY > 100) { sheet.style.transform = ''; closeFn(); } else sheet.style.transform = '';
  });
}
setTimeout(() => {
  setupSwipeDown('dirSheet', 'dirSheetHandle', () => { try{ closeDirections(); }catch(e){} });
  setupSwipeDown('poiDetailSheet', 'poiDetailSwipeHandle', () => closePoiDetail());
  setupSwipeDown('poiSheet', 'poiSheetSwipeHandle', () => closePoiSheet());
  setupSwipeDown('nearbyResultsSheet', 'nearbyResultsSwipeHandle', () => { try{ clearNearbyResults(); }catch(e){ closeNearbyResultsSheet(); } });
  setupSwipeDown('dkOffSheet', 'dkOffSwipeHandle', () => { try { window.dkCloseOffline(); } catch (e) {} });
  setupSwipeDown('dkGraphSheet', 'dkGraphSwipeHandle', () => { try { window.dkCloseGraphPacks(); } catch (e) {} });
}, 500);

let zoomHintShown = false;
function showZoomHint() {
  if (zoomHintShown) return;
  zoomHintShown = true;
  const t = document.createElement('div');
  t.className = 'zoom-hint-toast';
  t.innerHTML = '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--primary);"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg><span>Zoom gần hơn để xem địa điểm</span>';
  document.body.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity 0.3s'; setTimeout(() => { t.remove(); zoomHintShown = false; }, 300); }, 2500);
}
window.toggleRestStopFilter = function() {
  restStopFilterActive = !restStopFilterActive;
  const btn = document.getElementById('btnRestStopFilter');
  if (btn) btn.classList.toggle('active', restStopFilterActive);
  renderRestStopMarkers();
  renderCommunityPoisOnMap();
  showCustomToast(restStopFilterActive ? `Đang hiện ${restStopMarkers.length} trạm dừng nghỉ` : 'Đã hiện tất cả địa điểm', 'info');
};

/* ========== LIVE ========== */
function liveLerp(a, b, t) { return a + (b - a) * t; }
function liveEase(t) { return t < 0.5 ? 2*t*t : 1 - Math.pow(-2*t+2, 2)/2; }
function liveHaversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2-lat1)*Math.PI/180, dLng = (lng2-lng1)*Math.PI/180;
  const a = Math.sin(dLat/2) ** 2 + Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) * Math.sin(dLng/2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
function generateLiveRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 6; i++) c += chars[Math.floor(Math.random()*chars.length)];
  return c;
}
function startLiveAnim(animState) {
  if (animState.animId) cancelAnimationFrame(animState.animId);
  animState.startTime = performance.now();
  const step = (now) => {
    const elapsed = now - animState.startTime;
    let t = Math.min(elapsed / animState.duration, 1);
    const e = liveEase(t);
    const lat = liveLerp(animState.from.lat, animState.to.lat, e);
    const lng = liveLerp(animState.from.lng, animState.to.lng, e);
    if (animState.marker) animState.marker.setLngLat([lng, lat]);
    if (t < 1) animState.animId = requestAnimationFrame(step);
    else { animState.animId = null; if (animState.marker) animState.marker.setLngLat([animState.to.lng, animState.to.lat]); }
  };
  animState.animId = requestAnimationFrame(step);
}
function animateLiveTo(animState, newLat, newLng, duration = LIVE_ANIM_DURATION) {
  if (!animState || !animState.marker) return;
  const cur = animState.marker.getLngLat();
  animState.from = { lat: cur.lat, lng: cur.lng };
  animState.to = { lat: newLat, lng: newLng };
  animState.duration = duration;
  startLiveAnim(animState);
}

/* [Live Room 2026-11-29] Thanh gat Live cu da bo: mo Live Room bang nut
   "Mo Live Room" o the Live Room, hien file live-room trong iframe ngay
   trong app chinh. Dau X dong khung = tat toan bo Live Room. */
window.openLiveRoomFrame = function() {
  if (!currentUser) return alert('Vui lòng đăng nhập!');
  const wrap = document.getElementById('liveRoomFrameWrap');
  const frame = document.getElementById('liveRoomFrame');
  if (!wrap || !frame) return;
  try { closeMenu(); } catch (e) {}
  frame.src = '../live-room/';
  wrap.style.display = 'block';
};
window.closeLiveRoomFrame = async function() {
  const wrap = document.getElementById('liveRoomFrameWrap');
  const frame = document.getElementById('liveRoomFrame');
  if (wrap) wrap.style.display = 'none';
  if (frame) frame.src = 'about:blank'; // unload iframe -> dung session Live Room trong iframe
  try { await stopLiveSession(); } catch (e) {} // tat ca session Live Room o app chinh
};

/* [Hotel AI 2026-12-01] Mo hotelAI.html de len giong Live Room.
   hotelAI.html goi Worker /api/hotels, user chon phong xong gui postMessage
   {type:'hotel-selected', hotel:{...}} ve day -> dong khung, dua khach san
   vao AI de phan tich tiep lich trinh (lay khach san lam cho o).
   Mo rieng ngoai trinh duyet thi khong tra ve duoc (chi luu localStorage). */
window.openHotelFrame = function(opts) {
  opts = opts || {};
  const wrap = document.getElementById('hotelFrameWrap');
  const frame = document.getElementById('hotelFrame');
  if (!wrap || !frame) return;
  const q = new URLSearchParams();
  if (opts.city) q.set('city', opts.city);
  if (opts.checkin) q.set('checkin', opts.checkin);
  if (opts.checkout) q.set('checkout', opts.checkout);
  if (opts.adults) q.set('adults', String(opts.adults));
  if (opts.children) q.set('children', String(opts.children));
  if (opts.hotelBudget) q.set('hotelBudget', String(opts.hotelBudget));
  frame.src = 'hotelAI.html?v=20261201v116' + (q.toString() ? '&' + q.toString() : '');
  wrap.style.display = 'block';
};
window.closeHotelFrame = function() {
  const wrap = document.getElementById('hotelFrameWrap');
  const frame = document.getElementById('hotelFrame');
  if (wrap) wrap.style.display = 'none';
  if (frame) frame.src = 'about:blank';
};
window.addEventListener('message', function(ev) {
  const d = ev && ev.data;
  if (!d || typeof d !== 'object') return;
  if (d.type === 'hotel-cancelled') { window.closeHotelFrame(); return; }
  if (d.type === 'hotel-selected' && d.hotel) {
    const h = d.hotel;
    try { localStorage.setItem('drivekit_selected_hotel', JSON.stringify(h)); } catch (e) {}
    window.closeHotelFrame();
    const money = (n) => new Intl.NumberFormat('vi-VN').format(n) + 'đ';
    const hRooms = h.rooms || 1;
    const hTotal = (h.room && h.room.price_total ? h.room.price_total : 0) * hRooms;
    // Tin CONG KHAI (hien trong bong bong chat): chi thong tin khach san.
    const msg = 'Tôi đã chọn khách sạn ' + h.name + ' ở ' + (h.city || '') + ', phòng ' + (h.room && h.room.name) + ', giá ' + money(h.room.price_total) + '/phòng' + (hRooms > 1 ? ' × ' + hRooms + ' phòng = tổng ' + money(hTotal) : '') + ' cho ' + h.nights + ' đêm (' + h.checkin + ' đến ' + h.checkout + ', ' + h.adults + ' người' + (h.children ? ', ' + h.children + ' trẻ em' : '') + ', ' + hRooms + ' phòng)' + (h.room.breakfast ? ', có ăn sáng' : ', không ăn sáng') + '.';
    // Huong dan AN (gui kem system, khong hien trong chat): lay KS lam cho o,
    // viet ten KS trong dau `...` de hien khung copy, nhac tim tren app dat phong.
    const hidden = 'Hãy lấy khách sạn này làm chỗ ở và phân tích tiếp lịch trình: tính tổng chi phí chuyến đi, đường đi từ khách sạn tới các điểm chơi, và gợi ý lịch trình mỗi ngày. Trong câu trả lời, viết tên khách sạn “' + h.name + '” trong dấu `...` ở một dòng riêng để hiện khung copy, và nhắc tôi có thể tìm tên này trên Traveloka, Agoda hoặc các ứng dụng đặt phòng khác.';
    try { aiAsk(msg, 'plan', hidden); } catch (e) {}
  }
});
window.toggleLiveRoom = window.openLiveRoomFrame;

async function startLiveSession() {
  liveEnabled = true;
  updateLiveUI();
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      lastUserPos = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, ts: Date.now() };
      await createLiveRoom(true);
      startLiveGpsLoop();
    },
    (err) => { alert('Không lấy được GPS. Hãy bật định vị!'); const _sw = document.getElementById('liveToggleSwitch'); if (_sw) _sw.checked = false; liveEnabled = false; updateLiveUI(); },
    { enableHighAccuracy: true, timeout: 15000 }
  );
}

function startLiveGpsLoop() {
  if (liveGpsInterval) clearInterval(liveGpsInterval);
  liveGpsInterval = setInterval(() => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newPos = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, heading: pos.coords.heading, ts: Date.now() };
        if (lastUserPos && liveHaversine(lastUserPos.lat, lastUserPos.lng, newPos.lat, newPos.lng) * 1000 < 1) return;
        lastUserPos = newPos;
        pushLivePositionToRTDB();
      },
      (err) => console.warn('GPS loop err:', err),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, LIVE_GPS_INTERVAL);
}

async function pushLivePositionToRTDB() {
  if (!currentUser || !liveRoomCode || !lastUserPos) return;
  const myData = {
    uid: currentUser.uid,
    name: currentUser.displayName || currentUser.email.split('@')[0],
    lat: lastUserPos.lat,
    lng: lastUserPos.lng,
    accuracy: lastUserPos.accuracy || 10,
    heading: lastUserPos.heading || 0,
    timestamp: Date.now()
  };
  try {
    await set(ref(db, `live_rooms/${liveRoomCode}/members/${currentUser.uid}`), myData);
    if (liveIsPublic) {
      await set(ref(db, `public_users/${currentUser.uid}`), { ...myData, public: true });
    }
  } catch (e) { console.warn('pushLive:', e); }
}

async function createLiveRoom(auto = false) {
  if (!currentUser) { if (!auto) alert('Chưa đăng nhập!'); return; }
  if (liveRoomCode) await stopLiveSession();
  const code = generateLiveRoomCode();
  try {
    await set(ref(db, `live_rooms/${code}`), {
      code,
      host: currentUser.uid,
      hostName: currentUser.displayName || currentUser.email.split('@')[0],
      createdAt: Date.now(),
      public: false
    });
    liveRoomCode = code;
    liveEnabled = true;
    liveIsPublic = false;

    const myRef = ref(db, `live_rooms/${code}/members/${currentUser.uid}`);
    await set(myRef, {
      uid: currentUser.uid,
      name: currentUser.displayName || currentUser.email.split('@')[0],
      lat: lastUserPos?.lat || null,
      lng: lastUserPos?.lng || null,
      timestamp: Date.now()
    });
    onDisconnect(myRef).remove();

    subscribeToLiveRoom(code);
    updateLiveUI();
    showCustomToast(`Đã tạo phòng: ${code}`, 'success');
  } catch (e) { console.error('createLiveRoom:', e); alert('Lỗi tạo phòng: ' + e.message); }
}
window.createLiveRoom = createLiveRoom;

window.joinLiveRoom = async function() {
  if (!currentUser) return alert('Vui lòng đăng nhập!');
  const input = document.getElementById('liveJoinCodeInput');
  if (!input) return; // o nhap ma cu da bo, vao phong bang file live-room
  const code = (input.value || '').toUpperCase().trim();
  if (!code || code.length !== 6) return alert('Mã phòng phải có 6 ký tự!');
  const snap = await get(ref(db, `live_rooms/${code}`));
  if (!snap.exists()) return alert('Phòng không tồn tại!');
  if (liveRoomCode) await stopLiveSession();

  liveRoomCode = code;
  liveEnabled = true;
  isViewingLiveTrack = false;

  const myRef = ref(db, `live_rooms/${code}/members/${currentUser.uid}`);
  await set(myRef, {
    uid: currentUser.uid,
    name: currentUser.displayName || currentUser.email.split('@')[0],
    lat: lastUserPos?.lat || null,
    lng: lastUserPos?.lng || null,
    timestamp: Date.now()
  });
  onDisconnect(myRef).remove();

  startLiveGpsLoop();
  subscribeToLiveRoom(code);
  updateLiveUI();
  showCustomToast(`Đã vào phòng: ${code}`, 'success');
};

window.leaveLiveRoom = async function() {
  await stopLiveSession();
  showCustomToast('Đã rời phòng', 'info');
};

window.toggleLivePublic = async function() {
  if (!currentUser || !liveRoomCode) return;
  const _psw = document.getElementById('livePublicSwitch');
  if (!_psw) return; // cong tac Public cu da bo
  const on = _psw.checked;
  liveIsPublic = on;
  await set(ref(db, `live_rooms/${liveRoomCode}/public`), on);
  if (on) await pushLivePositionToRTDB();
  else await remove(ref(db, `public_users/${currentUser.uid}`)).catch(() => {});
  showCustomToast(on ? 'Đã bật Public mode' : 'Đã tắt Public mode', 'info');
};

window.copyLiveRoomCode = function() {
  if (!liveRoomCode) return;
  if (navigator.clipboard) navigator.clipboard.writeText(liveRoomCode).then(() => showCustomToast('Đã copy mã phòng!', 'success'));
  else prompt('Mã phòng:', liveRoomCode);
};

window.initViewerLiveRoom = async function(code) {
  code = String(code).toUpperCase().trim();
  if (!currentUser) return;
  const snap = await get(ref(db, `live_rooms/${code}`));
  if (!snap.exists()) { showCustomToast('Phòng không tồn tại hoặc đã đóng', 'danger'); return; }
  isViewingLiveTrack = true;
  subscribeToLiveRoom(code);
  showCustomToast(`Đang xem phòng: ${code}`, 'info');
};

function subscribeToLiveRoom(code) {
  if (liveRoomUnsub) { liveRoomUnsub(); liveRoomUnsub = null; }
  liveRoomUnsub = onValue(ref(db, `live_rooms/${code}/members`), (snap) => {
    const data = snap.val() || {};
    liveRoomMembers = [];
    Object.entries(data).forEach(([uid, m]) => { liveRoomMembers.push({ uid, ...m }); });
    renderLiveMembers();
    renderLiveMemberList();
  }, (err) => console.warn('liveRoomUnsub:', err));
}

function renderLiveMembers() {
  const now = Date.now();
  const activeUids = new Set();
  liveRoomMembers.forEach(m => {
    if (!m.lat || !m.lng) return;
    if (now - (m.timestamp || 0) > LIVE_HEARTBEAT_TIMEOUT) return;
    if (m.uid === currentUser?.uid) return;
    activeUids.add(m.uid);
    if (!liveMemberMarkers[m.uid]) {
      const el = document.createElement('div');
      el.className = 'live-other-pin';
      el.innerHTML = `<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.8"/><path d="M4.5 20 a7.5 7.5 0 0 1 15 0"/></svg>`;
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([m.lng, m.lat]).addTo(map);
      liveMemberMarkers[m.uid] = marker;
      liveMemberAnimStates[m.uid] = { marker, from: { lat: m.lat, lng: m.lng }, to: { lat: m.lat, lng: m.lng }, duration: LIVE_ANIM_DURATION };
      el.addEventListener('click', () => {
        new maplibregl.Popup({ offset: 15 }).setLngLat([m.lng, m.lat])
          .setHTML(`<b>${escapeHtml(m.name || 'User')}</b>`).addTo(map);
      });
    } else {
      const anim = liveMemberAnimStates[m.uid];
      if (anim) animateLiveTo(anim, m.lat, m.lng);
    }
  });
  Object.keys(liveMemberMarkers).forEach(uid => {
    if (!activeUids.has(uid)) {
      try { liveMemberMarkers[uid].remove(); } catch(e){}
      delete liveMemberMarkers[uid];
      const a = liveMemberAnimStates[uid];
      if (a?.animId) cancelAnimationFrame(a.animId);
      delete liveMemberAnimStates[uid];
    }
  });
}

function renderLiveMemberList() {
  const listEl = document.getElementById('liveMemberList');
  const countEl = document.getElementById('liveMemberCount');
  if (!listEl) return;
  const now = Date.now();
  const active = liveRoomMembers.filter(m => now - (m.timestamp || 0) < LIVE_HEARTBEAT_TIMEOUT);
  if (countEl) countEl.textContent = active.length;
  if (active.length === 0) {
    listEl.innerHTML = `<div style="text-align:center; padding:16px; color:var(--text-muted); font-size:0.75rem;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="font-size:1.5rem; opacity:0.3; display:block; margin-bottom:6px;"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20 a6.5 6.5 0 0 1 13 0"/><path d="M16 5 a3.5 3.5 0 0 1 0 6.5"/><path d="M17.5 14.5 a6.5 6.5 0 0 1 4 5.5"/></svg>Chưa có ai</div>`;
    return;
  }
  listEl.innerHTML = active.map(m => {
    const isMe = m.uid === currentUser?.uid;
    const initial = (m.name || 'U').charAt(0).toUpperCase();
    return `<div class="live-member-item ${isMe ? 'me' : ''}">
      <div class="lm-avatar">${initial}</div>
      <div class="lm-info"><div class="lm-name">${escapeHtml(m.name || 'User')}${isMe ? ' (bạn)' : ''}</div><div class="lm-meta">${m.timestamp ? new Date(m.timestamp).toLocaleTimeString('vi-VN') : ''}</div></div>
    </div>`;
  }).join('');
}

async function stopLiveSession() {
  liveEnabled = false;
  if (liveGpsInterval) { clearInterval(liveGpsInterval); liveGpsInterval = null; }
  if (liveHeartbeatInterval) { clearInterval(liveHeartbeatInterval); liveHeartbeatInterval = null; }
  if (liveRoomUnsub) { liveRoomUnsub(); liveRoomUnsub = null; }
  if (livePublicUnsub) { livePublicUnsub(); livePublicUnsub = null; }
  if (currentUser && liveRoomCode) {
    await remove(ref(db, `live_rooms/${liveRoomCode}/members/${currentUser.uid}`)).catch(()=>{});
    await remove(ref(db, `public_users/${currentUser.uid}`)).catch(()=>{});
  }
  Object.values(liveMemberAnimStates).forEach(a => { if (a.animId) cancelAnimationFrame(a.animId); });
  Object.values(liveMemberMarkers).forEach(m => { try { m.remove(); } catch(e){} });
  liveMemberMarkers = {};
  liveMemberAnimStates = {};
  if (liveMyAnimState?.animId) cancelAnimationFrame(liveMyAnimState.animId);
  if (liveMyMarker) { try { liveMyMarker.remove(); } catch(e){} liveMyMarker = null; }
  liveMyAnimState = null;
  liveRoomCode = null;
  liveIsPublic = false;
  liveRoomMembers = [];
  livePublicUsers = [];
  isViewingLiveTrack = false;
  updateLiveUI();
}

function updateLiveUI() {
  const badge = document.getElementById('liveStatusBadge');
  const features = document.getElementById('liveFeatures');
  const overlay = document.getElementById('liveDisabledOverlay');
  const codeBox = document.getElementById('liveRoomCodeBox');
  const actions = document.getElementById('liveRoomActions');
  const publicBox = document.getElementById('livePublicBox');
  const membersBox = document.getElementById('liveMembersBox');
  const leaveBtn = document.getElementById('liveLeaveBtn');
  const codeText = document.getElementById('liveRoomCodeText');
  if (!badge) return;
  if (liveEnabled) {
    badge.textContent = 'LIVE';
    badge.classList.add('on');
    badge.style.display = 'inline-block';
    features.style.opacity = '1';
    features.style.pointerEvents = 'auto';
    overlay.style.display = 'none';
  } else {
    badge.textContent = 'OFF';
    badge.classList.remove('on');
    badge.style.display = 'none';
    features.style.opacity = '0.4';
    features.style.pointerEvents = 'none';
    overlay.style.display = 'flex';
    codeBox.style.display = 'none';
    actions.style.display = 'flex';
    publicBox.style.display = 'none';
    membersBox.style.display = 'none';
    leaveBtn.style.display = 'none';
    return;
  }
  if (liveRoomCode) {
    codeText.textContent = liveRoomCode;
    codeBox.style.display = 'flex';
    actions.style.display = 'none';
    publicBox.style.display = 'block';
    membersBox.style.display = 'block';
    leaveBtn.style.display = 'block';
  } else {
    codeBox.style.display = 'none';
    actions.style.display = 'flex';
    publicBox.style.display = 'none';
    membersBox.style.display = 'none';
    leaveBtn.style.display = 'none';
  }
}

/* ========== MENU LIST RENDERS ========== */
function renderHistoryList() {
  const el = document.getElementById('historyList');
  if (!el) return;
  if (!allHistory || allHistory.length === 0) {
    el.innerHTML = '<div style="text-align:center; color:var(--text-muted); font-size:0.85rem;">Chưa có chuyến đi nào</div>';
    return;
  }
  el.innerHTML = allHistory.slice(0, 20).map(h => `
    <div class="history-item">
      <div class="time">${h.timestamp ? new Date(h.timestamp).toLocaleString('vi-VN') : ''}</div>
      <div class="route"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--primary);"><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19 H15 a3 3 0 0 0 0-6 H9 a3 3 0 0 1 0-6 h6.5"/></svg> ${escapeHtml(h.startName || '?')} → ${escapeHtml(h.endName || '?')}</div>
      ${h.distance ? `<div style="font-size:0.75rem; color:var(--text-muted);">${(h.distance/1000).toFixed(1)} km</div>` : ''}
    </div>
  `).join('');
}
function renderSavedRoutesList() {
  const el = document.getElementById('savedRoutesList');
  if (!el) return;
  if (!allSavedRoutes || allSavedRoutes.length === 0) {
    el.innerHTML = '<div style="text-align:center; color:var(--text-muted); font-size:0.85rem;">Chưa có lộ trình nào</div>';
    return;
  }
  el.innerHTML = allSavedRoutes.slice(0, 20).map((r, i) => `
    <div class="history-item" style="cursor:pointer;" data-route-idx="${i}">
      <div class="time">${r.timestamp ? new Date(r.timestamp).toLocaleString('vi-VN') : ''}</div>
      <div class="route"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--success);"><path d="M6 3 H18 V21 L12 16.5 L6 21 Z"/></svg> ${escapeHtml(r.startName || '?')} → ${escapeHtml(r.endName || '?')}</div>
    </div>
  `).join('');
  el.querySelectorAll('[data-route-idx]').forEach(item => {
    item.addEventListener('click', () => {
      const r = allSavedRoutes[parseInt(item.dataset.routeIdx)];
      if (!r) return;
      startPoint = { lat: r.startLat, lng: r.startLng, name: r.startName };
      endPoint = { lat: r.endLat, lng: r.endLng, name: r.endName };
      closeMenu();
      openDirections();
      showCustomToast('Đã nạp lộ trình đã lưu', 'info');
    });
  });
}
/* [Chuyen di da luu 2026-12-02] Danh sach lich trinh AI da luu (Firestore
   users/{uid}/savedTrips). Bam vao 1 chuyen di de mo lai bai ke hoach trong
   bang AI (kem thong tin chuyen di de hoi tiep / chi duong). */
function renderSavedTripsList() {
  const el = document.getElementById('savedTripsList');
  if (!el) return;
  // Chua dang nhap: doc ban local tren may.
  let trips = (typeof allSavedTrips !== 'undefined' && allSavedTrips) ? allSavedTrips : [];
  if (!trips.length && !(typeof currentUser !== 'undefined' && currentUser)){
    try{
      const local = JSON.parse(localStorage.getItem('drivekit_saved_trips') || '[]');
      trips = Array.isArray(local) ? local : [];
    }catch(e){ trips = []; }
  }
  if (!trips.length) {
    el.innerHTML = '<div style="text-align:center; color:var(--text-muted); font-size:0.85rem;">Chưa có chuyến đi nào</div>';
    return;
  }
  el.innerHTML = trips.slice(0, 20).map((t, i) => `
    <div class="history-item" style="cursor:pointer;position:relative;" data-trip-idx="${i}">
      <div class="time">${t.timestamp ? new Date(t.timestamp).toLocaleString('vi-VN') : ''}</div>
      <div class="route"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--primary);"><rect x="5" y="8" width="14" height="13" rx="2"/><path d="M9 8 V6 a3 3 0 0 1 6 0 v2"/><line x1="9" y1="12" x2="15" y2="12"/><circle cx="9" cy="21" r="0.8"/><circle cx="15" cy="21" r="0.8"/></svg> ${escapeHtml(t.name || t.city || 'Chuyến đi')}</div>
      <div style="font-size:12px;color:var(--text-muted);margin-top:2px">${escapeHtml([t.nights ? t.nights + ' đêm' : '', t.adults ? t.adults + ' người lớn' : '', t.hotelName ? '🏨 ' + t.hotelName : ''].filter(Boolean).join(' · '))}</div>
      <button type="button" class="trip-del-btn" data-trip-del="${i}" title="Xóa chuyến này" style="position:absolute;top:6px;right:6px;background:transparent;border:none;color:var(--danger);font-size:15px;padding:4px 6px;cursor:pointer;">🗑️</button>
    </div>
  `).join('');
  el.querySelectorAll('[data-trip-del]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = trips[parseInt(btn.dataset.tripDel)];
      if (t) askDeleteSavedTrip(t);
    });
  });
  el.querySelectorAll('[data-trip-idx]').forEach(item => {
    item.addEventListener('click', () => {
      const t = trips[parseInt(item.dataset.tripIdx)];
      if (!t) return;
      // [v134] Bam chuyen da luu -> mo popup lon xem noi dung (noidung.html
      // trong iframe), thay vi mo thang bang AI. Nut "Mo trong Tro ly AI"
      // trong popup se goi openSavedTripInAi(t) (luong v133).
      try{ closeMenu(); }catch(e){}
      try{ openNoidungPopup(t); }catch(e){}
    });
  });
}
window.renderSavedTripsList = renderSavedTripsList;

// [v140] Xoa 1 chuyen da luu: hien popup hoi "chi xoa trang hay xoa ca
// hai (trang va Calendar)?". Neu chuyen chua luu len Calendar thi chi
// co lua chon xoa trang.
let deleteTripTarget = null;
function askDeleteSavedTrip(t){
  deleteTripTarget = t || null;
  if (!deleteTripTarget) return;
  const m = document.getElementById('deleteTripModal');
  if (!m) return;
  const hasGcal = Array.isArray(deleteTripTarget.gcalEventIds) && deleteTripTarget.gcalEventIds.length > 0;
  const bothBtn = document.getElementById('deleteTripBothBtn');
  const note = document.getElementById('deleteTripNote');
  if (bothBtn) bothBtn.style.display = hasGcal ? '' : 'none';
  if (note) note.textContent = hasGcal ? 'Chuyến này đã lưu lên Google Calendar (' + deleteTripTarget.gcalEventIds.length + ' sự kiện).' : 'Chuyến này chưa lưu lên Google Calendar.';
  const title = document.getElementById('deleteTripTitle');
  if (title) title.textContent = 'Xóa "' + (deleteTripTarget.name || deleteTripTarget.city || 'chuyến đi') + '"?';
  m.classList.add('open');
}
window.askDeleteSavedTrip = askDeleteSavedTrip;
function closeDeleteTripModal(){
  const m = document.getElementById('deleteTripModal');
  if (m) m.classList.remove('open');
  deleteTripTarget = null;
}
window.closeDeleteTripModal = closeDeleteTripModal;
async function deleteSavedTripEntry(t){
  if (!t) return;
  try{
    const id = (t && (t.id || t._id)) || null;
    if (id && typeof currentUser !== 'undefined' && currentUser && typeof deleteDoc === 'function' && typeof doc === 'function' && typeof fsdb !== 'undefined' && fsdb){
      await deleteDoc(doc(fsdb, `users/${currentUser.uid}/savedTrips`, id));
    } else {
      try{
        const arr = JSON.parse(localStorage.getItem('drivekit_saved_trips') || '[]');
        const idx = arr.findIndex(x => x && x.timestamp === t.timestamp && (x.name || x.city) === (t.name || t.city));
        if (idx >= 0){ arr.splice(idx, 1); localStorage.setItem('drivekit_saved_trips', JSON.stringify(arr)); }
      }catch(e){}
    }
    try{ if (Array.isArray(allSavedTrips)) allSavedTrips = allSavedTrips.filter(x => x !== t); }catch(e){}
  }catch(e){}
}
async function confirmDeleteTrip(mode){
  const t = deleteTripTarget;
  if (!t) return;
  closeDeleteTripModal();
  if (mode === 'both'){
    await gcalDeleteTrip(t);
  }
  await deleteSavedTripEntry(t);
  try{ renderSavedTripsList(); }catch(e){}
  showCustomToast('Đã xóa chuyến đi đã lưu.', 'success');
}
window.confirmDeleteTrip = confirmDeleteTrip;

/* ==================================================================
   [v134] Lich trinh: tach ngay/gio + Google Calendar + popup noidung
   - Parser dung chung cho noidung.html va buildCalendarEvents.
   - GCal: Client ID la cong khai (de frontend); Client Secret chi o
     Worker (secret GOOGLE_CALENDAR_CLIENT_SECRET), KHONG bao gio de
     trong code web. Worker doi code/token va tao su kien.
   - Luu y: cac ham aiTripData/aiLastPlanText/aiAddMsg/aiShowTripForm
     chi co trong scope AI -> tu top-level chi goi qua window.*.
   ================================================================== */
// [v136] Lam sach text ke hoach: bo dau ** (markdown bold cua AI), bo
// (ngay/thang) va dau cau thua o dau/cuoi. Neu khong, tieu de ngay dang
// **N6 (14/12):** se de lai "**: ..." trong muc, va **...** hien
// nguyen van trong noidung/Calendar (Calendar khong hieu markdown).
function cleanPlanText(s){
  return String(s || '')
    .replace(/\*\*/g, '')
    .replace(/^\s*\(\d{1,2}\/\d{1,2}(\/\d{2,4})?\)\s*/, '')
    .replace(/^[\s:;,\-–—•]+/, '')
    .replace(/[\s:;,]+$/, '')
    .trim();
}
function planLineItems(line){
  const s = String(line || '').trim();
  if (!s) return [];
  const timeRe = /(\d{1,2})\s*[:h]\s*(\d{2})/g;
  const matches = [];
  let m;
  while ((m = timeRe.exec(s)) !== null){
    const h = parseInt(m[1], 10), mm = parseInt(m[2], 10);
    if (h >= 0 && h <= 23 && mm >= 0 && mm <= 59)
      matches.push({ idx: m.index, end: m.index + m[0].length, h, mm });
  }
  if (!matches.length) return [{ time: null, text: cleanPlanText(s) }];
  const items = [];
  const first = matches[0];
  const before = cleanPlanText(s.slice(0, first.idx));
  if (before) items.push({ time: null, text: before });
  for (let i = 0; i < matches.length; i++){
    const cur = matches[i];
    const nextIdx = (i + 1 < matches.length) ? matches[i + 1].idx : s.length;
    const txt = cleanPlanText(s.slice(cur.end, nextIdx));
    const timeStr = cur.h + ':' + String(cur.mm).padStart(2, '0');
    if (txt) items.push({ time: timeStr, text: txt });
    else items.push({ time: timeStr, text: '' });
  }
  return items.filter(it => it.text || it.time);
}
function parsePlanToDays(planText){
  const text = String(planText || '');
  const dayMarkerRe = /(?:^|[^A-Za-z0-9À-ỹ])(N\s*(\d{1,2})|Ngày\s+(\d{1,2})|Day\s+(\d{1,2}))(?=\s*(?:\(|:|\.|\)|-|–|—|\d|$))/gim;
  const markers = [];
  let m;
  while ((m = dayMarkerRe.exec(text)) !== null){
    const n = parseInt(m[2] || m[3] || m[4], 10);
    if (!n) continue;
    const markerText = m[1];
    const markerStartInMatch = m[0].lastIndexOf(markerText);
    const start = m.index + markerStartInMatch;
    const end = m.index + m[0].length;
    markers.push({ n, start, end });
  }
  if (!markers.length) return { intro: [], days: [], raw: text };
  const introText = text.slice(0, markers[0].start).trim();
  // [v137] Bo dong intro chi toan dau cau/dau ** (vd "- **" con sot sau
  // tieu de ngay) — dong khong co chu/so thi khong hien.
  const intro = introText ? introText.split(/\r?\n/).map(s => s.trim()).filter(s => s && /[A-Za-z0-9À-ỹ]/.test(s.replace(/\*\*/g, ''))) : [];
  const days = [];
  for (let i = 0; i < markers.length; i++){
    const mk = markers[i];
    const segEnd = (i + 1 < markers.length) ? markers[i + 1].start : text.length;
    const seg = text.slice(mk.end, segEnd);
    const items = [];
    for (const ln of seg.split(/\r?\n/))
      for (const it of planLineItems(ln)) items.push(it);
    days.push({ day: mk.n, label: 'Ngày ' + mk.n, title: '', items });
  }
  return { intro, days, raw: text };
}
function parseTripDate(iso){
  try{
    const a = String(iso || '').split('-');
    if (a.length !== 3) return null;
    const y = parseInt(a[0], 10), mo = parseInt(a[1], 10), d = parseInt(a[2], 10);
    if (!y || !mo || !d) return null;
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
  }catch(e){ return null; }
}
function planTodayLocal(){ const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
function planFmtDate(d){ return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function planAddDays(d, n){ const x = new Date(d); x.setDate(x.getDate() + n); return x; }
// Tach 1 chuyen di thanh cac su kien Calendar: muc co gio -> su kien theo
// gio do (ket thuc = gio muc tiep theo hoac +60 phut); muc khong gio trong
// ngay co gio -> gom thanh 1 su kien 08:00-09:00; ngay chi co muc khong gio
// -> 1 su kien 08:00-17:00. Khong tach duoc ngay -> 1 su kien ca ngay.
function buildCalendarEvents(trip){
  const city = (trip && trip.city) || '';
  const planText = (trip && trip.planText) || '';
  const base = parseTripDate(trip && trip.checkin) || planTodayLocal();
  const parsed = parsePlanToDays(planText);
  const events = [];
  const dt = (date, h, m) => planFmtDate(date) + 'T' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':00';
  const toMin = (t) => { const a = String(t).split(':'); return parseInt(a[0], 10) * 60 + parseInt(a[1], 10); };
  const desc = (dayLabel) => 'Lịch trình đi ' + (city || '...') + ' — ' + dayLabel + (trip.hotelName ? '\n🏨 ' + trip.hotelName : '');
  if (!parsed.days.length){
    events.push({
      summary: ((trip.name || ('Chuyến đi ' + (city || ''))).trim() || 'Chuyến đi'),
      description: planText ? planText.slice(0, 2000) : ('Chuyến đi ' + city),
      start: dt(base, 8, 0), end: dt(base, 17, 0), location: city || ''
    });
    return events;
  }
  parsed.days.forEach((d) => {
    const useDate = planAddDays(base, Math.max(0, (d.day || 1) - 1));
    const timed = d.items.filter(it => it.time).sort((a, b) => toMin(a.time) - toMin(b.time));
    const untimed = d.items.filter(it => !it.time);
    timed.forEach((it, i) => {
      const t0 = toMin(it.time);
      let endMin = t0 + 60;
      if (i + 1 < timed.length){
        const tn = toMin(timed[i + 1].time);
        if (tn > t0) endMin = tn;
      }
      if (endMin >= 24 * 60) endMin = 23 * 60 + 59;
      const eh = Math.floor(endMin / 60), em = endMin % 60;
      const sh = Math.floor(t0 / 60), sm = t0 % 60;
      events.push({
        summary: (it.text || ('Hoạt động ' + d.label)).slice(0, 120),
        description: desc(d.label),
        start: dt(useDate, sh, sm), end: dt(useDate, eh, em), location: city || ''
      });
    });
    if (untimed.length){
      if (timed.length){
        events.push({
          summary: d.label + ' — Hoạt động trong ngày',
          description: desc(d.label) + '\n' + untimed.map(u => '• ' + u.text).join('\n'),
          start: dt(useDate, 8, 0), end: dt(useDate, 9, 0), location: city || ''
        });
      } else {
        events.push({
          summary: (d.label + ' — ' + (untimed[0] ? untimed[0].text : city)).slice(0, 120),
          description: desc(d.label) + '\n' + untimed.map(u => '• ' + u.text).join('\n'),
          start: dt(useDate, 8, 0), end: dt(useDate, 17, 0), location: city || ''
        });
      }
    }
  });
  return events;
}

/* ---------- File lich .ics (v135) ---------- */
// Tao file iCalendar (.ics) tu cac su kien cua buildCalendarEvents —
// lam o client, khong can goi server. Dung de tai ve roi nhap vao
// bat ky app Lich nao (iPhone / Android / Google Calendar web).
function icsEscape(s){
  return String(s == null ? '' : s)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}
function icsFold(line){
  // RFC 5545: moi dong toi da 75 octet; dong tiep tuc bat dau bang khoang trang.
  const byteLen = (ch) => { const c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; };
  let out = '', cur = '', curLen = 0;
  for (const ch of String(line)){
    const b = byteLen(ch);
    if (curLen + b > 75 && curLen > 0){ out += cur + '\r\n '; cur = ''; curLen = 1; }
    cur += ch; curLen += b;
  }
  return out + cur;
}
function icsDateTimeLocal(s){
  // "2026-12-09T08:00:00" -> "20261209T080000"
  const m = String(s || '').match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return '';
  return m[1] + m[2] + m[3] + 'T' + m[4] + m[5] + (m[6] || '00');
}
function icsSlug(s){
  return String(s || 'chuyen-di').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'chuyen-di';
}
function buildIcsContent(trip){
  const events = buildCalendarEvents(trip);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const dtstamp = now.getUTCFullYear() + pad(now.getUTCMonth() + 1) + pad(now.getUTCDate()) + 'T' + pad(now.getUTCHours()) + pad(now.getUTCMinutes()) + pad(now.getUTCSeconds()) + 'Z';
  const base = Date.now();
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DriveKit//Trip//VN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  events.forEach((ev, i) => {
    lines.push('BEGIN:VEVENT');
    lines.push('UID:drivekit-' + base + '-' + i + '@drive-kit.pages.dev');
    lines.push('DTSTAMP:' + dtstamp);
    lines.push('DTSTART;TZID=Asia/Ho_Chi_Minh:' + icsDateTimeLocal(ev.start));
    lines.push('DTEND;TZID=Asia/Ho_Chi_Minh:' + icsDateTimeLocal(ev.end));
    lines.push('SUMMARY:' + icsEscape(ev.summary));
    if (ev.description) lines.push('DESCRIPTION:' + icsEscape(ev.description));
    if (ev.location) lines.push('LOCATION:' + icsEscape(ev.location));
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.map(icsFold).join('\r\n') + '\r\n';
}
function downloadTripIcs(trip){
  if (!trip){ showCustomToast('Chưa có chuyến đi nào để tải.', 'error'); return; }
  const events = buildCalendarEvents(trip);
  if (!events.length){ showCustomToast('Không tách được lịch trình thành sự kiện.', 'error'); return; }
  const ics = buildIcsContent(trip);
  const checkin = (trip.checkin || '').slice(0, 10) || planFmtDate(planTodayLocal());
  const filename = 'lich-trinh-' + icsSlug(trip.city || 'chuyen-di') + '-' + checkin + '.ics';
  try{
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { try{ URL.revokeObjectURL(url); }catch(e){} try{ a.remove(); }catch(e){} }, 1000);
    showIcsGuide();
  }catch(e){ showCustomToast('Tải file lịch không được, thử lại nhé.', 'error'); }
}
function showIcsGuide(){ const m = document.getElementById('icsGuideModal'); if (m) m.classList.add('open'); }
function closeIcsGuide(){ const m = document.getElementById('icsGuideModal'); if (m) m.classList.remove('open'); }
window.showIcsGuide = showIcsGuide;
window.closeIcsGuide = closeIcsGuide;

/* ---------- Google Calendar (v134) ---------- */
// Client ID la cong khai (hien trong URL OAuth) — de frontend duoc.
// Client Secret CHI o Worker (GOOGLE_CALENDAR_CLIENT_SECRET).
const GCAL_CLIENT_ID = '989440698208-g9941a67tjdm9qbr5rkhr89837742cqi.apps.googleusercontent.com';
const GCAL_REDIRECT_URI = 'https://drive-kit.pages.dev/map/';
const GCAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
function gcalUid(){
  try{ if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) return currentUser.uid; }catch(e){}
  return null;
}
async function gcalSaveTrip(trip, opts){
  const auto = !!(opts && opts.auto);
  const uid = gcalUid();
  if (!uid){ showCustomToast('Đăng nhập trước rồi mới lưu lên Google Calendar nhé.', 'error'); return null; }
  if (!trip){ showCustomToast('Chưa có chuyến đi nào để lưu.', 'error'); return null; }
  const events = buildCalendarEvents(trip);
  if (!events.length){ showCustomToast('Không tách được lịch trình thành sự kiện.', 'error'); return null; }
  const tripId = (trip && (trip.id || trip._id)) || null;
  try{ localStorage.setItem('drivekit_gcal_pending', JSON.stringify({ uid, events, tripName: trip.name || trip.city || '', tripId, auto })); }catch(e){}
  try{
    const r = await fetch(WORKER_URL + '/api/calendar/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid, events }), signal: AbortSignal.timeout(30000) });
    const j = await r.json().catch(() => ({}));
    if (j && j.ok){
      try{ localStorage.removeItem('drivekit_gcal_pending'); }catch(e){}
      const n = j.created || events.length;
      showCustomToast(auto ? ('Đã tự động lưu lịch lên Google Calendar (' + n + ' sự kiện).') : ('Đã lưu ' + n + ' sự kiện lên Google Calendar' + (j.failed ? ' (' + j.failed + ' lỗi)' : '') + '.'), 'success');
      // [v140] Luu lai ID su kien de sau nay xoa duoc tren Calendar.
      const ids = (j && Array.isArray(j.eventIds)) ? j.eventIds.filter(x => typeof x === 'string' && x) : [];
      if (ids.length) await gcalStoreEventIds(trip, ids);
      return ids.length ? ids : null;
    }
    if (j && j.error === 'not_connected'){
      const url = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=' + encodeURIComponent(GCAL_CLIENT_ID)
        + '&redirect_uri=' + encodeURIComponent(GCAL_REDIRECT_URI)
        + '&response_type=code&scope=' + encodeURIComponent(GCAL_SCOPE)
        + '&access_type=offline&prompt=consent';
      showCustomToast('Đang mở Google để xin quyền Calendar...', 'info');
      window.location.href = url;
      return null;
    }
    const msg = (j && (j.error || j.message)) ? String(j.error || j.message) : 'lỗi không rõ';
    showCustomToast('Lưu lên Google Calendar lỗi: ' + msg, 'error');
    return null;
  }catch(e){
    showCustomToast('Lưu lên Google Calendar lỗi mạng, thử lại nhé.', 'error');
    return null;
  }
}
// [v140] Luu ID su kien Calendar vao chuyen da luu de sau nay xoa duoc.
// Firestore: setDoc merge theo doc id; khach (localStorage): khop theo
// timestamp + ten. Dong thoi gan len doi tuong trip de popup hien nut xoa.
async function gcalStoreEventIds(trip, eventIds){
  if (!trip || !Array.isArray(eventIds) || !eventIds.length) return;
  try{ trip.gcalEventIds = eventIds; }catch(e){}
  try{
    const id = (trip && (trip.id || trip._id)) || null;
    if (id && typeof currentUser !== 'undefined' && currentUser && typeof setDoc === 'function' && typeof doc === 'function' && typeof fsdb !== 'undefined' && fsdb){
      await setDoc(doc(fsdb, `users/${currentUser.uid}/savedTrips`, id), { gcalEventIds: eventIds }, { merge: true });
      try{ const t = (allSavedTrips || []).find(x => x && (x.id === id || x._id === id)); if (t) t.gcalEventIds = eventIds; }catch(e){}
    } else {
      try{
        const arr = JSON.parse(localStorage.getItem('drivekit_saved_trips') || '[]');
        const idx = arr.findIndex(x => x && x.timestamp === trip.timestamp && (x.name || x.city) === (trip.name || trip.city));
        if (idx >= 0){ arr[idx].gcalEventIds = eventIds; localStorage.setItem('drivekit_saved_trips', JSON.stringify(arr)); }
      }catch(e){}
    }
  }catch(e){}
  try{ if (typeof renderSavedTripsList === 'function') renderSavedTripsList(); }catch(e){}
  try{ updateNoidungGcalButtons(); }catch(e){}
}
// [v140] Xoa ID su kien da luu (sau khi xoa tren Calendar) khoi chuyen.
async function gcalClearEventIds(trip){
  if (!trip) return;
  try{ trip.gcalEventIds = null; }catch(e){}
  try{
    const id = (trip && (trip.id || trip._id)) || null;
    if (id && typeof currentUser !== 'undefined' && currentUser && typeof setDoc === 'function' && typeof doc === 'function' && typeof fsdb !== 'undefined' && fsdb){
      await setDoc(doc(fsdb, `users/${currentUser.uid}/savedTrips`, id), { gcalEventIds: null }, { merge: true });
      try{ const t = (allSavedTrips || []).find(x => x && (x.id === id || x._id === id)); if (t) t.gcalEventIds = null; }catch(e){}
    } else {
      try{
        const arr = JSON.parse(localStorage.getItem('drivekit_saved_trips') || '[]');
        const idx = arr.findIndex(x => x && x.timestamp === trip.timestamp && (x.name || x.city) === (trip.name || trip.city));
        if (idx >= 0){ arr[idx].gcalEventIds = null; localStorage.setItem('drivekit_saved_trips', JSON.stringify(arr)); }
      }catch(e){}
    }
  }catch(e){}
  try{ if (typeof renderSavedTripsList === 'function') renderSavedTripsList(); }catch(e){}
  try{ updateNoidungGcalButtons(); }catch(e){}
}
// [v140] Xoa cac su kien cua 1 chuyen khoi Google Calendar (can eventIds
// da luu luc tao). Tra ve true neu xoa thanh cong.
async function gcalDeleteTrip(trip){
  const uid = gcalUid();
  if (!uid){ showCustomToast('Đăng nhập trước rồi mới xóa lịch trên Google Calendar nhé.', 'error'); return false; }
  const ids = (trip && Array.isArray(trip.gcalEventIds)) ? trip.gcalEventIds.filter(x => typeof x === 'string' && x) : [];
  if (!ids.length){ showCustomToast('Chuyến này chưa lưu lên Google Calendar.', 'info'); return false; }
  try{
    const r = await fetch(WORKER_URL + '/api/calendar/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid, eventIds: ids }), signal: AbortSignal.timeout(30000) });
    const j = await r.json().catch(() => ({}));
    if (j && j.ok){
      const n = j.deleted || ids.length;
      showCustomToast('Đã xóa ' + n + ' sự kiện khỏi Google Calendar' + (j.failed ? ' (' + j.failed + ' lỗi)' : '') + '.', 'success');
      await gcalClearEventIds(trip);
      return true;
    }
    if (j && j.error === 'not_connected'){
      const url = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=' + encodeURIComponent(GCAL_CLIENT_ID)
        + '&redirect_uri=' + encodeURIComponent(GCAL_REDIRECT_URI)
        + '&response_type=code&scope=' + encodeURIComponent(GCAL_SCOPE)
        + '&access_type=offline&prompt=consent';
      showCustomToast('Đang mở Google để xin quyền Calendar...', 'info');
      window.location.href = url;
      return false;
    }
    showCustomToast('Xóa lịch trên Google Calendar lỗi: ' + String((j && (j.error || j.message)) || 'lỗi không rõ'), 'error');
    return false;
  }catch(e){
    showCustomToast('Xóa lịch trên Google Calendar lỗi mạng, thử lại nhé.', 'error');
    return false;
  }
}
// [v140] Nut "Xoa lich tren Google Calendar" trong popup noidung.
async function deleteNoidungFromGCal(){
  if (!noidungTrip){ showCustomToast('Chưa có chuyến đi nào để xóa.', 'error'); return; }
  await gcalDeleteTrip(noidungTrip);
}
window.deleteNoidungFromGCal = deleteNoidungFromGCal;
// [v140] Chi hien nut xoa lich trong popup khi chuyen dang xem da luu
// len Calendar (co gcalEventIds).
function updateNoidungGcalButtons(){
  try{
    const btn = document.getElementById('noidungDeleteGcalBtn');
    if (!btn) return;
    const has = !!(typeof noidungTrip !== 'undefined' && noidungTrip && Array.isArray(noidungTrip.gcalEventIds) && noidungTrip.gcalEventIds.length);
    btn.style.display = has ? '' : 'none';
  }catch(e){}
}
// Bat ?code= Google OAuth tra ve: cat khoi URL ngay, doi dang nhap xong
// (onAuthStateChanged) moi doi token qua Worker.
function gcalCaptureOAuthCode(){
  try{
    const u = new URL(window.location.href);
    const code = u.searchParams.get('code');
    if (!code) return;
    try{ localStorage.setItem('drivekit_gcal_code', code); }catch(e){}
    u.searchParams.delete('code');
    u.searchParams.delete('scope');
    u.searchParams.delete('authuser');
    u.searchParams.delete('prompt');
    window.history.replaceState({}, '', u.pathname + (u.search ? '?' + u.searchParams.toString() : '') + u.hash);
  }catch(e){}
}
async function gcalProcessOAuthReturn(){
  let code = null;
  try{ code = localStorage.getItem('drivekit_gcal_code') || null; }catch(e){}
  if (!code) return;
  const uid = gcalUid();
  if (!uid) return; // chua dang nhap: doi auth xong se goi lai
  try{ localStorage.removeItem('drivekit_gcal_code'); }catch(e){}
  try{
    const r = await fetch(WORKER_URL + '/api/calendar/exchange', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, uid }), signal: AbortSignal.timeout(30000) });
    const j = await r.json().catch(() => ({}));
    if (!(j && j.ok)){
      const msg = (j && (j.error || j.message)) ? String(j.error || j.message) : 'lỗi không rõ';
      showCustomToast('Kết nối Google Calendar lỗi: ' + msg + '. (App đang ở chế độ Testing — tài khoản Google của bạn có thể chưa được thêm vào danh sách test.)', 'error');
      return;
    }
    showCustomToast('Đã kết nối Google Calendar.', 'success');
    let pending = null;
    try{ pending = JSON.parse(localStorage.getItem('drivekit_gcal_pending') || 'null'); }catch(e){}
    if (pending && Array.isArray(pending.events) && pending.events.length){
      try{
        const r2 = await fetch(WORKER_URL + '/api/calendar/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid, events: pending.events }), signal: AbortSignal.timeout(30000) });
        const j2 = await r2.json().catch(() => ({}));
        if (j2 && j2.ok){
          try{ localStorage.removeItem('drivekit_gcal_pending'); }catch(e){}
          const n2 = j2.created || pending.events.length;
          showCustomToast(pending.auto ? ('Đã tự động lưu lịch lên Google Calendar (' + n2 + ' sự kiện).') : ('Đã lưu ' + n2 + ' sự kiện lên Google Calendar.'), 'success');
          // [v140] Luu lai ID su kien de sau nay xoa duoc (pending co tripId).
          const ids2 = (j2 && Array.isArray(j2.eventIds)) ? j2.eventIds.filter(x => typeof x === 'string' && x) : [];
          if (ids2.length && pending.tripId){
            try{ await gcalStoreEventIds({ id: pending.tripId, _id: pending.tripId, timestamp: null, name: pending.tripName || '', city: '' }, ids2); }catch(e){}
          }
        } else {
          showCustomToast('Đã kết nối Calendar nhưng lưu sự kiện lỗi: ' + String((j2 && (j2.error || j2.message)) || 'lỗi không rõ'), 'error');
        }
      }catch(e){ showCustomToast('Đã kết nối Calendar nhưng lưu sự kiện lỗi mạng.', 'error'); }
    }
  }catch(e){
    showCustomToast('Kết nối Google Calendar lỗi mạng, thử lại nhé.', 'error');
  }
}
try{ gcalCaptureOAuthCode(); }catch(e){}

/* ---------- Popup noidung (v134) ---------- */
let noidungTrip = null;
function noidungUserName(){
  try{
    if (typeof currentUser !== 'undefined' && currentUser){
      if (currentUser.displayName) return currentUser.displayName;
      if (currentUser.email) return currentUser.email.split('@')[0];
    }
  }catch(e){}
  try{ const pn = document.getElementById('profileName'); if (pn && pn.textContent && pn.textContent !== 'Đang tải...') return pn.textContent.trim(); }catch(e){}
  return '';
}
function openNoidungPopup(t){
  if (!t) return;
  noidungTrip = t;
  updateNoidungGcalButtons();
  const userName = noidungUserName();
  try{ localStorage.setItem('drivekit_noidung_trip', JSON.stringify({ trip: t, userName })); }catch(e){}
  const modal = document.getElementById('noidungModal');
  const frame = document.getElementById('noidungFrame');
  if (!modal || !frame) return;
  modal.classList.add('open');
  const send = () => { try{ if (frame.contentWindow) frame.contentWindow.postMessage({ type: 'noidung-trip', trip: t, userName }, '*'); }catch(e){} };
  try{ frame.removeEventListener('load', frame._noidungLoad); }catch(e){}
  frame._noidungLoad = send;
  frame.addEventListener('load', send);
  send();
}
function closeNoidungPopup(){
  const m = document.getElementById('noidungModal');
  if (m) m.classList.remove('open');
}
window.closeNoidungPopup = closeNoidungPopup;
// Luong mo chuyen da luu trong bang AI (v133) — tach ra ham rieng de popup
// goi lai. Dung window.* vi aiTripData/aiLastPlanText/aiAddMsg/
// aiShowTripForm chi co trong scope AI.
function openSavedTripInAi(t){
  if (!t) return;
  try{
    try{ if (typeof window.aiSetTripData === 'function') window.aiSetTripData({ city: t.city, checkin: t.checkin, checkout: t.checkout, nights: t.nights, adults: t.adults, children: t.children, tripBudget: t.tripBudget, hotelBudget: t.hotelBudget, departFrom: t.departFrom, hotelArea: t.hotelArea }); }catch(e){}
    try{ if (t.planText && typeof window.aiSetLastPlanText === 'function') window.aiSetLastPlanText(t.planText); }catch(e){}
    try{ const sh = document.getElementById('aiSheet'); if (sh && !sh.classList.contains('open') && typeof window.openAiSheet === 'function') window.openAiSheet(); }catch(e){}
    const head = 'Lịch trình đã lưu: ' + (t.name || t.city || '') + '.';
    const body = t.planText ? '\n\n' + t.planText : '';
    try{ if (typeof window.aiAddMsg === 'function') window.aiAddMsg('ai', head + body + (t.hotelName ? '\n\n🏨 Khách sạn đã chọn: ' + t.hotelName : ''), 'Đường Việt'); }catch(e){}
    try{ if (typeof window.aiShowTripForm === 'function') window.aiShowTripForm({ city: t.city, checkin: t.checkin, checkout: t.checkout, nights: t.nights, adults: t.adults, children: t.children, tripBudget: t.tripBudget, hotelBudget: t.hotelBudget }); }catch(e){}
  }catch(e){}
}
window.openSavedTripInAi = openSavedTripInAi;
function openNoidungInAi(){
  const t = noidungTrip;
  closeNoidungPopup();
  if (t) openSavedTripInAi(t);
}
window.openNoidungInAi = openNoidungInAi;
function saveNoidungToGCal(){
  if (noidungTrip) gcalSaveTrip(noidungTrip);
  else showCustomToast('Chưa có chuyến đi nào để lưu.', 'error');
}
window.saveNoidungToGCal = saveNoidungToGCal;
function downloadNoidungIcs(){
  if (noidungTrip) downloadTripIcs(noidungTrip);
  else showCustomToast('Chưa có chuyến đi nào để tải.', 'error');
}
window.downloadNoidungIcs = downloadNoidungIcs;
async function clearAllSavedTrips(){
  if (!confirm('Xóa toàn bộ chuyến đi đã lưu?')) return;
  try{
    if (typeof currentUser !== 'undefined' && currentUser && typeof getDocs === 'function' && typeof deleteDoc === 'function' && typeof doc === 'function' && typeof fsdb !== 'undefined' && fsdb){
      const snap = await getDocs(collection(fsdb, `users/${currentUser.uid}/savedTrips`));
      for (const d of snap.docs){ try{ await deleteDoc(doc(fsdb, `users/${currentUser.uid}/savedTrips`, d.id)); }catch(e){} }
    }
    try{ localStorage.removeItem('drivekit_saved_trips'); }catch(e){}
    renderSavedTripsList();
  }catch(e){}
}
window.clearAllSavedTrips = clearAllSavedTrips;
function renderSharedLinksList() {
  const el = document.getElementById('sharedLinksList');
  if (!el) return;
  if (!allSharedLinks || allSharedLinks.length === 0) {
    el.innerHTML = '<div style="text-align:center; color:var(--text-muted); font-size:0.85rem;">Chưa có link nào</div>';
    return;
  }
  el.innerHTML = allSharedLinks.map((l, i) => `
    <div class="history-item">
      <div class="time">${new Date(l.timestamp).toLocaleString('vi-VN')}</div>
      <div class="route"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--primary);"><path d="M10 14 a4 4 0 0 0 6 .4 l3-3 a4 4 0 0 0-5.6-5.6 L12 7"/><path d="M14 10 a4 4 0 0 0-6-.4 l-3 3 a4 4 0 0 0 5.6 5.6 L12 17"/></svg> ${escapeHtml(l.fromName)} → ${escapeHtml(l.toName)}</div>
      <div style="display:flex; gap:6px; margin-top:6px;">
        <button data-link-open="${i}" style="background:var(--primary); color:white; padding:4px 10px; border-radius:6px; font-size:0.7rem; font-weight:700;">Mở</button>
        <button data-link-copy="${i}" style="background:var(--success); color:white; padding:4px 10px; border-radius:6px; font-size:0.7rem; font-weight:700;">Copy</button>
      </div>
    </div>
  `).join('');
  el.querySelectorAll('[data-link-open]').forEach(b => {
    b.addEventListener('click', () => {
      const l = allSharedLinks[parseInt(b.dataset.linkOpen)];
      if (l) window.open(l.url, '_blank');
    });
  });
  el.querySelectorAll('[data-link-copy]').forEach(b => {
    b.addEventListener('click', () => {
      const l = allSharedLinks[parseInt(b.dataset.linkCopy)];
      if (l) navigator.clipboard.writeText(l.url).then(() => showCustomToast('Đã copy link', 'success'));
    });
  });
}

window.clearAllHistory = async function() {
  if (!currentUser || !confirm('Xoá tất cả lịch sử chuyến đi?')) return;
  try {
    const snap = await getDocs(collection(fsdb, `users/${currentUser.uid}/history`));
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
    showCustomToast('Đã xoá lịch sử', 'success');
  } catch (e) { alert('Lỗi: ' + e.message); }
};
window.clearAllSavedRoutes = async function() {
  if (!currentUser || !confirm('Xoá tất cả lộ trình đã lưu?')) return;
  try {
    const snap = await getDocs(collection(fsdb, `users/${currentUser.uid}/savedRoutes`));
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
    showCustomToast('Đã xoá lộ trình', 'success');
  } catch (e) { alert('Lỗi: ' + e.message); }
};
window.clearAllSharedLinks = function() {
  if (!confirm('Xoá tất cả link đã chia sẻ?')) return;
  allSharedLinks = [];
  localStorage.setItem('drivekit_shared_links', '[]');
  renderSharedLinksList();
};

function loadSharedLinksFromStorage() {
  try { allSharedLinks = JSON.parse(localStorage.getItem('drivekit_shared_links') || '[]'); } catch(e) { allSharedLinks = []; }
  renderSharedLinksList();
}
function saveSharedLinkToStorage(fromName, toName, url) {
  allSharedLinks.unshift({ fromName, toName, url, timestamp: Date.now() });
  allSharedLinks = allSharedLinks.slice(0, 30);
  localStorage.setItem('drivekit_shared_links', JSON.stringify(allSharedLinks));
  renderSharedLinksList();
}

/* ========== SHARE ========== */
window.shareRoute = function() {
  if (!startPoint || !endPoint) return alert('Vui lòng chọn đủ Điểm đi và Điểm đến!');
  const baseUrl = window.location.origin + window.location.pathname;
  const params = new URLSearchParams({ fromLat: startPoint.lat, fromLng: startPoint.lng, fromName: startPoint.name, toLat: endPoint.lat, toLng: endPoint.lng, toName: endPoint.name });
  const shareUrl = `${baseUrl}?${params.toString()}`;
  if (navigator.share) {
    navigator.share({ title: 'Đường Việt - Lộ trình', text: `Lộ trình từ ${startPoint.name} đến ${endPoint.name}`, url: shareUrl })
      .then(() => { saveSharedLinkToStorage(startPoint.name, endPoint.name, shareUrl); showCustomToast('Đã chia sẻ!', 'success'); })
      .catch(() => {});
  } else {
    navigator.clipboard.writeText(shareUrl).then(() => { saveSharedLinkToStorage(startPoint.name, endPoint.name, shareUrl); showCustomToast('Đã copy link!', 'success'); })
      .catch(() => prompt('Copy link này:', shareUrl));
  }
};
window.shareLocation = function(lat, lng, name) {
  const baseUrl = window.location.origin + window.location.pathname;
  const params = new URLSearchParams({ fromLat: lat, fromLng: lng, fromName: name, toLat: lat, toLng: lng, toName: name });
  const shareUrl = `${baseUrl}?${params.toString()}`;
  if (navigator.share) {
    navigator.share({ title: 'Đường Việt - Vị trí', text: `Vị trí: ${name}`, url: shareUrl })
      .then(() => { saveSharedLinkToStorage(name, name, shareUrl); showCustomToast('Đã chia sẻ!', 'success'); })
      .catch(() => {});
  } else {
    navigator.clipboard.writeText(shareUrl).then(() => { saveSharedLinkToStorage(name, name, shareUrl); showCustomToast('Đã copy link!', 'success'); })
      .catch(() => prompt('Copy link này:', shareUrl));
  }
};

/* ========== NAVIGATION HUD UPDATES ========== */
function updateNextManeuverHUD(lat, lng) {
  if (!voiceRouteSteps || voiceRouteSteps.length === 0) return;
  let nextStep = null; let minDist = Infinity;
  for (let i = Math.max(0, voiceStepIndex); i < Math.min(voiceRouteSteps.length, voiceStepIndex + 5); i++) {
    const step = voiceRouteSteps[i];
    if (!step?.maneuver?.location) continue;
    const d = calcDist(lat, lng, step.maneuver.location[1], step.maneuver.location[0]);
    if (d > 5 && d < minDist) { minDist = d; nextStep = step; }
  }
  if (nextStep) {
    let icon = 'fa-arrow-up';
    const type = nextStep.maneuver.type || '';
    const modifier = nextStep.maneuver.modifier || '';
    // uturn phải check TRƯỚC left/right vì "uturn right" chứa "right"
    if (modifier.includes('uturn')) {
      icon = modifier.includes('left') ? 'fa-undo' : 'fa-redo';
    } else if (type.includes('turn') || type.includes('fork') || type.includes('merge')) {
      if (modifier.includes('slight left')) icon = 'fa-share';
      else if (modifier.includes('slight right')) icon = 'fa-reply';
      else if (modifier.includes('left')) icon = 'fa-arrow-left';
      else if (modifier.includes('right')) icon = 'fa-arrow-right';
    } else if (type.includes('roundabout')) icon = 'fa-sync-alt';
    else if (type.includes('arrive')) icon = 'fa-flag-checkered';
    else if (type.includes('uturn')) icon = 'fa-undo';
    const na = document.getElementById('hudNextArrow');
    if (na) na.innerHTML = dkFaSvg(icon);
    const nd = document.getElementById('hudNextDist');
    if (nd) nd.textContent = minDist > 1000 ? (minDist / 1000).toFixed(1) + ' km' : Math.round(minDist) + ' m';
    const ni = document.getElementById('hudNextInstr');
    if (ni) ni.textContent = translateFallback(nextStep.maneuver.instruction || 'Tiếp tục di chuyển');
  } else {
    const na = document.getElementById('hudNextArrow');
    if (na) na.innerHTML = `<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="6 11 12 5 18 11"/></svg>`;
    const nd = document.getElementById('hudNextDist');
    if (nd) nd.textContent = 'Đi thẳng';
    const ni = document.getElementById('hudNextInstr');
    if (ni) ni.textContent = 'Tiếp tục di chuyển đến đích';
  }
}
function updateRemainingHUD() {
  if (!lastUserPos || !endPoint || !currentRouteCoords || currentRouteCoords.length === 0) return;
  let remainDist = 0;
  remainDist += calcDist(lastUserPos.lat, lastUserPos.lng, currentRouteCoords[0][0], currentRouteCoords[0][1]);
  for (let i = 0; i < currentRouteCoords.length - 1; i++) {
    remainDist += calcDist(currentRouteCoords[i][0], currentRouteCoords[i][1], currentRouteCoords[i+1][0], currentRouteCoords[i+1][1]);
  }
  const hd = document.getElementById('hudRemainDist');
  if (hd) hd.textContent = (remainDist / 1000).toFixed(1) + ' km';
  let speed = smoothedSpeed * 3.6;
  if (speed < 10) {
    const totalDist = currentRouteData?.distance || 1;
    const totalDur = currentRouteData?.duration || 1;
    speed = (totalDist / 1000) / (totalDur / 3600);
    if (speed < 10) speed = 30;
  }
  const remainSec = remainDist / (speed / 3.6);
  const remainMin = Math.max(1, Math.round(remainSec / 60));
  const ht = document.getElementById('hudRemainTime');
  if (ht) ht.textContent = remainMin + ' phút';
}
function checkArrival(lat, lng) {
  if (arrivalHandled || !endPoint || !currentRouteCoords.length) return;
  const distToEnd = calcDist(lat, lng, endPoint.lat, endPoint.lng);
  if (distToEnd < ARRIVAL_RADIUS_M) { arrivalHandled = true; triggerArrival(); }
}
function triggerArrival() {
  document.getElementById('hudRemainDist').textContent = '0 m';
  document.getElementById('hudRemainTime').textContent = 'Đã đến';
  document.getElementById('hudNextInstr').textContent = 'Đã đến nơi 🎉';
  document.getElementById('hudNextDist').textContent = '';
  document.getElementById('hudNextArrow').innerHTML = '🏁';
  document.getElementById('hudNextStopDist').textContent = '0 m';
  speak('Bạn đã đến nơi. Chuyến đi kết thúc.', 'nav');
  showArrivalToast();
  setTimeout(() => { if (document.getElementById('hud').classList.contains('hidden')) return; openEndTripModal(); }, 3000);
}
function showArrivalToast() {
  const toast = document.createElement('div');
  toast.style.cssText = `position:fixed;top:calc(80px + var(--safe-top));left:50%;transform:translateX(-50%) translateY(-30px);background:linear-gradient(135deg,#10b981,#059669);color:white;padding:16px 24px;border-radius:16px;font-weight:800;font-size:1rem;z-index:9999;box-shadow:0 10px 40px rgba(16,185,129,0.5);display:flex;align-items:center;gap:12px;opacity:0;transition:all 0.3s ease-out;pointer-events:none;`;
  toast.innerHTML = `<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="font-size:1.5rem;"><path d="M5 21 V3"/><path d="M5 4 H19 L16.5 8 L19 12 H5"/></svg><span>Đã đến nơi! 🎉</span>`;
  document.body.appendChild(toast);
  if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]);
  requestAnimationFrame(() => { toast.style.opacity = '1'; toast.style.transform = 'translateX(-50%) translateY(0)'; });
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(-50%) translateY(-30px)'; setTimeout(() => toast.remove(), 300); }, 2800);
}
/* ---------- POPUP LECH HUONG: tao / hien / an ---------- */
function ensureOffRoutePopup() {
  if (offRoutePopupEl && document.body.contains(offRoutePopupEl)) return offRoutePopupEl;
  // CSS 1 lan duy nhat
  if (!document.getElementById('offRoutePopupStyle')) {
    const st = document.createElement('style');
    st.id = 'offRoutePopupStyle';
    st.textContent = `
      #offRoutePopup{ position:fixed; inset:0; z-index:10001; display:none; align-items:center; justify-content:center; background:rgba(0,0,0,.45); padding:16px; }
      #offRoutePopup.show{ display:flex; }
      #offRoutePopup .orp-card{ width:100%; max-width:360px; background:#fff; color:#0f172a; border-radius:18px; padding:20px 18px 16px; box-shadow:0 20px 50px rgba(0,0,0,.35); text-align:center; animation:orpPop .22s ease-out; }
      @keyframes orpPop{ from{ transform:scale(.92) translateY(8px); opacity:0; } to{ transform:scale(1) translateY(0); opacity:1; } }
      #offRoutePopup .orp-icon{ width:52px; height:52px; margin:0 auto 10px; border-radius:50%; background:#fef3c7; display:flex; align-items:center; justify-content:center; font-size:26px; }
      #offRoutePopup .orp-title{ font-size:17px; font-weight:800; margin:0 0 6px; }
      #offRoutePopup .orp-sub{ font-size:14px; color:#475569; line-height:1.5; margin:0 0 16px; }
      #offRoutePopup .orp-sub b{ color:#dc2626; }
      #offRoutePopup .orp-row{ display:flex; gap:10px; }
      #offRoutePopup .orp-btn{ flex:1; padding:13px 10px; border-radius:12px; font-size:15px; font-weight:800; cursor:pointer; border:0; }
      #offRoutePopup .orp-no{ background:#f1f5f9; color:#334155; }
      #offRoutePopup .orp-yes{ background:#2563eb; color:#fff; box-shadow:0 6px 18px rgba(37,99,235,.4); }
      #offRoutePopup .orp-btn:active{ transform:scale(.97); }
    `;
    document.head.appendChild(st);
  }
  const el = document.createElement('div');
  el.id = 'offRoutePopup';
  el.innerHTML = `
    <div class="orp-card" role="dialog" aria-modal="true" aria-label="Đi sai tuyến đường">
      <div class="orp-icon">⚠️</div>
      <p class="orp-title">Bạn có thể đang đi sai tuyến đường</p>
      <p class="orp-sub">Bạn đã lệch <b id="offRoutePopupDist">~0 m</b> khỏi tuyến đường.</p>
      <div class="orp-row">
        <button type="button" class="orp-btn orp-no" id="offRouteBtnNo">Không cần</button>
        <button type="button" class="orp-btn orp-yes" id="offRouteBtnYes">OK</button>
      </div>
    </div>`;
  // Chan click ra ngoai lam tat popup vo tinh (user phai chon Co/Khong) - nhung van cho bam nut
  el.addEventListener('click', (e) => { if (e.target === el) e.stopPropagation(); });
  el.querySelector('#offRouteBtnYes').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); confirmOffRouteReroute(); });
  el.querySelector('#offRouteBtnNo').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); dismissOffRoutePopup(); });
  document.body.appendChild(el);
  offRoutePopupEl = el;
  return el;
}
function showOffRoutePopup(userLat, userLng, distM) {
  // Chi hoi khi dang dan duong that (tranh popup hien khi chi xem map)
  try {
    const _isNav = (typeof isNavigating !== 'undefined' && isNavigating) || (document.body && (document.body.classList.contains('google-nav') || document.body.classList.contains('navigating')));
    if (!_isNav) return;
  } catch(e) {}
  if (Date.now() < offRouteDeclinedUntil) return; // Vua bam Khong -> dang trong thoi gian tam khong hoi
  offRoutePendingPos = { lat: userLat, lng: userLng };
  offRoutePendingDist = Math.round(distM);
  const el = ensureOffRoutePopup();
  const distEl = document.getElementById('offRoutePopupDist');
  if (distEl) distEl.textContent = distM >= 1000 ? ('~' + (distM/1000).toFixed(1) + ' km') : ('~' + Math.round(distM) + ' m');
  if (!isOffRoutePopupOpen) {
    isOffRoutePopupOpen = true;
    offRoutePopupAt = Date.now();
    el.classList.add('show');
    try { if (navigator.vibrate) navigator.vibrate(120); } catch(e) {}
    try { if (typeof speak === 'function') speak('Bạn có thể đang đi sai tuyến đường.', 'nav'); } catch(e) {}
  }
}
function hideOffRoutePopup() {
  isOffRoutePopupOpen = false;
  try { if (offRoutePopupEl) offRoutePopupEl.classList.remove('show'); } catch(e) {}
}
function confirmOffRouteReroute() {
  // Bam CO -> tim duong khac tu vi tri MOI NHAT (uu tien lastUserPos, vi GPS co the da chay them tu luc popup hien)
  const pos = (typeof lastUserPos !== 'undefined' && lastUserPos) ? lastUserPos : offRoutePendingPos;
  const lat = pos ? pos.lat : null, lng = pos ? pos.lng : null;
  hideOffRoutePopup();
  offRouteDeclinedUntil = 0;
  offRouteCount = 0;
  if (lat == null || lng == null) return;
  try { if (typeof showCustomToast === 'function') showCustomToast('Đang tìm tuyến đường mới...', 'info'); } catch(e) {}
  autoReroute(lat, lng);
}
function dismissOffRoutePopup() {
  // Bam KHONG -> giu tuyen cu, khong doi tuyen, tam 45s khong hoi lai
  hideOffRoutePopup();
  offRouteDeclinedUntil = Date.now() + OFF_ROUTE_POPUP_COOLDOWN_MS;
  offRouteCount = 0;
  offRoutePendingPos = null;
  try { if (typeof showCustomToast === 'function') showCustomToast('Đã giữ tuyến đường cũ', 'info'); } catch(e) {}
}
// Cho phep HTML / nut khac goi neu can + de test tu Console: window.showOffRoutePopup(10.7, 106.6, 120)
window.showOffRoutePopup = showOffRoutePopup;
window.hideOffRoutePopup = hideOffRoutePopup;
window.confirmOffRouteReroute = confirmOffRouteReroute;
window.dismissOffRoutePopup = dismissOffRoutePopup;

function checkOffRoute(userLat, userLng) {
  if (!currentRouteCoords || currentRouteCoords.length < 2 || isRerouting || arrivalHandled) return;
  // GPS kem (accuracy >60) thi dung reroute - do la GPS nhay, khong phai lac duong
  try{ if(typeof lastUserPos !== 'undefined' && lastUserPos && lastUserPos.accuracy && lastUserPos.accuracy > 60) { offRouteCount = 0; return; } }catch(e){}
  let minDist = Infinity;
  const startScan = Math.max(0, lastSnapIndex - 10);
  const endScan = Math.min(currentRouteCoords.length - 1, lastSnapIndex + 150);
  let _bestIdx = lastSnapIndex;
  for (let i = startScan; i < endScan; i++) {
    const pt = getClosestPointOnSegment(
      { lat: userLat, lng: userLng },
      { lat: currentRouteCoords[i][0], lng: currentRouteCoords[i][1] },
      { lat: currentRouteCoords[i+1][0], lng: currentRouteCoords[i+1][1] }
    );
    const d = calcDist(userLat, userLng, pt.lat, pt.lng);
    if (d < minDist) { minDist = d; _bestIdx = i; }
  }
  // [CLEANUP LOGIC] Cập nhật snap để lần sau scan gần đúng chỗ, không scan từ đầu -> đỡ false reroute
  if (minDist < 20) lastSnapIndex = _bestIdx;
  // User quay lai dung tuyen (<20m) -> tat popup neu dang mo + xoa cooldown "Khong"
  if (minDist < 20) {
    if (isOffRoutePopupOpen) hideOffRoutePopup();
    offRouteDeclinedUntil = 0;
    offRouteCount = 0;
    return;
  }
  // [MOI] Lech >35m, 2 lan lien tiep -> HOI user qua popup, KHONG tu doi tuyen nua
  // (truoc day: autoReroute ngay -> user khong biet vi sao tuyen tu doi)
  if (minDist > OFF_ROUTE_ASK_DIST_M) {
    // Dang mo popup roi -> chi cap nhat vi tri + khoang cach lech moi nhat, khong mo them popup
    if (isOffRoutePopupOpen) {
      offRoutePendingPos = { lat: userLat, lng: userLng };
      offRoutePendingDist = Math.round(minDist);
      const dEl = document.getElementById('offRoutePopupDist');
      if (dEl) dEl.textContent = minDist >= 1000 ? ('~' + (minDist/1000).toFixed(1) + ' km') : ('~' + Math.round(minDist) + ' m');
      return;
    }
    offRouteCount++;
    if (offRouteCount >= 2) {
      offRouteCount = 0;
      // [MOI 2026-11-25] Cai dat 'Tu dong doi' -> doi tuyen ngay, khong hoi; 'Hoi' -> popup OK/Khong can
      if (getAutoRerouteMode() === 'auto') {
        offRoutePendingPos = { lat: userLat, lng: userLng };
        confirmOffRouteReroute();
      } else {
        showOffRoutePopup(userLat, userLng, minDist);
      }
    }
  } else offRouteCount = 0;
}

// Reroute check avoid zones
async function autoReroute(userLat, userLng, bypassCache = false) {
  if (isRerouting) return;
  if (!endPoint || typeof endPoint.lat !== 'number' || typeof endPoint.lng !== 'number') return; // [FIX 2026-11-22] Chưa có điểm đến thì apiRoute sẽ crash ở dest.lat
  try{ if(typeof hideOffRoutePopup === 'function') hideOffRoutePopup(); }catch(e){} // Đã đồng ý đổi tuyến (hoặc reroute bắt buộc do vùng cấm) -> tắt popup lệch hướng nếu còn mở
  isRerouting = true;
  // [CLEANUP] Anti-stuck: neu apiRoute treo >15s thi reset co
  const _rerouteGuard = setTimeout(()=>{ isRerouting = false; }, 15000);
  const currentMode = currentVehicleMode;
  try {
    const specs = getCurrentVehicleSpecs();
    let altRoutes = await apiRoute({ lat: userLat, lng: userLng }, endPoint, currentMode, bypassCache, specs);
    const beforeCount = altRoutes.length;
    altRoutes = altRoutes.filter(r => !checkRouteAgainstAvoidZones(r.geometry.coordinates).blocked);
    const r = altRoutes[0];
    if (!r) {
      if (beforeCount > 0) showCustomToast('⚠️ Tất cả tuyến đi qua vùng cấm, giữ tuyến cũ', 'warning');
      throw new Error('Không có tuyến thay thế');
    }
    if (!r.legs || !Array.isArray(r.legs) || r.legs.length === 0) r.legs = [{ steps: [] }];
    if (!r.legs[0].steps) r.legs[0].steps = [];
    currentRouteData = r;
    voiceRouteSteps = r.legs[0].steps;
    // [AUTO-REROUTE] Tim step gan user nhat thay vi luon 0 - de mui ten + banner khong nhay ve diem dau
    try{
      if(lastUserPos && voiceRouteSteps && voiceRouteSteps.length){
        let _bi=0,_bd=Infinity;
        voiceRouteSteps.forEach((s,i)=>{ if(s&&s.maneuver&&s.maneuver.location){ const d=Math.hypot(s.maneuver.location[1]-lastUserPos.lat, s.maneuver.location[0]-lastUserPos.lng); if(d<_bd){_bd=d;_bi=i;} } });
        voiceStepIndex=_bi;
      } else voiceStepIndex=0;
    }catch(e){ voiceStepIndex=0; }
    lastSnapIndex = 0; offRouteCount = 0;
    try{ arrivalHandled = false; }catch(e){}
    currentRouteCoords = r.geometry.coordinates;
    drawCurrentRoute();
    // [AUTO-REROUTE] Bao user + xoay goc ngay theo tuyen moi, khong doi GPS chay moi xoay
    try{ if(typeof showCustomToast==='function') showCustomToast('🔄 Đã tự đổi tuyến mới vì bạn đi sai đường', 'info'); }catch(e){}
    try{ if(typeof speak==='function') speak('Đã đổi tuyến mới.', 'nav'); }catch(e){}
    try{ if(typeof _lastCamAt!=='undefined') _lastCamAt=0; }catch(e){}
    try{
      if(lastUserPos && currentRouteCoords && currentRouteCoords.length>1){
        let _bi2=0,_bd2=Infinity;
        currentRouteCoords.forEach((c,i)=>{ const d=Math.hypot(c[0]-lastUserPos.lat, c[1]-lastUserPos.lng); if(d<_bd2){_bd2=d;_bi2=i;} });
        const _a=currentRouteCoords[_bi2], _b=currentRouteCoords[Math.min(currentRouteCoords.length-1,_bi2+3)];
        if(_a&&_b&&typeof bearingBetween==='function'){
          const _br=bearingBetween(_a[0],_a[1],_b[0],_b[1]);
          if(map && isFinite(_br)){
            try{ navFollowMode='first-person'; window._userFreed=false; }catch(e){}
            map.easeTo({ center:[lastUserPos.lng, lastUserPos.lat], bearing:_br, pitch:0, zoom:Math.max(map.getZoom(),17.5), duration:600 });
          }
        }
      }
    }catch(e){}
    try{ if(typeof updateWhiteTurnArrow==='function') setTimeout(()=>{ try{ updateWhiteTurnArrow(); }catch(e){} }, 100); }catch(e){}
    try{ if(typeof updateNextManeuverHUD==='function' && lastUserPos) updateNextManeuverHUD(lastUserPos.lat, lastUserPos.lng); }catch(e){}
    // Khi dang dan duong: KHONG fitBounds (no se zoom ra xa + danh nhau voi camera follow -> do map)
    // Chi fitBounds khi dang xem truoc tuyen (chua dan duong)
    const _isNavR = (typeof isNavigating !== 'undefined' && isNavigating) || (document.body && document.body.classList.contains('google-nav'));
    if(!_isNavR){
      const bounds = new maplibregl.LngLatBounds();
      currentRouteCoords.forEach(c => bounds.extend([c[1], c[0]]));
      map.fitBounds(bounds, { padding: 50, maxZoom: 17 });
    } else {
      // Dang chay: giu camera o user, reset snap
      try{ if(lastUserPos && typeof updateNavCamera === 'function' && navFollowMode === 'first-person') updateNavCamera(lastUserPos, lastUserPos.heading||0); }catch(e){}
    }
    document.getElementById('hudRemainDist').textContent = (r.distance / 1000).toFixed(1) + ' km';
    document.getElementById('hudRemainTime').textContent = Math.round(r.duration / 60) + ' phút';
  } catch (e) { console.error('Lỗi Reroute:', e); }
  finally { clearTimeout(_rerouteGuard); isRerouting = false; }
}

window.openAlternativeRoutes = function() {
  const stored = localStorage.getItem('alternativeRoutes');
  if (!stored) return alert('Không có tuyến đường phụ nào được lưu!');
  const routes = JSON.parse(stored);
  if (routes.length === 0) return alert('Không có tuyến đường phụ nào!');
  alternativeRoutesData = [currentRouteData, ...routes];
  let html = '';
  alternativeRoutesData.forEach((r, index) => {
    const dist = (r.distance / 1000).toFixed(1); const dur = Math.round(r.duration / 60); const isCurrent = index === 0;
    html += `<div class="route-card ${isCurrent ? 'active' : ''}" onclick="switchToRoute(${index})"><div class="info"><h3>${isCurrent ? 'Tuyến hiện tại' : 'Tuyến gợi ý ' + index}</h3><p><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3 L10 21 M17 3 L14 21"/><path d="M12 4 v2 M12 10 v2 M12 16 v2"/></svg> ${dist} km • <svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg> ${dur} phút</p></div></div>`;
  });
  document.getElementById('routeOptionsBody').innerHTML = html;
  document.getElementById('routeOptionsModal').classList.add('open');
};
window.switchToRoute = function(index) {
  const selectedRoute = alternativeRoutesData[index];
  if (!selectedRoute?.geometry?.coordinates?.length) return alert('Tuyến đường này không có dữ liệu!');
  if (!selectedRoute.legs || !Array.isArray(selectedRoute.legs) || selectedRoute.legs.length === 0) selectedRoute.legs = [{ steps: [] }];
  if (!selectedRoute.legs[0].steps) selectedRoute.legs[0].steps = [];
  const otherRoutes = alternativeRoutesData.filter((_, i) => i !== index);
  // [FIX DOI TUYEN LAN 3] Cap nhat RAM ngay - truoc day chi luu localStorage, RAM van giu mang cu
  // -> mo lan 1,2 tu va lai duoc, mo lan 3 index lech, bam khong doi tuyen.
  alternativeRoutesData = [selectedRoute, ...otherRoutes];
  try{ localStorage.setItem('alternativeRoutes', JSON.stringify(otherRoutes)); }catch(e){}
  currentRouteData = selectedRoute;
  currentRouteCoords = selectedRoute.geometry.coordinates;
  // [FIX ARRIVAL] Doi tuyen la chuyen moi - reset de khong tu nhay 'Ket thuc chuyen di?' sau 3s nhu video giay 16.
  try{ arrivalHandled = false; }catch(e){}
  try{ tripStartTime = Date.now(); }catch(e){}
  voiceRouteSteps = selectedRoute.legs[0].steps;
  // [FIX DOI TUYEN 2026-11-21] Reset dung - khong de voiceStepIndex=0 lam mui ten nhay ve diem dau
  // Tim step gan user nhat de lam step ke tiep, thay vi luon 0
  try{
    if(lastUserPos && voiceRouteSteps && voiceRouteSteps.length){
      let _bestI=0, _bestD=Infinity;
      voiceRouteSteps.forEach((s,i)=>{ if(s&&s.maneuver&&s.maneuver.location){ const d=Math.hypot(s.maneuver.location[1]-lastUserPos.lat, s.maneuver.location[0]-lastUserPos.lng); if(d<_bestD){_bestD=d;_bestI=i;} } });
      voiceStepIndex=_bestI;
    } else voiceStepIndex=0;
  }catch(e){ voiceStepIndex=0; }
  lastSnapIndex = 0; offRouteCount = 0;
  // [FIX DOI TUYEN] Xoa HET tuyen cu: alt-route + route-opt (tuyen phu) - truoc day chi xoa current-route nen anh 1 co 2 duong xanh
  try{ if(typeof clearRouteOptionLayers==='function') clearRouteOptionLayers(); }catch(e){}
  try{
    for(let i=0;i<10;i++){
      ['alt-route-layer-'+i,'alt-route-source-'+i,'route-opt-layer-'+i,'route-opt-source-'+i,'route-option-layer-'+i].forEach(id=>{
        try{ if(map && map.getLayer(id)) map.removeLayer(id); }catch(_){}
        try{ if(map && map.getSource(id)) map.removeSource(id); }catch(_){}
      });
    }
  }catch(e){}
  // [FIX DOI TUYEN] Xoa mui ten trang cu (ca marker + cache goc) de no ve lai theo tuyen moi - truoc day no ket o cho re cu
  try{ if(typeof whiteArrowMarker!=='undefined' && whiteArrowMarker){ whiteArrowMarker.remove(); whiteArrowMarker=null; } }catch(e){}
  try{ if(typeof whiteArrowAheadMarker!=='undefined' && whiteArrowAheadMarker){ whiteArrowAheadMarker.remove(); whiteArrowAheadMarker=null; } }catch(e){}
  drawCurrentRoute();
  const _isNavS = (typeof isNavigating !== 'undefined' && isNavigating) || (document.body && document.body.classList.contains('google-nav'));
  if(!_isNavS){
    const bounds = new maplibregl.LngLatBounds();
    currentRouteCoords.forEach(c => bounds.extend([c[1], c[0]]));
    map.fitBounds(bounds, { padding: 50, maxZoom: 17 });
  } else {
    // Dang dan duong ma doi tuyen: giu camera o user, khong zoom ra xa
    try{ if(lastUserPos && typeof updateNavCamera === 'function' && navFollowMode === 'first-person') updateNavCamera(lastUserPos, lastUserPos.heading||0); }catch(e){}
  }
  document.getElementById('hudRemainDist').textContent = (selectedRoute.distance / 1000).toFixed(1) + ' km';
  document.getElementById('hudRemainTime').textContent = Math.round(selectedRoute.duration / 60) + ' phút';
  // [FIX DOI TUYEN] Ep xoay camera + mui ten NGAY, khong doi GPS chay moi cap nhat
  try{
    if(typeof _lastCamAt!=='undefined') _lastCamAt=0; // pha throttle camera de no xoay lien
    // Tinh bearing theo tuyen moi: tu vi tri user -> diem tuyen phia truoc gan nhat (khong dung heading GPS cu)
    if(lastUserPos && currentRouteCoords && currentRouteCoords.length>1){
      let _bi=0,_bd=Infinity;
      currentRouteCoords.forEach((c,i)=>{ const d=Math.hypot(c[0]-lastUserPos.lat, c[1]-lastUserPos.lng); if(d<_bd){_bd=d;_bi=i;} });
      const _a=currentRouteCoords[_bi], _b=currentRouteCoords[Math.min(currentRouteCoords.length-1,_bi+3)];
      if(_a&&_b&&typeof bearingBetween==='function'){
        const _br=bearingBetween(_a[0],_a[1],_b[0],_b[1]);
        if(map && isFinite(_br)) map.easeTo({ center:[lastUserPos.lng, lastUserPos.lat], bearing:_br, pitch:0, zoom:Math.max(map.getZoom(),17.5), duration:600 });
      }
    }
    if(typeof updateWhiteTurnArrow==='function') setTimeout(()=>{ try{ updateWhiteTurnArrow(); }catch(e){} }, 80);
    if(typeof updateNextManeuverHUD==='function' && lastUserPos) updateNextManeuverHUD(lastUserPos.lat, lastUserPos.lng);
  }catch(e){}
  closeRouteOptions();
  speak('Đã đổi tuyến đường mới.', 'nav');
};

window.openEndTripModal = function() {
  if (!currentRouteData) {
    alert('Dữ liệu chuyến đi bị lỗi. Hệ thống sẽ đóng chế độ dẫn đường.');
    document.getElementById('hud').classList.add('hidden');
    document.body.classList.remove('navigating');
    if (watchId) navigator.geolocation.clearWatch(watchId);
    return;
  }
  const totalDist = (currentRouteData.distance / 1000).toFixed(1);
  const elapsedSec = tripStartTime ? (Date.now() - tripStartTime) / 1000 : currentRouteData.duration;
  const elapsedMin = Math.max(1, Math.round(elapsedSec / 60));
  const avgSpeed = elapsedSec > 5 ? ((currentRouteData.distance / 1000) / (elapsedSec / 3600)).toFixed(1) : '—';
  document.getElementById('endTripDist').textContent = totalDist + ' km';
  document.getElementById('endTripTime').textContent = elapsedMin + ' phút';
  document.getElementById('endTripAvgSpeed').textContent = avgSpeed === '—' ? '—' : avgSpeed + ' km/h';
  document.getElementById('endTripDest').textContent = endPoint?.name || '—';
  document.getElementById('endTripModal').classList.add('open');
};
window.closeEndTripModal = function() { document.getElementById('endTripModal').classList.remove('open'); };
window.endTrip = async function(save) {
  closeEndTripModal();
  if (save && currentRouteData && currentUser) {
    try {
      await addDoc(collection(fsdb, `users/${currentUser.uid}/savedRoutes`), {
        startName: startPoint.name, startLng: startPoint.lng, startLat: startPoint.lat,
        endName: endPoint.name, endLng: endPoint.lng, endLat: endPoint.lat,
        coords: currentRouteCoords, timestamp: Date.now()
      });
    } catch (e) {}
  }
  if (watchId) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  if (voiceCheckTimer) { clearInterval(voiceCheckTimer); voiceCheckTimer = null; }
  if (window.speechSynthesis) speechSynthesis.cancel();
  // [FIX THOAT CHI DUONG 2026-11-21] Xoa SACH: current + alt + route-opt + mui ten trang (ca marker) + ghim ket qua - truoc day sot lai duong xanh + ghim nhu anh 2
  try{ if(typeof whiteArrowMarker!=='undefined' && whiteArrowMarker){ whiteArrowMarker.remove(); whiteArrowMarker=null; } }catch(e){}
  try{ if(typeof whiteArrowAheadMarker!=='undefined' && whiteArrowAheadMarker){ whiteArrowAheadMarker.remove(); whiteArrowAheadMarker=null; } }catch(e){}
  try{ if(typeof clearRouteOptionLayers==='function') clearRouteOptionLayers(); }catch(e){}
  try{
    for(let i=0;i<15;i++){
      ['current-route-layer','current-route-source','alt-route-layer-'+i,'alt-route-source-'+i,'route-opt-layer-'+i,'route-opt-source-'+i,'route-option-layer-'+i,'route-option-source-'+i].forEach(id=>{
        try{ if(map && map.getLayer(id)) map.removeLayer(id); }catch(_){}
        try{ if(map && map.getSource(id)) map.removeSource(id); }catch(_){}
      });
    }
  }catch(e){}
  try{ if(typeof searchResultMarkers!=='undefined' && searchResultMarkers){ searchResultMarkers.forEach(m=>{ try{m.remove();}catch(_){} }); searchResultMarkers=[]; } }catch(e){}
  try{ if(typeof touchMarker!=='undefined' && touchMarker){ try{ if(typeof closePopupSmoothly==='function') closePopupSmoothly(touchMarker); else touchMarker.remove(); }catch(_){} touchMarker=null; } }catch(e){}
  try{ if(typeof navFollowMode!=='undefined') navFollowMode='free'; }catch(e){}
  try{ if(typeof isNavigating!=='undefined') isNavigating=false; }catch(e){}
  try{ if(typeof _lastCamAt!=='undefined') _lastCamAt=0; }catch(e){}
  try{ if (map && map.getLayer('current-route-layer')) map.removeLayer('current-route-layer'); }catch(e){}
  try{ if (map && map.getSource('current-route-source')) map.removeSource('current-route-source'); }catch(e){}
  if (window._routeBadges) { window._routeBadges.forEach(m => m.remove()); window._routeBadges = []; }
  alternativeRoutesData.forEach((_, i) => {
    if (map.getLayer(`alt-route-layer-${i}`)) map.removeLayer(`alt-route-layer-${i}`);
    if (map.getSource(`alt-route-source-${i}`)) map.removeSource(`alt-route-source-${i}`);
  });
  currentRouteCoords = []; currentRouteData = null; alternativeRoutesData = []; voiceRouteSteps = null;
  voiceStepIndex = 0; lastSnapIndex = 0; offRouteCount = 0; isRerouting = false; try{ if(typeof hideOffRoutePopup==='function') hideOffRoutePopup(); offRouteDeclinedUntil = 0; offRoutePendingPos = null; }catch(e){} // [MOI] Ket thuc chuyen -> tat popup lech huong
  tripStartTime = null; arrivalHandled = false; warnedReports.clear(); warnedAvoidZones.clear(); warnedPois.clear();
  localStorage.removeItem('alternativeRoutes');
  document.body.classList.remove('navigating');
  document.body.classList.remove('google-nav');
  // Ket thuc chuyen -> thoat han che do chi duong (Google Nav): tat HUD, tra map ve 2D, xoa mui ten trang
  try{ if(typeof window.stopNavigationMode === 'function') window.stopNavigationMode(); }catch(e){}
  try{ ['gNavTopBanner','gNavNextBanner','gNavBottomSheet','gNavRightControls','gNavRecenterBtn','gNavLeftStack'].forEach(id=>{ const el=document.getElementById(id); if(el) el.classList.remove('show'); }); }catch(e){}
  try{ if(map) map.easeTo({ pitch:0, bearing:0, offset:[0,0], duration:600 }); }catch(e){}
  try{ const wa=document.getElementById('whiteTurnArrow'); if(wa && wa.parentElement) wa.parentElement.remove(); }catch(e){}
  try{ const mm=document.getElementById('navMinimap'); if(mm) mm.style.display='none'; const rb=document.getElementById('minimapRestoreBtn'); if(rb) rb.classList.remove('show'); }catch(e){}
  document.getElementById('hud').classList.add('hidden');
  // [FIX THOAT] An het banner dan duong + minimap + tra map ve 2D - khong de sot banner "Re trai / Sau do"
  try{ ['gNavTopBanner','gNavNextBanner','gNavBottomSheet','gNavRightControls','gNavRecenterBtn','gNavLeftStack','navMinimap','minimapRestoreBtn'].forEach(id=>{ const el=document.getElementById(id); if(el){ el.classList.remove('show'); el.style.display='none'; } }); }catch(e){}
  try{ if(map) map.easeTo({ pitch:0, bearing:0, duration:500 }); }catch(e){}
  updateUIState();
  document.getElementById('dirInputEnd').value = '';
  document.getElementById('topSearchInput').value = '';
  document.getElementById('btnClearEnd').classList.add('hidden');
  document.getElementById('searchClearBtn').classList.add('hidden');
  endPoint = null;
  if (lastUserPos) map.flyTo({ center: [lastUserPos.lng, lastUserPos.lat], zoom: 16 });
  alert(save ? '✅ Đã lưu chuyến đi. Cảm ơn bạn đã dùng Đường Việt!' : '🏁 Đã kết thúc chuyến đi.');
};
async function saveHistoryToFirestore(start, end, distance) {
  if (!currentUser) return;
  try {
    await addDoc(collection(fsdb, `users/${currentUser.uid}/history`), {
      startName: start.name, endName: end.name, distance, timestamp: Date.now()
    });
  } catch(e) { console.warn('Lỗi lưu history:', e); }
}

/* ========== EXPOSE ONE-TIME INIT (called by Part 1) ========== */
// Part 1 đã gọi initAppUI() rồi, KHÔNG cần làm gì ở đây.
// File này chạy cùng scope module nên tất cả hàm trên đều accessible.
/* ============================================================
   FIX 2 LOI TRONG ANH:
   1) Nut Luu poi ket xoay: success khong reset nut, open lai cung khong reset.
      -> reset nut o ca success + open + close. Dung finally.
   2) Lop ban do liet: changeLayer khong phai global (module) nen HTML onclick
      goi khong duoc. -> expose window.changeLayer + bao loi ro neu Worker style fail.
   ============================================================ */

// --- 1a) openPoiSheet: mo len phai tra nut ve trang thai goc ---
try{
  const _origOpenPoi = window.openPoiSheet;
  window.openPoiSheet = function(lat, lng, hint){
    _origOpenPoi(lat, lng, hint);
    const btn = document.getElementById('poiSaveBtn');
    if(btn){ btn.disabled = true; btn.innerHTML = '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6.5"/></svg> Lưu địa điểm'; }
    // Sheet mo thi phai an duoc, dong thi khong chan click map
    const sheet = document.getElementById('poiSheet');
    if(sheet) sheet.style.pointerEvents = 'auto';
  };
}catch(e){ /* patch warn removed */; }

// --- 1b) closePoiSheet: dong la phai tra nut + khong chan click nua ---
try{
  const _origClosePoi = window.closePoiSheet;
  window.closePoiSheet = function(){
    _origClosePoi();
    const btn = document.getElementById('poiSaveBtn');
    if(btn){ btn.disabled = false; btn.innerHTML = '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6.5"/></svg> Lưu địa điểm'; }
    const sheet = document.getElementById('poiSheet');
    if(sheet) sheet.style.pointerEvents = '';
  };
}catch(e){ /* patch warn removed */; }

// --- 1c) submitCommunityPoi: luon reset nut, ca success lan loi ---
try{
  window.submitCommunityPoi = async function(){
    if(!currentUser) return alert('Chưa đăng nhập!');
    if(!tempPoiLatLng || !tempPoiTag) return alert('Vui lòng chọn loại địa điểm!');
    const name = document.getElementById('poiNameInput').value.trim();
    if(name.length < 2) return alert('Tên địa điểm quá ngắn!');
    const btn = document.getElementById('poiSaveBtn');
    btn.disabled = true;
    btn.innerHTML = '<svg class="dk-ic dk-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 a9 9 0 1 0 9 9"/></svg> Đang lưu...';
    try{
      const collectionName = tempPoiTag === 'rest_stop' ? 'rest_stops' : 'community_pois';
      await addDoc(collection(poiFsdb, collectionName), {
        lat: tempPoiLatLng.lat, lng: tempPoiLatLng.lng, name, tag: tempPoiTag,
        uid: currentUser.uid,
        authorName: currentUser.displayName || currentUser.email.split('@')[0],
        timestamp: Date.now(), upvotes: 0
      });
      // SUCCESS: reset TRUOC khi dong, de lan sau mo khong con spinner
      btn.disabled = false;
      btn.innerHTML = '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6.5"/></svg> Lưu địa điểm';
      window.closePoiSheet();
      showCustomToast('Đã thêm địa điểm!', 'success');
    }catch(e){
      alert('Lỗi lưu: ' + e.message);
      btn.disabled = false;
      btn.innerHTML = '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6.5"/></svg> Lưu địa điểm';
    }
  };
}catch(e){ /* patch warn removed */; }

// --- 2) changeLayer: phai la global de HTML onclick goi duoc ---
try{
  if(typeof changeLayer === 'function'){
    const _origChangeLayer = changeLayer;
    window.changeLayer = function(type, btn){
      try{
        // Bao loi ro neu Worker style fail (thieu Secret) thay vi im lang nhu liet
        if(window.map && typeof window.map.once === 'function'){
          window.map.once('error', (ev)=>{
            const msg = (ev && ev.error && (ev.error.message || ev.error.status)) || '';
            if(String(msg).includes('500') || String(msg).includes('style')){
              if(typeof showCustomToast === 'function') showCustomToast('Đổi lớp lỗi: Worker chưa có key / style lỗi. Kiểm tra Worker Secrets.', 'danger');
            }
          });
        }
        return _origChangeLayer(type, btn);
      }catch(err){
        console.error('changeLayer lỗi:', err);
        if(typeof showCustomToast === 'function') showCustomToast('Không đổi được lớp bản đồ: ' + (err.message || err), 'danger');
        else alert('Không đổi được lớp bản đồ: ' + (err.message || err));
      }
    };
  }
}catch(e){ /* patch warn removed */; }


/* ============================================================
   [FIX 2026-11-21] THANH DEN LEN TOP + NUT KET THUC + CON KM/GIO/PHUT/GIAY/NGAY + MUI TEN THEO DUONG XANH
   - .hud-bottom (thanh den chua ten diem den + nut doi tuyen / loa) dang o bottom:0 -> dua len top:0, khong con la bottom-sheet
   - Them nut Ket thuc hanh trinh vao thanh den tren cung
   - Con km + con thoi gian: hien thi du "Con X km - Con Y ngay Z gio ... phut ... giay", tick moi giay
   - Mui ten: sua cong thuc bearing sai (atan2(dLat,dLng)+90) -> atan2(dLng*cos(lat), dLat), bo offset lech khoi duong xanh, marker nam dung tren duong xanh
============================================================ */
(function(){
  // ---- 1. CSS: dua thanh den len canh tren ----
  function injectTopBarCSS(){
    if(document.getElementById('fixHudTopBar20261121')) return;
    const st = document.createElement('style');
    st.id = 'fixHudTopBar20261121';
    st.textContent = `
      /* Thanh den (ten diem den + nut) len canh tren, khong con bottom-sheet */
      #hud{ position:fixed !important; top:0 !important; left:0 !important; right:0 !important; bottom:auto !important; transform:none !important; border-radius:0 !important; }
      .hud-bottom{
        position:fixed !important;
        top:0 !important; left:0 !important; right:0 !important; bottom:auto !important;
        transform:none !important; border-radius:0 !important;
        border-top:none !important; border-bottom:1px solid rgba(255,255,255,0.15) !important;
        background:#0f172a !important; background:rgba(15,23,42,0.97) !important;
        color:#fff !important;
        padding:calc(8px + env(safe-area-inset-top, 0px)) 12px 10px !important;
        z-index:600 !important;
        box-shadow:0 4px 20px rgba(0,0,0,0.35) !important;
      }
      .hud-bottom .hud-next-stop .name{ color:#fff !important; }
      .hud-bottom .hud-next-stop .dist{ color:#fbbf24 !important; }
      /* Day 2 khoi duoi xuong de khong bi thanh den de */
      .hud-top{ top:calc(60px + env(safe-area-inset-top, 0px)) !important; }
      .hud-next{ top:calc(132px + env(safe-area-inset-top, 0px)) !important; }
      /* Nut Ket thuc trong thanh den tren cung */
      #hudEndTripBtn{
        background:#ef4444 !important; color:#fff !important; border:0 !important;
        padding:10px 14px !important; border-radius:12px !important;
        font-weight:800 !important; font-size:13px !important; white-space:nowrap !important;
        box-shadow:0 4px 12px rgba(239,68,68,0.4) !important; cursor:pointer !important;
        flex-shrink:0 !important;
      }
      #hudEndTripBtn:active{ transform:scale(0.95); }
      /* Dong con km / con thoi gian trong thanh den */
      #hudTopRemain{
        font-size:12px !important; font-weight:700 !important; color:#fbbf24 !important;
        font-family:ui-monospace, monospace !important; line-height:1.35 !important;
        white-space:normal !important;
      }
      .user-marker-inner{ transform-origin:center !important; }
    `;
    document.head.appendChild(st);
  }
  injectTopBarCSS();

  // ---- 2. Nut Ket thuc hanh trinh ----
  function ensureHudEndBtn(){
    const bottom = document.querySelector('.hud-bottom') || document.getElementById('hud');
    if(!bottom) return;
    if(!document.getElementById('hudEndTripBtn')){
      const btn = document.createElement('button');
      btn.id = 'hudEndTripBtn';
      btn.type = 'button';
      btn.textContent = '■ Ket thuc';
      btn.title = 'Ket thuc hanh trinh';
      btn.onclick = (e)=>{
        e.stopPropagation();
        try{
          if(typeof window.openEndTripModal === 'function'){ window.openEndTripModal(); return; }
          if(typeof window.endTrip === 'function'){ window.endTrip(false); return; }
          if(typeof openEndTripModal === 'function'){ openEndTripModal(); return; }
          if(typeof endTrip === 'function'){ endTrip(false); return; }
        }catch(err){ console.warn('Ket thuc hanh trinh loi', err); }
      };
      const group = bottom.querySelector('.hud-btn-group');
      if(group){ group.insertBefore(btn, group.firstChild); }
      else { bottom.appendChild(btn); }
    }
    let remainEl = document.getElementById('hudTopRemain');
    if(!remainEl){
      const stop = bottom.querySelector('.hud-next-stop');
      remainEl = document.createElement('div');
      remainEl.id = 'hudTopRemain';
      remainEl.textContent = 'Con -- km - Con --';
      if(stop){ stop.appendChild(remainEl); }
      else { bottom.appendChild(remainEl); }
    }
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureHudEndBtn);
  else ensureHudEndBtn();
  try{
    const obs = new MutationObserver(()=>{ ensureHudEndBtn(); });
    obs.observe(document.body, { childList:true, subtree:true, attributes:true, attributeFilter:['class'] });
    setTimeout(()=>{ try{obs.disconnect();}catch(e){} }, 30000);
  }catch(e){}

  // ---- 3. Format con km + con ngay/gio/phut/giay ----
  function fmtDist(m){
    if(!isFinite(m) || m < 0) m = 0;
    if(m < 1000) return Math.round(m) + ' m';
    return (m/1000).toFixed(1) + ' km';
  }
  function fmtRemainTime(sec){
    sec = Math.max(0, Math.round(sec || 0));
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const mi = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const parts = [];
    if(d > 0) parts.push(d + ' ngay');
    if(h > 0 || d > 0) parts.push(h + ' gio');
    if(mi > 0 || h > 0 || d > 0) parts.push(mi + ' phut');
    parts.push(s + ' giay');
    return parts.join(' ');
  }
  let lastRemainDistM = 0;
  let lastRemainSec = 0;
  function renderRemain(distM, sec){
    lastRemainDistM = distM; lastRemainSec = sec;
    const distTxt = 'Con ' + fmtDist(distM);
    const timeTxt = 'Con ' + fmtRemainTime(sec);
    const hd = document.getElementById('hudRemainDist');
    if(hd) hd.textContent = distTxt;
    const ht = document.getElementById('hudRemainTime');
    if(ht) ht.textContent = timeTxt;
    const hs = document.getElementById('hudNextStopDist');
    if(hs) hs.textContent = distTxt + ' - ' + timeTxt;
    const topR = document.getElementById('hudTopRemain');
    if(topR) topR.textContent = distTxt + ' - ' + timeTxt;
  }
  setInterval(()=>{
    try{
      const hud = document.getElementById('hud');
      if(!hud || hud.classList.contains('hidden')) return;
      if(!currentRouteCoords || currentRouteCoords.length === 0) return;
      if(lastRemainSec > 0){ lastRemainSec = Math.max(0, lastRemainSec - 1); renderRemain(lastRemainDistM, lastRemainSec); }
    }catch(e){}
  }, 1000);

  try{
    updateRemainingHUD = function(){
      if(!lastUserPos || !endPoint || !currentRouteCoords || currentRouteCoords.length === 0) return;
      let remainDist = 0;
      remainDist += calcDist(lastUserPos.lat, lastUserPos.lng, currentRouteCoords[0][0], currentRouteCoords[0][1]);
      for(let i=0;i<currentRouteCoords.length-1;i++){
        remainDist += calcDist(currentRouteCoords[i][0], currentRouteCoords[i][1], currentRouteCoords[i+1][0], currentRouteCoords[i+1][1]);
      }
      let speed = (typeof smoothedSpeed !== 'undefined' ? smoothedSpeed * 3.6 : 0);
      if(speed < 10){
        const totalDist = (typeof currentRouteData !== 'undefined' && currentRouteData && currentRouteData.distance) || 1;
        const totalDur = (typeof currentRouteData !== 'undefined' && currentRouteData && currentRouteData.duration) || 1;
        speed = (totalDist/1000) / (totalDur/3600);
        if(speed < 10) speed = 30;
      }
      const remainSec = remainDist / (speed/3.6);
      renderRemain(remainDist, remainSec);
    };
  }catch(e){ /* patch warn removed */; }

  try{
    const _origStartNavHUD = startNavigationHUD;
    startNavigationHUD = function(){
      const r = _origStartNavHUD.apply(this, arguments);
      ensureHudEndBtn();
      try{ updateRemainingHUD(); }catch(e){}
      return r;
    };
  }catch(e){}

  // ---- 4. Mui ten huong dung vao duong xanh ----
  function routeBearingAt(idx){
    try{
      if(!currentRouteCoords || currentRouteCoords.length < 2) return null;
      const i = Math.max(0, Math.min(idx, currentRouteCoords.length-2));
      const p1 = currentRouteCoords[i];
      const p2 = currentRouteCoords[i+1];
      if(!p1 || !p2) return null;
      const dLat = p2[0] - p1[0];
      const dLng = (p2[1] - p1[1]) * Math.cos(p1[0] * Math.PI/180);
      if(Math.abs(dLat) < 1e-9 && Math.abs(dLng) < 1e-9) return null;
      let b = Math.atan2(dLng, dLat) * 180 / Math.PI;
      b = (b + 360) % 360;
      return b;
    }catch(e){ return null; }
  }
  function applyRouteBearingToArrow(){
    try{
      if(!userMarker) return;
      if(!currentRouteCoords || currentRouteCoords.length < 2) return;
      const b = routeBearingAt(lastSnapIndex || 0);
      if(b === null) return;
      const inner = userMarker.getElement().querySelector('.user-marker-inner');
      if(inner) inner.style.transform = 'rotate(' + dkArrowRot(b) + 'deg)';
    }catch(e){}
  }
  try{
    animateMarkerTo = function(targetPos){
      if(!userMarker){ updateUserMarkerOnMap(targetPos, targetPos.heading); return; }
      let snappedLat = targetPos.lat, snappedLng = targetPos.lng, targetHeading = targetPos.heading;
      if(currentRouteCoords && currentRouteCoords.length > 1 && lastSnapIndex < currentRouteCoords.length - 1){
        let minDist = Infinity, bestPoint = null, bestSegmentIndex = lastSnapIndex;
        const startScan = Math.max(0, lastSnapIndex - 5);
        const endScan = Math.min(currentRouteCoords.length - 1, lastSnapIndex + 50);
        for(let i=startScan;i<endScan;i++){
          const pt = getClosestPointOnSegment(
            { lat: targetPos.lat, lng: targetPos.lng },
            { lat: currentRouteCoords[i][0], lng: currentRouteCoords[i][1] },
            { lat: currentRouteCoords[i+1][0], lng: currentRouteCoords[i+1][1] }
          );
          const d = calcDist(targetPos.lat, targetPos.lng, pt.lat, pt.lng);
          if(d < minDist){ minDist = d; bestPoint = pt; bestSegmentIndex = i; if(i > lastSnapIndex) lastSnapIndex = i; }
        }
        if(bestPoint && minDist < dkSnapGate()){
          const p1 = currentRouteCoords[bestSegmentIndex];
          const p2 = currentRouteCoords[bestSegmentIndex + 1];
          const dLat = p2[0] - p1[0];
          const dLng = (p2[1] - p1[1]) * Math.cos(p1[0] * Math.PI/180);
          let bearing = Math.atan2(dLng, dLat) * 180 / Math.PI;
          bearing = (bearing + 360) % 360;
          snappedLat = bestPoint.lat;
          snappedLng = bestPoint.lng;
          targetHeading = bearing;
        }
      }
      if(currentRouteCoords && currentRouteCoords.length > 0 && lastSnapIndex > 0){
        const remaining = currentRouteCoords.slice(lastSnapIndex);
        if(remaining.length > 1){
          currentRouteCoords = remaining;
          lastSnapIndex = 0;
          drawCurrentRoute();
        } else {
          if(map.getLayer('current-route-layer')) map.removeLayer('current-route-layer');
          if(map.getSource('current-route-source')) map.removeSource('current-route-source');
          currentRouteCoords = [];
        }
      }
      const startLat = userMarker.getLngLat().lat;
      const startLng = userMarker.getLngLat().lng;
      const startTime = performance.now(), duration = 1000;
      function step(time){
        const progress = Math.min((time - startTime) / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 3);
        const currentLat = startLat + (snappedLat - startLat) * ease;
        const currentLng = startLng + (snappedLng - startLng) * ease;
        userMarker.setLngLat([currentLng, currentLat]);
        const inner = userMarker.getElement().querySelector('.user-marker-inner');
        if(inner) inner.style.transform = 'rotate(' + dkArrowRot(targetHeading) + 'deg)';
        if(progress < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
      gpsCircleGeoJSON = createCircleGeoJSON(snappedLng, snappedLat, targetPos.accuracy || 10);
      if(map.getSource('gps-circle-source')) map.getSource('gps-circle-source').setData(gpsCircleGeoJSON);
    };
  }catch(e){ /* patch warn removed */; }
  try{
    const _origUpdateUserMarker = updateUserMarkerOnMap;
    updateUserMarkerOnMap = function(pos, heading){
      let h = heading;
      try{
        const isNav = (typeof isNavigating !== 'undefined' && isNavigating) || (document.body && document.body.classList.contains('navigating')) || (currentRouteCoords && currentRouteCoords.length > 1);
        if(isNav){
          const rb = routeBearingAt(lastSnapIndex || 0);
          if(rb !== null){
            if(h === null || h === undefined || h === 0 || isNaN(h)) h = rb;
            else {
              let diff = Math.abs(((h - rb + 540) % 360) - 180);
              if(diff > 90) h = rb;
            }
          }
        }
      }catch(e){}
      const r = _origUpdateUserMarker(pos, h);
      applyRouteBearingToArrow();
      return r;
    };
  }catch(e){ /* patch warn removed */; }
  try{ if(window._bearingInt) clearInterval(window._bearingInt); }catch(e){} window._bearingInt = setInterval(()=>{ try{ const hud = document.getElementById('hud'); if(hud && !hud.classList.contains('hidden')) applyRouteBearingToArrow(); }catch(e){} }, 1000); /* [FIX TREO] bearing: 300->1000ms, 1 interval duy nhat */
})();


/* ============================================================
   [GOOGLE NAV 2026-11-21] DOI GOC NHIN CHI DUONG SANG KIU GOOGLE MAPS (anh 2-3-4)
   - Bo goc nhin anh 1: map phang, nhin tu tren xuong, mui ten xanh nho, minimap, vong tron xanh to
   - Sang kieu Google: camera nghieng 55 do, dau huong len tren, user o 1/3 duoi, cham xanh duong
   - Banner tren xanh dam: mui ten to + "150 m / ve huong Hem 134" + "Sau do ->"
   - Bottom sheet trang: "3 phut / 900 m - 7:11" + nut X + sao
   - Cot phai: la ban / tim kiem / loa / doi tuyen + nut "Ve giua" trai duoi
   - Duong xanh day hon, co vien trang, mui ten trang o cho re (giu lai)
   ============================================================ */
(function(){
  // ---- 1. CSS Google Nav ----
  function injectGoogleNavCSS(){
    if(document.getElementById('googleNavStyle20261121')) return;
    const st = document.createElement('style');
    st.id = 'googleNavStyle20261121';
    st.textContent = `
      /* Khi dang dan duong kieu Google: an UI cu (thanh den, minimap, panel 3 nut, search noi) */
      body.google-nav #navControls, body.google-nav #navMinimap, body.google-nav .hud-top, body.google-nav .hud-bottom, body.google-nav #hud, body.google-nav .fab-directions, body.google-nav .fab-locate, body.google-nav .fab-layers, body.google-nav .fab-report { display:none !important; }
      body.google-nav .floating-search{ display:none !important; }
      body.google-nav .floating-search.show-in-nav{ display:none !important; } /* [BAT BUOC] Dang dan duong: khoa search - khong hien overlay nua */
      body.google-nav #gNavSearchBtn{ opacity:0.4 !important; filter:grayscale(1) !important; }
      body.google-nav #suggestionsBox{ z-index:1210 !important; }
      body.google-nav #suggestionsBox.show{ display:none !important; } /* [FIX] Dang dan duong: khoa search - khong hien goi y */
      body.google-nav #hudTopRemain, body.google-nav #hudEndTripBtn { display:none !important; }
      /* Banner tren - xanh dam kieu Google */
      #gNavTopBanner{ position:fixed !important; top:calc(12px + env(safe-area-inset-top, 0px)) !important; left:12px !important; right:12px !important; z-index:800 !important; background:#0F766E !important; background:linear-gradient(180deg,#0F766E,#0B5E55) !important; color:#fff !important; border-radius:16px !important; padding:14px 16px !important; display:none; align-items:center; gap:14px; box-shadow:0 6px 20px rgba(0,0,0,0.28) !important; }
      #gNavTopBanner.show{ display:flex !important; }
      #gNavTopArrow{ width:52px; height:52px; flex-shrink:0; display:flex; align-items:center; justify-content:center; font-size:38px; font-weight:900; line-height:1; color:#fff; }
      #gNavTopMain{ flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; }
      #gNavTopDist{ font-size:18px; font-weight:700; color:rgba(255,255,255,0.92); line-height:1.2; }
      #gNavTopInstr{ font-size:24px; font-weight:800; line-height:1.15; color:#fff; word-break:break-word; }
      /* Banner "Sau do" - dinh duoi banner tren */
      #gNavNextBanner{ position:fixed !important; top:calc(96px + env(safe-area-inset-top, 0px)) !important; left:12px !important; z-index:799 !important; background:#0B5E55 !important; color:#fff !important; border-radius:0 0 14px 14px !important; padding:8px 14px 10px !important; display:none; align-items:center; gap:8px; font-size:17px; font-weight:700; box-shadow:0 4px 14px rgba(0,0,0,0.22) !important; max-width:78vw; }
      #gNavNextBanner.show{ display:flex !important; }
      #gNavNextBanner .next-arrow{ font-size:22px; font-weight:900; }
      /* Bottom sheet trang kieu Google */
      #gNavBottomSheet{ position:fixed !important; left:0 !important; right:0 !important; bottom:0 !important; z-index:800 !important; background:#fff !important; border-radius:20px 20px 0 0 !important; padding:12px 16px calc(14px + env(safe-area-inset-bottom, 0px)) !important; display:none; align-items:center; gap:14px; box-shadow:0 -6px 24px rgba(0,0,0,0.18) !important; transition:transform 0.32s ease, opacity 0.25s ease !important; }
      #gNavBottomRow{ display:flex !important; align-items:center !important; gap:14px !important; width:100% !important; }
      /* Bottom sheet thu xuong: truot xuong khoi man hinh, chi con nut mui ten */
      #gNavBottomSheet.collapsed{ transform:translateY(calc(100% + 20px)) !important; opacity:0 !important; pointer-events:none !important; }
      /* Nut mui ten mo lai bottom sheet - hien khi bottom sheet dang thu */
      #gNavBottomExpandBtn{ position:fixed !important; left:50% !important; transform:translateX(-50%) !important; bottom:calc(12px + env(safe-area-inset-bottom, 0px)) !important; z-index:801 !important; width:52px !important; height:32px !important; border-radius:999px !important; border:none !important; background:#fff !important; box-shadow:0 4px 14px rgba(0,0,0,0.28) !important; display:none !important; align-items:center !important; justify-content:center !important; cursor:pointer !important; color:#3c4043 !important; }
      #gNavBottomExpandBtn.show{ display:flex !important; }
      /* Nut Ket thuc tren banner xanh (tren cung) */
      #gNavTopEndTripBtn{ flex-shrink:0 !important; background:#fff !important; color:#0B5E55 !important; border:none !important; border-radius:999px !important; padding:8px 12px !important; font-size:13px !important; font-weight:800 !important; cursor:pointer !important; box-shadow:0 2px 8px rgba(0,0,0,0.2) !important; white-space:nowrap !important; }
      #gNavTopEndTripBtn:active{ transform:scale(0.95); }
      /* Bo nut Ket thuc cu o bottom-sheet - gio dung nut tren banner xanh */
      #gNavBottomEndTripBtn{ display:none !important; }
      /* Popup lop ban do trong Google Nav: neo gan nut lop o bottom-sheet, khong de o goc tren trai nua */
      body.google-nav #layerMenu{ position:fixed !important; left:auto !important; right:12px !important; bottom:calc(168px + env(safe-area-inset-bottom, 0px)) !important; top:auto !important; z-index:1100 !important; }
      /* An la ban cu (dark) trong Google Nav - chi dung 1 la ban o stack trai */
      body.google-nav #btnCompass{ display:none !important; }
      /* Stack trai: la ban o tren, Ve giua o duoi, khong de nua */
      #gNavLeftStack{ position:fixed !important; left:16px !important; bottom:calc(168px + env(safe-area-inset-bottom, 0px)) !important; z-index:800 !important; display:none; flex-direction:column; gap:12px; align-items:center; }
      #gNavLeftStack.show{ display:flex !important; }
      #gNavLeftStack #gNavCompassBtn{ margin:0 !important; }
      #gNavLeftStack #gNavRecenterBtn{ position:static !important; left:auto !important; bottom:auto !important; display:flex !important; }
      /* An nut Ket thuc noi cu (de tranh 2 nut trung nhau) - gio dung nut trong bottom-sheet */
      #gNavEndTripBtn{ display:none !important; }
      #gNavBottomSheet.show{ display:flex !important; }
      #gNavExitBtn{ width:48px; height:48px; flex-shrink:0; border-radius:999px; border:1px solid #dadce0; background:#fff; color:#3c4043; font-size:22px; font-weight:700; cursor:pointer; display:flex; align-items:center; justify-content:center; }
      #gNavBottomInfo{ flex:1; min-width:0; text-align:center; display:flex; flex-direction:column; gap:1px; }
      #gNavRemainTime{ font-size:27px; font-weight:800; color:#188038; line-height:1.1; }
      #gNavRemainMeta{ font-size:15px; font-weight:600; color:#5f6368; }
      #gNavLayerBtn{ width:48px; height:48px; flex-shrink:0; border-radius:999px; border:1px solid #dadce0; background:#fff; color:#1a73e8; font-size:24px; cursor:pointer; display:flex; align-items:center; justify-content:center; }
      /* Cot nut phai kieu Google */
      #gNavRightControls{ position:fixed !important; right:12px !important; bottom:calc(195px + env(safe-area-inset-bottom, 0px)) !important; z-index:800 !important; display:none; flex-direction:column; gap:12px; }
      #gNavRightControls.show{ display:flex !important; }
      .gNavRoundBtn{ width:56px; height:56px; border-radius:999px; background:#fff; border:none; box-shadow:0 4px 14px rgba(0,0,0,0.22); font-size:22px; color:#3c4043; cursor:pointer; display:flex; align-items:center; justify-content:center; }
      .gNavRoundBtn svg{ display:block; flex-shrink:0; }
      #gNavLayerBtn svg, #gNavExitBtn svg{ display:block; flex-shrink:0; }
      .gNavRoundBtn:active{ transform:scale(0.94); }
      #gNavCompassBtn .compass-arrow{ font-size:24px; font-weight:900; color:#ea4335; display:inline-block; transition:transform 0.3s; }
      /* Nut Ve giua */
      #gNavRecenterBtn{ position:fixed !important; left:16px !important; bottom:calc(132px + env(safe-area-inset-bottom, 0px)) !important; z-index:800 !important; background:#fff !important; color:#0F766E !important; border:none !important; border-radius:999px !important; padding:10px 16px !important; font-size:15px !important; font-weight:800 !important; box-shadow:0 4px 14px rgba(0,0,0,0.22) !important; display:none; align-items:center; gap:6px; cursor:pointer; }
      #gNavRecenterBtn.show{ display:flex !important; }
      /* Cham user kieu Google: cham xanh duong + vien trang */
      .g-user-dot{ width:22px; height:22px; border-radius:999px; background:#1a73e8; border:4px solid #fff; box-shadow:0 2px 8px rgba(0,0,0,0.35), 0 0 0 8px rgba(26,115,232,0.18); }
      .g-user-dot-wrap{ width:38px; height:38px; display:flex; align-items:center; justify-content:center; }
    `;
    document.head.appendChild(st);
  }
  injectGoogleNavCSS();
  // --- CSS MOBILE RIENG CHO CHE DO CHI DUONG: khong dung layout desktop ---
  (function injectMobileNavCSS(){
    // Xoa style mobile cu neu co de khong bi chong
    try{ const _old = document.getElementById('mobileNavStyle20261121'); if(_old) _old.remove(); }catch(e){}
    if(document.getElementById('mobileNavStyle20261122')) return;
    const st = document.createElement('style');
    st.id = 'mobileNavStyle20261122';
    st.textContent = `
      /* ============ CHI DUONG TREN DIEN THOAI: <640px hoac cam ung ============ */
      @media (max-width: 640px), (pointer: coarse) and (max-width: 900px){
        html, body{ overscroll-behavior:none; }
        #map{ height:100dvh !important; height:100vh !important; }
        /* --- 1. BANNER TREN: tran vien, doc khi chay xe --- */
        body.google-nav #gNavTopBanner{
          left:0 !important; right:0 !important; top:0 !important;
          border-radius:0 0 18px 18px !important;
          padding:calc(8px + env(safe-area-inset-top, 0px)) 10px 11px 10px !important;
          gap:10px !important; align-items:center !important;
        }
        body.google-nav #gNavTopArrow{ width:48px !important; height:48px !important; font-size:34px !important; flex-shrink:0 !important; }
        body.google-nav #gNavTopMain{ gap:1px !important; }
        body.google-nav #gNavTopDist{ font-size:14px !important; font-weight:700 !important; letter-spacing:.2px !important; text-transform:uppercase !important; opacity:.92 !important; }
        body.google-nav #gNavTopInstr{ font-size:21px !important; font-weight:800 !important; line-height:1.2 !important; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; word-break:break-word; }
        /* Nut Ket thuc tren banner: de bam khi chay xe - 44px, do trang */
        body.google-nav #gNavTopEndTripBtn{
          min-width:64px !important; min-height:44px !important; padding:0 12px !important;
          font-size:13px !important; font-weight:800 !important; background:#fff !important; color:#DC2626 !important;
          border-radius:999px !important; display:flex !important; align-items:center !important; justify-content:center !important;
        }
        /* --- 2. BANNER SAU DO: chip nho dinh duoi banner tren --- */
        body.google-nav #gNavNextBanner{
          left:10px !important; top:calc(88px + env(safe-area-inset-top, 0px)) !important;
          padding:7px 11px !important; font-size:13px !important; border-radius:999px !important; max-width:calc(100vw - 20px) !important;
          white-space:nowrap !important; overflow:hidden !important; text-overflow:ellipsis !important;
        }
        /* --- 3. BOTTOM SHEET MOBILE: the noi, co tay keo --- */
        body.google-nav #gNavBottomSheet{
          left:8px !important; right:8px !important; bottom:calc(8px + env(safe-area-inset-bottom, 0px)) !important;
          border-radius:18px !important; padding:6px 10px calc(10px + env(safe-area-inset-bottom, 0px)) !important;
          flex-direction:column !important; gap:0 !important; align-items:stretch !important;
        }
        body.google-nav #gNavBottomHandle{
          width:36px !important; height:4px !important; border-radius:999px !important; background:#DADCE0 !important;
          margin:2px auto 6px auto !important; flex-shrink:0 !important; touch-action:none !important;
        }
        body.google-nav #gNavBottomRow{ gap:10px !important; }
        body.google-nav #gNavExitBtn, body.google-nav #gNavLayerBtn{ width:42px !important; height:42px !important; }
        body.google-nav #gNavBottomInfo{ gap:0 !important; }
        body.google-nav #gNavRemainTime{ font-size:22px !important; line-height:1.1 !important; }
        body.google-nav #gNavRemainMeta{ font-size:12.5px !important; }
        /* Nut mui ten mo lai: pill lon, de bam bang ngon cai */
        body.google-nav #gNavBottomExpandBtn{
          bottom:calc(10px + env(safe-area-inset-bottom, 0px)) !important;
          width:64px !important; height:30px !important; border-radius:999px !important;
        }
        /* --- 4. COT NUT PHAI: gon, nam tren bottom sheet, khong che map --- */
        body.google-nav #gNavRightControls{
          right:12px !important; bottom:calc(118px + env(safe-area-inset-bottom, 0px)) !important; gap:10px !important;
        }
        body.google-nav .gNavRoundBtn{ width:46px !important; height:46px !important; font-size:20px !important; }
        body.google-nav #gNavCompassBtn .compass-arrow{ font-size:22px !important; }
        /* --- 5. NUT VE GIUA: pill trai, cung hang voi cot phai --- */
        body.google-nav #gNavRecenterBtn{
          left:12px !important; bottom:calc(118px + env(safe-area-inset-bottom, 0px)) !important;
          padding:10px 14px !important; font-size:13px !important; min-height:44px !important;
        }
        body.google-nav #gNavLeftStack{ left:12px !important; bottom:calc(118px + env(safe-area-inset-bottom, 0px)) !important; }
        /* --- 6. MINIMAP TREN MOBILE: nho lai, khong che duong --- */
        body.google-nav #navMinimap, #navMinimap{
          width:96px !important; height:72px !important; right:10px !important; bottom:calc(178px + env(safe-area-inset-bottom, 0px)) !important; border-radius:12px !important;
        }
        /* --- 7. MODAL TUYEN / KET THUC: bottom-sheet --- */
        #routeOptionsModal{ left:0 !important; right:0 !important; bottom:0 !important; top:auto !important; max-height:78dvh !important; border-radius:18px 18px 0 0 !important; padding:12px 12px calc(14px + env(safe-area-inset-bottom, 0px)) !important; overflow-y:auto !important; -webkit-overflow-scrolling:touch !important; }
        #routeOptionsModal > div:first-child{ flex-wrap:nowrap !important; gap:8px !important; }
        #routeOptionsModal > div:first-child b{ flex:1 !important; min-width:0 !important; font-size:17px !important; white-space:nowrap !important; overflow:hidden !important; text-overflow:ellipsis !important; }
        #routeOptionsModal button{ min-height:44px !important; min-width:44px !important; touch-action:manipulation !important; }
        #gNavEndTripModal > div, #endTripModal > div{ width:calc(100vw - 24px) !important; max-width:400px !important; margin:0 12px !important; padding:18px 16px !important; border-radius:18px !important; }
        #dirSheet{ max-height:82dvh !important; border-radius:18px 18px 0 0 !important; }
        button{ touch-action:manipulation !important; -webkit-tap-highlight-color:transparent !important; }
        body.google-nav #legend{ display:none !important; }
        /* Cham user tren map: nho hon 1 chut tren mobile de do che duong */
        .g-user-dot{ width:18px !important; height:18px !important; border-width:3px !important; }
      }
      /* Man hinh rat nho <380px */
      @media (max-width: 380px){
        body.google-nav #gNavTopInstr{ font-size:18px !important; }
        body.google-nav #gNavTopEndTripBtn{ min-width:56px !important; font-size:11px !important; padding:0 10px !important; }
        body.google-nav #gNavRemainTime{ font-size:20px !important; }
      }
      /* Ngang (landscape) tren dien thoai: banner thap lai, bottom sheet gon hon */
      @media (max-width: 900px) and (orientation: landscape){
        body.google-nav #gNavTopBanner{ padding-top:calc(6px + env(safe-area-inset-top, 0px)) !important; padding-bottom:8px !important; }
        body.google-nav #gNavTopInstr{ font-size:18px !important; -webkit-line-clamp:1 !important; }
        body.google-nav #gNavNextBanner{ top:calc(68px + env(safe-area-inset-top, 0px)) !important; }
        body.google-nav #gNavBottomSheet{ padding-bottom:8px !important; }
        body.google-nav #gNavRightControls{ bottom:calc(96px + env(safe-area-inset-bottom, 0px)) !important; }
      }
    `;
    document.head.appendChild(st);
  })();

  // --- FIX: Nut tim kiem phai hien kinh lup, khong phai X ---
  (function fixSearchIcon(){
    if(document.getElementById('searchIconFix')) return;
    const st = document.createElement('style');
    st.id = 'searchIconFix';
    st.textContent = `
      /* Nut tim kiem trong Google Nav: luon la kinh lup, khong phai X */
      #gNavSearchBtn{ color:#3C4043 !important; }
      #gNavSearchBtn svg{ display:block !important; }
      /* Nut X chi dung de xoa chu trong o tim kiem, khong dung lam nut tim kiem */
      #searchClearBtn{ display:none; }
      #searchClearBtn:not(.hidden){ display:flex !important; }
      /* O tim kiem tren: icon trai luon la kinh lup */
      .floating-search .search-icon, .floating-search .fa-search{ display:flex !important; }
    `;
    document.head.appendChild(st);
    const LUP = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3c4043" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>';
    const fixBtn = ()=>{
      try{
        const b = document.getElementById('gNavSearchBtn');
        if(b){
          const html = (b.innerHTML||'').trim();
          // Neu nut dang la X (✕ / ×) hoac trong rong (nut trang) thi tra ve kinh lup
          if(html === '✕' || html === '×' || html === 'X' || html === '' || html.includes('✕') && !html.includes('circle')){
            b.innerHTML = LUP;
            b.title = 'Tìm kiếm';
          }
          // Dam bao SVG kinh lup luon co
          if(!b.innerHTML.includes('circle')) b.innerHTML = LUP;
        }
        // Nut X trong o tim kiem: chi hien khi co chu, khong hien khi o trong
        const inp = document.getElementById('topSearchInput');
        const clr = document.getElementById('searchClearBtn');
        if(inp && clr){
          if(!inp.value || !inp.value.trim()) clr.classList.add('hidden');
        }
      }catch(e){}
    };
    fixBtn(); setTimeout(fixBtn, 800); setTimeout(fixBtn, 2000);
    try{ let _fT=false; const _fObs=new MutationObserver(()=>{ if(_fT) return; _fT=true; requestAnimationFrame(()=>{ _fT=false; try{ fixBtn(); }catch(e){} }); }); _fObs.observe(document.body, { attributes:true, attributeFilter:['class'] }); }catch(e){} /* [FIX TREO] fixBtn: bo subtree, chi nghe class body + throttle rAF */
    window.fixSearchIcon = fixBtn;
  })();

  // --- FINAL: An search khi dang dan duong - chay sau tat ca, uu tien cao nhat ---
  (function hideSearchInNavFinal(){
    if(document.getElementById('hideSearchInNavFinal')) return;
    const st = document.createElement('style');
    st.id = 'hideSearchInNavFinal';
    st.textContent = `body.google-nav .floating-search, body.google-nav #searchBar, body.google-nav .search-bar, body.google-nav #suggestionsBox.show{ display:none !important; } body.google-nav .floating-search.show-in-nav{ display:none !important; }`;
    document.head.appendChild(st);
    const hide = ()=>{ if(document.body.classList.contains('google-nav')){ const fs=document.querySelector('.floating-search'); if(fs){ fs.classList.remove('show-in-nav'); fs.style.display='none'; } const sb=document.getElementById('suggestionsBox'); if(sb) sb.classList.remove('show'); } };
    hide(); setTimeout(hide, 500); setTimeout(hide, 1500);
    try{ new MutationObserver(hide).observe(document.body, { attributes:true, attributeFilter:['class'] }); }catch(e){}
    // Khi bat dau dan duong Google thi an search ngay
    try{ const _origAct = window.activateGoogleNav; }catch(e){}
  })();

  // --- MINIMAP KHUNG NHO KEO THA TU DO: boc minimap vao khung, keo khung = di chuyen minimap ---
/* [CLEANUP] minimapFrameDrag - da xoa, minimap da bo */

  // --- FIX MINIMAP: bo chu che map + an label cu neu con ---
/* [CLEANUP] fixMinimapLabel - da xoa, minimap da bo */

  // --- FIX NUT DE NHAU: trai chi 1 nut Ve giua, phai 1 cot, khong de chong ---
  (function fixOverlappingBtns(){
    if(document.getElementById('btnOverlapFix20261122')) return;
    const st = document.createElement('style');
    st.id = 'btnOverlapFix20261122';
    st.textContent = `
      /* Google Nav: an stack trai cu (chua compass + Ve giua trung) - chi giu 1 nut Ve giua rieng */
      body.google-nav #gNavLeftStack{ display:none !important; }
      body.google-nav #gNavRecenterBtn{ left:12px !important; bottom:calc(118px + env(safe-area-inset-bottom, 0px)) !important; z-index:801 !important; }
      /* Cot phai: 1 cot duy nhat, cach deu, khong de len bottom sheet */
      body.google-nav #gNavRightControls{ right:12px !important; bottom:calc(118px + env(safe-area-inset-bottom, 0px)) !important; gap:10px !important; z-index:801 !important; }
      /* An cac nut cu con sot lai de trung nhau: btnCompass, btnNavFollow, fab cu */
      body.google-nav #btnCompass, body.google-nav #btnNavFollow, body.google-nav .fab-directions, body.google-nav .fab-locate, body.google-nav .fab-layers, body.google-nav .fab-report, body.google-nav #navControls{ display:none !important; }
      /* Tren mobile: neu co 2 nut Ve giua (1 trong stack + 1 rieng) thi an cai trong stack */
      #gNavLeftStack #gNavRecenterBtn{ display:none !important; }
      @media (max-width: 640px){
        body.google-nav #gNavRecenterBtn{ left:10px !important; bottom:calc(112px + env(safe-area-inset-bottom, 0px)) !important; }
        body.google-nav #gNavRightControls{ right:10px !important; bottom:calc(112px + env(safe-area-inset-bottom, 0px)) !important; }
      }
    `;
    document.head.appendChild(st);
    // Xoa nut Ve giua trung trong stack neu co
    try{
      const dup = document.querySelector('#gNavLeftStack #gNavRecenterBtn');
      if(dup) dup.remove();
    }catch(e){}
  })();

  // --- FIX TOP BAR MOBILE: nut 3 gach bi de len thanh tim kiem ---
  // Nguyen nhan: nut menu dang position:absolute; right:12px; top:12px nam de len .floating-search
  // Fix: dua nut menu VAO TRONG thanh tim kiem, xep flex [icon tim][input flex:1][nut menu 44px], khong de absolute de len nhau
  (function fixTopBarOverlap(){
    function injectTopBarCSS(){
      if(document.getElementById('topBarFix20261122')) return;
      const st = document.createElement('style');
      st.id = 'topBarFix20261122';
      st.textContent = `
        /* Top bar: 1 hang duy nhat, khong de nut nao de len nhau - NHUNG khi dang dan duong thi AN HAN */
        body.google-nav .floating-search{ display:none !important; }
        body:not(.google-nav) .floating-search{
          display:flex !important; align-items:center !important; gap:8px !important;
          flex-wrap:nowrap !important; box-sizing:border-box !important;
          left:12px !important; right:12px !important; width:auto !important;
          top:calc(10px + env(safe-area-inset-top, 0px)) !important;
          padding:6px 6px 6px 12px !important; overflow:hidden !important;
        }
        .floating-search input, .floating-search .search-input, .floating-search [type="text"], .floating-search [type="search"]{
          flex:1 !important; min-width:0 !important; width:auto !important; max-width:none !important;
          white-space:nowrap !important; overflow:hidden !important; text-overflow:ellipsis !important;
          padding-right:0 !important;
        }
        /* Moi nut trong thanh tim kiem: dung static, khong absolute */
        .floating-search button, .floating-search .menu-btn, .floating-search .hamburger, .floating-search [class*="menu"]{
          position:static !important; left:auto !important; right:auto !important; top:auto !important; bottom:auto !important;
          flex-shrink:0 !important; width:44px !important; height:44px !important; min-width:44px !important;
          border-radius:999px !important; display:flex !important; align-items:center !important; justify-content:center !important;
          margin:0 !important; transform:none !important;
        }
        /* Nut 3 gach neu con nam ngoai thanh tim kiem: ep no xuong duoi thanh tim kiem, khong de len */
        body:not(.google-nav) #menuBtn, body:not(.google-nav) .menu-btn:not(.floating-search *), body:not(.google-nav) .hamburger:not(.floating-search *){
          /* se bi JS chuyen vao trong .floating-search, day la fallback neu JS chua chay */
        }
        @media (max-width: 640px){
          .floating-search{ left:10px !important; right:10px !important; padding:5px 5px 5px 10px !important; }
          .floating-search button{ width:42px !important; height:42px !important; min-width:42px !important; }
        }
      `;
      document.head.appendChild(st);
    }
    function findMenuBtn(){
      // Tim nut 3 gach: theo id/class hoac noi dung
      const cands = Array.from(document.querySelectorAll('button, div[role="button"], a'));
      for(const el of cands){
        const cls = (el.className || '') + ' ' + (el.id || '');
        const txt = (el.textContent || '').trim();
        const html = el.innerHTML || '';
        const isMenu = /menu|hamburger|fa-bars|bars/i.test(cls) || txt === '☰' || txt === '≡' || txt === '⋮' || html.includes('fa-bars') || html.includes('fa-ellipsis');
        if(isMenu) return el;
      }
      return null;
    }
    function fixOnce(){
      try{
        injectTopBarCSS();
        // Dang dan duong Google: KHONG hien search, KHONG chuyen nut vao search
        if(document.body.classList.contains('google-nav')){ const fs0 = document.querySelector('.floating-search'); if(fs0){ fs0.classList.remove('show-in-nav'); fs0.style.display='none'; } return; }
        const search = document.querySelector('.floating-search');
        if(!search) return;
        // [v178] KHONG chuyen nut menu vao trong thanh search nua — nut 3 gach
        // phai la 1 khoi rieng ben phai thanh search (#topBarSplit). Block cu
        // keo menu vao trong search lam 2 khoi dinh nhau nhu anh user 09:22.
        // Dam bao nut trong search khong con absolute
        search.querySelectorAll('button').forEach(b=>{
          b.style.position = 'static';
          b.style.transform = 'none';
        });
      }catch(e){}
    }
    // Chay ngay + sau khi HTML load xong + theo doi DOM (vi HTML co the tao search bar muon)
    fixOnce();
    document.addEventListener('DOMContentLoaded', fixOnce);
    setTimeout(fixOnce, 500);
    setTimeout(fixOnce, 1500);
    setTimeout(fixOnce, 3000);
    try{
      const obs = new MutationObserver(()=>{ fixOnce(); });
      obs.observe(document.body, { childList:true, subtree:true });
      setTimeout(()=>obs.disconnect(), 8000);
    }catch(e){}
    window.fixTopBarOverlap = fixOnce;
  })();

  // ---- 2. Tao DOM Google Nav ----
  function ensureGoogleNavUI(){
    if(!document.getElementById('gNavTopBanner')){
      const top = document.createElement('div');
      top.id = 'gNavTopBanner';
      top.innerHTML = '<div id="gNavTopArrow">↑</div><div id="gNavTopMain"><div id="gNavTopDist">Đi thẳng</div><div id="gNavTopInstr">Đi về hướng Tây</div></div><button id="gNavTopEndTripBtn" title="Kết thúc chuyến đi">■ Kết thúc</button>';
      document.body.appendChild(top);
    }
    if(!document.getElementById('gNavNextBanner')){
      const nxt = document.createElement('div');
      nxt.id = 'gNavNextBanner';
      nxt.innerHTML = '<span>Sau đó</span><span class="next-arrow">→</span>';
      document.body.appendChild(nxt);
    }
    if(!document.getElementById('gNavBottomSheet')){
      const bot = document.createElement('div');
      bot.id = 'gNavBottomSheet';
      bot.innerHTML = '<div id="gNavBottomHandle"></div><div id="gNavBottomRow"><button id="gNavExitBtn" title="Thu bottom sheet"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3c4043" stroke-width="2.2" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg></button><div id="gNavBottomInfo"><div id="gNavRemainTime">3 phút</div><div id="gNavRemainMeta">900 m • 7:11</div></div><button id="gNavLayerBtn" title="Lớp bản đồ"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1a73e8" stroke-width="2" stroke-linejoin="round"><path d="M12 3 L21 8 L12 13 L3 8 Z"/><path d="M3 11 L12 16 L21 11"/><path d="M3 15 L12 20 L21 15"/></svg></button></div>';
      document.body.appendChild(bot);
      // X: chi THU bottom sheet xuong, KHONG thoat chi duong
      document.getElementById('gNavExitBtn').onclick = ()=>{
        try{ collapseGoogleBottomSheet(); }catch(e){}
      };
      document.getElementById('gNavLayerBtn').onclick = (e)=>{
        try{
          e.stopPropagation();
          // Mo menu Lop ban do goc (neu co), khong thi doi kieu map truc tiep
          if(typeof window.toggleLayerMenu === 'function'){ window.toggleLayerMenu(); return; }
          const oldBtn = document.getElementById('btnLayerMenu');
          if(oldBtn){ oldBtn.click(); return; }
          if(typeof window.changeLayer === 'function'){
            // fallback: xoay vong 3 kieu: mac dinh -> ve tinh -> giao thong
            const cur = (window._gNavLayerIdx || 0) + 1;
            window._gNavLayerIdx = cur % 3;
            const types = ['trackasia-maplibre', 'satellite', 'trackasia'];
            window.changeLayer(types[window._gNavLayerIdx], null);
          }
        }catch(err){ console.warn('Layer btn loi', err); }
      };
      // Da bo nut Ket thuc - chi dung nut X de thoat
    }
    if(!document.getElementById('gNavRightControls')){
      const rc = document.createElement('div');
      rc.id = 'gNavRightControls';
      rc.innerHTML = '<button class="gNavRoundBtn" id="gNavCompassBtn" title="La bàn"><span class="compass-arrow"><svg width="26" height="26" viewBox="0 0 24 24" fill="none"><path d="M12 2 L15.5 12 L12 22 L8.5 12 Z" fill="#ea4335"/><path d="M12 22 L15.5 12 L8.5 12 Z" fill="#9aa0a6"/></svg></span></button><button class="gNavRoundBtn" id="gNavVoiceBtn" title="Âm thanh"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3c4043" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 L6 9 H3 v6 h3 l5 4 Z" fill="#3c4043" stroke="none"/><path d="M15.5 8.5 a5 5 0 0 1 0 7"/><path d="M18.5 5.5 a9 9 0 0 1 0 13"/></svg></button><button class="gNavRoundBtn" id="gNavPoiWarnBtn" title="POI cảnh báo"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 L22 20 H2 Z" fill="#fef3c7"/><line x1="12" y1="10" x2="12" y2="14"/><circle cx="12" cy="17" r="1" fill="#ea580c" stroke="none"/></svg></button><button class="gNavRoundBtn" id="gNavPoiPublicBtn" title="POI công cộng"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 a6 6 0 0 1 6 6 c0 5 -6 10 -6 10 S6 13 6 8 a6 6 0 0 1 6-6 Z" fill="#d1fae5"/><circle cx="12" cy="8" r="2.2"/></svg></button>';
      document.body.appendChild(rc);
      document.getElementById('gNavCompassBtn').onclick = ()=>{
        try{ if(typeof window.recenterToRouteView === 'function') window.recenterToRouteView(); else { navFollowMode = 'first-person'; if(lastUserPos) updateNavCamera(lastUserPos, lastUserPos.heading || 0); hideRecenterBtn(); } }catch(e){}
      };
      
      document.getElementById('gNavVoiceBtn').onclick = (e)=>{
        try{
          const btn = e.currentTarget;
          voiceEnabled = !voiceEnabled;
          btn.innerHTML = voiceEnabled
            ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3c4043" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 L6 9 H3 v6 h3 l5 4 Z" fill="#3c4043" stroke="none"/><path d="M15.5 8.5 a5 5 0 0 1 0 7"/><path d="M18.5 5.5 a9 9 0 0 1 0 13"/></svg>'
            : '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#9aa0a6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 L6 9 H3 v6 h3 l5 4 Z" fill="#9aa0a6" stroke="none"/><line x1="16" y1="9" x2="22" y2="15"/><line x1="22" y1="9" x2="16" y2="15"/></svg>';
          btn.style.opacity = voiceEnabled ? '1' : '0.6';
        }catch(err){}
      };
      // POI canh bao: mo modal Bao cao (canh bao toc do, cam, chan duong...)
      try{ const wb = document.getElementById('gNavPoiWarnBtn'); if(wb) wb.onclick = ()=>{ try{ if(typeof window.openReportMenu === 'function') window.openReportMenu(); else if(typeof showCustomToast === 'function') showCustomToast('Mở báo cáo cảnh báo', 'info'); }catch(e){} }; }catch(e){}
      // POI cong cong: mo sheet Them dia diem moi tai vi tri hien tai
      try{ const pb = document.getElementById('gNavPoiPublicBtn'); if(pb) pb.onclick = ()=>{ try{ let la=0, ln=0; if(typeof lastUserPos !== 'undefined' && lastUserPos){ la = lastUserPos.lat; ln = lastUserPos.lng; } else if(map){ const c = map.getCenter(); la = c.lat; ln = c.lng; } if(typeof window.openPoiSheet === 'function') window.openPoiSheet(la, ln, 'Vị trí hiện tại'); }catch(e){} }; }catch(e){}
    }
    if(!document.getElementById('gNavRecenterBtn')){
      const rb = document.createElement('button');
      rb.id = 'gNavRecenterBtn';
      rb.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F766E" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.6" fill="#0F766E" stroke="none"/><path d="M12 1 v3 M12 20 v3 M1 12 h3 M20 12 h3"/></svg><span>Về giữa</span>';
      rb.onclick = ()=>{
        try{ if(typeof window.recenterToRouteView === 'function') window.recenterToRouteView(); else { navFollowMode = 'first-person'; if(lastUserPos) updateNavCamera(lastUserPos, lastUserPos.heading || 0); hideRecenterBtn(); } }catch(e){}
      };
      document.body.appendChild(rb);
    }
    // Luon dam bao nut mui ten + nut Ket thuc co mat (ca khi DOM da co tu truoc)
    try{ ensureBottomExpandBtn(); }catch(e){}
    try{ ensureTopEndTripBtn(); }catch(e){}
    try{ patchExistingGoogleNav(); }catch(e){}
  }
  function showGoogleNavUI(){ ensureGoogleNavUI(); try{ patchExistingGoogleNav(); }catch(e){} try{ bindBottomSheetDrag(); }catch(e){} ['gNavTopBanner','gNavNextBanner','gNavBottomSheet','gNavRightControls'].forEach(id=>{ const el=document.getElementById(id); if(el) el.classList.add('show'); }); try{ const bot=document.getElementById('gNavBottomSheet'); if(bot) bot.classList.remove('collapsed'); const exp=document.getElementById('gNavBottomExpandBtn'); if(exp) exp.classList.remove('show'); const rc=document.getElementById('gNavRightControls'); if(rc) rc.style.bottom=''; }catch(e){} }
  function hideGoogleNavUI(){ ['gNavTopBanner','gNavNextBanner','gNavBottomSheet','gNavRightControls','gNavRecenterBtn','gNavBottomExpandBtn'].forEach(id=>{ const el=document.getElementById(id); if(el) el.classList.remove('show'); }); try{ const bot=document.getElementById('gNavBottomSheet'); if(bot) bot.classList.remove('collapsed'); const rc=document.getElementById('gNavRightControls'); if(rc) rc.style.bottom=''; }catch(e){} }
  function showRecenterBtn(){ const el=document.getElementById('gNavRecenterBtn'); if(el) el.classList.add('show'); }
  function hideRecenterBtn(){ const el=document.getElementById('gNavRecenterBtn'); if(el) el.classList.remove('show'); }
  // --- Bottom sheet MOBILE: keo vuot de thu / mo ---
  function bindBottomSheetDrag(){
    const bot = document.getElementById('gNavBottomSheet');
    if(!bot || bot._dragBound) return;
    bot._dragBound = true;
    let startY = 0, curY = 0, dragging = false, _gnRaf = 0, _gnDy = 0;
    const onStart = (e)=>{ const y = e.touches ? e.touches[0].clientY : e.clientY; startY = y; curY = y; dragging = true; bot.style.transition = 'none'; };
    const onMove = (e)=>{ if(!dragging) return; const y = e.touches ? e.touches[0].clientY : e.clientY; curY = y; _gnDy = Math.max(0, y - startY); if (_gnRaf) return; _gnRaf = requestAnimationFrame(()=>{ _gnRaf = 0; bot.style.transform = 'translateY(' + _gnDy + 'px)'; }); };
    const onEnd = ()=>{ if(!dragging) return; dragging = false; if (_gnRaf) { cancelAnimationFrame(_gnRaf); _gnRaf = 0; } bot.style.transition = ''; bot.style.transform = ''; const dy = curY - startY; if(dy > 60) collapseGoogleBottomSheet(); else expandGoogleBottomSheet(); };
    const handle = document.getElementById('gNavBottomHandle');
    const target = handle || bot;
    target.addEventListener('touchstart', onStart, { passive:true });
    target.addEventListener('touchmove', onMove, { passive:true });
    target.addEventListener('touchend', onEnd);
    if(handle) handle.addEventListener('click', ()=>{ const isCollapsed = bot.classList.contains('collapsed'); if(isCollapsed) expandGoogleBottomSheet(); else collapseGoogleBottomSheet(); });
  }
  // --- Bottom sheet: X thu xuong / mui ten keo len ---
  function collapseGoogleBottomSheet(){
    const bot = document.getElementById('gNavBottomSheet');
    if(bot) bot.classList.add('collapsed');
    const exp = document.getElementById('gNavBottomExpandBtn');
    if(exp) exp.classList.add('show');
    // Khi thu bottom sheet thi day RightControls xuong thap hon 1 chut cho khoi trong
    try{ const rc = document.getElementById('gNavRightControls'); if(rc) rc.style.bottom = 'calc(88px + env(safe-area-inset-bottom, 0px))'; }catch(e){}
  }
  function expandGoogleBottomSheet(){
    const bot = document.getElementById('gNavBottomSheet');
    if(bot) bot.classList.remove('collapsed');
    const exp = document.getElementById('gNavBottomExpandBtn');
    if(exp) exp.classList.remove('show');
    try{ const rc = document.getElementById('gNavRightControls'); if(rc) rc.style.bottom = ''; }catch(e){}
  }
  window.collapseGoogleBottomSheet = collapseGoogleBottomSheet;
  window.expandGoogleBottomSheet = expandGoogleBottomSheet;
  // Tao nut mui ten mo lai bottom sheet (chi tao 1 lan)
  function ensureBottomExpandBtn(){
    if(document.getElementById('gNavBottomExpandBtn')) return;
    const b = document.createElement('button');
    b.id = 'gNavBottomExpandBtn';
    b.title = 'Mở lại bottom sheet';
    b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3c4043" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 15 12 9 18 15"/></svg>';
    b.onclick = ()=>{ expandGoogleBottomSheet(); };
    document.body.appendChild(b);
  }
  // Gan nut Ket thuc tren banner xanh (ca DOM moi lan DOM cu da co tu truoc)
  function ensureTopEndTripBtn(){
    const btn = document.getElementById('gNavTopEndTripBtn');
    if(!btn){
      const top = document.getElementById('gNavTopBanner');
      if(top){
        const b = document.createElement('button');
        b.id = 'gNavTopEndTripBtn';
        b.title = 'Kết thúc chuyến đi';
        b.textContent = '■ Kết thúc';
        top.appendChild(b);
      }
    }
    const b2 = document.getElementById('gNavTopEndTripBtn');
    if(b2 && !b2._wired){
      b2._wired = true;
      b2.onclick = (e)=>{ try{ e.stopPropagation(); if(typeof window.openEndTripModal === 'function') window.openEndTripModal(); }catch(err){} };
    }
  }
  // Patch X cu neu DOM da co tu ban truoc (ensureGoogleNavUI khong tao lai)
  function patchExistingGoogleNav(){
    try{
      const bot0 = document.getElementById('gNavBottomSheet');
      if(bot0 && !document.getElementById('gNavBottomHandle')){
        const h = document.createElement('div'); h.id = 'gNavBottomHandle'; bot0.insertBefore(h, bot0.firstChild);
      }
      try{ bindBottomSheetDrag(); }catch(e){}
      const x = document.getElementById('gNavExitBtn');
      if(x && !x._wiredCollapse){ x._wiredCollapse = true; x.title = 'Thu bottom sheet'; x.onclick = ()=>{ collapseGoogleBottomSheet(); }; }
    }catch(e){}
    ensureBottomExpandBtn();
    ensureTopEndTripBtn();
  }
  ensureGoogleNavUI();

  // ---- 3. Helpers: mui ten + format kieu Google ----
  function gArrowFor(maneuver){
    if(!maneuver) return '↑';
    const type = (maneuver.type || '').toLowerCase();
    const mod = (maneuver.modifier || '').toLowerCase();
    const instr = (maneuver.instruction || '').toLowerCase();
    // Den noi
    if(type.includes('arrive') || instr.includes('đến') || instr.includes('arrive') || instr.includes('destination')) return '⚑';
    // Quay dau / di lui - uturn phai check TRUOC left/right vi 'uturn right' chua 'right'
    if(mod.includes('uturn') || type.includes('uturn') || instr.includes('quay đầu') || instr.includes('u-turn') || instr.includes('u turn')) return mod.includes('left') ? '↩' : '↪';
    if(instr.includes('lùi') || instr.includes('reverse')) return '↓';
    if(type.includes('roundabout') || instr.includes('vòng xuyến') || instr.includes('roundabout')) return '↻';
    // Re nhe / ngoat
    if(mod.includes('slight left') || instr.includes('chếch sang trái')) return '↰';
    if(mod.includes('slight right') || instr.includes('chếch sang phải')) return '↱';
    if(mod.includes('sharp left') || instr.includes('ngoặt sang trái')) return '⬅';
    if(mod.includes('sharp right') || instr.includes('ngoặt sang phải')) return '➡';
    // Giu lan
    if(instr.includes('bám bên trái') || mod.includes('keep left')) return '↖';
    if(instr.includes('bám bên phải') || mod.includes('keep right')) return '↗';
    // Re trai / phai
    if(mod.includes('left') || type.includes('left') || instr.includes('rẽ trái')) return '←';
    if(mod.includes('right') || type.includes('right') || instr.includes('rẽ phải')) return '→';
    // Di thang / tiep tuc
    if(type.includes('continue') || type.includes('straight') || type.includes('depart') || instr.includes('đi thẳng') || instr.includes('tiếp tục')) return '↑';
    if(type.includes('turn') || type.includes('fork') || type.includes('merge') || type.includes('on ramp') || type.includes('off ramp')) return mod.includes('left') ? '←' : (mod.includes('right') ? '→' : '↑');
    return '↑';
  }
  // Text cho banner 'Sau do ...' - ghi bang chu: re trai / re phai / di thang / quay dau / di lui
  function gManeuverText(maneuver){
    // Nhãn ngắn cũng lấy từ dictionary.js
    try{
      if(typeof window !== 'undefined' && window.DRIVEKIT_DICT && typeof window.DRIVEKIT_DICT.maneuverShort === 'function'){
        return window.DRIVEKIT_DICT.maneuverShort(maneuver);
      }
    }catch(e){}
    if(!maneuver) return 'đi thẳng';
    const type = (maneuver.type || '').toLowerCase();
    const mod = (maneuver.modifier || '').toLowerCase();
    const instr = (maneuver.instruction || '').toLowerCase();
    if(type.includes('arrive') || instr.includes('đến') || instr.includes('arrive')) return 'đến nơi';
    if(mod.includes('uturn') || type.includes('uturn') || instr.includes('quay đầu') || instr.includes('u-turn')) return 'quay đầu';
    if(type.includes('depart') || type.includes('leave') || instr.includes('leave')) return 'xuất phát';
    return 'đi thẳng';
  }
  function gFormatDist(m){
    if(!isFinite(m)) return '--';
    if(m < 1000) return Math.round(m) + ' m';
    return (m/1000).toFixed(1).replace('.', ',') + ' km';
  }
  function gFormatETA(sec){
    try{ const d = new Date(Date.now() + (sec||0)*1000); return d.getHours() + ':' + String(d.getMinutes()).padStart(2,'0'); }catch(e){ return '--:--'; }
  }

  // ---- 4. Cap nhat banner tren + bottom sheet kieu Google ----
  function updateGoogleNavBanner(){
    try{
      if(!voiceRouteSteps || !voiceRouteSteps.length) return;
      let next = null, nextNext = null;
      for(let i=Math.max(0, voiceStepIndex); i<voiceRouteSteps.length; i++){
        const s = voiceRouteSteps[i];
        if(s && s.maneuver && s.maneuver.location){ if(!next) next = s; else { nextNext = s; break; } }
      }
      if(!next) return;
      // Khoang cach toi cho re
      let distToTurn = Infinity;
      try{ if(lastUserPos) distToTurn = calcDist(lastUserPos.lat, lastUserPos.lng, next.maneuver.location[1], next.maneuver.location[0]); }catch(e){}
      const arrowEl = document.getElementById('gNavTopArrow');
      if(arrowEl) arrowEl.textContent = gArrowFor(next.maneuver);
      const distEl = document.getElementById('gNavTopDist');
      if(distEl) distEl.textContent = isFinite(distToTurn) ? gFormatDist(distToTurn) : '';
      const instrEl = document.getElementById('gNavTopInstr');
      if(instrEl){
        let txt = next.maneuver.instruction || 'Tiếp tục di chuyển';
        try{ if(typeof translateFallback === 'function') txt = translateFallback(txt); }catch(e){}
        // Google viet gon: "về hướng Hẻm 134..." thay vi "Rẽ trái vào..."
        instrEl.textContent = txt;
      }
      // Banner Sau do
      const nextBanner = document.getElementById('gNavNextBanner');
      if(nextBanner){
        if(nextNext){
          nextBanner.innerHTML = '<span>Sau đó ' + gManeuverText(nextNext.maneuver) + '</span><span class="next-arrow">' + gArrowFor(nextNext.maneuver) + '</span>';
          nextBanner.classList.add('show');
        } else {
          nextBanner.classList.remove('show');
        }
      }
    }catch(e){}
  }
  function updateGoogleBottomSheet(remainDist, remainSec){
    try{
      const timeEl = document.getElementById('gNavRemainTime');
      if(timeEl){
        const mins = Math.max(1, Math.round((remainSec||0)/60));
        timeEl.textContent = mins + ' phút';
      }
      const metaEl = document.getElementById('gNavRemainMeta');
      if(metaEl) metaEl.textContent = gFormatDist(remainDist) + ' • ' + gFormatETA(remainSec);
    }catch(e){}
  }
  // Ghi de updateNextManeuverHUD + updateRemainingHUD de cap nhat ca Google HUD
  try{
    const _origNext = updateNextManeuverHUD;
    updateNextManeuverHUD = function(lat, lng){
      const r = _origNext.apply(this, arguments);
      if(document.body.classList.contains('google-nav')) updateGoogleNavBanner();
      return r;
    };
  }catch(e){}
  try{
    const _origRemain = updateRemainingHUD;
    updateRemainingHUD = function(){
      const r = _origRemain.apply(this, arguments);
      try{
        if(document.body.classList.contains('google-nav') && lastUserPos && currentRouteCoords && currentRouteCoords.length){
          let remainDist = calcDist(lastUserPos.lat, lastUserPos.lng, currentRouteCoords[0][0], currentRouteCoords[0][1]);
          for(let i=0;i<currentRouteCoords.length-1;i++) remainDist += calcDist(currentRouteCoords[i][0], currentRouteCoords[i][1], currentRouteCoords[i+1][0], currentRouteCoords[i+1][1]);
          let speed = (typeof smoothedSpeed !== 'undefined' ? smoothedSpeed*3.6 : 0);
          if(speed < 10){
            const td = (currentRouteData && currentRouteData.distance) || 1;
            const tu = (currentRouteData && currentRouteData.duration) || 1;
            speed = (td/1000) / (tu/3600); if(speed < 10) speed = 30;
          }
          const remainSec = remainDist / (speed/3.6);
          updateGoogleBottomSheet(remainDist, remainSec);
          updateGoogleNavBanner();
        }
      }catch(err){}
      return r;
    };
  }catch(e){}

  // ---- 5. Camera kieu Google: nghieng 55, dau huong len, user o 1/3 duoi ----
  // Helper: bearing cua duong xanh phia truoc (thay vi heading GPS bi lech ngang)
  function getRouteBearingAhead(pos){
    try{
      if(!currentRouteCoords || currentRouteCoords.length < 2) return null;
      // Tim diem gan nhat tren duong xanh
      let bestIdx = (typeof lastSnapIndex === 'number' ? lastSnapIndex : 0), bestD = Infinity;
      const s = Math.max(0, bestIdx - 5), e = Math.min(currentRouteCoords.length - 1, bestIdx + 60);
      for(let i=s;i<=e;i++){
        const d = calcDist(pos.lat, pos.lng, currentRouteCoords[i][0], currentRouteCoords[i][1]);
        if(d < bestD){ bestD = d; bestIdx = i; }
      }
      // [FIX v9 - video] Bearing cua doan NGAY DUOI CHAN (snap -> snap+1), khong lay +80m
      // Vi +80m nhay qua cua 90 do -> bearing cheo 45 do nhu video. Doan ngay duoi chan moi lam duong xanh thang dung.
      let aheadIdx = Math.min(bestIdx + 1, currentRouteCoords.length - 1);
      // Neu doan nay qua ngan (<8m, do Valhalla chia nho), moi lay them toi 30m, khong lay 80m
      let acc = calcDist(currentRouteCoords[bestIdx][0], currentRouteCoords[bestIdx][1], currentRouteCoords[aheadIdx][0], currentRouteCoords[aheadIdx][1]);
      while(aheadIdx < currentRouteCoords.length - 1 && acc < 8){
        aheadIdx++;
        acc += calcDist(currentRouteCoords[aheadIdx-1][0], currentRouteCoords[aheadIdx-1][1], currentRouteCoords[aheadIdx][0], currentRouteCoords[aheadIdx][1]);
        if(acc >= 30) break;
      }
      if(aheadIdx === bestIdx) return null;
      // [FIX Claude] Bearing tu doan da SNAP (lastSnapIndex -> +80m), khong tu GPS tho (GPS lech -> nhin ngang)
      const _curPt = currentRouteCoords[bestIdx]; // [lat, lng]
      const _aheadPt = currentRouteCoords[aheadIdx];
      const lat1 = _curPt[0] * Math.PI/180, lat2 = _aheadPt[0] * Math.PI/180;
      const dLng = (_aheadPt[1] - _curPt[1]) * Math.PI/180;
      const y = Math.sin(dLng) * Math.cos(lat2);
      const x = Math.cos(lat1)*Math.sin(lat2) - Math.sin(lat1)*Math.cos(lat2)*Math.cos(dLng);
      let br = Math.atan2(y, x) * 180/Math.PI;
      return (br + 360) % 360;
    }catch(e){ return null; }
  }
  window.getRouteBearingAhead = getRouteBearingAhead;
  // Ham Ve giua: tra ve GPS + nhin DOC duong xanh (khong nhin ngang mui ten)
  window.recenterToRouteView = function(){
    try{
      navFollowMode = 'first-person';
      _isUserDraggingMap = false;
      if(map) map.stop();
      if(lastUserPos){
        const rb = getRouteBearingAhead(lastUserPos);
        const useBearing = (rb !== null && rb !== undefined) ? rb : (lastUserPos.heading || 0);
        const isMobile = window.innerWidth <= 640;
        const off = isMobile ? [0, window.innerHeight * 0.16] : [0, 110];
        var _sp2=null; try{ _sp2=dkSnapPointOnRoute(lastUserPos.lat, lastUserPos.lng, dkSnapGate()); }catch(e){}
        map.easeTo({ center:[_sp2?_sp2.lng:lastUserPos.lng, _sp2?_sp2.lat:lastUserPos.lat], bearing: useBearing, pitch:0, zoom: Math.max(map.getZoom(), 17.5), offset: [0, 0], duration:500, essential:true });
        const comp2 = document.querySelector('#gNavCompassBtn .compass-arrow');
        if(comp2) comp2.style.transform = 'rotate(' + (-useBearing) + 'deg)';
      }
      if(typeof hideRecenterBtn === 'function') hideRecenterBtn();
    }catch(e){}
  };
  try{
    updateNavCamera = function(pos, heading){
      if(!isNavigating || navFollowMode !== 'first-person' || !map) return;
      try{
        if(_isUserDraggingMap) return;
        const nowC2 = Date.now();
        if(nowC2 - _lastCamAt < 350) return;
        // [FIX] Bearing = huong duong xanh phia truoc, khong dung heading GPS (hay bi lech ngang khi dung yen / GPS nhieu)
        const routeBr = getRouteBearingAhead(pos);
        const useBearing = (routeBr !== null && routeBr !== undefined) ? routeBr : (heading || 0);
        try{
          const cc = map.getCenter();
          const dd = calcDist(cc.lat, cc.lng, pos.lat, pos.lng);
          const bd = Math.abs(((map.getBearing()||0) - useBearing + 540) % 360 - 180);
          if(dd < 15 && bd < 12 && map.getPitch() > 40) return;
        }catch(e){}
        _lastCamAt = nowC2;
        const isMobile2 = window.innerWidth <= 640;
        const off2 = isMobile2 ? [0, window.innerHeight * 0.16] : [0, 110];
        map.easeTo({ center:[pos.lng, pos.lat], bearing: useBearing, pitch:0, zoom: Math.max(map.getZoom(), 17.5), offset: [0, 0], duration:350, essential:false });
        const comp = document.querySelector('#gNavCompassBtn .compass-arrow');
        if(comp) comp.style.transform = 'rotate(' + (-useBearing) + 'deg)';
      }catch(e){}
    };
  }catch(e){ /* patch warn removed */; }
  // [FIX] Xoay tu do: keo / xoay / nghien map -> chuyen sang free, khong giat camera lai. Chi khi bam Ve giua moi quay ve doc duong.
  try{
    if(map){
      const toFree = ()=>{ if(isNavigating){ navFollowMode = 'free'; if(typeof showRecenterBtn === 'function') showRecenterBtn(); } };
      map.on('rotatestart', toFree);
      map.on('pitchstart', toFree);
      map.on('dragstart', toFree);
    }
  }catch(e){}

  // [FIX 2026-11-25] Xoay mui ten xanh de dau mui luon huong theo duong xanh TREN MAN HINH (goc = bearing duong - bearing map)
  function rotateGoogleUserArrow(pos, heading){
    try{
      if(!userMarker || !map) return;
      const _el = userMarker.getElement();
      const inner = _el && _el.querySelector('.user-marker-inner');
      if(!inner) return;
      let br = null;
      try{ if(typeof getRouteBearingAhead === 'function' && pos) br = getRouteBearingAhead(pos); }catch(e){}
      const h = (br !== null && br !== undefined) ? br : (heading || (pos && pos.heading) || 0);
      let rot = dkArrowRot(h); // [PATCH9] mot cong thuc duy nhat
      inner.style.transform = 'rotate(' + rot + 'deg)';
    }catch(e){}
  }
  // ---- 6. User kieu Google: MUI TEN XANH (spec 2026-11-25), khong phai cham ----
  try{
    const _origUserMarkerGoogle = updateUserMarkerOnMap;
    updateUserMarkerOnMap = function(pos, heading){
      const isGoogle = document.body.classList.contains('google-nav');
      if(!isGoogle) return _origUserMarkerGoogle(pos, heading);
      // Google mode: cham xanh duong (snap len duong xanh khi trong 40m)
      let _spG=null; try{ _spG=dkSnapPointOnRoute(pos.lat, pos.lng, dkSnapGate()); }catch(e){}
      const lngLat = _spG?[_spG.lng, _spG.lat]:[pos.lng, pos.lat];
      if(!userMarker){
        const el = document.createElement('div');
        el.style.cssText = 'width:32px;height:32px;display:flex;align-items:center;justify-content:center;';
        el.innerHTML = '<svg class="user-marker-inner" style="transform: rotate(0deg); width: 24px; height: 24px;" viewBox="0 0 24 24"><path d="M12 2L22 20L12 16L2 20L12 2Z" fill="#10b981" stroke="white" stroke-width="2" stroke-linejoin="round"/></svg>';
        userMarker = new maplibregl.Marker({ element: el, anchor:'center' }).setLngLat(lngLat).addTo(map);
      } else {
        userMarker.setLngLat(lngLat);
        // Doi inner thanh cham xanh neu dang la mui ten cu
        const wrap = userMarker.getElement();
        if(wrap && !wrap.querySelector('.user-marker-inner')){
          wrap.className = '';
          wrap.style.cssText = 'width:32px;height:32px;display:flex;align-items:center;justify-content:center;';
          wrap.innerHTML = '<svg class="user-marker-inner" style="transform: rotate(0deg); width: 24px; height: 24px;" viewBox="0 0 24 24"><path d="M12 2L22 20L12 16L2 20L12 2Z" fill="#10b981" stroke="white" stroke-width="2" stroke-linejoin="round"/></svg>';
        }
      }
      try{ rotateGoogleUserArrow(pos, heading); }catch(e){}
      // Vong tron accuracy: nho, xanh duong, cap 30m khi dan duong (khong de vong xanh to nhu anh 1)
      try{
        const acc = Math.min(pos.accuracy || 10, 30);
        gpsCircleGeoJSON = createCircleGeoJSON(pos.lng, pos.lat, acc);
        if(map.getSource('gps-circle-source')){
          map.getSource('gps-circle-source').setData(gpsCircleGeoJSON);
          // Doi mau vong tron sang xanh duong kieu Google
          try{
            if(map.getLayer('gps-circle-layer')) map.setPaintProperty('gps-circle-layer', 'fill-color', '#1a73e8');
            if(map.getLayer('gps-circle-layer')) map.setPaintProperty('gps-circle-layer', 'fill-opacity', 0.12);
            if(map.getLayer('gps-circle-outline')) map.setPaintProperty('gps-circle-outline', 'line-color', '#1a73e8');
          }catch(err){}
        }
      }catch(err){}
      // Camera theo kieu Google
      if(navFollowMode === 'first-person') updateNavCamera(pos, heading || 0);
    };
  }catch(e){ /* patch warn removed */; }
  // AnimateMarkerTo trong Google mode: cung dung cham xanh, khong xoay mui ten
  try{
    const _origAnimateGoogle = animateMarkerTo;
    animateMarkerTo = function(targetPos){
      if(!document.body.classList.contains('google-nav')) return _origAnimateGoogle(targetPos);
      // Google: snap dung tren duong xanh + xoay mui ten theo duong
      if(!userMarker){ updateUserMarkerOnMap(targetPos, targetPos.heading); return; }
      let snappedLat = targetPos.lat, snappedLng = targetPos.lng;
      if(currentRouteCoords && currentRouteCoords.length > 1 && lastSnapIndex < currentRouteCoords.length - 1){
        let minDist = Infinity, bestPoint = null;
        const startScan = Math.max(0, lastSnapIndex - 5);
        const endScan = Math.min(currentRouteCoords.length - 1, lastSnapIndex + 50);
        for(let i=startScan;i<endScan;i++){
          const pt = getClosestPointOnSegment({ lat: targetPos.lat, lng: targetPos.lng }, { lat: currentRouteCoords[i][0], lng: currentRouteCoords[i][1] }, { lat: currentRouteCoords[i+1][0], lng: currentRouteCoords[i+1][1] });
          const d = calcDist(targetPos.lat, targetPos.lng, pt.lat, pt.lng);
          if(d < minDist){ minDist = d; bestPoint = pt; if(i > lastSnapIndex) lastSnapIndex = i; }
        }
        if(bestPoint && minDist < dkSnapGate()){ snappedLat = bestPoint.lat; snappedLng = bestPoint.lng; }
      }
      userMarker.setLngLat([snappedLng, snappedLat]);
      try{ rotateGoogleUserArrow(targetPos, targetPos.heading); }catch(e){}
      try{
        const acc = Math.min(targetPos.accuracy || 10, 30);
        gpsCircleGeoJSON = createCircleGeoJSON(snappedLng, snappedLat, acc);
        if(map.getSource('gps-circle-source')) map.getSource('gps-circle-source').setData(gpsCircleGeoJSON);
      }catch(e){}
    };
  }catch(e){ /* patch warn removed */; }

  // ---- 7. Duong xanh day + vien trang kieu Google ----
  try{
    const _origDrawGoogle = drawCurrentRoute;
    drawCurrentRoute = function(){
      const r = _origDrawGoogle.apply(this, arguments);
      try{
        if(!map || !document.body.classList.contains('google-nav')) return r;
        // Them lop vien trang duoi duong xanh + lam duong day hon
        if(map.getLayer('current-route-layer')){
          map.setPaintProperty('current-route-layer', 'line-width', 10);
          map.setPaintProperty('current-route-layer', 'line-color', '#1a73e8');
        }
        if(!map.getLayer('current-route-casing')){
          if(map.getSource('current-route-source')){
            map.addLayer({ id:'current-route-casing', type:'line', source:'current-route-source', layout:{ 'line-join':'round', 'line-cap':'round' }, paint:{ 'line-color':'#ffffff', 'line-width':14, 'line-opacity':0.9 } }, 'current-route-layer');
          }
        }
      }catch(e){}
      return r;
    };
  }catch(e){}

  // ---- 8. Bat / tat Google Nav ----
  function activateGoogleNav(){
    document.body.classList.add('google-nav');
    document.body.classList.add('navigating');
    isNavigating = true;
    navFollowMode = 'first-person';
    // [FIX] Google Nav KHONG xoa minimap - de no hien trong khung nho keo duoc, chi an panel cu
    try{
      const nc = document.getElementById('navControls'); if(nc) nc.style.display = 'none';
      // Dam bao minimap duoc boc vao khung nho keo duoc
      if(typeof window.wrapMinimapFrame === 'function') setTimeout(()=>window.wrapMinimapFrame(), 300);
    }catch(e){}
    // Xoa style an banner cu (V3) de khong anh huong banner moi
    try{ const hs = document.getElementById('hideTopTurnStyle'); if(hs) hs.remove(); }catch(e){}
    showGoogleNavUI();
    // [FIX] Recenter luon hien khi dang dan duong de user luon bam duoc ve GPS + doc duong, khong bi ket o goc tu do
    try{ const _rb = document.getElementById('gNavRecenterBtn'); if(_rb) _rb.classList.add('show'); }catch(e){}
    try{ _isUserDraggingMap=false; window._userFreed=false; }catch(e){}
    try{ if(typeof window.wxUpdateNavBar==='function') window.wxUpdateNavBar(true); }catch(e){}
    if(lastUserPos) updateNavCamera(lastUserPos, lastUserPos.heading || 0);
    else if(currentRouteCoords && currentRouteCoords.length){ try{ map.easeTo({ center:[currentRouteCoords[0][1], currentRouteCoords[0][0]], pitch:0, zoom:17.5, offset:[0,110], duration:700 }); }catch(e){} }
    try{ updateGoogleNavBanner(); updateRemainingHUD(); }catch(e){}
    // Khi user keo map thi hien nut Ve giua + dung follow
    try{
      if(map && !map._googleDragBound){
        map._googleDragBound = true;
        // [FIX] Bat cu thao tac tu do nao (keo, xoay 2 ngon, nghien, zoom) deu -> free, khong giat camera lai
        try{
          const _toFree = ()=>{ if(isNavigating){ navFollowMode = 'free'; const _rb2 = document.getElementById('gNavRecenterBtn'); if(_rb2) _rb2.classList.add('show'); } };
          map.on('rotatestart', _toFree);
          map.on('pitchstart', _toFree);
          /* [FIX Claude v8] Bo zoomstart - zoom khong can pha lock */
        }catch(e){}
        // Keo map -> danh dau dang keo, chuyen sang free de camera khong giat lai
  // (ca khi dang dan duong Google lan dan duong thuong)
  map.on('dragstart', ()=>{ _isUserDraggingMap = true; /* [FIX Claude] Bo map.stop() - chi dat co free, khong dung animation */ if(typeof isNavigating !== 'undefined' && isNavigating){ navFollowMode = 'free'; } if(document.body.classList.contains('google-nav')){ navFollowMode = 'free'; showRecenterBtn(); } });
  map.on('movestart', (e)=>{ if(e && e.originalEvent){ _isUserDraggingMap = true; } });
  map.on('touchstart', ()=>{ _isUserDraggingMap = true; });
  map.on('dragend', ()=>{ setTimeout(()=>{ _isUserDraggingMap = false; }, 600); });
  map.on('moveend', ()=>{ setTimeout(()=>{ _isUserDraggingMap = false; }, 600); });
  map.on('touchend', ()=>{ setTimeout(()=>{ _isUserDraggingMap = false; }, 600); });
        map.on('zoomstart', ()=>{ if(document.body.classList.contains('google-nav')){ /* giu follow khi zoom */ } });
      }
    }catch(e){}
  }
  function deactivateGoogleNav(){
    document.body.classList.remove('google-nav');
    document.body.classList.remove('navigating');
    isNavigating = false;
    // [FIX] Thoat han che do follow - de map khong bi giat lai ve goc dan duong
    try{ navFollowMode = 'free'; _isUserDraggingMap = false; }catch(e){}
    hideGoogleNavUI();
    // [FIX] Tra map ve 2D hoan toan: pitch 0, bearing 0 (Bac len tren), zoom ve muc binh thuong, giu center hien tai
    try{
      if(map){
        const c = map.getCenter();
        const curZ = map.getZoom();
        map.stop();
        map.easeTo({ center:[c.lng, c.lat], pitch:0, bearing:0, zoom: Math.min(curZ, 15), offset:[0,0], duration:600, essential:true });
      }
    }catch(e){}
    // [FIX] Tra lai nut binh thuong (FAB trai/phai) - updateUIState bi bo quen nen nut bien mat sau search / sau thoat tuyen
    try{ if(typeof updateUIState === 'function') updateUIState(); }catch(e){}
    try{
      // Ep hien lai cac FAB binh thuong neu updateUIState khong hien (do suggestionsBox con show)
      const sb = document.getElementById('suggestionsBox'); if(sb) sb.classList.remove('show');
      const ids = ['mainLocateBtn','mainDirBtn','btnLayerMenu','btnQuickPin','btnReport','btnRestStopFilter','btnNearbySearch'];
      ids.forEach(id=>{ const el=document.getElementById(id); if(el) el.style.display='flex'; });
      const searchBar = document.getElementById('searchBar'); if(searchBar) searchBar.classList.remove('hidden');
      const menuBtn = document.getElementById('mainMenuBtn'); if(menuBtn) menuBtn.classList.remove('hidden');
    }catch(e){}
    // Tra lai vong tron xanh la + duong cu
    try{
      if(map.getLayer('gps-circle-layer')) map.setPaintProperty('gps-circle-layer', 'fill-color', '#10b981');
      if(map.getLayer('current-route-casing')) map.removeLayer('current-route-casing');
    }catch(e){}
    // [v190] Xoá luôn đường xanh khi thoát dẫn đường: trước đây chỉ xoá viền
    // trắng, lớp đường chính còn lại nên sau khi kết thúc chuyến đi vẫn hiện.
    try{
      if(map && map.getLayer('current-route-layer')) map.removeLayer('current-route-layer');
      if(map && map.getSource('current-route-source')) map.removeSource('current-route-source');
    }catch(e){}
    if(whiteArrowMarker){ try{ whiteArrowMarker.remove(); }catch(e){} whiteArrowMarker = null; }
    if(whiteArrowAheadMarker){ try{ whiteArrowAheadMarker.remove(); }catch(e){} whiteArrowAheadMarker = null; }
  }
  // Ghi de cac ham bat dau dan duong cu
  try{
    const _origStartHUD = startNavigationHUD;
    startNavigationHUD = function(){
      const r = _origStartHUD.apply(this, arguments);
      activateGoogleNav();
      return r;
    };
  }catch(e){}
  try{
    autoFirstPerson = function(){
      if(!map) return;
      activateGoogleNav();
    };
  }catch(e){}
  try{
    window.startNavigationMode = function(){ activateGoogleNav(); setTimeout(()=>{ try{ updateWhiteTurnArrow(); }catch(e){} }, 500); };
    window.stopNavigationMode = function(){ deactivateGoogleNav(); };
  }catch(e){}
  // Theo doi body.navigating (app goc) -> tu bat Google Nav
  try{
    const _gObs = new MutationObserver((muts)=>{
      for(const m of muts){
        if(m.attributeName === 'class'){
          const isNav = document.body.classList.contains('navigating');
          if(isNav && !document.body.classList.contains('google-nav')) setTimeout(activateGoogleNav, 200);
          else if(!isNav && document.body.classList.contains('google-nav')) deactivateGoogleNav();
        }
      }
    });
    _gObs.observe(document.body, { attributes:true, attributeFilter:['class'] });
  }catch(e){}
  // Ghi de ensureNavMinimap de khong hien minimap trong Google mode
  try{
    ensureNavMinimap = function(){ if(document.body.classList.contains('google-nav')) return; };
    if(typeof ensureNavMinimapPassive !== 'undefined') ensureNavMinimapPassive = function(){ if(document.body.classList.contains('google-nav')) return; };
  }catch(e){}
})();


/* ============================================================
   [FIX 2026-11-21] MUI TEN TRANG TREN DUONG XANH - TRANG TINH, KHONG PHAI XANH NHAT
   - Loi cu: mui ten dung hinh doc (48x48), fill trang nhung opacity 0.95 + nam dung tai giao lo
     nen nhin bi xanh nhat do duong xanh phia duoi hien qua + bi de boi vien trang cua route
   - Fix kieu Google trong anh: mui ten NAM NGANG, BEO, nam TREN duong xanh, ngay SAU cho re
     fill #FFFFFF 100% (khong opacity), vien xanh dam #1A73E8, dau mui ten chi vao huong sau khi re
   ============================================================ */
(function(){
  // ---- 1. Mui ten trang moi: nam ngang, beo, trang tinh ----
  function makeWhiteArrowGoogleEl(w, h){
    const el = document.createElement('div');
    // Kich thuoc that: rong x cao, khong phai vuong - giong Google: dai, beo, nam tren duong
    el.style.cssText = 'width:'+w+'px;height:'+h+'px;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,0.35));line-height:0;';
    // SVG nam ngang, chi sang phai (bearing 90) mac dinh. Fill TRANG 100%, khong opacity, khong xanh nhat.
    el.innerHTML = '<svg width="'+w+'" height="'+h+'" viewBox="0 0 72 36" fill="none" xmlns="http://www.w3.org/2000/svg">'
      + '<path d="M3 12 L38 12 L38 4 L69 18 L38 32 L38 24 L3 24 Z" fill="#FFFFFF" stroke="#1A73E8" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>'
      + '</svg>';
    return el;
  }
  try{ makeWhiteArrowEl = function(size, opacity){ return makeWhiteArrowGoogleEl(size===44?84:60, size===44?42:30); }; }catch(e){}
  // Xoa mui ten cu de tao lai hinh moi
  try{ if(whiteArrowMarker){ whiteArrowMarker.remove(); whiteArrowMarker=null; } }catch(e){}
  try{ if(whiteArrowAheadMarker){ whiteArrowAheadMarker.remove(); whiteArrowAheadMarker=null; } }catch(e){}

  // ---- 2. Dat mui ten trang dung cho: ngay SAU cho re, nam tren duong xanh ----
  function updateWhiteTurnArrowFixed(){
    if(!map || !isNavigating) return;
    let nextStep = null;
    if(voiceRouteSteps && voiceRouteSteps.length){
      for(let i=voiceStepIndex; i<voiceRouteSteps.length; i++){
        const s = voiceRouteSteps[i];
        if(s && s.maneuver && s.maneuver.location){ nextStep = s; break; }
      }
    }
    if(!nextStep){
      if(whiteArrowMarker){ try{ whiteArrowMarker.remove(); }catch(e){} whiteArrowMarker=null; }
      return;
    }
    const loc = nextStep.maneuver.location;
    const turnLng = loc[0], turnLat = loc[1];
    // Tim doan route gan cho re nhat + huong sau khi re
    let bestIdx = 0, bestD = Infinity, arrowBearing = 0;
    try{
      if(currentRouteCoords){
        currentRouteCoords.forEach((c,i)=>{
          const d = (c[0]-turnLat)*(c[0]-turnLat) + (c[1]-turnLng)*(c[1]-turnLng);
          if(d<bestD){ bestD=d; bestIdx=i; }
        });
        if(currentRouteCoords[bestIdx+1]){
          const nxt = currentRouteCoords[bestIdx+1];
          arrowBearing = bearingBetween(turnLat, turnLng, nxt[0], nxt[1]);
        } else if(currentRouteCoords[bestIdx-1]){
          const prv = currentRouteCoords[bestIdx-1];
          arrowBearing = bearingBetween(prv[0], prv[1], turnLat, turnLng);
        }
      }
    }catch(e){}
    // Dich mui ten ve phia TRUOC cho re ~18m de no nam HAN tren doan sau khi re (nhu anh Google),
    // khong nam dung giua nga tu bi che boi duong ngang.
    let arrowLat = turnLat, arrowLng = turnLng;
    try{
      const R = 6371000, d = 18, br = arrowBearing*Math.PI/180;
      const lat1 = turnLat*Math.PI/180, lng1 = turnLng*Math.PI/180;
      const lat2 = Math.asin(Math.sin(lat1)*Math.cos(d/R) + Math.cos(lat1)*Math.sin(d/R)*Math.cos(br));
      const lng2 = lng1 + Math.atan2(Math.sin(br)*Math.sin(d/R)*Math.cos(lat1), Math.cos(d/R)-Math.sin(lat1)*Math.sin(lat2));
      arrowLat = lat2*180/Math.PI; arrowLng = lng2*180/Math.PI;
    }catch(e){}
    // Tao / cap nhat marker - hinh moi: 84x42, trang tinh
    if(!whiteArrowMarker){
      const el = makeWhiteArrowGoogleEl(84, 42);
      el.id = 'whiteTurnArrow';
      whiteArrowMarker = new maplibregl.Marker({ element: el, anchor:'center', rotationAlignment:'map' });
      whiteArrowMarker.addTo(map);
    } else {
      // Doi hinh cu thanh hinh moi neu van la hinh cu (48x48)
      const oldEl = whiteArrowMarker.getElement();
      if(oldEl && oldEl.offsetWidth === 44){
        const newEl = makeWhiteArrowGoogleEl(84, 42);
        newEl.id = 'whiteTurnArrow';
        // Giu nguyen marker, doi element ben trong
        oldEl.innerHTML = newEl.innerHTML;
        oldEl.style.cssText = newEl.style.cssText;
      }
    }
    whiteArrowMarker.setLngLat([arrowLng, arrowLat]);
    const el = whiteArrowMarker.getElement();
    if(el){
      const mapBearing = map.getBearing()||0;
      // SVG chi sang phai (90 do) -> xoay (bearing - 90 - mapBearing) de chi dung huong that
      el.style.transform = 'rotate('+(arrowBearing - 90 - mapBearing)+'deg)';
      el.style.opacity = '1';
    }
    // Mui ten thu 2: chay truoc user ~35m tren duong xanh, cung hinh trang beo
    if(lastUserPos && currentRouteCoords && currentRouteCoords.length){
      let bestIdx2 = 0, bestD2 = Infinity;
      currentRouteCoords.forEach((c,i)=>{
        const d = (c[0]-lastUserPos.lat)*(c[0]-lastUserPos.lat) + (c[1]-lastUserPos.lng)*(c[1]-lastUserPos.lng);
        if(d<bestD2){ bestD2=d; bestIdx2=i; }
      });
      const aheadIdx = Math.min(currentRouteCoords.length-1, bestIdx2+4);
      const ahead = currentRouteCoords[aheadIdx];
      const aheadNext = currentRouteCoords[Math.min(currentRouteCoords.length-1, aheadIdx+1)];
      if(ahead && aheadNext){
        const b = bearingBetween(ahead[0], ahead[1], aheadNext[0], aheadNext[1]);
        if(!whiteArrowAheadMarker){
          const el2 = makeWhiteArrowGoogleEl(60, 30);
          el2.id = 'whiteAheadArrow';
          whiteArrowAheadMarker = new maplibregl.Marker({ element: el2, anchor:'center', rotationAlignment:'map' });
          whiteArrowAheadMarker.addTo(map);
        }
        whiteArrowAheadMarker.setLngLat([ahead[1], ahead[0]]);
        const el2 = whiteArrowAheadMarker.getElement();
        if(el2){
          const mb = map.getBearing()||0;
          el2.style.transform = 'rotate('+(b - 90 - mb)+'deg)';
          el2.style.opacity = '1';
        }
      }
    }
  }
  try{ updateWhiteTurnArrow = updateWhiteTurnArrowFixed; }catch(e){}
  // Cap nhat ngay neu dang dan duong
  setTimeout(()=>{ try{ if(isNavigating) updateWhiteTurnArrowFixed(); }catch(e){} }, 600);
})();


/* ============================================================
   [FIX 2026-11-21] MUI TEN TRANG CONG THEO CHO RE - DUNG NHU TRONG VONG DO
   - Anh Google: mui ten TRANG nam tren duong xanh, DUOI nam tren duong vao (doc),
     DAU nam tren duong ra (ngang), cong theo goc re - khong phai mui ten thang.
   - Fix: Ve mui ten cong bang SVG theo goc re that (incoming -> outgoing),
     fill #FFFFFF 100%, vien #1A73E8, dat ngay tai cho re (tail o duong vao, head o duong ra)
   ============================================================ */
(function(){
  // [FIX 2026-11-25] CSS animation cho mui ten trang khi sap toi cho re (chi animate svg con, khong xung dot rotate cua marker)
  try{ if(!document.getElementById('waApproachCss')){ var _waCss=document.createElement('style'); _waCss.id='waApproachCss'; _waCss.textContent='#whiteTurnArrow.wa-approach svg{animation:waPulse .9s ease-in-out infinite}@keyframes waPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}'; document.head.appendChild(_waCss); } }catch(e){}
  // ---- 1. Ve mui ten cong theo goc re ----
  function makeBentWhiteArrowEl(turnAngleDeg){
    // turnAngle = outgoing - incoming, -180..180. 0 = thang, +90 = re phai, -90 = re trai
    let a = turnAngleDeg || 0;
    while(a > 180) a -= 360; while(a < -180) a += 360;
    const el = document.createElement('div');
    el.style.cssText = 'width:96px;height:96px;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,0.35));line-height:0;';
    // U-turn rieng: ve chu U
    if(Math.abs(a) > 150){
      el.innerHTML = '<svg width="96" height="96" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">'
        + '<path d="M38 92 L38 38 A12 12 0 0 1 62 38 L62 92" stroke="#1A73E8" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>'
        + '<path d="M38 92 L38 38 A12 12 0 0 1 62 38 L62 92" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>'
        + '<path d="M62 92 L50 78 L74 78 Z" fill="#FFFFFF" stroke="#1A73E8" stroke-width="2" stroke-linejoin="round"/>'
        + '</svg>';
      return el;
    }
    // Mui ten cong chung: tail (50,92) -> goc (50,50) -> head theo huong outgoing
    const rad = a * Math.PI / 180;
    const dx = Math.sin(rad); // huong outgoing: x
    const dy = -Math.cos(rad); // y (SVG y xuong duoi, up = -1)
    const endX = 50 + 32*dx;
    const endY = 50 + 32*dy;
    const tipX = endX + 14*dx;
    const tipY = endY + 14*dy;
    // Vuong goc voi huong outgoing de ve day mui ten
    const px = -dy, py = dx;
    const base1X = endX + 11*px, base1Y = endY + 11*py;
    const base2X = endX - 11*px, base2Y = endY - 11*py;
    const bodyD = 'M50 92 L50 50 L' + endX.toFixed(1) + ' ' + endY.toFixed(1);
    const headD = 'M' + tipX.toFixed(1) + ' ' + tipY.toFixed(1) + ' L' + base1X.toFixed(1) + ' ' + base1Y.toFixed(1) + ' L' + base2X.toFixed(1) + ' ' + base2Y.toFixed(1) + ' Z';
    el.innerHTML = '<svg width="96" height="96" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">'
      + '<path d="' + bodyD + '" stroke="#1A73E8" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="' + bodyD + '" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="' + headD + '" fill="#FFFFFF" stroke="#1A73E8" stroke-width="2" stroke-linejoin="round"/>'
      + '</svg>';
    return el;
  }
  function makeStraightWhiteArrowEl(w, h){
    const el = document.createElement('div');
    el.style.cssText = 'width:'+w+'px;height:'+h+'px;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,0.35));line-height:0;';
    el.innerHTML = '<svg width="'+w+'" height="'+h+'" viewBox="0 0 72 36" fill="none" xmlns="http://www.w3.org/2000/svg">'
      + '<path d="M3 12 L38 12 L38 4 L69 18 L38 32 L38 24 L3 24 Z" fill="#FFFFFF" stroke="#1A73E8" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>'
      + '</svg>';
    return el;
  }
  // [FIX] Bo fallback 90 do co dinh - khong dung goc co dinh nua, goc luon lay tu duong that
  try{ if(whiteArrowMarker){ whiteArrowMarker.remove(); whiteArrowMarker=null; } }catch(e){}
  try{ if(whiteArrowAheadMarker){ whiteArrowAheadMarker.remove(); whiteArrowAheadMarker=null; } }catch(e){}

  // ---- 2. Cap nhat mui ten cong tai cho re ----
  function updateWhiteTurnArrowBent(){
    if(!map || !isNavigating) return;
    let nextStep = null;
    if(voiceRouteSteps && voiceRouteSteps.length){
      for(let i=voiceStepIndex; i<voiceRouteSteps.length; i++){
        const s = voiceRouteSteps[i];
        if(s && s.maneuver && s.maneuver.location){ nextStep = s; break; }
      }
    }
    if(!nextStep){
      if(whiteArrowMarker){ try{ whiteArrowMarker.remove(); }catch(e){} whiteArrowMarker=null; }
      return;
    }
    const loc = nextStep.maneuver.location;
    const turnLng = loc[0], turnLat = loc[1];
    // Tim diem route gan cho re nhat + huong vao / huong ra
    let bestIdx = 0, bestD = Infinity;
    try{
      if(currentRouteCoords){
        currentRouteCoords.forEach((c,i)=>{
          const d = (c[0]-turnLat)*(c[0]-turnLat) + (c[1]-turnLng)*(c[1]-turnLng);
          if(d<bestD){ bestD=d; bestIdx=i; }
        });
      }
    }catch(e){}
    // [FIX] Tinh huong vao/ra theo DUONG THAT: lay diem cach cho re ~25m truoc/sau de ra goc duong that
    // Chu khong lay 1 diem ke ben (de bi nhieu) va khong dung goc co dinh
    let incomingBearing = 0, outgoingBearing = 0;
    function distM(lat1,lng1,lat2,lng2){
      const R=6371000, dLa=(lat2-lat1)*Math.PI/180, dLo=(lng2-lng1)*Math.PI/180;
      const a=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLo/2)*Math.sin(dLo/2);
      return 2*R*Math.asin(Math.sqrt(a));
    }
    function pointAtDist(startIdx, dir, targetM){
      // di doc route tu cho re theo huong dir (-1 = lui, +1 = toi) den khi du ~targetM
      let acc=0, idx=startIdx;
      while(idx+dir>=0 && idx+dir<currentRouteCoords.length){
        const cur=currentRouteCoords[idx], nxt=currentRouteCoords[idx+dir];
        acc += distM(cur[0],cur[1],nxt[0],nxt[1]);
        idx+=dir;
        if(acc>=targetM) break;
      }
      return currentRouteCoords[idx];
    }
    try{
      if(currentRouteCoords && currentRouteCoords.length){
        // Huong vao: tu diem cach cho re 25m phia truoc -> cho re
        const farIn = pointAtDist(bestIdx, -1, 25);
        if(farIn) incomingBearing = bearingBetween(farIn[0], farIn[1], turnLat, turnLng);
        // Huong ra: tu cho re -> diem cach cho re 25m phia sau
        const farOut = pointAtDist(bestIdx, 1, 25);
        if(farOut) outgoingBearing = bearingBetween(turnLat, turnLng, farOut[0], farOut[1]);
        if(!isFinite(incomingBearing)) incomingBearing = outgoingBearing;
        if(!isFinite(outgoingBearing)) outgoingBearing = incomingBearing;
      }
    }catch(e){}
    let turnAngle = outgoingBearing - incomingBearing;
    while(turnAngle > 180) turnAngle -= 360; while(turnAngle < -180) turnAngle += 360;
    // Tao mui ten cong - dat NGAY tai cho re, duoi o duong vao, dau o duong ra (nhu anh Google)
    if(!whiteArrowMarker){
      const el = makeBentWhiteArrowEl(turnAngle);
      el.id = 'whiteTurnArrow';
      whiteArrowMarker = new maplibregl.Marker({ element: el, anchor:'center', rotationAlignment:'map' });
      whiteArrowMarker.addTo(map);
      whiteArrowMarker._bentTurnAngle = turnAngle;
    } else {
      // Neu goc re doi (qua cho re moi) thi ve lai hinh cong moi
      if(Math.abs((whiteArrowMarker._bentTurnAngle||0) - turnAngle) > 2){ // duong lech 2 do la ve lai - khong dung goc co dinh
        const newEl = makeBentWhiteArrowEl(turnAngle);
        const oldEl = whiteArrowMarker.getElement();
        if(oldEl){ oldEl.innerHTML = newEl.innerHTML; oldEl.style.cssText = newEl.style.cssText; }
        whiteArrowMarker._bentTurnAngle = turnAngle;
      }
    }
    whiteArrowMarker.setLngLat([turnLng, turnLat]);
    const el = whiteArrowMarker.getElement();
    if(el){
      const mapBearing = map.getBearing()||0;
      // SVG ve san: huong vao = len tren (0 do). Xoay theo huong vao that.
      el.style.transform = 'rotate(' + (incomingBearing - mapBearing) + 'deg)';
      el.style.opacity = '1';
      try{
        const _dTurn = (typeof lastUserPos !== 'undefined' && lastUserPos) ? calcDist(lastUserPos.lat, lastUserPos.lng, turnLat, turnLng) : Infinity;
        if(el.classList){ if(_dTurn < 100) el.classList.add('wa-approach'); else el.classList.remove('wa-approach'); }
      }catch(e){}
    }
    // Mui ten thu 2: chay truoc user ~35m, mui ten thang trang (khong cong) de chi huong di
    if(lastUserPos && currentRouteCoords && currentRouteCoords.length){
      let bestIdx2 = 0, bestD2 = Infinity;
      currentRouteCoords.forEach((c,i)=>{
        const d = (c[0]-lastUserPos.lat)*(c[0]-lastUserPos.lat) + (c[1]-lastUserPos.lng)*(c[1]-lastUserPos.lng);
        if(d<bestD2){ bestD2=d; bestIdx2=i; }
      });
      const aheadIdx = Math.min(currentRouteCoords.length-1, bestIdx2+4);
      const ahead = currentRouteCoords[aheadIdx];
      const aheadNext = currentRouteCoords[Math.min(currentRouteCoords.length-1, aheadIdx+1)];
      if(ahead && aheadNext){
        const b = bearingBetween(ahead[0], ahead[1], aheadNext[0], aheadNext[1]);
        if(!whiteArrowAheadMarker){
          const el2 = makeStraightWhiteArrowEl(60, 30);
          el2.id = 'whiteAheadArrow';
          whiteArrowAheadMarker = new maplibregl.Marker({ element: el2, anchor:'center', rotationAlignment:'map' });
          whiteArrowAheadMarker.addTo(map);
        }
        whiteArrowAheadMarker.setLngLat([ahead[1], ahead[0]]);
        const el2 = whiteArrowAheadMarker.getElement();
        if(el2){
          const mb = map.getBearing()||0;
          el2.style.transform = 'rotate(' + (b - 90 - mb) + 'deg)';
          el2.style.opacity = '1';
        }
      }
    }
  }
  try{ updateWhiteTurnArrow = updateWhiteTurnArrowBent; }catch(e){}
  setTimeout(()=>{ try{ if(isNavigating) updateWhiteTurnArrowBent(); }catch(e){} }, 600);
})();


/* ============================================================
   [FIX 2026-11-22] NUT KET THUC CHUYEN DI + LUU TEN VO FIRESTORE (Google Nav)
   - Nut "Ket thuc chuyen di" noi tren bottom sheet, chi hien khi dang dan duong Google
   - Bam -> mo modal hoi: Luu chuyen hay khong? Neu Luu -> cho dat ten -> luu vao Firestore
     users/{uid}/savedRoutes (co field name). Neu Khong luu -> chi ket thuc.
   - Neu chua dang nhap: luu tam vao localStorage drivekit_saved_trips.
   - Ghi de openEndTripModal / endTrip cu de modal cu (neu co) cung dung modal moi co o ten.
   ============================================================ */
(function(){
  // ---- CSS ----
  function injectEndTripCSS(){
    if(document.getElementById('gNavEndTripStyle')) return;
    const st = document.createElement('style');
    st.id = 'gNavEndTripStyle';
    st.textContent = `
      #gNavEndTripBtn{ position:fixed !important; left:50% !important; transform:translateX(-50%) !important; bottom:calc(92px + env(safe-area-inset-bottom, 0px)) !important; z-index:801 !important; background:#dc2626 !important; color:#fff !important; border:none !important; border-radius:999px !important; padding:11px 22px !important; font-size:15px !important; font-weight:800 !important; box-shadow:0 4px 14px rgba(0,0,0,0.28) !important; cursor:pointer !important; display:none; align-items:center; gap:8px; }
      #gNavEndTripBtn.show{ display:flex !important; }
      #gNavEndTripBtn:active{ transform:translateX(-50%) scale(0.96) !important; }
      #gNavEndTripModal{ position:fixed !important; inset:0 !important; z-index:1200 !important; background:rgba(0,0,0,0.55) !important; display:none; align-items:flex-end; justify-content:center; padding:16px; }
      #gNavEndTripModal.open{ display:flex !important; }
      #gNavEndTripCard{ width:100% !important; max-width:420px !important; background:#fff !important; border-radius:20px !important; padding:20px 18px 18px !important; box-shadow:0 12px 32px rgba(0,0,0,0.3) !important; }
      #gNavEndTripCard h3{ margin:0 0 6px !important; font-size:19px !important; font-weight:800 !important; color:#111827 !important; text-align:center; }
      #gNavEndTripCard .trip-sum{ text-align:center; color:#5f6368; font-size:14px; font-weight:600; margin-bottom:14px; }
      #gNavEndTripCard label{ display:block; font-size:13px; font-weight:700; color:#374151; margin:0 0 6px; }
      #gNavEndTripName{ width:100% !important; box-sizing:border-box !important; padding:12px 14px !important; border:1.5px solid #dadce0 !important; border-radius:12px !important; font-size:15px !important; outline:none !important; }
      #gNavEndTripName:focus{ border-color:#1a73e8 !important; }
      #gNavEndTripBtns{ display:flex; gap:10px; margin-top:16px; }
      #gNavEndTripBtns button{ flex:1; padding:13px 10px; border-radius:12px; font-size:15px; font-weight:800; cursor:pointer; border:none; }
      #gNavSaveTripBtn{ background:#188038 !important; color:#fff !important; }
      #gNavNoSaveTripBtn{ background:#f1f3f4 !important; color:#3c4043 !important; }
      #gNavCancelTripBtn{ width:100%; margin-top:10px; background:transparent !important; color:#5f6368 !important; font-size:14px; font-weight:700; }
    `;
    document.head.appendChild(st);
  }
  injectEndTripCSS();

  // ---- DOM: nut Ket thuc + modal ----
  function ensureEndTripUI(){
    // Da bo nut Ket thuc (theo yeu cau) - chi giu modal, khong tao nut noi nua
    try{ const _old = document.getElementById('gNavEndTripBtn'); if(_old) _old.remove(); }catch(e){}
    if(!document.getElementById('gNavEndTripModal')){
      const m = document.createElement('div');
      m.id = 'gNavEndTripModal';
      m.innerHTML = '<div id="gNavEndTripCard">'
        + '<h3>Kết thúc chuyến đi?</h3>'
        + '<div class="trip-sum" id="gNavEndTripSum">—</div>'
        + '<label for="gNavEndTripName">Tên chuyến đi (nếu lưu)</label>'
        + '<input id="gNavEndTripName" type="text" placeholder="VD: Đi làm - Quận 1" />'
        + '<div id="gNavEndTripBtns"><button id="gNavSaveTripBtn" type="button">💾 Lưu chuyến</button><button id="gNavNoSaveTripBtn" type="button">Không lưu</button></div>'
        + '<button id="gNavCancelTripBtn" type="button">Hủy</button>'
        + '</div>';
      document.body.appendChild(m);
      document.getElementById('gNavCancelTripBtn').onclick = ()=>{ m.classList.remove('open'); };
      m.addEventListener('click', (e)=>{ if(e.target === m) m.classList.remove('open'); });
      document.getElementById('gNavSaveTripBtn').onclick = async ()=>{
        const inp = document.getElementById('gNavEndTripName');
        const name = (inp && inp.value.trim()) || ('Chuyến đi đến ' + (typeof endPoint !== 'undefined' && endPoint && endPoint.name ? endPoint.name : 'Đích') + ' - ' + new Date().toLocaleDateString('vi-VN'));
        m.classList.remove('open');
        try{ await window.endTrip(true, name); }catch(e){ console.warn('endTrip save loi', e); }
      };
      document.getElementById('gNavNoSaveTripBtn').onclick = async ()=>{
        m.classList.remove('open');
        try{ await window.endTrip(false); }catch(e){ console.warn('endTrip nosave loi', e); }
      };
    }
  }
  ensureEndTripUI();

  // Hien / an nut Ket thuc theo Google Nav
  try{
    const obs = new MutationObserver(()=>{
      const btn = document.getElementById('gNavEndTripBtn');
      if(!btn) return;
      const isNav = document.body.classList.contains('google-nav') || document.body.classList.contains('navigating');
      btn.classList.toggle('show', !!isNav);
    });
    obs.observe(document.body, { attributes:true, attributeFilter:['class'] });
    // Check lan dau
    setTimeout(()=>{
      const btn = document.getElementById('gNavEndTripBtn');
      if(btn) btn.classList.toggle('show', document.body.classList.contains('google-nav') || document.body.classList.contains('navigating'));
    }, 500);
  }catch(e){}

  // ---- Ghi de openEndTripModal: mo modal moi co o dat ten ----
  const _origOpenEnd = window.openEndTripModal;
  window.openEndTripModal = function(){
    try{
      ensureEndTripUI();
      const modal = document.getElementById('gNavEndTripModal');
      const sumEl = document.getElementById('gNavEndTripSum');
      const inp = document.getElementById('gNavEndTripName');
      // Dien tom tat
      let distTxt = '—', timeTxt = '—', destTxt = '—';
      try{
        if(typeof currentRouteData !== 'undefined' && currentRouteData) distTxt = (currentRouteData.distance/1000).toFixed(1) + ' km';
        if(typeof tripStartTime !== 'undefined' && tripStartTime) timeTxt = Math.max(1, Math.round((Date.now()-tripStartTime)/60000)) + ' phút';
        if(typeof endPoint !== 'undefined' && endPoint && endPoint.name) destTxt = endPoint.name;
      }catch(e){}
      if(sumEl) sumEl.textContent = destTxt + ' • ' + distTxt + ' • ' + timeTxt;
      if(inp){
        const defName = 'Chuyến đi đến ' + destTxt + ' - ' + new Date().toLocaleDateString('vi-VN');
        inp.value = defName;
        setTimeout(()=>{ try{ inp.focus(); inp.select(); }catch(e){} }, 150);
      }
      if(modal) modal.classList.add('open');
      // Dong modal cu neu co (tranh 2 modal chong nhau)
      try{ const old = document.getElementById('endTripModal'); if(old) old.classList.remove('open'); }catch(e){}
    }catch(e){
      // Fallback ve modal cu
      if(typeof _origOpenEnd === 'function') return _origOpenEnd();
    }
  };
  window.closeEndTripModal = function(){
    try{ const m = document.getElementById('gNavEndTripModal'); if(m) m.classList.remove('open'); }catch(e){}
    try{ const old = document.getElementById('endTripModal'); if(old) old.classList.remove('open'); }catch(e){}
  };

  // ---- Ghi de endTrip: luu co ten vao Firestore ----
  window.endTrip = async function(save, tripName){
    try{ const m = document.getElementById('gNavEndTripModal'); if(m) m.classList.remove('open'); }catch(e){}
    try{ const old = document.getElementById('endTripModal'); if(old) old.classList.remove('open'); }catch(e){}
    // 1. Luu neu chon Luu
    if(save && typeof currentRouteData !== 'undefined' && currentRouteData){
      const name = (tripName && String(tripName).trim()) || ('Chuyến đi đến ' + (typeof endPoint !== 'undefined' && endPoint && endPoint.name ? endPoint.name : 'Đích'));
      try{
        if(typeof currentUser !== 'undefined' && currentUser && typeof fsdb !== 'undefined' && typeof collection !== 'undefined' && typeof addDoc !== 'undefined'){
          await addDoc(collection(fsdb, `users/${currentUser.uid}/savedRoutes`), {
            name: name,
            startName: (typeof startPoint !== 'undefined' && startPoint) ? startPoint.name : '',
            startLng: (typeof startPoint !== 'undefined' && startPoint) ? startPoint.lng : null,
            startLat: (typeof startPoint !== 'undefined' && startPoint) ? startPoint.lat : null,
            endName: (typeof endPoint !== 'undefined' && endPoint) ? endPoint.name : '',
            endLng: (typeof endPoint !== 'undefined' && endPoint) ? endPoint.lng : null,
            endLat: (typeof endPoint !== 'undefined' && endPoint) ? endPoint.lat : null,
            coords: (typeof currentRouteCoords !== 'undefined') ? currentRouteCoords : [],
            distance: currentRouteData.distance || 0,
            duration: currentRouteData.duration || 0,
            timestamp: Date.now()
          });
        } else {
          // Chua dang nhap: luu tam localStorage
          try{
            const arr = JSON.parse(localStorage.getItem('drivekit_saved_trips') || '[]');
            arr.push({ name, startName: (typeof startPoint !== 'undefined' && startPoint) ? startPoint.name : '', endName: (typeof endPoint !== 'undefined' && endPoint) ? endPoint.name : '', coords: (typeof currentRouteCoords !== 'undefined') ? currentRouteCoords : [], distance: currentRouteData.distance || 0, timestamp: Date.now() });
            localStorage.setItem('drivekit_saved_trips', JSON.stringify(arr));
          }catch(e){}
        }
      }catch(e){ console.warn('Luu chuyen loi', e); }
    }
    // 2. Don dep - giong endTrip cu (khong goi lai ham cu de tranh luu 2 lan + alert 2 lan)
    try{ if(typeof watchId !== 'undefined' && watchId){ navigator.geolocation.clearWatch(watchId); watchId = null; } }catch(e){}
    try{ if(typeof voiceCheckTimer !== 'undefined' && voiceCheckTimer){ clearInterval(voiceCheckTimer); voiceCheckTimer = null; } }catch(e){}
    try{ if(window.speechSynthesis) speechSynthesis.cancel(); }catch(e){}
    try{ if(map && map.getLayer('current-route-layer')) map.removeLayer('current-route-layer'); }catch(e){}
    try{ if(map && map.getSource('current-route-source')) map.removeSource('current-route-source'); }catch(e){}
    try{ if(window._routeBadges){ window._routeBadges.forEach(m=>m.remove()); window._routeBadges = []; } }catch(e){}
    try{ if(typeof alternativeRoutesData !== 'undefined') alternativeRoutesData.forEach((_, i)=>{ if(map && map.getLayer(`alt-route-layer-${i}`)) map.removeLayer(`alt-route-layer-${i}`); if(map && map.getSource(`alt-route-source-${i}`)) map.removeSource(`alt-route-source-${i}`); }); }catch(e){}
    try{ currentRouteCoords = []; currentRouteData = null; alternativeRoutesData = []; voiceRouteSteps = null; voiceStepIndex = 0; lastSnapIndex = 0; offRouteCount = 0; isRerouting = false; tripStartTime = null; arrivalHandled = false; }catch(e){}
    try{ if(typeof warnedReports !== 'undefined') warnedReports.clear(); }catch(e){}
    try{ if(typeof warnedAvoidZones !== 'undefined') warnedAvoidZones.clear(); }catch(e){}
    try{ if(typeof warnedPois !== 'undefined') warnedPois.clear(); }catch(e){}
    try{ localStorage.removeItem('alternativeRoutes'); }catch(e){}
    try{ document.body.classList.remove('navigating'); document.body.classList.remove('google-nav'); }catch(e){}
    // Ket thuc chuyen -> thoat han che do chi duong: tat Google HUD, tra map ve 2D, xoa mui ten trang / minimap
    try{ if(typeof isNavigating !== 'undefined') isNavigating = false; }catch(e){}
    try{ if(typeof navFollowMode !== 'undefined') navFollowMode = 'free'; }catch(e){}
    // [FIX 2026-11-25] deactivateGoogleNav/hideGoogleNavUI nam trong IIFE 4497-5446, goi truc tiep tu IIFE nay (5756-5932) bi typeof guard bo qua nen UI dan duong khong bao gio an. Dung cau window.stopNavigationMode + an truc tiep het UI dan duong.
    try{ if(typeof window.stopNavigationMode === 'function') window.stopNavigationMode(); }catch(e){}
    try{ ['gNavTopBanner','gNavNextBanner','gNavBottomSheet','gNavRightControls','gNavRecenterBtn','gNavLeftStack','gNavBottomExpandBtn'].forEach(function(id){ var el = document.getElementById(id); if(el){ el.classList.remove('show'); el.style.display = 'none'; } }); }catch(e){}
    try{ if(typeof whiteArrowMarker !== 'undefined' && whiteArrowMarker){ whiteArrowMarker.remove(); whiteArrowMarker = null; } }catch(e){}
    try{ if(typeof whiteArrowAheadMarker !== 'undefined' && whiteArrowAheadMarker){ whiteArrowAheadMarker.remove(); whiteArrowAheadMarker = null; } }catch(e){}
    try{ var waEl = document.getElementById('whiteTurnArrow'); if(waEl && waEl.parentElement) waEl.parentElement.remove(); }catch(e){}
    try{ if(typeof map !== 'undefined' && map) map.easeTo({ pitch: 0, bearing: 0, duration: 500 }); }catch(e){}
    try{ const ls = document.getElementById('gNavLeftStack'); if(ls) ls.classList.remove('show'); }catch(e){}
    try{ const rb = document.getElementById('minimapRestoreBtn'); if(rb) rb.classList.remove('show'); }catch(e){}
    try{ const mm = document.getElementById('navMinimap'); if(mm) mm.style.display = 'none'; }catch(e){}
    try{ const hud = document.getElementById('hud'); if(hud) hud.classList.add('hidden'); }catch(e){}
    try{ if(typeof updateUIState === 'function') updateUIState(); }catch(e){}
    try{ const e1 = document.getElementById('dirInputEnd'); if(e1) e1.value = ''; }catch(e){}
    try{ const e2 = document.getElementById('topSearchInput'); if(e2) e2.value = ''; }catch(e){}
    try{ const e3 = document.getElementById('btnClearEnd'); if(e3) e3.classList.add('hidden'); }catch(e){}
    try{ const e4 = document.getElementById('searchClearBtn'); if(e4) e4.classList.add('hidden'); }catch(e){}
    try{ endPoint = null; }catch(e){}
    try{ if(typeof lastUserPos !== 'undefined' && lastUserPos && map) map.flyTo({ center:[lastUserPos.lng, lastUserPos.lat], zoom:16 }); }catch(e){}
    // 3. Thong bao
    try{
      if(save) { if(typeof showCustomToast === 'function') showCustomToast('✅ Đã lưu chuyến đi: ' + (tripName || ''), 'success'); else alert('✅ Đã lưu chuyến đi.'); }
      else { if(typeof showCustomToast === 'function') showCustomToast('🏁 Đã kết thúc chuyến đi.', 'info'); else alert('🏁 Đã kết thúc chuyến đi.'); }
    }catch(e){}
  };
})();


/* [MIGRATION] Neu ban cu da tao nut Fav ✦ thi doi thanh nut Lop ban do ngay */
(function(){
  try{
    const old = document.getElementById('gNavFavBtn');
    if(old){
      old.id = 'gNavLayerBtn';
      old.title = 'Lớp bản đồ';
      old.textContent = '🗺️';
      old.onclick = (e)=>{ try{ e.stopPropagation(); if(typeof window.toggleLayerMenu === 'function') window.toggleLayerMenu(); }catch(err){} };
    }
    // La ban xich len neu CSS cu van con 150px (them style de ghi de)
    if(!document.getElementById('gNavCompassUpFix')){
      const st = document.createElement('style');
      st.id = 'gNavCompassUpFix';
      st.textContent = '#gNavRightControls{ bottom:calc(195px + env(safe-area-inset-bottom, 0px)) !important; } #gNavNextBanner{ gap:10px !important; } #gNavNextBanner .next-arrow{ font-size:22px; }';
      document.head.appendChild(st);
    }
  }catch(e){}
})();


/* [MIGRATION ICON] Doi emoji cu sang SVG neu DOM da tao tu ban cu */
(function(){
  try{
    const map = {
      'gNavSearchBtn': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3c4043" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>',
      'gNavLayerBtn': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1a73e8" stroke-width="2" stroke-linejoin="round"><path d="M12 3 L21 8 L12 13 L3 8 Z"/><path d="M3 11 L12 16 L21 11"/><path d="M3 15 L12 20 L21 15"/></svg>'
    };
    Object.keys(map).forEach(id=>{
      const el = document.getElementById(id);
      if(el && !el.querySelector('svg')) el.innerHTML = map[id];
    });
    const comp = document.querySelector('#gNavCompassBtn .compass-arrow');
    if(comp && !comp.querySelector('svg')) comp.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none"><path d="M12 2 L15.5 12 L12 22 L8.5 12 Z" fill="#ea4335"/><path d="M12 22 L15.5 12 L8.5 12 Z" fill="#9aa0a6"/></svg>';
    const voice = document.getElementById('gNavVoiceBtn');
    if(voice && !voice.querySelector('svg')) voice.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3c4043" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 L6 9 H3 v6 h3 l5 4 Z" fill="#3c4043" stroke="none"/><path d="M15.5 8.5 a5 5 0 0 1 0 7"/><path d="M18.5 5.5 a9 9 0 0 1 0 13"/></svg>';
    const exitBtn = document.getElementById('gNavExitBtn');
    if(exitBtn && !exitBtn.querySelector('svg')) exitBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3c4043" stroke-width="2.2" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>';
  }catch(e){}
})();


/* ============================================================
   [FIX 2026-11-22] DAU X CHO THANH TIM KIEM
   - Them nut X nam TRONG o tim kiem (ben phai), chi hien khi co chu
   - Bam X: xoa chu, an goi y ket qua, focus lai o tim kiem
   - Lam cho ca #topSearchInput (tim kiem chinh) + #dirInputEnd (diem den) neu co
   ============================================================ */
(function(){
  function injectSearchXCSS(){
    if(document.getElementById('searchXStyle')) return;
    const st = document.createElement('style');
    st.id = 'searchXStyle';
    st.textContent = `
      .search-wrap-x{ position:relative !important; }
      .search-x-btn{ position:absolute !important; right:10px !important; top:50% !important; transform:translateY(-50%) !important; width:28px !important; height:28px !important; min-width:28px !important; border-radius:999px !important; border:none !important; background:var(--bg-2) !important; color:var(--text) !important; cursor:pointer !important; display:none; align-items:center; justify-content:center; z-index:10 !important; padding:0 !important; }
      .search-x-btn.show{ display:flex !important; }
      .search-x-btn:active{ transform:translateY(-50%) scale(0.92) !important; background:#dadce0 !important; }
      .search-x-btn svg{ display:block; }
      /* Neu o tim kiem cu da co nut clear nam ngoai, cho no dep lai thanh X tron */
      #searchClearBtn{ width:28px !important; height:28px !important; border-radius:999px !important; background:var(--bg-2) !important; color:var(--text) !important; border:none !important; display:none; align-items:center; justify-content:center; }
      #searchClearBtn:not(.hidden){ display:flex !important; }
    `;
    document.head.appendChild(st);
  }
  injectSearchXCSS();

  function hideSearchDropdown(){
    // An cac dropdown goi y neu co - khong xoa DOM, chi an de khoi vo code cu
    ['#searchSuggestions','#searchResults','#searchDropdown','#suggestBox','.search-suggestions','.search-results','.suggestion-box'].forEach(sel=>{
      try{ document.querySelectorAll(sel).forEach(el=>{ el.style.display = 'none'; }); }catch(e){}
    });
    try{ const old = document.getElementById('searchClearBtn'); if(old) old.classList.add('hidden'); }catch(e){}
  }

  function ensureSearchX(inputId, xId){
    const inp = document.getElementById(inputId);
    if(!inp) return false;
    const parent = inp.parentElement;
    if(!parent) return false;
    // [v187] Khong tao nut X nhan doi neu o nhap da co nut xoa (nut X goc
    // #searchClearBtn o thanh tim kiem, .btn-clear-input o o chi duong).
    if(parent.querySelector('#searchClearBtn, .btn-clear-input, .search-clear-btn, .search-x-btn')) return false;
    if(!parent.classList.contains('search-wrap-x')) parent.classList.add('search-wrap-x');
    let xBtn = document.getElementById(xId);
    if(!xBtn){
      xBtn = document.createElement('button');
      xBtn.id = xId;
      xBtn.type = 'button';
      xBtn.className = 'search-x-btn';
      xBtn.title = 'Xóa tìm kiếm';
      xBtn.setAttribute('aria-label', 'Xóa tìm kiếm');
      xBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3c4043" stroke-width="2.5" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>';
      // De nut X khong bi che boi icon khac trong o tim kiem
      parent.appendChild(xBtn);
      xBtn.addEventListener('mousedown', (e)=>{ e.preventDefault(); }); // giu focus khong mat
      xBtn.addEventListener('click', (e)=>{
        e.preventDefault(); e.stopPropagation();
        inp.value = '';
        try{ inp.readOnly = false; }catch(err){}
        xBtn.classList.remove('show');
        hideSearchDropdown();
        try{ inp.dispatchEvent(new Event('input', { bubbles:true })); }catch(err){}
        try{ inp.focus(); }catch(err){}
        // Neu la o tim kiem chinh, dong bo nut clear cu
        try{ if(inputId === 'topSearchInput' && typeof window.clearTopSearch === 'function') window.clearTopSearch(); }catch(err){}
      });
    }
    const toggle = ()=>{
      const has = !!(inp.value && inp.value.trim());
      xBtn.classList.toggle('show', has);
      // Dong bo nut clear cu (neu HTML cu co)
      try{ const old = document.getElementById('searchClearBtn'); if(old && inputId === 'topSearchInput') old.classList.toggle('hidden', !has); }catch(e){}
    };
    if(!inp._searchXBound){
      inp._searchXBound = true;
      inp.addEventListener('input', toggle);
      inp.addEventListener('change', toggle);
      inp.addEventListener('focus', toggle);
    }
    toggle();
    return true;
  }

  // Chay ngay + thu lai sau khi UI load (vi input co the tao sau)
  function tryEnsure(){
    ensureSearchX('topSearchInput', 'topSearchClearX');
    ensureSearchX('dirInputEnd', 'dirEndClearX');
    ensureSearchX('dirInputStart', 'dirStartClearX');
  }
  tryEnsure();
  setTimeout(tryEnsure, 800);
  setTimeout(tryEnsure, 2000);
  // Theo doi DOM: neu input bi tao lai sau thi gan X lai
  try{
    const obs = new MutationObserver(()=>{ tryEnsure(); });
    obs.observe(document.body, { childList:true, subtree:true });
    setTimeout(()=>obs.disconnect(), 15000);
  }catch(e){}
  // Neu HTML cu da co #searchClearBtn: doi no thanh X tron ben trong (neu no dang nam ngoai o tim kiem thi giu nguyen, chi doi icon)
  try{
    const old = document.getElementById('searchClearBtn');
    if(old && old.tagName !== 'I' && !old.querySelector('svg')){
      old.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3c4043" stroke-width="2.5" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>';
      old.title = 'Xóa tìm kiếm';
    }
  }catch(e){}
})();


/* ============================================================
   [REDESIGN SEARCH BAR 2026-11-21] Tach 2 khoi rieng
   Cu: 1 thanh den dai chua ca search + 3 gach + X don vao nhau -> chat, kho bam
   Moi: [ Search pill trang | 3 gach tron trang rieng ]
   - Trai: search pill trang, bo 28px, bong do, kinh lup xanh, X xoa nam TRONG pill, chi hien khi co chu
   - Phai: nut 3 gach la 1 tron trang rieng 52px, cach search 10px, khong nam trong pill
   ============================================================ */
(function redesignSearchBarSplit(){
  if(window._searchSplitDone) return; window._searchSplitDone = true;
  // 1. CSS moi - !important de thang style cu den
  function inject(){
    if(document.getElementById('topSearchSplitStyle')) return;
    const st = document.createElement('style');
    st.id = 'topSearchSplitStyle';
    st.textContent = `
      /* Wrapper moi: 2 khoi nam ngang, cach nhau 10px */
      #topBarSplit{
        position:fixed !important; left:12px !important; right:12px !important;
        top:calc(10px + env(safe-area-inset-top, 0px)) !important;
        display:flex !important; align-items:center !important; gap:10px !important;
        z-index:1000 !important; pointer-events:none !important; box-sizing:border-box !important;
      }
      #topBarSplit > *{ pointer-events:auto !important; }
      /* TRAI: Search pill trang - ghi de thanh den cu */
      #topBarSplit .floating-search, #topBarSplit #searchBar, .floating-search{
        flex:1 !important; min-width:0 !important; width:auto !important;
        height:52px !important; min-height:52px !important;
        background:#FFFFFF !important; background-color:#FFFFFF !important;
        border-radius:28px !important;
        box-shadow:0 2px 12px rgba(0,0,0,.18), 0 1px 3px rgba(0,0,0,.12) !important;
        border:1px solid rgba(0,0,0,.06) !important;
        display:flex !important; align-items:center !important; gap:8px !important;
        padding:0 8px 0 14px !important; margin:0 !important;
        position:relative !important; left:auto !important; right:auto !important; top:auto !important;
        overflow:hidden !important; color:#202124 !important;
      }
      #topBarSplit .floating-search input, #topBarSplit #searchBar input,
      .floating-search input, .floating-search .search-input{
        flex:1 !important; min-width:0 !important; width:auto !important;
        height:100% !important; border:none !important; outline:none !important; background:transparent !important;
        font-size:15px !important; color:#202124 !important; padding:0 !important;
      }
      #topBarSplit .floating-search input::placeholder{ color:#80868B !important; }
      /* Kinh lup: xanh Google */
      #topBarSplit .floating-search .search-icon, #topBarSplit .floating-search svg:first-child{
        color:#1A73E8 !important; flex-shrink:0 !important;
      }
      /* X xoa: nam TRONG pill, nho, xam, chi hien khi co chu - khong phai nut tron to ngoai cung */
      #topBarSplit .floating-search #searchClearBtn, #topBarSplit .floating-search .clear-btn,
      .floating-search #searchClearBtn{
        position:static !important; width:28px !important; height:28px !important; min-width:28px !important;
        border-radius:999px !important; background:var(--bg-2) !important; color:var(--text) !important;
        font-size:14px !important; display:flex !important; align-items:center !important; justify-content:center !important;
        flex-shrink:0 !important; margin:0 !important; border:none !important; cursor:pointer !important;
      }
      #topBarSplit .floating-search #searchClearBtn.hidden, .floating-search #searchClearBtn.hidden{ display:none !important; }
      /* [v178] Nut 3 gach theo theme (nen den thi trang, nen trang thi den) —
         khong ep trang co dinh nhu cu: nut trang + vach toi thi duoc, nhung
         .fab-menu svg dung var(--text) nen nut phai theo var(--card) cho dong bo. */
      #topBarSplit #mainMenuBtn, #topBarSplit .menu-btn, #topBarSplit .hamburger,
      #topBarSplit button[data-menu], #topBarSplit #menuBtn{
        flex-shrink:0 !important; width:52px !important; height:52px !important; min-width:52px !important;
        border-radius:999px !important; background:var(--card) !important; background-color:var(--card) !important;
        color:var(--text) !important; border:1px solid var(--border) !important;
        box-shadow:0 2px 12px rgba(0,0,0,.18), 0 1px 3px rgba(0,0,0,.12) !important;
        display:flex !important; align-items:center !important; justify-content:center !important;
        font-size:22px !important; line-height:1 !important; margin:0 !important; padding:0 !important;
        position:static !important; left:auto !important; right:auto !important; top:auto !important; transform:none !important;
      }
      /* Khi dang dan duong: an ca wrapper */
      body.google-nav #topBarSplit{ display:none !important; }
      body.google-nav .floating-search{ display:none !important; }
      @media (max-width:640px){
        #topBarSplit{ left:10px !important; right:10px !important; gap:8px !important; top:calc(8px + env(safe-area-inset-top, 0px)) !important; }
        #topBarSplit .floating-search, #topBarSplit #searchBar{ height:48px !important; min-height:48px !important; padding:0 6px 0 12px !important; }
        #topBarSplit #mainMenuBtn, #topBarSplit .menu-btn{ width:48px !important; height:48px !important; min-width:48px !important; }
        #topBarSplit .floating-search input{ font-size:14px !important; }
      }
    `;
    document.head.appendChild(st);
  }
  function findMenu(){
    const cands = Array.from(document.querySelectorAll('button, div[role="button"]'));
    for(const el of cands){
      const cls = (el.className||'')+' '+(el.id||'');
      const txt = (el.textContent||'').trim();
      if(/mainMenu|menuBtn|menu-btn|hamburger/i.test(cls) || txt==='☰' || txt==='≡') return el;
    }
    return document.getElementById('mainMenuBtn') || document.getElementById('menuBtn');
  }
  function split(){
    try{
      inject();
      if(document.body.classList.contains('google-nav')) return;
      const search = document.querySelector('.floating-search') || document.getElementById('searchBar');
      if(!search) return;
      let wrap = document.getElementById('topBarSplit');
      if(!wrap){
        wrap = document.createElement('div'); wrap.id = 'topBarSplit';
        search.parentNode.insertBefore(wrap, search);
      }
      // Dua search vao wrap neu chua co
      if(search.parentNode !== wrap) wrap.appendChild(search);
      // Dua nut 3 gach RA NGOAI search, vao wrap ben phai
      const menu = findMenu();
      if(menu){
        if(menu.parentNode !== wrap) wrap.appendChild(menu);
        // Dam bao thu tu: search trai, menu phai
        if(wrap.firstChild !== search) wrap.insertBefore(search, wrap.firstChild);
        // Icon 3 gach chuan: chi ve lai khi nut khong co ca chu lan svg
        // [v178] Nut v177 dung <svg> (textContent rong) — dieu kien !txt cu
        // thay the svg bang 3 vach den #202124, toi om tren nen toi.
        const txt = (menu.textContent||'').trim();
        if((txt==='✕' || txt==='X' || txt==='×') || (!txt && !menu.querySelector('svg'))){
          menu.innerHTML = '<span style="display:flex;flex-direction:column;gap:4.5px;align-items:center;"><span style="display:block;width:20px;height:2.5px;background:var(--text);border-radius:2px;"></span><span style="display:block;width:20px;height:2.5px;background:var(--text);border-radius:2px;"></span><span style="display:block;width:20px;height:2.5px;background:var(--text);border-radius:2px;"></span></span>';
        }
        // Kinh lup: neu search chua co icon thi them
        if(!search.querySelector('.search-icon') && !search.querySelector('svg')){
          const ic = document.createElement('span'); ic.className='search-icon'; ic.style.cssText='color:#1A73E8;font-size:18px;flex-shrink:0;';
          ic.innerHTML = '🔍';
          search.insertBefore(ic, search.firstChild);
        }
      }
      // X xoa phai nam TRONG search, khong nam ngoai wrap
      const clr = document.getElementById('searchClearBtn');
      if(clr && clr.parentNode !== search && !search.contains(clr)){
        // Chi dua vao neu no dang o gan top (tranh lay nham X o cho khac)
        try{ const r=clr.getBoundingClientRect(); if(r.top<120) search.appendChild(clr); }catch(e){}
      }
      // Ghi de ham cu: khong cho keo menu vao lai trong search nua
      window.fixTopBarOverlap = split;
    }catch(e){}
  }
  split();
  document.addEventListener('DOMContentLoaded', split);
  setTimeout(split, 300); setTimeout(split, 800); setTimeout(split, 1500); setTimeout(split, 3000);
  try{
    let _t=null;
    const obs = new MutationObserver(()=>{ if(_t) return; _t=setTimeout(()=>{ _t=null; split(); }, 400); });
    obs.observe(document.body, { childList:true });
    setTimeout(()=>obs.disconnect(), 10000);
  }catch(e){}
})();


/* ============================================================
   [FIX 2026-11-21-v9] TOP-DOWN + IMMEDIATE-BEARING (fix video) + SNAP-BEARING (Claude+DeepSeek) DOC DUONG XANH + FREE THAT + LOCATED + HUD TOC DO
   - Camera: nhin thang tu tren xuong (pitch:0), bearing = huong duong xanh phia truoc,
     tam = vi tri user, offset [0,0], zoom 17.5. Duong xanh nam doc giua man hinh.
   - Free: bat ky thao tac nao tren map (keo, xoay, nghien, zoom, cham, lan) deu pha lock -> free,
     chi bam Located / Ve giua moi quay ve follow.
   - Located trong che do chi duong: ve lai tam user + nhin doc duong xanh + bam theo mui ten xanh la khi di chuyen.
   - HUD toc do: pill hien km/h, cap nhat theo smoothedSpeed moi 500ms.
   ============================================================ */
(function fixTopDownFreeLocatedSpeed(){
  if(window._fixTopDownV7Done) return; window._fixTopDownV7Done = true;

  function getBearing(){
    try{
      if(typeof window.getRouteBearingAhead === 'function' && lastUserPos){
        const b = window.getRouteBearingAhead(lastUserPos);
        if(b !== null && b !== undefined && isFinite(b)) return b;
      }
    }catch(e){}
    try{ if(lastUserPos && lastUserPos.heading) return lastUserPos.heading; }catch(e){}
    return 0;
  }

  // ---- 1. Recenter / Located: ve tam + top-down + follow ----
  window.recenterToRouteView = function(){
    try{
      window._userFreed = false;
      navFollowMode = 'first-person';
      try{ _isUserDraggingMap = false; }catch(e){}
      try{ if(typeof map !== 'undefined' && map) map.stop(); }catch(e){}
      if(typeof lastUserPos !== 'undefined' && lastUserPos && typeof map !== 'undefined' && map){
        const br = getBearing();
        var _spR=null; try{ _spR=dkSnapPointOnRoute(lastUserPos.lat, lastUserPos.lng, dkSnapGate()); }catch(e){}
        map.easeTo({ center:[_spR?_spR.lng:lastUserPos.lng, _spR?_spR.lat:lastUserPos.lat], bearing: br, pitch:0, zoom: Math.max(map.getZoom(), 17.5), offset:[0,0], duration:500, essential:true });
        try{ const comp=document.querySelector('#gNavCompassBtn .compass-arrow'); if(comp) comp.style.transform='rotate('+(-br)+'deg)'; }catch(e){}
      }
      try{ if(typeof hideRecenterBtn==='function') hideRecenterBtn(); }catch(e){}
      try{ const rb=document.getElementById('gNavRecenterBtn'); if(rb) rb.classList.remove('show'); }catch(e){}
    }catch(e){}
  };
  // Nut Located goc (mainLocateBtn) khi dang dan duong cung phai ve giua kieu top-down, khong phai chi flyTo thuong
  try{
    const locBtn = document.getElementById('mainLocateBtn');
    if(locBtn && !locBtn._fixTopDownV7){
      locBtn._fixTopDownV7 = true;
      locBtn.addEventListener('click', ()=>{
        try{
          const _isNav = (typeof isNavigating!=='undefined' && isNavigating) || document.body.classList.contains('google-nav') || document.body.classList.contains('navigating');
          if(_isNav) { window.recenterToRouteView(); }
        }catch(e){}
      });
    }
  }catch(e){}
  // Nut Ve giua (gNavRecenterBtn) - dam bao onclick moi la top-down
  try{
    const rb = document.getElementById('gNavRecenterBtn');
    if(rb && !rb._fixTopDownV7){
      rb._fixTopDownV7 = true;
      rb.addEventListener('click', ()=>{ try{ window.recenterToRouteView(); }catch(e){} });
    }
  }catch(e){}

  // ---- 2. updateNavCamera: top-down, chi chay khi follow, khong chay khi free ----
  try{
    if(typeof updateNavCamera === 'function'){
      const _orig = updateNavCamera;
      updateNavCamera = function(pos, heading){
        try{
          if(typeof navFollowMode!=='undefined' && navFollowMode!=='first-person') return;
          if(window._userFreed && typeof navFollowMode!=='undefined' && navFollowMode==='free') return;
          if(typeof _isUserDraggingMap!=='undefined' && _isUserDraggingMap) return;
          if(!isNavigating && !document.body.classList.contains('google-nav') && !document.body.classList.contains('navigating')) return;
        }catch(e){}
        try{
          if(!map) return;
          // Throttle nhe de khong giat, nhung khong chan khi user vua bam Located
          const nowC = Date.now();
          if(nowC - _lastCamAt < 600) return;
          _lastCamAt = nowC;
          const br = getBearing();
          // Bam theo mui ten xanh la: tam = vi tri user hien tai, khong offset
          var _sp=null; try{ _sp=dkSnapPointOnRoute(pos.lat, pos.lng, dkSnapGate()); }catch(e){}
          map.easeTo({ center:[_sp?_sp.lng:pos.lng, _sp?_sp.lat:pos.lat], bearing: br, pitch:0, zoom: Math.max(map.getZoom(), 17.5), offset:[0,0], duration:350, essential:false });
          try{ const comp=document.querySelector('#gNavCompassBtn .compass-arrow'); if(comp) comp.style.transform='rotate('+(-br)+'deg)'; }catch(e){}
        }catch(e){}
      };
    }
  }catch(e){}

  // ---- 3. Free that: bat ky di chuyen map nao cung pha lock ----
  function toFree(){
    try{
      const _isNav = (typeof isNavigating!=='undefined' && isNavigating) || document.body.classList.contains('google-nav') || document.body.classList.contains('navigating');
      if(!_isNav) return;
      navFollowMode = 'free';
      window._userFreed = true;
      try{ _isUserDraggingMap = true; }catch(e){}
      /* [FIX Claude v8] Bo map.stop() - stop lam chet cu keo, chi dat co free */
      try{ if(typeof showRecenterBtn==='function') showRecenterBtn(); }catch(e){}
      try{ const rb=document.getElementById('gNavRecenterBtn'); if(rb) rb.classList.add('show'); }catch(e){}
    }catch(e){}
  }
  function bindFree(){
    try{
      if(typeof map==='undefined' || !map) return false;
      if(map._fixTopDownV7Bound) return true;
      map._fixTopDownV7Bound = true;
      // [FIX Claude v8] Chi nghe dragstart/rotatestart/pitchstart - bo touchstart/zoomstart/wheel/movestart (chung no ban vao dau cu keo va goi stop)
      ['dragstart','rotatestart','pitchstart'].forEach(ev=>{ try{ map.on(ev, toFree); }catch(e){} });
      // [FIX Claude v8] Bo map.on('wheel') va movestart - zoom/wheel khong can pha lock, de keo khong bi ngat
      try{ map.on('dragend', ()=>{ setTimeout(()=>{ try{ _isUserDraggingMap=false; }catch(e){} }, 500); }); }catch(e){}
      try{ map.on('moveend', ()=>{ setTimeout(()=>{ try{ _isUserDraggingMap=false; }catch(e){} }, 500); }); }catch(e){}
      try{ map.on('touchend', ()=>{ setTimeout(()=>{ try{ _isUserDraggingMap=false; }catch(e){} }, 500); }); }catch(e){}
      // Dam bao map luon keo duoc
      try{
        if(map.dragPan && !map.dragPan.isEnabled()) map.dragPan.enable();
        if(map.scrollZoom && !map.scrollZoom.isEnabled()) map.scrollZoom.enable();
        if(map.touchZoomRotate && !map.touchZoomRotate.isEnabled()) map.touchZoomRotate.enable();
        if(map.dragRotate && !map.dragRotate.isEnabled()) map.dragRotate.enable();
        if(map.touchPitch && !map.touchPitch.isEnabled()) map.touchPitch.enable();
        const mc=document.getElementById('map'); if(mc) mc.style.touchAction='auto';
      }catch(e){}
      return true;
    }catch(e){ return false; }
  }
  try{ bindFree(); }catch(e){}
  try{ if(typeof map!=='undefined' && map) map.on('load', bindFree); }catch(e){}
  try{ let _n=0; const _iv=setInterval(()=>{ _n++; if(bindFree()||_n>20) clearInterval(_iv); }, 500); }catch(e){}

  // ---- 4. HUD toc do ----
  function ensureSpeedHUD(){
    if(document.getElementById('gNavSpeedHUD')) return;
    const el=document.createElement('div');
    el.id='gNavSpeedHUD';
    el.innerHTML = '<div class="spd-num" id="gNavSpeedNum">0</div><div class="spd-unit">km/h</div>';
    document.body.appendChild(el);
  }
  try{
    if(!document.getElementById('fixSpeedHUDStyle')){
      const st=document.createElement('style'); st.id='fixSpeedHUDStyle';
      st.textContent = `
        #gNavSpeedHUD{
          position:fixed !important; left:12px !important; bottom:calc(168px + env(safe-area-inset-bottom, 0px)) !important;
          z-index:801 !important; background:rgba(15,23,42,0.92) !important; color:#fff !important;
          border-radius:16px !important; padding:10px 14px 8px !important; text-align:center !important;
          box-shadow:0 4px 14px rgba(0,0,0,0.28) !important; min-width:72px !important;
          display:none !important; pointer-events:none !important; backdrop-filter:blur(6px);
        }
        body.google-nav #gNavSpeedHUD, body.navigating #gNavSpeedHUD{ display:block !important; }
        #gNavSpeedHUD .spd-num{ font-size:28px !important; font-weight:900 !important; line-height:1 !important; font-variant-numeric:tabular-nums; }
        #gNavSpeedHUD .spd-unit{ font-size:11px !important; font-weight:700 !important; opacity:0.8 !important; letter-spacing:0.5px; margin-top:2px; }
        body:not(.google-nav):not(.navigating) #gNavSpeedHUD{ display:none !important; }
        /* Dark / Light deu doc duoc: nen den, chu trang */
      `;
      document.head.appendChild(st);
    }
  }catch(e){}
  try{ ensureSpeedHUD(); }catch(e){}
  // Cap nhat toc do moi 500ms tu smoothedSpeed (da co san trong startWatching)
  try{
    if(!window._speedHUDInt){
      window._speedHUDInt = setInterval(()=>{
        try{
          const el=document.getElementById('gNavSpeedNum'); if(!el) return;
          const _isNav = (typeof isNavigating!=='undefined' && isNavigating) || document.body.classList.contains('google-nav') || document.body.classList.contains('navigating');
          if(!_isNav) return;
          let v = 0;
          if(typeof smoothedSpeed!=='undefined' && isFinite(smoothedSpeed)) v = smoothedSpeed * 3.6;
          else if(typeof lastUserPos!=='undefined' && lastUserPos && lastUserPos.speed) v = lastUserPos.speed * 3.6;
          el.textContent = String(Math.max(0, Math.round(v)));
        }catch(e){}
      }, 500);
    }
  }catch(e){}
})();


/* ============================================================
   [FINAL v3 2026-11-22] BOTTOM SHEET PREMIUM + THEM POI CANH BAO
   - Ghi de sheet 4 nut cu -> sheet 5 nut premium
   - 5 nut: Chi duong / Quanh day / Them dia diem / Them POI / POI canh bao
   - POI canh bao = openReportMenu() (mo reportModal), giong nut canh bao o gNav
   - Premium: bo 28px, glass blur, icon gradient 56px + bong do, label dam, header co subtitle
   - Neu sau nay co styles.css: chi can map lai bien mau o day, cau truc giu nguyen
   ============================================================ */
(function premiumBottomSheetV3(){
  if (window._premiumSheetV3Done) return; window._premiumSheetV3Done = true;

  function injectPremiumCSS(){
    if (document.getElementById('premiumBottomSheetStyle')) return;
    const st = document.createElement('style');
    st.id = 'premiumBottomSheetStyle';
    st.textContent = `
      /* Sheet: glass + bo lon + bong mem */
      html body #homeBottomSheet{
        background:#ffffff !important;
        backdrop-filter:none !important;
        -webkit-backdrop-filter:none !important;
        border-radius:28px 28px 0 0 !important;
        border-top:1px solid rgba(255,255,255,.7) !important;
        box-shadow:0 -8px 32px rgba(0,0,0,.14), 0 -1px 0 rgba(0,0,0,.04) !important;
        padding:10px 14px calc(16px + env(safe-area-inset-bottom, 0px)) !important;
        will-change:transform !important;
        overflow:hidden !important;
        user-select:none !important; -webkit-user-select:none !important;
      }
      html body:not(.light-mode) #homeBottomSheet{
        background:#1f2937 !important;
        border-top:1px solid rgba(255,255,255,.08) !important;
        box-shadow:0 -8px 32px rgba(0,0,0,.55) !important;
      }
      html body #homeBottomSheet .hb-handle{
        width:36px !important; height:4px !important; background:#D1D5DB !important; margin:0 auto 8px !important;
        padding:6px 0 !important; background-clip:content-box !important; touch-action:none !important; cursor:grab !important;
      }
      html body #homeBottomSheet .hb-head{ touch-action:none !important; }
      html body:not(.light-mode) #homeBottomSheet .hb-handle{ background-color:#4B5563 !important; }
      /* Header premium: title + subtitle ben trai, nut thu gon ben phai */
      html body #homeBottomSheet .hb-head{ padding:0 4px 10px !important; align-items:flex-start !important; }
      html body #homeBottomSheet .hb-title-wrap{ display:flex !important; flex-direction:column !important; gap:2px !important; }
      html body #homeBottomSheet .hb-title{ font-size:14px !important; font-weight:800 !important; letter-spacing:.1px !important; }
      html body #homeBottomSheet .hb-subtitle{ font-size:11px !important; font-weight:500 !important; color:#80868B !important; }
      html body:not(.light-mode) #homeBottomSheet .hb-subtitle{ color:#9CA3AF !important; }
      html body #homeBottomSheet .hb-toggle{
        width:32px !important; height:32px !important; background:#F1F3F4 !important; font-size:16px !important;
        transition:transform .2s ease !important;
      }
      html body #homeBottomSheet.hb-collapsed .hb-toggle{ transform:rotate(180deg) !important; }
      /* [SHEET-FIX 2026-11-28] Thu gon bang max-height + visibility, BO grid-template-rows 0fr:
         0fr khong an het nut — mep tren 5 icon van lo ra duoi day sheet khi thu gon (video user 18:38).
         Sheet co overflow:hidden lam lop chan cuoi cung. max-height KHONG !important de luc keo
         JS set inline maxHeight duoc (inline khong thang !important). */
      html body #homeBottomSheet .hb-grid{
        grid-template-columns:repeat(5, 1fr) !important; gap:2px !important;
        overflow:hidden !important; max-height:120px; opacity:1; visibility:visible;
        transition:max-height .28s ease, opacity .2s ease, visibility 0s linear 0s !important;
      }
      html body #homeBottomSheet .hb-grid > *{ min-height:0 !important; }
      html body #homeBottomSheet.hb-collapsed .hb-grid{ max-height:0; opacity:0; visibility:hidden; pointer-events:none; transition:max-height .28s ease, opacity .2s ease, visibility 0s linear .28s !important; }
      /* [SHEET-PEEK-FIX 2026-11-28] Peek phai hien du 5 icon: rule hb-collapsed an luoi (max-height:0,
         pointer-events:none) thang ca rule peek cu (chi set opacity/visibility, quen max-height),
         nen thu gon thanh dong han. Them class hb-state-peek nen specificity cao hon hb-collapsed,
         thang ma khong can !important cho max-height — de luc keo JS set inline maxHeight van thang
         duoc (inline > stylesheet). */
      html body #homeBottomSheet.hb-state-peek.hb-collapsed .hb-grid{ max-height:64px; opacity:1; visibility:visible; pointer-events:auto; }
      html body #homeBottomSheet.hb-state-peek.hb-collapsed .hb-action{ visibility:visible; opacity:1; pointer-events:auto; }
      html body #homeBottomSheet.hb-state-peek.hb-collapsed .hb-icon{ visibility:visible; opacity:1; }
      html body #homeBottomSheet .hb-handle{ touch-action:none !important; }
      html body #homeBottomSheet .hb-action{ padding:6px 0 4px !important; gap:5px !important; border-radius:16px !important; transition:background .15s ease, transform .12s ease !important; }
      html body #homeBottomSheet .hb-action:active{ transform:scale(.94) !important; }
      /* Icon gradient 56px + bong do - nhin xin hon icon tron don sac cu */
      html body #homeBottomSheet .hb-icon{
        width:44px !important; height:44px !important; border-radius:14px !important;
        box-shadow:0 6px 16px rgba(0,0,0,.16) !important; color:#fff !important;
        display:flex !important; align-items:center !important; justify-content:center !important;
      }
      html body #homeBottomSheet .hb-icon svg{ width:24px !important; height:24px !important; }
      html body #homeBottomSheet .hb-icon i{ font-size:24px !important; }
      html body #homeBottomSheet .hb-icon--dir{ background:linear-gradient(135deg,#4285F4,#1A73E8) !important; box-shadow:0 6px 16px rgba(26,115,232,.35) !important; }
      html body #homeBottomSheet .hb-icon--nearby{ background:linear-gradient(135deg,#34A853,#188038) !important; box-shadow:0 6px 16px rgba(24,128,56,.32) !important; }
      html body #homeBottomSheet .hb-icon--place{ background:linear-gradient(135deg,#FBBC04,#F29900) !important; box-shadow:0 6px 16px rgba(242,153,0,.32) !important; }
      html body #homeBottomSheet .hb-icon--poi{ background:linear-gradient(135deg,#A142F4,#7C3AED) !important; box-shadow:0 6px 16px rgba(124,58,237,.35) !important; }
      html body #homeBottomSheet .hb-icon--warn{ background:linear-gradient(135deg,#FF6B35,#EA4335) !important; box-shadow:0 6px 16px rgba(234,67,53,.35) !important; }
      html body #homeBottomSheet .hb-label{ font-size:10px !important; font-weight:700 !important; line-height:1.2 !important; white-space:nowrap !important; }
      /* FAB con lai day cao them 1 chut vi sheet premium cao hon */
      html body:not(.navigating):not(.google-nav) #mainLocateBtn,
      html body:not(.navigating):not(.google-nav) #btnLayerMenu,
      html body:not(.navigating):not(.google-nav) #btnReport,
      html body:not(.navigating):not(.google-nav) #btnRestStopFilter{ bottom:168px !important; }
      @media (max-width:380px){
        html body #homeBottomSheet .hb-icon{ width:44px !important; height:44px !important; border-radius:14px !important; }
        html body #homeBottomSheet .hb-label{ font-size:10.5px !important; }
        html body #homeBottomSheet{ padding-left:8px !important; padding-right:8px !important; }
      }
      @media (min-width:640px){
        html body #homeBottomSheet{ left:50% !important; transform:translateX(-50%) !important; max-width:480px !important; border-radius:28px 28px 0 0 !important; }
        html body #homeBottomSheet.hb-hidden{ transform:translate(-50%,100%) !important; }
      }
    `;
    document.head.appendChild(st);
  }

  function getCurrentLatLng(){
    try{ if (typeof lastUserPos !== 'undefined' && lastUserPos && lastUserPos.lat) return { lat: lastUserPos.lat, lng: lastUserPos.lng }; }catch(e){}
    try{ if (map){ const c = map.getCenter(); return { lat: c.lat, lng: c.lng }; } }catch(e){}
    return { lat: 10.776, lng: 106.700 };
  }

  // [v177] SUA HIEU NHAM v176: user bao tay cam HEP LAI MONG THOI de con keo duoc,
  // KHONG phai xoa han. Tra lai tay cam mong #hbHandle (36x4, CSS o styles.css
  // + injectPremiumCSS); keo len/xuong chay qua tay cam VA .hb-head. Bo bottom nav v175.
  function buildPremiumSheet(){
    injectPremiumCSS();
    // Xoa sheet cu 4 nut de khong bi trung
    try{ const old = document.getElementById('homeBottomSheet'); if (old) old.remove(); }catch(e){}
    const sheet = document.createElement('div');
    sheet.id = 'homeBottomSheet';
    sheet.innerHTML = `
      <div class="hb-handle" id="hbHandle"></div>
      <div class="hb-head">
        <div class="hb-title-wrap">
          <span class="hb-title">Tính năng nhanh</span>
          <span class="hb-subtitle">Chạm để mở nhanh &nbsp;•&nbsp; Kéo tay cầm để thu gọn</span>
        </div>
        <button type="button" class="hb-toggle" id="hbToggle" title="Thu / mở">˄</button>
      </div>
      <div class="hb-grid">
        <button type="button" class="hb-action" id="hbDir">
          <span class="hb-icon hb-icon--dir">${dkFaIcon('fa-diamond-turn-right')}</span>
          <span class="hb-label">Chỉ đường</span>
        </button>
        <button type="button" class="hb-action" id="hbNearby">
          <span class="hb-icon hb-icon--nearby">${dkFaIcon('fa-location-crosshairs')}</span>
          <span class="hb-label">Quanh đây</span>
        </button>
        <button type="button" class="hb-action" id="hbAddPlace">
          <span class="hb-icon hb-icon--place">${dkFaIcon('fa-location-dot')}</span>
          <span class="hb-label">Thêm điểm</span>
        </button>
        <button type="button" class="hb-action" id="hbAddPoi">
          <span class="hb-icon hb-icon--poi">${dkFaIcon('fa-tag')}</span>
          <span class="hb-label">Thêm POI</span>
        </button>
        <button type="button" class="hb-action" id="hbWarnPoi">
          <span class="hb-icon hb-icon--warn">${dkFaIcon('fa-triangle-exclamation')}</span>
          <span class="hb-label">Cảnh báo</span>
        </button>
      </div>`;
    document.body.appendChild(sheet);

    // [SHEET-FIX 2026-11-28] Keo tay cam / tieu de: luoi 5 nut co dan theo ngon tay
    // (max-height + opacity), SHEET DUNG YEN tai day — khong translate ca sheet nua.
    // Ban cu translate toi 120px day ca luoi xuong khoi man hinh, mep icon lo ra o mep
    // duoi viewport (video user 18:38, frame f003/f009/f010). Tha ra moi snap theo nguong 50px.
    // Loi cu nua: click tren tay cam chay SAU touchend nen dao nguoc ket qua keo
    // (keo xuong thu gon xong click mo lai ngay) -> chan click sau khi keo.
    try{
      const grid = sheet.querySelector('.hb-grid');
      const head = sheet.querySelector('.hb-head');
      const handle = sheet.querySelector('#hbHandle');
      const toggleBtn = sheet.querySelector('#hbToggle');
      let sy = 0, dragging = false, _hbDy = 0, _hbRaf = 0, _hbFull = 0, _hbMoved = false, _hbSuppressClick = false;
      const setToggle = ()=>{ const t = sheet.querySelector('#hbToggle'); if (t) t.textContent = sheet.classList.contains('hb-collapsed') ? '˅' : '˄'; };
      const applyLive = (frac)=>{
        if (!grid) return;
        const f = Math.max(0, Math.min(1, frac));
        grid.style.maxHeight = Math.round(f * _hbFull) + 'px';
        grid.style.opacity = String(f);
        grid.style.visibility = f > 0.02 ? 'visible' : 'hidden';
      };
      const startDrag = (y)=>{
        if (sheet._dkV11Enhanced) return;
        if (!grid) return;
        sy = y; _hbDy = 0; _hbMoved = false; dragging = true;
        _hbFull = grid.scrollHeight || grid.offsetHeight || 120;
        grid.style.transition = 'none';
      };
      const moveDrag = (y)=>{
        if (!dragging) return;
        _hbDy = y - sy;
        if (Math.abs(_hbDy) > 10) _hbMoved = true;
        if (_hbRaf) return;
        _hbRaf = requestAnimationFrame(()=>{ _hbRaf = 0;
          const collapsed = sheet.classList.contains('hb-collapsed');
          const frac = collapsed ? Math.max(0, Math.min(1, -_hbDy / _hbFull)) : Math.max(0, Math.min(1, 1 - _hbDy / _hbFull));
          applyLive(frac);
        });
      };
      const clearLive = ()=>{ if (grid) { grid.style.transition = ''; grid.style.maxHeight = ''; grid.style.opacity = ''; grid.style.visibility = ''; } };
      const endDrag = ()=>{
        if (!dragging) return;
        dragging = false;
        if (_hbRaf) { cancelAnimationFrame(_hbRaf); _hbRaf = 0; }
        clearLive();
        const dy = _hbDy;
        const collapsed = sheet.classList.contains('hb-collapsed');
        if (!collapsed && dy > 50) { sheet.classList.add('hb-collapsed'); setToggle(); }
        else if (collapsed && dy < -50) { sheet.classList.remove('hb-collapsed'); setToggle(); }
        if (_hbMoved) { _hbSuppressClick = true; setTimeout(()=>{ _hbSuppressClick = false; }, 350); }
      };
      const cancelDrag = ()=>{ if (!dragging) return; dragging = false; if (_hbRaf) { cancelAnimationFrame(_hbRaf); _hbRaf = 0; } clearLive(); };
      [handle, head].forEach((el)=>{ if (!el) return;
        el.addEventListener('touchstart', (e)=>{ startDrag(e.touches[0].clientY); }, { passive:true });
        el.addEventListener('touchmove', (e)=>{ moveDrag(e.touches[0].clientY); }, { passive:true });
        el.addEventListener('touchend', endDrag);
        el.addEventListener('touchcancel', cancelDrag);
        el.addEventListener('mousedown', (e)=>{ if (e.button !== 0) return; startDrag(e.clientY); });
      });
      window.addEventListener('mousemove', (e)=>{ moveDrag(e.clientY); });
      window.addEventListener('mouseup', endDrag);
      const tapToggle = ()=>{ if (sheet._dkV11Enhanced) return; if (_hbSuppressClick) return; sheet.classList.toggle('hb-collapsed'); setToggle(); };
      if (handle) handle.addEventListener('click', tapToggle);
      if (head) head.addEventListener('click', (e)=>{ if (e.target && e.target.closest && e.target.closest('#hbToggle')) return; tapToggle(); });
      if (toggleBtn) toggleBtn.addEventListener('click', (e)=>{ e.stopPropagation(); tapToggle(); });
    }catch(e){}

    const collapseToPeek = ()=>{ sheet.classList.add('hb-collapsed'); sheet.classList.remove('hb-state-half', 'hb-state-full'); sheet.classList.add('hb-state-peek'); const t = sheet.querySelector('#hbToggle'); if (t) t.textContent = '˅'; };
    sheet.querySelector('#hbDir').addEventListener('click', ()=>{ collapseToPeek(); try{ if (typeof window.openDirections === 'function') window.openDirections(); }catch(e){} });
    sheet.querySelector('#hbNearby').addEventListener('click', ()=>{ collapseToPeek(); try{ if (typeof window.openNearbySearchPanel === 'function') window.openNearbySearchPanel(); }catch(e){} });
    sheet.querySelector('#hbAddPlace').addEventListener('click', ()=>{ collapseToPeek(); try{ if (typeof window.openQuickPin === 'function') window.openQuickPin(); }catch(e){} });
    sheet.querySelector('#hbAddPoi').addEventListener('click', ()=>{ collapseToPeek(); try{ const p = getCurrentLatLng(); if (typeof window.openPoiSheet === 'function') window.openPoiSheet(p.lat, p.lng, 'Vị trí hiện tại'); }catch(e){} });
    // POI CANH BAO moi: giong nut canh bao o gNav, mo reportModal
    sheet.querySelector('#hbWarnPoi').addEventListener('click', ()=>{
      collapseToPeek();
      try{
        if (typeof window.openReportMenu === 'function') window.openReportMenu();
        else { const b = document.getElementById('btnReport'); if (b) b.click(); else if (typeof showCustomToast === 'function') showCustomToast('Không mở được báo cáo cảnh báo', 'warning'); }
      }catch(e){}
    });
    return sheet;
  }

  // Ghi de builder cu
  try{ window.buildHomeBottomSheet = buildPremiumSheet; }catch(e){}
  buildPremiumSheet();
  document.addEventListener('DOMContentLoaded', buildPremiumSheet);
  setTimeout(buildPremiumSheet, 500);
  window.buildHomeBottomSheetPremium = buildPremiumSheet;
})();


/* ============================================================
   [FINAL v4 2026-11-22] MAP styles.css -> TOP BAR + BOTTOM SHEET
   Doc styles.css user gui:
   - :root dark: --bg #0f172a, --card #1e293b, --card-2 #334155, --border #334155,
     --text #f1f5f9, --text-muted #94a3b8, --primary #3b82f6, --success #10b981,
     --danger #ef4444, --warning #f59e0b, --voice #8b5cf6, --font-main Be Vietnam Pro
   - body.light-mode: --bg #f8fafc, --card #ffffff, --card-2 #f1f5f9, --border #cbd5e1,
     --text #0f172a, --text-muted #64748b
   - .floating-search: top calc(16px+var(--safe-top)), left 16 right 60, bg var(--card),
     radius 24px, border var(--border), shadow 0 4px 15px rgba(0,0,0,.1)
   - .fab-menu: 42px tron, bg var(--card), border var(--border)
   - .fab-report: gradient var(--danger) -> #f97316
   - .dir-sheet / .poi-sheet: radius 20px tren, bg var(--card), handle 36x4 bg var(--border)
   => v3 hardcode trang / #1A73E8 / #4285F4 bi lech tong -> v4 ghi de het bang var(--...)
   => Doi dark/light chi can body.light-mode, khong can sua CSS tay
   => Sua luon loi v3: FAB day len bang bottom:168px lam 2 FAB trai chong nhau
      (locate 20 + layers 80 + compass 140 trong styles.css) -> doi sang translateY(-150px)
      de giu nguyen khoang cach xep chong doc cua FAB.
   ============================================================ */
(function mapStylesCssV4(){
  if (window._stylesMappedV4Done) return; window._stylesMappedV4Done = true;
  function inject(){
    if (document.getElementById('stylesMappedV4')) return;
    const st = document.createElement('style');
    st.id = 'stylesMappedV4';
    st.textContent = `
      /* ---------- TOP BAR: theo .floating-search + .fab-menu trong styles.css ---------- */
      html body #topBarSplit{
        top:calc(16px + var(--safe-top, 0px)) !important;
        left:16px !important; right:16px !important; gap:8px !important;
      }
      html body #topBarSplit .floating-search, html body #topBarSplit #searchBar{
        background:var(--card) !important;
        border:1px solid var(--border) !important;
        border-radius:24px !important;
        box-shadow:0 4px 15px rgba(0,0,0,.10) !important;
        color:var(--text) !important;
        font-family:var(--font-main) !important;
        height:52px !important; min-height:52px !important; max-height:52px !important;
        padding:0 6px 0 16px !important;
      }
      html body #topBarSplit .floating-search input{
        color:var(--text) !important; font-family:var(--font-main) !important;
        caret-color:var(--primary) !important;
      }
      html body #topBarSplit .floating-search input::placeholder{ color:var(--text-muted) !important; }
      /* X nho: dung --card-2 + --text-muted nhu .btn-clear-input / .settings-row */
      html body #topBarSplit .floating-search #searchClearBtn{
        background:var(--card-2) !important; color:var(--text-muted) !important;
      }
      /* Nut kinh lup: --primary #3b82f6, bong giong .fab-directions */
      html body #topBarSplit .floating-search #topSearchGoBtn{
        background:var(--primary) !important; color:#fff !important;
        box-shadow:0 6px 20px rgba(59,130,246,.40) !important;
      }
      /* Nut 3 gach: giong .fab-menu, bg var(--card) */
      html body #topBarSplit #mainMenuBtn, html body #topBarSplit #menuBtn, html body #topBarSplit .menu-btn{
        background:var(--card) !important; border:1px solid var(--border) !important;
        color:var(--text) !important; box-shadow:0 4px 15px rgba(0,0,0,.10) !important;
        font-family:var(--font-main) !important;
      }
      /* Goi y: dung top theo top bar moi, bg var(--card) nhu .suggestions-box */
      html body #suggestionsBox{
        top:calc(76px + var(--safe-top, 0px)) !important;
        background:var(--card) !important; border:1px solid var(--border) !important;
        font-family:var(--font-main) !important;
      }
      @media (max-width:640px){
        html body #topBarSplit{ left:12px !important; right:12px !important; }
      }

      /* ---------- BOTTOM SHEET: theo .dir-sheet / .poi-sheet ---------- */
      html body #homeBottomSheet{
        background:var(--card) !important;
        border:1px solid var(--border) !important; border-bottom:none !important;
        border-radius:20px 20px 0 0 !important;
        box-shadow:0 -10px 30px rgba(0,0,0,.20) !important;
        backdrop-filter:none !important; -webkit-backdrop-filter:none !important;
        padding:12px 16px calc(12px + var(--safe-bottom, 0px)) !important;
        font-family:var(--font-main) !important;
      }
      html body #homeBottomSheet .hb-handle{
        width:36px !important; height:4px !important; background:var(--border) !important; padding:6px 0 !important; background-clip:content-box !important;
      }
      html body #homeBottomSheet .hb-title{ color:var(--text) !important; font-family:var(--font-main) !important; }
      html body #homeBottomSheet .hb-subtitle{ color:var(--text-muted) !important; }
      html body #homeBottomSheet .hb-toggle{
        background:var(--card-2) !important; color:var(--text-muted) !important;
        border:1px solid var(--border) !important;
      }
      html body #homeBottomSheet .hb-action:active{ background:var(--bg-2) !important; }
      html body #homeBottomSheet .hb-label{ color:var(--text) !important; font-family:var(--font-main) !important; }

      /* Icon 5 nut: dung dung palette styles.css, khong dung palette Google nua */
      /* Chi duong: primary, giong .fab-rest-stop-filter / .layer-option.active */
      html body #homeBottomSheet .hb-icon--dir{
        background:linear-gradient(135deg,#3b82f6,#1d4ed8) !important;
        box-shadow:0 4px 15px rgba(59,130,246,.50) !important;
      }
      /* Quanh day: success, giong .poi-btn.save */
      html body #homeBottomSheet .hb-icon--nearby{
        background:linear-gradient(135deg,#10b981,#059669) !important;
        box-shadow:0 4px 15px rgba(16,185,129,.45) !important;
      }
      /* Them dia diem: warning, giong .hud-btn.swap */
      html body #homeBottomSheet .hb-icon--place{
        background:linear-gradient(135deg,#fbbf24,#f59e0b) !important;
        box-shadow:0 4px 15px rgba(245,158,11,.45) !important;
      }
      /* Them POI: voice, giong .profile-header gradient primary->voice */
      html body #homeBottomSheet .hb-icon--poi{
        background:linear-gradient(135deg,#a78bfa,#8b5cf6) !important;
        box-shadow:0 4px 15px rgba(139,92,246,.45) !important;
      }
      /* POI canh bao: danger -> orange, giong .fab-report */
      html body #homeBottomSheet .hb-icon--warn{
        background:linear-gradient(135deg,#ef4444,#f97316) !important;
        box-shadow:0 4px 15px rgba(239,68,68,.45) !important;
      }

      /* ---------- FAB CON LAI: day len bang translate, GIU khoang cach xep chong ---------- */
      /* styles.css: locate bottom 20, layers 80, compass 140, report 80, rest-stop 200 */
      /* Neu set tat ca bottom:168px thi locate + layers chong nhau -> dung translateY */
      html body:not(.navigating):not(.google-nav) #mainLocateBtn,
      html body:not(.navigating):not(.google-nav) #btnLayerMenu,
      html body:not(.navigating):not(.google-nav) #btnReport,
      html body:not(.navigating):not(.google-nav) #btnRestStopFilter,
      html body:not(.navigating):not(.google-nav) #btnCompass,
      html body:not(.navigating):not(.google-nav) .fab-compass{
        bottom:auto !important;
        transform:translateY(-150px) !important;
      }
      /* Layer menu mo tu nut Layers cung phai len tren sheet */
      html body .layer-menu{ bottom:calc(290px + var(--safe-bottom, 0px)) !important; }
      html body .zoom-hint-toast{ bottom:calc(300px + var(--safe-bottom, 0px)) !important; }

      @media (min-width:640px){
        html body #homeBottomSheet{ border-radius:20px 20px 0 0 !important; }
      }
    `;
    document.head.appendChild(st);
  }
  inject();
  // Dam bao sheet premium v3 da tao, neu chua co thi tao lai
  try{ if (!document.getElementById('homeBottomSheet') && typeof window.buildHomeBottomSheet === 'function') window.buildHomeBottomSheet(); }catch(e){}
  document.addEventListener('DOMContentLoaded', inject);
  setTimeout(inject, 500);
  window.applyStylesCssMapV4 = inject;
})();

/* ================= V5 ================= */
/* =====================================================
   Đường Việt - FIX LOCATED ME v5 - 2026-11-22
   Tra lai nut "Vi tri cua toi" / #mainLocateBtn
   - NAM NGOAI bottom sheet, KHONG dua vao bottom sheet
   - Loi v4: inject CSS bottom:auto + translateY(-150px) -> nut mat
   - Fix: inject CSS moi GHI DE v4 (bottom cu the + transform:none)
     + watchdog hien lai nut neu updateUIState() an no
     + neu nut bi xoa mat khoi DOM thi tao lai, giu nguyen handler goc
   Cach dung: paste file nay SAU app-v4-styles-mapped.js (cuoi file / truoc </body>)
   ===================================================== */
(function fixLocatedMeV5(){
  if (window._fixLocatedMeV5Done) return; window._fixLocatedMeV5Done = true;

  /* 1. CSS ghi de v4 - phai chay SAU stylesMappedV4 nen append sau */
  function injectFixCSS(){
    let st = document.getElementById('fixLocatedMeV5');
    if (!st){
      st = document.createElement('style'); st.id = 'fixLocatedMeV5';
      document.head.appendChild(st);
    }
    st.textContent = `
      /* Ghi de #stylesMappedV4 bi loi bottom:auto */
      html body:not(.navigating):not(.google-nav) #mainLocateBtn,
      html body:not(.navigating):not(.google-nav) .fab-locate{
        display:flex !important; visibility:visible !important; opacity:1 !important; pointer-events:auto !important;
        position:fixed !important; left:16px !important; right:auto !important; top:auto !important;
        bottom:calc(168px + var(--safe-bottom, 0px)) !important;
        transform:none !important;
        width:50px !important; height:50px !important; min-width:50px !important; min-height:50px !important;
        border-radius:50% !important; background:var(--card) !important;
        border:1px solid var(--border) !important; color:var(--text) !important;
        align-items:center !important; justify-content:center !important;
        font-size:1.3rem !important; box-shadow:0 4px 15px rgba(0,0,0,.10) !important;
        z-index:1100 !important;
      }
      html body:not(.navigating):not(.google-nav) #btnLayerMenu,
      html body:not(.navigating):not(.google-nav) .fab-layers{
        bottom:calc(230px + var(--safe-bottom, 0px)) !important; transform:none !important;
      }
      html body:not(.navigating):not(.google-nav) #btnCompass,
      html body:not(.navigating):not(.google-nav) .fab-compass{
        bottom:calc(290px + var(--safe-bottom, 0px)) !important; transform:none !important;
      }
      html body:not(.navigating):not(.google-nav) #btnReport,
      html body:not(.navigating):not(.google-nav) .fab-report{
        bottom:calc(230px + var(--safe-bottom, 0px)) !important; transform:none !important;
      }
      html body:not(.navigating):not(.google-nav) #btnRestStopFilter,
      html body:not(.navigating):not(.google-nav) .fab-rest-stop-filter{
        bottom:calc(350px + var(--safe-bottom, 0px)) !important; transform:none !important;
      }
      /* Locate KHONG nam trong bottom sheet */
      #homeBottomSheet #mainLocateBtn, #homeBottomSheet .fab-locate{ display:none !important; }
    `;
  }

  /* 2. Tao lai nut neu bi xoa mat - giu nguyen id + class goc de handler cu an theo */
  function ensureLocatedBtn(){
    try{
      // Dang dan duong / google-nav thi de logic nav tu xu ly, khong ep hien o day
      if (document.body.classList.contains('navigating') || document.body.classList.contains('google-nav')) return;
      // Neu nut con trong bottom sheet (bi keo nham vao) thi loi ra ngoai body
      const inSheet = document.querySelector('#homeBottomSheet #mainLocateBtn, #homeBottomSheet .fab-locate');
      if (inSheet){
        inSheet.remove();
      }
      let btn = document.getElementById('mainLocateBtn');
      if (!btn){
        // Tim theo class neu id bi doi
        btn = document.querySelector('.fab-locate');
        if (btn) btn.id = 'mainLocateBtn';
      }
      if (!btn){
        btn = document.createElement('button');
        btn.id = 'mainLocateBtn';
        btn.className = 'fab-locate';
        btn.type = 'button';
        btn.setAttribute('aria-label', 'Vị trí của tôi');
        btn.title = 'Vị trí của tôi';
        btn.innerHTML = '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg>';
        document.body.appendChild(btn);
        // Gan lai handler: thu cac ham goc neu co, fallback ve geolocation + map
        btn.addEventListener('click', ()=>{
          try{
            if (typeof window.locateUser === 'function') return window.locateUser();
            if (typeof window.goToMyLocation === 'function') return window.goToMyLocation();
            if (typeof window.recenterToUser === 'function') return window.recenterToUser();
            if (typeof window.centerOnUser === 'function') return window.centerOnUser();
            if (typeof window.recenterToRouteView === 'function') return window.recenterToRouteView();
          }catch(e){}
          try{
            // Fallback: dung lastUserPos / geolocation de flyTo
            if (typeof lastUserPos !== 'undefined' && lastUserPos && lastUserPos.lat && typeof map !== 'undefined' && map){
              if (map.flyTo) return map.flyTo({ center:[lastUserPos.lng, lastUserPos.lat], zoom: Math.max(map.getZoom ? map.getZoom() : 16, 16) });
              if (map.setCenter) return map.setCenter({ lat:lastUserPos.lat, lng:lastUserPos.lng });
            }
          }catch(e){}
          try{
            if (navigator.geolocation){
              navigator.geolocation.getCurrentPosition((pos)=>{
                try{
                  if (typeof map !== 'undefined' && map && map.flyTo) map.flyTo({ center:[pos.coords.longitude, pos.coords.latitude], zoom:16 });
                }catch(e){}
              });
            }
          }catch(e){}
        });
      } else {
        // Nut con ton tai nhung bi an bang inline style (updateUIState) -> mo lai
        if (btn.style.display === 'none') btn.style.display = '';
        if (btn.style.visibility === 'hidden') btn.style.visibility = '';
        if (btn.style.opacity === '0') btn.style.opacity = '';
        btn.style.pointerEvents = '';
        // Dam bao khong bi bottom:auto / translateY(-150px) cua v4 con sot trong inline style
        if (btn.style.bottom === 'auto') btn.style.bottom = '';
        if (btn.style.transform) btn.style.transform = '';
        // Neu nut dang nam trong sheet (truong hop DOM bi move) -> dua ra body
        if (btn.closest && btn.closest('#homeBottomSheet')){
          document.body.appendChild(btn);
        }
        // Neu nut bi mat icon do innerHTML bi ghi de -> khoi phuc icon
        if (!btn.innerHTML || !btn.innerHTML.trim()){
          btn.innerHTML = '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg>';
        }
      }
    }catch(e){}
  }

  /* 3. Chay + watchdog: v4 inject lai sau 500ms nen phai inject sau no + kiem tra dinh ky */
  function run(){
    injectFixCSS();
    ensureLocatedBtn();
  }
  run();
  document.addEventListener('DOMContentLoaded', run);
  setTimeout(run, 100);
  setTimeout(run, 500);   // sau v4 inject
  setTimeout(run, 1000);
  // Watchdog nhe: neu updateUIState / search / menu an nut thi hien lai, khong chay lien tuc
  setInterval(()=>{
    try{
      if (document.body.classList.contains('navigating') || document.body.classList.contains('google-nav')) return;
      const btn = document.getElementById('mainLocateBtn') || document.querySelector('.fab-locate');
      if (!btn) { ensureLocatedBtn(); injectFixCSS(); return; }
      const cs = window.getComputedStyle(btn);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0'){
        ensureLocatedBtn();
      }
    }catch(e){}
  }, 1500);
  // Bam vao search / menu / dong sheet xong thi hien lai ngay
  document.addEventListener('click', (e)=>{
    try{
      const t = e.target && e.target.closest ? e.target.closest('#hbToggle, #hbHandle, #mainMenuBtn, .floating-search, #searchClearBtn, #topSearchGoBtn') : null;
      if (t) setTimeout(run, 120);
    }catch(e){}
  });
})();

/* ================= V6 ================= */
/* =====================================================
   Đường Việt - FIX LA BAN + LOCATED v6 - 2026-11-22
   Tra lai nut La ban #btnCompass + Vi tri #mainLocateBtn
   - CA 2 DEU NAM NGOAI bottom sheet, KHONG dua vao sheet
   - Loi v4: inject bottom:auto + translateY(-150px) -> ca 2 nut bay mat
   - Fix: inject CSS moi SAU v4 (bottom cu the + transform:none)
     + watchdog hien lai neu bi an
     + neu nut bi xoa mat khoi DOM thi tao lai, giu nguyen id/class goc
   Cach dung: paste file nay SAU app-v4 + app-v5 (cuoi file / truoc </body>)
   Neu da co v5 thi chi can them v6 nay, no fix ca 2 nut luon.
   ===================================================== */
(function fixFabV6(){
  if (window._fixFabV6Done) return; window._fixFabV6Done = true;

  function injectFixCSS(){
    let st = document.getElementById('fixFabV6');
    if (!st){ st = document.createElement('style'); st.id = 'fixFabV6'; document.head.appendChild(st); }
    st.textContent = `
      html body:not(.navigating):not(.google-nav) #mainLocateBtn,
      html body:not(.navigating):not(.google-nav) .fab-locate{
        display:flex !important; visibility:visible !important; opacity:1 !important; pointer-events:auto !important;
        position:fixed !important; left:16px !important; right:auto !important; top:auto !important;
        bottom:calc(168px + var(--safe-bottom, 0px)) !important; transform:none !important;
        width:50px !important; height:50px !important; border-radius:50% !important;
        background:var(--card) !important; border:1px solid var(--border) !important; color:var(--text) !important;
        z-index:1100 !important;
      }
      html body:not(.navigating):not(.google-nav) #btnCompass,
      html body:not(.navigating):not(.google-nav) .fab-compass{
        display:flex !important; visibility:visible !important; opacity:1 !important; pointer-events:auto !important;
        position:fixed !important; left:16px !important; right:auto !important; top:auto !important;
        bottom:calc(290px + var(--safe-bottom, 0px)) !important; transform:none !important;
        width:52px !important; height:52px !important; border-radius:50% !important;
        background:var(--card) !important; backdrop-filter:none !important; -webkit-backdrop-filter:none !important;
        border:1px solid rgba(255,255,255,.1) !important; color:var(--text) !important;
        z-index:1100 !important;
      }
      html body:not(.navigating):not(.google-nav) #btnLayerMenu,
      html body:not(.navigating):not(.google-nav) .fab-layers{
        bottom:calc(230px + var(--safe-bottom, 0px)) !important; transform:none !important;
      }
      html body:not(.navigating):not(.google-nav) #btnReport,
      html body:not(.navigating):not(.google-nav) .fab-report{
        bottom:calc(230px + var(--safe-bottom, 0px)) !important; transform:none !important;
      }
      html body:not(.navigating):not(.google-nav) #btnRestStopFilter,
      html body:not(.navigating):not(.google-nav) .fab-rest-stop-filter{
        bottom:calc(350px + var(--safe-bottom, 0px)) !important; transform:none !important;
      }
      html body #btnCompass #compassNeedle, html body #btnCompass .compass-needle{
        display:block !important; visibility:visible !important; opacity:1 !important;
        width:24px !important; height:24px !important;
      }
      #homeBottomSheet #btnCompass, #homeBottomSheet .fab-compass,
      #homeBottomSheet #mainLocateBtn, #homeBottomSheet .fab-locate{ display:none !important; }
    `;
  }

  function clearBadInline(el){
    if (!el) return;
    if (el.style.display === 'none') el.style.display = '';
    if (el.style.visibility === 'hidden') el.style.visibility = '';
    if (el.style.opacity === '0') el.style.opacity = '';
    el.style.pointerEvents = '';
    if (el.style.bottom === 'auto') el.style.bottom = '';
    if (el.style.transform) el.style.transform = '';
    if (el.closest && el.closest('#homeBottomSheet')) document.body.appendChild(el);
  }

  function ensureCompass(){
    // [v178] User doi y, muon lay lai la ban — bo guard return cua v176.
    try{
      if (document.body.classList.contains('navigating') || document.body.classList.contains('google-nav')) return;
      // Neu la ban bi keo nham vao sheet thi loi ra
      const inSheet = document.querySelector('#homeBottomSheet #btnCompass, #homeBottomSheet .fab-compass');
      if (inSheet) inSheet.remove();

      let btn = document.getElementById('btnCompass');
      if (!btn){
        btn = document.querySelector('.fab-compass');
        if (btn) btn.id = 'btnCompass';
      }
      if (!btn){
        btn = document.createElement('button');
        btn.id = 'btnCompass';
        btn.className = 'fab-compass';
        btn.type = 'button';
        btn.setAttribute('aria-label', 'La bàn - Về hướng Bắc');
        btn.title = 'La bàn - Bấm để về hướng Bắc';
        // Giong cau truc goc: .compass-bg + #compassNeedle (de updateCompassNeedle() xoay duoc)
        btn.innerHTML = '<div class="compass-bg"></div>'
          + '<svg id="compassNeedle" class="compass-needle" width="24" height="24" viewBox="0 0 24 24" fill="none">'
          + '<path d="M12 2 L15.5 12 L12 10 L8.5 12 Z" fill="#ef4444"/>'
          + '<path d="M12 22 L15.5 12 L12 14 L8.5 12 Z" fill="#e5e7eb"/>'
          + '<circle cx="12" cy="12" r="1.8" fill="#fff"/></svg>';
        document.body.appendChild(btn);
      } else {
        clearBadInline(btn);
        if (!btn.innerHTML || !btn.innerHTML.trim()){
          btn.innerHTML = '<div class="compass-bg"></div>'
            + '<svg id="compassNeedle" class="compass-needle" width="24" height="24" viewBox="0 0 24 24" fill="none">'
            + '<path d="M12 2 L15.5 12 L12 10 L8.5 12 Z" fill="#ef4444"/>'
            + '<path d="M12 22 L15.5 12 L12 14 L8.5 12 Z" fill="#e5e7eb"/>'
            + '<circle cx="12" cy="12" r="1.8" fill="#fff"/></svg>';
        }
      }
      // Dam bao kim la ban ton tai - neu mat thi tao lai trong nut
      let needle = document.getElementById('compassNeedle');
      if (!needle){
        needle = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        needle.setAttribute('id', 'compassNeedle');
        needle.setAttribute('class', 'compass-needle');
        needle.setAttribute('width', '24'); needle.setAttribute('height', '24');
        needle.setAttribute('viewBox', '0 0 24 24');
        needle.innerHTML = '<path d="M12 2 L15.5 12 L12 10 L8.5 12 Z" fill="#ef4444"/><path d="M12 22 L15.5 12 L12 14 L8.5 12 Z" fill="#e5e7eb"/><circle cx="12" cy="12" r="1.8" fill="#fff"/>';
        btn.appendChild(needle);
      }
      // Gan click 1 lan: bam la ban -> ve huong Bac (giong window.resetNorth goc)
      if (!btn._fixCompassV6){
        btn._fixCompassV6 = true;
        btn.addEventListener('click', ()=>{
          try{
            if (typeof window.resetNorth === 'function') return window.resetNorth();
            if (typeof map !== 'undefined' && map && map.easeTo) return map.easeTo({ bearing: 0, pitch: 0, duration: 600 });
          }catch(e){}
        });
      }
      // Cap nhat kim ngay neu map co bearing
      try{
        if (typeof map !== 'undefined' && map && map.getBearing && needle){
          needle.style.transform = 'rotate(' + (-map.getBearing()) + 'deg)';
        }
      }catch(e){}
    }catch(e){}
  }

  function ensureLocate(){
    try{
      if (document.body.classList.contains('navigating') || document.body.classList.contains('google-nav')) return;
      const inSheet = document.querySelector('#homeBottomSheet #mainLocateBtn, #homeBottomSheet .fab-locate');
      if (inSheet) inSheet.remove();
      let btn = document.getElementById('mainLocateBtn');
      if (!btn){
        btn = document.querySelector('.fab-locate');
        if (btn) btn.id = 'mainLocateBtn';
      }
      if (!btn){
        btn = document.createElement('button');
        btn.id = 'mainLocateBtn'; btn.className = 'fab-locate'; btn.type = 'button';
        btn.setAttribute('aria-label', 'Vị trí của tôi'); btn.title = 'Vị trí của tôi';
        btn.innerHTML = '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg>';
        document.body.appendChild(btn);
        btn.addEventListener('click', ()=>{
          try{
            if (typeof window.locateUser === 'function') return window.locateUser();
            if (typeof window.goToMyLocation === 'function') return window.goToMyLocation();
            if (typeof window.recenterToUser === 'function') return window.recenterToUser();
          }catch(e){}
          try{
            if (typeof lastUserPos !== 'undefined' && lastUserPos && lastUserPos.lat && typeof map !== 'undefined' && map && map.flyTo){
              return map.flyTo({ center:[lastUserPos.lng, lastUserPos.lat], zoom:16 });
            }
          }catch(e){}
        });
      } else {
        clearBadInline(btn);
        if (!btn.innerHTML || !btn.innerHTML.trim()) btn.innerHTML = '<svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg>';
      }
    }catch(e){}
  }

  function run(){ injectFixCSS(); ensureCompass(); ensureLocate(); }
  run();
  document.addEventListener('DOMContentLoaded', run);
  setTimeout(run, 100);
  setTimeout(run, 500);
  setTimeout(run, 1000);
  setInterval(()=>{
    try{
      if (document.body.classList.contains('navigating') || document.body.classList.contains('google-nav')) return;
      // [v178] Theo doi ca nut Vi tri va La ban (la ban da lay lai).
      const loc = document.getElementById('mainLocateBtn') || document.querySelector('.fab-locate');
      const cmp = document.getElementById('btnCompass') || document.querySelector('.fab-compass');
      if (!loc || !cmp){ run(); return; }
      const cs2 = window.getComputedStyle(loc);
      const cs3 = window.getComputedStyle(cmp);
      if (cs2.display === 'none' || cs2.visibility === 'hidden' || cs3.display === 'none' || cs3.visibility === 'hidden'){ run(); }
    }catch(e){}
  }, 1500);
  document.addEventListener('click', (e)=>{
    try{
      const t = e.target && e.target.closest ? e.target.closest('#hbToggle, #hbHandle, #mainMenuBtn, .floating-search, #searchClearBtn, #topSearchGoBtn') : null;
      if (t) setTimeout(run, 120);
    }catch(e){}
  });
})();

/* ================= V7 ================= */
/* =====================================================
   Đường Việt - V7 SHEET NOI + CUM FAB DINH LIEN - 2026-11-22
   Van de cu: La ban cach Vi tri 122px, sheet bit kin day, map bi che
   Moi:
   - Sheet: floating card (cach day 12px, bo 28px), thu gon chi con header
   - Cum trai: [La ban | - | Vi tri] trong 1 pill dung, gap 2px, dinh sat mep tren sheet
   - Cum phai: [Layers | Bao cao | Tram dung] trong 1 pill dung, doi xung
   - CA 2 CUM NAM NGOAI bottom sheet (DOM rieng), chi nhin nhu dinh vao sheet
   - Cum tu ha / nang theo sheet khi mo / thu gon (JS tinh bottom = sheet height + 16)
   Cach dung: paste SAU v4 + v5 + v6
   ===================================================== */
(function fabClusterV7(){
  if (window._fabClusterV7Done) return; window._fabClusterV7Done = true;

  function injectCSS(){
    let st = document.getElementById('fabClusterV7');
    if (!st){ st = document.createElement('style'); st.id = 'fabClusterV7'; document.head.appendChild(st); }
    st.textContent = `
      html body:not(.navigating):not(.google-nav) #homeBottomSheet{
        left:12px !important; right:12px !important; bottom:calc(12px + var(--safe-bottom, 0px)) !important;
        border-radius:28px !important; border:1px solid var(--border) !important;
        box-shadow:0 12px 32px rgba(0,0,0,.22) !important; backdrop-filter:none !important; -webkit-backdrop-filter:none !important;
      }
      html body:not(.navigating):not(.google-nav) #fabClusterLeft,
      html body:not(.navigating):not(.google-nav) #fabClusterRight{
        position:fixed !important; z-index:1100 !important; display:flex !important; flex-direction:column !important; gap:2px !important;
        background:var(--card) !important; border:1px solid var(--border) !important;
        border-radius:28px !important; padding:4px !important; box-shadow:0 8px 24px rgba(0,0,0,.18) !important;
      }
      html body:not(.navigating):not(.google-nav) #fabClusterLeft{ left:16px !important; }
      html body:not(.navigating):not(.google-nav) #fabClusterRight{ right:16px !important; }
      html body:not(.navigating):not(.google-nav) #fabClusterLeft #btnCompass,
      html body:not(.navigating):not(.google-nav) #fabClusterLeft #mainLocateBtn,
      html body:not(.navigating):not(.google-nav) #fabClusterRight #btnLayerMenu,
      html body:not(.navigating):not(.google-nav) #fabClusterRight #btnReport,
      html body:not(.navigating):not(.google-nav) #fabClusterRight #btnRestStopFilter{
        position:static !important; bottom:auto !important; transform:none !important;
        width:48px !important; height:48px !important; border-radius:50% !important;
        border:none !important; box-shadow:none !important; background:transparent !important;
        display:flex !important; visibility:visible !important; opacity:1 !important;
      }
      html body:not(.navigating):not(.google-nav) #fabClusterLeft #mainLocateBtn{ background:var(--card-2) !important; }
      html body:not(.navigating):not(.google-nav) #fabClusterRight #btnReport{
        background:linear-gradient(135deg,var(--danger),#f97316) !important; color:#fff !important;
      }
      html body #fabClusterLeft .fab-divider, html body #fabClusterRight .fab-divider{
        height:1px !important; background:var(--border) !important; margin:2px 10px !important;
      }
      #homeBottomSheet #fabClusterLeft, #homeBottomSheet #fabClusterRight{ display:none !important; }
    `;
  }

  function getBtn(id, cls){
    let b = document.getElementById(id);
    if (!b && cls) b = document.querySelector(cls);
    if (b && !b.id) b.id = id;
    return b;
  }

  function ensureClusters(){
    try{
      if (document.body.classList.contains('navigating') || document.body.classList.contains('google-nav')) return;
      // Neu cum bi keo nham vao sheet thi loi ra body
      const inSheet = document.querySelector('#homeBottomSheet #fabClusterLeft, #homeBottomSheet #fabClusterRight');
      if (inSheet) inSheet.remove();

      let left = document.getElementById('fabClusterLeft');
      if (!left){ left = document.createElement('div'); left.id = 'fabClusterLeft'; document.body.appendChild(left); }
      let right = document.getElementById('fabClusterRight');
      if (!right){ right = document.createElement('div'); right.id = 'fabClusterRight'; document.body.appendChild(right); }

      // Cum trai: La ban tren, Vi tri duoi - move giu nguyen handler (appendChild khong mat listener)
      const compass = getBtn('btnCompass', '.fab-compass');
      const locate = getBtn('mainLocateBtn', '.fab-locate');
      if (compass && compass.parentNode !== left) left.appendChild(compass);
      if (locate && locate.parentNode !== left) left.appendChild(locate);
      // Divider giua 2 nut, chi tao 1 lan
      if (compass && locate && !left.querySelector('.fab-divider')){
        const div = document.createElement('div'); div.className = 'fab-divider';
        left.insertBefore(div, locate);
      }
      // Dam bao thu tu: La ban -> divider -> Vi tri
      if (compass && locate){
        if (left.firstChild !== compass) left.insertBefore(compass, left.firstChild);
        const div = left.querySelector('.fab-divider');
        if (div && div.nextSibling !== locate) left.insertBefore(div, locate);
      }
      // Xoa inline style cu (bottom:auto / translateY / display:none) de pill quan ly
      [compass, locate].forEach(b=>{
        if (!b) return;
        if (b.style.bottom === 'auto') b.style.bottom = '';
        if (b.style.transform) b.style.transform = '';
        if (b.style.display === 'none') b.style.display = '';
        if (b.style.position === 'fixed') b.style.position = '';
        b.style.left = ''; b.style.right = '';
      });

      // Cum phai: Layers -> Bao cao -> Tram dung
      const layers = getBtn('btnLayerMenu', '.fab-layers');
      const report = getBtn('btnReport', '.fab-report');
      const rest = getBtn('btnRestStopFilter', '.fab-rest-stop-filter');
      [layers, report, rest].forEach(b=>{
        if (b && b.parentNode !== right) right.appendChild(b);
        if (!b) return;
        if (b.style.bottom === 'auto') b.style.bottom = '';
        if (b.style.transform) b.style.transform = '';
        if (b.style.display === 'none') b.style.display = '';
        b.style.position = ''; b.style.left = ''; b.style.right = '';
      });
      // Divider giua cac nut phai
      if (layers && report && !right.querySelector('.fab-divider')){
        // Them 2 divider: sau Layers, sau Report
        const d1 = document.createElement('div'); d1.className = 'fab-divider';
        const d2 = document.createElement('div'); d2.className = 'fab-divider';
        right.insertBefore(d1, report);
        right.insertBefore(d2, rest);
      }

      updateClusterBottom();
    }catch(e){}
  }

  var dkPeekH = 0;
  function updateClusterBottom(){
    try{
      const sheet = document.getElementById('homeBottomSheet');
      const left = document.getElementById('fabClusterLeft');
      const right = document.getElementById('fabClusterRight');
      if (!sheet || !left) return;
      if (document.body.classList.contains('navigating') || document.body.classList.contains('google-nav')) return;
      // Sheet noi: bottom 12 + safe-bottom, chieu cao thuc te + 16 gap = cum dinh sat mep tren sheet
      // Cum nut CHI theo chieu cao luc sheet o nac peek; sheet mo len DE LEN cum nut, khong day cum chay theo (lenh Le 2026-11-26).
      if (sheet.classList.contains('hb-collapsed')) dkPeekH = sheet.offsetHeight || dkPeekH || 140;
      const h = dkPeekH || 140;
      const safe = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom') || '0', 10) || 0;
      const bottom = 12 + safe + h + 12; // 12 (sheet bottom) + h + 12 gap
      left.style.bottom = bottom + 'px';
      if (right) right.style.bottom = bottom + 'px';
      // Khi sheet thu gon (chi con header) thi cum tu ha xuong, khong treo lo lung giua map
      // Khi sheet an (hb-hidden) thi cum cung ha xuong sat day
      if (sheet.classList.contains('hb-hidden')){
        left.style.bottom = 'calc(28px + var(--safe-bottom, 0px))';
        if (right) right.style.bottom = 'calc(28px + var(--safe-bottom, 0px))';
      }
    }catch(e){}
  }

  function run(){ injectCSS(); ensureClusters(); setTimeout(updateClusterBottom, 50); setTimeout(updateClusterBottom, 300); }
  run();
  document.addEventListener('DOMContentLoaded', run);
  setTimeout(run, 200); setTimeout(run, 800); setTimeout(run, 1500);
  // Sheet thu / mo -> cum chay theo sheet (transition mem)
  document.addEventListener('click', (e)=>{
    try{
      const t = e.target && e.target.closest ? e.target.closest('#hbToggle, #hbHandle, #homeBottomSheet .hb-head') : null;
      if (t){ setTimeout(updateClusterBottom, 30); setTimeout(updateClusterBottom, 320); }
    }catch(e){}
  });
  // Theo doi sheet doi class hb-collapsed / hb-hidden
  try{
    const obs = new MutationObserver(()=> setTimeout(updateClusterBottom, 30));
    const sheet = document.getElementById('homeBottomSheet');
    if (sheet) obs.observe(sheet, { attributes:true, attributeFilter:['class'] });
    else setTimeout(()=>{ const s2 = document.getElementById('homeBottomSheet'); if (s2) obs.observe(s2, { attributes:true, attributeFilter:['class'] }); }, 1000);
  }catch(e){}
  window.addEventListener('resize', updateClusterBottom);
  // Watchdog: neu nut bi tach khoi cum (do patch cu) thi gom lai
  setInterval(()=>{
    try{
      if (document.body.classList.contains('navigating') || document.body.classList.contains('google-nav')) return;
      const compass = document.getElementById('btnCompass');
      const locate = document.getElementById('mainLocateBtn');
      const left = document.getElementById('fabClusterLeft');
      if (!left || (compass && compass.parentNode !== left) || (locate && locate.parentNode !== left)) ensureClusters();
      else updateClusterBottom();
    }catch(e){}
  }, 2000);
  window.updateFabClusterV7 = updateClusterBottom;
})();


/* ================= V8 ROUTE PREVIEW ================= */
/* =====================================================
   Đường Việt - V8 ROUTE PREVIEW GIONG GOOGLE MAPS - 2026-11-22
   Flow moi:
   - Bam Chi duong / fetchAndShowRouteOptions() -> hien preview, KHONG dan ngay
   - Map: 3 tuyen cung luc, moi tuyen co nhan "9 phut" + so 1 2 3
     + Tuyen duoc chon: tim dam #4338CA/#1d4ed8, width 9, pill xanh dam
     + Tuyen chua chon: xanh nhat #93c5fd / xam, width 5, pill trang
   - Bam vao tuyen / chip 1 2 3 / nhan tren map -> chi DOI tuyen duoc chon, chua dan
   - Bam Bat dau -> moi dan tuyen da chon (giong selectRouteOption cu)
   - Bam X / dong -> huy preview, ve map binh thuong
   Ghi de: fetchAndShowRouteOptions, selectRouteOption, closeRouteOptions
   Cach dung: paste SAU app.js FULL (v4+v5+v6+v7)
   ===================================================== */
(function routePreviewV8(){
  if (window._routePreviewV8Done) return; window._routePreviewV8Done = true;

  let previewRoutes = [];
  let previewSelected = 0;
  let previewMarkers = [];
  let previewFetching = false;

  function isNav(){
    try{
      return (typeof isNavigating !== 'undefined' && isNavigating) ||
        (document.body && (document.body.classList.contains('google-nav') || document.body.classList.contains('navigating')));
    }catch(e){ return false; }
  }
  function fmtDist(m){ return (m/1000).toFixed(1) + ' km'; }
  function fmtDur(s){
    const min = Math.round(s/60);
    if (min < 60) return min + ' phút';
    const h = Math.floor(min/60), m = min % 60;
    return h + ' giờ' + (m ? ' ' + m + ' phút' : '');
  }
  function vehicleName(){
    try{
      const mode = (typeof currentVehicleMode !== 'undefined' && currentVehicleMode) || 'motorcycle';
      if (typeof VEHICLE_LABELS !== 'undefined' && VEHICLE_LABELS[mode]) {
        const label = VEHICLE_LABELS[mode];
        // Giong anh: "Xe mo to hai banh..." - giu nguyen label goc, them "hai banh" cho xe may
        if (mode === 'motorcycle') return 'Xe mô tô hai bánh';
        return 'Xe ' + label;
      }
      return 'Xe mô tô hai bánh';
    }catch(e){ return 'Xe mô tô hai bánh'; }
  }
  function vehicleIcon(){
    try{
      const mode = (typeof currentVehicleMode !== 'undefined' && currentVehicleMode) || 'motorcycle';
      if (mode === 'walking') return '🚶';
      if (mode === 'bicycle') return '🚲';
      if (mode === 'bus') return '🚌';
      if (mode === 'truck') return '🚚';
      if (mode === 'driving' || mode === 'driving-traffic' || mode === 'hd') return '🚗';
      return '🏍️';
    }catch(e){ return '🏍️'; }
  }

  /* --- Sheet preview --- */
  function ensureSheet(){
    let sheet = document.getElementById('routePreviewSheet');
    if (sheet) return sheet;
    sheet = document.createElement('div');
    sheet.id = 'routePreviewSheet';
    sheet.innerHTML = `
      <div class="rp-handle"></div>
      <div class="rp-top">
        <div class="rp-vehicle">
          <span class="rp-vehicle-icon" id="rpVehicleIcon">🏍️</span>
          <span class="rp-vehicle-text">
            <span class="rp-vehicle-name" id="rpVehicleName">Xe mô tô hai bánh</span>
            <span class="rp-vehicle-sub" id="rpVehicleSub">—</span>
          </span>
        </div>
        <div class="rp-top-btns">
          <button type="button" class="rp-icon-btn" id="rpShareBtn" title="Chia sẻ">↗</button>
          <button type="button" class="rp-icon-btn" id="rpCloseBtn" title="Đóng">✕</button>
        </div>
      </div>
      <div class="rp-dest-wx" id="rpDestWx" style="display:none"></div>
      <div class="rp-chips" id="rpChips"></div>
      <div class="rp-toll" id="rpToll" style="display:none"></div>
      <div class="rp-actions">
        <button type="button" class="rp-start-btn" id="rpStartBtn">▶&nbsp;Bắt đầu</button>
        <button type="button" class="rp-action-btn" id="rpExitBtn">✕&nbsp;Thoát</button>
        <button type="button" class="rp-action-btn" id="rpAddStopBtn">📍&nbsp;Thêm điểm dừng</button>
        <button type="button" class="rp-action-btn" id="rpShareBtn2">↗&nbsp;Chia sẻ</button>
      </div>
    `;
    document.body.appendChild(sheet);
    // Bắt đầu -> dan tuyen da chon
    sheet.querySelector('#rpStartBtn').addEventListener('click', confirmStartSelected);
    // Đóng
    sheet.querySelector('#rpCloseBtn').addEventListener('click', closePreview);
    sheet.querySelector('#rpExitBtn').addEventListener('click', closePreview);
    // Chia sẻ
    const doShare = ()=>{
      try{
        if (typeof window.shareRoute === 'function') return window.shareRoute();
        if (navigator.share) return navigator.share({ title:'Đường Việt', text:'Tuyến đường Đường Việt', url: location.href });
        if (typeof showCustomToast === 'function') showCustomToast('Đã copy link tuyến đường', 'success');
      }catch(e){}
    };
    sheet.querySelector('#rpShareBtn').addEventListener('click', doShare);
    sheet.querySelector('#rpShareBtn2').addEventListener('click', doShare);
    // Thêm điểm dừng -> mo dirSheet / goi ham goc neu co
    sheet.querySelector('#rpAddStopBtn').addEventListener('click', ()=>{
      try{
        const ds = document.getElementById('dirSheet');
        if (ds) ds.classList.add('open');
        if (typeof showCustomToast === 'function') showCustomToast('Thêm điểm dừng trong ô Điểm đến', 'info');
      }catch(e){}
    });
    return sheet;
  }

  function openSheet(){
    const s = ensureSheet();
    s.classList.add('rp-open');
    document.body.classList.add('rp-preview-open');
    // CHE DO CHON DUONG: an sheet Tinh nang nhanh + dong popup/goi y dang mo
    try{ const home = document.getElementById('homeBottomSheet'); if (home) home.classList.add('hb-hidden'); }catch(e){}
    try{ if (typeof closePopupSmoothly === 'function' && touchMarker) closePopupSmoothly(touchMarker); }catch(e){}
    try{ const sb = document.getElementById('suggestionsBox'); if (sb) sb.classList.remove('show'); }catch(e){}
  }
  function closePreview(){
    try{
      const s = document.getElementById('routePreviewSheet');
      if (s) s.classList.remove('rp-open');
      document.body.classList.remove('rp-preview-open');
      clearPreviewLayers();
      // Hien lai sheet Tinh nang nhanh
      const home = document.getElementById('homeBottomSheet');
      if (home) home.classList.remove('hb-hidden');
    }catch(e){}
  }

  /* --- Map: xoa + ve lai preview --- */
  function clearPreviewLayers(){
    try{
      // Xoa layer/source preview cu (route-opt-*)
      if (typeof map !== 'undefined' && map){
        // Lay danh sach layer hien co de xoa an toan
        let layers = [];
        try{ layers = map.getStyle ? Object.keys(map.getStyle().layers || {}).map(k=>map.getStyle().layers[k].id) : []; }catch(e){}
        // Fallback: thu xoa toi 8 index
        for (let i=0;i<8;i++){
          ['route-opt-layer-','rp-route-layer-','rp-route-casing-'].forEach(prefix=>{
            const id = prefix + i;
            try{ if (map.getLayer(id)) map.removeLayer(id); }catch(e){}
          });
          ['route-opt-src-','rp-route-src-'].forEach(prefix=>{
            const id = prefix + i;
            try{ if (map.getSource(id)) map.removeSource(id); }catch(e){}
          });
        }
        // Neu getStyle lay duoc thi xoa het rp-*
        layers.forEach(id=>{
          if (id && id.indexOf('rp-route-')===0){
            try{ if (map.getLayer(id)) map.removeLayer(id); }catch(e){}
          }
        });
        // [FIX 2026-11-25] Xoa ca source casing 'rp-route-src-N-casing': neu con sot, addSource trung id se throw lam drawPreviewRoutes dung giua chung -> tuyen dang chon mat net ve.
        try{ var _dkStS = (map.getStyle) ? map.getStyle() : null; var _dkSrcIds = (_dkStS && _dkStS.sources) ? Object.keys(_dkStS.sources) : []; _dkSrcIds.forEach(function(sid){ if (sid && sid.indexOf('rp-route-src-') === 0){ try{ if (map.getSource(sid)) map.removeSource(sid); }catch(e){} } }); }catch(e){}
      }
    }catch(e){}
    try{
      previewMarkers.forEach(m=>{ try{ m.remove(); }catch(e){} });
      previewMarkers = [];
    }catch(e){}
    try{
      if (typeof routeOptionBadges !== 'undefined' && Array.isArray(routeOptionBadges)){
        routeOptionBadges.forEach(m=>{ try{ m.remove(); }catch(e){} });
        routeOptionBadges = [];
      }
    }catch(e){}
    try{ if (typeof clearRouteOptionLayers === 'function') clearRouteOptionLayers(); }catch(e){}
  }

  function drawPreviewRoutes(){
    try{
      if (typeof map === 'undefined' || !map || !previewRoutes.length) return;
      clearPreviewLayers();
      const bounds = new maplibregl.LngLatBounds();
      // Ve tuyen chua chon truoc, tuyen duoc chon sau de nam tren
      const order = previewRoutes.map((_,i)=>i).filter(i=>i!==previewSelected).concat([previewSelected]);
      order.forEach(index=>{
        const r = previewRoutes[index];
        if (!r || !r.geometry || !r.geometry.coordinates) return;
        const lngLat = r.geometry.coordinates.map(c=>[c[1], c[0]]);
        lngLat.forEach(p=> bounds.extend(p));
        const isSel = index === previewSelected;
        // Casing trang cho tuyen duoc chon de noi tren nen map
        if (isSel){
          map.addSource('rp-route-src-' + index + '-casing', { type:'geojson', data:{ type:'Feature', geometry:{ type:'LineString', coordinates: lngLat } } });
          map.addLayer({ id:'rp-route-casing-' + index, type:'line', source:'rp-route-src-' + index + '-casing', layout:{ 'line-join':'round', 'line-cap':'round' }, paint:{ 'line-color':'#ffffff', 'line-width':13, 'line-opacity':0.95 } });
        }
        map.addSource('rp-route-src-' + index, { type:'geojson', data:{ type:'Feature', geometry:{ type:'LineString', coordinates: lngLat } } });
        map.addLayer({
          id:'rp-route-layer-' + index, type:'line', source:'rp-route-src-' + index,
          layout:{ 'line-join':'round', 'line-cap':'round' },
          paint:{
            'line-color': isSel ? '#4338ca' : '#93c5fd',
            'line-width': isSel ? 9 : 5,
            'line-opacity': isSel ? 1 : 0.85
          }
        });
        map.on('click', 'rp-route-layer-' + index, ()=> selectPreviewRoute(index));
        // Nhan tren map: so 1 2 3 + "9 phut" o giua tuyen (lay diem 45% de tranh chong nhau)
        const midIdx = Math.floor(lngLat.length * 0.45);
        const mid = lngLat[midIdx] || lngLat[Math.floor(lngLat.length/2)];
        const el = document.createElement('div');
        el.className = 'rp-map-marker' + (isSel ? ' rp-selected' : '');
        const color = (typeof ROUTE_COLORS !== 'undefined' && ROUTE_COLORS[index % ROUTE_COLORS.length]) || '#3b82f6';
        el.innerHTML = `<span class="rp-map-num" style="background:${isSel ? '#4338ca' : color};">${index+1}</span><span class="rp-map-time">⏱ ${fmtDur(r.duration)}</span>`;
        el.addEventListener('click', (e)=>{ e.stopPropagation(); selectPreviewRoute(index); });
        const marker = new maplibregl.Marker({ element: el }).setLngLat(mid).addTo(map);
        previewMarkers.push(marker);
      });
      try{ map.fitBounds(bounds, { padding:{ top:90, bottom:300, left:40, right:40 }, maxZoom:17 }); }catch(e){}
    }catch(e){ console.warn('drawPreviewRoutes', e); }
  }

  /* --- Chon tuyen trong preview: chi doi highlight, KHONG dan ngay --- */
  function selectPreviewRoute(index){
    try{
      if (isNav()){
        if (typeof showCustomToast === 'function') showCustomToast('Đang dẫn đường - đi sai hệ thống sẽ tự đổi', 'info');
        return;
      }
      if (index < 0 || index >= previewRoutes.length) return;
      previewSelected = index;
      // Ve lai mau + pill
      drawPreviewRoutes();
      renderPreviewSheet();
    }catch(e){}
  }

  function renderPreviewSheet(){
    try{
      const sheet = ensureSheet();
      const r = previewRoutes[previewSelected];
      if (!r) return;
      const iconEl = sheet.querySelector('#rpVehicleIcon');
      const nameEl = sheet.querySelector('#rpVehicleName');
      const subEl = sheet.querySelector('#rpVehicleSub');
      if (iconEl) iconEl.textContent = vehicleIcon();
      if (nameEl) nameEl.textContent = vehicleName();
      if (subEl) subEl.textContent = fmtDur(r.duration) + ' • ' + fmtDist(r.distance) + ' • Tuyến ' + (previewSelected+1);
      // Chips 1 2 3
      const chipsEl = sheet.querySelector('#rpChips');
      if (chipsEl){
        chipsEl.innerHTML = previewRoutes.map((rr, i)=>{
          const color = (typeof ROUTE_COLORS !== 'undefined' && ROUTE_COLORS[i % ROUTE_COLORS.length]) || '#3b82f6';
          const active = i === previewSelected ? ' rp-chip-active' : '';
          const best = i === 0 ? ' • Đề xuất' : '';
          return `<button type="button" class="rp-chip${active}" data-rp-index="${i}">
            <span class="rp-chip-num" style="background:${i===previewSelected ? '#4338ca' : color};">${i+1}</span>
            <span class="rp-chip-info"><span class="rp-chip-time">Tuyến ${i+1} • ${fmtDur(rr.duration)}${best}</span><span class="rp-chip-dist">${fmtDist(rr.distance)}</span><span class="rp-chip-wx" data-wx="${i}">…</span></span>
          </button>`;
        }).join('');
        chipsEl.querySelectorAll('.rp-chip').forEach(btn=>{
          btn.addEventListener('click', ()=>{
            const idx = parseInt(btn.getAttribute('data-rp-index'), 10);
            selectPreviewRoute(idx);
          });
        });
      }
      try{ if(typeof window.wxRefreshPreview==='function') window.wxRefreshPreview(previewRoutes, previewSelected); }catch(e){}
      try{ if (typeof renderPreviewToll === 'function') renderPreviewToll(r); }catch(e){}
      openSheet();
    }catch(e){}
  }

  /* --- Bat dau: dan tuyen da chon --- */
  function confirmStartSelected(){
    try{
      if (isNav()) return;
      const r = previewRoutes[previewSelected];
      if (!r || !r.geometry || !r.geometry.coordinates || !r.geometry.coordinates.length){
        if (typeof showCustomToast === 'function') showCustomToast('Tuyến này đã hết, đang tải lại...', 'warning');
        fetchPreview();
        return;
      }
      if (!Array.isArray(r.legs) || r.legs.length === 0) r.legs = [{ steps: [] }];
      if (!r.legs[0].steps) r.legs[0].steps = [];
      // Dong bo RAM giong selectRouteOption cu: tuyen da chon len dau, cac tuyen con lai lam alternative
      const others = previewRoutes.filter((_, i)=> i !== previewSelected);
      try{ localStorage.setItem('alternativeRoutes', JSON.stringify(others)); }catch(e){}
      try{ alternativeRoutesData = [r, ...others]; }catch(e){}
      try{ arrivalHandled = false; }catch(e){}
      try{ currentRouteData = r; }catch(e){}
      try{ currentRouteCoords = r.geometry.coordinates; }catch(e){}
      // Dong preview, ve tuyen da chon, bat dau dan
      closePreview();
      try{ if (typeof clearRouteOptionLayers === 'function') clearRouteOptionLayers(); }catch(e){}
      try{ if (typeof drawCurrentRoute === 'function') drawCurrentRoute(); }catch(e){}
      try{ if (typeof window.closeRouteOptions === 'function') window.closeRouteOptions(); }catch(e){}
      // An modal cu neu con mo (de phong truong hop goi tu modal cu)
      try{ const m = document.getElementById('routeOptionsModal'); if (m) m.classList.remove('open'); }catch(e){}
      try{ if (typeof startNavigationHUD === 'function') startNavigationHUD(); }catch(e){}
    }catch(e){
      console.warn('confirmStartSelected', e);
      if (typeof showCustomToast === 'function') showCustomToast('Lỗi bắt đầu: ' + e.message, 'danger');
    }
  }

  /* --- Fetch + hien preview --- */
  async function fetchPreview(){
    try{
      if (isNav()){
        if (typeof showCustomToast === 'function') showCustomToast('Đang dẫn đường - đi sai hệ thống sẽ tự đổi', 'info');
        return;
      }
      if (previewFetching) return;
      if (typeof startPoint === 'undefined' || typeof endPoint === 'undefined' || !startPoint || !endPoint || !startPoint.lat || !endPoint.lat){
        if (typeof showCustomToast === 'function') showCustomToast('Vui lòng chọn đủ Điểm đi và Điểm đến!', 'warning');
        return;
      }
      const mode = (typeof currentVehicleMode !== 'undefined' && currentVehicleMode) || 'driving';
      // Hien sheet loading nhe
      const sheet = ensureSheet();
      const subEl = sheet.querySelector('#rpVehicleSub');
      if (subEl) subEl.textContent = 'Đang tìm tuyến...';
      openSheet();
      previewFetching = true;
      try{
        // [v204] Chi duong OFFLINE trong preview V8: ham goc (v202) co fallback goi do thi
        // da tai nhung fetchPreview da ghi de no, nen mirror logic do ngay tai day.
        let routes = null;
        let dkOffUsed = false;
        const dkOffGuidance = 'Chưa có gói đồ thị đường cho khu vực này. Mở menu → Gói chỉ đường ngoại tuyến để tải gói, rồi thử lại khi mất mạng.';
        if (typeof navigator !== 'undefined' && navigator.onLine === false && typeof dkGraphTryOffline === 'function') {
          const off0 = await dkGraphTryOffline(startPoint, endPoint, mode);
          if (off0.routes) { routes = off0.routes; dkOffUsed = true; }
          else if (off0.error === 'no-packs' || off0.error === 'no-coverage') {
            if (subEl) subEl.textContent = dkOffGuidance;
            if (typeof showCustomToast === 'function') showCustomToast('Không có mạng và chưa có gói đồ thị cho khu vực này.', 'warning');
            previewFetching = false;
            return;
          } else {
            throw new Error('Không có mạng. Chỉ đường ngoại tuyến chưa sẵn sàng cho khu vực này.');
          }
        }
        if (!routes) {
          try {
            routes = await apiRoute(startPoint, endPoint, mode, false, (typeof getCurrentVehicleSpecs === 'function' ? getCurrentVehicleSpecs() : null));
          } catch (apiErr) {
            let dkOffDone = false;
            if (typeof dkGraphTryOffline === 'function') {
              try {
                const off = await dkGraphTryOffline(startPoint, endPoint, mode);
                if (off.routes) { routes = off.routes; dkOffUsed = true; dkOffDone = true; }
                else if (off.error === 'no-packs' || off.error === 'no-coverage') {
                  if (subEl) subEl.textContent = dkOffGuidance;
                }
              } catch (e) {}
            }
            if (!dkOffDone) throw apiErr;
          }
        }
        if (dkOffUsed && typeof showCustomToast === 'function') showCustomToast('Đang dùng tuyến ngoại tuyến (đồ thị đã tải).', 'info');
        routes = (routes || []).filter(r=>{
          const c = r.geometry && r.geometry.coordinates;
          return r.distance > 0 && Array.isArray(c) && c.length >= 2;
        });
        const total = routes.length;
        routes = routes.filter(r=>{
          try{ return !(typeof checkRouteAgainstAvoidZones === 'function' && checkRouteAgainstAvoidZones(r.geometry.coordinates).blocked); }
          catch(e){ return true; }
        });
        if (!routes.length){
          const why = total > 0 ? 'Tất cả tuyến đều đi qua vùng cấm với loại xe này.' : 'Không tìm được tuyến đường hợp lệ.';
          if (subEl) subEl.textContent = why;
          if (typeof showCustomToast === 'function') showCustomToast(why, 'warning');
          previewFetching = false;
          return;
        }
        routes.sort((a,b)=> (typeof currentSortMode !== 'undefined' && currentSortMode === 'shortest') ? a.distance - b.distance : a.duration - b.duration);
        routes = routes.slice(0, 3); // Chi lay 3 tuyen de danh so 1 2 3 nhu Google Maps
        previewRoutes = routes;
        previewSelected = 0;
        try{ alternativeRoutesData = routes; }catch(e){}
        // An modal cu (neu dang mo) de chi hien preview moi, khong chong 2 UI
        try{ const m = document.getElementById('routeOptionsModal'); if (m) m.classList.remove('open'); }catch(e){}
        // An dirSheet de map rong hon khi preview
        try{ const ds = document.getElementById('dirSheet'); if (ds) ds.classList.remove('open'); }catch(e){}
        drawPreviewRoutes();
        renderPreviewSheet();
      }catch(e){
        console.error('fetchPreview:', e);
        if (typeof showCustomToast === 'function') showCustomToast('Lỗi tìm tuyến: ' + (e.message || ''), 'warning');
      }finally{
        previewFetching = false;
      }
    }catch(e){}
  }

  /* --- Ghi de ham goc --- */
  // Giu ham goc de fallback neu can
  try{ if (typeof window.fetchAndShowRouteOptions === 'function' && !window._origFetchForV8) window._origFetchForV8 = window.fetchAndShowRouteOptions; }catch(e){}
  try{ if (typeof window.selectRouteOption === 'function' && !window._origSelectForV8) window._origSelectForV8 = window.selectRouteOption; }catch(e){}
  try{ if (typeof window.closeRouteOptions === 'function' && !window._origCloseForV8) window._origCloseForV8 = window.closeRouteOptions; }catch(e){}

  window.fetchAndShowRouteOptions = fetchPreview;
  window.showRoutePreview = fetchPreview;
  window.selectRouteOption = selectPreviewRoute;
  window.selectPreviewRoute = selectPreviewRoute;
  window.confirmRoutePreviewStart = confirmStartSelected;
  window.closeRoutePreview = closePreview;
  // closeRouteOptions cu cung phai dong preview moi
  window.closeRouteOptions = function(){
    try{ closePreview(); }catch(e){}
    try{ if (window._origCloseForV8) window._origCloseForV8(); }catch(e){}
    try{ const m = document.getElementById('routeOptionsModal'); if (m) m.classList.remove('open'); }catch(e){}
  };
  // changeSort / setVehicleMode goi fetchPreview thi tu dung preview moi, khong can ghi de them
  // Khi bam nut Bat dau cu trong HTML (neu con) -> chuyen sang confirmStartSelected
  try{
    document.addEventListener('click', (e)=>{
      const t = e.target && e.target.closest ? e.target.closest('[data-start-route-preview]') : null;
      if (t) confirmStartSelected();
    });
  }catch(e){}

  // Expose de test tu Console
  window._previewRoutesV8 = ()=> previewRoutes;
  window._previewSelectedV8 = ()=> previewSelected;
})();

/* ================= V9 BO NUT BAT DAU O BUOC DAU ================= */
/* =====================================================
   Đường Việt - V9 BO NUT BAT DAU O BUOC DAU - 2026-11-22
   Yeu cau: Buoc dau CHI CO "Xem tat ca tuyen duong"
   - Xem preview, chon tuyen 1/2/3 xong MOI duoc an "Bat dau"
   - Nut "Bat dau dan duong" o buoc dau (trong #dirSheet / HTML) -> AN HAN
   - Nut "Bat dau" trong #routePreviewSheet -> GIU LAI, do la nut chot tuyen
   Cach lam: JS quet + CSS chan, chay ca khi HTML tao nut dong / sau khi mo dirSheet
   Ghi de: khong ghi de ham nao, chi an nut + tao nut Xem neu thieu
   ===================================================== */
(function hideEarlyStartV9(){
  if (window._hideEarlyStartV9Done) return; window._hideEarlyStartV9Done = true;

  function isPreviewStartBtn(btn){
    try{ return !!(btn && btn.closest && btn.closest('#routePreviewSheet')); }catch(e){ return false; }
  }
  function isEarlyStartBtn(btn){
    try{
      if (!btn || !btn.textContent) return false;
      if (isPreviewStartBtn(btn)) return false; // Nut Bat dau trong preview -> GIU
      const txt = (btn.textContent || '').replace(/\s+/g,' ').trim().toLowerCase();
      const id = (btn.id || '').toLowerCase();
      const cls = (btn.className || '').toString().toLowerCase();
      const onclick = (btn.getAttribute && (btn.getAttribute('onclick')||'')) || '';
      // Chi an nut trong vung buoc dau: dirSheet / routeOptionsModal / homeBottomSheet / body khi chua preview
      const inStep1 = !!(btn.closest && (btn.closest('#dirSheet') || btn.closest('#routeOptionsModal') || btn.closest('#homeBottomSheet') || btn.closest('#dirPanel') || btn.closest('.dir-sheet')));
      // Truong hop nut Bat dau nam ngoai dirSheet (HTML cu de o body) -> van an neu no goi startNavigationHUD truc tiep
      const callsStartDirect = /startNavigationHUD|startNavigationMode|selectRouteOption\s*\(\s*0\s*\)/.test(onclick);
      const textIsStart = txt.includes('bắt đầu') || txt.includes('bat dau') || txt === '▶ bắt đầu' || txt.startsWith('▶ bắt đầu');
      const idIsStart = id.includes('startnav') || id.includes('btnstart') || id.includes('start-nav') || id.includes('beginnav');
      if (textIsStart && (inStep1 || callsStartDirect || idIsStart)) return true;
      if ((idIsStart || callsStartDirect) && inStep1) return true;
      // Nut co data-start-route-preview cu (nut Bat dau cu trong HTML) -> doi thanh Xem, khong phai an han? O day an han theo yeu cau
      if (btn.hasAttribute && btn.hasAttribute('data-start-route-preview') && !isPreviewStartBtn(btn)) return true;
      return false;
    }catch(e){ return false; }
  }
  function isViewAllBtn(btn){
    try{
      const txt = (btn.textContent || '').replace(/\s+/g,' ').trim().toLowerCase();
      return txt.includes('xem tất cả') || txt.includes('xem tat ca') || txt.includes('xem tất cả tuyến') || txt.includes('xem tất cả tuyến đường') || txt.includes('tất cả tuyến');
    }catch(e){ return false; }
  }
  function ensureViewAllBtn(){
    try{
      const ds = document.getElementById('dirSheet');
      if (!ds) return;
      // Da co nut Xem -> dam bao no hien + la nut chinh, khong bi an
      let existing = null;
      ds.querySelectorAll('button').forEach(b=>{
        if (isViewAllBtn(b)) existing = b;
      });
      if (existing){
        existing.style.display = '';
        existing.classList.add('v9-viewall-btn');
        // Dam bao bam Xem -> mo preview (fetchAndShowRouteOptions = V8 preview), khong dan ngay
        if (!existing._v9Bound){
          existing._v9Bound = true;
          existing.addEventListener('click', (e)=>{
            e.preventDefault(); e.stopPropagation();
            try{ if (typeof window.fetchAndShowRouteOptions === 'function') window.fetchAndShowRouteOptions(); }catch(err){}
          });
        }
        return;
      }
      // Chua co -> tao moi, dat o cuoi dirSheet (cho de thay, CSS se dua len thanh nut chinh)
      if (document.getElementById('btnViewAllRoutesStep1')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btnViewAllRoutesStep1';
      btn.className = 'v9-viewall-btn';
      btn.textContent = 'Xem tất cả tuyến đường';
      btn.addEventListener('click', (e)=>{
        e.preventDefault(); e.stopPropagation();
        try{ if (typeof window.fetchAndShowRouteOptions === 'function') window.fetchAndShowRouteOptions(); }catch(err){}
      });
      ds.appendChild(btn);
    }catch(e){}
  }
  function hideEarlyStarts(){
    try{
      // 1. An tat ca nut Bat dau o buoc dau (khong phai trong preview)
      document.querySelectorAll('button, a[role="button"]').forEach(btn=>{
        if (isEarlyStartBtn(btn)){
          btn.style.display = 'none';
          btn.setAttribute('data-v9-hidden-early-start', '1');
          btn.setAttribute('aria-hidden', 'true');
        }
      });
      // 2. Dam bao nut Xem luon co + hien
      ensureViewAllBtn();
      // 3. Nut Bat dau trong preview LUON hien (phong truong hop CSS cu an nham)
      const rpStart = document.getElementById('rpStartBtn');
      if (rpStart){
        rpStart.style.display = '';
        rpStart.removeAttribute('aria-hidden');
      }
    }catch(e){}
  }
  // CSS chan: an nut Bat dau o buoc dau ngay ca khi JS chua chay / nut moi tao sau
  try{
    if (!document.getElementById('hideEarlyStartV9Css')){
      const st = document.createElement('style');
      st.id = 'hideEarlyStartV9Css';
      st.textContent = `
        /* V9: Buoc dau CHI CO Xem tat ca - an nut Bat dau o buoc dau */
        #dirSheet button[data-v9-hidden-early-start="1"],
        #routeOptionsModal button[data-v9-hidden-early-start="1"],
        #homeBottomSheet button[data-v9-hidden-early-start="1"]{ display:none !important; }
        /* Nut Xem tat ca o buoc dau: nut chinh, full-width, giong nut Bat dau cu de user de thay */
        #dirSheet #btnViewAllRoutesStep1,
        #dirSheet .v9-viewall-btn{
          display:flex !important; align-items:center !important; justify-content:center !important; gap:8px !important;
          width:100% !important; padding:14px 16px !important; margin:12px 0 0 !important;
          background:#0f766e !important; color:#fff !important; border:none !important;
          border-radius:14px !important; font-size:15px !important; font-weight:800 !important;
          cursor:pointer !important; box-shadow:0 6px 18px rgba(15,118,110,.30) !important;
        }
        #dirSheet #btnViewAllRoutesStep1:active, #dirSheet .v9-viewall-btn:active{ transform:scale(.98) !important; }
        /* Nut Bat dau trong preview LUON hien */
        #routePreviewSheet #rpStartBtn{ display:flex !important; }
      `;
      document.head.appendChild(st);
    }
  }catch(e){}
  // Chay ngay + khi mo dirSheet + khi DOM thay doi (nut tao dong)
  try{
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hideEarlyStarts);
    else hideEarlyStarts();
    // Khi mo dirSheet -> quet lai (nut co the duoc tao lai khi mo)
    try{
      const ds = document.getElementById('dirSheet');
      if (ds){
        // FIX TREO 2026-11-25: observer nay cung hideEarlyStarts tu kich hoat lan nhau,
        // lam chet event loop (ket 24%, liet nut) - da chung minh bang ban thu map-test.
        // An nut Bat dau van duoc CSS + interval 1.5s lo, khong can observer nay nua.
        // const obs = new MutationObserver(()=> hideEarlyStarts());
        // obs.observe(ds, { childList:true, subtree:true, attributes:true, attributeFilter:['style','class'] });
      }
    }catch(e){}
    // Watchdog nhe: nut HTML cu co the duoc tao lai sau khi chuyen trang / render lai
    try{ setInterval(hideEarlyStarts, 1500); }catch(e){}
    // Expose de test: window.hideEarlyStartV9()
    window.hideEarlyStartV9 = hideEarlyStarts;
    window.showEarlyStartV9 = function(){ // Hoan tac neu can test lai: hien lai nut Bat dau buoc dau
      try{ document.querySelectorAll('[data-v9-hidden-early-start="1"]').forEach(b=>{ b.style.display=''; b.removeAttribute('data-v9-hidden-early-start'); }); }catch(e){}
    };
  }catch(e){}
})();

/* ================= V10 THAM SO XE BOTTOM SHEET ================= */
/* =====================================================
   Đường Việt - V10 THAM SO XE RA BOTTOM SHEET RIENG - 2026-11-22
   Yeu cau: An het tham so xe trong #dirSheet
   - Bam O to / Ket xe (type car) -> mo bottom sheet moi: Tham so xe hoi (So cho ngoi) + nut Back
   - Bam Xe tai (type truck) -> mo bottom sheet moi: Tham so xe tai (So truc + Canh bao) + nut Back
   - Bam Xe buyt (type bus) -> mo bottom sheet moi: Loai xe buyt + nut Back
   - Bam Xe may / Di bo / Xe dap / Xe CN khong co tham so -> khong mo sheet
   - Nut Back / Xong / Bam ngoai -> dong sheet, quay lai #dirSheet (dirSheet van mo)
   Cach lam: Ghi de window.setVehicleMode (giu logic goc), an inline selector, mo sheet moi.
   Sheet tu tao neu HTML chua co, nen chay du ca HTML cu (co inline) va HTML moi (da bo inline).
   ===================================================== */
(function vehicleParamsV10(){
  if (window._vehicleParamsV10Done) return; window._vehicleParamsV10Done = true;

  function getTypeForMode(mode){
    try{ if (typeof VEHICLE_TYPE_MAP !== 'undefined' && VEHICLE_TYPE_MAP[mode]) return VEHICLE_TYPE_MAP[mode]; }catch(e){}
    if (mode === 'truck') return 'truck';
    if (mode === 'bus') return 'bus';
    if (mode === 'driving' || mode === 'driving-traffic' || mode === 'hd') return 'car';
    return mode;
  }
  // [v147] Gan su kien cho o nhap can nang / kich thuoc / so ghe (chi gan 1 lan, dataset.wired).
  function wireVpsInputs(sheet){
    try{
      const bindNum = (id, fn)=>{
        const el = sheet.querySelector(id); if (!el || el.dataset.wired) return;
        el.dataset.wired = '1';
        el.addEventListener('change', ()=>{ try{ fn(el.value); }catch(e){} try{ syncVpsActive(); updateVpsSubtitle(); }catch(e){} });
      };
      bindNum('#vpsTruckWeight', v=>{ if (typeof window.setTruckWeight === 'function') window.setTruckWeight(v); });
      bindNum('#vpsTruckLength', v=>{ if (typeof window.setTruckDim === 'function') window.setTruckDim('length', v); });
      bindNum('#vpsTruckWidth', v=>{ if (typeof window.setTruckDim === 'function') window.setTruckDim('width', v); });
      bindNum('#vpsTruckHeight', v=>{ if (typeof window.setTruckDim === 'function') window.setTruckDim('height', v); });
      bindNum('#vpsBusSeats', v=>{ if (typeof window.setBusSeats === 'function') window.setBusSeats(v); });
    }catch(e){}
  }
  function buildVpsOptions(sheet){
    try{
      wireVpsInputs(sheet);
      const carBox = sheet.querySelector('#vpsCarOptions');
      if (carBox && carBox.children.length) return;
      [3,4,5,6,7,8,9,10,11,12].forEach(n=>{
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'vps-option-btn'; b.textContent = (n===12 ? '12+' : String(n));
        b.addEventListener('click', ()=>{ try{ if (typeof window.setCarSeats === 'function') window.setCarSeats(n, b); }catch(e){} syncVpsActive(); updateVpsSubtitle(); });
        carBox.appendChild(b);
      });
      const truckBox = sheet.querySelector('#vpsTruckOptions');
      [1,2,3,4,5,6,7,8,9,10].forEach(n=>{
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'vps-option-btn'; b.textContent = String(n);
        b.addEventListener('click', ()=>{ try{ if (typeof window.setTruckAxles === 'function') window.setTruckAxles(n, b); }catch(e){} syncVpsActive(); updateVpsSubtitle(); });
        truckBox.appendChild(b);
      });
      // [v147] Container xe tai: Khong / Duoi 40 feet (N4) / Tu 40 feet (N5).
      const contBox = sheet.querySelector('#vpsTruckContainerOptions');
      if (contBox && !contBox.children.length){
        [['none','Không'],['under40','Dưới 40 feet'],['from40','Từ 40 feet']].forEach(([val,label])=>{
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'vps-option-btn'; b.textContent = label; b.dataset.container = val;
          b.addEventListener('click', ()=>{ try{ if (typeof window.setTruckContainer === 'function') window.setTruckContainer(val, b); }catch(e){} syncVpsActive(); updateVpsSubtitle(); });
          contBox.appendChild(b);
        });
      }
      const busBox = sheet.querySelector('#vpsBusOptions');
      // [v147] Them 'public' (buyt cong cong → Nhom 1). Bo vps-option-wide, dung luoi 3 cot (vps-options-3).
      [['regular','🚌 Thường'],['sleeper','🛏 Giường nằm'],['public','🏙 Công cộng']].forEach(([val,label])=>{
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'vps-option-btn'; b.textContent = label; b.dataset.busType = val;
        b.addEventListener('click', ()=>{ try{ if (typeof window.setBusType === 'function') window.setBusType(val, b); }catch(e){} syncVpsActive(); updateVpsSubtitle(); });
        busBox.appendChild(b);
      });
    }catch(e){}
  }
  function ensureSheet(){
    let sheet = document.getElementById('vehicleParamsSheet');
    if (sheet){ buildVpsOptions(sheet); return sheet; }
    // Overlay
    let overlay = document.getElementById('vehicleParamsOverlay');
    if (!overlay){
      overlay = document.createElement('div');
      overlay.id = 'vehicleParamsOverlay';
      overlay.className = 'vps-overlay';
      overlay.addEventListener('click', closeVehicleParams);
      document.body.appendChild(overlay);
    }
    sheet = document.createElement('div');
    sheet.id = 'vehicleParamsSheet';
    sheet.className = 'vps-sheet';
    sheet.innerHTML = `
      <div class="vps-handle"></div>
      <div class="vps-header">
        <button type="button" class="vps-back-btn" id="vpsBackBtn">←&nbsp;Quay lại</button>
        <div class="vps-title-wrap"><h3 class="vps-title" id="vpsTitle">Tham số xe hơi</h3><p class="vps-subtitle" id="vpsSubtitle">Ô tô • 5 chỗ</p></div>
        <button type="button" class="vps-close-btn" id="vpsCloseBtn">✕</button>
      </div>
      <div class="vps-body">
        <div class="vps-section" id="vpsCarSection">
          <div class="vps-label"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#3b82f6;"><path d="M6 11 V5 a2 2 0 0 1 2-2 h8 a2 2 0 0 1 2 2 v6"/><path d="M5 11 H19 V18 H5 Z"/><line x1="7" y1="18" x2="7" y2="21"/><line x1="17" y1="18" x2="17" y2="21"/></svg> Số chỗ ngồi</div>
          <div class="vps-options" id="vpsCarOptions"></div>
          <p class="vps-hint">Chọn số chỗ để tính tuyến phù hợp với xe của bạn.</p>
        </div>
        <div class="vps-section" id="vpsTruckSection" style="display:none;">
          <div class="vps-label"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#f59e0b;"><path d="M2 7 H14 V17 H2 Z"/><path d="M14 10 H18 L21 13 V17 H14"/><circle cx="6.5" cy="18.5" r="1.7"/><circle cx="17" cy="18.5" r="1.7"/></svg> Số trục xe</div>
          <div class="vps-options" id="vpsTruckOptions"></div>
          <div class="vps-label" style="margin-top:14px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#f59e0b;"><circle cx="12" cy="6" r="2.5"/><path d="M12 8.5 V11"/><path d="M8 21 L12 11 L16 21 Z"/></svg> Cân nặng xe (tấn)</div>
          <input type="number" id="vpsTruckWeight" class="vps-input" inputmode="decimal" min="0" max="100" step="0.5" placeholder="VD: 16">
          <p class="vps-hint">Cân nặng toàn bộ xe (cả hàng). Dùng để xếp nhóm phí + tính tuyến tránh cầu yếu / cấm tải.</p>
          <div class="vps-label" style="margin-top:14px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#f59e0b;"><path d="M3 16 L16 3 l5 5 L8 21 Z"/><path d="M7 12 l1.5 1.5 M10 9 l1.5 1.5 M13 6 l1.5 1.5"/></svg> Kích thước xe (m)</div>
          <div class="vps-dims">
            <label>Dài <input type="number" id="vpsTruckLength" class="vps-input" inputmode="decimal" min="0" max="30" step="0.1" placeholder="12"></label>
            <label>Rộng <input type="number" id="vpsTruckWidth" class="vps-input" inputmode="decimal" min="0" max="4" step="0.1" placeholder="2.5"></label>
            <label>Cao <input type="number" id="vpsTruckHeight" class="vps-input" inputmode="decimal" min="0" max="5" step="0.1" placeholder="4"></label>
          </div>
          <div class="vps-label" style="margin-top:14px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#f59e0b;"><path d="M3.5 8 L12 3.5 L20.5 8 V16 L12 20.5 L3.5 16 Z"/><path d="M3.5 8 L12 12.5 L20.5 8"/><path d="M12 12.5 V20.5"/></svg> Container</div>
          <div class="vps-options vps-options-3" id="vpsTruckContainerOptions"></div>
          <div class="vps-warning"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 L22 20 H2 Z"/><line x1="12" y1="10" x2="12" y2="14.5"/><circle cx="12" cy="17.2" r="0.6"/></svg><div><b>Lưu ý:</b> Vui lòng tự quan sát biển báo cấm tải trên thực tế!</div></div>
        </div>
        <div class="vps-section" id="vpsBusSection" style="display:none;">
          <div class="vps-label"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#8b5cf6;"><rect x="3" y="4" width="18" height="13" rx="2"/><line x1="3" y1="11" x2="21" y2="11"/><circle cx="7.5" cy="19.5" r="1.6"/><circle cx="16.5" cy="19.5" r="1.6"/></svg> Loại xe buýt</div>
          <div class="vps-options vps-options-3" id="vpsBusOptions"></div>
          <div class="vps-label" style="margin-top:14px;"><svg class="dk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#8b5cf6;"><path d="M6 11 V5 a2 2 0 0 1 2-2 h8 a2 2 0 0 1 2 2 v6"/><path d="M5 11 H19 V18 H5 Z"/><line x1="7" y1="18" x2="7" y2="21"/><line x1="17" y1="18" x2="17" y2="21"/></svg> Số chỗ ngồi</div>
          <input type="number" id="vpsBusSeats" class="vps-input" inputmode="numeric" min="1" max="100" step="1" placeholder="VD: 45">
          <p class="vps-hint">Số ghế để xếp nhóm phí (12–30 ghế → Nhóm 2, từ 31 ghế → Nhóm 3). Xe buýt công cộng luôn là Nhóm 1.</p>
        </div>
      </div>
      <div class="vps-footer"><button type="button" class="vps-done-btn" id="vpsDoneBtn">Xong</button></div>
    `;
    document.body.appendChild(sheet);
    buildVpsOptions(sheet);
    sheet.querySelector('#vpsBackBtn').addEventListener('click', closeVehicleParams);
    sheet.querySelector('#vpsCloseBtn').addEventListener('click', closeVehicleParams);
    sheet.querySelector('#vpsDoneBtn').addEventListener('click', closeVehicleParams);
    return sheet;
  }
  function syncVpsActive(){
    try{
      const sheet = document.getElementById('vehicleParamsSheet'); if (!sheet) return;
      // Car
      const seats = (typeof currentCarSeats !== 'undefined' ? currentCarSeats : (typeof userVehicleSpecs !== 'undefined' && userVehicleSpecs.seats ? userVehicleSpecs.seats : 5));
      sheet.querySelectorAll('#vpsCarOptions .vps-option-btn').forEach((b,i)=>{
        const n = [3,4,5,6,7,8,9,10,11,12][i];
        b.classList.toggle('active', n === seats);
      });
      const axles = (typeof currentTruckAxles !== 'undefined' ? currentTruckAxles : (typeof userVehicleSpecs !== 'undefined' && userVehicleSpecs.axles ? userVehicleSpecs.axles : 2));
      sheet.querySelectorAll('#vpsTruckOptions .vps-option-btn').forEach((b,i)=>{
        b.classList.toggle('active', (i+1) === axles);
      });
      const bt = (typeof currentBusType !== 'undefined' ? currentBusType : 'regular');
      sheet.querySelectorAll('#vpsBusOptions .vps-option-btn').forEach(b=>{
        b.classList.toggle('active', b.dataset.busType === bt);
      });
      // [v147] Dong bo o nhap + nut container (khong ghi de khi user dang go).
      try{
        const setVal = (id, v)=>{ const el = sheet.querySelector(id); if (el && document.activeElement !== el) el.value = (v == null ? '' : String(v)); };
        setVal('#vpsTruckWeight', (typeof userVehicleSpecs !== 'undefined' ? userVehicleSpecs.truckWeight : null));
        setVal('#vpsTruckLength', (typeof userVehicleSpecs !== 'undefined' ? userVehicleSpecs.truckLength : null));
        setVal('#vpsTruckWidth', (typeof userVehicleSpecs !== 'undefined' ? userVehicleSpecs.truckWidth : null));
        setVal('#vpsTruckHeight', (typeof userVehicleSpecs !== 'undefined' ? userVehicleSpecs.truckHeight : null));
        setVal('#vpsBusSeats', (typeof currentBusSeats !== 'undefined' ? currentBusSeats : 30));
        const cont = (typeof userVehicleSpecs !== 'undefined' && userVehicleSpecs.container) || 'none';
        sheet.querySelectorAll('#vpsTruckContainerOptions .vps-option-btn').forEach(b=>{
          b.classList.toggle('active', b.dataset.container === cont);
        });
      }catch(e){}
    }catch(e){}
  }
  function updateVpsSubtitle(){
    try{
      const sub = document.getElementById('vpsSubtitle'); if (!sub) return;
      const mode = (typeof currentVehicleMode !== 'undefined' ? currentVehicleMode : 'driving');
      const type = getTypeForMode(mode);
      if (type === 'car'){
        const seats = (typeof currentCarSeats !== 'undefined' ? currentCarSeats : 5);
        const label = mode === 'driving-traffic' ? 'Kẹt xe' : (mode === 'hd' ? 'Xe CN' : 'Ô tô');
        sub.textContent = label + ' • ' + seats + (seats >= 12 ? '+' : '') + ' chỗ';
      } else if (type === 'truck'){
        const ax = (typeof currentTruckAxles !== 'undefined' ? currentTruckAxles : 2);
        const w = (typeof userVehicleSpecs !== 'undefined' ? userVehicleSpecs.truckWeight : null);
        sub.textContent = 'Xe tải • ' + ax + ' trục' + (w ? ' • ' + w + ' tấn' : '');
      } else if (type === 'bus'){
        const bt = (typeof currentBusType !== 'undefined' ? currentBusType : 'regular');
        const seats = (typeof currentBusSeats !== 'undefined' ? currentBusSeats : 30);
        sub.textContent = 'Xe buýt • ' + (bt === 'sleeper' ? 'Giường nằm' : bt === 'public' ? 'Công cộng' : 'Thường') + ' • ' + seats + ' chỗ';
      }
    }catch(e){}
  }
  function openVehicleParams(type){
    try{
      const sheet = ensureSheet();
      const title = document.getElementById('vpsTitle');
      if (title) title.textContent = type === 'truck' ? 'Tham số xe tải' : (type === 'bus' ? 'Tham số xe buýt' : 'Tham số xe hơi');
      ['vpsCarSection','vpsTruckSection','vpsBusSection'].forEach(id=>{
        const el = document.getElementById(id); if (el) el.style.display = 'none';
      });
      const showId = type === 'truck' ? 'vpsTruckSection' : (type === 'bus' ? 'vpsBusSection' : 'vpsCarSection');
      const showEl = document.getElementById(showId); if (showEl) showEl.style.display = '';
      syncVpsActive(); updateVpsSubtitle();
      sheet.classList.add('open');
      const ov = document.getElementById('vehicleParamsOverlay'); if (ov) ov.classList.add('open');
      document.body.classList.add('vps-open');
      // Dam bao dirSheet van mo o duoi, de Back quay lai duoc
      try{ const ds = document.getElementById('dirSheet'); if (ds) ds.classList.add('open'); }catch(e){}
    }catch(e){}
  }
  function closeVehicleParams(){
    try{
      const sheet = document.getElementById('vehicleParamsSheet'); if (sheet) sheet.classList.remove('open');
      const ov = document.getElementById('vehicleParamsOverlay'); if (ov) ov.classList.remove('open');
      document.body.classList.remove('vps-open');
      // Quay lai dirSheet
      try{ const ds = document.getElementById('dirSheet'); if (ds) ds.classList.add('open'); }catch(e){}
    }catch(e){}
  }
  function hideInlineParams(){
    try{
      ['carSeatsSelector','truckAxlesSelector','busTypeSelector','truckWarning'].forEach(id=>{
        const el = document.getElementById(id); if (el) el.classList.add('hidden');
      });
    }catch(e){}
  }
  // CSS: an inline + style sheet moi
  try{
    if (!document.getElementById('vehicleParamsV10Css')){
      const st = document.createElement('style');
      st.id = 'vehicleParamsV10Css';
      st.textContent = `
        /* V10: An tham so inline trong dirSheet */
        #dirSheet #carSeatsSelector, #dirSheet #truckAxlesSelector, #dirSheet #busTypeSelector, #dirSheet #truckWarning{ display:none !important; }
        .vps-overlay{ position:fixed; inset:0; background:rgba(0,0,0,.45); z-index:2900; opacity:0; pointer-events:none; transition:opacity .25s; }
        .vps-overlay.open{ opacity:1; pointer-events:auto; }
        .vps-sheet{ position:fixed; left:0; right:0; bottom:0; z-index:2950; background:var(--card, #fff); border-radius:20px 20px 0 0; box-shadow:0 -10px 40px rgba(0,0,0,.30); border-top:1px solid var(--border, #e2e8f0); transform:translateY(100%); transition:transform .30s cubic-bezier(.4,0,.2,1); display:flex; flex-direction:column; max-height:72dvh; padding:0 0 calc(16px + env(safe-area-inset-bottom)); }
        .vps-sheet.open{ transform:translateY(0); }
        .vps-handle{ width:40px; height:5px; border-radius:99px; background:var(--border, #e2e8f0); margin:10px auto 6px; }
        .vps-header{ display:flex; align-items:center; gap:10px; padding:6px 16px 12px; border-bottom:1px solid var(--border, #e2e8f0); }
        .vps-back-btn{ background:var(--bg-2, #f1f5f9); color:var(--text, #0f172a); border:1px solid var(--border, #e2e8f0); border-radius:99px; padding:8px 12px; font-size:13px; font-weight:800; cursor:pointer; white-space:nowrap; }
        .vps-title-wrap{ flex:1; min-width:0; }
        .vps-title{ margin:0; font-size:17px; font-weight:900; color:var(--text, #0f172a); }
        .vps-subtitle{ margin:2px 0 0; font-size:12px; color:var(--text-muted, #64748b); font-weight:600; }
        .vps-close-btn{ width:32px; height:32px; border-radius:99px; background:var(--bg-2, #f1f5f9); border:none; color:var(--text, #0f172a); font-size:14px; cursor:pointer; }
        .vps-body{ flex:1; overflow-y:auto; padding:16px; display:flex; flex-direction:column; gap:16px; }
        .vps-label{ font-size:14px; font-weight:800; color:var(--text, #0f172a); margin-bottom:10px; display:flex; align-items:center; gap:8px; }
        .vps-options{ display:grid; grid-template-columns:repeat(5, 1fr); gap:8px; }
        .vps-option-btn{ padding:12px 6px; border-radius:12px; border:1px solid var(--border, #e2e8f0); background:var(--bg-2, #f8fafc); color:var(--text, #0f172a); font-size:14px; font-weight:800; cursor:pointer; }
        .vps-option-btn.active{ background:#0f766e; color:#fff; border-color:#0f766e; box-shadow:0 4px 14px rgba(15,118,110,.35); }
        .vps-option-wide{ grid-column:span 2; }
        /* [v147] O nhap so + luoi 3 cot (container, loai buyt) */
        .vps-options-3{ grid-template-columns:repeat(3, 1fr); }
        .vps-input{ width:100%; padding:12px; border-radius:12px; border:1px solid var(--border, #e2e8f0); background:var(--bg-2, #f8fafc); color:var(--text, #0f172a); font-size:15px; font-weight:700; box-sizing:border-box; }
        .vps-dims{ display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; }
        .vps-dims label{ font-size:12px; font-weight:700; color:var(--text-muted, #64748b); display:flex; flex-direction:column; gap:6px; }
        .vps-hint{ margin:10px 0 0; font-size:12px; color:var(--text-muted, #64748b); }
        .vps-warning{ margin-top:14px; display:flex; gap:8px; align-items:flex-start; background:rgba(245,158,11,.15); border:1px solid var(--warning, #f59e0b); border-radius:10px; padding:10px; font-size:12px; line-height:1.4; color:var(--text, #0f172a); }
        .vps-footer{ padding:12px 16px 0; }
        .vps-done-btn{ width:100%; padding:14px; border:none; border-radius:14px; background:#0f766e; color:#fff; font-size:15px; font-weight:800; cursor:pointer; box-shadow:0 6px 18px rgba(15,118,110,.30); }
      `;
      document.head.appendChild(st);
    }
  }catch(e){}
  // Ghi de setVehicleMode: giu logic goc, an inline, mo sheet neu co tham so
  try{
    const orig = window.setVehicleMode;
    if (orig && !orig._v10Wrapped){
      const wrapped = function(mode, btn){
        // Neu dang dan -> ham goc se chan, khong mo sheet
        const _isNav = (typeof isNavigating !== 'undefined' && isNavigating) || (document.body && (document.body.classList.contains('google-nav') || document.body.classList.contains('navigating')));
        if (_isNav){ return orig.apply(this, arguments); }
        const r = orig.apply(this, arguments);
        hideInlineParams();
        // Chi mo sheet khi user BAM nut (btn co), khong mo khi goi bang code (btn null)
        if (btn){
          const t = getTypeForMode(mode);
          if (t === 'car' || t === 'truck' || t === 'bus'){
            openVehicleParams(t);
          }
        }
        return r;
      };
      wrapped._v10Wrapped = true;
      window.setVehicleMode = wrapped;
    }
  }catch(e){}
  // Dong bo khi setCarSeats / setTruckAxles / setBusType duoc goi tu sheet cu / noi khac
  try{
    ['setCarSeats','setTruckAxles','setBusType','setTruckWeight','setTruckDim','setTruckContainer','setBusSeats'].forEach(fn=>{
      const o = window[fn];
      if (o && !o._v10Wrapped){
        const w = function(){ const r = o.apply(this, arguments); try{ syncVpsActive(); updateVpsSubtitle(); hideInlineParams(); }catch(e){} return r; };
        w._v10Wrapped = true; window[fn] = w;
      }
    });
  }catch(e){}
  // An inline ngay khi load + khi dirSheet mo
  try{
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hideInlineParams); else hideInlineParams();
    setInterval(hideInlineParams, 1500);
  }catch(e){}
  window.openVehicleParamsSheet = openVehicleParams;
  window.closeVehicleParamsSheet = closeVehicleParams;
  window._syncVpsActive = syncVpsActive;
})();

/* ================= V11 FIX POPUP ================= */
/* =====================================================
   V11 FIX CHAM MAP KHONG HIEN POPUP - 2026-11-23
   - Tap / long-press map luon hien popup (da sua trong map.on click/contextmenu)
   - Sheet dong phai pointer-events:none, neu khong hop vo hinh cua no van chan tap o day map
   - Test nhanh tu Console: window._testMapPopup()
   ===================================================== */
(function mapPopupV11(){
  if (window._mapPopupV11Done) return; window._mapPopupV11Done = true;
  try{
    if (!document.getElementById('mapPopupV11Css')){
      const st = document.createElement('style');
      st.id = 'mapPopupV11Css';
      st.textContent = `
        /* V11: Sheet dong thi khong duoc chan tap map */
        .dir-sheet:not(.open){ pointer-events:none !important; visibility:hidden !important; }
        .dir-sheet.open{ pointer-events:auto !important; visibility:visible !important; }
        #routePreviewSheet:not(.rp-open){ pointer-events:none !important; visibility:hidden !important; }
        #routePreviewSheet.rp-open{ pointer-events:auto !important; visibility:visible !important; }
        #vehicleParamsSheet:not(.open){ pointer-events:none !important; visibility:hidden !important; }
        #vehicleParamsSheet.open{ pointer-events:auto !important; visibility:visible !important; }
        .vps-overlay:not(.open){ pointer-events:none !important; visibility:hidden !important; }
        .vps-overlay.open{ pointer-events:auto !important; visibility:visible !important; }
        .poi-sheet:not(.open){ pointer-events:none !important; visibility:hidden !important; }
        .poi-detail-sheet:not(.open){ pointer-events:none !important; visibility:hidden !important; }
        /* Popup phai nam tren map, khong bi sheet che khi sheet da dong */
        .maplibregl-popup{ z-index: 1200 !important; }
      `;
      document.head.appendChild(st);
    }
  }catch(e){}
  window._testMapPopup = function(){
    try{
      const c = (window.map && window.map.getCenter && window.map.getCenter()) || { lng: 106.7, lat: 10.77 };
      if (typeof showLocationPopup === 'function') showLocationPopup({ lng: c.lng, lat: c.lat });
      else if (typeof window.showLocationPopup === 'function') window.showLocationPopup({ lng: c.lng, lat: c.lat });
      return 'da goi showLocationPopup o giua map';
    }catch(e){ return 'loi: ' + e.message; }
  };
  window._debugMapClick = function(){
    return {
      dirSheetOpen: !!(document.getElementById('dirSheet') && document.getElementById('dirSheet').classList.contains('open')),
      suggestionsShow: !!(document.getElementById('suggestionsBox') && document.getElementById('suggestionsBox').classList.contains('show')),
      poiDetailOpen: !!(document.getElementById('poiDetailSheet') && document.getElementById('poiDetailSheet').classList.contains('open')),
      vehicleSheetOpen: !!(document.getElementById('vehicleParamsSheet') && document.getElementById('vehicleParamsSheet').classList.contains('open')),
      hasTouchMarker: !!(typeof touchMarker !== 'undefined' && touchMarker),
      mapExists: !!window.map,
      isNavigating: (typeof isNavigating !== 'undefined' ? isNavigating : 'unknown')
    };
  };
})();

/* ================= V11 SHEET 3 NAC + FAB TRONG SUOT (2026-11-24) =================
   Đường Việt - V11: bottom sheet "Tinh nang nhanh" 3 nac + cum FAB nen trong suot
   - Chi THEM MOI, khong doi ten / khong xoa ham cu, khong sua buildPremiumSheet.
   - Trang thai: peek (mac dinh, chi icon) / half (nhan + tieu de) / full (them nhom
     Da luu / Cong dong / Cai dat). Luu localStorage, nho lan sau mo app.
   - Cum FAB trai/phai (V7) + nut ghim nhanh: nen trong suot, chi con icon + bong.
     Rieng nut tim kiem (.floating-search), nut ba gach (.fab-menu), nut Chi duong
     (.fab-directions) va nut Quanh day (btnNearbySearch) GIU NGUYEN nen dac.
   - Keo tay cam: day sheet dinh yen, chi doi chieu cao tai cho theo tay,
     tha ra truot mem (ease-out) ve nac gan nhat theo khoang keo + van toc;
     cham tay cam: len 1 nac (full -> ve peek).
   - V11.1 (2026-11-24): keo muot + icon cum FAB nhin ro trong khi nen van trong
     suot 100% (icon dam + vien sang halo, bo lop mo backdrop-filter).
   - V11.2 (2026-11-24): icon co mau theo bang mau da duyet (vi tri xanh duong,
     lop tim, bao cao cam, tram dung xanh la, ghim vang cam; la ban giu kim do),
     keo muot hon nua: follow theo rAF + cache element, overscroll-behavior none.
   - V11.3 (2026-11-24): tat han vo cum FAB (selector div#... thang V7, nen +
     backdrop-filter none cho ca cum va moi nut), cum FAB bam theo chieu cao
     sheet lien tuc (ResizeObserver), nhan chi hien sau khi sheet cao gan xong
     (bo animation line-height, them visibility + delay, overflow hidden).
   - V11.4 (2026-11-24): keo DAY SHEET CAO TAI CHO, day sheet dinh yen o mep
     duoi (bo dich chuyen transform ca thanh theo tay); tren dien thoai ep
     sheet fixed day 12px va ep hang icon hien o nac peek; tat nen 2 nut
     locate/report bang selector 2 ID thang luat cu V7.
   - V11.5 (2026-11-24): vien tron dam 3px quanh moi nut noi (nen van trong
     suot 100%), vien cung mau icon tung nut theo bang mau da duyet.
   - Dang dan duong (body.navigating / .google-nav): ep ve peek, het dan thi tra lai.
   ============================================================================ */
(function drivekitSheetV11(){
  if (window._dkSheetV11Done) return; window._dkSheetV11Done = true;

  var LS_KEY = 'dkHbSheetState';
  var STATES = ['peek', 'half', 'full'];
  var state = 'peek';
  try {
    var saved = (window.localStorage && window.localStorage.getItem(LS_KEY)) || null;
    if (saved && STATES.indexOf(saved) !== -1) state = saved;
  } catch (e) {}
  var navForced = false;
  var savedBeforeNav = null;

  function injectV11CSS(){
    if (document.getElementById('dkSheetV11Style')) return;
    var st = document.createElement('style');
    st.id = 'dkSheetV11Style';
    st.textContent =
      'html body:not(.navigating):not(.google-nav) div#fabClusterLeft,\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterRight{\n' +
      '  background:transparent !important; background-color:transparent !important; border:none !important; box-shadow:none !important; padding:0 !important; gap:6px !important;\n' +
      '  backdrop-filter:none !important; -webkit-backdrop-filter:none !important;\n' +
      '}\n' +
      'html body #fabClusterLeft .fab-divider, html body #fabClusterRight .fab-divider{ display:none !important; }\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterLeft button,\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterRight button{\n' +
      '  background:transparent !important; background-color:transparent !important; border:none !important; box-shadow:none !important;\n' +
      '}\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterLeft #btnCompass,\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterLeft #mainLocateBtn,\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterRight #btnLayerMenu,\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterRight #btnReport,\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterRight #btnRestStopFilter{\n' +
      '  background:transparent !important; background-color:transparent !important; background-image:none !important; border:none !important; box-shadow:none !important;\n' +
      '}\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterLeft #btnCompass{ border:3px solid #ef4444 !important; }\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterLeft #mainLocateBtn{ border:3px solid #3b82f6 !important; }\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterRight #btnLayerMenu{ border:3px solid #8b5cf6 !important; }\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterRight #btnReport{ border:3px solid #f97316 !important; }\n' +
      'html body:not(.navigating):not(.google-nav) div#fabClusterRight #btnRestStopFilter{ border:3px solid #10b981 !important; }\n' +
      'html body:not(.navigating):not(.google-nav) #btnQuickPin{ border:3px solid #f59e0b !important; }\n' +
      'html body:not(.navigating):not(.google-nav) #fabClusterLeft button,\n' +
      'html body:not(.navigating):not(.google-nav) #fabClusterRight button,\n' +
      'html body:not(.navigating):not(.google-nav) #btnQuickPin{\n' +
      '  backdrop-filter:none !important; -webkit-backdrop-filter:none !important;\n' +
      '}\n' +
      'html body:not(.navigating):not(.google-nav) #fabClusterLeft button i,\n' +
      'html body:not(.navigating):not(.google-nav) #fabClusterRight button i,\n' +
      'html body:not(.navigating):not(.google-nav) #btnQuickPin i{\n' +
      '  font-size:22px !important;\n' +
      '  filter:drop-shadow(0 0 2px rgba(255,255,255,.95)) drop-shadow(0 1px 2px rgba(0,0,0,.55)) !important;\n' +
      '}\n' +
      'html body:not(.navigating):not(.google-nav) #fabClusterLeft #mainLocateBtn i{ color:#3b82f6 !important; }\n' +
      'html body:not(.navigating):not(.google-nav) #fabClusterRight #btnLayerMenu i{ color:#8b5cf6 !important; }\n' +
      'html body:not(.navigating):not(.google-nav) #fabClusterRight #btnReport i{ color:#f97316 !important; }\n' +
      'html body:not(.navigating):not(.google-nav) #fabClusterRight #btnRestStopFilter i{ color:#10b981 !important; }\n' +
      'html body:not(.navigating):not(.google-nav) #btnQuickPin i{ color:#f59e0b !important; }\n' +
      'html body:not(.navigating):not(.google-nav) #fabClusterLeft button svg,\n' +
      'html body:not(.navigating):not(.google-nav) #fabClusterRight button svg,\n' +
      'html body:not(.navigating):not(.google-nav) #btnQuickPin svg{\n' +
      '  filter:drop-shadow(0 0 2px rgba(255,255,255,.95)) drop-shadow(0 1px 2px rgba(0,0,0,.55)) !important;\n' +
      '}\n' +
      'html body #btnCompass .compass-bg{ background:transparent !important; box-shadow:none !important; border:none !important; }\n' +
      'html body:not(.navigating):not(.google-nav) #btnQuickPin{\n' +
      '  background:transparent !important; border:none !important; box-shadow:none !important;\n' +
      '}\n' +
      'html body #homeBottomSheet .hb-handle{ touch-action:none !important; cursor:grab !important; }\n' +
      'html body #homeBottomSheet .hb-handle{ box-sizing:content-box !important; height:4px !important; padding:6px 0 !important; width:36px !important; background-clip:content-box !important; border-radius:99px !important; }\n' +
      'html body #homeBottomSheet{ overscroll-behavior:none !important; }\n' +
      'html body #homeBottomSheet{ z-index:1150 !important; }\n' +
      'html body #homeBottomSheet .hb-head, html body #homeBottomSheet .hb-grid{ touch-action:none !important; }\n' +
      '@media (max-width:639px){\n' +
      'html body #homeBottomSheet{ position:fixed !important; left:12px !important; right:12px !important; bottom:calc(12px + var(--safe-bottom, 0px)) !important; }\n' +
      'html body #homeBottomSheet.hb-state-peek .hb-grid{ display:grid !important; visibility:visible !important; opacity:1 !important; }\n' +
      'html body #homeBottomSheet.hb-state-peek .hb-action{ display:flex !important; visibility:visible !important; opacity:1 !important; }\n' +
      'html body #homeBottomSheet.hb-state-peek .hb-icon{ display:flex !important; visibility:visible !important; opacity:1 !important; width:44px !important; height:44px !important; }\n' +
      '}\n' +
      'html body #homeBottomSheet .hb-head{ transition:max-height .3s ease, opacity .25s ease, padding .3s ease !important; overflow:hidden !important; max-height:90px !important; }\n' +
      'html body #homeBottomSheet .hb-label{ overflow:hidden !important; transition:opacity .18s ease .12s, visibility 0s linear .12s, max-height .25s ease !important; }\n' +
      'html body #homeBottomSheet .hb-icon{ transition:width .3s ease, height .3s ease, border-radius .3s ease !important; }\n' +
      'html body #homeBottomSheet.hb-state-peek .hb-head{ max-height:0 !important; opacity:0 !important; padding-top:0 !important; padding-bottom:0 !important; }\n' +
      'html body #homeBottomSheet.hb-state-peek .hb-label{ opacity:0 !important; max-height:0 !important; overflow:hidden !important; visibility:hidden !important; transition:opacity .12s ease, visibility 0s, max-height .25s ease !important; }\n' +
      'html body #homeBottomSheet.hb-state-peek .hb-grid{ gap:2px !important; }\n' +
      'html body #homeBottomSheet.hb-state-peek .hb-action{ padding:2px 1px !important; gap:0 !important; }\n' +
      'html body #homeBottomSheet.hb-state-peek .hb-icon{ width:44px !important; height:44px !important; border-radius:15px !important; }\n' +
      'html body #homeBottomSheet.hb-state-peek{ padding:8px 14px calc(10px + env(safe-area-inset-bottom, 0px)) !important; }\n' +
      'html body #homeBottomSheet .hb-more{\n' +
      '  max-height:0 !important; opacity:0 !important; visibility:hidden !important; overflow:hidden !important;\n' +
      '  transition:max-height .3s ease, opacity .25s ease, visibility 0s linear .3s !important;\n' +
      '}\n' +
      'html body #homeBottomSheet.hb-state-full{ max-height:82dvh !important; }\n' +
      'html body #homeBottomSheet.hb-state-full .hb-more{\n' +
      '  visibility:visible !important; opacity:1 !important; max-height:38vh !important; overflow-y:auto !important;\n' +
      '  margin-top:10px !important; border-top:1px solid var(--border) !important; padding-top:10px !important;\n' +
      '  -webkit-overflow-scrolling:touch !important; transition:max-height .3s ease, opacity .25s ease, visibility 0s !important;\n' +
      '}\n' +
      'html body #homeBottomSheet .hb-more-group{ margin-bottom:10px !important; }\n' +
      'html body #homeBottomSheet .hb-more-title{ font-size:11px !important; font-weight:800 !important; letter-spacing:.4px !important; text-transform:uppercase !important; color:var(--text-muted) !important; margin:0 4px 6px !important; }\n' +
      'html body #homeBottomSheet .hb-more-row{\n' +
      '  display:flex !important; align-items:center !important; gap:10px !important; width:100% !important;\n' +
      '  min-height:44px !important; padding:8px 10px !important; border-radius:12px !important;\n' +
      '  background:transparent !important; border:none !important; color:var(--text) !important;\n' +
      '  font-size:13.5px !important; font-weight:600 !important; text-align:left !important; cursor:pointer !important;\n' +
      '}\n' +
      'html body #homeBottomSheet .hb-more-row:active{ background:var(--bg-2) !important; }\n' +
      'html body #homeBottomSheet .hb-more-row i{ width:20px !important; text-align:center !important; color:var(--text-muted) !important; }\n' +
      'html body #homeBottomSheet .hb-more-row .hb-more-chev{ margin-left:auto !important; font-size:12px !important; }\n';
    document.head.appendChild(st);
  }

  function sheetEl(){ try { return document.getElementById('homeBottomSheet'); } catch (e) { return null; } }

  function adjustMapPadding(){
    try {
      if (document.body.classList.contains('navigating') || document.body.classList.contains('google-nav')) return;
      if (typeof map === 'undefined' || !map || !map.easeTo) return;
      var sheet = sheetEl(); if (!sheet) return;
      var h = sheet.offsetHeight || 0;
      map.easeTo({ padding: { bottom: h + 8 }, duration: 250 });
    } catch (e) {}
  }

  function applyHbState(next, opts){
    opts = opts || {};
    if (STATES.indexOf(next) === -1) next = 'peek';
    state = next;
    if (!opts.skipPersist) {
      try { if (window.localStorage) window.localStorage.setItem(LS_KEY, next); } catch (e) {}
    }
    var sheet = sheetEl();
    if (sheet) {
      sheet.classList.remove('hb-state-peek', 'hb-state-half', 'hb-state-full');
      sheet.classList.add('hb-state-' + next);
      /* Giu dong bo voi co che cu: peek == hb-collapsed */
      try { sheet.classList.toggle('hb-collapsed', next === 'peek'); } catch (e) {}
      try {
        var t = sheet.querySelector('#hbToggle');
        if (t) t.textContent = (next === 'full') ? '˅' : '˄';
      } catch (e) {}
      try { if (typeof window.updateFabClusterV7 === 'function') window.updateFabClusterV7(); } catch (e) {}
    }
    if (!opts.skipPadding) adjustMapPadding();
  }

  function stepToward(dir){
    var i = STATES.indexOf(state);
    var n = i + dir;
    if (n < 0) n = 0;
    if (n > STATES.length - 1) n = STATES.length - 1;
    applyHbState(STATES[n]);
  }

  function cycleUp(){
    if (state === 'peek') applyHbState('half');
    else if (state === 'half') applyHbState('full');
    else applyHbState('peek');
  }

  function buildMore(){
    var more = document.createElement('div');
    more.className = 'hb-more';
    function row(icon, label, fn){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'hb-more-row';
      b.innerHTML = dkFaIcon(icon) + '<span>' + label + '</span><span class="hb-more-chev">›</span>';
      b.addEventListener('click', function(){ try { fn(); } catch (e) {} });
      return b;
    }
    function group(title, rows){
      var g = document.createElement('div'); g.className = 'hb-more-group';
      var t = document.createElement('p'); t.className = 'hb-more-title'; t.textContent = title;
      g.appendChild(t);
      rows.forEach(function(r){ g.appendChild(r); });
      return g;
    }
    function clickHb(id){ var el = document.getElementById(id); if (el) el.click(); }
    function openMenuSafe(){ try { if (typeof window.openMenu === 'function') window.openMenu(); } catch (e) {} }
    more.appendChild(group('Đã lưu', [
      row('fa-route', 'Lộ trình đã lưu', openMenuSafe),
      row('fa-history', 'Lịch sử chuyến đi', openMenuSafe),
      row('fa-share-nodes', 'Link đã chia sẻ', openMenuSafe)
    ]));
    more.appendChild(group('Cộng đồng', [
      row('fa-map-pin', 'Thêm POI', function(){ clickHb('hbAddPoi'); }),
      row('fa-exclamation-triangle', 'POI cảnh báo', function(){ clickHb('hbWarnPoi'); })
    ]));
    more.appendChild(group('Cài đặt', [
      row('fa-gear', 'Cài đặt', function(){ try { if (typeof window.openSettings === 'function') window.openSettings(); } catch (e) {} })
    ]));
    return more;
  }

  var lastDragEnd = 0;
  var lastDragMoved = 0;

  function enhance(sheet){
    if (!sheet) return;
    if (sheet._dkV11Enhanced) { applyHbState(state, { skipPersist: true }); return; }
    sheet._dkV11Enhanced = true;
    injectV11CSS();
    try {
      var old = sheet.querySelector('.hb-more');
      if (old) old.remove();
      var grid = sheet.querySelector('.hb-grid');
      var more = buildMore();
      if (grid && grid.parentNode && grid.parentNode.insertBefore) grid.parentNode.insertBefore(more, grid.nextSibling);
      else if (sheet.appendChild) sheet.appendChild(more);
    } catch (e) {}
    try {
      var sub = sheet.querySelector('.hb-subtitle');
      if (sub) sub.textContent = 'Chạm để mở nhanh  •  Kéo tay cầm để đổi nấc';
    } catch (e) {}
    var handle = null, toggleBtn = null;
    try { handle = sheet.querySelector('#hbHandle'); } catch (e) {}
    try { toggleBtn = sheet.querySelector('#hbToggle'); } catch (e) {}
    function bindTap(el){
      if (!el || el._dkV11Tap) return;
      el._dkV11Tap = true;
      el.addEventListener('click', function(){
        if (Date.now() - lastDragEnd < 350 && Math.abs(lastDragMoved) > 8) return;
        cycleUp();
      });
    }
    bindTap(handle);
    bindTap(toggleBtn);
    if (handle && !handle._dkV11Drag) {
      handle._dkV11Drag = true;
      var sy = 0, dragging = false, moved = 0;
      var prevMoved = 0, prevT = 0, lastVy = 0;
      var pendingDy = null, rafId = 0, dragSheet = null;
      var startH = 0, curH = 0;
      var rafFn = (typeof window !== 'undefined' && window.requestAnimationFrame) ? function(cb){ return window.requestAnimationFrame(cb); } : function(cb){ return setTimeout(cb, 16); };
      var cancelFn = (typeof window !== 'undefined' && window.cancelAnimationFrame) ? function(id){ window.cancelAnimationFrame(id); } : function(id){ clearTimeout(id); };
      var posY = function(e){ return (e.touches && e.touches[0]) ? e.touches[0].clientY : e.clientY; };
      var maxDragH = function(){
        try { return Math.round((window.innerHeight || 800) * 0.82); } catch (e) { return 640; }
      };
      /* Keo: DAY SHEET CAO LEN TAI CHO, day sheet dinh yen o mep duoi, KHONG
         dich chuyen ca thanh theo tay. Cum FAB bam theo nho ResizeObserver. */
      var applyHeight = function(){
        rafId = 0;
        if (pendingDy === null) return;
        var dy = pendingDy; pendingDy = null;
        var s = dragSheet || sheetEl();
        if (!s) return;
        var h = Math.max(56, Math.min(maxDragH(), startH - dy));
        curH = h;
        try {
          s.style.transition = 'none';
          s.style.overflow = 'hidden';
          s.style.height = h + 'px';
        } catch (e) {}
      };
      /* Tha tay: chon nac dich roi truot chieu cao ve dung nac do, roi doa inline style */
      var settle = function(s){
        var bez = 'height .38s cubic-bezier(.32,.72,.24,1)';
        var targetH = curH;
        try {
          s.style.height = '';
          targetH = s.offsetHeight || curH;
          s.style.height = curH + 'px';
          void s.offsetHeight;
          s.style.transition = bez;
          s.style.overflow = 'hidden';
          s.style.height = targetH + 'px';
        } catch (e) {}
        setTimeout(function(){
          try { s.style.transition = ''; s.style.height = ''; s.style.overflow = ''; } catch (e) {}
        }, 420);
      };
      var onMove = function(e){
        if (!dragging) return;
        var now = Date.now();
        var m = posY(e) - sy;
        if (now > prevT) lastVy = (m - prevMoved) / Math.max(1, now - prevT);
        prevMoved = m; prevT = now;
        moved = m;
        pendingDy = m;
        if (!rafId) rafId = rafFn(applyHeight);
      };
      var endDrag = function(){
        if (!dragging) return;
        dragging = false;
        if (rafId) { try { cancelFn(rafId); } catch (e) {} rafId = 0; pendingDy = null; }
        lastDragEnd = Date.now(); lastDragMoved = moved;
        if (moved < -48 || lastVy < -0.5) stepToward(1);
        else if (moved > 48 || lastVy > 0.5) stepToward(-1);
        var s = dragSheet || sheetEl();
        if (s) settle(s);
        dragSheet = null;
      };
      var startDrag = function(y){
        if (rafId) { try { cancelFn(rafId); } catch (e) {} rafId = 0; pendingDy = null; }
        sy = y; moved = 0; prevMoved = 0; prevT = Date.now(); lastVy = 0; dragging = true;
        dragSheet = sheetEl();
        try { startH = (dragSheet && dragSheet.offsetHeight) || 80; } catch (e) { startH = 80; }
        curH = startH;
      };
      handle.addEventListener('touchstart', function(e){ startDrag(posY(e)); }, { passive: true });
      handle.addEventListener('touchmove', onMove, { passive: true });
      handle.addEventListener('touchend', endDrag);
      handle.addEventListener('touchcancel', endDrag);
      /* [SHEET-DRAG 2026-11-26, v189] Keo duoc tu ca than sheet, khong chi tay cam 4px:
         keo ca khi bat dau tu nut (nut chiem gan het sheet o nac peek) — click cua nut
         duoc chan sau 1 lan keo that (xem capture handler ben duoi). Chi bo qua
         link/vung nhap/vung cuon .hb-more va chinh tay cam (da co listener rieng). */
      var dkDragFromSheet = function(e){
        try{
          var t = e.target;
          if (t && t.closest && t.closest('a, input, select, textarea, .hb-more, #hbHandle')) return;
        }catch(_){}
        startDrag(posY(e));
      };
      var dkDragMouse = function(e){
        try{
          var t = e.target;
          if (t && t.closest && t.closest('a, input, select, textarea, .hb-more, #hbHandle')) return;
        }catch(_){}
        startDrag(e.clientY);
      };
      try{ sheet.addEventListener('touchstart', dkDragFromSheet, { passive: true }); }catch(_){}
      try{ sheet.addEventListener('touchmove', onMove, { passive: true }); }catch(_){}
      try{ sheet.addEventListener('touchend', endDrag); }catch(_){}
      try{ sheet.addEventListener('touchcancel', endDrag); }catch(_){}
      try{ sheet.addEventListener('mousedown', dkDragMouse); }catch(_){}
      /* [v189] Keo xuat phat tu nut: chan click cua nut ngay sau 1 lan keo that
         (capture, chay truoc handler cua nut) de keo khong vo tinh bam nut. */
      try{ sheet.addEventListener('click', function(e){
        if (Date.now() - lastDragEnd < 350 && Math.abs(lastDragMoved) > 8) { e.stopPropagation(); e.preventDefault(); }
      }, true); }catch(_){}
      handle.addEventListener('mousedown', function(e){ startDrag(e.clientY); });
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', endDrag);
    }
    try {
      sheet.addEventListener('click', function(e){
        try {
          if (Date.now() - lastDragEnd < 350 && Math.abs(lastDragMoved) > 8) return;
          var t = (e.target && e.target.closest) ? e.target.closest('.hb-action, .hb-more-row') : null;
          if (t) setTimeout(function(){ applyHbState('peek'); }, 0);
          var hd = (e.target && e.target.closest) ? e.target.closest('.hb-head') : null;
          if (hd && !(e.target.closest && e.target.closest('#hbToggle'))) cycleUp();
        } catch (err) {}
      });
    } catch (e) {}
    attachClusterTracker(sheet);
    applyHbState(state, { skipPersist: true });
  }

  /* Cum nut dung yen (lenh Le 2026-11-26); tracker cu da tat, xem attachClusterTracker. */
  /* Cum nut KHONG bam theo sheet nua (lenh Le 2026-11-26): sheet mo len de len cum nut, cum nut dung yen o vi tri nac peek. */
  function attachClusterTracker(sheet){
    return;
  }

  function wrapBuilders(){
    ['buildHomeBottomSheet', 'buildHomeBottomSheetPremium'].forEach(function(k){
      try {
        var orig = window[k];
        if (typeof orig === 'function' && !orig._dkV11Wrapped) {
          var w = function(){ var r = orig.apply(this, arguments); try { var s = sheetEl(); if (s) enhance(s); } catch (e) {} return r; };
          w._dkV11Wrapped = true;
          window[k] = w;
        }
      } catch (e) {}
    });
  }

  /* Dang dan duong: ep ve peek, het dan thi tra lai nac cu */
  try {
    var bodyObs = new MutationObserver(function(){
      try {
        var nav = document.body.classList.contains('navigating') || document.body.classList.contains('google-nav');
        if (nav && !navForced) { navForced = true; savedBeforeNav = state; applyHbState('peek', { skipPersist: true }); }
        else if (!nav && navForced) { navForced = false; applyHbState(savedBeforeNav || state, { skipPersist: true }); }
      } catch (e) {}
    });
    bodyObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  } catch (e) {}

  /* Sheet bi build lai (tao element moi): enhance lai element moi */
  try {
    var sheetObs = new MutationObserver(function(){
      try { var s = sheetEl(); if (s && !s._dkV11Enhanced) enhance(s); } catch (e) {}
    });
    sheetObs.observe(document.body, { childList: true, subtree: false });
  } catch (e) {}

  injectV11CSS();
  wrapBuilders();
  var s0 = sheetEl();
  if (s0) enhance(s0);
  document.addEventListener('DOMContentLoaded', function(){ var s = sheetEl(); if (s) enhance(s); });
  setTimeout(function(){ var s = sheetEl(); if (s) enhance(s); }, 700);
})();
/* [RP-MODE 2026-11-25] Che do chon duong: an search/nut/marker khi xem truoc tuyen */
(function(){ try{ if (document.getElementById('rpModeCss')) return; var st = document.createElement('style'); st.id = 'rpModeCss'; st.textContent = 'body.rp-preview-open .floating-search,body.rp-preview-open #searchBar,body.rp-preview-open .search-bar,body.rp-preview-open #suggestionsBox,body.rp-preview-open #mainMenuBtn,body.rp-preview-open #fabClusterLeft,body.rp-preview-open #fabClusterRight,body.rp-preview-open #btnCompass,body.rp-preview-open #mainLocateBtn,body.rp-preview-open #btnLayerMenu,body.rp-preview-open #btnQuickPin,body.rp-preview-open #btnReport,body.rp-preview-open #btnRestStopFilter,body.rp-preview-open #mainDirBtn,body.rp-preview-open #btnNearbySearch{display:none !important}body.rp-preview-open .maplibregl-marker{pointer-events:none !important}body.rp-preview-open .maplibregl-marker .rp-map-marker{pointer-events:auto !important}body.rp-preview-open .maplibregl-popup{pointer-events:none !important}'; document.head.appendChild(st); }catch(e){} })();

/* [STREETVIEW-360 2026-11-26] Xem pho 360 do bang Mapillary: nut o bottom sheet -> lop duong co anh -> cham map mo khung 360, tam giac cam theo vi tri + huong xem. Chi them moi, khong sua/xoa code cu. */
var dk360Mode = false;
var dk360Viewer = null;
var dk360LibPromise = null;
var dk360FrameEl = null;
var dk360TriMarker = null;
var dk360TriBearing = 0;
var dk360LastReq = 0;
var dk360LastTapKey = '';
var dk360LastTapAt = 0;
var dk360Prefetched = null;
var dk360LastMapMoveAt = 0;
var dk360StyleHooked = false;
var dk360RotateHooked = false;
var dk360LineClickHooked = false;
var dk360HiddenEls = [];
var dk360SyncSeq = 0;
var dk360JumpTimer = null;
var dk360LastJumpLng = null;
var dk360LastJumpLat = null;
var dk360FollowTarget = null;
var dk360FollowRaf = null;
var dk360FollowRafIsTimeout = false;
var dk360FollowRunning = false;
var DK360_WORKER='https://map-birthday.anhminhadof123.workers.dev';
var DK360_GRAPH=DK360_WORKER+'/api/mapillary-graph/images';
var DK360_GRAPH_ENDPOINT=DK360_WORKER+'/api/mapillary-graph/';
var DK360_SRC = 'dk360-coverage-src';
var DK360_LAYER = 'dk360-coverage-lines';

function dk360Toast(msg){ try{ if (typeof showCustomToast === 'function') showCustomToast(msg, 'warning'); else if (typeof console !== 'undefined' && console.warn) console.warn('[dk360]', msg); }catch(_){} }

function dk360InjectCss(){
  try{
    if (document.getElementById('dk360Css')) return;
    var st = document.createElement('style');
    st.id = 'dk360Css';
    st.textContent = [
      '#dk360Frame{position:fixed;left:0;right:0;top:0;height:55%;z-index:60;background:#000;display:flex;flex-direction:column;box-shadow:0 4px 18px rgba(0,0,0,.35);}',
      '#dk360Bar{height:40px;flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;padding:0 8px 0 14px;background:var(--card-2,#0f172a);color:var(--text,#fff);font-weight:700;font-size:13px;}',
      '#dk360Bar small{opacity:.7;font-weight:500;margin-left:6px;}',
      '#dk360CloseBtn{width:32px;height:32px;border-radius:50%;border:0;background:var(--bg-2,rgba(255,255,255,.16));color:var(--text,#fff);font-size:16px;line-height:1;cursor:pointer;}',
      '#dk360ExitBtn{position:fixed;right:16px;bottom:calc(20px + var(--safe-bottom,0px));width:44px;height:44px;border-radius:50%;border:0;background:rgba(15,23,42,.88);color:#fff;font-size:20px;line-height:1;cursor:pointer;z-index:70;display:none;box-shadow:0 4px 14px rgba(0,0,0,.35);}',
      'body.dk360-mode-on #dk360ExitBtn{display:flex;align-items:center;justify-content:center;}',
      '#dk360ViewerBox{flex:1 1 auto;position:relative;min-height:0;}',
      '.dk360-tri{width:30px;height:30px;pointer-events:none;}',
      '.dk360-tri-inner{width:30px;height:30px;display:block;transform-origin:center;}',
      '#dk360Row{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;margin:8px 0 2px;border-radius:14px;border:1px solid var(--border,#cbd5e1);background:var(--card-2,#f1f5f9);color:var(--text,#0f172a);font-weight:700;font-size:13px;cursor:pointer;text-align:left;}',
      '#dk360Row .dk360-ic{flex:0 0 auto;width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,#06b6d4,#3b82f6);display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(59,130,246,.35);}',
      '#dk360Row .dk360-tx{flex:1 1 auto;line-height:1.3;}',
      '#dk360Row .dk360-tx small{display:block;font-weight:500;font-size:11px;opacity:.72;}',
      '#dk360Row .dk360-state{flex:0 0 auto;font-size:11px;font-weight:800;padding:4px 8px;border-radius:999px;background:var(--bg-2,#e2e8f0);color:var(--text-muted,#475569);}',
      '#dk360Row.dk360-on{border-color:#06b6d4;background:rgba(6,182,212,.12);}',
      '#dk360Row.dk360-on .dk360-state{background:#06b6d4;color:#fff;}',
      'html body #homeBottomSheet.hb-collapsed #dk360Row{display:none !important;}',
      'html body.dk360-mode-on #topBarSplit,html body.dk360-mode-on .floating-search,html body.dk360-mode-on #searchBar,html body.dk360-mode-on .search-bar,html body.dk360-mode-on #suggestionsBox,html body.dk360-mode-on #mainMenuBtn,html body.dk360-mode-on #menuBtn,html body.dk360-mode-on #fabClusterLeft,html body.dk360-mode-on #fabClusterRight,html body.dk360-mode-on #btnCompass,html body.dk360-mode-on #mainLocateBtn,html body.dk360-mode-on #btnLayerMenu,html body.dk360-mode-on #btnQuickPin,html body.dk360-mode-on #btnReport,html body.dk360-mode-on #btnRestStopFilter,html body.dk360-mode-on #mainDirBtn,html body.dk360-mode-on #btnNearbySearch{display:none !important}',
      'body.dk360-mode-on #homeBottomSheet{z-index:40 !important;}'
    ].join('\n');
    document.head.appendChild(st);
  }catch(_){}
}

function dk360EnsureButton(){
  try{
    var sheet = document.getElementById('homeBottomSheet');
    if (!sheet) return;
    if (document.getElementById('dk360Row')) { dk360SetRowState(); return; }
    var grid = sheet.querySelector('.hb-grid');
    if (!grid) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'dk360Row';
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = '<span class="dk360-ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10a9 9 0 0 1 18 0"/><path d="M3 10h18"/><circle cx="12" cy="10" r="2" fill="#fff" stroke="none"/><path d="M6 17l2.5-2.5L11 17l2-2 2.5 2.5"/></svg></span><span class="dk360-tx">Xem phố 360°<small>Chạm vào đường để xem ảnh gần nhất</small></span><span class="dk360-state">Tắt</span>';
    btn.addEventListener('click', function(){ try{ dk360Toggle(); }catch(_){} });
    grid.insertAdjacentElement('afterend', btn);
    dk360SetRowState();
  }catch(_){}
}

function dk360EnsureExitBtn(){
  try{
    if (document.getElementById('dk360ExitBtn')) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'dk360ExitBtn';
    b.title = 'Đóng chế độ 360°';
    b.setAttribute('aria-label', 'Đóng chế độ 360°');
    b.textContent = '✕';
    b.addEventListener('click', function(){ try{ dk360SetMode(false); }catch(_){} });
    document.body.appendChild(b);
  }catch(_){}
}

function dk360SetRowState(){
  try{
    var b = document.getElementById('dk360Row');
    if (!b) return;
    b.classList.toggle('dk360-on', !!dk360Mode);
    b.setAttribute('aria-pressed', dk360Mode ? 'true' : 'false');
    var s = b.querySelector('.dk360-state');
    if (s) s.textContent = dk360Mode ? 'Đang bật' : 'Tắt';
  }catch(_){}
}

function dk360HideChrome(on){
  try{
    if (on){
      var sels = ['#homeBottomSheet', '#topBarSplit', '.floating-search', '#searchBar', '.search-bar', '#suggestionsBox', '#mainMenuBtn', '#menuBtn', '#fabClusterLeft', '#fabClusterRight', '#btnCompass', '#mainLocateBtn', '#btnLayerMenu', '#btnQuickPin', '#btnReport', '#btnRestStopFilter', '#mainDirBtn', '#btnNearbySearch', '#btnAiFab'];
      for (var i = 0; i < sels.length; i++){
        var els = null;
        try{ els = document.querySelectorAll(sels[i]); }catch(_){ els = null; }
        if (!els) continue;
        for (var j = 0; j < els.length; j++){
          (function(el){
            for (var k = 0; k < dk360HiddenEls.length; k++){ if (dk360HiddenEls[k].el === el) return; }
            var prev = '', prevPr = '';
            try{ prev = el.style.getPropertyValue('display') || ''; prevPr = el.style.getPropertyPriority('display') || ''; }catch(_){}
            dk360HiddenEls.push({ el: el, display: prev, priority: prevPr });
            try{ el.style.setProperty('display', 'none', 'important'); }catch(_){}
          })(els[j]);
        }
      }
    } else {
      for (var n = 0; n < dk360HiddenEls.length; n++){
        var rec = dk360HiddenEls[n];
        try{
          if (rec.display) rec.el.style.setProperty('display', rec.display, rec.priority || '');
          else rec.el.style.removeProperty('display');
        }catch(_){}
      }
      dk360HiddenEls = [];
    }
  }catch(_){}
}

function dk360InjectSearchTextCss(){
  try{
    if (document.getElementById('dk360SearchTextCss')) return;
    var st = document.createElement('style');
    st.id = 'dk360SearchTextCss';
    st.textContent = [
      'html body #topBarSplit .floating-search input,html body #topBarSplit #searchBar input,html body .floating-search input,html body .floating-search .search-input{color:var(--text) !important;}',
      'html body #topBarSplit .floating-search input::placeholder,html body .floating-search input::placeholder{color:var(--text-muted) !important;}'
    ].join('\n');
    document.head.appendChild(st);
  }catch(_){}
}

function dk360Toggle(){
  dk360EnsureButton();
  dk360SetMode(!dk360Mode);
}

function dk360SetMode(on){
  dk360Mode = !!on;
  dk360SetRowState();
  try{ document.body.classList.toggle('dk360-mode-on', dk360Mode); }catch(_){}
  try{ dk360HideChrome(dk360Mode); }catch(_){}
  try{
    if (dk360Mode){
      dk360CloseOpenPopup();
      try{ if (typeof map !== 'undefined' && map && typeof map.jumpTo === 'function') map.jumpTo({ bearing: 0, pitch: 0 }); }catch(_){}
      // FIX 2026-11-28: truoc day dk360AddCoverage() khong co ai goi nen duong xanh khong bao gio hien; goi o day khi bat 360 do
      try{ dk360AddCoverage(); }catch(_){}
      // 2026-11-29: duong xanh chi hien khi dang o che do 360 do
      try{ dk360SetCoverageVisible(true); }catch(_){}
    } else {
      dk360CloseViewer();
      // 2026-11-29: tat 360 do thi an duong xanh (chi hien khi an vao 360 do)
      try{ dk360SetCoverageVisible(false); }catch(_){}
    }
  }catch(_){}
}

function dk360AddCoverage(){
  try{
    if (typeof map === 'undefined' || !map) return;
    if (!dk360StyleHooked){
      dk360StyleHooked = true;
      try{ map.on('style.load', function(){ try{ dk360AddCoverage(); }catch(_){} }); }catch(_){}
    }
    // FIX 2026-11-28: truoc day ham nay dung map.loaded() de cho roi moi them layer — nhung loaded() chi true khi MOI tile da tai xong, trong khi su kien 'load' ban ra tu truoc do, nen ham cu return som roi cho once('load') khong bao gio toi nua (chan doan live: calls=2 added=0 err=none). Gio them source/layer ngay khi style da load (giong initMapillarySignsLayer, giong trang test chay duoc); neu style chua xong thi addSource se throw va duoc bat o catch duoi.
    if (typeof map.getSource === 'function' && !map.getSource(DK360_SRC)){
      map.addSource(DK360_SRC, {
        type: 'vector',
        tiles: [DK360_WORKER + '/api/mapillary-coverage/{z}/{x}/{y}'],
        minzoom: 6,
        maxzoom: 14
      });
    }
    if (typeof map.getLayer === 'function' && !map.getLayer(DK360_LAYER)){
      map.addLayer({
        id: DK360_LAYER,
        type: 'line',
        source: DK360_SRC,
        'source-layer': 'sequence',
        // v8.0 (all capture): tile 'mly1_public' khong co quality_score — dung coalesce de mac dinh 0,
        // khong thi filter loai het (get tra null, >= null 0 = false). Van tuong thich tile Best cu (co quality).
        filter: ['>=', ['coalesce', ['get', 'quality_score'], 0], DK360_MIN_QUALITY],
        minzoom: 6,
        maxzoom: 22,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        // BEST DEDUPE 2026-11-28: layer vector nay CHI de nap tile (khong ve) — opacity 0 chu KHONG dung visibility 'none',
        // vi MapLibre chi nap tile cho source khi co layer hien thi dung no (isHidden -> used=false -> khong nap tile).
        // Duong xanh that su duoc ve o layer GeoJSON dk360-best-lines ben duoi (sau khi dedupe).
        paint: { 'line-color': '#05CB63', 'line-width': 2, 'line-opacity': 0 }
      });
    }
    // BEST DEDUPE: source + layer GeoJSON ve cac sequence tot nhat (1 duong/pho) sau khi loc trung
    if (typeof map.getSource === 'function' && !map.getSource(DK360_BEST_SRC)){
      map.addSource(DK360_BEST_SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    }
    if (typeof map.getLayer === 'function' && !map.getLayer(DK360_BEST_LAYER)){
      map.addLayer({
        id: DK360_BEST_LAYER,
        type: 'line',
        source: DK360_BEST_SRC,
        minzoom: 6,
        maxzoom: 22,
        // 2026-11-29: duong xanh chi hien khi dang o che do 360 do — mac dinh an
        layout: { 'line-cap': 'round', 'line-join': 'round', 'visibility': (typeof dk360Mode !== 'undefined' && dk360Mode) ? 'visible' : 'none' },
        // V3 2026-11-29: net DAY len giong Mapillary Best captures (truoc day width 2 nhin nhu soi to) — day dan theo zoom
        // v8 2026-11-29 (user duyet 'lam net day len'): day them ~60% — z14: 4->6, z16: 5->8, z18: 7->10
        // v8.0 2026-11-29 (user chot all capture): doan tren duong doi sang XANH DAM #059669
        paint: { 'line-color': DK360_DARK_GREEN, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 2, 12, 3, 14, 6, 16, 8, 18, 10], 'line-opacity': 0.85 }
      });
    }
    // v8.1 2026-11-29 (user chot bo do cam): lop do cam ngoai duong da bi xoa — chi giu duong xanh dam.
    // Chi chay lai dedupe khi ban do DA TAI XONG het tile (idle) hoac khi di chuyen/zoom xong (moveend).
    // FIX 2026-11-29 (duong xanh nhap nhay khi zoom: co luc noi, co luc mat, co luc dut):
    // truoc day chay lai tren MOI su kien 'sourcedata' (moi tile ve la chay 1 lan).
    // Khi zoom, tile ve tung dot -> querySourceFeatures chi tra ve tile DA TAI (bo du lieu thieu),
    // nen duong luc co luc khong; luc tile duong chua ve thi dk360BuildRoadLines tra rong
    // va code roi xuong dedupe v4/v5 cu (ve tu sequence, khac han v6) -> duong doi hinh lien tuc.
    // Gio chi chay khi idle (tat ca tile da ve, bo du lieu day du) -> duong on dinh o moi muc zoom.
    // (idle cung sua duoc loi cu 'duong bien mat khi zoom len z17' vi tile duong ve xong moi chay.)
    if (!dk360DedupeHooked){
      dk360DedupeHooked = true;
      try{ map.on('idle', function(){ try{ dk360ScheduleDedupe(); }catch(_){} }); }catch(_){}
      try{ map.on('moveend', function(){ try{ dk360ScheduleDedupe(); }catch(_){} }); }catch(_){}
    }
    // v7.9 (user duyet 'sua di'): bam truc tiep vao duong xanh cung mo anh 360 do.
    // Truoc day chi co general map click goi dk360HandleTap; kiem tra live v7.8 o Bien Hoa thay bam
    // duong xanh chi dat diem (mo popup vi tri) chu khong mo anh, trong khi bam cham tim thi mo duoc.
    // Layer handler chay TRUOC general map click, goi thang dk360HandleTap; dedupe 300ms trong
    // dk360HandleTap dam bao khong chay dk360JumpTo 2 lan khi ca 2 handler cung chay.
    if (!dk360LineClickHooked){
      dk360LineClickHooked = true;
      try{ map.on('click', DK360_BEST_LAYER, function(ev){ try{ if (typeof dk360HandleTap === 'function') dk360HandleTap(ev.lngLat); }catch(_){} }); }catch(_){}
      try{ map.on('click', DK360_LAYER, function(ev){ try{ if (typeof dk360HandleTap === 'function') dk360HandleTap(ev.lngLat); }catch(_){} }); }catch(_){}
      // v8.1: lop do cam da bi xoa — khong con click handler cho no.
    }
    dk360ScheduleDedupe();
    // Dam bao trang thai an/hien dung voi che do 360 do hien tai (vd sau khi doi style)
    try{ dk360SetCoverageVisible(typeof dk360Mode !== 'undefined' && !!dk360Mode); }catch(_){}
  }catch(err){
    try{ console.error('[dk360] addCoverage failed', err); }catch(_){}
  }
}

// 2026-11-29: duong xanh chi hien khi dang o che do 360 do (an vao 360 do moi hien, tat 360 do thi an).
// Chi an/hien layer GeoJSON dk360-best-lines; KHONG an layer vector (no chi de nap tile, opacity 0) vi
// MapLibre chi nap tile khi co layer hien thi dung source do.
function dk360SetCoverageVisible(visible){
  try{
    if (typeof map === 'undefined' || !map) return;
    if (typeof map.getLayer === 'function' && map.getLayer(DK360_BEST_LAYER)){
      map.setLayoutProperty(DK360_BEST_LAYER, 'visibility', visible ? 'visible' : 'none');
    }
    // v8.1: lop do cam da bi xoa — chi an/hien layer xanh dam.
  }catch(_){}
}

// BEST DEDUPE v5 2026-11-29: road-snapping — keo duong xanh vao tim duong that (nhu Mapillary map-matching).
// (v4 loc quality/khoang cach da cham gioi han: doan lac la sequence CHAT LUONG CAO nen loc quality khong loai duoc;
//  duong doi nam tren cac cach khac nhau (duong xe vs loi di bo ven ho) cach nhau >30m.
//  Thu nghiem offline tile Ho Guom that (duong z16 day du): snap R=30m + noi off-road <50m giu 97% do dai
//  va 95% so pho cua v4, chi cat ~3km doan lac; duong doi tren cung 1 pho snap ve cung tim duong -> nhin nhu 1 duong.)
var DK360_BEST_SRC = 'dk360-best-src';
var DK360_BEST_LAYER = 'dk360-best-lines';
var DK360_DARK_GREEN = '#059669'; // v8.0: xanh dam cho doan tren duong (user chot, giu lai o v8.1)
var dk360DedupeHooked = false;
var dk360DedupeTimer = null;
var DK360_CELL = 0.00015; // ~16m: o luoi chi muc diem da giu (de tra cuu nhanh)
var DK360_MIN_QUALITY = 0; // (v7.5) bo loc chat luong: bam mo 360° khong loc chat luong, duong nao co anh la to xanh (ke ca sequence chat luong thap)
var dk360V6Status = 'chua-chay'; // 'v6:N' neu ve duong that duoc N polyline, 'fallback' neu roi ve dedupe cu
var DK360_SUPPRESS_R = 30; // m: doan moi bi bo neu diem giua cua no cach doan tot hon <= 30m
var DK360_MIN_POLY_M = 15; // (v7.5) bo polyline ngan hon 15m (tu 30m): doan ngan co anh cung to xanh, khop voi bam mo 360°
var DK360_BRIDGE_M = 20; // noi 2 duong neu dau-cuoi cach nhau <= 20m
var DK360_BRIDGE_ANGLE = 35; // ...va huong lech nhau < 35 do
var DK360_SNAP_R = 30; // m (v5): dinh duong xanh snap vao tim duong neu cach duong <= 30m
var DK360_SNAP_BRIDGE = 50; // m (v5): noi thang qua doan off-road ngan hon 50m (GPS lech); doan off-road dai hon thi cat bo (doan lac)
var DK360_COVER_R = 50; // m (v7.8, tu 25m): 1 dinh duong duoc to xanh neu co diem Mapillary trong vong 50m — KHOP ban kinh bam mo 360° (50m), cho nao bam duoc la cho do xanh; doi lai co the to nham pho song song cach 30-50m
var DK360_GAP_BRIDGE = 50; // m (v7.7): noi doan dut ngan hon 50m (anh thua, cach nhau >25m) de duong xanh lien mach — khop ban kinh bam 50m; doan khong anh dai hon 50m thi van cat (dung la khong co anh)
var DK360_SUP_R = 12; // m (v7.1): 2 duong song song cach nhau <= 12m thi chi giu 1 (2 chieu cua cung 1 pho cach nhau 5-8m; 2 pho rieng cach nhau 15m+)
var DK360_SUP_THRESH = 0.6; // (v7): neu >= 60% diem mau cua 1 duong nam trong SUP_R cua duong da giu thi coi la trung lap -> bo
var DK360_ROAD_CLASSES = { street: 1, street_limited: 1, tertiary: 1, secondary: 1, primary: 1, service: 1, tertiary_link: 1, secondary_link: 1, primary_link: 1, motorway: 1, trunk: 1, motorway_link: 1, trunk_link: 1, minor: 1 }; // loai duong duoc ve xanh (v6.1: BO 'path' — loi di bo gay doan cheo cat qua nha + duong doi song song voi duong chinh; giu 'service' de ngo/hem van co duong)
var dk360LastCenter = null; // [lng, lat] luc tinh duong xanh lan cuoi (v7.3: de biet co can tinh lai khong)
var dk360LastZoom = null; // zoom luc tinh lan cuoi
var dk360HasLines = false; // lan tinh cuoi co ra duong xanh khong

function dk360DistM(a, b){
  var R = 6371000, dLa = (b[1]-a[1]) * Math.PI/180, dLo = (b[0]-a[0]) * Math.PI/180;
  var la1 = a[1]*Math.PI/180, la2 = b[1]*Math.PI/180;
  var h = Math.sin(dLa/2)*Math.sin(dLa/2) + Math.cos(la1)*Math.cos(la2)*Math.sin(dLo/2)*Math.sin(dLo/2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

function dk360PolyLen(line){
  var L = 0;
  for (var i = 0; i + 1 < line.length; i++) L += dk360DistM(line[i], line[i+1]);
  return L;
}

function dk360ScheduleDedupe(){
  try{
    if (dk360DedupeTimer) clearTimeout(dk360DedupeTimer);
    dk360DedupeTimer = setTimeout(function(){ try{ dk360DedupeAndRender(); }catch(_){} }, 400);
  }catch(_){}
}

// Diem gan nhat tren doan AB (tra ve {q, d}: diem + khoang cach met).
function dk360ClosestOnSeg(p, a, b){
  var dx = b[0] - a[0], dy = b[1] - a[1];
  var len2 = dx*dx + dy*dy;
  var t = len2 ? ((p[0]-a[0])*dx + (p[1]-a[1])*dy) / len2 : 0;
  if (t < 0) t = 0; if (t > 1) t = 1;
  var q = [a[0] + t*dx, a[1] + t*dy];
  return { q: q, d: dk360DistM(p, q) };
}

// Tim nguon duong trong style hien tai (TrackAsia: source 'base', source-layer 'road';
// style dang OpenMapTiles: source-layer 'transportation'). Tra ve null neu khong tim thay.
function dk360FindRoadSource(){
  try{
    var st = (typeof map !== 'undefined' && map && map.getStyle) ? map.getStyle() : null;
    if (!st || !st.layers) return null;
    for (var i = 0; i < st.layers.length; i++){
      var l = st.layers[i];
      if (!l || l.type !== 'line' || !l.source || !l['source-layer']) continue;
      if (l['source-layer'] === 'road' || l['source-layer'] === 'transportation'){
        return { source: l.source, sourceLayer: l['source-layer'] };
      }
    }
  }catch(_){}
  return null;
}

// Snap 1 polyline vao tim duong: dinh nao cach duong <= DK360_SNAP_R thi keo ve diem gan nhat tren duong;
// doan off-road ngan (< DK360_SNAP_BRIDGE) thi noi thang; doan off-road dai thi cat bo. Tra ve mang cac doan da snap.
function dk360SnapPolyline(poly, roadGrid){
  function nearestRoad(p){
    var cx = Math.round(p[0] / DK360_CELL), cy = Math.round(p[1] / DK360_CELL);
    var best = null, bestD = Infinity;
    for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++){
      var arr = roadGrid[(cx + dx) + ':' + (cy + dy)];
      if (!arr) continue;
      for (var k = 0; k < arr.length; k++){
        var r = dk360ClosestOnSeg(p, arr[k].a, arr[k].b);
        if (r.d < bestD){ bestD = r.d; best = r.q; }
      }
    }
    return bestD <= DK360_SNAP_R ? best : null;
  }
  var snapped = [];
  for (var i = 0; i < poly.length; i++) snapped.push(nearestRoad(poly[i]));
  var out = [];
  var cur = [];
  var offRun = [];
  var offLen = 0;
  function flushCur(){ if (cur.length >= 2 && dk360PolyLen(cur) >= DK360_MIN_POLY_M) out.push(cur); cur = []; }
  for (var j = 0; j < poly.length; j++){
    if (snapped[j]){
      if (offRun.length){
        if (offLen >= DK360_SNAP_BRIDGE) flushCur();
        offRun = []; offLen = 0;
      }
      cur.push(snapped[j]);
    } else {
      if (cur.length){
        offRun.push(poly[j]);
        if (offRun.length > 1) offLen += dk360DistM(offRun[offRun.length-2], poly[j]);
      }
    }
  }
  flushCur();
  return out;
}

// v8.3 2026-11-29 (user bao "co anh ma van dut", nhieu khu): chen them dinh doc theo duong moi ~stepM met.
// Duong thang dai it dinh (ngoai o, QL) thi diem giua duong khong duoc kiem tra anh — anh o giua duong
// nhung 2 dinh 2 dau xa anh nen ca doan bi trang. Lam day dinh thi kiem tra doc ca doan duong.
// Tra ve mang toa do moi (dinh goc + dinh chen).
function dk360Densify(line, stepM){
  var out = [];
  for (var i = 0; i < line.length; i++){
    var p = line[i];
    if (i > 0 && p && line[i-1]){
      var prev = line[i-1];
      if (typeof prev[0] === 'number' && typeof p[0] === 'number' && typeof prev[1] === 'number' && typeof p[1] === 'number'){
        var d = dk360DistM(prev, p);
        var n = Math.floor(d / stepM);
        for (var k = 1; k <= n; k++){
          var t = k / (n + 1);
          out.push([prev[0] + (p[0]-prev[0])*t, prev[1] + (p[1]-prev[1])*t]);
        }
      }
    }
    out.push(p);
  }
  return out;
}

// v6 2026-11-29: ve DUONG THAT thay vi loc sequence. Lay duong tu style hien tai, to xanh doan nao co
// diem Mapillary trong vong DK360_COVER_R. Duong that da la tim duong hoan hao (1 duong/pho, khong lech,
// khong doan lac cat qua nha). Tra ve mang polyline (duong that), hoac null neu khong lay duoc duong.
function dk360BuildRoadLines(mapillaryList){
  var roadSrc = dk360FindRoadSource();
  if (!roadSrc) return null;
  var roadFeats = [];
  try{ roadFeats = map.querySourceFeatures(roadSrc.source, { sourceLayer: roadSrc.sourceLayer }) || []; }catch(_){ return null; }
  if (!roadFeats.length) return null;
  // chi muc diem Mapillary vao luoi (de tra cuu nhanh)
  var mpGrid = {};
  function mpCellKey(lng, lat){ return Math.round(lng / DK360_CELL) + ':' + Math.round(lat / DK360_CELL); }
  var mpCount = 0;
  for (var i = 0; i < mapillaryList.length; i++){
    var feat = mapillaryList[i];
    if (!feat || !feat.rings) continue;
    for (var r = 0; r < feat.rings.length; r++){
      var coords = feat.rings[r];
      for (var c = 0; c < coords.length; c++){
        var p = coords[c];
        if (!p || typeof p[0] !== 'number' || typeof p[1] !== 'number') continue;
        var k = mpCellKey(p[0], p[1]);
        (mpGrid[k] = mpGrid[k] || []).push(p);
        mpCount++;
      }
    }
  }
  if (!mpCount) return null;
  function hasCoverageNear(p){
    var cx = Math.round(p[0] / DK360_CELL), cy = Math.round(p[1] / DK360_CELL);
    for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++){
      var arr = mpGrid[(cx + dx) + ':' + (cy + dy)];
      if (!arr) continue;
      for (var k = 0; k < arr.length; k++) if (dk360DistM(p, arr[k]) <= DK360_COVER_R) return true;
    }
    return false;
  }
  var outPolys = [];
  for (var rf = 0; rf < roadFeats.length; rf++){
    var rfeat = roadFeats[rf];
    if (!rfeat || !rfeat.geometry || !rfeat.geometry.coordinates) continue;
    var rcls = rfeat.properties && rfeat.properties.class;
    if (!rcls || !DK360_ROAD_CLASSES[rcls]) continue;
    var rtype = rfeat.geometry.type;
    var rlines = rtype === 'LineString' ? [rfeat.geometry.coordinates] : (rtype === 'MultiLineString' ? rfeat.geometry.coordinates : null);
    if (!rlines) continue;
    for (var rl = 0; rl < rlines.length; rl++){
      var rc = rlines[rl];
      // v8.3: lam day dinh moi 10m truoc khi kiem tra anh (xem dk360Densify) — duong thang dai it dinh
      // thi anh o giua duong van duoc tinh, khong bi trang oan.
      try{ rc = dk360Densify(rc, 10); }catch(_){}
      var cur = [];
      var gap = []; // dinh khong anh ke tu dinh co anh cuoi (de noi dut)
      var gapLen = 0; // do dai doan khong anh dang cho
      for (var j = 0; j < rc.length; j++){
        var pt = rc[j];
        if (!pt || typeof pt[0] !== 'number' || typeof pt[1] !== 'number') continue;
        if (hasCoverageNear(pt)){
          if (gap.length){
            if (gapLen <= DK360_GAP_BRIDGE){
              for (var g = 0; g < gap.length; g++) cur.push(gap[g]); // noi dut ngan: giu ca dinh trong doan khong anh
            } else {
              if (cur.length >= 2 && dk360PolyLen(cur) >= DK360_MIN_POLY_M) outPolys.push(cur);
              cur = [];
            }
            gap = []; gapLen = 0;
          }
          cur.push(pt);
        } else {
          var prevPt = gap.length ? gap[gap.length - 1] : (cur.length ? cur[cur.length - 1] : null);
          if (prevPt) gapLen += dk360DistM(prevPt, pt);
          gap.push(pt);
        }
      }
      // doan khong anh o cuoi duong (khong con anh sau do) thi khong noi — duong xanh dung o dinh co anh cuoi
      if (cur.length >= 2 && dk360PolyLen(cur) >= DK360_MIN_POLY_M) outPolys.push(cur);
    }
  }
  // v7 2026-11-29: gop 2 chieu song song thanh 1 duong/pho. Sap xep dai truoc; 1 duong bi bo neu
  // >= 60% diem mau (cach nhau ~10m) cua no nam trong 12m (v7.1, tu 10m) cua duong da giu. 2 chieu cua 1 pho cach
  // nhau 5-8m nen bi gop; 2 pho rieng cach nhau 15m+ nen giu nguyen.
  try{
    outPolys.sort(function(a, b){ return dk360PolyLen(b) - dk360PolyLen(a); });
    var keptGrid = {};
    function keptCellKey(lng, lat){ return Math.round(lng / DK360_CELL) + ':' + Math.round(lat / DK360_CELL); }
    function nearKept(p){
      var cx = Math.round(p[0] / DK360_CELL), cy = Math.round(p[1] / DK360_CELL);
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++){
        var arr = keptGrid[(cx + dx) + ':' + (cy + dy)];
        if (!arr) continue;
        for (var k = 0; k < arr.length; k++) if (dk360DistM(p, arr[k]) <= DK360_SUP_R) return true;
      }
      return false;
    }
    var keptPolys = [];
    for (var sp = 0; sp < outPolys.length; sp++){
      var poly = outPolys[sp];
      var total = 0, near = 0, acc = 0;
      for (var si = 0; si < poly.length; si++){
        if (si > 0) acc += dk360DistM(poly[si - 1], poly[si]);
        if (si === 0 || acc >= 10) { total++; if (nearKept(poly[si])) near++; acc = 0; }
      }
      if (total > 0 && near / total >= DK360_SUP_THRESH) continue; // trung lap voi duong da giu -> bo
      keptPolys.push(poly);
      for (var kp = 0; kp < poly.length; kp++){
        var kk = keptCellKey(poly[kp][0], poly[kp][1]);
        (keptGrid[kk] = keptGrid[kk] || []).push(poly[kp]);
      }
    }
    outPolys = keptPolys;
  }catch(_){}
  // v8.3 2026-11-29 (user bao "co anh ma van dut", nhieu khu): noi cac doan xanh o nga ba.
  // Duong that bi cat nho o moi nga re (moi feature 1 doan) nen net xanh dut o do du 2 ben deu co anh.
  // Noi 2 doan khi dau-cuoi cach nhau <= 20m (DK360_BRIDGE_M) va huong lech < 35 do (DK360_BRIDGE_ANGLE)
  // — khong noi doi vi ca 2 doan deu da xanh that, chi khac nhau o cho bi cat.
  try{
    var _merged = outPolys.slice();
    function _dirEnd(pl){ var n = pl.length; return [pl[n-1][0] - pl[n-2][0], pl[n-1][1] - pl[n-2][1]]; }
    function _dirStart(pl){ return [pl[1][0] - pl[0][0], pl[1][1] - pl[0][1]]; }
    function _angleDeg(u, v){
      var du = Math.sqrt(u[0]*u[0] + u[1]*u[1]) || 1, dv = Math.sqrt(v[0]*v[0] + v[1]*v[1]) || 1;
      var c = (u[0]*v[0] + u[1]*v[1]) / (du * dv);
      if (c > 1) c = 1; if (c < -1) c = -1;
      return Math.acos(c) * 180 / Math.PI;
    }
    for (var _ii = 0; _ii < _merged.length; _ii++){
      if (!_merged[_ii] || _merged[_ii].length < 2) continue;
      for (var _jj = 0; _jj < _merged.length; _jj++){
        if (_ii === _jj || !_merged[_jj] || _merged[_jj].length < 2) continue;
        if (dk360DistM(_merged[_ii][_merged[_ii].length-1], _merged[_jj][0]) <= DK360_BRIDGE_M && _angleDeg(_dirEnd(_merged[_ii]), _dirStart(_merged[_jj])) < DK360_BRIDGE_ANGLE){
          _merged[_ii] = _merged[_ii].concat(_merged[_jj].slice(1));
          _merged[_jj] = null;
        }
      }
    }
    var _joined = [];
    for (var _f2 = 0; _f2 < _merged.length; _f2++) if (_merged[_f2]) _joined.push(_merged[_f2]);
    if (_joined.length) outPolys = _joined;
  }catch(_){}
  return outPolys.length ? outPolys : null;
}

// v8.1 2026-11-29 (user chot bo do cam): ham dk360BuildOffroadLines da bi xoa.

// v8.4 2026-11-29 (user chung minh "co anh ma van dut": bam khoang trang QL1A van mo duoc anh that):
// Lop 'sequence' trong tile mly1_public bi DON GIAN HOA — duong thang dai chi con 2 dau, thieu diem giua
// duong (tile Tam Hoa z14: sequence chi 2.257 diem, image co 29.389 diem — gap ~13 lan; gan vong xoay
// Tam Hoa: sequence 84 diem, image 1.462 diem). Con bam mo anh dung API tim anh RIENG LE theo ban kinh,
// nen 2 nguon khong khop nhau o cho thua anh. Ham nay lay diem anh rieng le tu lop 'image' trong tile
// (cung tile voi sequence, khong can goi mang) de bo sung vao luoi phu — duong xanh se dung chung nguon
// (vi tri anh that) voi bam mo anh. Loai trung theo o luoi DK360_CELL (~16m) de nhe; cache theo bbox
// (lam tron 0.01 do ~1km) + zoom nen chi query lai khi di chuyen dang ke.
var dk360ImgPts = null;
var dk360ImgKey = '';
function dk360GetImagePts(){
  try{
    if (typeof map === 'undefined' || !map) return dk360ImgPts || [];
    var b = map.getBounds && map.getBounds();
    if (!b) return dk360ImgPts || [];
    var z = Math.round((map.getZoom && map.getZoom()) || 0);
    var key = Math.round(b.getWest()*100)/100 + ',' + Math.round(b.getSouth()*100)/100 + ',' + Math.round(b.getEast()*100)/100 + ',' + Math.round(b.getNorth()*100)/100 + ',z' + z;
    if (key === dk360ImgKey && dk360ImgPts) return dk360ImgPts;
    var feats = [];
    try{ feats = map.querySourceFeatures(DK360_SRC, { sourceLayer: 'image' }) || []; }catch(_){ feats = []; }
    var seen = {};
    var pts = [];
    for (var i = 0; i < feats.length; i++){
      var f = feats[i];
      if (!f || !f.geometry || !f.geometry.coordinates) continue;
      var c = f.geometry.coordinates;
      if (typeof c[0] !== 'number' || typeof c[1] !== 'number') continue;
      var k = Math.round(c[0] / DK360_CELL) + ':' + Math.round(c[1] / DK360_CELL);
      if (seen[k]) continue;
      seen[k] = 1;
      pts.push([c[0], c[1]]);
    }
    dk360ImgPts = pts;
    dk360ImgKey = key;
    return pts;
  }catch(_){ return dk360ImgPts || []; }
}

function dk360DedupeAndRender(){
  try{
    if (typeof map === 'undefined' || !map) return;
    if (!map.getSource || !map.getSource(DK360_SRC) || !map.getSource(DK360_BEST_SRC)) return;
    // v121 2026-12-02: chi tinh duong xanh khi dang bat che do 360° va zoom >= 13.
    // Truoc day ham nay chay moi lan move/zoom ke ca khi tat 360°, nen zoom ra
    // xa (viewport lon) la quet hang nghin doan -> don app. Return som, KHONG
    // xoa du lieu cu (duong xanh cu van hien khi zoom ra).
    try{
      var _modeOn = (typeof dk360Mode !== 'undefined' && dk360Mode);
      if (!_modeOn && document.body && document.body.classList.contains('dk360-mode-on')) _modeOn = true;
      if (!_modeOn) return;
      var _z = (map.getZoom && map.getZoom()) || 0;
      if (_z < 13) return;
    }catch(_){}
    // v7.6 2026-11-29 (duong nho/hem trang nhung van bam duoc 360°, khong chi o Ha Noi): tinh lai ca khi
    // zoom VAO (duong nho/hem chi co trong tile zoom cao, phai tinh lai moi to xanh). An toan vi ca 2
    // duong (v6 va fallback) deu KHONG setData rong — o z18 querySourceFeatures tra ve rong thi giu
    // duong cu, khong mat duong.
    try{
      var _cz = (map.getZoom && map.getZoom()) || 0;
      var _cc = (map.getCenter && map.getCenter()) || null;
      if (_cc && dk360LastCenter && dk360HasLines){
        var _moved = dk360DistM([dk360LastCenter[0], dk360LastCenter[1]], [_cc.lng, _cc.lat]) > 200;
        var _zoomed = (typeof dk360LastZoom === 'number') && Math.abs(_cz - dk360LastZoom) > 0.5;
        if (!_moved && !_zoomed) return; // dung yen, cung zoom: giu duong cu
      }
    }catch(_){}
    var feats = [];
    try{ feats = map.querySourceFeatures(DK360_SRC, { sourceLayer: 'sequence', filter: ['>=', ['coalesce', ['get', 'quality_score'], 0], DK360_MIN_QUALITY] }) || []; }catch(_){ feats = []; }
    // 1) thu thap sequence (chat luong >= 0.5), xep tot nhat truoc: quality cao truoc, moi hon truoc
    var list = [];
    for (var i = 0; i < feats.length; i++){
      var f = feats[i];
      if (!f || !f.geometry || !f.geometry.coordinates) continue;
      var rings = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
      if (!rings || !rings.length) continue;
      var q = (f.properties && typeof f.properties.quality_score === 'number') ? f.properties.quality_score : 0;
      var t = (f.properties && typeof f.properties.captured_at === 'number') ? f.properties.captured_at : 0;
      list.push({ rings: rings, q: q, t: t });
    }
    list.sort(function(a, b){ return (b.q - a.q) || (b.t - a.t); });
    // v8.4: bo sung diem anh rieng le (lop 'image') vao list — moi diem 1 ring rieng (1 diem/ring) de
    // v6 dua vao luoi phu, con fallback khong ve doan lac (ring 1 diem thi vong lap s+1 < coords.length
    // khong chay). q=0, t=0 nen xep sau sequence that.
    try{
      var _imgPts = dk360GetImagePts();
      if (_imgPts && _imgPts.length){
        var _imgRings = [];
        for (var _ip = 0; _ip < _imgPts.length; _ip++) _imgRings.push([[_imgPts[_ip][0], _imgPts[_ip][1]]]);
        list.push({ rings: _imgRings, q: 0, t: 0 });
      }
    }catch(_){}
    // v6 2026-11-29: ve DUONG THAT thay vi loc sequence (duong that = tim duong hoan hao, 1 duong/pho).
    // Neu lay duoc duong that co Mapillary thi ve luon va return; khong thi roi xuong dedupe v4/v5 cu ben duoi.
    try{
      var roadLines = dk360BuildRoadLines(list);
      if (roadLines && roadLines.length){
        dk360V6Status = 'v6:' + roadLines.length;
        var fc6 = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: roadLines } }] };
        try{ map.getSource(DK360_BEST_SRC).setData(fc6); }catch(_){}
        // v8.1: lop do cam da bi xoa — khong ve them do cam nua.
        try{ var _c6 = map.getCenter(); dk360LastCenter = [_c6.lng, _c6.lat]; dk360LastZoom = map.getZoom(); dk360HasLines = true; }catch(_){}
        return;
      }
    }catch(_){}
    dk360V6Status = 'fallback';
    // 2) greedy: sequence tot nhat giu truoc; doan nao co diem giua nam trong 25m cua doan tot hon thi bo
    var grid = {};
    function cellKey(lng, lat){ return Math.round(lng / DK360_CELL) + ':' + Math.round(lat / DK360_CELL); }
    function nearKept(p){
      var cx = Math.round(p[0] / DK360_CELL), cy = Math.round(p[1] / DK360_CELL);
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++){
        var pts = grid[(cx + dx) + ':' + (cy + dy)];
        if (!pts) continue;
        for (var k = 0; k < pts.length; k++) if (dk360DistM(p, pts[k]) <= DK360_SUPPRESS_R) return true;
      }
      return false;
    }
    function addToGrid(p){ var k = cellKey(p[0], p[1]); (grid[k] = grid[k] || []).push(p); }
    var kept = [];
    for (var fi = 0; fi < list.length; fi++){
      var feat = list[fi];
      var keptThis = [];
      for (var r = 0; r < feat.rings.length; r++){
        var coords = feat.rings[r];
        for (var s = 0; s + 1 < coords.length; s++){
          var a = coords[s], b = coords[s+1];
          if (!a || !b || typeof a[0] !== 'number' || typeof b[0] !== 'number') continue;
          var m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          if (nearKept(m)) continue;
          kept.push({ a: a, b: b }); keptThis.push({ a: a, b: b });
        }
      }
      // chi nap diem cua feature nay sau khi xu ly xong ca feature (de no khong tu chan chinh no)
      for (var g = 0; g < keptThis.length; g++){
        var ks = keptThis[g];
        addToGrid(ks.a);
        addToGrid([(ks.a[0] + ks.b[0]) / 2, (ks.a[1] + ks.b[1]) / 2]);
        addToGrid(ks.b);
      }
    }
    // 3) gop cac doan lien ke thanh duong dai
    var polys = [];
    var curLine = null;
    for (var k2 = 0; k2 < kept.length; k2++){
      var ks2 = kept[k2];
      if (curLine && curLine[curLine.length-1][0] === ks2.a[0] && curLine[curLine.length-1][1] === ks2.a[1]){
        curLine.push(ks2.b);
      } else {
        if (curLine) polys.push(curLine);
        curLine = [ks2.a, ks2.b];
      }
    }
    if (curLine) polys.push(curLine);
    // 4) bo polyline ngan hon 30m (doan lac cat qua nha/khu pho)
    var keptPolys = [];
    for (var p = 0; p < polys.length; p++) if (dk360PolyLen(polys[p]) >= DK360_MIN_POLY_M) keptPolys.push(polys[p]);
    // 5) noi dut: noi 2 duong neu dau-cuoi cach nhau <= 20m va huong lech < 35 do
    function dirEnd(pl){ var n = pl.length; return [pl[n-1][0] - pl[n-2][0], pl[n-1][1] - pl[n-2][1]]; }
    function dirStart(pl){ return [pl[1][0] - pl[0][0], pl[1][1] - pl[0][1]]; }
    function angleDeg(u, v){
      var du = Math.sqrt(u[0]*u[0] + u[1]*u[1]) || 1, dv = Math.sqrt(v[0]*v[0] + v[1]*v[1]) || 1;
      var c = (u[0]*v[0] + u[1]*v[1]) / (du * dv);
      if (c > 1) c = 1; if (c < -1) c = -1;
      return Math.acos(c) * 180 / Math.PI;
    }
    var merged = keptPolys.slice();
    for (var ii = 0; ii < merged.length; ii++){
      if (!merged[ii] || merged[ii].length < 2) continue;
      for (var jj = 0; jj < merged.length; jj++){
        if (ii === jj || !merged[jj] || merged[jj].length < 2) continue;
        if (dk360DistM(merged[ii][merged[ii].length-1], merged[jj][0]) <= DK360_BRIDGE_M && angleDeg(dirEnd(merged[ii]), dirStart(merged[jj])) < DK360_BRIDGE_ANGLE){
          merged[ii] = merged[ii].concat(merged[jj].slice(1));
          merged[jj] = null;
        }
      }
    }
    var finalPolys = [];
    for (var f2 = 0; f2 < merged.length; f2++) if (merged[f2]) finalPolys.push(merged[f2]);
    // 6) ROAD-SNAP v5 2026-11-29: keo duong xanh vao tim duong that (nhu Mapillary map-matching).
    //    Duong doi tren cung 1 pho snap ve cung tim duong -> nhin nhu 1 duong; doan lac cat qua nha
    //    (xa duong) bi cat bo; doan off-road ngan (<50m, do GPS lech) thi noi thang.
    //    Neu khong tim duoc duong (style khac) thi giu nguyen finalPolys (khong snap).
    try{
      var roadSrc = dk360FindRoadSource();
      if (roadSrc){
        var roadFeats = [];
        try{ roadFeats = map.querySourceFeatures(roadSrc.source, { sourceLayer: roadSrc.sourceLayer }) || []; }catch(_){ roadFeats = []; }
        var roadGrid = {};
        function roadCellKey(lng, lat){ return Math.round(lng / DK360_CELL) + ':' + Math.round(lat / DK360_CELL); }
        var roadSegCount = 0;
        for (var rf = 0; rf < roadFeats.length; rf++){
          var rfeat = roadFeats[rf];
          if (!rfeat || !rfeat.geometry || !rfeat.geometry.coordinates) continue;
          var rcls = rfeat.properties && rfeat.properties.class;
          if (!rcls || !DK360_ROAD_CLASSES[rcls]) continue;
          var rtype = rfeat.geometry.type;
          var rlines = rtype === 'LineString' ? [rfeat.geometry.coordinates] : (rtype === 'MultiLineString' ? rfeat.geometry.coordinates : null);
          if (!rlines) continue;
          for (var rl = 0; rl < rlines.length; rl++){
            var rc = rlines[rl];
            for (var rs = 0; rs + 1 < rc.length; rs++){
              var ra = rc[rs], rb = rc[rs+1];
              if (!ra || !rb || typeof ra[0] !== 'number' || typeof rb[0] !== 'number') continue;
              var rm = [(ra[0] + rb[0]) / 2, (ra[1] + rb[1]) / 2];
              var rk = roadCellKey(rm[0], rm[1]);
              (roadGrid[rk] = roadGrid[rk] || []).push({ a: ra, b: rb });
              roadSegCount++;
            }
          }
        }
        if (roadSegCount > 0){
          var snappedPolys = [];
          for (var sp = 0; sp < finalPolys.length; sp++){
            var subs = dk360SnapPolyline(finalPolys[sp], roadGrid);
            for (var sb = 0; sb < subs.length; sb++) snappedPolys.push(subs[sb]);
          }
          if (snappedPolys.length) finalPolys = snappedPolys;
        }
      }
    }catch(_){}
    var fc = { type: 'FeatureCollection', features: [] };
    if (finalPolys.length){
      fc.features.push({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: finalPolys } });
      try{ map.getSource(DK360_BEST_SRC).setData(fc); }catch(_){}
      try{ var _cf = map.getCenter(); dk360LastCenter = [_cf.lng, _cf.lat]; dk360LastZoom = map.getZoom(); dk360HasLines = true; }catch(_){}
    }
    // v8.1: lop do cam da bi xoa — khong ve them do cam nua.
    // neu finalPolys rong thi GIU duong cu (khong setData rong) — tranh mat duong o zoom cao / vung chua tai xong
  }catch(_){}
}

function dk360RemoveCoverage(){
  try{
    if (typeof map === 'undefined' || !map) return;
    try{ if (map.getLayer(DK360_LAYER)) map.removeLayer(DK360_LAYER); }catch(_){}
    try{ if (map.getSource(DK360_SRC)) map.removeSource(DK360_SRC); }catch(_){}
  }catch(_){}
}

function dk360CloseOpenPopup(){
  try{
    if (typeof touchMarker !== 'undefined' && touchMarker && touchMarker.getPopup && touchMarker.getPopup() && touchMarker.getPopup().isOpen() && typeof closePopupSmoothly === 'function') closePopupSmoothly(touchMarker);
  }catch(_){}
  try{
    if (typeof touchMarker !== 'undefined' && touchMarker && touchMarker.getPopup && touchMarker.getPopup() && touchMarker.getPopup().isOpen()){ try{ touchMarker.remove(); }catch(_){} try{ touchMarker = null; }catch(_){} }
  }catch(_){}
}

function dk360HandleTap(lngLat){
  try{
    // v7.9: them fallback class dk360-mode-on (phong khi bien dk360Mode lech voi UI).
    var _modeOn = dk360Mode;
    try{ if (!_modeOn && document.body && document.body.classList.contains('dk360-mode-on')) _modeOn = true; }catch(_){}
    if (!_modeOn) return false;
    if (!lngLat || typeof lngLat.lat !== 'number' || typeof lngLat.lng !== 'number') return false;
    var key = lngLat.lat.toFixed(5) + ',' + lngLat.lng.toFixed(5);
    var now = Date.now();
    if (key === dk360LastTapKey && (now - dk360LastTapAt) < 300) return true;
    dk360LastTapKey = key; dk360LastTapAt = now;
    // v7.9: dong popup rieng trong try-catch — neu no loi thi van phai mo anh, khong duoc return false.
    try{ dk360CloseOpenPopup(); }catch(_){}
    dk360JumpTo(lngLat.lng, lngLat.lat);
    return true;
  }catch(_){ return false; }
}

function dk360HaversineM(aLng, aLat, bLng, bLat){
  var R = 6371000, dLa = (bLat - aLat) * Math.PI / 180, dLo = (bLng - aLng) * Math.PI / 180;
  var s1 = Math.sin(dLa / 2), s2 = Math.sin(dLo / 2);
  var a = s1 * s1 + Math.cos(aLat * Math.PI / 180) * Math.cos(bLat * Math.PI / 180) * s2 * s2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// TIM ANH 360 DO 2026-11-29: dung Image Radius Search cua Mapillary (server tu chon anh "Best"),
// khoi tu tim bang bbox roi tu chon nhu truoc. "Best" = gan nhat + moi nhat + uu tien anh 360 do.
// radius toi da 50m (server gioi han), limit=1: tra ve dung 1 anh tot nhat trong vong 50m, hoac rong neu khong co.
function dk360SearchImage(lng, lat){
  var url = DK360_GRAPH + '?lat=' + encodeURIComponent(lat) + '&lng=' + encodeURIComponent(lng) + '&radius=50&limit=1&fields=id,geometry,compass_angle,is_pano,captured_at';
  var timeoutMs = (typeof dk360SearchTimeoutMs !== 'undefined' && dk360SearchTimeoutMs) ? dk360SearchTimeoutMs : 10000;
  var ctrl = null, timer = null;
  try{ if (typeof AbortController !== 'undefined'){ ctrl = new AbortController(); timer = setTimeout(function(){ try{ ctrl.abort(); }catch(_){} }, timeoutMs); } }catch(_){}
  return fetch(url, ctrl ? { signal: ctrl.signal } : undefined).then(function(r){ if (timer) clearTimeout(timer); if (!r.ok) throw new Error('graph ' + r.status); return r.json(); }).then(function(j){
    var arr = (j && j.data) || [];
    return arr.length ? arr[0] : null;
  }).catch(function(e){ if (timer) clearTimeout(timer); throw e; });
}

function dk360JumpTo(lng, lat){
  var req = ++dk360LastReq;
  if (dk360Prefetched && dk360Prefetched.ok) {
    var _pd = dk360HaversineM(lng, lat, dk360Prefetched.lng, dk360Prefetched.lat);
    if (_pd <= 50) {
      if (dk360Prefetched.img) { dk360OpenViewer(dk360Prefetched.img); } else { dk360Toast('Chưa có ảnh 360° gần điểm này'); }
      return;
    }
  }
  dk360SearchImage(lng, lat).then(function(img){
    if (req !== dk360LastReq) return;
    if (img){ dk360OpenViewer(img); return; }
    dk360Toast('Chưa có ảnh 360° gần điểm này');
  }).catch(function(){
    if (req !== dk360LastReq) return;
    dk360Toast('Không tải được ảnh 360°, kiểm tra mạng rồi thử lại');
  });
}

function dk360Prefetch360(lng, lat){
  var done = false;
  var finish = function(img, ok){
    if (done) return; done = true;
    dk360Prefetched = { lng: lng, lat: lat, img: img || null, ok: !!ok };
    loadPrefetchDone = true;
    try{ updateLoadingProgress(90, 'Đã tìm sẵn ảnh 360°...'); }catch(_){}
    try{ checkLoadingComplete(); }catch(_){}
  };
  dk360SearchImage(lng, lat).then(function(img){
    finish(img, true);
  }).catch(function(){
    finish(null, false);
  });
}

function dk360LoadLib(){
  try{
    if (typeof window !== 'undefined' && window.mapillary && window.mapillary.Viewer && window.mapillary.GraphDataProvider) return Promise.resolve();
    if (dk360LibPromise) return dk360LibPromise;
    dk360LibPromise = new Promise(function(resolve, reject){
      try{
        var css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = 'https://unpkg.com/mapillary-js@4.1.2/dist/mapillary.css';
        document.head.appendChild(css);
        var sc = document.createElement('script');
        sc.src = 'https://unpkg.com/mapillary-js@4.1.2/dist/mapillary.js';
        sc.onload = function(){ try{ if (window.mapillary && window.mapillary.Viewer && window.mapillary.GraphDataProvider) resolve(); else reject(new Error('no Viewer/provider')); }catch(e){ reject(e); } };
        sc.onerror = function(){ reject(new Error('load failed')); };
        document.head.appendChild(sc);
      }catch(e){ reject(e); }
    });
    dk360LibPromise.catch(function(){ dk360LibPromise = null; });
    return dk360LibPromise;
  }catch(e){ return Promise.reject(e); }
}

function dk360EnsureFrame(){
  try{
    var f = document.getElementById('dk360Frame');
    if (f){ dk360FrameEl = f; return f; }
    f = document.createElement('div');
    f.id = 'dk360Frame';
    f.innerHTML = '<div id="dk360Bar"><span>Phố 360°<small>Mapillary</small></span><button type="button" id="dk360CloseBtn" title="Đóng khung 360°">✕</button></div><div id="dk360ViewerBox"></div>';
    document.body.appendChild(f);
    var x = document.getElementById('dk360CloseBtn');
    // FIX 2026-11-29 (dong khung anh 360 lam mat duong xanh): truoc day nut X goi dk360SetMode(false)
    // -> thoat HAN che do 360 (an duong xanh), nen dong anh xong duong bien mat, phai bat lai 360 moi co.
    // Gio nut X chi dong khung anh (dk360CloseViewer), van o lai che do 360, duong xanh giu nguyen.
    // Muon thoat han che do 360 thi dung nut #dk360ExitBtn (tron, goc duoi-phai).
    if (x) x.addEventListener('click', function(){ try{ dk360CloseViewer(); }catch(_){} });
    dk360FrameEl = f;
    try{
      var m = document.getElementById('map');
      if (m){ m.style.top = '55%'; m.style.height = '45%'; }
      if (typeof map !== 'undefined' && map && typeof map.resize === 'function') map.resize();
    }catch(_){}
    return f;
  }catch(_){ return null; }
}

function dk360OpenViewer(img){
  try{
    if (!img || !img.id) return;
    var g = img.geometry && img.geometry.coordinates;
    if (g && g.length >= 2) dk360ShowTriangle(g[0], g[1]);
    if (typeof img.compass_angle === 'number'){ dk360TriBearing = img.compass_angle; dk360ApplyTriRotation(); }
    dk360EnsureFrame();
    dk360LoadLib().then(function(){
      try{
        if (!dk360Viewer){
          var Viewer = window.mapillary.Viewer;
          var GDP = window.mapillary.GraphDataProvider;
          if (!GDP) throw new Error('no GraphDataProvider');
          dk360Viewer = new Viewer({ container: 'dk360ViewerBox', component: { cover: false }, dataProvider: new GDP({ endpoint: DK360_GRAPH_ENDPOINT }) });
          try{ dk360Viewer.on('image', function(){ dk360SyncPosition(true); }); }catch(_){}
          try{ dk360Viewer.on('position', function(){ dk360SyncPosition(false); }); }catch(_){}
          try{ dk360Viewer.on('bearing', function(){ dk360SyncBearing(); }); }catch(_){}
          if (!dk360RotateHooked){
            dk360RotateHooked = true;
            try{ map.on('rotate', function(){ dk360ApplyTriRotation(); }); }catch(_){}
          }
        }
        dk360Viewer.moveTo(img.id).then(function(){
          dk360SyncPosition(true);
          dk360SyncBearing();
        }).catch(function(){ dk360Toast('Không mở được ảnh này, thử điểm khác'); });
      }catch(e){ dk360Toast('Không mở được khung 360°'); }
    }).catch(function(){ dk360Toast('Không tải được thư viện 360°, kiểm tra mạng rồi thử lại'); });
  }catch(_){}
}

function dk360CloseViewer(){
  try{
    if (dk360Viewer){ try{ dk360Viewer.remove(); }catch(_){} dk360Viewer = null; }
  }catch(_){}
  try{
    var f = document.getElementById('dk360Frame');
    if (f && f.parentNode) f.parentNode.removeChild(f);
    dk360FrameEl = null;
  }catch(_){}
  dk360FollowCancel(); dk360FollowTarget = null;
  dk360HideTriangle();
  try{
    var m = document.getElementById('map');
    if (m){ m.style.top = ''; m.style.height = ''; }
    if (typeof map !== 'undefined' && map && typeof map.resize === 'function') map.resize();
  }catch(_){}
}

function dk360ShowTriangle(lng, lat){
  try{
    if (typeof map === 'undefined' || !map) return;
    if (typeof maplibregl === 'undefined' || !maplibregl.Marker) return;
    if (!dk360TriMarker){
      var el = document.createElement('div');
      el.className = 'dk360-tri';
      el.innerHTML = '<svg class="dk360-tri-inner" viewBox="0 0 24 24"><path d="M12 2L22 20L12 16L2 20L12 2Z" fill="#f97316" stroke="white" stroke-width="2" stroke-linejoin="round"/></svg>';
      dk360TriMarker = new maplibregl.Marker({ element: el, anchor: 'center' });
      try{ dk360TriMarker.addTo(map); }catch(_){}
    }
    try{ dk360TriMarker.setLngLat([lng, lat]); }catch(_){}
    dk360ApplyTriRotation();
  }catch(_){}
}

function dk360HideTriangle(){
  try{ if (dk360TriMarker){ try{ dk360TriMarker.remove(); }catch(_){} dk360TriMarker = null; } }catch(_){}
}

function dk360FollowNext(){
  try{
    if (typeof requestAnimationFrame === 'function'){ dk360FollowRafIsTimeout = false; dk360FollowRaf = requestAnimationFrame(dk360FollowStep); }
    else { dk360FollowRafIsTimeout = true; dk360FollowRaf = setTimeout(dk360FollowStep, 16); }
  }catch(_){ try{ dk360FollowRafIsTimeout = true; dk360FollowRaf = setTimeout(dk360FollowStep, 16); }catch(_){} }
}
function dk360FollowCancel(){
  try{
    if (dk360FollowRaf){
      if (dk360FollowRafIsTimeout) clearTimeout(dk360FollowRaf);
      else if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(dk360FollowRaf);
    }
  }catch(_){}
  dk360FollowRaf = null; dk360FollowRunning = false;
}
function dk360FollowStep(){
  dk360FollowRaf = null;
  try{
    if (!dk360Viewer || !dk360FollowTarget){ dk360FollowRunning = false; return; }
    if (typeof _isUserDraggingMap !== 'undefined' && _isUserDraggingMap){ dk360FollowRunning = false; return; }
    if (typeof map === 'undefined' || !map || typeof map.getCenter !== 'function' || typeof map.jumpTo !== 'function'){ dk360FollowRunning = false; return; }
    var c = map.getCenter();
    var t = dk360FollowTarget;
    var dx = (t.lng - c.lng) * 111320 * Math.cos(t.lat * Math.PI / 180);
    var dy = (t.lat - c.lat) * 110540;
    if ((dx * dx + dy * dy) < 4){ dk360FollowRunning = false; return; }
    var k = 0.25;
    map.jumpTo({ center: [c.lng + (t.lng - c.lng) * k, c.lat + (t.lat - c.lat) * k], bearing: 0, pitch: 0 });
    dk360FollowNext();
  }catch(_){ dk360FollowRunning = false; }
}
function dk360FollowKick(){
  if (dk360FollowRunning) return;
  dk360FollowRunning = true;
  dk360FollowNext();
}
function dk360SyncPosition(settled){
  try{
    if (!dk360Viewer || typeof dk360Viewer.getPosition !== 'function') return;
    var seq = ++dk360SyncSeq;
    dk360Viewer.getPosition().then(function(pos){
      try{
        if (seq !== dk360SyncSeq) return;
        var lng = null, lat = null;
        if (pos && typeof pos.lng === 'number'){ lng = pos.lng; lat = pos.lat; }
        else if (Array.isArray(pos) && pos.length >= 2){ lng = pos[0]; lat = pos[1]; }
        if (lng === null || lat === null) return;
        dk360ShowTriangle(lng, lat);
        dk360FollowTarget = { lng: lng, lat: lat };
        dk360FollowKick();
      }catch(_){}
    }).catch(function(){});
  }catch(_){}
}

function dk360SyncBearing(){
  try{
    if (!dk360Viewer || typeof dk360Viewer.getBearing !== 'function') return;
    dk360Viewer.getBearing().then(function(b){
      try{ if (typeof b === 'number' && isFinite(b)){ dk360TriBearing = b; dk360ApplyTriRotation(); } }catch(_){}
    }).catch(function(){});
  }catch(_){}
}

function dk360ApplyTriRotation(){
  try{
    if (!dk360TriMarker) return;
    var el = null;
    try{ el = dk360TriMarker.getElement(); }catch(_){}
    if (!el) return;
    var inner = el.querySelector ? el.querySelector('.dk360-tri-inner') : null;
    if (!inner) return;
    var mb = 0;
    try{ if (typeof map !== 'undefined' && map && typeof map.getBearing === 'function') mb = map.getBearing() || 0; }catch(_){}
    inner.style.transform = 'rotate(' + (dk360TriBearing - mb) + 'deg)';
  }catch(_){}
}

dk360InjectCss();
dk360InjectSearchTextCss();
dk360EnsureButton();
dk360EnsureExitBtn();
document.addEventListener('DOMContentLoaded', dk360EnsureButton);
document.addEventListener('DOMContentLoaded', dk360EnsureExitBtn);
setTimeout(dk360EnsureButton, 900);
setTimeout(dk360EnsureExitBtn, 900);
try{ window.dk360 = { setMode: dk360SetMode, toggle: dk360Toggle, jumpTo: dk360JumpTo, handleTap: dk360HandleTap }; }catch(_){}
/* [/STREETVIEW-360] */

/* [NOFOCUS-ON-ENTRY 2026-11-26] Khong tu mo ban phim khi vua vao app: neu mot o nhap dang duoc focus ma chua co thao tac nao cua nguoi dung thi blur. Khong anh huong den cham co chu dich. */
(function(){
  try{
    var dkInteracted = false;
    var dkMark = function(){ dkInteracted = true; };
    document.addEventListener('pointerdown', dkMark, { once: true });
    document.addEventListener('keydown', dkMark, { once: true });
    setTimeout(function(){
      try{
        if (dkInteracted) return;
        var ae = document.activeElement;
        if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) ae.blur();
      }catch(_){}
    }, 1000);
  }catch(_){}
})();

/* ========== WEATHER UI (2026-11-27): chip + route preview + driving strip. All data via Worker /api/weather/*. No key in frontend. ========== */
(function wxWeather(){
  if (window._wxWeatherDone) return; window._wxWeatherDone = true;
  var WORKER = (typeof WORKER_URL !== 'undefined' && WORKER_URL) || 'https://map-birthday.anhminhadof123.workers.dev';
  try{
    if(!document.getElementById('wxStyle')){
      var st=document.createElement('style'); st.id='wxStyle';
      st.textContent =
      '#wxChip{position:fixed !important;top:calc(68px + var(--safe-top, 0px)) !important;right:16px !important;z-index:1000 !important;align-items:center !important;gap:6px !important;background:#fff !important;border:1px solid #e2e8f0 !important;border-radius:999px !important;padding:10px 12px !important;min-height:44px !important;font-size:13px !important;font-weight:700 !important;color:#111 !important;text-shadow:none !important;box-shadow:0 4px 14px rgba(0,0,0,.18) !important;cursor:pointer !important;}\n' +
      '#wxChip i{color:#111 !important;text-shadow:none !important;}\n' +
      'body.light-mode #wxChip,body.light-mode #wxChip i{text-shadow:none !important;}\n' +
      '#wxCard{position:fixed !important;top:calc(112px + var(--safe-top, 0px)) !important;right:16px !important;z-index:1001 !important;width:min(300px,calc(100vw - 32px)) !important;background:#fff !important;color:#111 !important;border:1px solid #e2e8f0 !important;border-radius:16px !important;box-shadow:0 12px 32px rgba(0,0,0,.22) !important;padding:12px 14px !important;}\n' +
      '#wxCard .wx-card-head{display:flex !important;align-items:center !important;justify-content:space-between !important;font-size:12px !important;font-weight:800 !important;color:#475569 !important;margin-bottom:6px !important;}\n' +
      '#wxCard .wx-card-x{border:none !important;background:transparent !important;color:#111 !important;font-size:14px !important;cursor:pointer !important;padding:2px 6px !important;}\n' +
      '#wxCard .wx-card-main{display:flex !important;align-items:center !important;gap:10px !important;font-size:15px !important;font-weight:700 !important;margin-bottom:8px !important;}\n' +
      '#wxCard .wx-card-main #wxCardTemp{font-size:26px !important;font-weight:900 !important;}\n' +
      '#wxCard .wx-card-grid{display:grid !important;grid-template-columns:1fr 1fr !important;gap:4px 10px !important;font-size:12px !important;color:#475569 !important;}\n' +
      '#wxCard .wx-card-grid b{color:#111 !important;}\n' +
      '#wxCard .wx-card-hours{display:flex !important;gap:10px !important;margin-top:10px !important;padding-top:8px !important;border-top:1px solid #e2e8f0 !important;font-size:11px !important;color:#475569 !important;overflow-x:auto !important;}\n' +
      '#wxCard .wx-card-hours span{white-space:nowrap !important;text-align:center !important;}\n' +
      '#wxCard .wx-card-hours b{display:block !important;color:#111 !important;font-size:12px !important;}\n' +
      '#wxDriveStrip{position:fixed !important;top:calc(76px + var(--safe-top, 0px)) !important;left:12px !important;right:12px !important;z-index:1300 !important;align-items:center !important;gap:8px !important;background:rgba(220,38,38,.95) !important;color:#fff !important;border-radius:12px !important;padding:9px 12px !important;font-size:13px !important;font-weight:700 !important;box-shadow:0 6px 18px rgba(0,0,0,.25) !important;}\n' +
      'body.google-nav #wxDriveStrip{top:calc(152px + var(--safe-top, 0px)) !important;}\n' +
      'body.rp-preview-open #wxChip,body.google-nav #wxChip,body.navigating #wxChip,body.dk360-mode-on #wxChip,html.dk360-mode-on #wxChip{display:none !important;}\n' +
      'body.rp-preview-open #wxCard,body.google-nav #wxCard,body.navigating #wxCard,body.dk360-mode-on #wxCard,html.dk360-mode-on #wxCard{display:none !important;}\n' +
      '.rp-chip-wx{display:block !important;font-size:11px !important;font-weight:600 !important;color:var(--text-muted) !important;line-height:1.2 !important;}\n' +
      '.rp-chip-wx.wx-bad{color:#dc2626 !important;font-weight:800 !important;}\n' +
      '.rp-dest-wx{font-size:12px !important;font-weight:600 !important;color:var(--text-muted) !important;padding:0 2px 8px !important;}\n' +
      '#wxSheet{position:fixed !important;left:0 !important;right:0 !important;bottom:0 !important;height:min(82dvh,680px) !important;z-index:1400 !important;background:var(--card) !important;border-top:1px solid var(--border) !important;border-radius:20px 20px 0 0 !important;box-shadow:0 -12px 32px rgba(0,0,0,.28) !important;overflow:hidden !important;}\n' +
      '#wxSheetHandle{height:44px !important;display:flex !important;align-items:center !important;justify-content:center !important;position:relative !important;touch-action:none !important;cursor:grab !important;}\n' +
      '#wxSheetGrip{width:44px !important;height:5px !important;border-radius:99px !important;background:var(--border) !important;}\n' +
      '#wxSheetX{position:absolute !important;right:8px !important;top:50% !important;transform:translateY(-50%) !important;border:none !important;background:transparent !important;color:var(--text-muted) !important;font-size:16px !important;padding:8px 12px !important;cursor:pointer !important;}\n' +
      '#wxFrame{width:100% !important;height:calc(100% - 44px) !important;border:0 !important;display:block !important;background:var(--card) !important;}\n' +
      'body.rp-preview-open #wxSheet,body.google-nav #wxSheet,body.navigating #wxSheet,body.dk360-mode-on #wxSheet,html.dk360-mode-on #wxSheet{display:none !important;}\n' +
      'body.google-nav #wxSheet.wx-open,body.navigating #wxSheet.wx-open{display:block !important;}\n' +
      '.rp-dest-wx.wx-bad{color:#dc2626 !important;font-weight:800 !important;}\n' +
       '#wxNavBar{position:fixed !important;left:auto !important;right:12px !important;max-width:70vw !important;z-index:1250 !important;background:#fff !important;border:1px solid #e2e8f0 !important;border-radius:999px !important;padding:0 6px 0 12px !important;color:#111 !important;text-shadow:none !important;box-shadow:0 4px 14px rgba(0,0,0,.18) !important;font-size:13px !important;font-weight:700 !important;display:none;}\n' +
       'body.light-mode #wxNavBar{color:#111 !important;text-shadow:none !important;}\n' +
       'body.google-nav #wxNavBar{display:block;}\n' +
       'body.dk360-mode-on #wxNavBar,html.dk360-mode-on #wxNavBar{display:none !important;}\n' +
       '#wxNavBar .wxnb-main{display:flex !important;align-items:center !important;gap:8px !important;min-height:44px !important;}\n' +
       '#wxNavBarToggle{margin-left:auto !important;border:none !important;background:transparent !important;color:inherit !important;font-size:18px !important;font-weight:800 !important;min-width:44px !important;min-height:44px !important;cursor:pointer !important;text-shadow:inherit !important;}\n' +
       '#wxNavBar .wxnb-rows{padding-bottom:6px !important;}\n' +
       '#wxNavBar .wxnb-row{display:flex !important;align-items:center !important;gap:8px !important;padding:3px 0 !important;}\n' +
       '#wxNavBar .wxnb-label{color:#475569 !important;font-size:11px !important;font-weight:800 !important;text-transform:uppercase !important;letter-spacing:.04em !important;min-width:74px !important;}\n' +
       '#wxNavBar .wxnb-bad{color:#f87171 !important;}\n' +
       'body.light-mode #wxNavBar .wxnb-bad{color:#dc2626 !important;}\n' +
      '.wx-owm{width:24px !important;height:24px !important;object-fit:contain !important;vertical-align:middle !important;flex-shrink:0 !important;}\n' +
      '#wxChipIcon .wx-owm{width:26px !important;height:26px !important;}\n' +
      '#wxCardIcon .wx-owm{width:36px !important;height:36px !important;}\n' +
      '.rp-chip-wx .wx-owm{width:20px !important;height:20px !important;}\n' +
      '#wxCard .wx-card-hours .wx-owm{width:22px !important;height:22px !important;}\n';
      document.head.appendChild(st);
    }
  }catch(e){}
  function wxCond(id, icon){
    var night = (icon||'').slice(-1)==='n';
    var fa='fa-cloud-sun', sev=0;
    if(id>=200&&id<300){ fa='fa-bolt'; sev=2; }
    else if(id>=300&&id<400){ fa='fa-cloud-rain'; sev=1; }
    else if(id>=500&&id<600){ if(id===511){ fa='fa-icicles'; sev=2; } else if(id>=502){ fa='fa-cloud-showers-heavy'; sev=2; } else { fa='fa-cloud-rain'; sev=1; } }
    else if(id>=600&&id<700){ fa='fa-snowflake'; sev=(id===602||id===622)?2:1; }
    else if(id>=700&&id<800){ fa='fa-smog'; sev=0; }
    else if(id===800){ fa= night ? 'fa-moon' : 'fa-sun'; sev=0; }
    else if(id>800){ fa= night ? 'fa-cloud-moon' : 'fa-cloud-sun'; sev=0; }
    return {fa:fa, sev:sev};
  }
  var wxCache = new Map();
  function wxCacheGet(k, ttl){ var e=wxCache.get(k); if(e && (Date.now()-e.at)<ttl) return e.data; return null; }
  async function wxGet(kind, lat, lon){
    var key=kind+'|'+lat.toFixed(2)+'|'+lon.toFixed(2);
    var hit=wxCacheGet(key, 30*60*1000);
    if(hit) return hit;
    try{
      var ctl=null; try{ ctl=new AbortController(); setTimeout(function(){ try{ ctl.abort(); }catch(e){} }, 10000); }catch(e){}
      var r=await fetch(WORKER+'/api/weather/'+kind+'?lat='+lat+'&lon='+lon, ctl?{signal:ctl.signal}:undefined);
      if(!r.ok) return null;
      var j=await r.json();
      wxCache.set(key,{at:Date.now(), data:j});
      return j;
    }catch(e){ return null; }
  }
  function wxPickSlot(list, etaSec){
    if(!list||!list.length) return null;
    var best=list[0], bd=Infinity;
    for(var i=0;i<list.length;i++){ var d=Math.abs((list[i].dt||0)-etaSec); if(d<bd){bd=d;best=list[i];} }
    return best;
  }
  function wxDestDisplaySlot(list, nowSec, etaSec, cur){ try{ var ds=wxPickSlot(list, etaSec), ns=wxPickSlot(list, nowSec); if(ds&&ns&&ds.dt===ns.dt&&cur) return cur; return ds; }catch(e){ return wxPickSlot(list, etaSec); } }
  function wxTempOf(en){ try{ return Math.round(en.main.temp); }catch(e){ return null; } }
  function wxDescOf(en){ try{ return (en.weather&&en.weather[0]&&en.weather[0].description)||''; }catch(e){ return ''; } }
  function wxIdOf(en){ try{ return (en.weather&&en.weather[0]&&en.weather[0].id)||800; }catch(e){ return 800; } }
  function wxIconOf(en){ try{ return (en.weather&&en.weather[0]&&en.weather[0].icon)||'01d'; }catch(e){ return '01d'; } }
  function wxOwmImg(icon){ var code=(typeof icon==='string'&&/^[0-9]{2}[dn]$/.test(icon))?icon:'01d'; return '<img class="wx-owm" src="https://openweathermap.org/img/wn/'+code+'@2x.png" alt="" draggable="false" onerror="this.remove()">'; }
  function wxFmtHour(unix){ try{ var d=new Date(unix*1000); return ('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2); }catch(e){ return ''; } }
  function wxRouteSamples(coords, durationSec, nowSec){
    var n=coords.length; if(n<2||!(durationSec>0)) return [];
    var cum=[0];
    for(var i=1;i<n;i++){ cum.push(cum[i-1]+calcDist(coords[i-1][0],coords[i-1][1],coords[i][0],coords[i][1])); }
    var total=cum[n-1]; if(!(total>0)) return [];
    var count=Math.max(3,Math.min(5,Math.ceil(total/150000)));
    var out=[];
    for(var k=0;k<count;k++){
      var frac= k/(count-1);
      var target=frac*total;
      var idx=n-1;
      for(var j=1;j<n;j++){ if(cum[j]>=target){ idx=j; break; } }
      var c=coords[idx];
      out.push({lat:c[0], lon:c[1], eta: nowSec + durationSec*frac, frac:frac});
    }
    return out;
  }
  function wxRemainInfo(coords, startIdx, totalDur){
    var tot=0, remD=0;
    for(var i=1;i<coords.length;i++){ var dd=calcDist(coords[i-1][0],coords[i-1][1],coords[i][0],coords[i][1]); tot+=dd; if(i>startIdx) remD+=dd; }
    var remainSec=tot>0?totalDur*(remD/tot):0; if(!(remainSec>0)) remainSec=0;
    var winEnd=startIdx+1, winDist=0;
    while(winEnd<coords.length && winDist<300000){ winDist+=calcDist(coords[winEnd-1][0],coords[winEnd-1][1],coords[winEnd][0],coords[winEnd][1]); winEnd++; }
    return {remD:remD, remainSec:remainSec, short:remD<30000, winCoords:coords.slice(startIdx, winEnd), winDur:remD>0?remainSec*(winDist/remD):remainSec, winDist:winDist};
  }
  var wxPrevGen=0;
  async function wxRefreshPreview(routes, selected){
    try{
      if(!routes||!routes.length) return;
      var gen=++wxPrevGen;
      var nowSec=Math.floor(Date.now()/1000);
      var jobs=routes.map(function(r, i){
        return (async function(){
          var samples=wxRouteSamples(r.geometry.coordinates, r.duration, nowSec);
          var parts=[];
          for(var s=0;s<samples.length;s++){
            var fc=await wxGet('forecast', samples[s].lat, samples[s].lon);
            var slot=fc?wxPickSlot(fc.list, samples[s].eta):null;
            if(slot) parts.push(slot);
          }
          if(gen!==wxPrevGen) return null;
          if(!parts.length) return {i:i, html:''};
          var tmin=Infinity,tmax=-Infinity,worst=null,worstSev=-1;
          parts.forEach(function(en){
            var t=wxTempOf(en); if(t!==null){ if(t<tmin)tmin=t; if(t>tmax)tmax=t; }
            var sv=wxCond(wxIdOf(en),wxIconOf(en)).sev; if(sv>worstSev){worstSev=sv;worst=en;}
          });
          return {i:i, html:wxOwmImg(wxIconOf(worst))+' '+tmin+'°–'+tmax+'° · '+wxDescOf(worst), bad:worstSev===2};
        })();
      });
      var res=await Promise.all(jobs);
      if(gen!==wxPrevGen) return;
      res.forEach(function(rr){
        if(!rr) return;
        var el=document.querySelector('.rp-chip-wx[data-wx="'+rr.i+'"]');
        if(el){ el.innerHTML=rr.html; if(rr.bad) el.classList.add('wx-bad'); else el.classList.remove('wx-bad'); }
      });
      var r=routes[selected];
      if(r){
        var ds=wxRouteSamples(r.geometry.coordinates, r.duration, nowSec);
        var last=ds[ds.length-1];
        var fc=await wxGet('forecast', last.lat, last.lon);
        if(gen!==wxPrevGen) return;
        var slot=fc?wxPickSlot(fc.list, last.eta):null;
        var de=document.getElementById('rpDestWx');
        if(de&&slot){
          de.innerHTML=wxOwmImg(wxIconOf(slot))+' Đến nơi '+wxFmtHour(last.eta)+' · '+wxTempOf(slot)+'° · '+wxDescOf(slot);
          if(wxCond(wxIdOf(slot),wxIconOf(slot)).sev===2) de.classList.add('wx-bad'); else de.classList.remove('wx-bad');
          de.style.display='block';
        } else if(de){ de.style.display='none'; }
      }
    }catch(e){}
  }
  window.wxRefreshPreview=wxRefreshPreview;
  var wxChipState={at:0, lat:0, lon:0, cur:null, fc:null, destTemp:null};
  // FIX 2026-11-27: lastUserPos is null while only browsing (startWatching runs
  // only during navigation), so the chip would never appear. The weather module
  // acquires its own one-shot position, only when permission is already granted
  // (no surprise prompt), and prefers lastUserPos whenever the app has one.
  var wxOwnPos=null, wxOwnPosPending=false, wxOwnPosLastTry=0;
  function wxChipPos(){
    try{ if(typeof lastUserPos!=='undefined'&&lastUserPos) return lastUserPos; }catch(e){}
    if(wxOwnPos) return wxOwnPos;
    // [v167] Fallback: tam ban do — nut thoi tiet hien ca khi chua cap quyen GPS
    // (truoc day chi co lastUserPos/wxOwnPos nen chua cap quyen la nut bien mat).
    try{ if(typeof map!=='undefined'&&map){ var c=map.getCenter(); if(c&&isFinite(c.lat)&&isFinite(c.lng)) return {lat:c.lat, lng:c.lng}; } }catch(e){}
    return null;
  }
  function wxEnsureChipPos(){
    try{
      if(typeof lastUserPos!=='undefined'&&lastUserPos) return;
      if(wxOwnPos&&(Date.now()-wxOwnPos.at)<10*60*1000) return;
      if(wxOwnPosPending) return;
      var now=Date.now(); if(now-wxOwnPosLastTry<60000) return; wxOwnPosLastTry=now;
      if(typeof navigator==='undefined'||!navigator.geolocation) return;
      var go=function(){
        wxOwnPosPending=true;
        try{
          navigator.geolocation.getCurrentPosition(function(pos){
            wxOwnPosPending=false;
            wxOwnPos={lat:pos.coords.latitude, lng:pos.coords.longitude, at:Date.now()};
            wxUpdateChip(true);
          }, function(){ wxOwnPosPending=false; }, {enableHighAccuracy:false, timeout:8000, maximumAge:60000});
        }catch(e){ wxOwnPosPending=false; }
      };
      if(navigator.permissions&&navigator.permissions.query){
        navigator.permissions.query({name:'geolocation'}).then(function(st){ if(st&&st.state==='granted') go(); }).catch(function(){});
      }
    }catch(e){}
  }
  function wxRenderChip(){
    try{
      var chip=document.getElementById('wxChip'); if(!chip) return;
      var cur=wxChipState.cur; if(!cur) { chip.style.display='none'; return; }
      var w=cur.weather&&cur.weather[0];
      var ic=document.getElementById('wxChipIcon'); if(ic) ic.innerHTML=wxOwmImg(w?w.icon:'01d');
      var tx=document.getElementById('wxChipText'); if(tx){ var t0=Math.round(cur.main.temp); var t1=wxChipState.destTemp; tx.textContent=(t1===null||t1===undefined)?(t0+'°'):(t0+'° → '+t1+'°'); }
      chip.style.display='flex';
    }catch(e){}
  }
  async function wxUpdateChip(force){
    try{
      var pos=wxChipPos();
      if(!pos) return;
      var now=Date.now();
      var moved=calcDist(wxChipState.lat,wxChipState.lon,pos.lat,pos.lng);
      if(!force && wxChipState.cur && (now-wxChipState.at)<10*60*1000 && moved<10000) return;
      var cur=await wxGet('current', pos.lat, pos.lng);
      if(!cur) return;
      wxChipState={at:now, lat:pos.lat, lon:pos.lng, cur:cur, fc:wxChipState.fc, destTemp:wxChipState.destTemp};
      try{ if(typeof endPoint!=='undefined'&&endPoint&&endPoint.lat){ var fcD=await wxGet('forecast', endPoint.lat, endPoint.lng); var etaC=Math.floor(now/1000); try{ var ccC=(typeof currentRouteCoords!=='undefined')?currentRouteCoords:null; var tdC=(typeof currentRouteData!=='undefined')&&currentRouteData&&currentRouteData.duration; if(ccC&&ccC.length>1&&tdC>0){ var ixC=wxNearestIdx(pos.lat,pos.lng); var ttC=0, rdC=0; for(var qC=1;qC<ccC.length;qC++){ var dqC=calcDist(ccC[qC-1][0],ccC[qC-1][1],ccC[qC][0],ccC[qC][1]); ttC+=dqC; if(qC>ixC) rdC+=dqC; } if(ttC>0) etaC+=Math.round(tdC*(rdC/ttC)); } }catch(e){} var slD=fcD?wxDestDisplaySlot(fcD.list, Math.floor(now/1000), etaC, cur):null; wxChipState.destTemp=slD?wxTempOf(slD):null; } else { wxChipState.destTemp=null; } }catch(e){ wxChipState.destTemp=null; }
      wxRenderChip();
      if(wxCardOpen) wxRenderCard();
    }catch(e){}
  }
  var wxCardOpen=false;
  function wxRenderCard(){
    try{
      var cur=wxChipState.cur; if(!cur) return;
      var w=cur.weather&&cur.weather[0];
      var ic=document.getElementById('wxCardIcon'); if(ic) ic.innerHTML=wxOwmImg(w?w.icon:'01d');
      var tp=document.getElementById('wxCardTemp'); if(tp) tp.textContent=Math.round(cur.main.temp)+'°';
      var dc=document.getElementById('wxCardDesc'); if(dc) dc.textContent=w?w.description:'';
      var fl=document.getElementById('wxCardFeels'); if(fl) fl.textContent=Math.round(cur.main.feels_like)+'°';
      var hm=document.getElementById('wxCardHum'); if(hm) hm.textContent=cur.main.humidity+'%';
      var wn=document.getElementById('wxCardWind'); if(wn) wn.textContent=(cur.wind?cur.wind.speed:0)+' m/s';
      var hrs=document.getElementById('wxCardHours');
      if(hrs){
        var fc=wxChipState.fc;
        if(fc&&fc.list&&fc.list.length){
          hrs.innerHTML=fc.list.slice(0,4).map(function(en){
            var pop=Math.round((en.pop||0)*100);
            return '<span>'+wxFmtHour(en.dt)+'<b>'+wxOwmImg(wxIconOf(en))+' '+wxTempOf(en)+'°</b>Mưa '+pop+'%</span>';
          }).join('');
        } else { hrs.innerHTML=''; }
      }
      var pp=document.getElementById('wxCardPop');
      if(pp){
        var fc2=wxChipState.fc, pop0=null;
        if(fc2&&fc2.list&&fc2.list.length) pop0=Math.round(((fc2.list[0].pop)||0)*100);
        pp.textContent=(pop0===null?'--':pop0)+'%';
      }
    }catch(e){}
  }
  async function wxOpenCardData(){
    try{
      wxRenderCard();
      var pos=wxChipPos();
      if(!pos) return;
      var fc=await wxGet('forecast', pos.lat, pos.lng);
      wxChipState.fc=fc;
      wxRenderCard();
    }catch(e){}
  }
  function wxToggleCard(){
    try{
      var card=document.getElementById('wxCard'); if(!card) return;
      if(wxCardOpen){ wxCloseCard(); return; }
      wxCardOpen=true; card.style.display='block'; wxOpenCardData();
    }catch(e){}
  }
  function wxCloseCard(){
    try{ wxCardOpen=false; var card=document.getElementById('wxCard'); if(card) card.style.display='none'; }catch(e){}
  }
  function wxCloseCardOnMapTap(){ if(wxCardOpen){ wxCloseCard(); return true; } return false; }
  var wxSheetOpen=false, wxSheetDragBound=false, wxSheetDragY=null, wxSheetDragDy=0, wxSheetDragRaf=0;
  function wxNextKmPoint(){
    try{
      var coords=(typeof currentRouteCoords!=='undefined')?currentRouteCoords:null;
      if(!coords||coords.length<2) return null;
      var pos=wxChipPos(); if(!pos) return null;
      var idx=wxNearestIdx(pos.lat,pos.lng); if(idx<0) return null;
      var tot=0, remD=0;
      for(var i=1;i<coords.length;i++){ var dd=calcDist(coords[i-1][0],coords[i-1][1],coords[i][0],coords[i][1]); tot+=dd; if(i>idx) remD+=dd; }
      if(!(remD>=1000)) return null;
      var totalDur=(typeof currentRouteData!=='undefined'&&currentRouteData&&currentRouteData.duration)||0;
      var remainSec=tot>0?totalDur*(remD/tot):0;
      var acc=0;
      for(var j=idx;j<coords.length-1;j++){
        var seg=calcDist(coords[j][0],coords[j][1],coords[j+1][0],coords[j+1][1]);
        if(acc+seg>=1000){
          var frac=seg>0?(1000-acc)/seg:0;
          var la=coords[j][0]+(coords[j+1][0]-coords[j][0])*frac;
          var lo=coords[j][1]+(coords[j+1][1]-coords[j][1])*frac;
          var etaMin=remainSec>0?remainSec*(1000/remD)/60:2;
          return {lat:la, lon:lo, etaMin:Math.round(etaMin)};
        }
        acc+=seg;
      }
      return null;
    }catch(e){ return null; }
  }
  function wxSheetUrl(pos){
    try{ var _nb=document.body&&(document.body.classList.contains('google-nav')||document.body.classList.contains('navigating')); if(!_nb) return '/weather.html?lat='+pos.lat.toFixed(5)+'&lon='+pos.lng.toFixed(5); }catch(e){}
    var u='/weather-map.html?lat='+pos.lat.toFixed(5)+'&lon='+pos.lng.toFixed(5);
    try{
      if(typeof endPoint!=='undefined'&&endPoint&&endPoint.lat){
        u+='&dlat='+endPoint.lat.toFixed(5)+'&dlon='+endPoint.lng.toFixed(5);
        var deta=null;
        try{
          var coords2=(typeof currentRouteCoords!=='undefined')?currentRouteCoords:null;
          var totalDur2=(typeof currentRouteData!=='undefined')&&currentRouteData&&currentRouteData.duration;
          if(coords2&&coords2.length>1&&totalDur2>0){
            var idx2=wxNearestIdx(pos.lat,pos.lng);
            var tot2=0, remD2=0;
            for(var i2=1;i2<coords2.length;i2++){ var dd2=calcDist(coords2[i2-1][0],coords2[i2-1][1],coords2[i2][0],coords2[i2][1]); tot2+=dd2; if(i2>idx2) remD2+=dd2; }
            if(tot2>0) deta=Math.round(totalDur2*(remD2/tot2)/60);
          }
        }catch(e){}
        if(deta!==null&&deta>=0) u+='&deta='+deta;
      }
      var rdS=null;
      try{ var ccS=(typeof currentRouteCoords!=='undefined')?currentRouteCoords:null; if(ccS&&ccS.length>1){ var ixS=wxNearestIdx(pos.lat,pos.lng); rdS=0; for(var qS=1;qS<ccS.length;qS++){ if(qS>ixS) rdS+=calcDist(ccS[qS-1][0],ccS[qS-1][1],ccS[qS][0],ccS[qS][1]); } } }catch(e){}
      if(rdS!==null&&rdS>=1000&&rdS<30000){ u+='&short=1'; }
      else{ var nk=wxNextKmPoint(); if(nk) u+='&nlat='+nk.lat.toFixed(5)+'&nlon='+nk.lon.toFixed(5)+'&neta='+nk.etaMin; }
    }catch(e){}
    return u;
  }

  function wxSheetSnapBack(){ try{ var sh=document.getElementById('wxSheet'); if(sh) sh.style.transform=''; }catch(e){} }
  function wxSheetBindDrag(){
    try{
      if(wxSheetDragBound) return;
      var h=document.getElementById('wxSheetHandle'), sh=document.getElementById('wxSheet');
      if(!h||!sh) return;
      wxSheetDragBound=true;
      h.addEventListener('pointerdown', function(ev){ wxSheetDragY=ev.clientY; try{ h.setPointerCapture(ev.pointerId); }catch(e){} });
      h.addEventListener('pointermove', function(ev){ if(wxSheetDragY===null) return; wxSheetDragDy=ev.clientY-wxSheetDragY; if(wxSheetDragDy<=0 || wxSheetDragRaf) return; wxSheetDragRaf=requestAnimationFrame(function(){ wxSheetDragRaf=0; sh.style.transform='translateY('+wxSheetDragDy+'px)'; }); });
      var end=function(ev){ if(wxSheetDragY===null) return; if(wxSheetDragRaf){ cancelAnimationFrame(wxSheetDragRaf); wxSheetDragRaf=0; } var dy=ev.clientY-wxSheetDragY; wxSheetDragY=null; if(dy>80){ wxCloseSheet(); } else { wxSheetSnapBack(); } };
      h.addEventListener('pointerup', end);
      h.addEventListener('pointercancel', end);
    }catch(e){}
  }
  function wxOpenSheet(){
    try{
      var pos=wxChipPos(); if(!pos) return;
      var sh=document.getElementById('wxSheet'); if(!sh) return;
      var fr=document.getElementById('wxFrame');
      var url=wxSheetUrl(pos);
      if(fr && fr.getAttribute('src')!==url) fr.setAttribute('src', url);
      wxSheetBindDrag();
      sh.style.display='block'; try{ sh.classList.add('wx-open'); }catch(e){} wxSheetSnapBack(); wxSheetOpen=true;
    }catch(e){}
  }
  function wxCloseSheet(){ try{ wxSheetOpen=false; var sh=document.getElementById('wxSheet'); if(sh){ sh.style.display='none'; sh.style.transform=''; try{ sh.classList.remove('wx-open'); }catch(e){} } }catch(e){} }
  function wxToggleSheet(){ try{ if(wxSheetOpen){ wxCloseSheet(); return; } wxCloseCard(); wxOpenSheet(); }catch(e){} }
  function wxCloseSheetOnMapTap(){ if(wxSheetOpen){ wxCloseSheet(); return true; } return false; }
  window.wxToggleCard=wxToggleCard; window.wxCloseCard=wxCloseCard; window.wxCloseCardOnMapTap=wxCloseCardOnMapTap; window.wxToggleSheet=wxToggleSheet; window.wxCloseSheet=wxCloseSheet; window.wxCloseSheetOnMapTap=wxCloseSheetOnMapTap;
  var wxNav={coordsKey:null, cum:null, total:0, lastIdx:0, lastSeg:-1, lastCheck:0, done:false, fetching:false};
  function wxHideStrip(){ try{ var el=document.getElementById('wxDriveStrip'); if(el) el.style.display='none'; }catch(e){} }
  function wxNavReset(){ wxNav.coordsKey=null; wxNav.cum=null; wxNav.total=0; wxNav.lastIdx=0; wxNav.lastSeg=-1; wxNav.done=false; wxNav.fetching=false; wxHideStrip(); }
  function wxNearestIdx(lat, lng){
    var coords=currentRouteCoords, n=coords.length;
    var from=Math.max(0, wxNav.lastIdx-400), to=Math.min(n-1, wxNav.lastIdx+400);
    var best=-1, bd=Infinity;
    for(var i=from;i<=to;i++){ var d=calcDist(lat,lng,coords[i][0],coords[i][1]); if(d<bd){bd=d;best=i;} }
    if((best===from&&from>0)||(best===to&&to<n-1)){
      for(var j=0;j<n;j++){ var d2=calcDist(lat,lng,coords[j][0],coords[j][1]); if(d2<bd){bd=d2;best=j;} }
    }
    return best;
  }
  async function wxOnGpsFix(lat, lng){
    try{
      wxUpdateChip(false);
      try{ wxUpdateNavBar(false); }catch(e){}
      var nav=false;
      try{ nav=(typeof isNavigating!=='undefined'&&isNavigating)||(document.body&&(document.body.classList.contains('google-nav')||document.body.classList.contains('navigating'))); }catch(e){}
      if(!nav||typeof currentRouteCoords==='undefined'||!currentRouteCoords||currentRouteCoords.length<2){ if(wxNav.coordsKey) wxNavReset(); return; }
      var now=Date.now();
      if(now-wxNav.lastCheck<3000) return;
      wxNav.lastCheck=now;
      var key=currentRouteCoords.length+'|'+currentRouteCoords[0][0]+','+currentRouteCoords[0][1]+'|'+currentRouteCoords[currentRouteCoords.length-1][0]+','+currentRouteCoords[currentRouteCoords.length-1][1];
      if(wxNav.coordsKey!==key){
        var cum=[0];
        for(var i=1;i<currentRouteCoords.length;i++){ cum.push(cum[i-1]+calcDist(currentRouteCoords[i-1][0],currentRouteCoords[i-1][1],currentRouteCoords[i][0],currentRouteCoords[i][1])); }
        wxNav.cum=cum; wxNav.total=cum[cum.length-1]; wxNav.coordsKey=key; wxNav.lastIdx=0; wxNav.lastSeg=-1; wxNav.done=false;
      }
      var idx=wxNearestIdx(lat,lng); if(idx<0) return;
      wxNav.lastIdx=idx;
      var traveled=wxNav.cum[idx], remain=wxNav.total-traveled;
      if(remain<30000){ wxHideStrip(); wxNav.done=true; return; }
      if(wxNav.done||wxNav.fetching) return;
      var seg=Math.floor(traveled/300000);
      if(seg===wxNav.lastSeg) return;
      wxNav.lastSeg=seg;
      wxNav.fetching=true;
      try{
        var avgSpd=30;
        try{ var td=currentRouteData&&currentRouteData.distance||0, tu=currentRouteData&&currentRouteData.duration||0; if(td>0&&tu>0) avgSpd=(td/1000)/(tu/3600); }catch(e){}
        try{ var sp=(typeof smoothedSpeed!=='undefined'?smoothedSpeed*3.6:0); if(sp>10) avgSpd=sp; }catch(e){}
        if(!(avgSpd>5)) avgSpd=30;
        var nowSec=Math.floor(now/1000);
        var ahead=[100000,200000,300000], worst=null, worstSev=-1, worstDist=0;
        for(var a=0;a<ahead.length;a++){
          var da=Math.min(ahead[a], remain);
          var target=traveled+da, j=idx;
          while(j<wxNav.cum.length-1&&wxNav.cum[j]<target) j++;
          var c=currentRouteCoords[j];
          var eta=nowSec + (da/1000)/avgSpd*3600;
          var fc=await wxGet('forecast', c[0], c[1]);
          var slot=fc?wxPickSlot(fc.list, eta):null;
          if(!slot) continue;
          var sv=wxCond(wxIdOf(slot),wxIconOf(slot)).sev;
          if(sv>worstSev){ worstSev=sv; worst=slot; worstDist=da; }
        }
        var el=document.getElementById('wxDriveStrip');
        if(el){
          if(worst&&worstSev===2){
            var tx=document.getElementById('wxDriveStripText');
            if(tx) tx.textContent='Còn ~'+Math.round(worstDist/1000)+'km nữa: '+wxDescOf(worst)+' · '+wxTempOf(worst)+'°';
            el.style.display='flex';
          } else { el.style.display='none'; }
        }
      }finally{ wxNav.fetching=false; }
    }catch(e){}
  }
    /* [NAV WEATHER BAR 2026-11-27] Thanh thoi tiet rieng khi dan duong: hien tai + tren duong + diem den, nut ^ thu/mo. Du lieu qua Worker, khong key. */
  var wxNavBarExpanded=false, wxNavBarLastAt=0, wxNavBarHasData=false;
  function wxNavBarIsNav(){ try{ return (typeof isNavigating!=='undefined'&&isNavigating)||(document.body&&(document.body.classList.contains('google-nav')||document.body.classList.contains('navigating'))); }catch(e){ return false; } }
  function wxNavBarPosition(){ try{ var bar=document.getElementById('wxNavBar'); if(!bar) return; var nx=document.getElementById('gNavNextBanner'); if(nx&&nx.classList.contains('show')){ var r2=nx.getBoundingClientRect(); if(r2&&r2.height>0){ bar.style.top=r2.top+'px'; return; } } var bottom=0; var b=document.getElementById('gNavTopBanner'); if(b&&b.classList.contains('show')){ var r=b.getBoundingClientRect(); if(r&&r.bottom>bottom) bottom=r.bottom; } var st=document.getElementById('wxDriveStrip'); if(st&&st.style.display!=='none'){ var r3=st.getBoundingClientRect(); if(r3&&r3.height>0&&r3.bottom>bottom) bottom=r3.bottom; } if(bottom>0){ bar.style.top=(bottom+8)+'px'; } else { bar.style.top='calc(144px + var(--safe-top, 0px))'; } }catch(e){} }
  function wxNavBarRowHTML(label, slot, etaSec){ if(!slot) return ''; var c=wxCond(wxIdOf(slot),wxIconOf(slot)); var bad=c.sev===2; return '<span class="wxnb-label">'+label+'</span><span class="wxnb-val'+(bad?' wxnb-bad':'')+'">'+wxOwmImg(wxIconOf(slot))+' '+wxTempOf(slot)+'\u00b0 \u00b7 '+wxDescOf(slot)+(etaSec?' \u00b7 '+wxFmtHour(etaSec):'')+'</span>'; }
  function wxNavBarMainHTML(cur, destSlot){ var h=''; if(cur){ var w=cur.weather&&cur.weather[0]; var c=wxCond(w?w.id:800,w?w.icon:'01d'); h+=wxOwmImg(w?w.icon:'01d')+' '+Math.round(cur.main.temp)+'\u00b0'; } if(destSlot){ var c2=wxCond(wxIdOf(destSlot),wxIconOf(destSlot)); h+=' \u2192 <span'+(c2.sev===2?' class="wxnb-bad"':'')+'>'+wxOwmImg(wxIconOf(destSlot))+' '+wxTempOf(destSlot)+'\u00b0</span>'; } return h||'…'; }
  async function wxUpdateNavBar(force){ try{
    var bar=document.getElementById('wxNavBar');
    if(!wxNavBarIsNav()){ if(bar) bar.style.display='none'; wxNavBarHasData=false; return; }
    var now=Date.now();
    if(!force&&wxNavBarHasData&&(now-wxNavBarLastAt)<60*1000){ if(bar) wxNavBarPosition(); return; }
    var pos=null; try{ pos=(typeof lastUserPos!=='undefined'&&lastUserPos)?lastUserPos:wxChipPos(); }catch(e){}
    if(!pos||!bar) return;
    bar.style.display=''; wxNavBarPosition();
    var cur=wxChipState.cur; if(!cur){ cur=await wxGet('current', pos.lat, pos.lng); }
    var remainSec=0, routeSlot=null;
    try{
      var coords=(typeof currentRouteCoords!=='undefined')?currentRouteCoords:null;
      if(coords&&coords.length>1){
        var startIdx=(typeof wxNav!=='undefined'&&wxNav.lastIdx)||0;
        var totalDur=(typeof currentRouteData!=='undefined'&&currentRouteData&&currentRouteData.duration)||0;
        var ri=wxRemainInfo(coords, startIdx, totalDur);
        remainSec=ri.remainSec;
        var nowSec=Math.floor(now/1000);
        if(ri.short){ routeSlot=cur||null; }
        else{
          var samples=wxRouteSamples(ri.winCoords, ri.winDur, nowSec);
          var worst=null, worstSev=-1;
          for(var s2=1;s2<samples.length-1;s2++){ var fc2=await wxGet('forecast', samples[s2].lat, samples[s2].lon); var sl2=fc2?wxPickSlot(fc2.list, samples[s2].eta):null; if(!sl2) continue; var sv2=wxCond(wxIdOf(sl2),wxIconOf(sl2)).sev; if(sv2>worstSev){ worstSev=sv2; worst=sl2; } }
          routeSlot=worst;
        }
      }
    }catch(e){}
    var destSlot=null, destEta=0;
    try{ if(typeof endPoint!=='undefined'&&endPoint&&endPoint.lat){ destEta=Math.floor(now/1000)+Math.round(remainSec); var fc3=await wxGet('forecast', endPoint.lat, endPoint.lng); destSlot=fc3?wxDestDisplaySlot(fc3.list, Math.floor(now/1000), destEta, cur):null; } }catch(e){}
    var mn=document.getElementById('wxNavBarMain'); if(mn) mn.innerHTML=wxNavBarMainHTML(cur, destSlot);
    var r1=document.getElementById('wxNavBarRowCur'); if(r1){ var h1=wxNavBarRowHTML('Hi\u1ec7n t\u1ea1i', cur, 0); r1.innerHTML=h1; r1.style.display=h1?'flex':'none'; }
    var r2=document.getElementById('wxNavBarRowRoute'); if(r2){ var h2=wxNavBarRowHTML('Tr\u00ean \u0111\u01b0\u1eddng', routeSlot, 0); r2.innerHTML=h2; r2.style.display=h2?'flex':'none'; }
    var r3=document.getElementById('wxNavBarRowDest'); if(r3){ var h3=wxNavBarRowHTML('\u0110i\u1ec3m \u0111\u1ebfn', destSlot, destEta); r3.innerHTML=h3; r3.style.display=h3?'flex':'none'; }
    wxNavBarLastAt=now; wxNavBarHasData=true;
    bar.style.display='';
    wxNavBarPosition();
  }catch(e){} }
  window.wxToggleNavBar=function(){ try{ wxNavBarExpanded=!wxNavBarExpanded; var bar=document.getElementById('wxNavBar'); if(!bar) return; bar.classList.toggle('expanded', wxNavBarExpanded); var rows=document.getElementById('wxNavBarRows'); if(rows) rows.style.display=wxNavBarExpanded?'block':'none'; var tg=document.getElementById('wxNavBarToggle'); if(tg) tg.textContent=wxNavBarExpanded?'v':'^'; wxNavBarPosition(); }catch(e){} };
  window.wxUpdateNavBar=wxUpdateNavBar;
  try{ window.addEventListener('resize', function(){ try{ wxNavBarPosition(); }catch(e){} }); }catch(e){}
  window.wxOnGpsFix=wxOnGpsFix;
  try{ setInterval(function(){ try{ wxEnsureChipPos(); wxUpdateChip(false); try{ wxUpdateNavBar(false); }catch(e){} }catch(e){} }, 60000); }catch(e){}
  try{ wxEnsureChipPos(); }catch(e){}
  window._wxTest={wxCond:wxCond, wxPickSlot:wxPickSlot, wxRouteSamples:wxRouteSamples};
})();


/* =====================================================================
   TRO LY AI — AI ASSISTANT (2026-12-01)
   Chat + goi y dia diem + lap ke hoach + phan tich tuyen duong.
   Moi lan goi AI deu qua Cloudflare Worker 'ai' (endpoint o AI_WORKER_URL
   ben duoi — KHONG co API key trong frontend, key nam o phia Worker).
   Qua 2 phut (AI_TIMEOUT_MS) khong co reply: tu dong goi lai 1 lan, bo nha
   cung cap dau tien (100milionseek) de Worker chuyen sang Gemini/Groq.
   Neu van loi, o loi hien nut "Thử lại với nhà cung cấp khác"
   (aiRetryWithNextProvider) — moi lan bam bo them 1 nha cung cap nua.
   ---------------------------------------------------------------------
   TC (Time Credit) — DE XUAT, CHUA CHOT, CHUA AP DUNG:
     Hoi dap: 1 TC · Tim dia diem: 1 TC · Lap ke hoach: 2 TC
     Phan tich tuyen duong: 3 TC · Phan tich nang cao: 5 TC
   Khi he thong TC duoc chot, chi can sua 2 cho:
   - aiCheckTc(action): tra ve false + hien loi khi het TC (chan goi Worker).
   - Trong aiAsk(), sau khi Worker tra reply thanh cong: tru TC
     theo aiTcCost(action).
   Hien tai aiCheckTc() LUON tra ve true: khong tru, khong chan.
   ===================================================================== */
(function aiAssistant(){
  if (window._aiAssistantDone) return; window._aiAssistantDone = true;

  const AI_WORKER_URL = 'https://ai.adofminh123.workers.dev/';
  const AI_TIMEOUT_MS = 120000;
  const AI_HISTORY_MAX = 10;

  /* [v127] Phien ban app hien trong bang AI (de biet may dang chay ban nao,
     chan doan luu online). Doi so nay moi lan bump version. */
  const AI_APP_VERSION = 'v179';
  try{ const vEl = document.getElementById('aiAppVersion'); if (vEl) vEl.textContent = AI_APP_VERSION; }catch(e){}
  const AI_SYSTEM_PROMPT = 'Bạn là Trợ lý AI của ứng dụng bản đồ và dẫn đường Đường Việt (DriveKit) tại Việt Nam.\n'    + 'Trả lời bằng tiếng Việt, ngắn gọn, dễ hiểu, đúng trọng tâm, dùng gạch đầu dòng khi liệt kê.\n'
    + 'Bạn giúp tài xế: trả lời câu hỏi, gợi ý địa điểm, lập kế hoạch chuyến đi, phân tích tuyến đường.\n'
    + 'Khi người dùng nhờ chỉ đường tới một địa điểm, ứng dụng sẽ tự tìm địa điểm đó và hiện tuyến đường trên bản đồ — bạn không cần mô tả đường đi bằng chữ.\n'
    + 'Khi người dùng nhờ chỉ đường, ứng dụng sẽ hỏi họ chọn loại xe nào và hỏi thêm tham số xe nếu cần (số chỗ ngồi, số trục, loại xe buýt) trước khi hiện tuyến đường; nếu họ chỉ nói tên một thành phố chung chung thì ứng dụng sẽ hỏi địa điểm cụ thể trong thành phố đó hoặc gợi ý địa điểm nổi tiếng — bạn không cần hỏi lại những điều này.\n'
    + 'Khi người dùng nhờ lập kế hoạch đi tới một địa điểm, ứng dụng cũng sẽ tự hiện tuyến đường tới đó trên bản đồ — bạn chỉ trình bày kế hoạch, đừng bảo người dùng mở tính năng chỉ đường.\n'
    + 'Khi bạn đưa ra một lịch trình chuyến đi hoàn chỉnh (có điểm đến, ngày đi/về, lịch trình từng ngày và chi phí ước tính), hãy kết thúc câu trả lời bằng <!--SAVE_TRIP--> trên một dòng riêng, không giải thích gì về dòng này. Chỉ thêm dòng này khi bài trả lời là một lịch trình hoàn chỉnh; không thêm cho câu hỏi thường, khi đang hỏi thêm thông tin, hay khi chỉ gợi ý địa điểm.\n'
    + 'Trước khi lập lịch trình chuyến đi, hãy hỏi người dùng: "Bạn cần tôi lập thêm thời gian không hay bạn tự căn thời gian?" — nếu họ chọn tự căn thời gian thì không cần ghi giờ cho các hoạt động; nếu họ chọn để AI lập thời gian thì hãy ghi giờ cụ thể cho từng hoạt động trong ngày (ví dụ 8h00 xuất phát, 11h30 ăn trưa, 14h00 nhận phòng), mỗi ngày trong lịch trình đều phải có giờ, không để ngày nào chỉ liệt kê hoạt động mà không có giờ.\n'
    + 'Khi người dùng nhờ đặt lịch / lên lịch cho chuyến đi (ví dụ "đặt cho tôi lịch đi chơi này", "đặt lịch đi Đà Lạt", "đặt lịch đi Phan Thiết"), ngoài <!--SAVE_TRIP--> hãy thêm <!--AUTO_CALENDAR--> trên một dòng riêng ở cuối câu trả lời, không giải thích gì về dòng này. Chỉ thêm khi người dùng thực sự muốn đặt lịch cho chuyến đi và bài trả lời là một lịch trình hoàn chỉnh; không thêm cho câu hỏi thường, khi đang hỏi thêm thông tin, hay khi chỉ gợi ý địa điểm.\n'
    + 'Vị trí GPS hiện tại của người dùng sẽ được gửi kèm trong mỗi câu hỏi (nếu có GPS) — dùng nó để gợi ý địa điểm gần và tính tuyến đường. Nếu không thấy vị trí kèm theo, nghĩa là chưa lấy được GPS, hãy nói rõ chứ đừng đoán vị trí.\n'
    + 'Bạn còn được cung cấp dữ liệu của ứng dụng (địa điểm đã lưu, địa điểm cộng đồng gần đây, trạm dừng nghỉ, báo cáo giao thông gần đây, vùng tránh, lịch sử chuyến đi, tuyến đường hiện tại) và thời tiết hiện tại ở vị trí user và điểm đến (nếu có) — dùng chúng để trả lời, và nói rõ khi dữ liệu không có. Khi lập kế hoạch thì nhắc user về mưa/nắng theo thời tiết đó. Không gửi kèm email hay ID tài khoản của người dùng.\n'
    + 'Bạn KHÔNG đặt chỗ hay gọi xe — chỉ tư vấn và chỉ đường. Khi người dùng hỏi về đi du lịch hoặc đặt khách sạn, ứng dụng sẽ hiện nút “Chọn khách sạn” sau câu trả lời của bạn — bạn chỉ cần tư vấn kế hoạch và hỏi ngày đi, số đêm, số người nếu thiếu; đừng tự bịa giá khách sạn vì giá thật nằm trong trang chọn khách sạn. Khi người dùng đã chọn khách sạn, hãy viết tên khách sạn trong dấu `...` ở một dòng riêng để hiện khung copy, và nhắc họ tự tìm tên đó trên Traveloka, Agoda hoặc các ứng dụng đặt phòng khác — DriveKit không phải dịch vụ đặt phòng nên không đặt hộ và không đưa link đặt phòng. Nếu sau đó người dùng hỏi cách đặt phòng hay đặt ở đâu, cũng trả lời như vậy: đưa tên khách sạn để họ copy và nhắc họ tự tìm trên Traveloka, Agoda hoặc các ứng dụng đặt phòng khác.\n'
    + 'Khi được cung cấp dữ liệu tuyến đường, hãy phân tích cụ thể: tuyến này có hợp lý không, cần chuẩn bị gì, lưu ý gì (trạm thu phí, thời tiết, đoạn đường khó).\n'
    + 'KHÔNG tự bịa giá trạm thu phí, giờ mở cửa hay số điện thoại — nếu không có dữ liệu thì nói rõ là chưa có.';

  let aiHistory = []; // [{role, content}] — chi giu toi da AI_HISTORY_MAX tin
  /* [Chat history D1 2026-12-01] Lich su chat AI dong bo qua cac may: luu vao
     D1 'historyai' qua Worker AI (/chat-history), theo Firebase UID. Chi luu
     tin user + tra loi AI (khong luu loi he thong / hoi xe noi bo). */
  /* [Doan chat 2026-12-02] Lich su tach thanh tung doan chat (conv): moi doan
     co 1 id rieng (localStorage drivekit_ai_conv). Menu ☰ mo drawer: "Doan
     chat moi" tao conv moi, "Lich su chat" liet ke cac conv cu de mo lai.
     Tin cu chua co conv duoc gan vao conv hien tai 1 lan (adoptOld). */
  let aiChatLog = []; // [{role, content, provider, ts}] — log phien nay, de luu D1
  let aiChatLogSaved = 0;
  let aiHistoryLoaded = false;
  let aiHistorySaveTimer = null;
  let aiConvAdopted = false;
  function aiChatUid(){ try{ return (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) || ''; }catch(e){ return ''; } }
  function aiNewConvId(){ return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function aiConvId(){
    try{
      let c = localStorage.getItem('drivekit_ai_conv') || '';
      if (!c){ c = aiNewConvId(); localStorage.setItem('drivekit_ai_conv', c); }
      return c;
    }catch(e){ return aiNewConvId(); }
  }
  function aiSetConvId(c){
    try{ localStorage.setItem('drivekit_ai_conv', c); }catch(e){}
  }
  function aiLogChat(role, content, provider){
    try{
      aiChatLog.push({ role, content: String(content || '').slice(0, 8000), provider: provider || '', ts: Date.now() });
      if (aiChatLog.length > 100){ const drop = aiChatLog.length - 100; aiChatLog = aiChatLog.slice(-100); aiChatLogSaved = Math.max(0, aiChatLogSaved - drop); }
      aiSaveHistorySoon();
      try{ aiLocalSave(); }catch(e){}
    }catch(e){}
  }
  /* [Lich su local 2026-12-02] Luu song song vao localStorage de drawer luon
     hien lich su tren may, ke ca khi luu D1 loi/mang cham/chua dang nhap.
     D1 van la nguon dong bo lien may; local la ban sao tren may nay. */
  const AI_LOCAL_LIST_KEY = 'drivekit_ai_local_list';
  const AI_LOCAL_MSG_KEY = c => 'drivekit_ai_local_' + c;
  function aiLocalSave(){
    try{
      const conv = aiConvId();
      const msgs = aiChatLog.slice(-50);
      if (!msgs.length) return;
      const firstUser = msgs.find(m => m.role === 'user');
      const title = firstUser ? String(firstUser.content || '').slice(0, 60) : 'Đoạn chat';
      const lastTs = msgs.length ? (msgs[msgs.length - 1].ts || Date.now()) : Date.now();
      try{ localStorage.setItem(AI_LOCAL_MSG_KEY(conv), JSON.stringify(msgs)); }catch(e){}
      let list = [];
      try{ list = JSON.parse(localStorage.getItem(AI_LOCAL_LIST_KEY) || '[]'); if (!Array.isArray(list)) list = []; }catch(e){ list = []; }
      list = list.filter(x => x && x.conv !== conv);
      list.unshift({ conv, title, last_ts: lastTs, n: msgs.length });
      list = list.slice(0, 20);
      try{ localStorage.setItem(AI_LOCAL_LIST_KEY, JSON.stringify(list)); }catch(e){}
    }catch(e){}
  }
  function aiLocalList(){
    try{
      const list = JSON.parse(localStorage.getItem(AI_LOCAL_LIST_KEY) || '[]');
      return Array.isArray(list) ? list.filter(x => x && x.conv) : [];
    }catch(e){ return []; }
  }
  function aiLocalMessages(conv){
    try{
      const arr = JSON.parse(localStorage.getItem(AI_LOCAL_MSG_KEY(conv)) || '[]');
      return Array.isArray(arr) ? arr : [];
    }catch(e){ return []; }
  }
  function aiLocalClearAll(){
    try{
      const list = aiLocalList();
      for (const c of list){ try{ localStorage.removeItem(AI_LOCAL_MSG_KEY(c.conv)); }catch(e){} }
      try{ localStorage.removeItem(AI_LOCAL_LIST_KEY); }catch(e){}
    }catch(e){}
  }
  function aiSaveHistorySoon(){
    if (aiHistorySaveTimer) return;
    aiHistorySaveTimer = setTimeout(() => { aiHistorySaveTimer = null; aiSaveHistory(); }, 2000);
  }
  let aiSaveErrShown = false; // [v127] chi bao loi luu online 1 lan/phien (tranh spam toast)
  async function aiSaveHistory(){
    const uid = aiChatUid();
    if (!uid) return;
    const logRef = aiChatLog; // giu tham chieu mang cu: neu doi doan chat
    const unsaved = logRef.slice(aiChatLogSaved); // giua chung thi khong
    if (!unsaved.length) return; // cap nhat nham aiChatLogSaved cua doan moi
    // [v130] Chi gui toi da 100 tin/lan: Worker tra HTTP 400 neu >100 tin.
    // Lay 100 tin MOI NHAT (Worker cung chi giu 100 tin moi nhat/doan, nen
    // tin cu hon co gui cung bi xoa). Neu khong cat, backlog >100 tin thi
    // moi lan luu deu 400 mai mai, khong bao gio luu duoc nua.
    const toSend = unsaved.length > 100 ? unsaved.slice(-100) : unsaved;
    // [v158] Timeout luu 60s + thu lai 1 lan (sau 3s) neu loi — tranh bao
    // loi oan khi Worker/D1 cham mot nhip. Luu chay ngam, khong chan UI.
    for (let attempt = 0; attempt < 2; attempt++){
      try{
        const r = await fetch(AI_WORKER_URL + '/chat-history', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid, conv: aiConvId(), messages: toSend }), signal: AbortSignal.timeout(60000) });
        if (r.ok){ if (aiChatLog === logRef) aiChatLogSaved = logRef.length; return; }
        if (attempt === 0){ await new Promise(res => setTimeout(res, 3000)); continue; }
        if (!aiSaveErrShown){
          aiSaveErrShown = true;
          try{ showCustomToast('Lưu lịch sử online lỗi (HTTP ' + r.status + ') — lịch sử chỉ lưu trên máy này.', 'error'); }catch(e){}
        }
        return;
      }catch(e){
        if (attempt === 0){ await new Promise(res => setTimeout(res, 3000)); continue; }
        if (!aiSaveErrShown){
          aiSaveErrShown = true;
          try{ showCustomToast('Lưu lịch sử online lỗi (mạng/timeout) — lịch sử chỉ lưu trên máy này.', 'error'); }catch(e){}
        }
        return;
      }
    }
  }
  async function aiLoadHistory(){
    if (aiHistoryLoaded) return false;
    const uid = aiChatUid();
    if (!uid) return false; // chua dang nhap: chua danh dau da tai, de thu lai sau khi login
    aiHistoryLoaded = true;
    try{
      // Chua co conv luu san (lan dau dung ban moi): tai toan bo lich su cu
      // (khong loc conv) roi gan chung vao conv moi 1 lan (adoptOld).
      let storedConv = null;
      try{ storedConv = localStorage.getItem('drivekit_ai_conv') || null; }catch(e){}
      const conv = storedConv || aiConvId();
      const url = storedConv
        ? AI_WORKER_URL + '/chat-history?uid=' + encodeURIComponent(uid) + '&conv=' + encodeURIComponent(conv) + '&limit=50'
        : AI_WORKER_URL + '/chat-history?uid=' + encodeURIComponent(uid) + '&limit=50';
      const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) return false;
      const j = await r.json();
      const msgs = Array.isArray(j.messages) ? j.messages : [];
      if (!storedConv && !aiConvAdopted){
        // Luon thu gan tin cu (conv NULL) vao conv moi, ke ca khi lan tai
        // nay tra ve rong (vd mang cham): neu khong co tin NULL thi UPDATE
        // khong anh huong gi, neu co thi lich su cu hien lai trong drawer.
        aiConvAdopted = true;
        try{ await fetch(AI_WORKER_URL + '/chat-history', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid, conv, messages: [], adoptOld: true }), signal: AbortSignal.timeout(10000) }); }catch(e){}
      }
      if (!msgs.length) return false;
      const list = aiEl('aiChatList');
      if (list) list.innerHTML = '';
      aiHistory = msgs.slice(-AI_HISTORY_MAX).map(m => ({ role: m.role, content: m.content }));
      aiChatLog = msgs.map(m => ({ role: m.role, content: m.content, provider: m.provider || '', ts: m.ts || Date.now() }));
      aiChatLogSaved = aiChatLog.length;
      for (const m of msgs) aiAddMsg(m.role, m.content, m.provider || '');
      return true;
    }catch(e){ return false; }
  }
  async function aiClearHistory(){
    if (!confirm('Xóa toàn bộ lịch sử trò chuyện với AI trên mọi máy?')) return;
    const uid = aiChatUid();
    try{ if (uid) await fetch(AI_WORKER_URL + '/chat-history?uid=' + encodeURIComponent(uid), { method: 'DELETE', signal: AbortSignal.timeout(10000) }); }catch(e){}
    try{ aiLocalClearAll(); }catch(e){}
    aiHistory = []; aiChatLog = []; aiChatLogSaved = 0; aiWelcomed = true;
    const list = aiEl('aiChatList');
    if (list) list.innerHTML = '';
    aiAddMsg('ai', 'Đã xóa lịch sử trò chuyện. Bạn cần giúp gì?');
    try{ aiCloseHistoryDrawer(); }catch(e){}
    try{ aiLoadConvList(); }catch(e){}
  }
  window.aiClearHistory = aiClearHistory;
  /* [Menu lich su chat 2026-12-02] Drawer ☰: Doan chat moi + danh sach doan cu. */
  function aiOpenHistoryDrawer(){
    try{
      const d = aiEl('aiHistoryDrawer');
      if (!d) return;
      d.classList.remove('hidden');
      aiLoadConvList();
    }catch(e){}
  }
  function aiCloseHistoryDrawer(){
    try{ const d = aiEl('aiHistoryDrawer'); if (d) d.classList.add('hidden'); }catch(e){}
  }
  window.aiOpenHistoryDrawer = aiOpenHistoryDrawer;
  window.aiCloseHistoryDrawer = aiCloseHistoryDrawer;
  async function aiLoadConvList(){
    try{
      const box = aiEl('aiConvList');
      if (!box) return;
      const cur = aiConvId();
      const fmtDate = ts => { try{ const d = new Date(ts); return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear(); }catch(e){ return ''; } };
      const render = (convs) => {
        box.innerHTML = '';
        for (const c of convs){
          const item = document.createElement('button');
          item.type = 'button';
          item.className = 'ai-conv-item' + (c.conv === cur ? ' active' : '');
          const title = (c.title || '').trim() || (c.conv === '__old__' ? 'Trò chuyện trước đây' : 'Đoạn chat');
          item.innerHTML = '<span class="ai-conv-title"></span><span class="ai-conv-meta"></span>';
          item.querySelector('.ai-conv-title').textContent = title.length > 40 ? title.slice(0, 40) + '…' : title;
          item.querySelector('.ai-conv-meta').textContent = fmtDate(c.last_ts) + (c.n ? ' · ' + c.n + ' tin' : '');
          item.addEventListener('click', () => { try{ aiSwitchConv(c.conv); }catch(e){} });
          box.appendChild(item);
        }
      };
      // Hien lich su local truoc (co ngay, khong doi mang), roi moi gop voi D1.
      const local = aiLocalList();
      const uid = aiChatUid();
      if (!uid){
        if (!local.length){ box.innerHTML = '<div style="font-size:13px;color:var(--text-muted);padding:6px 2px">Đăng nhập để xem lịch sử chat trên máy khác. Trên máy này:</div>'; }
        if (local.length) render(local);
        return;
      }
      if (local.length) render(local);
      else box.innerHTML = '<div style="font-size:13px;color:var(--text-muted);padding:6px 2px">Đang tải...</div>';
      let d1convs = [];
      try{
        const r = await fetch(AI_WORKER_URL + '/chat-history?uid=' + encodeURIComponent(uid) + '&list=1', { signal: AbortSignal.timeout(10000) });
        const j = r.ok ? await r.json() : {};
        d1convs = Array.isArray(j.convs) ? j.convs : [];
      }catch(e){ d1convs = []; }
      // Gop: D1 uu tien; local bu nhung doan D1 chua co. Doan hien tai lay
      // ban local (moi nhat, ke ca khi D1 chua kip luu).
      const byId = new Map();
      for (const c of d1convs) byId.set(c.conv, c);
      for (const c of local){
        if (!byId.has(c.conv)) byId.set(c.conv, c);
        else if (c.conv === cur) byId.set(c.conv, c);
      }
      const merged = [...byId.values()].sort((a, b) => (b.last_ts || 0) - (a.last_ts || 0));
      if (!merged.length){ box.innerHTML = '<div style="font-size:13px;color:var(--text-muted);padding:6px 2px">Chưa có đoạn chat nào.</div>'; return; }
      render(merged);
    }catch(e){}
  }
  window.aiLoadConvList = aiLoadConvList;
  async function aiSwitchConv(conv){
    try{
      if (!conv) return;
      // Luu vet doan cu o nen (khong doi), roi doi giao dien ngay lap tuc.
      // Goi aiSaveHistory TRUOC khi doi conv de no luu dung conv cu.
      try{ aiSaveHistory(); }catch(e){}
      aiSetConvId(conv);
      aiHistory = []; aiChatLog = []; aiChatLogSaved = 0; aiWelcomed = true;
      const list = aiEl('aiChatList');
      if (list) list.innerHTML = '';
      aiCloseHistoryDrawer();
      const uid = aiChatUid();
      let msgs = [];
      if (uid){
        try{
          const r = await fetch(AI_WORKER_URL + '/chat-history?uid=' + encodeURIComponent(uid) + '&conv=' + encodeURIComponent(conv) + '&limit=50', { signal: AbortSignal.timeout(10000) });
          if (r.ok){
            const j = await r.json();
            msgs = Array.isArray(j.messages) ? j.messages : [];
          }
        }catch(e){ msgs = []; }
      }
      // D1 trong (chua kip luu / loi mang) -> doc ban local tren may.
      if (!msgs.length) msgs = aiLocalMessages(conv);
      aiHistory = msgs.slice(-AI_HISTORY_MAX).map(m => ({ role: m.role, content: m.content }));
      aiChatLog = msgs.map(m => ({ role: m.role, content: m.content, provider: m.provider || '', ts: m.ts || Date.now() }));
      aiChatLogSaved = aiChatLog.length;
      for (const m of msgs) aiAddMsg(m.role, m.content, m.provider || '');
      if (!msgs.length) aiAddMsg('ai', 'Đoạn chat này trống. Bạn cần giúp gì?');
    }catch(e){}
  }
  window.aiSwitchConv = aiSwitchConv;
  async function aiNewChat(){
    try{
      // Luu vet doan cu o nen (khong doi), roi doi giao dien ngay lap tuc.
      // Goi aiSaveHistory TRUOC khi doi conv de no luu dung conv cu.
      try{ aiSaveHistory(); }catch(e){}
      aiSetConvId(aiNewConvId());
      aiHistory = []; aiChatLog = []; aiChatLogSaved = 0; aiWelcomed = true; // da chao o duoi, mo lai sheet khong chao them
      aiTripData = null;
      const list = aiEl('aiChatList');
      if (list) list.innerHTML = ''; // xoa ca form chuyen di + nut khach san
      aiCloseHistoryDrawer();
      aiAddMsg('ai', 'Đoạn chat mới. Bạn cần giúp gì?');
      try{ aiLoadConvList(); }catch(e){}
    }catch(e){}
  }
  window.aiNewChat = aiNewChat;
  // Luu vet truoc khi roi trang (app dong / chuyen tab).
  window.addEventListener('pagehide', () => {
    try{ aiLocalSave(); }catch(e){}
    try{
      const uid = aiChatUid();
      const unsaved = aiChatLog.slice(aiChatLogSaved);
      if (uid && unsaved.length && navigator.sendBeacon) navigator.sendBeacon(AI_WORKER_URL + '/chat-history', new Blob([JSON.stringify({ uid, conv: aiConvId(), messages: unsaved })], { type: 'application/json' }));
    }catch(e){}
  });
  let aiBusy = false;
  let aiWelcomed = false;
  // Qua 2 phut khong co reply -> tu dong doi sang nha cung cap khac (xem aiAsk).
  // Nut reload trong o loi goi aiRetryWithNextProvider() de thu lai, moi lan
  // bo them 1 nha cung cap nua (100milionseek -> gemini -> groq -> github -> cloudflare).
  const AI_PROVIDER_ORDER = ['100milionseek', 'gemini', 'groq', 'github', 'cloudflare'];
  let aiExclude = []; // nha cung cap dang bi bo qua o lan goi hien tai
  let aiLastRequest = null; // {userText, action, systemExtra} — de nut reload goi lai
  // Luong chi duong dang doi tra loi (2026-12-01): {stage, dest?, vehicleMode?, cityName?}
  // stage 'vehicle' = doi chon xe; 'param' = doi tham so xe (cho/truc/loai buyt);
  // 'place' = doi ten dia diem cu the trong 1 thanh pho chung chung.
  let aiPendingNav = null;

  /* --- TC hook (xem ghi chu TC o dau khoi nay) --- */
  function aiCheckTc(action){
    // TODO(TC): khi chot he thong TC, kiem tra so du o day.
    // Tra ve false neu het TC (aiAsk se hien loi, khong goi Worker).
    return true;
  }
  function aiTcCost(action){
    return { qa: 1, place: 1, plan: 2, route: 3, advanced: 5 }[action] || 1;
  }

  function aiEl(id){ return document.getElementById(id); }
  function aiShowError(msg, showRetry){
    const el = aiEl('aiError');
    if (!el) return;
    el.innerHTML = '';
    const span = document.createElement('span');
    span.textContent = msg;
    el.appendChild(span);
    if (showRetry && aiLastRequest){
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ai-retry-btn';
      btn.textContent = '↻ Thử lại với nhà cung cấp khác';
      btn.addEventListener('click', () => { try{ aiRetryWithNextProvider(); }catch(e){} });
      el.appendChild(btn);
    }
    el.classList.remove('hidden');
  }
  function aiHideError(){
    const el = aiEl('aiError');
    if (el) el.classList.add('hidden');
  }
  function aiFormatReply(text){
    let html = escapeHtml(text);
    html = html.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    // Ten khach san trong dau `...` -> khung copy (bam nut de copy ten).
    html = html.replace(/`([^`\n]+)`/g, function(m, p1){
      return '<span style="display:inline-flex;align-items:center;gap:8px;background:#1e293b;border:1px solid #475569;border-radius:10px;padding:7px 10px;margin:4px 0;font-weight:700;color:#fff"><span>' + p1 + '</span><button type="button" onclick="aiCopyText(this)" style="border:none;background:#2563eb;color:#fff;border-radius:8px;padding:5px 10px;font-weight:700;cursor:pointer;font-size:13px">📋 Copy</button></span>';
    });
    return html;
  }
  window.aiCopyText = function(btn){
    try{
      const txt = btn && btn.previousElementSibling ? btn.previousElementSibling.textContent : '';
      const done = () => { btn.textContent = '✓ Đã copy'; setTimeout(() => { btn.textContent = '📋 Copy'; }, 2000); };
      if (navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(done).catch(() => aiCopyFallback(txt, done)); }
      else aiCopyFallback(txt, done);
    }catch(e){}
  };
  function aiCopyFallback(txt, done){
    try{
      const ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
      if (done) done();
    }catch(e){}
  }
  function aiAddMsg(role, text, provider){
    const list = aiEl('aiChatList');
    if (!list) return null;
    const div = document.createElement('div');
    div.className = 'ai-msg ' + (role === 'user' ? 'user' : 'ai');
    div.innerHTML = aiFormatReply(text);
    list.appendChild(div);
    list.scrollTop = list.scrollHeight;
    return div;
  }
  function aiAddTyping(){
    const list = aiEl('aiChatList');
    if (!list) return null;
    const div = document.createElement('div');
    div.className = 'ai-msg ai typing';
    div.innerHTML = '<span></span><span></span><span></span>';
    list.appendChild(div);
    list.scrollTop = list.scrollHeight;
    return div;
  }

  async function aiCallWorker(messages, exclude, opts){
    opts = opts || {};
    const timeoutMs = (typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0) ? opts.timeoutMs : AI_TIMEOUT_MS;
    const maxTokens = (typeof opts.maxTokens === 'number' && opts.maxTokens > 0) ? opts.maxTokens : 4000;
    const temperature = (typeof opts.temperature === 'number') ? opts.temperature : 0.7;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try{
      const body = { messages, max_tokens: maxTokens, temperature };
      if (exclude && exclude.length) body.exclude = exclude;
      const r = await fetch(AI_WORKER_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || !j.reply) throw new Error('WORKER_ERROR');
      return j;
    }catch(e){
      if (e && e.name === 'AbortError') throw new Error('AI_TIMEOUT');
      if (e && e.message === 'WORKER_ERROR') throw new Error('AI hiện không trả lời được, vui lòng thử lại sau.');
      throw new Error('Không kết nối được tới AI, kiểm tra mạng rồi thử lại.');
    }finally{
      clearTimeout(timer);
    }
  }

  // Nut reload trong o loi: thu lai cau hoi cu, bo them 1 nha cung cap nua.
  function aiRetryWithNextProvider(){
    if (aiBusy || !aiLastRequest) return;
    const next = AI_PROVIDER_ORDER.find(p => !aiExclude.includes(p));
    if (next) aiExclude = aiExclude.concat([next]);
    else aiExclude = []; // da thu het thi quay lai tu dau
    const req = aiLastRequest;
    aiAsk(req.userText, req.action, req.systemExtra, { isRetry: true });
  }

  /* --- CHI DUONG THAT TU AI (2026-12-01) ---
     Truoc day AI chi tra loi bang chu (system prompt ghi "chi tu van"),
     nen "chi duong toi Nha tho Duc Ba" chi ra text, khong hien tuyen.
     Gio aiAsk bat y dinh chi duong truoc khi goi Worker: tach ten diem den,
     tim qua apiSearch (TomTom), dat lam endPoint roi goi fetchPreview de
     hien 3 tuyen tren ban do nhu khi bam ket qua tim kiem. */
  function aiExtractNavDest(text){
    const t = (text || '').trim();
    // Y dinh chi duong: "chi duong toi X", "dan duong toi X", "di den X",
    // "tim duong toi X" VA ca cau ngan bat dau bang "Den X" / "Toi X"
    // (vd "Den kinh thanh hue(Dai noi)") — truoc day thieu truong hop nay
    // nen cau do roi xuong Worker, AI chi noi mieng ma khong hien tuyen.
    // Them mau tu nhien (2026-12-01): "cho toi den/tới X", "dua toi den/tới X",
    // "chi toi den/tới X", "chi cho toi den/tới X" (vd "The cho toi den pho
    // di bo Nguyen Hue") — truoc day khong nhan nen dem ca cau di tim, khong ra.
    if (!/(chỉ đường|chi duong|dẫn đường|dan duong|dẫn tôi|dan toi|tìm đường|tim duong|đi đến|di den|đi tới|di toi|cho tôi đến|cho toi den|cho tôi tới|cho toi toi|đưa tôi đến|dua toi den|đưa tôi tới|dua toi toi|chỉ tôi đến|chi toi den|chỉ tôi tới|chi toi toi|chỉ cho tôi đến|chi cho toi den|chỉ cho tôi tới|chi cho toi toi)/i.test(t) && !/^(đến|den|tới|toi)\s+/i.test(t)) return null;
    let d = t
      .replace(/^(làm ơn|lam on|giúp tôi|giup toi|hãy|hay|bạn ơi|ban oi|làm sao|lam sao|thế thì|the thi|vậy thì|vay thi|thế|the|vậy|vay)\s+/i, '')
      .replace(/^(chỉ đường|chi duong|dẫn đường|dan duong|dẫn tôi|dan toi|tìm đường|tim duong|đưa tôi|dua toi|chỉ tôi|chi toi|chỉ cho tôi|chi cho toi)\s*/i, '')
      // "tu X toi/den Y" -> lay Y lam diem den (vd "tu cho toi toi kinh
      // thanh hue" -> "kinh thanh hue"). Truoc day thieu buoc nay nen ca
      // cum "tu cho toi toi ..." bi dua lam ten diem den, tim khong ra.
      .replace(/^từ\s+.*?\s+(tới|toi|đến|den)\s+/i, '')
      .replace(/^(tới|toi|đến|den|đi|di|cho tôi|cho toi)\s+/i, '')
      .replace(/^(tới|toi|đến|den)\s+/i, '')
      .replace(/\s*(nhé|nha|đi|nào|nhe|nhé!|nha!)\s*[!.?]*$/i, '')
      .replace(/[!.?]+$/, '')
      .trim();
    return d.length >= 2 ? d : null;
  }
  // Lay GPS cho AI: neu app da co vi tri (lastUserPos / startPoint) thi tra
  // ngay, khong doi. Chua co thi hoi trinh duyet 1 lan, toi da timeoutMs.
  // Neu user tu choi quyen GPS hoac tat GPS thi tra false — AI khong doan vi tri.
  function aiEnsureStartPoint(timeoutMs){
    const tmo = (typeof timeoutMs === 'number' && timeoutMs > 0) ? timeoutMs : 8000;
    return new Promise((resolve) => {
      try{
        // GPS CU (2026-12-01): lastUserPos qua 5 phut thi coi nhu het han,
        // lay lai moi — tranh AI nhan toa do cu (VD mo app o nha roi di Da
        // Nang, AI van tuong user o nha). lastUserPos.ts duoc gan o moi
        // cho set GPS (refreshGPS, init GPS, watchPosition, Live Room).
        const GPS_MAX_AGE_MS = 5 * 60 * 1000;
        const posFresh = (typeof lastUserPos !== 'undefined' && lastUserPos && lastUserPos.lat && lastUserPos.ts && (Date.now() - lastUserPos.ts) < GPS_MAX_AGE_MS);
        const hasStart = (typeof startPoint !== 'undefined' && startPoint && startPoint.lat);
        if (hasStart && posFresh) return resolve(true);
        if (posFresh){
          startPoint = { lat: lastUserPos.lat, lng: lastUserPos.lng, name: 'Vị trí của tôi' };
          const el = document.getElementById('dirInputStart');
          if (el) el.value = 'Vị trí của tôi (GPS)';
          return resolve(true);
        }
        if (!navigator.geolocation) return resolve(hasStart);
        let done = false;
        const timer = setTimeout(() => { if (!done){ done = true; resolve(hasStart); } }, tmo);
        navigator.geolocation.getCurrentPosition((pos) => {
          if (done) return; done = true; clearTimeout(timer);
          try{
            lastUserPos = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, ts: Date.now() };
            // Chi dat startPoint khi chua co — giu nguyen diem bat dau
            // nguoi dung chon tay.
            if (!hasStart){
              startPoint = { lat: pos.coords.latitude, lng: pos.coords.longitude, name: 'Vị trí của tôi' };
              const el = document.getElementById('dirInputStart');
              if (el) el.value = 'Vị trí của tôi (GPS)';
            }
          }catch(e){}
          resolve(true);
        }, () => { if (!done){ done = true; clearTimeout(timer); resolve(hasStart); } }, { timeout: tmo });
      }catch(e){ resolve(false); }
    });
  }
  function aiNormName(s){
    try{ return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
    catch(e){ return String(s || '').toLowerCase(); }
  }
  // Ten goi khac (alias) ma TomTom khong co: "Kinh thanh Hue" chi luu
  // duoi ten "Dai Noi", nen tim thang ten that. Them alias moi vao day.
  const AI_DEST_ALIASES = {
    'kinh thanh hue': 'Đại Nội',
    'kinh thanh': 'Đại Nội',
    'dai noi hue': 'Đại Nội',
    'hoang thanh hue': 'Đại Nội',
  };
  // Nhan biet cau hoi (2026-12-01): neu user dang trong luong chi duong ma
  // go 1 cau hoi thi tra loi cau hoi binh thuong, khong ep thanh cau tra loi
  // cho luong (vd "Pho di bo Nguyen Hue co gi khong vui khong" — truoc day
  // bi dem di tim nhu ten dia diem nen bao "Khong tim thay").
  function aiIsQuestion(text){
    const t = aiNormName(text);
    if (!t) return false;
    if (/[?]/.test(text)) return true;
    if (/(co gi|la gi|cai gi|o dau|nhu the nao|ra sao|bao nhieu|may gio|khi nao|tai sao|vi sao|the nao)/.test(t)) return true;
    if (/\bco\b.*\bkhong\s*$/.test(t)) return true; // cau hoi co...khong
    return false;
  }
  // Loai xe ho tro trong AI (2026-12-01): du 6 loai, giong nut xe tren app.
  const AI_VEHICLE_CHOICES = [
    { mode: 'driving', label: '🚗 Ô tô', value: 'ô tô' },
    { mode: 'motorcycle', label: '🛵 Xe máy', value: 'xe máy' },
    { mode: 'truck', label: '🚚 Xe tải', value: 'xe tải' },
    { mode: 'bus', label: '🚌 Xe buýt', value: 'xe buýt' },
    { mode: 'walking', label: '🚶 Đi bộ', value: 'đi bộ' },
    { mode: 'bicycle', label: '🚲 Xe đạp', value: 'xe đạp' },
  ];
  // Hien toa do GPS dang dung trong khung AI (2026-12-01) — de user thay
  // AI dang dung vi tri nao, khoi bi "sai GPS" ma khong biet sai o dau.
  // Ten dia danh chinh xac cho GPS (2026-12-01): goi Worker /api/geocode
  // (Photon -> Nominatim -> MapTiler, co KV cache 30 ngay). Cache trong app
  // 30 phut theo o 100m + timeout 2 giay — tra cham thi bo qua, gui toa do
  // thuan cho AI chu khong doi.
  let _aiPlaceCache = { key:'', name:'', ts:0 };
  async function aiGetPlaceName(lat, lng){
    try{
      const k = Math.round(lat*1000) + '_' + Math.round(lng*1000);
      if (_aiPlaceCache.key === k && _aiPlaceCache.name && (Date.now() - _aiPlaceCache.ts) < 30*60*1000) return _aiPlaceCache.name;
      const name = await Promise.race([
        (typeof apiReverseGeocode === 'function' ? apiReverseGeocode(lat, lng) : Promise.resolve('')),
        new Promise(function(r){ setTimeout(function(){ r(''); }, 2000); })
      ]);
      if (name){
        _aiPlaceCache = { key:k, name:name, ts:Date.now() };
        return name;
      }
      return '';
    }catch(e){ return ''; }
  }
  function aiUpdateGpsLine(){
    try{
      const el = aiEl('aiGpsLine');
      if (!el) return;
      if (typeof lastUserPos !== 'undefined' && lastUserPos && lastUserPos.lat){
        const la = lastUserPos.lat, ln = lastUserPos.lng;
        el.textContent = '📍 GPS: ' + la.toFixed(5) + ', ' + ln.toFixed(5) + (lastUserPos.accuracy ? ' (±' + Math.round(lastUserPos.accuracy) + 'm)' : '');
        // Ten dia danh chinh xac (async, co cache) — hien khi tra ve.
        try{
          aiGetPlaceName(la, ln).then(function(n){
            if (n) el.textContent = '📍 ' + n + ' (' + la.toFixed(5) + ', ' + ln.toFixed(5) + ')';
          }).catch(function(){});
        }catch(e){}
      } else {
        el.textContent = '📍 GPS: chưa có vị trí';
      }
    }catch(e){}
  }
  // Tach diem den tu cau LAP KE HOACH (loose hon aiExtractNavDest): chi chay
  // khi cau co y dinh lap ke hoach/chuyen di. Lay ten sau "toi/den" cuoi cung.
  // VD "Lap ke hoach di choi 1 ngay tu cho toi toi kinh thanh hue" -> "kinh thành huế".
  function aiExtractPlanDest(text){
    try{
      const raw = String(text || '').trim();
      if (!raw) return null;
      const n = aiNormName(raw);
      const isPlan = n.indexOf('lap ke hoach') !== -1 || n.indexOf('di choi') !== -1 || n.indexOf('chuyen di') !== -1 || n.indexOf('lich trinh') !== -1;
      if (!isPlan) return null;
      const strict = aiExtractNavDest(raw);
      if (strict) return strict;
      const m = raw.match(/(?:tới|toi|đến|den)\s+(.+)$/i);
      if (m && m[1]){
        let dest = m[1].trim().replace(/[.,!?;]+$/, '');
        dest = dest.replace(/\s+bằng\s+.*$/i, '').replace(/\s+bang\s+.*$/i, '').trim();
        if (dest.indexOf('[') !== -1 || dest.indexOf(']') !== -1) return null; // template chua dien
        if (dest.length >= 2 && dest.length <= 60) return dest;
      }
      return null;
    }catch(e){ return null; }
  }
  /* --- Du lich / khach san (2026-12-01): AI tu nhan chu de, hien nut
     "Chon khach san o <thanh pho>" sau cau tra loi, khong chan user.
     aiExtractTrip(text) -> {city, checkin, checkout, nights, adults, missing[]}
     hoac null neu khong phai chu de du lich/khach san. Ngay thang: nhan
     "20/12", "20-12", "ngay 20 thang 12", "tu 20/12 den 22/12". Mac dinh:
     co so dem ma khong co ngay -> nhan phong = hom nay + 7 ngay.
     Khong co ngay/nguoi van hien nut — hotelAI.html co san o nhap ngay/so nguoi. */
  const AI_TRIP_CITIES = [
    ['Đà Lạt', ['da lat', 'dalat']], ['Vũng Tàu', ['vung tau']], ['Nha Trang', ['nha trang']],
    ['Đà Nẵng', ['da nang']], ['Hội An', ['hoi an']], ['Huế', ['hue']], ['Hà Nội', ['ha noi']],
    ['TP.HCM', ['tp hcm', 'tphcm', 'sai gon', 'ho chi minh']], ['Phú Quốc', ['phu quoc']],
    ['Sa Pa', ['sa pa', 'sapa']], ['Hạ Long', ['ha long']], ['Quy Nhơn', ['quy nhon']],
    ['Phan Thiết', ['phan thiet']], ['Mũi Né', ['mui ne']], ['Cần Thơ', ['can tho']],
    ['Buôn Ma Thuột', ['buon ma thuot', 'dak lak']], ['Côn Đảo', ['con dao']], ['Cát Bà', ['cat ba']],
    ['Tam Đảo', ['tam dao']], ['Mộc Châu', ['moc chau']], ['Hà Giang', ['ha giang']],
    ['Ninh Bình', ['ninh binh']], ['Phong Nha', ['phong nha', 'quang binh']], ['Hồ Tràm', ['ho tram']],
    ['Long Hải', ['long hai']], ['Bảo Lộc', ['bao loc']], ['Pleiku', ['pleiku']], ['Lý Sơn', ['ly son']],
  ];
  function aiTripDate(d, m, y){
    const yy = y || new Date().getFullYear();
    const dt = new Date(Date.UTC(yy, m - 1, d)); // UTC de toISOString khong lech ngay theo mui gio may
    if (isNaN(dt) || dt.getUTCDate() !== d || dt.getUTCMonth() !== m - 1) return null;
    const todayUTC = new Date().toISOString().slice(0, 10);
    if (dt.toISOString().slice(0, 10) < todayUTC) dt.setUTCFullYear(yy + 1); // ngay da qua -> nam sau
    return dt.toISOString().slice(0, 10);
  }
  function aiExtractTrip(text, fallbackCity){
    try{
      const raw = String(text || '').trim();
      if (!raw) return null;
      const n = aiNormName(raw);
      if (n.indexOf('toi da chon khach san') === 0) return null; // tra ve tu hotelAI.html -> khong hien nut lai
      let isTrip = /khach san|dat phong|dat khach san|du lich|di choi|chuyen di|lap ke hoach|lich trinh|nghi duong|nghi mat|di bien|tham quan|di nghi|ngan sach|tien phong/.test(n);
      if (!isTrip){
        // "Di Da Lat 2 dem" (co thanh pho + so dem/ngay) cung la chuyen di.
        let c0 = null;
        for (const [name, keys] of AI_TRIP_CITIES){ if (keys.some(k => n.indexOf(k) !== -1)){ c0 = name; break; } }
        if (c0 && /(\d+)\s*(dem|ngay)/.test(n)) isTrip = true;
        // "Di Nha Trang choi" / "du dinh di Nha Trang choi": "di" va "choi" bi
        // ten thanh pho chen giua nen regex "di choi" lien nhau khong khop.
        // Thanh pho + "choi" / "du dinh" cung la chuyen di.
        if (c0 && /(choi|du dinh|du lich|chuyen di)/.test(n)) isTrip = true;
      }
      if (!isTrip && fallbackCity){
        // Dang trong luong lap ke hoach: cau chi noi so ngay/so nguoi
        // ("3 ngay 2 dem, 14 nguoi") van la chuyen di do.
        if (/(\d+)\s*(dem|ngay|nguoi)/.test(n)) isTrip = true;
      }
      if (!isTrip) return null;
      let city = null;
      for (const [name, keys] of AI_TRIP_CITIES){
        if (keys.some(k => n.indexOf(k) !== -1)){ city = name; break; }
      }
      // Nho thanh pho: cau sau chi noi so ngay/so nguoi ("3 ngay 2 dem, 14 nguoi")
      // khong nhac ten thanh pho van la chuyen di do — dung lai thanh pho da nho.
      if (!city) city = fallbackCity || null;
      if (!city) return null;
      let checkin = null, checkout = null, nights = null, adults = null;
      // Ngay kieu 20/12 phai doc tren text GOC (aiNormName xoa dau "/" thanh khoang trang).
      const range = raw.match(/từ\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s+(?:đến|tới)\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i)
        || raw.match(/tu\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s+(?:den|toi)\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i);
      const dmy = (a, b, y) => aiTripDate(parseInt(a), parseInt(b), y ? (y.length === 2 ? 2000 + parseInt(y) : parseInt(y)) : null);
      if (range){
        checkin = dmy(range[1], range[2], range[3]);
        checkout = dmy(range[4], range[5], range[6]);
      } else {
        const singles = [...raw.matchAll(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g)];
        if (singles.length >= 2){ checkin = dmy(singles[0][1], singles[0][2], singles[0][3]); checkout = dmy(singles[1][1], singles[1][2], singles[1][3]); }
        else if (singles.length === 1){ checkin = dmy(singles[0][1], singles[0][2], singles[0][3]); }
        else {
          const vnd = n.match(/ngay\s+(\d{1,2})\s+thang\s+(\d{1,2})/);
          if (vnd) checkin = aiTripDate(parseInt(vnd[1]), parseInt(vnd[2]));
        }
      }
      const dem = n.match(/(\d+)\s*dem/);
      if (dem) nights = parseInt(dem[1]);
      else { const day = n.match(/(\d+)\s*ngay/); if (day && parseInt(day[1]) > 1) nights = parseInt(day[1]) - 1; }
      if (checkin && !checkout && nights) { const d = new Date(checkin + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + nights); checkout = d.toISOString().slice(0, 10); }
      if (checkin && checkout && !nights){
        const diff = Math.round((new Date(checkout + 'T00:00:00Z') - new Date(checkin + 'T00:00:00Z')) / 86400000);
        if (diff > 0) nights = diff;
      }
      if (!checkin && nights){ const d = new Date(Date.now() + 7 * 86400000); checkin = d.toISOString().slice(0, 10); const d2 = new Date(checkin + 'T00:00:00Z'); d2.setUTCDate(d2.getUTCDate() + nights); checkout = d2.toISOString().slice(0, 10); }
      const ppl = n.match(/(\d+)\s*nguoi/);
      if (ppl) adults = parseInt(ppl[1]);
      if (!adults){ const vc = n.match(/(\d+)\s*vo chong/); if (vc) adults = parseInt(vc[1]); }
      // Tre em: "2 tre em / 2 be / 2 con". Neu cau co "gom / bao gom / trong
      // do" thi so "N nguoi" la tong so, tru tre em ra de ra so nguoi lon.
      let children = null;
      const ch = n.match(/(\d+)\s*(tre em|tre con|em be|con nho|be|con)\b/);
      if (ch) children = parseInt(ch[1]);
      if (children && adults && adults > children && /(gom|trong do)/.test(n)) adults = adults - children;
      // Tien: doc tren text GOC (aiNormName xoa dau phay -> "2,5" thanh "2 5").
      // Don vi dung (?![a-zà-ỹ]) thay cho \b: "tr" trong "2 trẻ em" khong
      // phai tien, va "tỷ" ket thuc bang ky tu khong phai ASCII nen \b that bai.
      const amtRe = /(\d+(?:[.,]\d+)?)\s*(tỷ|ty|triệu|trieu|tr|nghìn|nghin|k)(?![a-zà-ỹ])/i;
      const amt = (t) => {
        const m = String(t || '').match(amtRe);
        if (!m) return null;
        const v = parseFloat(m[1].replace(',', '.'));
        const u = m[2].toLowerCase();
        return Math.round(v * ((u === 'tỷ' || u === 'ty') ? 1e9 : (u === 'triệu' || u === 'trieu' || u === 'tr') ? 1e6 : 1e3));
      };
      const amtD = (t) => { const dd = String(t || '').match(/(\d[\d.]{5,})\s*đ/); return dd ? (parseInt(dd[1].replace(/\./g, ''), 10) || null) : null; };
      let tripBudget = null, hotelBudget = null;
      const hb = raw.match(/(khách sạn|khach san|tiền phòng|tien phong|đặt phòng|dat phong).{0,30}?(\d+(?:[.,]\d+)?)\s*(tỷ|ty|triệu|trieu|tr|nghìn|nghin|k)(?![a-zà-ỹ])/i)
        || raw.match(/(\d+(?:[.,]\d+)?)\s*(tỷ|ty|triệu|trieu|tr|nghìn|nghin|k)(?![a-zà-ỹ]).{0,20}?(khách sạn|khach san|tiền phòng|tien phong)/i);
      if (hb) hotelBudget = amt(hb[0]);
      if (!hotelBudget){ const hbd = raw.match(/(khách sạn|khach san|tiền phòng|tien phong|đặt phòng|dat phong).{0,30}?(\d[\d.]{5,})\s*đ/i); if (hbd) hotelBudget = amtD(hbd[0]); }
      const tb = raw.match(/(ngân sách|ngan sach|tổng|tong|dự kiến|du kien|budget|chi phí|chi phi|đi chơi|di choi|chuyến đi|chuyen di).{0,30}?(\d+(?:[.,]\d+)?)\s*(tỷ|ty|triệu|trieu|tr|nghìn|nghin|k)(?![a-zà-ỹ])/i);
      if (tb) tripBudget = amt(tb[0]);
      if (!tripBudget && !hotelBudget){
        const any = raw.match(amtRe);
        if (any) tripBudget = amt(any[0]);
        else tripBudget = amtD(raw);
      }
      const missing = [];
      if (!checkin || !checkout) missing.push('ngày đi');
      if (!nights) missing.push('số đêm');
      if (!adults) missing.push('số người');
      return { city, checkin, checkout, nights, adults, children, tripBudget, hotelBudget, missing };
    }catch(e){ return null; }
  }
  function aiShowHotelButton(trip){
    try{
      const list = aiEl('aiChatList');
      if (!list || !trip || !trip.city) return;
      const div = document.createElement('div');
      div.className = 'ai-msg ai';
      const sub = (trip.checkin && trip.checkout)
        ? trip.checkin + ' → ' + trip.checkout + (trip.nights ? ' · ' + trip.nights + ' đêm' : '') + (trip.adults ? ' · ' + trip.adults + ' người' : '')
        : 'Bấm vô để chọn ngày, số người và khách sạn trong trang chọn.';
      div.innerHTML = '<div style="font-size:13px;color:#94a3b8;margin-bottom:6px">Đã có kế hoạch rồi — giờ chọn chỗ ở nhé:</div>';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '🏨 Chọn khách sạn ở ' + trip.city;
      btn.style.cssText = 'width:100%;padding:13px;border:none;border-radius:12px;background:#16a34a;color:#fff;font-size:16px;font-weight:800;cursor:pointer';
      btn.addEventListener('click', () => {
        try{
          const v = aiTripFormSave();
          window.openHotelFrame({ city: v.city || trip.city, checkin: v.checkin || trip.checkin, checkout: v.checkout || trip.checkout, adults: v.adults || trip.adults, children: v.children, hotelBudget: v.hotelBudget });
        }catch(e){}
      });
      div.appendChild(btn);
      const s = document.createElement('div');
      s.style.cssText = 'font-size:12px;color:#94a3b8;margin-top:6px';
      s.textContent = sub;
      div.appendChild(s);
      list.appendChild(div);
      list.scrollTop = list.scrollHeight;
    }catch(e){}
  }
  /* [Trip form 2026-12-01] Thong tin chuyen di: tu cau hoi (aiExtractTrip)
     + khung nhap tay trong bang AI. Du lieu dung cho AI lap ke hoach va mo
     hotelAI.html (gui toan bo sang do, loc theo tien khach san). */
  let aiTripData = null;
  let aiLastPlanText = ''; // bai tra loi lap ke hoach gan nhat (de nut Luu lich trinh luu kem)
  function aiTripMoneyFmt(n){ return new Intl.NumberFormat('vi-VN').format(n) + 'đ'; }
  // Dinh dang so tien trong o nhap: 8000000 -> "8.000.000" (khong co "đ").
  // aiTripFormValues() da boc tach so (bo dau cham) nen doc lai van dung.
  function aiMoneyInputFmt(n){
    if (n == null || n === '') return '';
    const x = parseInt(String(n).replace(/[^\d]/g, ''), 10);
    if (isNaN(x)) return '';
    return new Intl.NumberFormat('vi-VN').format(x);
  }
  function aiMoneyInputBind(el){
    if (!el) return;
    el.addEventListener('input', () => {
      try{
        const raw = el.value.replace(/[^\d]/g, '');
        if (!raw){ el.value = ''; return; }
        el.value = new Intl.NumberFormat('vi-VN').format(parseInt(raw, 10));
      }catch(e){}
    });
  }
  function aiTripDataLine(){
    if (!aiTripData) return '';
    const p = [];
    if (aiTripData.city) p.push(aiTripData.city);
    if (aiTripData.checkin && aiTripData.checkout) p.push('ngày đi ' + aiTripDateVn(aiTripData.checkin) + ', về ' + aiTripDateVn(aiTripData.checkout));
    else if (aiTripData.checkin) p.push('ngày đi ' + aiTripDateVn(aiTripData.checkin));
    if (aiTripData.nights) p.push(aiTripData.nights + ' đêm');
    if (aiTripData.adults) p.push(aiTripData.adults + ' người lớn' + (aiTripData.children ? ' + ' + aiTripData.children + ' trẻ em' : ''));
    else if (aiTripData.children) p.push(aiTripData.children + ' trẻ em');
    if (aiTripData.departFrom) p.push('xuất phát từ ' + aiTripData.departFrom);
    if (aiTripData.hotelArea) p.push('muốn ở khu ' + aiTripData.hotelArea);
    if (aiTripData.tripBudget) p.push('ngân sách đi chơi ' + aiTripMoneyFmt(aiTripData.tripBudget));
    if (aiTripData.hotelBudget) p.push('tiền khách sạn ' + aiTripMoneyFmt(aiTripData.hotelBudget) + ' (tổng cả kỳ nghỉ)');
    return p.length ? 'Thông tin chuyến đi (user đã cho): ' + p.join(', ') + '. Lập kế hoạch trong ngân sách này.' : '';
  }
  function aiTripDateVn(iso){
    try{ const a = String(iso).split('-'); if (a.length === 3) return a[2] + '/' + a[1] + '/' + a[0]; return String(iso); }catch(e){ return String(iso || ''); }
  }
  function aiTripFormValues(){
    const g = id => { const el = document.getElementById(id); return el ? el.value : ''; };
    const num = v => { const x = parseInt(String(v).replace(/[^\d]/g, ''), 10); return isNaN(x) ? null : x; };
    return {
      city: (g('aiTripCity') || '').trim() || null,
      nights: num(g('aiTripNights')),
      adults: num(g('aiTripAdults')),
      children: num(g('aiTripChildren')),
      tripBudget: num(g('aiTripBudget')),
      hotelBudget: num(g('aiTripHotelBudget')),
      checkin: (g('aiTripCheckin') || '').trim() || null,
      checkout: (g('aiTripCheckout') || '').trim() || null,
      departFrom: (g('aiTripDepart') || '').trim() || null,
      hotelArea: (g('aiTripArea') || '').trim() || null
    };
  }
  function aiTripFormSave(){
    const v = aiTripFormValues();
    aiTripData = Object.assign({}, aiTripData || {}, v);
    return aiTripData;
  }
  function aiShowTripForm(trip){
    try{
      const list = aiEl('aiChatList');
      if (!list || !trip || !trip.city) return;
      aiTripData = aiTripData || {};
      ['city', 'checkin', 'checkout', 'nights', 'adults', 'children', 'tripBudget', 'hotelBudget', 'departFrom', 'hotelArea'].forEach(k => { if (trip[k] != null) aiTripData[k] = trip[k]; });
      let div = document.getElementById('aiTripFormBox');
      if (div){ // da hien roi -> chi cap nhat gia tri moi, khong them khung moi
        const set = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = (id === 'aiTripBudget' || id === 'aiTripHotelBudget') ? aiMoneyInputFmt(v) : v; };
        set('aiTripCity', aiTripData.city); set('aiTripNights', aiTripData.nights);
        set('aiTripAdults', aiTripData.adults); set('aiTripChildren', aiTripData.children);
        set('aiTripBudget', aiTripData.tripBudget); set('aiTripHotelBudget', aiTripData.hotelBudget);
        set('aiTripCheckin', aiTripData.checkin); set('aiTripCheckout', aiTripData.checkout);
        set('aiTripDepart', aiTripData.departFrom); set('aiTripArea', aiTripData.hotelArea);
        return;
      }
      div = document.createElement('div');
      div.className = 'ai-msg ai';
      div.id = 'aiTripFormBox';
      const inp = 'width:100%;padding:9px 10px;border:1px solid var(--border);border-radius:8px;background:var(--bg);color:var(--text);font-size:14px;margin-top:3px';
      const lab = 'font-size:12px;color:var(--text-muted)';
      div.innerHTML =
        '<div style="font-size:13px;font-weight:800;margin-bottom:8px">🧳 Thông tin chuyến đi</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' +
        '<label style="' + lab + '">Điểm đến<input id="aiTripCity" style="' + inp + '" value=""></label>' +
        '<label style="' + lab + '">Số đêm<input id="aiTripNights" type="number" min="1" max="30" style="' + inp + '" value=""></label>' +
        '<label style="' + lab + '">Ngày đi<input id="aiTripCheckin" type="date" style="' + inp + '" value=""></label>' +
        '<label style="' + lab + '">Ngày về<input id="aiTripCheckout" type="date" style="' + inp + '" value=""></label>' +
        '<label style="' + lab + '">Người lớn<input id="aiTripAdults" type="number" min="1" max="30" style="' + inp + '" value=""></label>' +
        '<label style="' + lab + '">Trẻ em<input id="aiTripChildren" type="number" min="0" max="10" style="' + inp + '" value=""></label>' +
        '<label style="' + lab + ';grid-column:1/-1">Điểm xuất phát<input id="aiTripDepart" placeholder="VD: Long Bình, Đồng Nai" style="' + inp + '" value=""></label>' +
        '<label style="' + lab + ';grid-column:1/-1">Khu vực khách sạn muốn ở<input id="aiTripArea" placeholder="VD: trung tâm Trần Phú, gần biển..." style="' + inp + '" value=""></label>' +
        '<label style="' + lab + '">Tổng tiền đi chơi (đ)<input id="aiTripBudget" inputmode="numeric" placeholder="VD: 20.000.000" style="' + inp + '" value=""></label>' +
        '<label style="' + lab + '">Tiền đặt khách sạn (đ)<input id="aiTripHotelBudget" inputmode="numeric" placeholder="VD: 8.000.000" style="' + inp + '" value=""></label>' +
        '</div>' +
        '<button id="aiTripSendBtn" type="button" style="width:100%;margin-top:10px;padding:12px;border:none;border-radius:12px;background:#7c3aed;color:#fff;font-size:15px;font-weight:800;cursor:pointer">📩 Gửi cho AI</button>' +
        '<button id="aiTripHotelBtn" type="button" style="width:100%;margin-top:8px;padding:12px;border:none;border-radius:12px;background:#16a34a;color:#fff;font-size:15px;font-weight:800;cursor:pointer">🏨 Tìm khách sạn</button>' +
        '<div style="font-size:12px;color:var(--text-muted);margin-top:6px">Nhập xong bấm Gửi cho AI để trả lời các câu hỏi, hoặc Tìm khách sạn để chọn chỗ ở.</div>';
      const set = (id, v) => { const el = div.querySelector('#' + id); if (el && v != null) el.value = (id === 'aiTripBudget' || id === 'aiTripHotelBudget') ? aiMoneyInputFmt(v) : v; };
      set('aiTripCity', aiTripData.city); set('aiTripNights', aiTripData.nights);
      set('aiTripAdults', aiTripData.adults); set('aiTripChildren', aiTripData.children);
      set('aiTripBudget', aiTripData.tripBudget); set('aiTripHotelBudget', aiTripData.hotelBudget);
      set('aiTripCheckin', aiTripData.checkin); set('aiTripCheckout', aiTripData.checkout);
      set('aiTripDepart', aiTripData.departFrom); set('aiTripArea', aiTripData.hotelArea);
      div.querySelector('#aiTripHotelBtn').addEventListener('click', () => {
        try{
          const v = aiTripFormSave();
          window.openHotelFrame({ city: v.city || aiTripData.city, checkin: v.checkin, checkout: v.checkout, adults: v.adults, children: v.children, hotelBudget: v.hotelBudget });
        }catch(e){}
      });
      div.querySelector('#aiTripSendBtn').addEventListener('click', () => {
        try{ aiSendTripFormToAI(); }catch(e){}
      });
      ['aiTripCity', 'aiTripNights', 'aiTripAdults', 'aiTripChildren', 'aiTripBudget', 'aiTripHotelBudget', 'aiTripCheckin', 'aiTripCheckout', 'aiTripDepart', 'aiTripArea'].forEach(id => {
        const el = div.querySelector('#' + id);
        if (el) el.addEventListener('change', () => { try{ aiTripFormSave(); }catch(e){} });
      });
      // O tien tu dinh dang 8.000.000 khi go (doc lai van dung nho num() boc tach so).
      try{ aiMoneyInputBind(div.querySelector('#aiTripBudget')); aiMoneyInputBind(div.querySelector('#aiTripHotelBudget')); }catch(e){}
      list.appendChild(div);
      list.scrollTop = list.scrollHeight;
    }catch(e){}
  }
  /* [Form tra loi AI 2026-12-02] Gom toan bo o nhap trong form chuyen di thanh
     1 tin nhan gui cho AI, de user khoi go tay tung cau tra loi. */
  function aiSendTripFormToAI(){
    try{
      const v = aiTripFormSave();
      const p = [];
      if (v.city) p.push('đi ' + v.city);
      if (v.checkin) p.push('ngày đi ' + aiTripDateVn(v.checkin) + (v.checkout ? ', về ' + aiTripDateVn(v.checkout) : ''));
      if (v.nights) p.push(v.nights + ' đêm');
      if (v.adults) p.push(v.adults + ' người lớn' + (v.children ? ' + ' + v.children + ' trẻ em' : ''));
      else if (v.children) p.push(v.children + ' trẻ em');
      if (v.departFrom) p.push('xuất phát từ ' + v.departFrom);
      if (v.hotelArea) p.push('muốn ở khu ' + v.hotelArea);
      if (v.tripBudget) p.push('tổng tiền đi chơi ' + aiTripMoneyFmt(v.tripBudget));
      if (v.hotelBudget) p.push('tiền khách sạn ' + aiTripMoneyFmt(v.hotelBudget));
      if (!p.length){ aiAddMsg('ai', 'Bạn nhập ít nhất 1 ô trong form rồi bấm Gửi cho AI nhé.'); return; }
      const msg = 'Thông tin chuyến đi của tôi: ' + p.join(', ') + '.';
      const inp = aiEl('aiInput');
      if (inp) inp.value = msg;
      aiSendFromInput();
    }catch(e){}
  }
  /* [Luu lich trinh 2026-12-02, v126] Nut "Luu lich trinh" KHONG nam trong
     form chuyen di nua — no hien ngay duoi tin AI co marker <!--SAVE_TRIP-->
     (AI tu hieu lich trinh da day du). Bam thi luu bai ke hoach moi nhat +
     thong tin chuyen di. Luu vao tai khoan (Firestore users/{uid}/savedTrips,
     dong bo lien may, xem lai o muc "Chuyen di da luu" trong trang ca nhan).
     Chua dang nhap thi luu tam vao localStorage drivekit_saved_trips tren may. */
  async function aiSaveTrip(){
    try{
      const v = aiTripFormSave();
      if (!v.city){ showCustomToast('Chưa có điểm đến để lưu. Nhập điểm đến trong form rồi bấm Lưu lịch trình.', 'error'); return; }
      let hotelName = '';
      try{ const h = JSON.parse(localStorage.getItem('drivekit_selected_hotel') || 'null'); if (h && h.name) hotelName = h.name; }catch(e){}
      // Bai ke hoach: uu tien bai tra loi 'plan' gan nhat, neu khong co thi
      // lay tin AI cuoi cung trong doan chat.
      let planText = (aiLastPlanText || '').trim();
      if (!planText){
        try{
          const lastAi = [...aiChatLog].reverse().find(m => m.role === 'assistant');
          if (lastAi) planText = String(lastAi.content || '').trim();
        }catch(e){}
      }
      const name = v.city + (v.checkin ? ' • ' + aiTripDateVn(v.checkin) : '') + (v.checkout ? ' – ' + aiTripDateVn(v.checkout) : '');
      const trip = {
        name, city: v.city, checkin: v.checkin || null, checkout: v.checkout || null,
        nights: v.nights || null, adults: v.adults || null, children: v.children || null,
        departFrom: v.departFrom || null, hotelArea: v.hotelArea || null, hotelName: hotelName || null,
        tripBudget: v.tripBudget || null, hotelBudget: v.hotelBudget || null,
        planText: planText ? planText.slice(0, 8000) : null,
        // [v140] Neu chuyen nay da luu len Calendar thi giu lai ID su kien
        // de sau nay xoa duoc tren Calendar.
        gcalEventIds: (aiTripData && Array.isArray(aiTripData.gcalEventIds) && aiTripData.gcalEventIds.length) ? aiTripData.gcalEventIds : null,
        timestamp: Date.now()
      };
      if (typeof currentUser !== 'undefined' && currentUser && typeof addDoc === 'function' && typeof collection === 'function' && typeof fsdb !== 'undefined' && fsdb){
        await addDoc(collection(fsdb, `users/${currentUser.uid}/savedTrips`), trip);
        showCustomToast('Đã lưu lịch trình "' + name + '" vào tài khoản.', 'success');
      } else {
        const arr = JSON.parse(localStorage.getItem('drivekit_saved_trips') || '[]');
        arr.unshift(trip);
        localStorage.setItem('drivekit_saved_trips', JSON.stringify(arr.slice(0, 50)));
        showCustomToast('Đã lưu lịch trình "' + name + '" trên máy này (đăng nhập để đồng bộ).', 'success');
      }
    }catch(e){
      try{ showCustomToast('Lưu lịch trình không được, thử lại nhé.', 'error'); }catch(_){}
    }
  }
  /* [Luu lich trinh v126] Nut "Luu lich trinh" hien ngay duoi tin AI co
     marker <!--SAVE_TRIP--> — AI tu hieu lich trinh da day du nen them
     marker, app boc marker ra roi hien nut. Bam nut thi goi aiSaveTrip()
     (luu bai ke hoach moi nhat + thong tin chuyen di). */
  function aiShowSaveTripButton(msgDiv){
    try{
      const list = aiEl('aiChatList');
      if (!list) return;
      const wrap = document.createElement('div');
      wrap.className = 'ai-save-trip-wrap';
      wrap.style.cssText = 'margin:6px 0 10px 0; display:flex; flex-direction:column; gap:8px;';
      wrap.innerHTML = '<button type="button" data-act="save" style="width:100%;padding:12px;border:none;border-radius:12px;background:#2563eb;color:#fff;font-size:15px;font-weight:800;cursor:pointer">💾 Lưu lịch trình</button>'
        + '<button type="button" data-act="gcal" style="width:100%;padding:12px;border:none;border-radius:12px;background:#0d9488;color:#fff;font-size:15px;font-weight:800;cursor:pointer">📅 Lưu lên Google Calendar</button>'
        + '<button type="button" data-act="ics" style="width:100%;padding:12px;border:none;border-radius:12px;background:#7c3aed;color:#fff;font-size:15px;font-weight:800;cursor:pointer">⬇️ Tải file lịch (.ics)</button>';
      const btnSave = wrap.querySelector('[data-act="save"]');
      const btnGcal = wrap.querySelector('[data-act="gcal"]');
      const btnIcs = wrap.querySelector('[data-act="ics"]');
      if (btnSave) btnSave.addEventListener('click', () => { try{ aiSaveTrip(); }catch(e){} });
      if (btnGcal) btnGcal.addEventListener('click', () => { try{ aiSaveTripToGCal(); }catch(e){} });
      if (btnIcs) btnIcs.addEventListener('click', () => { try{ aiDownloadTripIcs(); }catch(e){} });
      if (msgDiv && msgDiv.parentNode === list) list.insertBefore(wrap, msgDiv.nextSibling);
      else list.appendChild(wrap);
      list.scrollTop = list.scrollHeight;
    }catch(e){}
  }
  // [v135] Dung chung trip (form + aiTripData + bai ke hoach) cho: luu
  // Calendar (nut tay + tu dong), tai file .ics, mo popup noidung tu dong.
  // aiTripFormSave() da gop form vao aiTripData roi tra ve aiTripData.
  function aiBuildTripFromForm(){
    try{
      const v = aiTripFormSave() || {};
      if (!v.city) return null;
      let hotelName = '';
      try{ const h = JSON.parse(localStorage.getItem('drivekit_selected_hotel') || 'null'); if (h && h.name) hotelName = h.name; }catch(e){}
      let planText = (aiLastPlanText || '').trim();
      if (!planText){
        try{
          const lastAi = [...aiChatLog].reverse().find(m => m.role === 'assistant');
          if (lastAi) planText = String(lastAi.content || '').trim();
        }catch(e){}
      }
      const name = v.city + (v.checkin ? ' • ' + aiTripDateVn(v.checkin) : '') + (v.checkout ? ' – ' + aiTripDateVn(v.checkout) : '');
      return {
        name, city: v.city, checkin: v.checkin || null, checkout: v.checkout || null,
        nights: v.nights || null, adults: v.adults || null, children: v.children || null,
        departFrom: v.departFrom || null, hotelArea: v.hotelArea || null, hotelName: hotelName || null,
        tripBudget: v.tripBudget || null, hotelBudget: v.hotelBudget || null,
        planText: planText ? planText.slice(0, 8000) : null,
        timestamp: Date.now()
      };
    }catch(e){ return null; }
  }
  // [v134] Luu lich trinh hien tai len Google Calendar (dung chung
  // gcalSaveTrip o top-level; trip lay tu form + bai ke hoach nhu aiSaveTrip).
  async function aiSaveTripToGCal(){
    try{
      const trip = aiBuildTripFromForm();
      if (!trip){ showCustomToast('Chưa có điểm đến để lưu lên Calendar. Nhập điểm đến trong form trước nhé.', 'error'); return; }
      const ids = await gcalSaveTrip(trip);
      // [v140] Giu ID su kien tren aiTripData de khi bam "Luu lich trinh"
      // thi aiSaveTrip() luu kem ID vao chuyen da luu.
      if (ids && ids.length){ try{ if (aiTripData) aiTripData.gcalEventIds = ids; }catch(e){} }
    }catch(e){
      try{ showCustomToast('Lưu lên Google Calendar không được, thử lại nhé.', 'error'); }catch(_){}
    }
  }
  // [v135] Tai lich trinh hien tai dang file .ics (dung chung
  // downloadTripIcs o top-level; khong can dang nhap Google).
  function aiDownloadTripIcs(){
    try{
      const trip = aiBuildTripFromForm();
      if (!trip){ showCustomToast('Chưa có điểm đến để tải file lịch. Nhập điểm đến trong form trước nhé.', 'error'); return; }
      downloadTripIcs(trip);
    }catch(e){
      try{ showCustomToast('Tải file lịch không được, thử lại nhé.', 'error'); }catch(_){}
    }
  }
  // Tim diem den (chi tim, khong chi duong) — tach tu aiDoNavigate de luong
  // moi (hoi xe truoc) dung chung: POI cong dong truoc, roi apiSearch
  // (TomTom) khong bias GPS, cham diem ten khop. Tra hit {lat,lng,name} hoac null.
  async function aiFindNavHit(destName){
    let lat = null, lng = null;
    try{
      if (typeof lastUserPos !== 'undefined' && lastUserPos && lastUserPos.lat){ lat = lastUserPos.lat; lng = lastUserPos.lng; }
    }catch(e){}
    // Ten trong ngoac thuong moi la ten that cua dia diem (vd "kinh thanh
    // hue(Dai noi)" — TomTom khong co "Kinh thanh Hue" nhung co "Dai Noi"),
    // nen thu ten trong ngoac truoc, roi moi thu ca cum, roi thu cum bo ngoac.
    const candidates = [];
    try{
      const aliasTarget = AI_DEST_ALIASES[aiNormName(destName)];
      if (aliasTarget) candidates.push(aliasTarget);
    }catch(e){}
    try{
      const m = destName.match(/\(([^)]+)\)/);
      if (m && m[1].trim().length >= 2) candidates.push(m[1].trim());
    }catch(e){}
    candidates.push(destName);
    const noParen = destName.replace(/\([^)]*\)/g, '').trim();
    if (noParen && noParen !== destName) candidates.push(noParen);
    // CHON DUNG DIA DIEM, KHONG LAY BUAC KET QUA DAU TIEN:
    // Tim KHONG bias GPS truoc, cham diem ten khop — ten khop chinh xac
    // thang (vd "Dai Noi" -> Dai Noi o Hue, khong phai quan "Bun Bo Hue
    // Dai Noi" o Sai Gon ma bias GPS day len dau). Chi khi khong co ten
    // khop moi dung bias GPS lay ket qua dau tien.
    let hit = null, bestScore = -1;
    const scoreHit = (h, candNorm) => {
      const n = aiNormName(h.name);
      if (n === candNorm) return 100;
      if (n.indexOf(candNorm) === 0) return 80;
      if (n.indexOf(candNorm) !== -1) return 60;
      return 10;
    };
    // POI CONG DONG TRUOC: app da tai community_pois tu Firestore vao
    // allCommunityPois (o tim kiem hien muc "Dia diem cong dong"), nhung
    // aiDoNavigate truoc day chi goi apiSearch (TomTom) nen POI user tu
    // them khong bao gio duoc tim thay. Uu tien POI cong dong khop ten.
    try{
      const list = (typeof allCommunityPois !== 'undefined' && allCommunityPois) || [];
      for (const cand of [...new Set(candidates)]){
        const cn = aiNormName(cand);
        for (const p of list){
          if (!p || !p.name || typeof p.lat !== 'number' || typeof p.lng !== 'number') continue;
          const s = scoreHit({ name: p.name }, cn);
          // Chi nhan neu ten co lien quan (diem >= 60: khop chuoi con tro
          // len); diem 10 la khong lien quan gi — khong de POI ngau nhien
          // cuop query khong lien quan.
          if (s >= 60 && s > bestScore){ bestScore = s; hit = { lat: p.lat, lng: p.lng, name: p.name }; }
        }
        if (bestScore >= 80) break;
      }
    }catch(e){}
    for (const cand of [...new Set(candidates)]){
      if (bestScore >= 80) break;
      try{
        const r = await apiSearch(cand);
        const results = (r && r.results) || [];
        const cn = aiNormName(cand);
        for (const h of results){
          if (!h || !h.lat || !h.lng) continue;
          const s = scoreHit(h, cn);
          // Chi nhan neu ten co lien quan (diem >= 60) — diem 10 la khong
          // lien quan gi, khong de POI ngau nhien cuop query (vd "Pho di bo
          // Nguyen Hue" -> quan "Bun Bo Hue Ngu Uyen" diem 10).
          if (s >= 60 && s > bestScore){ bestScore = s; hit = h; }
        }
        if (bestScore >= 80) break;
      }catch(e){}
    }
    if (!hit){
      try{
        const r = await apiSearch(destName, lat, lng);
        const results = (r && r.results) || [];
        const cn = aiNormName(destName);
        for (const h of results){
          if (!h || !h.lat || !h.lng) continue;
          const s = scoreHit(h, cn);
          if (s >= 60 && s > bestScore){ bestScore = s; hit = h; }
        }
      }catch(e){}
    }
    // TomTom chi tra POI (idxSet=POI) nen khong co ten duong (vd "Pho di bo
    // Nguyen Hue" chi tra quan bun bo). Du phong: Nominatim (OpenStreetMap,
    // mien phi, khong key) tra ca duong/pho. Chi goi khi TomTom khong ra.
    if (!hit){
      try{
        const nh = await aiSearchNominatim(destName);
        if (nh){ hit = nh; bestScore = 70; }
      }catch(e){}
    }
    if (hit) hit._score = bestScore;
    return hit;
  }

  // Tim dia diem/duong bang Nominatim (OpenStreetMap, mien phi, khong key).
  // Dung lam du phong khi TomTom khong tra ra (vd ten duong). Timeout 5s.
  // Chi nhan neu ten tra ve co lien quan toi query (khop chuoi con tro len).
  async function aiSearchNominatim(query){
    try{
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      try{
        const url = 'https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(query) + '&format=json&addressdetails=1&limit=3&countrycodes=vn';
        const r = await fetch(url, { signal: ctrl.signal, headers: { 'Accept': 'application/json' } });
        if (!r.ok) return null;
        const arr = await r.json().catch(() => null);
        if (!Array.isArray(arr) || !arr.length) return null;
        const qn = aiNormName(query);
        for (const item of arr){
          const la = parseFloat(item.lat), lo = parseFloat(item.lon);
          if (isNaN(la) || isNaN(lo)) continue;
          const disp = String(item.display_name || '');
          const name = (disp.split(',')[0] || query).trim() || query;
          const nn = aiNormName(name);
          if (nn.indexOf(qn) !== -1 || qn.indexOf(nn) !== -1) return { lat: la, lng: lo, name };
        }
        return null;
      }finally{ clearTimeout(timer); }
    }catch(e){ return null; }
  }

  // Phan loai diem den bang AI (2026-12-01): AI tu quyet 'cu the' hay
  // 'chung chung', khong can danh sach thanh pho them tay. Tra 'specific' /
  // 'vague' / null (neu AI khong tra loi duoc). 100milionseek de CUOI CUNG
  // (cham nhat): goi truoc bo no ra, chi goi no khi cac nha khac deu loi.
  async function aiClassifyDest(destText){
    const messages = [
      { role: 'system', content: 'Bạn phân loại địa điểm. Trả lời duy nhất 1 từ: CHUNG nếu là tên một tỉnh/thành phố/khu vực rộng (ví dụ: Hà Nội, TP HCM, Đà Nẵng, Đồng Nai), CUTHE nếu là một địa điểm cụ thể (một tòa nhà, một con đường, một quán, một danh lam). Không giải thích.' },
      { role: 'user', content: 'Phân loại địa điểm này: ' + destText }
    ];
    const readVerdict = (reply) => {
      // Bo khoang trang roi doc tu dau (chiu duoc cat ngan: 'cu' -> cu the,
      // 'chung' -> chung chung; chap nhan ca 'cu the'/'specific' neu AI tra loi dai).
      const t = aiNormName(reply || '').replace(/[^a-z]/g, '');
      if (!t) return null;
      if (t.indexOf('chung') === 0 || t.indexOf('general') === 0) return 'vague';
      if (t.indexOf('cuthe') === 0 || t.indexOf('cu') === 0 || t.indexOf('specific') === 0) return 'specific';
      return null;
    };
    try{
      // Lan 1: bo 100milionseek (cham nhat) — Gemini/Groq/GitHub/Cloudflare tra loi nhanh.
      const r1 = await aiCallWorker(messages, ['100milionseek'], { timeoutMs: 20000, maxTokens: 10, temperature: 0 });
      const v1 = readVerdict(r1 && r1.reply);
      if (v1) return v1;
    }catch(e){}
    try{
      // Lan 2 (chi khi lan 1 loi het): 100milionseek o cuoi — chi goi minh no.
      const r2 = await aiCallWorker(messages, ['gemini', 'groq', 'github', 'cloudflare'], { timeoutMs: 60000, maxTokens: 10, temperature: 0 });
      const v2 = readVerdict(r2 && r2.reply);
      if (v2) return v2;
    }catch(e){}
    return null;
  }

  // Hieu y dinh bang AI (2026-12-01): thay cho ghep mau regex cung
  // (aiExtractNavDest) — AI tu doc tin nhan va quyet: muon CHI DUONG toi 1
  // dia diem (tra intent 'nav' + ten dia diem) hay dang HOI/tro chuyen
  // (tra intent 'qa'). Khong can them mau cau tay. Tra null neu AI khong
  // tra loi duoc (khi do dung lai regex cu lam du phong). Test live 2026-12-01:
  // 5/6 dung (1 loi mang), tra JSON tho khong boc code block.
  async function aiUnderstandMsg(userText){
    const messages = [
      { role: 'system', content: 'Bạn phân tích tin nhắn người dùng trong app bản đồ. Chỉ trả đúng 1 dòng JSON thô, không bọc code block, không giải thích. Nếu người dùng muốn CHỈ ĐƯỜNG tới một địa điểm thì intent là "nav" và dest là tên địa điểm đó (chỉ tên chỗ, bỏ hết chữ thừa). Nếu người dùng đang HỎI một câu hỏi hoặc trò chuyện thì intent là "qa" và dest để trống. Ví dụ: "chỉ đường tới Đại Nội" -> {"intent":"nav","dest":"Đại Nội"}. "Nếu tôi đi tới Huế thì phải đi qua bao nhiêu trạm thu phí" -> {"intent":"qa","dest":""}. "thế cho tôi đến phố đi bộ Nguyễn Huệ" -> {"intent":"nav","dest":"Phố đi bộ Nguyễn Huệ"}. "Phố đi bộ Nguyễn Huệ có gì không vui không" -> {"intent":"qa","dest":""}.' },
      { role: 'user', content: userText }
    ];
    const read = (reply) => {
      try{
        const m = String(reply || '').match(/\{[^}]*\}/);
        if (!m) return null;
        const j = JSON.parse(m[0]);
        if (!j || (j.intent !== 'nav' && j.intent !== 'qa')) return null;
        const d = (j.dest || '').toString().trim();
        if (j.intent === 'nav' && d.length >= 2 && d.length <= 50) return { intent: 'nav', dest: d };
        return { intent: 'qa', dest: '' };
      }catch(e){ return null; }
    };
    try{
      // Lan 1: bo 100milionseek (cham nhat) — Gemini/Groq tra loi nhanh.
      const r1 = await aiCallWorker(messages, ['100milionseek'], { timeoutMs: 20000, maxTokens: 100, temperature: 0 });
      const v1 = read(r1 && r1.reply);
      if (v1) return v1;
    }catch(e){}
    try{
      // Lan 2 (chi khi lan 1 loi het): 100milionseek o cuoi — chi goi minh no.
      const r2 = await aiCallWorker(messages, ['gemini', 'groq', 'github', 'cloudflare'], { timeoutMs: 60000, maxTokens: 100, temperature: 0 });
      const v2 = read(r2 && r2.reply);
      if (v2) return v2;
    }catch(e){}
    return null;
  }

  // Phan biet diem den CU THE / CHUNG CHUNG bang AI (2026-12-01):
  // - toa do trong cau -> cu the
  // - AI tu phan loai (aiClassifyDest): 'vague' -> chung chung, 'specific' -> cu the
  // - AI khong tra loi duoc -> du phong: co hit thi cu the (cach cu), khong thi notfound
  // Tim kiem + phan loai chay SONG SONG de khong them thoi gian cho.
  async function aiResolveNavDest(destText){
    const c = (typeof parseCoordsText === 'function') ? parseCoordsText(destText) : null;
    if (c) return { kind: 'coords', dest: { name: 'Tọa độ ' + c.lat.toFixed(5) + ', ' + c.lng.toFixed(5), lat: c.lat, lng: c.lng } };
    const [hit, verdict] = await Promise.all([
      aiFindNavHit(destText).catch(() => null),
      aiClassifyDest(destText).catch(() => null),
    ]);
    if (verdict === 'vague') return { kind: 'vague', cityName: destText };
    if (!hit) return { kind: 'notfound' };
    return { kind: 'specific', dest: { name: hit.name, lat: hit.lat, lng: hit.lng } };
  }

  // Chi duong that (giong cu, dung cho lap ke hoach -> tu noi chi duong):
  // tim hit roi dat lam endPoint, lay GPS start, hien 3 tuyen.
  async function aiDoNavigate(destName){
    const hit = await aiFindNavHit(destName);
    if (!hit) return 'Không tìm thấy "' + destName + '" trên bản đồ. Thử gõ tên khác, ví dụ "Nhà thờ Đức Bà" hoặc "Chợ Bến Thành".';
    try{
      endPoint = { lat: hit.lat, lng: hit.lng, name: hit.name };
      const e1 = document.getElementById('dirInputEnd'); if (e1) e1.value = hit.name;
      const e2 = document.getElementById('topSearchInput'); if (e2) e2.value = hit.name;
      const e3 = document.getElementById('btnClearEnd'); if (e3) e3.classList.remove('hidden');
    }catch(e){}
    const hasStart = await aiEnsureStartPoint();
    if (!hasStart) return 'Đã tìm thấy ' + hit.name + ', nhưng chưa lấy được vị trí của bạn để bắt đầu. Bật GPS rồi nói lại "chỉ đường tới ' + hit.name + '", hoặc chọn điểm đi trong ô Điểm đi.';
    try{ if (typeof openDirections === 'function') openDirections(); }catch(e){}
    try{ closeAiSheet(); }catch(e){}
    try{
      if (typeof window.fetchAndShowRouteOptions === 'function') window.fetchAndShowRouteOptions();
      else if (typeof window.showRoutePreview === 'function') window.showRoutePreview();
    }catch(e){}
    return 'Đã tìm thấy ' + hit.name + ', đang hiện tuyến đường trên bản đồ — bấm Bắt đầu để dẫn đường.';
  }

  // --- LUONG CHI DUONG MOI (2026-12-01): hoi xe (+ tham so) truoc khi chi duong ---
  // Nut chon nhanh trong khung chat AI: bam la gui luon gia tri do nhu tin
  // nhan user (giong go chu), de aiAsk xu ly tiep luong dang doi.
  function aiAddQuickReplies(text, options){
    const list = aiEl('aiChatList');
    if (!list) return null;
    const div = document.createElement('div');
    div.className = 'ai-msg ai';
    div.innerHTML = aiFormatReply(text);
    const wrap = document.createElement('div');
    wrap.className = 'ai-quick-replies';
    options.forEach(o => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ai-quick-btn';
      b.textContent = o.label;
      b.addEventListener('click', () => {
        try{
          wrap.querySelectorAll('.ai-quick-btn').forEach(x => { x.disabled = true; });
          window.aiPickOption(o.value);
        }catch(e){}
      });
      wrap.appendChild(b);
    });
    div.appendChild(wrap);
    list.appendChild(div);
    list.scrollTop = list.scrollHeight;
    return div;
  }
  window.aiPickOption = function(value){
    try{
      const input = aiEl('aiInput');
      if (input) input.value = value;
      aiSendFromInput();
    }catch(e){}
  };

  // Doan loai xe tu cau tra loi (go chu hoac bam nut): tra mode ('driving',
  // 'motorcycle', 'truck', 'bus', 'walking', 'bicycle') hoac null.
  function aiVehicleFromText(text){
    if (aiIsQuestion(text)) return null;
    // "pho di bo" la ten duong (pho di bo Nguyen Hue), khong phai chon xe
    // "di bo" — bo cum nay truoc khi doan, de cau hoi ve pho di bo khong bi
    // hieu nham thanh chon xe di bo.
    const t = aiNormName(text).replace(/pho di bo/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return null;
    if (t.indexOf('o to') !== -1 || t.indexOf('oto') !== -1 || t.indexOf('xe hoi') !== -1 || t.indexOf('car') !== -1) return 'driving';
    if (t.indexOf('xe may') !== -1 || t.indexOf('xemay') !== -1) return 'motorcycle';
    if (t.indexOf('xe tai') !== -1) return 'truck';
    if (t.indexOf('xe buyt') !== -1 || t.indexOf('bus') !== -1) return 'bus';
    if (t.indexOf('di bo') !== -1) return 'walking';
    if (t.indexOf('xe dap') !== -1) return 'bicycle';
    return null;
  }
  // Doan tham so xe tu cau tra loi: o to -> so cho (3-12); xe tai ->
  // so truc (1-10); xe buyt -> 'regular'/'sleeper'. Tra null neu khong doan duoc.
  function aiVehicleParamFromText(text, vehicleMode){
    const t = aiNormName(text);
    if (!t) return null;
    if (vehicleMode === 'driving'){
      const m = t.match(/(\d{1,2})/);
      if (!m) return null;
      const n = parseInt(m[1], 10);
      if (n >= 3 && n <= 12) return n;
      return null;
    }
    if (vehicleMode === 'truck'){
      const m = t.match(/(\d{1,2})/);
      if (!m) return null;
      const n = parseInt(m[1], 10);
      if (n >= 1 && n <= 10) return n;
      return null;
    }
    if (vehicleMode === 'bus'){
      if (t.indexOf('giuong nam') !== -1 || t.indexOf('giuong') !== -1) return 'sleeper';
      if (t.indexOf('thuong') !== -1) return 'regular';
      return null;
    }
    return null;
  }

  function aiShowVehiclePicker(dest){
    const msg = 'Bạn chọn xe nào?';
    aiAddQuickReplies(msg, AI_VEHICLE_CHOICES);
    aiHistory.push({ role: 'assistant', content: msg + ' (Ô tô / Xe máy / Xe tải / Xe buýt / Đi bộ / Xe đạp)' });
    if (aiHistory.length > AI_HISTORY_MAX) aiHistory = aiHistory.slice(-AI_HISTORY_MAX);
    aiPendingNav = { stage: 'vehicle', dest };
  }
  function aiShowVehicleParamPicker(vehicleMode, dest){
    let msg = '', options = [];
    if (vehicleMode === 'driving'){
      msg = 'Xe ô tô của bạn có mấy chỗ ngồi?';
      options = [{ label: '4 chỗ', value: '4 chỗ' }, { label: '5 chỗ', value: '5 chỗ' }, { label: '7 chỗ', value: '7 chỗ' }, { label: '12+ chỗ', value: '12 chỗ' }];
    } else if (vehicleMode === 'truck'){
      msg = 'Xe tải của bạn có mấy trục?';
      options = [{ label: '2 trục', value: '2 trục' }, { label: '3 trục', value: '3 trục' }, { label: '4 trục', value: '4 trục' }, { label: '5 trục', value: '5 trục' }];
    } else if (vehicleMode === 'bus'){
      msg = 'Bạn đi xe buýt loại nào?';
      options = [{ label: '🚌 Thường', value: 'Thường' }, { label: '🛏 Giường nằm', value: 'Giường nằm' }];
    } else return;
    aiAddQuickReplies(msg, options);
    aiHistory.push({ role: 'assistant', content: msg });
    if (aiHistory.length > AI_HISTORY_MAX) aiHistory = aiHistory.slice(-AI_HISTORY_MAX);
    aiPendingNav = { stage: 'param', dest, vehicleMode };
  }
  function aiShowPlacePicker(cityName){
    const msg = 'Bạn có thể nói chi tiết địa điểm bạn muốn đi ở ' + cityName + ' được không? Hoặc tôi có thể gợi ý các địa điểm nổi tiếng bạn có thể đi.';
    aiAddQuickReplies(msg, [{ label: '💡 Gợi ý địa điểm nổi tiếng', value: 'Gợi ý đi' }]);
    aiHistory.push({ role: 'assistant', content: msg });
    if (aiHistory.length > AI_HISTORY_MAX) aiHistory = aiHistory.slice(-AI_HISTORY_MAX);
    aiPendingNav = { stage: 'place', cityName };
  }

  // Goi y dia diem noi tieng o 1 thanh pho (2026-12-01): lay tu kien thuc AI
  // qua Worker (API/server neu co thi app goi truoc o aiResolveNavDest).
  // User chon 1 cho trong list thi luong 'place' xu ly tiep.
  async function aiSuggestPlaces(cityName){
    let typing = aiAddTyping();
    try{
      const messages = [
        { role: 'system', content: 'Bạn là trợ lý du lịch. Chỉ trả lời bằng tiếng Việt, ngắn gọn.' },
        { role: 'user', content: 'Liệt kê 5 địa điểm nổi tiếng nhất ở ' + cityName + ' mà khách du lịch hay đi. Mỗi địa điểm 1 dòng: tên địa điểm - mô tả rất ngắn (dưới 10 từ). Chỉ liệt kê, không giải thích thêm.' }
      ];
      const res = await aiCallWorker(messages, []);
      if (typing) typing.remove();
      const reply = (res && res.reply) || '';
      if (!reply) throw new Error('no reply');
      aiAddMsg('ai', reply, res.provider || '');
      aiHistory.push({ role: 'assistant', content: reply });
      if (aiHistory.length > AI_HISTORY_MAX) aiHistory = aiHistory.slice(-AI_HISTORY_MAX);
    }catch(e){
      if (typing) typing.remove();
      aiAddMsg('ai', 'Tôi chưa gợi ý được lúc này. Bạn gõ tên địa điểm cụ thể muốn đi ở ' + cityName + ' nhé (ví dụ "Nhà thờ Đức Bà").');
    }
  }

  // Dat loai xe + tham so roi chi duong that (2026-12-01): dung
  // currentVehicleMode + userVehicleSpecs de fetchAndShowRouteOptions lay
  // dung xe/tham so da chon.
  async function aiNavigateWith(dest, vehicleMode, specs){
    try{
      if (typeof window.setVehicleMode === 'function') window.setVehicleMode(vehicleMode, null);
      else {
        currentVehicleMode = vehicleMode;
        userVehicleSpecs.type = (typeof VEHICLE_TYPE_MAP !== 'undefined' && VEHICLE_TYPE_MAP[vehicleMode]) || 'car';
      }
      if (specs){
        if (specs.seats != null){
          try{ if (typeof currentCarSeats !== 'undefined') currentCarSeats = specs.seats; }catch(e){}
          try{ userVehicleSpecs.seats = specs.seats; }catch(e){}
        }
        if (specs.axles != null){
          try{ if (typeof currentTruckAxles !== 'undefined') currentTruckAxles = specs.axles; }catch(e){}
          try{ userVehicleSpecs.axles = specs.axles; }catch(e){}
        }
        if (specs.bus_type){
          try{ currentBusType = specs.bus_type; }catch(e){}
        }
        // [v147] Khoi phuc can nang / kich thuoc / container xe tai + so ghe xe buyt (neu AI gui kem).
        if (specs.weight != null){ try{ userVehicleSpecs.truckWeight = specs.weight; }catch(e){} }
        if (specs.length != null){ try{ userVehicleSpecs.truckLength = specs.length; }catch(e){} }
        if (specs.width != null){ try{ userVehicleSpecs.truckWidth = specs.width; }catch(e){} }
        if (specs.height != null){ try{ userVehicleSpecs.truckHeight = specs.height; }catch(e){} }
        if (specs.container){ try{ userVehicleSpecs.container = specs.container; }catch(e){} }
        if (specs.bus_seats != null){ try{ currentBusSeats = specs.bus_seats; }catch(e){} }
      }
    }catch(e){}
    try{
      endPoint = { lat: dest.lat, lng: dest.lng, name: dest.name };
      const e1 = document.getElementById('dirInputEnd'); if (e1) e1.value = dest.name;
      const e2 = document.getElementById('topSearchInput'); if (e2) e2.value = dest.name;
      const e3 = document.getElementById('btnClearEnd'); if (e3) e3.classList.remove('hidden');
    }catch(e){}
    const hasStart = await aiEnsureStartPoint();
    if (!hasStart){
      aiAddMsg('ai', 'Đã tìm thấy ' + dest.name + ', nhưng chưa lấy được vị trí của bạn để bắt đầu. Bật GPS rồi nói lại "chỉ đường tới ' + dest.name + '", hoặc chọn điểm đi trong ô Điểm đi.', 'Đường Việt');
      return;
    }
    try{ if (typeof openDirections === 'function') openDirections(); }catch(e){}
    try{ closeAiSheet(); }catch(e){}
    try{
      if (typeof window.fetchAndShowRouteOptions === 'function') window.fetchAndShowRouteOptions();
      else if (typeof window.showRoutePreview === 'function') window.showRoutePreview();
    }catch(e){}
    const vlabel = (typeof VEHICLE_LABELS !== 'undefined' && VEHICLE_LABELS[vehicleMode]) || vehicleMode;
    aiAddMsg('ai', 'Đã tìm thấy ' + dest.name + ', đang hiện tuyến đường bằng ' + vlabel + ' trên bản đồ — bấm Bắt đầu để dẫn đường.', 'Đường Việt');
  }

  // Xu ly cau tra loi cho luong chi duong dang doi (2026-12-01). Tra true
  // neu cau nay la cau tra loi cho luong (da xu ly xong), false neu khong
  // phai (de aiAsk xu ly nhu cau moi va huy luong cu).
  async function aiHandlePendingNav(userText){
    const p = aiPendingNav;
    if (!p) return false;
    // Cau hoi thi tra loi binh thuong, khong ep thanh cau tra loi cho luong
    // dang doi (vd dang doi chon dia diem ma user hoi "Pho di bo Nguyen Hue
    // co gi khong vui khong" -> tra loi cau hoi, huy luong cu).
    if (aiIsQuestion(userText)) return false;
    const addUser = () => {
      aiAddMsg('user', userText);
      aiHistory.push({ role: 'user', content: userText });
      if (aiHistory.length > AI_HISTORY_MAX) aiHistory = aiHistory.slice(-AI_HISTORY_MAX);
    };
    if (p.stage === 'vehicle'){
      const mode = aiVehicleFromText(userText);
      if (!mode) return false;
      addUser();
      if (mode === 'driving' || mode === 'truck' || mode === 'bus'){
        aiShowVehicleParamPicker(mode, p.dest);
      } else {
        aiPendingNav = null;
        await aiNavigateWith(p.dest, mode, null);
      }
      return true;
    }
    if (p.stage === 'param'){
      const v = aiVehicleParamFromText(userText, p.vehicleMode);
      if (v == null) return false;
      addUser();
      const specs = p.vehicleMode === 'driving' ? { seats: v } : p.vehicleMode === 'truck' ? { axles: v } : { bus_type: v };
      aiPendingNav = null;
      await aiNavigateWith(p.dest, p.vehicleMode, specs);
      return true;
    }
    if (p.stage === 'place'){
      const t = aiNormName(userText);
      if (t.indexOf('goi y') !== -1 || t.indexOf('suggest') !== -1){
        addUser();
        await aiSuggestPlaces(p.cityName);
        return true; // van o stage 'place', doi user chon 1 cho cu the
      }
      // User go ten 1 dia diem cu the -> giai quyet no (bo tu chi duong neu co).
      addUser();
      let typing = aiAddTyping();
      try{
        const destText = (aiExtractNavDest(userText) || userText).trim();
        const r = await aiResolveNavDest(destText);
        if (typing) typing.remove();
        if (r.kind === 'coords' || r.kind === 'specific'){
          aiShowVehiclePicker(r.dest);
        } else if (r.kind === 'vague'){
          aiShowPlacePicker(r.cityName);
        } else {
          aiAddMsg('ai', 'Không tìm thấy "' + destText + '" trên bản đồ. Thử gõ tên khác, ví dụ "Nhà thờ Đức Bà" hoặc "Chợ Bến Thành".', 'Đường Việt');
          // giu nguyen stage 'place' de user thu lai
        }
      }catch(e){
        if (typing) typing.remove();
        aiAddMsg('ai', 'Có lỗi khi tìm đường, thử lại sau nhé.');
      }
      return true;
    }
    return false;
  }

  // Xu ly yeu cau chi duong moi (2026-12-01): giai quyet diem den roi hoi
  // chon xe (diem cu the) hoac hoi dia diem cu the (diem chung chung).
  async function aiHandleNavRequest(destText, typing){
    try{
      const r = await aiResolveNavDest(destText);
      if (typing) typing.remove();
      if (r.kind === 'coords' || r.kind === 'specific'){
        aiShowVehiclePicker(r.dest);
      } else if (r.kind === 'vague'){
        aiShowPlacePicker(r.cityName);
      } else {
        aiAddMsg('ai', 'Không tìm thấy "' + destText + '" trên bản đồ. Thử gõ tên khác, ví dụ "Nhà thờ Đức Bà" hoặc "Chợ Bến Thành".', 'Đường Việt');
        aiHistory.push({ role: 'assistant', content: 'Không tìm thấy "' + destText + '" trên bản đồ.' });
      }
    }catch(e){
      if (typing) typing.remove();
      aiAddMsg('ai', 'Có lỗi khi tìm đường, thử lại sau nhé.');
    }
  }

  /* --- AI TRUY CAP TOAN BO DU LIEU APP (2026-12-01) ---
     Moi lan hoi AI, gui kem 1 ban tom tat gon du lieu app (cap ~3500 ky tu):
     xe, vi tri, diem da luu, tuyen da luu, lich su gan day, POI cong dong /
     tram dung nghi / bao cao GAN VI TRI (5 km), vung tranh, tuyen hien tai.
     KHONG gui email, UID, toan bo 515 tram thu phi hay toan bo lich su —
     vua nang (AI cham, ton token) vua lo du lieu rieng tu ra nha cung cap
     AI ben thu 3 (100milionseek/Gemini/Groq/GitHub/Cloudflare). */
  function aiBuildAppContext(action){
    const lines = [];
    try{
      if (typeof currentUser !== 'undefined' && currentUser && currentUser.displayName) lines.push('- Người dùng: ' + currentUser.displayName);
      try{
        const mode = (typeof currentVehicleMode !== 'undefined' && currentVehicleMode) || 'driving';
        const vlabel = (typeof VEHICLE_LABELS !== 'undefined' && VEHICLE_LABELS[mode]) || mode;
        let vspec = '';
        if (mode === 'truck' && typeof currentTruckAxles !== 'undefined') vspec = ', ' + currentTruckAxles + ' trục';
        if ((mode === 'driving' || mode === 'driving-traffic') && typeof currentCarSeats !== 'undefined') vspec = ', ' + currentCarSeats + ' chỗ';
        if (mode === 'bus' && typeof currentBusType !== 'undefined') vspec = ', loại ' + currentBusType;
        lines.push('- Phương tiện đang dùng: ' + vlabel + vspec);
      }catch(e){}
      const hasPos = (typeof lastUserPos !== 'undefined' && lastUserPos && lastUserPos.lat);
      const center = hasPos ? lastUserPos : null;
      const near = (arr, maxKm, maxN) => {
        if (!center || !Array.isArray(arr)) return [];
        return arr
          .map(p => ({ p, d: (typeof calcDist === 'function') ? calcDist(center.lat, center.lng, p.lat, p.lng) : 999999 }))
          .filter(x => x.d <= maxKm * 1000 && x.p && x.p.lat)
          .sort((a, b) => a.d - b.d)
          .slice(0, maxN);
      };
      try{
        const saved = Object.values((typeof allSavedPlaces !== 'undefined' && allSavedPlaces) || {});
        if (saved.length) lines.push('- Địa điểm đã lưu (' + saved.length + '): ' + saved.slice(0, 10).map(p => (p.address || p.name || 'Địa điểm') + (p.type ? ' [' + p.type + ']' : '')).join('; '));
      }catch(e){}
      try{
        const routes = (typeof allSavedRoutes !== 'undefined' && allSavedRoutes) || [];
        if (routes.length) lines.push('- Tuyến đã lưu (' + routes.length + '): ' + routes.slice(0, 5).map(r => (r.name || ((r.fromName || '?') + ' → ' + (r.toName || '?')))).join('; '));
      }catch(e){}
      try{
        const hist = (typeof allHistory !== 'undefined' && allHistory) || [];
        if (hist.length) lines.push('- Chuyến đi gần đây (' + hist.length + '): ' + hist.slice(0, 3).map(h => ((h.fromName || h.from || '?') + ' → ' + (h.toName || h.to || '?'))).join('; '));
      }catch(e){}
      try{
        const pois = near((typeof allCommunityPois !== 'undefined' && allCommunityPois) || [], 5, 8);
        if (pois.length) lines.push('- Địa điểm cộng đồng gần bạn (≤5 km): ' + pois.map(x => x.p.name + ' (' + (x.d / 1000).toFixed(1) + ' km)').join('; '));
        else if (center) lines.push('- Địa điểm cộng đồng gần bạn (≤5 km): không có.');
      }catch(e){}
      try{
        const stops = near((typeof allRestStops !== 'undefined' && allRestStops) || [], 5, 5);
        if (stops.length) lines.push('- Trạm dừng nghỉ gần bạn (≤5 km): ' + stops.map(x => x.p.name + ' (' + (x.d / 1000).toFixed(1) + ' km)').join('; '));
      }catch(e){}
      try{
        const mand = (typeof mandatoryPlacesNear === 'function' && hasPos) ? mandatoryPlacesNear(lastUserPos.lat, lastUserPos.lng, 5, 8) : [];
        if (mand.length) lines.push('- Địa điểm du lịch nổi bật gần bạn (≤5 km): ' + mand.map(x => x.p.name + ' (' + (x.d / 1000).toFixed(1) + ' km) — ' + (x.p.desc || '').split('.')[0]).join('; '));
      }catch(e){}
      try{
        const mkts = (typeof marketsNear === 'function' && hasPos) ? marketsNear(lastUserPos.lat, lastUserPos.lng, 5, 5) : [];
        if (mkts.length) lines.push('- Chợ / siêu thị gần bạn (≤5 km): ' + mkts.map(x => x.p.name + ' (' + (MARKET_KIND_CONFIG[x.p.kind] || MARKET_KIND_CONFIG.supermarket).label + ', ' + (x.d / 1000).toFixed(1) + ' km)').join('; '));
      }catch(e){}
      try{
        const drvs = (typeof driverServicesNear === 'function' && hasPos) ? driverServicesNear(lastUserPos.lat, lastUserPos.lng, 5, 5) : [];
        if (drvs.length) lines.push('- Dịch vụ lái xe gần bạn (≤5 km): ' + drvs.map(x => x.p.name + ' (' + (DRIVER_KIND_CONFIG[x.p.kind] || DRIVER_KIND_CONFIG.gas).label + ', ' + (x.d / 1000).toFixed(1) + ' km)').join('; '));
      }catch(e){}
      try{
        const dest = (typeof endPoint !== 'undefined' && endPoint && endPoint.lat) ? endPoint : null;
        if (dest && typeof mandatoryPlacesNear === 'function'){
          const mandD = mandatoryPlacesNear(dest.lat, dest.lng, 10, 10);
          if (mandD.length) lines.push('- Địa điểm du lịch nổi bật gần điểm đến (≤10 km): ' + mandD.map(x => x.p.name + ' (' + (x.d / 1000).toFixed(1) + ' km) — ' + (x.p.desc || '').split('.')[0]).join('; '));
        }
        if (dest && typeof marketsNear === 'function'){
          const mktsD = marketsNear(dest.lat, dest.lng, 5, 5);
          if (mktsD.length) lines.push('- Chợ / siêu thị gần điểm đến (≤5 km): ' + mktsD.map(x => x.p.name + ' (' + (MARKET_KIND_CONFIG[x.p.kind] || MARKET_KIND_CONFIG.supermarket).label + ', ' + (x.d / 1000).toFixed(1) + ' km)').join('; '));
        }
        if (dest && typeof driverServicesNear === 'function'){
          const drvsD = driverServicesNear(dest.lat, dest.lng, 5, 5);
          if (drvsD.length) lines.push('- Dịch vụ lái xe gần điểm đến (≤5 km): ' + drvsD.map(x => x.p.name + ' (' + (DRIVER_KIND_CONFIG[x.p.kind] || DRIVER_KIND_CONFIG.gas).label + ', ' + (x.d / 1000).toFixed(1) + ' km)').join('; '));
        }
      }catch(e){}
      try{
        const now = Date.now();
        const reps = Object.values((typeof allReports !== 'undefined' && allReports) || {})
          .filter(r => r && r.lat && (!r.expiresAt || r.expiresAt > now));
        const nearReps = near(reps, 5, 5);
        if (nearReps.length) lines.push('- Báo cáo giao thông gần bạn (≤5 km): ' + nearReps.map(x => (x.p.type || 'báo cáo') + ' (' + (x.d / 1000).toFixed(1) + ' km)').join('; '));
      }catch(e){}
      try{
        const zones = (typeof allAvoidZones !== 'undefined' && allAvoidZones) || [];
        if (zones.length) lines.push('- Vùng tránh của bạn: ' + zones.length + ' vùng (' + zones.slice(0, 5).map(z => (z.name || 'vùng')).join(', ') + ').');
      }catch(e){}
      if (action !== 'route' && action !== 'advanced'){
        try{
          if (typeof currentRouteData !== 'undefined' && currentRouteData){
            const from = (typeof startPoint !== 'undefined' && startPoint && startPoint.name) || '?';
            const to = (typeof endPoint !== 'undefined' && endPoint && endPoint.name) || '?';
            lines.push('- Tuyến đường hiện tại: ' + from + ' → ' + to + ', ' + ((currentRouteData.distance || 0) / 1000).toFixed(1) + ' km, ' + Math.round((currentRouteData.duration || 0) / 60) + ' phút.');
          }
        }catch(e){}
      }
    }catch(e){}
    if (!lines.length) return '';
    let txt = 'DỮ LIỆU CỦA ỨNG DỤNG (chỉ dùng để trả lời, không bịa thêm):\n' + lines.join('\n');
    if (txt.length > 3500) txt = txt.slice(0, 3500) + '…';
    return txt;
  }

  /* [Weather AI 2026-12-01] Lay thoi tiet hien tai (Worker /api/weather,
     mo ta tieng Viet san, cache 10 phut) de AI dung khi lap ke hoach. */
  const aiWxCache = new Map();
  async function aiGetWeather(lat, lon){
    const key = lat.toFixed(2) + '|' + lon.toFixed(2);
    const hit = aiWxCache.get(key);
    if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.data;
    try{
      const r = await fetch(WORKER_URL + '/api/weather/current?lat=' + lat + '&lon=' + lon, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) return null;
      const j = await r.json();
      aiWxCache.set(key, { at: Date.now(), data: j });
      return j;
    }catch(e){ return null; }
  }
  function aiWxLine(j, label){
    try{
      const w = j && j.weather && j.weather[0];
      const m = j && j.main; if (!w || !m) return '';
      const hum = (m.humidity != null) ? ', độ ẩm ' + m.humidity + '%' : '';
      const wind = (j.wind && j.wind.speed != null) ? ', gió ' + j.wind.speed + ' m/s' : '';
      return 'Thời tiết ' + label + ': ' + Math.round(m.temp) + '°C, ' + (w.description || '') + hum + wind + '.';
    }catch(e){ return ''; }
  }
  async function aiWeatherText(){
    const lines = [];
    try{
      if (typeof lastUserPos !== 'undefined' && lastUserPos && lastUserPos.lat){
        const l = aiWxLine(await aiGetWeather(lastUserPos.lat, lastUserPos.lng), 'hiện tại ở vị trí của bạn');
        if (l) lines.push(l);
      }
    }catch(e){}
    try{
      if (typeof currentRouteData !== 'undefined' && currentRouteData && typeof endPoint !== 'undefined' && endPoint && endPoint.lat){
        const l = aiWxLine(await aiGetWeather(endPoint.lat, endPoint.lng), 'ở điểm đến ' + (endPoint.name || ''));
        if (l && lines.indexOf(l) === -1) lines.push(l);
      }
    }catch(e){}
    if (!lines.length) return '';
    return 'THỜI TIẾT (dùng khi lập kế hoạch, nhắc user mưa/nắng):\n' + lines.join('\n');
  }

  /* [Kieu 1 v129] AI co 100% quyen du lieu tuyen: khi hoi ve chuyen di, lay
     tuyen that (GPS -> diem den) + tram dung nghi + tram thu phi + gia phi
     doc tuyen, dua het vao prompt AI. Tra ve chuoi tom tat hoac ''.
     Lay khong kip thi AI tra loi nhu cu, khong chan cau hoi. */
  async function aiFetchRouteDataForAI(){
    try{
      const city = (typeof aiTripData !== 'undefined' && aiTripData && aiTripData.city) || '';
      if (!city) return '';
      if (typeof lastUserPos === 'undefined' || !lastUserPos || !lastUserPos.lat) return '';
      const hit = await aiFindNavHit(city);
      if (!hit || typeof hit.lat !== 'number' || typeof hit.lng !== 'number') return '';
      const mode = (typeof currentVehicleMode !== 'undefined' && currentVehicleMode) || 'driving';
      const routes = await Promise.race([
        apiRoute({ lat: lastUserPos.lat, lng: lastUserPos.lng }, { lat: hit.lat, lng: hit.lng }, mode),
        new Promise((_, rej) => setTimeout(() => rej(new Error('ROUTE_TIMEOUT')), 10000))
      ]);
      if (!routes || !routes.length) return '';
      const r = routes[0];
      if (!r.distance || !r.duration) return '';
      const km = (r.distance / 1000).toFixed(1);
      const mins = Math.round(r.duration / 60);
      let txt = 'Tuyến đường thật từ vị trí hiện tại tới ' + (hit.name || city) + ' (theo ' + (r.provider || 'bản đồ') + ', xe ' + mode + '): khoảng cách ' + km + ' km, thời gian ~' + mins + ' phút.';
      // Toa do tuyen (geometry.coordinates [lat,lng] hoac mang [lat,lng]).
      let coords = null;
      try{
        if (r.geometry && Array.isArray(r.geometry.coordinates)) coords = r.geometry.coordinates;
        else if (Array.isArray(r.geometry)) coords = r.geometry;
      }catch(e){}
      if (coords && coords.length >= 2){
        // Tram dung nghi doc tuyen (ban kinh 2 km, du lieu 36 tram).
        try{
          const stops = (typeof restStopsNearCoords === 'function') ? restStopsNearCoords(coords, 2000) : [];
          if (stops.length) txt += '\nTrạm dừng nghỉ trên tuyến (' + stops.length + '): ' + stops.map(s => s.name || 'Trạm dừng nghỉ').join('; ') + '.';
          else txt += '\nTrạm dừng nghỉ trên tuyến: không có trạm nào trong dữ liệu (36 trạm) trong bán kính 2 km quanh tuyến.';
        }catch(e){}
        // Tram thu phi doc tuyen (ban kinh 300 m) + gia phi tu GAS.
        try{
          const tolls = (typeof tollStationsNearCoords === 'function') ? tollStationsNearCoords(coords, 300) : [];
          if (tolls.length) txt += '\nTrạm thu phí trên tuyến (' + tolls.length + '): ' + tolls.slice(0, 12).map(s => s.name || 'Trạm thu phí (chưa có tên)').join('; ') + (tolls.length > 12 ? '...' : '') + '.';
          else txt += '\nTrạm thu phí trên tuyến: không có trạm nào trong bán kính 300 m.';
          const g = (typeof tollGroupForCurrentVehicle === 'function') ? tollGroupForCurrentVehicle() : { group: 1 };
          if (g.group === 0){
            txt += '\nXe này không mất phí cao tốc.';
          } else if (g.group && typeof tollMatchPrices === 'function'){
            const m = await Promise.race([
              tollMatchPrices(coords, (hit.name || city), g.group),
              new Promise(res => setTimeout(() => res(null), 8000))
            ]);
            if (m){
              const lines = [];
              m.pairs.forEach(x => lines.push(x.item.route + ' · ' + x.item.pair + ': ' + tollFormatVND(x.price)));
              m.fullRoutes.forEach(x => lines.push(x.item.route + ' · toàn tuyến: ' + tollFormatVND(x.price)));
              if (lines.length) txt += '\nGiá phí (' + g.label + ', từ bảng GAS): ' + lines.join('; ') + '. Đây là giá toàn tuyến / cặp vào–ra, không phải tổng phí cộng từng trạm.';
              else txt += '\nChưa có giá phí cho tuyến này trong bảng GAS (127 dòng) — đừng tự bịa giá.';
            }
          }
        }catch(e){}
      }
      txt += '\nDùng số liệu này khi trả lời, không tự ước lượng khoảng cách/thời gian/số trạm/giá phí.';
      return txt;
    }catch(e){ return ''; }
  }
  async function aiAsk(userText, action, systemExtra, opts){
    if (aiBusy) return;
    opts = opts || {};
    if (!aiCheckTc(action || 'qa')){
      aiShowError('Bạn đã hết lượt AI (TC) cho hôm nay, vui lòng thử lại sau.');
      return;
    }
    // Luong chi duong dang doi tra loi (chon xe / tham so / dia diem cu the):
    // xu ly cau tra loi truoc, khong goi Worker.
    if (!opts.isRetry && aiPendingNav){
      aiBusy = true;
      const sendBtn0 = aiEl('aiSendBtn');
      if (sendBtn0) sendBtn0.disabled = true;
      let handled = false;
      try{ handled = await aiHandlePendingNav(userText); }catch(e){ handled = false; }
      aiBusy = false;
      if (sendBtn0) sendBtn0.disabled = false;
      if (handled) return;
      aiPendingNav = null; // khong phai cau tra loi -> huy luong cu, xu ly nhu cau moi
    }
    // [v165] Hien tin nhan user NGAY LAP TUC truoc khi phan loai y dinh:
    // aiUnderstandMsg goi Worker (20s + 60s) nen truoc day tin nhan bi ket
    // vai chuc giay moi hien.
    if (!opts.isRetry){
      aiLastRequest = { userText, action: action || 'qa', systemExtra: systemExtra || '' };
      aiExclude = []; // cau hoi moi: thu lai tu nha cung cap dau tien
      aiHideError();
      aiAddMsg('user', userText);
      aiHistory.push({ role: 'user', content: userText });
      try{ aiLogChat('user', userText); }catch(e){}
      if (aiHistory.length > AI_HISTORY_MAX) aiHistory = aiHistory.slice(-AI_HISTORY_MAX);
    } else {
      aiHideError();
    }
    // Yeu cau chi duong: AI tu hieu y dinh (aiUnderstandMsg) thay cho ghep
    // mau regex cung — neu la 'nav' thi lam that (tim diem + hoi xe + hien
    // tuyen); neu la 'qa' (cau hoi) thi xuong duoi tra loi bang chu. Neu AI
    // khong tra loi duoc thi dung lai regex cu lam du phong (chan cau hoi +
    // ten dia diem qua dai > 50 ky tu thi khong phai ten cho that).
    if (!opts.isRetry){
      let navDest = null;
      try{
        const u = await aiUnderstandMsg(userText);
        if (u && u.intent === 'nav') navDest = u.dest;
      }catch(e){}
      if (!navDest && !aiIsQuestion(userText)){
        const d = aiExtractNavDest(userText);
        if (d && d.length <= 50) navDest = d;
      }
      if (navDest){
        aiBusy = true;
        const sendBtn = aiEl('aiSendBtn');
        if (sendBtn) sendBtn.disabled = true;
        let typing = aiAddTyping();
        try{
          await aiHandleNavRequest(navDest, typing);
        }catch(e){
          if (typing) typing.remove();
          aiAddMsg('ai', 'Có lỗi khi tìm đường, thử lại sau nhé.');
        }finally{
          aiBusy = false;
          if (sendBtn) sendBtn.disabled = false;
        }
        return;
      }
    }
    // Du lich / khach san: nhan chu de truoc khi goi Worker de dan AI hoi
    // thieu ngay/sodem/nguoi (1 cau ngan); nut chon khach san hien sau reply.
    let aiTrip = null;
    if (!opts.isRetry){ try{ aiTrip = aiExtractTrip(userText, aiTripData && aiTripData.city); }catch(e){ aiTrip = null; } }
    // Dia diem du lich bat buoc (v118): dam bao dataset da nap truoc khi AI dung.
    try{
      if (!opts.isRetry && typeof allMandatoryPlaces !== 'undefined' && !allMandatoryPlaces.length && typeof loadMandatoryPlaces === 'function'){
        await Promise.race([loadMandatoryPlaces(), new Promise(r => setTimeout(r, 2000))]);
      }
    }catch(e){}
    // Cho / sieu thi (v161): dam bao dataset da nap truoc khi AI dung.
    try{
      if (!opts.isRetry && typeof allMarkets !== 'undefined' && !allMarkets.length && typeof loadMarkets === 'function'){
        await Promise.race([loadMarkets(), new Promise(r => setTimeout(r, 2000))]);
      }
    }catch(e){}
    // Dia diem bat buoc o thanh pho diem den (khi AI lap ke hoach / hoi ve 1 thanh pho).
    try{
      if (!opts.isRetry && aiTrip && aiTrip.city && typeof mandatoryPlacesForCity === 'function'){
        const mandCity = mandatoryPlacesForCity(aiTrip.city);
        if (mandCity.length){
          const mandTxt = 'Địa điểm du lịch nổi bật ở ' + aiTrip.city + ' (dữ liệu của ứng dụng, dùng để gợi ý khi lập kế hoạch): ' + mandCity.map(p => p.name + ' — ' + (p.desc || '').split('.')[0]).join('; ') + '.';
          systemExtra = (systemExtra ? systemExtra + '\n\n' : '') + mandTxt;
          try{ if (aiLastRequest) aiLastRequest.systemExtra = systemExtra; }catch(e){}
        }
      }
    }catch(e){}
    // Dia diem bat buoc theo ten trong cau hoi (v154): AI doc du lieu that thay vi
    // doan — vd hoi 'Kinh thành Huế có gì' thi co ca Đại Nội Huế (ke ca cho approx).
    try{
      if (!opts.isRetry && typeof mandatoryPlacesByName === 'function'){
        const mandName = mandatoryPlacesByName(userText);
        if (mandName.length){
          const fresh = mandName.filter(p => !systemExtra || systemExtra.indexOf(p.name) === -1);
          if (fresh.length){
            const mandTxt = 'Địa điểm trong thư viện khớp với câu hỏi (dữ liệu thật của ứng dụng, dùng để trả lời, đừng bịa thêm): ' + fresh.map(p => p.name + ' (' + (p.province || '') + ', ' + p.lat.toFixed(5) + ', ' + p.lon.toFixed(5) + ') — ' + (p.desc || '').split('.')[0]).join('; ') + '.';
            systemExtra = (systemExtra ? systemExtra + '\n\n' : '') + mandTxt;
            try{ if (aiLastRequest) aiLastRequest.systemExtra = systemExtra; }catch(e){}
          }
        }
      }
    }catch(e){}
    // Cho / sieu thi theo ten trong cau hoi (v161): giong thu vien dia diem.
    try{
      if (!opts.isRetry && typeof marketsByName === 'function'){
        const mktName = marketsByName(userText);
        if (mktName.length){
          const fresh = mktName.filter(p => !systemExtra || systemExtra.indexOf(p.name) === -1);
          if (fresh.length){
            const mktTxt = 'Chợ / siêu thị khớp với câu hỏi (dữ liệu thật của ứng dụng, dùng để trả lời, đừng bịa thêm): ' + fresh.map(p => p.name + ' (' + (MARKET_KIND_CONFIG[p.kind] || MARKET_KIND_CONFIG.supermarket).label + ', ' + p.lat.toFixed(5) + ', ' + p.lng.toFixed(5) + ')').join('; ') + '.';
            systemExtra = (systemExtra ? systemExtra + '\n\n' : '') + mktTxt;
            try{ if (aiLastRequest) aiLastRequest.systemExtra = systemExtra; }catch(e){}
          }
        }
      }
    }catch(e){}
    // Dich vu lai xe theo ten trong cau hoi (v164): giong cho / sieu thi.
    try{
      if (!opts.isRetry && typeof driverServicesByName === 'function'){
        const drvName = driverServicesByName(userText);
        if (drvName.length){
          const fresh = drvName.filter(p => !systemExtra || systemExtra.indexOf(p.name) === -1);
          if (fresh.length){
            const drvTxt = 'Dịch vụ lái xe khớp với câu hỏi (dữ liệu thật của ứng dụng, dùng để trả lời, đừng bịa thêm): ' + fresh.map(p => p.name + ' (' + (DRIVER_KIND_CONFIG[p.kind] || DRIVER_KIND_CONFIG.gas).label + ', ' + p.lat.toFixed(5) + ', ' + p.lng.toFixed(5) + ')').join('; ') + '.';
            systemExtra = (systemExtra ? systemExtra + '\n\n' : '') + drvTxt;
            try{ if (aiLastRequest) aiLastRequest.systemExtra = systemExtra; }catch(e){}
          }
        }
      }
    }catch(e){}
    // AI LUON biet GPS (2026-12-01): truoc moi lan goi Worker, dam bao da co
    // vi tri — app mo len da tu lay GPS chay ngam nen thuong co san, khong doi.
    // Chua co thi hoi trinh duyet 1 lan, toi da 3 giay, that bai thi gui luon
    // khong cho (AI se noi la chua co GPS, khong doan vi tri).
    try{
      if (!systemExtra || !/vĩ độ|vi do/i.test(systemExtra)){
        const ok = await aiEnsureStartPoint(3000);
        if (ok && typeof lastUserPos !== 'undefined' && lastUserPos && lastUserPos.lat){
          // Ten dia danh chinh xac (Photon/Nominatim qua Worker) kem toa do —
          // de AI biet dung vi tri thay vi doan sai tinh (vu "Quang Ngai").
          let pname = '';
          try{ pname = await aiGetPlaceName(lastUserPos.lat, lastUserPos.lng); }catch(e){}
          const locTxt = pname
            ? 'Vị trí hiện tại của người dùng: ' + pname + ' (vĩ độ ' + lastUserPos.lat.toFixed(5) + ', kinh độ ' + lastUserPos.lng.toFixed(5) + ').'
            : 'Vị trí hiện tại của người dùng: vĩ độ ' + lastUserPos.lat.toFixed(5) + ', kinh độ ' + lastUserPos.lng.toFixed(5) + '.';
          systemExtra = (systemExtra ? systemExtra + '\n' : '') + locTxt;
          try{ if (aiLastRequest) aiLastRequest.systemExtra = systemExtra; }catch(e){}
        }
      }
    }catch(e){}
    try{ aiUpdateGpsLine(); }catch(e){}
    // Thoi tiet hien tai (vi tri user + diem den neu co tuyen) gui kem cho AI.
    try{
      const wx = await aiWeatherText();
      if (wx) systemExtra = (systemExtra ? systemExtra + '\n\n' : '') + wx;
    }catch(e){}
    // Gui kem toan bo du lieu app (tom tat gon) cho moi cau hoi — xem aiBuildAppContext.
    try{
      const appCtx = aiBuildAppContext(action || 'qa');
      if (appCtx) systemExtra = (systemExtra ? systemExtra + '\n\n' : '') + appCtx;
    }catch(e){}
    if (aiTrip){
      const miss = aiTrip.missing.length ? (' Thiếu: ' + aiTrip.missing.join(', ') + ' — hỏi ngắn gọn 1 câu cuối bài, đừng hỏi dài và đừng chặn việc chọn khách sạn (trang chọn khách sạn đã có ô nhập ngày/số người).') : '';
      systemExtra = (systemExtra ? systemExtra + '\n' : '') + 'Người dùng đang hỏi về đi du lịch/đặt khách sạn ở ' + aiTrip.city + '.' + miss + ' KHÔNG tự bịa giá khách sạn.';
      aiTripData = aiTripData || {};
      ['city', 'checkin', 'checkout', 'nights', 'adults', 'children', 'tripBudget', 'hotelBudget'].forEach(k => { if (aiTrip[k] != null) aiTripData[k] = aiTrip[k]; });
    }
    try{
      const tripLine = aiTripDataLine();
      if (tripLine) systemExtra = (systemExtra ? systemExtra + '\n' : '') + tripLine;
    }catch(e){}
    // [Kieu 1 v129] Lay du lieu tuyen that (tuyen + tram dung nghi + tram thu
    // phi + gia phi) truoc khi hoi AI, chi khi dang hoi ve chuyen di. Lay
    // khong kip trong 20s thi bo qua, AI tra loi nhu cu (khong chan cau hoi).
    try{
      if (!opts.isRetry && aiTrip && aiTrip.city){
        const routeTxt = await Promise.race([
          aiFetchRouteDataForAI(),
          new Promise(res => setTimeout(() => res(''), 20000))
        ]);
        if (routeTxt) systemExtra = (systemExtra ? systemExtra + '\n\n' : '') + routeTxt;
      }
    }catch(e){}
    const system = AI_SYSTEM_PROMPT + (systemExtra ? '\n\n' + systemExtra : '');
    const messages = [{ role: 'system', content: system }].concat(aiHistory);
    aiBusy = true;
    const sendBtn = aiEl('aiSendBtn');
    if (sendBtn) sendBtn.disabled = true;
    let typing = aiAddTyping();
    try{
      let res = null;
      let exclude = aiExclude.slice();
      // [Cach 2, 2026-12-04] Thu tu: 100milionseek -> Gemini -> Groq -> GitHub -> Cloudflare
      // (milionseek dung dau de vat kiet nha mien phi, timeout chi 20s).
      // Neu qua 2 phut khong co reply thi TU DONG goi lai lan 2, BO nha cung
      // cap dau tien (milionseek) de Worker chuyen sang Gemini/Groq.
      for (let attempt = 0; attempt < 2; attempt++){
        try{
          res = await aiCallWorker(messages, exclude);
          break;
        }catch(e){
          const isTimeout = e && e.message === 'AI_TIMEOUT';
          if (isTimeout && attempt === 0){
            if (typing) typing.remove();
            aiShowError('AI phản hồi quá 2 phút, đang thử lại…');
            typing = aiAddTyping();
            // Bo nha cung cap dau tien (milionseek) o lan goi lai.
            const first = AI_PROVIDER_ORDER[0];
            if (first && !exclude.includes(first)) exclude = exclude.concat([first]);
            continue;
          }
          throw e;
        }
      }
      if (typing) typing.remove();
      aiHideError();
      // [Luu lich trinh v126] AI tu hieu lich trinh da day du thi them
      // <!--SAVE_TRIP--> cuoi cau tra loi — app boc marker ra (user khong
      // thay), luu bai do lam aiLastPlanText va hien nut Luu ngay duoi tin.
      // Khong dung nhan action 'plan' de quyet dinh nua (user: gan nhan
      // thi bi dong — AI tu hieu moi la chu dong).
      let replyText = res.reply || '';
      let hasPlan = /<!--\s*SAVE_TRIP\s*-->/.test(replyText);
      // [v135] <!--AUTO_CALENDAR--> — user noi kieu dat lich ("dat cho toi
      // lich di choi nay", "dat lich di Da Lat"): AI them marker nay, app
      // tu day lich trinh len Google Calendar, khong hoi lai.
      let hasAutoCal = /<!--\s*AUTO_CALENDAR\s*-->/.test(replyText);
      if (hasPlan) replyText = replyText.replace(/<!--\s*SAVE_TRIP\s*-->/g, '').trim();
      if (hasAutoCal) replyText = replyText.replace(/<!--\s*AUTO_CALENDAR\s*-->/g, '').trim();
      const aiMsgDiv = aiAddMsg('ai', replyText, res.provider || '');
      aiHistory.push({ role: 'assistant', content: replyText });
      try{ aiLogChat('assistant', replyText, res.provider || ''); }catch(e){}
      if (aiHistory.length > AI_HISTORY_MAX) aiHistory = aiHistory.slice(-AI_HISTORY_MAX);
      if (hasPlan){
        try{ aiLastPlanText = replyText; }catch(e){}
        try{ aiShowSaveTripButton(aiMsgDiv); }catch(e){}
        // [v135] Tu mo popup noidung khi AI vua lap xong lich trinh (user
        // muon bai ke hoach tu hien len noidung.html).
        try{
          const tripNow = aiBuildTripFromForm();
          if (tripNow) openNoidungPopup(tripNow);
        }catch(e){}
        // [v135] Tu day len Google Calendar neu user noi kieu dat lich.
        // Chi day khi co lich trinh day du + co diem den; khong co thi
        // thoi, chi hien bai ke hoach nhu thuong. Khong hoi xac nhan
        // truoc — cau noi dat lich cua user chinh la xac nhan.
        if (hasAutoCal){
          try{
            const tripNow = aiBuildTripFromForm();
            if (tripNow && tripNow.city) gcalSaveTrip(tripNow, { auto: true });
          }catch(e){}
        }
      }
      // TODO(TC): tru TC o day sau khi co reply thanh cong — aiTcCost(action).
      // LAP KE HOACH -> TU NOI CHI DUONG (2026-12-01): neu cau hoi la lap
      // ke hoach di toi 1 dia diem, tu dong hien tuyen toi do tren ban do
      // thay vi de AI bao "mo tinh nang chi duong".
      if (!opts.isRetry){
        try{
          const planDest = aiExtractPlanDest(userText);
          if (planDest){
            const navReply = await aiDoNavigate(planDest);
            aiAddMsg('ai', navReply, 'Đường Việt');
            aiHistory.push({ role: 'assistant', content: navReply });
            try{ aiLogChat('assistant', navReply, 'Đường Việt'); }catch(e){}
            if (aiHistory.length > AI_HISTORY_MAX) aiHistory = aiHistory.slice(-AI_HISTORY_MAX);
          }
        }catch(e){}
      }
      // Du lich / khach san: hien nut chon khach san sau cau tra loi (khong chan user).
      if (!opts.isRetry && aiTrip && aiTrip.city){
        try{ aiShowTripForm(aiTrip); }catch(e){}
        try{ aiShowHotelButton(aiTrip); }catch(e){}
      }
    }catch(e){
      if (typing) typing.remove();
      const isTimeout = e && e.message === 'AI_TIMEOUT';
      aiShowError(isTimeout
        ? 'AI phản hồi quá lâu (hơn 2 phút). Bấm nút dưới để thử lại với nhà cung cấp khác.'
        : (e && e.message ? e.message : 'AI hiện không trả lời được, vui lòng thử lại sau.'), true);
      // KHONG pop() tin user khoi lich su: nut reload can cau hoi nay de goi lai.
      // Neu user bo qua va hoi cau moi, cau cu chi con la ngu canh, khong anh huong.
    }finally{
      aiBusy = false;
      if (sendBtn) sendBtn.disabled = false;
    }
  }

  function aiSendFromInput(){
    const input = aiEl('aiInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text || aiBusy) return;
    input.value = '';
    // Khong gan toa do o day nua — aiAsk tu lay GPS + ten dia danh chinh xac
    // (Photon/Nominatim qua Worker) roi gui kem cho AI.
    aiAsk(text, 'qa', '');
  }

  /* --- Du lieu tuyen duong hien tai (de AI phan tich) --- */
  function aiRouteSummaryText(){
    if (typeof currentRouteData === 'undefined' || !currentRouteData) return null;
    const distKm = (currentRouteData.distance || 0) / 1000;
    const durMin = Math.round((currentRouteData.duration || 0) / 60);
    const from = (typeof startPoint !== 'undefined' && startPoint && startPoint.name) || 'Vị trí bắt đầu';
    const to = (typeof endPoint !== 'undefined' && endPoint && endPoint.name) || 'Điểm đến';
    const vehicle = (typeof VEHICLE_LABELS !== 'undefined' && VEHICLE_LABELS[currentVehicleMode]) || currentVehicleMode || 'ô tô';
    const steps = (currentRouteData.legs && currentRouteData.legs[0] && currentRouteData.legs[0].steps) || [];
    const stepLines = steps.slice(0, 5).map(s => {
      const ins = (s.maneuver && s.maneuver.instruction) || s.instruction || '';
      const d = s.distance ? ' (' + (s.distance / 1000).toFixed(1) + ' km)' : '';
      return ins ? '- ' + ins + d : null;
    }).filter(Boolean);
    let txt = 'DỮ LIỆU TUYẾN ĐƯỜNG HIỆN TẠI:\n'
      + '- Từ: ' + from + '\n- Đến: ' + to + '\n'
      + '- Phương tiện: ' + vehicle + '\n'
      + '- Quãng đường: ' + distKm.toFixed(1) + ' km\n'
      + '- Thời gian dự kiến: ' + durMin + ' phút\n'
      + '- Số bước rẽ: ' + steps.length + '\n';
    if (stepLines.length) txt += '- Một số đoạn đầu:\n' + stepLines.join('\n') + '\n';
    return txt;
  }
  async function aiTollAlongRoute(){
    try{
      if (typeof allTollStations === 'undefined') return '';
      if (!allTollStations.length && typeof loadTollStations === 'function'){
        await Promise.race([loadTollStations(), new Promise(r => setTimeout(r, 3000))]);
      }
      if (!allTollStations.length) return '';
      if (typeof currentRouteCoords === 'undefined' || !currentRouteCoords || currentRouteCoords.length < 2) return '';
      const stride = Math.max(1, Math.floor(currentRouteCoords.length / 300));
      const pts = [];
      for (let i = 0; i < currentRouteCoords.length; i += stride) pts.push(currentRouteCoords[i]);
      const found = [];
      for (const st of allTollStations){
        for (const p of pts){
          if (calcDist(st.lat, st.lng, p[0], p[1]) <= 300){ found.push(st.name || 'Trạm thu phí (chưa có tên)'); break; }
        }
      }
      if (!found.length) return '- Trạm thu phí trên tuyến: không có trạm nào trong bán kính 300 m.\n';
      let priceTxt = '';
      try{
        const g = (typeof tollGroupForCurrentVehicle === 'function') ? tollGroupForCurrentVehicle() : { group: 1 };
        if (g.group === 0){
          priceTxt = '  Xe này không mất phí cao tốc.\n';
        } else if (g.group && typeof tollMatchPrices === 'function'){
          const m = await tollMatchPrices(currentRouteCoords, (typeof tollRouteTextFor === 'function' ? tollRouteTextFor({ route: (typeof currentRouteData !== 'undefined' ? currentRouteData : null) }) : ''), g.group);
          const lines = [];
          m.pairs.forEach(x => lines.push(x.item.route + ' · ' + x.item.pair + ': ' + tollFormatVND(x.price)));
          m.fullRoutes.forEach(x => lines.push(x.item.route + ' · toàn tuyến: ' + tollFormatVND(x.price)));
          if (lines.length) priceTxt = '  Giá phí (' + g.label + ', từ bảng GAS): ' + lines.join('; ') + '. Đây là giá toàn tuyến / cặp vào–ra, không phải tổng phí cộng từng trạm.\n';
          else priceTxt = '  Chưa có giá phí cho tuyến này trong bảng GAS (127 dòng) — đừng tự bịa giá.\n';
        }
      }catch(e){}
      return '- Trạm thu phí trên tuyến (' + found.length + '): ' + found.slice(0, 8).join('; ') + (found.length > 8 ? '...' : '') + '.\n' + priceTxt;
    }catch(e){ return ''; }
  }
  function aiWeatherText(){
    const parts = [];
    try{
      const r2 = aiEl('wxNavBarRowRoute');
      if (r2 && r2.style.display !== 'none' && r2.textContent.trim()) parts.push('Thời tiết trên tuyến: ' + r2.textContent.replace(/\s+/g, ' ').trim());
      const ds = aiEl('wxDriveStripText');
      if (ds && ds.textContent.trim()) parts.push('Cảnh báo thời tiết: ' + ds.textContent.replace(/\s+/g, ' ').trim());
    }catch(e){}
    return parts.length ? '- ' + parts.join('\n- ') + '\n' : '';
  }
  async function aiBuildRouteContext(deep){
    const base = aiRouteSummaryText();
    if (!base) return null;
    let txt = base + await aiTollAlongRoute() + aiWeatherText();
    if (deep){
      txt += '- Yêu cầu: phân tích SÂU — giờ khởi hành tốt nhất, có nên đi tuyến này hay chọn tuyến khác, điểm dừng nghỉ/xăng dọc đường, lưu ý an toàn.\n';
    }
    return txt;
  }

  /* --- Chip tac vu nhanh --- */
  async function aiQuickAction(kind){
    openAiSheet();
    const input = aiEl('aiInput');
    if (kind === 'qa'){
      if (input){ input.placeholder = 'Hỏi AI bất cứ điều gì...'; input.focus(); }
      return;
    }
    if (kind === 'place'){
      if (input){
        input.value = 'Gợi ý cho tôi một quán cà phê đẹp, yên tĩnh gần vị trí hiện tại của tôi';
        input.focus();
        try{ input.setSelectionRange(input.value.length, input.value.length); }catch(e){}
      }
      return;
    }
    if (kind === 'plan'){
      if (input){
        input.value = 'Lập kế hoạch đi chơi 1 ngày từ [điểm đi] đến [điểm đến] bằng xe máy, gồm các điểm dừng chân và ăn uống';
        input.focus();
      }
      return;
    }
    if (kind === 'route' || kind === 'advanced'){
      if (aiBusy) return;
      const deep = kind === 'advanced';
      const ctx = await aiBuildRouteContext(deep);
      if (!ctx){
        aiShowError('Chưa có tuyến đường nào. Hãy chọn điểm đi và điểm đến, bấm “Xem tất cả tuyến đường” rồi thử lại.');
        return;
      }
      aiAsk(deep
        ? 'Phân tích SÂU tuyến đường hiện tại của tôi: giờ đi tốt nhất, có nên đi tuyến này không, điểm dừng nghỉ, lưu ý an toàn.'
        : 'Phân tích tuyến đường hiện tại của tôi và cho lời khuyên.', kind, ctx);
    }
  }

  /* --- Mo / dong sheet --- */
  async function openAiSheet(){
    const sheet = aiEl('aiSheet');
    if (!sheet) return;
    if (sheet.classList.contains('open')){ closeAiSheet(); return; }
    sheet.classList.add('open');
    try{ aiUpdateGpsLine(); }catch(e){}
    if (!aiWelcomed){
      aiWelcomed = true;
      let hadHistory = false;
      try{ hadHistory = await aiLoadHistory(); }catch(e){}
      if (!hadHistory) aiAddMsg('ai', 'Chào bạn! Tôi là Trợ lý AI của Đường Việt. Tôi có thể trả lời câu hỏi, gợi ý địa điểm, lập kế hoạch chuyến đi và phân tích tuyến đường của bạn. Bạn cần giúp gì?');
    }
    const input = aiEl('aiInput');
    if (input) setTimeout(() => { try{ input.focus(); }catch(e){} }, 350);
  }
  function closeAiSheet(){
    const sheet = aiEl('aiSheet');
    if (sheet) sheet.classList.remove('open');
  }

  window.openAiSheet = openAiSheet;
  window.closeAiSheet = closeAiSheet;
  // [v133] Handler chuyen da luu (top-level) goi aiAddMsg/aiShowTripForm
  // truc tiep, nhung 2 ham nay chi co trong scope AI, khong co tren window
  // -> module (strict) nem ReferenceError, catch nuot mat -> bang AI mo
  // nhung khong co tin 'Lich trinh da luu' va khong co form chuyen di.
  window.aiAddMsg = aiAddMsg;
  window.aiShowTripForm = aiShowTripForm;
  // [v132] Setter cho handler chuyen da luu (top-level): aiTripData /
  // aiLastPlanText la `let` trong scope AI, ham ngoai scope khong gan truc
  // tiep duoc (module = strict mode -> ReferenceError, bi catch nuot mat).
  window.aiSetTripData = function(d){ aiTripData = d; };
  window.aiSetLastPlanText = function(t){ aiLastPlanText = t; };
  window.aiQuickAction = aiQuickAction;
  window.aiSendFromInput = aiSendFromInput;
  window.aiAsk = aiAsk;
  window.aiRetryWithNextProvider = aiRetryWithNextProvider;

  function aiBindInput(){
    const input = aiEl('aiInput');
    if (!input) return;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter'){ e.preventDefault(); aiSendFromInput(); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aiBindInput);
  else aiBindInput();
})();

// ===== DK OFFLINE GRAPH ROUTER (v202) =====
// Do thi duong theo tinh (build5) tai ve tu Worker -> Tigris, chi duong
// ngay tren may khi mat mang hoac Worker chi duong loi. Pure core
// (decode/merge/snap/A*) khong phu thuoc DOM/fetch, kiem chung bang Node
// voi goi that. Phan browser (loader, UI quan ly goi, fallback) chi chay
// khi co window/document.
const DK_GRAPH_WORKER = 'https://birthday-maps.worldoftankblizt1234.workers.dev';
const DK_GRAPH_CACHE = 'drivekit-graph-v1';
const DK_GRAPH_META_KEY = 'drivekit_graph_packs_v1';
const DK_GRAPH_BBOX_VERSION = 'build5';
// BBox tung goi (lay tu build index, [minLng,minLat,maxLng,maxLat]).
// Chi dung de chon goi theo hanh lang khi manifest dung version build5;
// version khac -> thu tat ca goi da tai.
const DK_GRAPH_BBOXES = {
  'cao-bang': [105.360775, 22.363776, 106.85178, 23.134751],
  'ca-mau': [104.716912, 8.42197, 105.860677, 9.636518],
  'thanh-pho-can-tho': [105.233358, 9.245478, 106.291572, 10.325901],
  'an-giang': [103.458828, 9.29494, 105.570319, 10.999414],
  'dong-thap': [105.189754, 10.139206, 106.781952, 11.095621],
  'vinh-long': [105.685136, 9.532755, 106.789546, 10.335951],
  'gia-lai': [107.356625, 13.012356, 109.36108, 14.695946],
  'dak-lak': [107.415084, 12.177094, 109.453647, 13.694674],
  'lam-dong': [107.198551, 10.486402, 108.966538, 13.020203],
  'khanh-hoa': [108.550281, 8.662944, 112.594284, 12.882122],
  'quang-ngai': [107.288231, 13.907632, 109.146173, 15.432865],
  'thanh-pho-da-nang': [107.202126, 14.962434, 108.7368, 16.21758],
  'thanh-pho-hue': [107.039106, 16.001511, 108.183241, 16.740209],
  'quang-tri': [105.485592, 16.265069, 107.386556, 18.067088],
  'ha-tinh': [105.001067, 17.911591, 106.492949, 18.755729],
  'nghe-an': [103.862081, 18.556129, 105.964855, 20.029058],
  'thanh-hoa': [104.228398, 19.28673, 106.075234, 20.65589],
  'tay-ninh': [105.49955, 10.394974, 106.741788, 11.828714],
  'ninh-binh': [105.592817, 19.867933, 106.571752, 20.701261],
  'hung-yen': [105.896994, 20.253172, 106.633662, 21.007067],
  'thanh-pho-hai-phong': [106.123962, 20.123872, 107.738874, 21.226225],
  'thanh-pho-bac-ninh': [105.884462, 20.969401, 107.0083, 21.625943],
  'phu-tho': [104.836699, 20.314377, 105.855871, 21.718947],
  'thanh-pho-quang-ninh': [106.441702, 20.806444, 108.08114, 21.694799],
  'thai-nguyen': [105.434469, 21.326682, 106.243966, 22.735923],
  'son-la': [103.165171, 20.570285, 105.011938, 21.997217],
  'lai-chau': [102.25522, 21.695207, 103.959932, 22.901938],
  'dien-bien': [102.126802, 20.882011, 103.566215, 22.574497],
  'lao-cai': [103.496988, 21.337879, 105.099208, 22.849185],
  'tuyen-quang': [104.342462, 21.50571, 105.611511, 23.382581],
  'thanh-pho-ha-noi': [105.29427, 20.573377, 106.021376, 21.384744],
  'thanh-pho-dong-nai': [106.283171, 10.613855, 107.575059, 12.317152],
  'thanh-pho-ho-chi-minh': [106.337688, 8.640894, 107.572431, 11.499657],
  'lang-son': [106.095341, 21.346517, 107.384899, 22.44861]
};

// --- Pure core: int scanner (no giant split) ---
function dkGraphScanInts(str, onInt) {
  let v = 0, sign = 1, has = false;
  for (let i = 0, n = str.length; i < n; i++) {
    const c = str.charCodeAt(i);
    if (c === 45) { sign = -1; has = true; }
    else if (c >= 48 && c <= 57) { v = v * 10 + (c - 48); has = true; }
    else if (has) { onInt(v * sign); v = 0; sign = 1; has = false; }
  }
  if (has) onInt(v * sign);
}

// --- Pure core: decode one pack EXACTLY as build_graph.py encodes it ---
// ids: first absolute, rest deltas. xy: interleaved lat/lon 1e6, first pair
// absolute, rest deltas. edges: fromIdx,toIdx,oneway(0=both,1=forward,
// 2=backward),speed,class,nameIdx,nShapePts, then nShapePts delta lat/lon
// pairs (shape excludes first point == fromNode, includes last == toNode).
function dkGraphDecodePack(doc) {
  const n = doc.nNodes | 0;
  const ids = new Float64Array(n);
  const lats = new Float64Array(n);
  const lons = new Float64Array(n);
  let p = 0, prev = 0;
  dkGraphScanInts(String(doc.ids || ''), function (v) {
    if (p === 0) prev = v; else prev += v;
    if (p < n) ids[p++] = prev;
  });
  let q = 0, plat = 0, plon = 0, isLat = true;
  dkGraphScanInts(String(doc.xy || ''), function (v) {
    if (isLat) { if (q === 0) plat = v; else plat += v; lats[q] = plat / 1e6; }
    else { if (q === 0) plon = v; else plon += v; lons[q] = plon / 1e6; q++; }
    isLat = !isLat;
  });
  const eFrom = [], eTo = [], eOw = [], eSpd = [], eCls = [], eName = [];
  const eShapeOff = [], eShapeN = [], eLen = [];
  const shapeLat = [], shapeLon = [];
  const head = [0, 0, 0, 0, 0, 0, 0];
  let hi = 0, npts = 0, shp = 0, shapeStart = 0;
  let pla = 0, plo = 0, segLa = 0, segLo = 0, edgeLen = 0;
  let isLatTok = true, dLat = 0;
  let fi = 0, ti = 0, ow = 0, spd = 0, cls = 0, ni = -1;
  function finishEdge() {
    eFrom.push(fi); eTo.push(ti); eOw.push(ow); eSpd.push(spd); eCls.push(cls); eName.push(ni);
    eShapeOff.push(shapeStart); eShapeN.push(npts + 1); eLen.push(edgeLen);
  }
  dkGraphScanInts(String(doc.edges || ''), function (v) {
    if (hi < 7) {
      head[hi++] = v;
      if (hi === 7) {
        fi = head[0]; ti = head[1]; ow = head[2]; spd = head[3]; cls = head[4]; ni = head[5]; npts = head[6];
        shapeStart = shapeLat.length;
        pla = lats[fi]; plo = lons[fi];
        segLa = pla; segLo = plo;
        shapeLat.push(pla); shapeLon.push(plo);
        edgeLen = 0; shp = 0; isLatTok = true;
        if (npts <= 0) { finishEdge(); hi = 0; }
      }
      return;
    }
    if (isLatTok) { dLat = v; isLatTok = false; return; }
    pla += dLat / 1e6; plo += v / 1e6;
    edgeLen += 111320.0 * Math.hypot(pla - segLa, (plo - segLo) * Math.cos(segLa * Math.PI / 180));
    segLa = pla; segLo = plo;
    shapeLat.push(pla); shapeLon.push(plo);
    shp++;
    isLatTok = true;
    if (shp >= npts) { finishEdge(); hi = 0; }
  });
  return {
    code: doc.code, name: doc.name, bbox: doc.bbox,
    ids: ids, lats: lats, lons: lons,
    eFrom: Int32Array.from(eFrom), eTo: Int32Array.from(eTo),
    eOw: Uint8Array.from(eOw), eSpd: Uint8Array.from(eSpd),
    eCls: Uint8Array.from(eCls), eName: Int32Array.from(eName),
    eShapeOff: Int32Array.from(eShapeOff), eShapeN: Int32Array.from(eShapeN),
    eLen: Float64Array.from(eLen),
    shapeLat: Float64Array.from(shapeLat), shapeLon: Float64Array.from(shapeLon),
    names: Array.isArray(doc.names) ? doc.names : []
  };
}

// --- Pure core: stitch packs by global OSM node id ---
function dkGraphMerge(packs) {
  const gidx = new Map();
  const lats = [], lons = [];
  const eFrom = [], eTo = [], eOw = [], eSpd = [], eCls = [], eName = [];
  const eShapeOff = [], eShapeN = [], eLen = [];
  const shapeLat = [], shapeLon = [];
  for (const pk of packs) {
    const remap = new Int32Array(pk.ids.length);
    for (let k = 0; k < pk.ids.length; k++) {
      const oid = pk.ids[k];
      let g = gidx.get(oid);
      if (g === undefined) { g = lats.length; gidx.set(oid, g); lats.push(pk.lats[k]); lons.push(pk.lons[k]); }
      remap[k] = g;
    }
    const ne = pk.eFrom.length;
    for (let e = 0; e < ne; e++) {
      eFrom.push(remap[pk.eFrom[e]]); eTo.push(remap[pk.eTo[e]]);
      eOw.push(pk.eOw[e]); eSpd.push(pk.eSpd[e]); eCls.push(pk.eCls[e]);
      eName.push(pk.names[pk.eName[e]] || null);
      eShapeOff.push(shapeLat.length); eShapeN.push(pk.eShapeN[e]); eLen.push(pk.eLen[e]);
      const so = pk.eShapeOff[e], sn = pk.eShapeN[e];
      for (let s = 0; s < sn; s++) { shapeLat.push(pk.shapeLat[so + s]); shapeLon.push(pk.shapeLon[so + s]); }
    }
  }
  return {
    lats: lats, lons: lons,
    eFrom: eFrom, eTo: eTo, eOw: eOw, eSpd: eSpd, eCls: eCls, eName: eName,
    eShapeOff: eShapeOff, eShapeN: eShapeN, eLen: eLen,
    shapeLat: shapeLat, shapeLon: shapeLon,
    _prepared: false, _adj: null, _streets: null, _snapIndex: null
  };
}

// --- Pure core: CSR adjacency (directed per oneway mask) ---
function dkGraphBuildAdj(g) {
  const n = g.lats.length, m = g.eFrom.length;
  const deg = new Int32Array(n);
  for (let e = 0; e < m; e++) {
    if (g.eOw[e] === 0 || g.eOw[e] === 1) deg[g.eFrom[e]]++;
    if (g.eOw[e] === 0 || g.eOw[e] === 2) deg[g.eTo[e]]++;
  }
  const off = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) off[i + 1] = off[i] + deg[i];
  const total = off[n];
  const to = new Int32Array(total), tim = new Float64Array(total), ei = new Int32Array(total);
  const cur = Int32Array.from(off);
  for (let e = 0; e < m; e++) {
    const t = g.eLen[e] / (g.eSpd[e] * 1000 / 3600);
    if (g.eOw[e] === 0 || g.eOw[e] === 1) { const k = cur[g.eFrom[e]]++; to[k] = g.eTo[e]; tim[k] = t; ei[k] = e; }
    if (g.eOw[e] === 0 || g.eOw[e] === 2) { const k = cur[g.eTo[e]]++; to[k] = g.eFrom[e]; tim[k] = t; ei[k] = e; }
  }
  return { off: off, to: to, tim: tim, ei: ei };
}

// --- Pure core: snap grid index (cell 0.02 deg, edge bbox expanded 0.02) ---
const DK_GRAPH_SNAP_CELL = 0.02;
function dkGraphBuildSnapIndex(g, streetIdx) {
  const cell = DK_GRAPH_SNAP_CELL;
  const map = new Map();
  for (const ei of streetIdx) {
    const so = g.eShapeOff[ei], sn = g.eShapeN[ei];
    let minla = Infinity, maxla = -Infinity, minlo = Infinity, maxlo = -Infinity;
    for (let s = 0; s < sn; s++) {
      const la = g.shapeLat[so + s], lo = g.shapeLon[so + s];
      if (la < minla) minla = la; if (la > maxla) maxla = la;
      if (lo < minlo) minlo = lo; if (lo > maxlo) maxlo = lo;
    }
    const c0 = Math.floor((minla - cell) / cell), c1 = Math.floor((maxla + cell) / cell);
    const r0 = Math.floor((minlo - cell) / cell), r1 = Math.floor((maxlo + cell) / cell);
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
      const k = c + ',' + r;
      let arr = map.get(k);
      if (!arr) { arr = []; map.set(k, arr); }
      arr.push(ei);
    }
  }
  return map;
}

function dkGraphPrepareGraph(g) {
  if (g._prepared) return g;
  g._adj = dkGraphBuildAdj(g);
  const streets = [];
  for (let e = 0; e < g.eFrom.length; e++) if (g.eCls[e] <= 7) streets.push(e);
  g._streets = streets;
  g._snapIndex = dkGraphBuildSnapIndex(g, streets);
  g._prepared = true;
  return g;
}

// --- Pure core: closest point on segment (degrees, equirect approx) ---
function dkGraphSegProj(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const L2 = dx * dx + dy * dy;
  if (L2 === 0) return [ax, ay, 0];
  let t = ((px - ax) * dx + (py - ay) * dy) / L2;
  t = t < 0 ? 0 : (t > 1 ? 1 : t);
  return [ax + t * dx, ay + t * dy, t];
}

// --- Pure core: snap to nearest STREET edge (cls<=7), projection on shape ---
function dkGraphSnapEdge(g, lat, lon) {
  dkGraphPrepareGraph(g);
  const coslat = Math.cos(lat * Math.PI / 180);
  const cell = DK_GRAPH_SNAP_CELL;
  let cand = g._snapIndex.get(Math.floor(lat / cell) + ',' + Math.floor(lon / cell));
  if (!cand || !cand.length) cand = g._streets;
  let best = null;
  for (let ci = 0; ci < cand.length; ci++) {
    const ei = cand[ci];
    const so = g.eShapeOff[ei], sn = g.eShapeN[ei];
    let minla = Infinity, maxla = -Infinity, minlo = Infinity, maxlo = -Infinity;
    for (let s = 0; s < sn; s++) {
      const la = g.shapeLat[so + s], lo = g.shapeLon[so + s];
      if (la < minla) minla = la; if (la > maxla) maxla = la;
      if (lo < minlo) minlo = lo; if (lo > maxlo) maxlo = lo;
    }
    if (lat < minla - 0.02 || lat > maxla + 0.02 || lon < minlo - 0.02 || lon > maxlo + 0.02) continue;
    const total = g.eLen[ei];
    let cum = 0;
    for (let s = 0; s < sn - 1; s++) {
      const la1 = g.shapeLat[so + s], lo1 = g.shapeLon[so + s];
      const la2 = g.shapeLat[so + s + 1], lo2 = g.shapeLon[so + s + 1];
      const seglen = 111320.0 * Math.hypot(la2 - la1, (lo2 - lo1) * coslat);
      const pr = dkGraphSegProj(lat, lon, la1, lo1, la2, lo2);
      const d = 111320.0 * Math.hypot(lat - pr[0], (lon - pr[1]) * coslat);
      if (best === null || d < best.dist) {
        const frac = total > 0 ? (cum + pr[2] * seglen) / total : 0;
        best = { edge: ei, dist: d, frac: frac, dFrom: frac * total, dTo: (1 - frac) * total, snapLat: pr[0], snapLon: pr[1] };
      }
      cum += seglen;
    }
  }
  return best;
}

// --- Pure core: binary heap (parallel f/node arrays) ---
function dkGraphHeapPush(hf, hu, f, u) {
  hf.push(f); hu.push(u);
  let i = hf.length - 1;
  while (i > 0) {
    const par = (i - 1) >> 1;
    if (hf[par] <= hf[i]) break;
    const tf = hf[par]; hf[par] = hf[i]; hf[i] = tf;
    const tu = hu[par]; hu[par] = hu[i]; hu[i] = tu;
    i = par;
  }
}
function dkGraphHeapPop(hf, hu) {
  const topF = hf[0], topU = hu[0];
  const lastF = hf.pop(), lastU = hu.pop();
  if (hf.length) {
    hf[0] = lastF; hu[0] = lastU;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1, r = l + 1;
      let s = i;
      if (l < hf.length && hf[l] < hf[s]) s = l;
      if (r < hf.length && hf[r] < hf[s]) s = r;
      if (s === i) break;
      const tf = hf[s]; hf[s] = hf[i]; hf[i] = tf;
      const tu = hu[s]; hu[s] = hu[i]; hu[i] = tu;
      i = s;
    }
  }
  return [topF, topU];
}

// --- Pure core: A* (time weights, straight-line / 130 kmh heuristic) ---
function dkGraphAstar(g, adj, start, goals) {
  const n = g.lats.length;
  const gScore = new Float64Array(n).fill(Infinity);
  const prevNode = new Int32Array(n).fill(-1);
  const prevEdge = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  for (let k = 0; k < goals.length; k++) if (goals[k] === start) return { goal: start, time: 0, prevNode: prevNode, prevEdge: prevEdge };
  const glats = [], glons = [];
  for (let k = 0; k < goals.length; k++) { glats.push(g.lats[goals[k]]); glons.push(g.lons[goals[k]]); }
  function h(i) {
    let best = Infinity;
    for (let k = 0; k < glats.length; k++) {
      const dlat = g.lats[i] - glats[k];
      const dlon = (g.lons[i] - glons[k]) * Math.cos(glats[k] * Math.PI / 180);
      const d = 111320.0 * Math.hypot(dlat, dlon) / (130 * 1000 / 3600);
      if (d < best) best = d;
    }
    return best;
  }
  const hf = [], hu = [];
  gScore[start] = 0;
  dkGraphHeapPush(hf, hu, h(start), start);
  while (hf.length) {
    const popped = dkGraphHeapPop(hf, hu);
    const u = popped[1];
    if (closed[u]) continue;
    closed[u] = 1;
    for (let k = 0; k < goals.length; k++) if (u === goals[k]) return { goal: u, time: gScore[u], prevNode: prevNode, prevEdge: prevEdge };
    const gu = gScore[u];
    for (let k = adj.off[u]; k < adj.off[u + 1]; k++) {
      const v = adj.to[k];
      const ng = gu + adj.tim[k];
      if (ng < gScore[v]) {
        gScore[v] = ng;
        prevNode[v] = u; prevEdge[v] = adj.ei[k];
        dkGraphHeapPush(hf, hu, ng + h(v), v);
      }
    }
  }
  return null;
}

function dkGraphPathEdges(prevNode, prevEdge, start, goal) {
  const edges = [];
  let u = goal;
  while (u !== start) {
    const e = prevEdge[u];
    if (e < 0) return null;
    edges.push(e);
    u = prevNode[u];
  }
  edges.reverse();
  return edges;
}

// --- Pure core: shape slice between two fractions (forward order) ---
function dkGraphShapeSlice(g, ei, f0, f1) {
  const so = g.eShapeOff[ei], sn = g.eShapeN[ei], total = g.eLen[ei];
  if (sn <= 1 || total <= 0) return [[g.shapeLat[so], g.shapeLon[so]]];
  const d0 = f0 * total, d1 = f1 * total;
  const pts = [];
  let cum = 0, started = false;
  for (let s = 0; s < sn - 1; s++) {
    const la1 = g.shapeLat[so + s], lo1 = g.shapeLon[so + s];
    const la2 = g.shapeLat[so + s + 1], lo2 = g.shapeLon[so + s + 1];
    const seg = 111320.0 * Math.hypot(la2 - la1, (lo2 - lo1) * Math.cos(la1 * Math.PI / 180));
    const segEnd = cum + seg;
    if (!started && segEnd >= d0) {
      const t = seg > 0 ? (d0 - cum) / seg : 0;
      pts.push([la1 + (la2 - la1) * t, lo1 + (lo2 - lo1) * t]);
      started = true;
    }
    if (segEnd >= d1) {
      const t = seg > 0 ? (d1 - cum) / seg : 0;
      pts.push([la1 + (la2 - la1) * t, lo1 + (lo2 - lo1) * t]);
      return pts;
    }
    if (started) pts.push([la2, lo2]);
    cum = segEnd;
  }
  const lastLa = g.shapeLat[so + sn - 1], lastLo = g.shapeLon[so + sn - 1];
  if (!pts.length || pts[pts.length - 1][0] !== lastLa || pts[pts.length - 1][1] !== lastLo) pts.push([lastLa, lastLo]);
  return pts;
}

// --- Pure core: route with direction-aware edge snapping (reference rules) ---
function dkGraphRoute(g, aLat, aLon, bLat, bLon) {
  dkGraphPrepareGraph(g);
  const sa = dkGraphSnapEdge(g, aLat, aLon);
  const sb = dkGraphSnapEdge(g, bLat, bLon);
  if (!sa || !sb) return null;
  const ea = sa.edge, eb = sb.edge;
  const startOpts = [];
  if (g.eOw[ea] === 0 || g.eOw[ea] === 2) startOpts.push([g.eFrom[ea], sa.dFrom]);
  if (g.eOw[ea] === 0 || g.eOw[ea] === 1) startOpts.push([g.eTo[ea], sa.dTo]);
  const goalOpts = [];
  if (g.eOw[eb] === 0 || g.eOw[eb] === 1) goalOpts.push([g.eFrom[eb], sb.dFrom]);
  if (g.eOw[eb] === 0 || g.eOw[eb] === 2) goalOpts.push([g.eTo[eb], sb.dTo]);
  let best = null;
  for (const sopt of startOpts) {
    const nodeA = sopt[0], partialA = sopt[1];
    const ca = partialA / (g.eSpd[ea] * 1000 / 3600);
    for (const gopt of goalOpts) {
      const nodeB = gopt[0], partialB = gopt[1];
      const cb = partialB / (g.eSpd[eb] * 1000 / 3600);
      const r = dkGraphAstar(g, g._adj, nodeA, [nodeB]);
      if (!r) continue;
      const total = ca + r.time + cb;
      if (!best || total < best.total) best = { total: total, nodeA: nodeA, nodeB: nodeB, path: r };
    }
  }
  if (!best) return null;
  const pathEdges = dkGraphPathEdges(best.path.prevNode, best.path.prevEdge, best.nodeA, best.nodeB);
  if (!pathEdges) return null;
  let coords;
  if (best.nodeA === g.eTo[ea]) coords = dkGraphShapeSlice(g, ea, sa.frac, 1);
  else coords = dkGraphShapeSlice(g, ea, 0, sa.frac).reverse();
  let cur = best.nodeA;
  for (const e of pathEdges) {
    let pts;
    if (g.eFrom[e] === cur) { pts = dkGraphShapeSlice(g, e, 0, 1); cur = g.eTo[e]; }
    else { pts = dkGraphShapeSlice(g, e, 0, 1).reverse(); cur = g.eFrom[e]; }
    for (let i = 1; i < pts.length; i++) coords.push(pts[i]);
  }
  let tail;
  if (best.nodeB === g.eFrom[eb]) tail = dkGraphShapeSlice(g, eb, 0, sb.frac);
  else tail = dkGraphShapeSlice(g, eb, sb.frac, 1).reverse();
  for (let i = 1; i < tail.length; i++) coords.push(tail[i]);
  const clean = [];
  for (const c of coords) {
    const last = clean[clean.length - 1];
    if (last && Math.abs(last[0] - c[0]) < 1e-9 && Math.abs(last[1] - c[1]) < 1e-9) continue;
    clean.push(c);
  }
  if (clean.length) { clean[0] = [sa.snapLat, sa.snapLon]; clean[clean.length - 1] = [sb.snapLat, sb.snapLon]; }
  let lenM = 0;
  for (const e of pathEdges) lenM += g.eLen[e];
  lenM += (best.nodeA === g.eTo[ea] ? sa.dTo : sa.dFrom) + (best.nodeB === g.eFrom[eb] ? sb.dFrom : sb.dTo);
  return { timeS: best.total, lenM: lenM, coords: clean, startSnap: sa, goalSnap: sb };
}

// --- Browser: state ---
var dkGraphOpen = false;
var dkGraphRenderSeq = 0;
var dkGraphManifestCache = null;
var dkGraphLoaded = null;

function dkGraphMeta() {
  try {
    const raw = localStorage.getItem(DK_GRAPH_META_KEY);
    if (!raw) return {};
    const j = JSON.parse(raw);
    return (j && typeof j === 'object') ? j : {};
  } catch (e) { return {}; }
}
function dkGraphSaveMeta(m) {
  try { localStorage.setItem(DK_GRAPH_META_KEY, JSON.stringify(m)); } catch (e) {}
}
function dkGraphPackUrl(pack) { return DK_GRAPH_WORKER + '/api/graph/' + pack.file; }

// --- Browser: manifest (network first, Cache Storage fallback) ---
async function dkGraphManifest() {
  if (dkGraphManifestCache) return dkGraphManifestCache;
  const url = DK_GRAPH_WORKER + '/api/graph/index.json';
  let cache = null;
  try { if (typeof caches !== 'undefined') cache = await caches.open(DK_GRAPH_CACHE); } catch (e) {}
  try {
    const res = await fetch(url);
    if (res.ok) {
      const j = await res.json();
      dkGraphManifestCache = j;
      try { if (cache) await cache.put(url, new Response(JSON.stringify(j), { headers: { 'Content-Type': 'application/json' } })); } catch (e) {}
      return j;
    }
  } catch (e) {}
  try {
    if (cache) {
      const hit = await cache.match(url);
      if (hit) { const j = await hit.json(); dkGraphManifestCache = j; return j; }
    }
  } catch (e) {}
  throw new Error('no-manifest');
}

async function dkGraphSha256Hex(buf) {
  const d = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(d)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}

// --- Browser: fetch one pack (cache first, sha256 verify, progress) ---
async function dkGraphFetchPackBytes(pack, onProgress, signal) {
  const url = dkGraphPackUrl(pack);
  let cache = null;
  try { if (typeof caches !== 'undefined') cache = await caches.open(DK_GRAPH_CACHE); } catch (e) {}
  if (cache) {
    try {
      const hit = await cache.match(url);
      if (hit) {
        const buf = await hit.arrayBuffer();
        if (await dkGraphSha256Hex(buf) === pack.sha256) return buf;
        try { await cache.delete(url); } catch (e) {}
      }
    } catch (e) {}
  }
  const res = await fetch(url, signal ? { signal: signal } : undefined);
  if (!res.ok) throw new Error('pack-http-' + res.status);
  const total = pack.bytes_gz || 0;
  let buf;
  if (res.body && typeof res.body.getReader === 'function' && total > 0) {
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const step = await reader.read();
      if (step.done) break;
      chunks.push(step.value); got += step.value.byteLength;
      if (onProgress) { try { onProgress(got, total); } catch (e) {} }
    }
    const all = new Uint8Array(got);
    let off = 0;
    for (const c of chunks) { all.set(c, off); off += c.byteLength; }
    buf = all.buffer;
  } else {
    buf = await res.arrayBuffer();
  }
  if (await dkGraphSha256Hex(buf) !== pack.sha256) throw new Error('pack-sha-mismatch');
  try { if (cache) await cache.put(url, new Response(buf.slice(0), { headers: { 'Content-Type': 'application/gzip' } })); } catch (e) {}
  return buf;
}

async function dkGraphGunzipJson(buf) {
  if (typeof DecompressionStream !== 'function') throw new Error('no-decompress');
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  const text = await new Response(stream).text();
  return JSON.parse(text);
}

async function dkGraphEnsureGraph(slugs) {
  const key = slugs.join(',');
  if (dkGraphLoaded && dkGraphLoaded.key === key) return dkGraphLoaded;
  const man = await dkGraphManifest();
  const bySlug = {};
  man.packs.forEach(function (p) { bySlug[p.slug] = p; });
  const packs = [];
  for (const s of slugs) {
    const pack = bySlug[s];
    if (!pack) continue;
    const buf = await dkGraphFetchPackBytes(pack);
    const doc = await dkGraphGunzipJson(buf);
    packs.push(dkGraphDecodePack(doc));
  }
  if (!packs.length) throw new Error('no-packs-loaded');
  const g = dkGraphMerge(packs);
  dkGraphPrepareGraph(g);
  dkGraphLoaded = { key: key, graph: g, packs: slugs.slice() };
  return dkGraphLoaded;
}

// --- Browser: corridor pack selection (bbox table, build5 only) ---
function dkGraphCorridorSlugs(man, downloaded, a, b) {
  if (!man || man.version !== DK_GRAPH_BBOX_VERSION) return Object.keys(downloaded);
  const pad = 0.1;
  const minLat = Math.min(a.lat, b.lat) - pad, maxLat = Math.max(a.lat, b.lat) + pad;
  const minLon = Math.min(a.lng, b.lng) - pad, maxLon = Math.max(a.lng, b.lng) + pad;
  const out = [];
  man.packs.forEach(function (p) {
    if (!downloaded[p.slug]) return;
    const bb = DK_GRAPH_BBOXES[p.slug];
    if (!bb) { out.push(p.slug); return; }
    if (bb[2] < minLon || bb[0] > maxLon || bb[3] < minLat || bb[1] > maxLat) return;
    out.push(p.slug);
  });
  return out;
}

// --- Browser: offline route attempt -> same route object shape as apiRoute ---
async function dkGraphTryOffline(origin, dest, mode) {
  try {
    if (typeof caches === 'undefined' || typeof crypto === 'undefined' || !crypto.subtle) return { error: 'no-cache-api' };
    const man = await dkGraphManifest();
    const meta = dkGraphMeta();
    const downloaded = {};
    man.packs.forEach(function (p) { if (meta[p.slug] && meta[p.slug].downloaded) downloaded[p.slug] = true; });
    const slugs = Object.keys(downloaded);
    if (!slugs.length) return { error: 'no-packs' };
    const corridor = dkGraphCorridorSlugs(man, downloaded, origin, dest);
    if (!corridor.length) return { error: 'no-coverage' };
    let loaded = await dkGraphEnsureGraph(corridor);
    let r = dkGraphRoute(loaded.graph, origin.lat, origin.lng, dest.lat, dest.lng);
    if (!r && slugs.length > corridor.length) {
      loaded = await dkGraphEnsureGraph(slugs);
      r = dkGraphRoute(loaded.graph, origin.lat, origin.lng, dest.lat, dest.lng);
    }
    if (!r) return { error: 'no-coverage' };
    return { routes: [{ geometry: { coordinates: r.coords }, distance: Math.round(r.lenM), duration: Math.round(r.timeS), legs: [{ steps: [] }], provider: 'Offline', mode: mode || 'driving' }] };
  } catch (e) {
    return { error: 'failed', message: (e && e.message) || String(e) };
  }
}

// --- Browser: pack manager UI (sheet follows dkOffSheet conventions) ---
function dkGraphFmtMB(n) {
  try { if (typeof dkOffFmtBytes === 'function') return dkOffFmtBytes(n); } catch (e) {}
  return (n / 1048576).toFixed(1) + ' MB';
}
function dkGraphEsc(s) {
  try { if (typeof dkOffEsc === 'function') return dkOffEsc(s); } catch (e) {}
  return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
}

async function dkGraphRenderList() {
  const listEl = document.getElementById('dkGraphList');
  const statusEl = document.getElementById('dkGraphStatus');
  if (!listEl) return;
  const seq = ++dkGraphRenderSeq;
  if (statusEl) statusEl.textContent = 'Đang tải danh mục gói…';
  listEl.innerHTML = '';
  let man;
  try { man = await dkGraphManifest(); }
  catch (e) {
    if (seq !== dkGraphRenderSeq) return;
    if (statusEl) statusEl.textContent = 'Không tải được danh mục. Cần mạng lần đầu để lấy danh sách gói.';
    listEl.innerHTML = '<div style="text-align:center; padding:16px 0;"><button onclick="dkGraphRenderList()" style="padding:10px 18px; border-radius:999px; border:none; background:var(--primary); color:#fff; font-weight:700;">Thử lại</button></div>';
    return;
  }
  if (seq !== dkGraphRenderSeq) return;
  const meta = dkGraphMeta();
  // Reconcile: bo meta cua goi khong con trong Cache Storage.
  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(DK_GRAPH_CACHE);
      let changed = false;
      for (const p of man.packs) {
        if (meta[p.slug] && meta[p.slug].downloaded) {
          const hit = await cache.match(dkGraphPackUrl(p));
          if (!hit) { delete meta[p.slug]; changed = true; }
        }
      }
      if (changed) dkGraphSaveMeta(meta);
    }
  } catch (e) {}
  if (seq !== dkGraphRenderSeq) return;
  let doneCount = 0;
  for (const p of man.packs) { if (meta[p.slug] && meta[p.slug].downloaded) doneCount++; }
  const offlineNow = (typeof navigator !== 'undefined' && navigator.onLine === false);
  const rows = man.packs.map(function (p) {
    const dl = !!(meta[p.slug] && meta[p.slug].downloaded);
    const size = dkGraphFmtMB(p.bytes_gz || 0);
    const state = dl ? '<span style="color:var(--success);">Đã tải • ' + size + '</span>' : '<span style="color:var(--text-muted);">' + size + ' • chưa tải</span>';
    const btn = dl
      ? '<button' + (dkGraphBusy ? ' disabled' : '') + ' onclick="dkGraphDelete(\'' + p.slug + '\')" style="padding:6px 10px; border-radius:8px; border:1px solid var(--danger); background:transparent; color:var(--danger);' + (dkGraphBusy ? ' opacity:0.55;' : '') + '">Xoá</button>'
      : '<button' + (dkGraphBusy ? ' disabled' : '') + ' onclick="dkGraphDownload(\'' + p.slug + '\')" style="padding:6px 10px; border-radius:8px; border:none; background:var(--primary); color:#fff;' + (dkGraphBusy ? ' opacity:0.55;' : '') + '">Tải</button>';
    return '<div style="display:flex; align-items:center; gap:8px; padding:10px 0; border-bottom:1px solid var(--border);">'
      + '<div style="flex:1; min-width:0;"><div style="font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + dkGraphEsc(p.name) + '</div>'
      + '<div style="font-size:0.8rem;">' + state + ' <span id="dkGraphProg-' + p.slug + '"></span></div></div>' + btn + '</div>';
  }).join('');
  listEl.innerHTML = dkGraphAllRowHtml(man, meta, offlineNow) + (rows || '<div style="text-align:center; color:var(--text-muted); padding:16px 0;">Chưa có gói nào.</div>');
  if (statusEl) statusEl.textContent = 'Tổng ' + man.total_packs + ' tỉnh • ' + dkGraphFmtMB(man.total_bytes_gz || 0) + ' • đã tải ' + doneCount + '/' + man.total_packs + '. Chỉ đường ngoại tuyến dùng đồ thị đã tải trên máy.';
  dkGraphRenderStorage();
}

function dkGraphRenderStorage() {
  const el = document.getElementById('dkGraphStorage');
  if (!el) return;
  if (!(navigator.storage && navigator.storage.estimate)) { el.textContent = ''; return; }
  navigator.storage.estimate().then(function (q) {
    el.textContent = 'Bộ nhớ DriveKit đang dùng: ' + dkGraphFmtMB(q.usage || 0) + (q.quota ? ' / ' + dkGraphFmtMB(q.quota) : '');
  }).catch(function () {});
}

async function dkGraphDownloadOne(slug, signal, onProgress) {
  const man = await dkGraphManifest();
  const pack = man.packs.find(function (p) { return p.slug === slug; });
  if (!pack) throw new Error('unknown-pack');
  const progEl = document.getElementById('dkGraphProg-' + slug);
  const buf = await dkGraphFetchPackBytes(pack, function (got, total) {
    if (progEl) progEl.textContent = 'Đang tải… ' + Math.round(got / total * 100) + '%';
    if (onProgress) { try { onProgress(got, total); } catch (e) {} }
  }, signal);
  await dkGraphGunzipJson(buf);
  const meta = dkGraphMeta();
  meta[slug] = { downloaded: true, file: pack.file, bytes_gz: pack.bytes_gz, sha256: pack.sha256, at: Date.now() };
  dkGraphSaveMeta(meta);
  dkGraphLoaded = null;
  return pack;
}

async function dkGraphDeleteOne(slug) {
  const man = await dkGraphManifest();
  const pack = man.packs.find(function (p) { return p.slug === slug; });
  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(DK_GRAPH_CACHE);
      if (pack) await cache.delete(dkGraphPackUrl(pack));
    }
  } catch (e) {}
  const meta = dkGraphMeta();
  delete meta[slug];
  dkGraphSaveMeta(meta);
  dkGraphLoaded = null;
}

// --- Browser: "Ca nuoc" download-all (tuan tu, bo qua goi da tai, loi 1 goi khong dung ca dot) ---
var dkGraphBusy = false;
var dkGraphAllState = { running: false, done: 0, total: 0, current: null, currentPct: 0, failed: [], cancelled: false };
var dkGraphAllAbort = null;

// DOM-free: slug can tai, theo thu tu manifest (goi chua co trong meta).
function dkGraphAllMissing(packs, downloaded) {
  const out = [];
  for (const p of (packs || [])) { if (!downloaded[p.slug]) out.push(p.slug); }
  return out;
}
// DOM-free: slug loi van chua tai (tap de thu lai).
function dkGraphAllRetryList(failed, downloaded) {
  const out = [];
  for (const s of (failed || [])) { if (!downloaded[s]) out.push(s); }
  return out;
}
// DOM-free: chay queue tuan tu; 1 goi loi khong bao gio dung ca dot.
// worker(slug) tai 1 goi; hooks: shouldStop(), isCancel(err), onDone(slug), onFailed(slug, err).
async function dkGraphAllRunQueue(queue, worker, hooks) {
  const h = hooks || {};
  const failed = [];
  let stopped = false;
  for (const slug of (queue || [])) {
    if (h.shouldStop && h.shouldStop()) { stopped = true; break; }
    try {
      await worker(slug);
      if (h.onDone) { try { h.onDone(slug); } catch (e) {} }
    } catch (e) {
      if (h.isCancel && h.isCancel(e)) { stopped = true; break; }
      failed.push(slug);
      if (h.onFailed) { try { h.onFailed(slug, e); } catch (e2) {} }
    }
  }
  return { failed: failed, stopped: stopped };
}
function dkGraphAllTotalBytes(man) {
  if (man && man.total_bytes_gz) return man.total_bytes_gz;
  let sum = 0;
  if (man && man.packs) { for (const p of man.packs) sum += (p.bytes_gz || 0); }
  return sum;
}
function dkGraphPackName(man, slug) {
  if (man && man.packs) { for (const p of man.packs) { if (p.slug === slug) return p.name || slug; } }
  return slug;
}
function dkGraphAllRowHtml(man, meta, offline) {
  const packs = (man && man.packs) || [];
  let doneCount = 0;
  const downloaded = {};
  for (const p of packs) { if (meta[p.slug] && meta[p.slug].downloaded) { downloaded[p.slug] = true; doneCount++; } }
  const total = packs.length;
  const st = dkGraphAllState;
  const failed = dkGraphAllRetryList(st.failed, downloaded);
  const totalSize = dkGraphFmtMB(dkGraphAllTotalBytes(man));
  const btnDl = 'style="padding:6px 10px; border-radius:8px; border:none; background:var(--primary); color:#fff;"';
  const btnDel = 'style="padding:6px 10px; border-radius:8px; border:1px solid var(--danger); background:transparent; color:var(--danger);"';
  const btnDis = 'disabled style="padding:6px 10px; border-radius:8px; border:none; background:var(--primary); color:#fff; opacity:0.55;"';
  let sub, btn;
  if (st.running) {
    sub = 'Đang tải ' + st.done + '/' + st.total + (st.current ? ' • ' + dkGraphEsc(dkGraphPackName(man, st.current)) : '') + ' <span id="dkGraphAllProg"></span>';
    btn = '<button id="dkGraphAllBtn" onclick="dkGraphCancelAll()" style="padding:6px 10px; border-radius:8px; border:none; background:var(--danger); color:#fff;">Dừng</button>';
  } else if (total > 0 && doneCount >= total) {
    sub = 'Đã tải đủ ' + total + ' gói • ' + totalSize;
    btn = '<button onclick="dkGraphDeleteAll()" ' + btnDel + '>Xoá cả nước</button>';
  } else if (failed.length) {
    sub = failed.length + ' gói tải lỗi • đã tải ' + doneCount + '/' + total + ' • ' + totalSize;
    btn = offline
      ? '<button ' + btnDis + '>Thử lại ' + failed.length + ' gói lỗi</button>'
      : '<button onclick="dkGraphDownloadAll(true)" ' + btnDl + '>Thử lại ' + failed.length + ' gói lỗi</button>';
  } else if (offline) {
    sub = 'Đã tải ' + doneCount + '/' + total + ' gói • ' + totalSize + ' • Cần mạng để tải gói.';
    btn = '<button ' + btnDis + '>Tải cả nước</button>';
  } else {
    sub = 'Đã tải ' + doneCount + '/' + total + ' gói • ' + totalSize;
    btn = '<button onclick="dkGraphDownloadAll()" ' + btnDl + '>Tải cả nước</button>';
  }
  return '<div style="display:flex; align-items:center; gap:8px; padding:10px 0; border-bottom:1px solid var(--border);">'
    + '<div style="flex:1; min-width:0;"><div style="font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Cả nước</div>'
    + '<div style="font-size:0.8rem;">' + sub + '</div></div>' + btn + '</div>';
}
async function dkGraphDownloadAll(retryOnly) {
  if (dkGraphBusy || dkGraphAllState.running) {
    try { if (typeof showCustomToast === 'function') showCustomToast('Đang có lượt tải khác, đợi xong đã.', 'info'); } catch (e) {}
    return;
  }
  let man;
  try { man = await dkGraphManifest(); }
  catch (e) {
    try { if (typeof showCustomToast === 'function') showCustomToast('Không tải được danh mục gói.', 'danger'); } catch (e2) {}
    return;
  }
  const meta = dkGraphMeta();
  const downloaded = {};
  man.packs.forEach(function (p) { if (meta[p.slug] && meta[p.slug].downloaded) downloaded[p.slug] = true; });
  const queue = retryOnly ? dkGraphAllRetryList(dkGraphAllState.failed, downloaded) : dkGraphAllMissing(man.packs, downloaded);
  if (!queue.length) { dkGraphAllState.failed = []; dkGraphRenderList(); return; }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    try { if (typeof showCustomToast === 'function') showCustomToast('Cần mạng để tải gói đồ thị.', 'warning'); } catch (e) {}
    return;
  }
  dkGraphBusy = true;
  dkGraphAllState.running = true;
  dkGraphAllState.cancelled = false;
  dkGraphAllState.done = 0;
  dkGraphAllState.total = queue.length;
  dkGraphAllState.current = null;
  dkGraphAllState.currentPct = 0;
  if (!retryOnly) dkGraphAllState.failed = [];
  dkGraphAllAbort = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  const signal = dkGraphAllAbort ? dkGraphAllAbort.signal : undefined;
  const res = await dkGraphAllRunQueue(queue, async function (slug) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const e = new Error('offline-stop'); e.name = 'dkGraphOfflineStop'; throw e;
    }
    dkGraphAllState.current = slug;
    dkGraphAllState.currentPct = 0;
    await dkGraphDownloadOne(slug, signal, function (got, total) {
      dkGraphAllState.currentPct = total > 0 ? Math.round(got / total * 100) : 0;
      const el = document.getElementById('dkGraphAllProg');
      if (el) el.textContent = ': ' + dkGraphPackName(man, slug) + ' ' + dkGraphAllState.currentPct + '%';
    });
  }, {
    shouldStop: function () { return dkGraphAllState.cancelled; },
    isCancel: function (e) { return !!dkGraphAllState.cancelled || (e && (e.name === 'AbortError' || e.name === 'dkGraphOfflineStop')); },
    onDone: function () { dkGraphAllState.done++; dkGraphAllState.current = null; dkGraphRenderList(); },
    onFailed: function () { dkGraphAllState.done++; dkGraphAllState.current = null; dkGraphRenderList(); }
  });
  const wasCancelled = dkGraphAllState.cancelled;
  const offlineStop = res.stopped && !wasCancelled;
  dkGraphAllState.failed = res.failed;
  dkGraphAllState.running = false;
  dkGraphAllState.current = null;
  dkGraphBusy = false;
  dkGraphAllAbort = null;
  try {
    if (typeof showCustomToast === 'function') {
      if (wasCancelled) showCustomToast('Đã dừng tải. Các gói đã tải xong vẫn giữ lại.', 'info');
      else if (offlineStop) showCustomToast('Mất mạng, đã dừng tải. Các gói đã tải xong vẫn giữ lại.', 'warning');
      else if (res.failed.length) showCustomToast('Tải xong, còn ' + res.failed.length + ' gói lỗi. Bấm "Thử lại" để tải riêng các gói đó.', 'warning');
      else showCustomToast('Đã tải xong cả nước (' + queue.length + ' gói).', 'success');
    }
  } catch (e) {}
  dkGraphRenderList();
}
async function dkGraphDeleteAllPacks() {
  let man = null;
  try { man = await dkGraphManifest(); } catch (e) {}
  try {
    if (typeof caches !== 'undefined') {
      if (man && man.packs) {
        const cache = await caches.open(DK_GRAPH_CACHE);
        for (const p of man.packs) { try { await cache.delete(dkGraphPackUrl(p)); } catch (e) {} }
      } else {
        await caches.delete(DK_GRAPH_CACHE);
      }
    }
  } catch (e) {}
  dkGraphSaveMeta({});
  dkGraphLoaded = null;
  dkGraphAllState.failed = [];
}

// --- Browser wiring (window assignments + swipe) — browser only ---
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.dkOpenGraphPacks = function () {
    try { closeMenu(); } catch (e) {}
    dkGraphOpen = true;
    const sheet = document.getElementById('dkGraphSheet');
    if (sheet) sheet.style.transform = 'translateY(0)';
    dkGraphRenderList();
  };
  window.dkCloseGraphPacks = function () {
    dkGraphOpen = false;
    const sheet = document.getElementById('dkGraphSheet');
    if (sheet) sheet.style.transform = 'translateY(100%)';
  };
  window.dkGraphDownload = async function (slug) {
    if (dkGraphBusy) return;
    dkGraphBusy = true;
    const btn = document.querySelector('[onclick="dkGraphDownload(\'' + slug + '\')"]');
    if (btn) btn.disabled = true;
    try {
      const pack = await dkGraphDownloadOne(slug);
      try { if (typeof showCustomToast === 'function') showCustomToast('Đã tải gói "' + pack.name + '".', 'success'); } catch (e) {}
    } catch (e) {
      try { if (typeof showCustomToast === 'function') showCustomToast('Tải gói thất bại: ' + (e.message || 'lỗi mạng'), 'danger'); } catch (e2) {}
    }
    dkGraphBusy = false;
    dkGraphRenderList();
  };
  window.dkGraphDelete = async function (slug) {
    if (dkGraphBusy) return;
    const man = await dkGraphManifest().catch(function () { return null; });
    const pack = man && man.packs.find(function (p) { return p.slug === slug; });
    if (!window.confirm('Xoá gói "' + (pack ? pack.name : slug) + '" khỏi máy?')) return;
    await dkGraphDeleteOne(slug);
    try { if (typeof showCustomToast === 'function') showCustomToast('Đã xoá gói.', 'success'); } catch (e) {}
    dkGraphRenderList();
  };
  window.dkGraphRenderList = dkGraphRenderList;
  window.dkGraphDownloadAll = dkGraphDownloadAll;
  window.dkGraphCancelAll = function () {
    dkGraphAllState.cancelled = true;
    if (dkGraphAllAbort) { try { dkGraphAllAbort.abort(); } catch (e) {} }
  };
  window.dkGraphDeleteAll = async function () {
    if (dkGraphBusy || dkGraphAllState.running) return;
    if (!window.confirm('Xoá tất cả gói đồ thị đã tải khỏi máy?')) return;
    dkGraphBusy = true;
    await dkGraphDeleteAllPacks();
    dkGraphBusy = false;
    try { if (typeof showCustomToast === 'function') showCustomToast('Đã xoá tất cả gói.', 'success'); } catch (e) {}
    dkGraphRenderList();
  };
  try {
    if (typeof setupSwipeDown === 'function') setupSwipeDown('dkGraphSheet', 'dkGraphSwipeHandle', function () { try { window.dkCloseGraphPacks(); } catch (e) {} });
  } catch (e) {}
}
// ===== /DK OFFLINE GRAPH ROUTER =====
