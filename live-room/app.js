/* =====================================================
   Đường Việt — Live Room (live-room/app.js)
   Màn hình chính: Xin chào (tên), nút + tạo phòng, ô nhập mã.
   Trong phòng: bản đồ nền, thời tiết, chỉ đường (host mở bảng
   chọn xe, hiện 1/X, đủ X mới sang chế độ chỉ đường như app
   chính), tìm kiếm, gọi (tạm khóa), 2 nút <-> chuyển góc nhìn
   người khác (hàng cuối sát mép đáy), nút locate me, thêm POI,
   thêm cảnh báo, kết thúc phiên (host).
   Dùng chung Firebase drivekit-c88ef + Worker với app chính,
   cùng cấu trúc RTDB live_rooms/<mã>/members như app chính.
   GPS: đẩy lên RTDB 7s/lần; marker người khác nội suy 7s giữa
   2 lần cập nhật; vị trí của mình cập nhật ~1s bằng watchPosition
   (đọc GPS như app chính).
   Data bản đồ + tìm kiếm như app chính: POI/trạm dừng đọc bằng
   Firestore onSnapshot, cảnh báo đọc bằng RTDB onValue (Worker chỉ
   làm search/route/weather); tìm kiếm: link Google Maps, kết quả
   POI/trạm dừng local trước rồi mới tới Worker, pin kết quả trên
   bản đồ.
   ===================================================== */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getDatabase, ref, set, get, onValue, remove, onDisconnect, update } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { getFirestore, collection, addDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAYxZYEnoxtzpUMaYfQXYWF3lojUX51R48",
  authDomain: "drivekit-c88ef.firebaseapp.com",
  databaseURL: "https://drivekit-c88ef-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "drivekit-c88ef",
  storageBucket: "drivekit-c88ef.firebasestorage.app",
  messagingSenderId: "1073887619343",
  appId: "1:1073887619343:web:d89a872968bc4ee871f67a"
};
const WORKER_URL = 'https://map-birthday.anhminhadof123.workers.dev';
const MAP_STYLE = `${WORKER_URL}/api/style?provider=trackasia`;
const GPS_INTERVAL = 7000;
const HEARTBEAT_TIMEOUT = 120000;

let app = null, auth = null, db = null, fsdb = null;
try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app); db = getDatabase(app); fsdb = getFirestore(app);
} catch (e) { console.warn('[LiveRoom] Firebase init failed:', e); }
/* [v141] Firebase POI tach rieng: project 'account-service-f81f3' chi
   luu du lieu khong lien quan acc (community_pois, rest_stops, reports).
   Firebase cu (drivekit-c88ef) chi con Auth + Live Room (live_rooms).
   Live Room dung chung ca 2: Auth + RTDB live_rooms o cu, POI o moi. */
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
  poiDb = getDatabase(poiApp); poiFsdb = getFirestore(poiApp);
} catch (e) { console.warn('[LiveRoom] Firebase POI init failed:', e); }

const VEHICLES = [
  { mode: 'driving', label: 'Ô tô', icon: 'fa-car' },
  { mode: 'driving-traffic', label: 'Ô tô (kẹt xe)', icon: 'fa-car' },
  { mode: 'motorcycle', label: 'Xe máy', icon: 'fa-motorcycle' },
  { mode: 'truck', label: 'Xe tải', icon: 'fa-truck' },
  { mode: 'bus', label: 'Xe buýt', icon: 'fa-bus' },
  { mode: 'hd', label: 'Xe công nghệ', icon: 'fa-taxi' },
  { mode: 'walking', label: 'Đi bộ', icon: 'fa-person-walking' },
  { mode: 'bicycle', label: 'Xe đạp', icon: 'fa-bicycle' },
];
const WARN_TTL = { traffic: 1800000, accident: 3600000, pothole: 86400000, flood: 10800000, police: 3600000, speed_camera: 86400000, toll: 86400000 * 30, road_collapse: 604800000 };
// Cấu hình POI + cảnh báo: copy y hệt app chính (map/app.js POI_TAG_CONFIG,
// renderReportsOnMap) để marker trong live-room giống hệt ngoài app chính.
const POI_TAG_CONFIG = {
  supermarket: { icon: 'fa-shopping-cart', label: 'Siêu thị', color: '#10b981' },
  rest_stop: { icon: 'fa-bed', label: 'Trạm dừng nghỉ', color: '#3b82f6' },
  gas_station: { icon: 'fa-gas-pump', label: 'Cây xăng', color: '#f59e0b' },
  cafe: { icon: 'fa-coffee', label: 'Cafe', color: '#8b5cf6' },
  restaurant: { icon: 'fa-utensils', label: 'Nhà hàng', color: '#ef4444' },
  pharmacy: { icon: 'fa-prescription-bottle-medical', label: 'Nhà thuốc', color: '#06b6d4' },
  atm: { icon: 'fa-money-bill-wave', label: 'ATM', color: '#ec4899' },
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
  other: { icon: 'fa-map-pin', label: 'Địa điểm khác', color: '#64748b' },
};
const REPORT_ICONS = {
  police: ['#3b82f6', 'fa-shield-alt', 'CSGT'],
  toll: ['#f59e0b', 'fa-money-bill', 'Trạm thu phí'],
  accident: ['#ef4444', 'fa-car-crash', 'Tai nạn'],
  traffic: ['#f97316', 'fa-traffic-light', 'Kẹt xe'],
  pothole: ['#f59e0b', 'fa-exclamation-circle', 'Ổ gà'],
  flood: ['#06b6d4', 'fa-water', 'Ngập nước'],
  bridge_collapse: ['#dc2626', 'fa-road-circle-xmark', 'Sập cầu'],
  road_collapse: ['#b91c1c', 'fa-triangle-exclamation', 'Sập đường'],
};
const ZOOM_GATE = { communityPoi: 15, restStop: 13, report: 14 };

let currentUser = null;
let roomCode = null, isHost = false;
let members = [];
let myPos = null, myHeading = 0;
let map = null, myMarker = null;
let memberMarkers = {};
let destMarker = null, destination = null;
let viewUid = null; // null = xem mình
let navState = 'idle', navDest = null, navRoute = null, navigating = false;
let gpsInterval = null, roomUnsub = null, wxTimer = null;
let toastTimer = null;
// Data bản đồ đọc như app chính: POI + trạm dừng (Firestore) + cảnh báo (RTDB)
let allRestStops = [], allCommunityPois = [], allReports = {};
let dataUnsubs = [];
let poiMarkers = [], reportMarkers = [], searchResultMarkers = [];
let geoWatchId = null; // watchPosition: vị trí của mình cập nhật ~1s
let memberAnims = {}; // uid -> {from:[lng,lat], to:[lng,lat], start}
let memberTargets = {}; // uid -> [lng,lat] mục tiêu mới nhất
let animRafId = null;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const myName = () => currentUser ? (currentUser.displayName || currentUser.email.split('@')[0]) : 'bạn';
const activeMembers = () => members.filter((m) => Date.now() - (m.timestamp || Date.now()) < HEARTBEAT_TIMEOUT);

function toast(msg, ms = 2600) {
  const el = $('toast'); if (!el) return;
  el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
}
function showScreen(which) {
  $('homeScreen').classList.toggle('hidden', which !== 'home');
  $('roomScreen').classList.toggle('hidden', which !== 'room');
  if (which === 'room' && map) setTimeout(() => map.resize(), 50);
}
function closeSheets() {
  ['searchPanel', 'vehiclePanel', 'poiPanel', 'warnPanel'].forEach((id) => $(id)?.classList.add('hidden'));
}

/* ========== Chỉ chạy trong iframe của app chính ========== */
// Mở trực tiếp ngoài web (không gắn iframe) -> báo lỗi "Chưa được kết nối"
// và không cho dùng. Chỉ khi nằm trong iframe (app Đường Việt, cùng origin)
// thì window.self !== window.top mới đúng; nhúng ở web khác (khác origin,
// không đọc được window.top) cũng coi như chưa kết nối.
let inIframe = false;
try { inIframe = window.self !== window.top; } catch (e) { inIframe = false; }
if (!inIframe) {
  $('homeScreen').classList.add('hidden');
  $('roomScreen').classList.add('hidden');
  $('standaloneError').classList.remove('hidden');
  document.title = 'Chưa được kết nối — Live Room';
  throw new Error('Live Room chưa được kết nối: chỉ mở được trong iframe của app Đường Việt');
}

/* ========== Auth ========== */
// Khi live-room không liên kết được với tài khoản nào (chưa đăng nhập,
// Firebase lỗi, hoặc trạng thái đăng nhập không trả về) thì báo rõ ràng
// "Không nhận được thông tin tài khoản" thay vì im lặng.
const NO_ACCOUNT_MSG = 'Không nhận được thông tin tài khoản';
let authChecked = false;
function showNoAccount() {
  $('helloName').textContent = 'bạn';
  $('loginBox').classList.remove('hidden');
  $('homeMsg').textContent = NO_ACCOUNT_MSG;
}
function clearNoAccountMsg() {
  if ($('homeMsg').textContent === NO_ACCOUNT_MSG) $('homeMsg').textContent = '';
}
if (auth) {
  onAuthStateChanged(auth, (user) => {
    authChecked = true;
    currentUser = user || null;
    if (user) {
      $('helloName').textContent = myName();
      $('loginBox').classList.add('hidden');
      clearNoAccountMsg();
    } else showNoAccount();
  });
  // Phòng trường hợp trạng thái đăng nhập treo không trả về (vd: iframe
  // bị chặn lưu trữ): sau 6s vẫn chưa có thông tin thì báo luôn.
  setTimeout(() => { if (!authChecked) showNoAccount(); }, 6000);
} else {
  showNoAccount();
}
$('btnLoginGoogle')?.addEventListener('click', async () => {
  try { await signInWithPopup(auth, new GoogleAuthProvider()); }
  catch (e) { $('homeMsg').textContent = NO_ACCOUNT_MSG; }
});

/* ========== Màn hình chính: tạo / vào phòng ========== */
function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 6; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return c;
}
$('btnCreateRoom').addEventListener('click', async () => {
  if (!currentUser) { $('homeMsg').textContent = NO_ACCOUNT_MSG; return; }
  const code = genCode();
  try {
    await set(ref(db, `live_rooms/${code}`), { code, host: currentUser.uid, hostName: myName(), createdAt: Date.now(), public: false });
    await joinRoomInner(code, true);
  } catch (e) { $('homeMsg').textContent = 'Lỗi tạo phòng: ' + (e.message || e); }
});
$('joinCodeInput').addEventListener('input', () => {
  const v = $('joinCodeInput').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  $('joinCodeInput').value = v;
  $('btnJoinRoom').classList.toggle('hidden', v.length !== 6);
});
$('btnJoinRoom').addEventListener('click', async () => {
  if (!currentUser) { $('homeMsg').textContent = NO_ACCOUNT_MSG; return; }
  const code = $('joinCodeInput').value.toUpperCase().trim();
  if (code.length !== 6) return;
  try {
    const snap = await get(ref(db, `live_rooms/${code}`));
    if (!snap.exists()) { $('homeMsg').textContent = 'Phòng không tồn tại!'; return; }
    await joinRoomInner(code, false);
  } catch (e) { $('homeMsg').textContent = 'Lỗi vào phòng: ' + (e.message || e); }
});
$('btnCopyCode').addEventListener('click', () => {
  if (!roomCode) return;
  if (navigator.clipboard) navigator.clipboard.writeText(roomCode).then(() => toast('Đã copy mã phòng!'));
});

async function joinRoomInner(code, asHost) {
  roomCode = code; isHost = asHost;
  $('homeMsg').textContent = '';
  $('roomCodeText').textContent = code;
  $('btnEndSession').classList.toggle('hidden', !asHost);
  $('btnLeaveRoom').classList.toggle('hidden', asHost);
  destination = null; navState = 'idle'; navDest = null; navigating = false; viewUid = null;
  $('destChip').classList.add('hidden'); $('navHud').classList.add('hidden'); closeSheets();
  showScreen('room');
  initMap();
  initDataSubscriptions();
  await locateMe(true);
  const myRef = ref(db, `live_rooms/${code}/members/${currentUser.uid}`);
  await set(myRef, { uid: currentUser.uid, name: myName(), lat: myPos?.lat ?? null, lng: myPos?.lng ?? null, heading: 0, vehicle: null, timestamp: Date.now() });
  onDisconnect(myRef).remove();
  startGpsLoop();
  subscribeRoom(code);
  loadWeather();
  toast(asHost ? `Đã tạo phòng: ${code}` : `Đã vào phòng: ${code}`);
}

/* ========== Bản đồ nền + GPS ========== */
function initialCenter() {
  try {
    const lp = JSON.parse(localStorage.getItem('drivekit_last_pos') || 'null');
    if (lp && isFinite(lp.lat) && isFinite(lp.lng)) return [lp.lng, lp.lat];
  } catch (e) {}
  return [105.8542, 21.0285]; // Hà Nội
}
function initMap() {
  if (map) { map.resize(); return; }
  map = new maplibregl.Map({ container: 'map', style: MAP_STYLE, center: initialCenter(), zoom: 16, attributionControl: true });
  window.__liveRoomMap = map;
  map.on('load', () => { if (myPos) map.flyTo({ center: [myPos.lng, myPos.lat], zoom: 16 }); });
  map.on('zoomend', renderDataMarkers);
}
function locateMe(fly) {
  return new Promise((resolve) => {
    if (!navigator.geolocation) { toast('Thiết bị không hỗ trợ GPS'); return resolve(false); }
    navigator.geolocation.getCurrentPosition((pos) => {
      myPos = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
      myHeading = pos.coords.heading || 0;
      try { localStorage.setItem('drivekit_last_pos', JSON.stringify(myPos)); } catch (e) {}
      updateMyMarker();
      if (fly && map) map.flyTo({ center: [myPos.lng, myPos.lat], zoom: 16 });
      resolve(true);
    }, () => { toast('Không lấy được GPS. Hãy bật định vị!'); resolve(false); },
    { enableHighAccuracy: true, timeout: 15000 });
  });
}
function startMyWatch() {
  // Đọc GPS như app chính: watchPosition cập nhật vị trí của mình
  // ~1s/lần khi di chuyển, marker của mình trượt theo ngay tại máy.
  if (!navigator.geolocation || geoWatchId != null) return;
  geoWatchId = navigator.geolocation.watchPosition((pos) => {
    myPos = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
    myHeading = pos.coords.heading || 0;
    try { localStorage.setItem('drivekit_last_pos', JSON.stringify(myPos)); } catch (e) {}
    updateMyMarker();
  }, () => {}, { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 });
}
function startGpsLoop() {
  startMyWatch();
  if (gpsInterval) clearInterval(gpsInterval);
  // Chỉ đẩy vị trí của mình lên RTDB 7s/lần (myPos đã tươi nhờ watch).
  gpsInterval = setInterval(() => {
    if (!roomCode || !currentUser || !myPos) return;
    pushMyPosition();
  }, GPS_INTERVAL);
}
async function pushMyPosition() {
  if (!currentUser || !roomCode || !myPos) return;
  try {
    await set(ref(db, `live_rooms/${roomCode}/members/${currentUser.uid}`), {
      uid: currentUser.uid, name: myName(), lat: myPos.lat, lng: myPos.lng,
      heading: myHeading || 0, vehicle: myVehicle() || null, timestamp: Date.now(),
    });
  } catch (e) { /* mất mạng: lần sau đẩy lại */ }
}
function myVehicle() {
  const me = members.find((m) => m.uid === currentUser?.uid);
  return me?.vehicle || null;
}
function updateMyMarker() {
  if (!map || !myPos) return;
  if (!myMarker) {
    const el = document.createElement('div');
    el.className = 'live-pin me'; el.textContent = (myName() || 'U').charAt(0).toUpperCase();
    el.addEventListener('click', () => setView(null));
    myMarker = new maplibregl.Marker({ element: el }).setLngLat([myPos.lng, myPos.lat]).addTo(map);
  } else myMarker.setLngLat([myPos.lng, myPos.lat]);
  if (viewUid === null && navigating) map.panTo([myPos.lng, myPos.lat]);
}

/* ========== Data bản đồ như app chính: POI, trạm dừng, cảnh báo ========== */
// App chính đọc POI/trạm dừng bằng Firestore onSnapshot và cảnh báo bằng
// RTDB onValue (Worker chỉ làm search/route/weather/style) — live-room
// đọc y hệt vậy, marker vẽ y hệt app chính (cùng icon, màu, ngưỡng zoom).
function initDataSubscriptions() {
  cleanupDataSubscriptions();
  if (!fsdb || !db) return;
  dataUnsubs.push(onSnapshot(collection(poiFsdb, 'rest_stops'), (snap) => {
    allRestStops = snap.docs.map((d) => ({ id: d.id, _id: d.id, source: 'firestore', ...d.data() }));
    renderDataMarkers();
  }, (err) => console.warn('[LiveRoom] FS rest_stops:', err)));
  dataUnsubs.push(onSnapshot(collection(poiFsdb, 'community_pois'), (snap) => {
    allCommunityPois = snap.docs.map((d) => ({ id: d.id, _id: d.id, source: 'firestore', ...d.data() }));
    renderDataMarkers();
  }, (err) => console.warn('[LiveRoom] FS community_pois:', err)));
  dataUnsubs.push(onValue(ref(poiDb, 'reports'), (snap) => {
    const data = snap.val() || {};
    allReports = {};
    Object.entries(data).forEach(([k, v]) => {
      if (v.type === 'speed_limit' || v.type === 'speed_camera' || v.type === 'penalty_camera') return;
      allReports[k] = { id: k, _id: k, source: 'rtdb', ...v };
    });
    renderDataMarkers();
  }, (err) => console.warn('[LiveRoom] RTDB reports:', err)));
}
function cleanupDataSubscriptions() {
  dataUnsubs.forEach((u) => { try { u(); } catch (e) {} });
  dataUnsubs = [];
  clearDataMarkers();
}
function clearDataMarkers() {
  [...poiMarkers, ...reportMarkers].forEach((m) => { try { m.remove(); } catch (e) {} });
  poiMarkers = []; reportMarkers = [];
}
function renderDataMarkers() {
  if (!map) return;
  clearDataMarkers();
  const z = map.getZoom();
  if (z >= ZOOM_GATE.restStop) {
    allRestStops.forEach((poi) => {
      if (!poi.lat || !poi.lng) return;
      const el = document.createElement('div');
      el.style.width = '40px'; el.style.height = '40px';
      el.innerHTML = `<div class="community-poi-pin rest-stop-pin"><i class="fas fa-bed"></i><div class="verified-badge"><i class="fas fa-check"></i></div></div>`;
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([poi.lng, poi.lat]).addTo(map);
      el.addEventListener('click', (ev) => { ev.stopPropagation(); setDestination({ lat: poi.lat, lng: poi.lng, name: poi.name }); });
      poiMarkers.push(marker);
    });
  }
  if (z >= ZOOM_GATE.communityPoi) {
    allCommunityPois.forEach((poi) => {
      if (!poi.lat || !poi.lng) return;
      const conf = POI_TAG_CONFIG[poi.tag] || POI_TAG_CONFIG.supermarket;
      const el = document.createElement('div');
      el.style.width = '32px'; el.style.height = '32px';
      el.innerHTML = `<div class="community-poi-pin" style="background:${conf.color}"><i class="fas ${conf.icon}"></i><div class="verified-badge"><i class="fas fa-check"></i></div></div>`;
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([poi.lng, poi.lat]).addTo(map);
      el.addEventListener('click', (ev) => { ev.stopPropagation(); setDestination({ lat: poi.lat, lng: poi.lng, name: poi.name }); });
      poiMarkers.push(marker);
    });
  }
  if (z >= ZOOM_GATE.report) {
    const now = Date.now();
    Object.values(allReports).forEach((rep) => {
      if (!rep.lat || !rep.lng || now > rep.expiresAt) return;
      const [color, icon, title] = REPORT_ICONS[rep.type] || REPORT_ICONS.pothole;
      const el = document.createElement('div');
      el.innerHTML = `<div style="background:${color};color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 4px 8px rgba(0,0,0,0.3);"><i class="fas ${icon}"></i></div>`;
      const popup = new maplibregl.Popup({ offset: 15 }).setHTML(`<b>${title}</b><br><small>Cảnh báo động (RTDB)</small>`);
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([rep.lng, rep.lat]).setPopup(popup).addTo(map);
      reportMarkers.push(marker);
    });
  }
}

/* ========== Theo dõi phòng (thành viên + nav + kết thúc) ========== */
function subscribeRoom(code) {
  if (roomUnsub) { roomUnsub(); roomUnsub = null; }
  roomUnsub = onValue(ref(db, `live_rooms/${code}`), (snap) => {
    const data = snap.val();
    if (!data) { // phòng đã bị xóa
      if (roomCode) { toast('Phòng đã đóng'); leaveRoomLocal(false); }
      return;
    }
    if (data.endedAt) { // host kết thúc phiên -> mọi người out về màn hình chính Live Room
      if (roomCode) { toast('Host đã kết thúc phiên'); leaveRoomLocal(true); }
      return;
    }
    members = Object.values(data.members || {});
    renderMembers();
    // Luồng chỉ đường: nav node do host ghi
    const nav = data.nav || { state: 'idle' };
    if (nav.state !== navState) {
      navState = nav.state; navDest = nav.dest || null;
      if (navState === 'choosing') { renderVehiclePanel(); $('vehiclePanel').classList.remove('hidden'); }
      else if (navState === 'ready') { $('vehiclePanel').classList.add('hidden'); startNavigation(); }
      else { $('vehiclePanel').classList.add('hidden'); }
    } else if (navState === 'choosing') renderVehiclePanel();
    // Host tự chuyển sang ready khi đủ X
    if (navState === 'choosing' && isHost) {
      const act = activeMembers(), chosen = act.filter((m) => m.vehicle);
      if (act.length > 0 && chosen.length >= act.length) {
        set(ref(db, `live_rooms/${code}/nav/state`), 'ready').catch(() => {});
      }
    }
  }, (err) => console.warn('[LiveRoom] subscribe:', err));
}
function renderMembers() {
  const act = activeMembers();
  $('memberCount').textContent = act.length;
  const strip = $('membersStrip');
  strip.innerHTML = '';
  act.forEach((m) => {
    const isMe = m.uid === currentUser?.uid;
    const d = document.createElement('div');
    d.className = 'member-dot' + (isMe ? ' me' : '') + (viewUid === m.uid ? ' viewing' : '');
    d.textContent = (m.name || 'U').charAt(0).toUpperCase();
    d.title = m.name || 'User';
    d.addEventListener('click', () => setView(isMe ? null : m.uid));
    strip.appendChild(d);
  });
  // Marker trên bản đồ — người khác nội suy trong 7s giữa 2 lần GPS,
  // không nhảy cục từ điểm cũ sang điểm mới.
  if (!map) return;
  const seen = new Set();
  act.forEach((m) => {
    if (!m.lat || !m.lng || m.uid === currentUser?.uid) return;
    seen.add(m.uid);
    const target = [m.lng, m.lat];
    if (!memberMarkers[m.uid]) {
      const el = document.createElement('div');
      el.className = 'live-pin'; el.textContent = (m.name || 'U').charAt(0).toUpperCase();
      el.addEventListener('click', () => setView(m.uid));
      memberMarkers[m.uid] = new maplibregl.Marker({ element: el }).setLngLat(target).addTo(map);
      memberTargets[m.uid] = target;
    } else if (!memberTargets[m.uid] || memberTargets[m.uid][0] !== target[0] || memberTargets[m.uid][1] !== target[1]) {
      memberTargets[m.uid] = target;
      const cur = memberMarkers[m.uid].getLngLat();
      startMemberAnim(m.uid, [cur.lng, cur.lat], target);
    }
    memberMarkers[m.uid].getElement().classList.toggle('viewing', viewUid === m.uid);
  });
  Object.keys(memberMarkers).forEach((uid) => {
    if (!seen.has(uid)) { try { memberMarkers[uid].remove(); } catch (e) {} delete memberMarkers[uid]; delete memberTargets[uid]; delete memberAnims[uid]; }
  });
  // Đang xem ai thì bám theo người đó
  if (viewUid) {
    const v = act.find((m) => m.uid === viewUid);
    if (v?.lat && v?.lng && map) map.panTo([v.lng, v.lat]);
    else setView(null);
  }
}
function startMemberAnim(uid, from, to) {
  memberAnims[uid] = { from, to, start: performance.now() };
  if (animRafId == null) animRafId = requestAnimationFrame(tickMemberAnims);
}
function tickMemberAnims(now) {
  let active = false;
  for (const uid of Object.keys(memberAnims)) {
    const a = memberAnims[uid];
    const mk = memberMarkers[uid];
    if (!mk) { delete memberAnims[uid]; continue; }
    const t = Math.min(1, (now - a.start) / GPS_INTERVAL);
    mk.setLngLat([
      a.from[0] + (a.to[0] - a.from[0]) * t,
      a.from[1] + (a.to[1] - a.from[1]) * t,
    ]);
    if (t >= 1) delete memberAnims[uid]; else active = true;
  }
  animRafId = active ? requestAnimationFrame(tickMemberAnims) : null;
}
function setView(uid) {
  viewUid = uid;
  const m = members.find((x) => x.uid === uid);
  $('viewName').innerHTML = m
    ? `<i class="fas fa-eye"></i> ${esc(m.name || 'User')}`
    : '<i class="fas fa-eye"></i> Vị trí của tôi';
  if (m) {
    if (m.lat && m.lng && map) map.flyTo({ center: [m.lng, m.lat], zoom: 16 });
  } else if (myPos && map) map.flyTo({ center: [myPos.lng, myPos.lat], zoom: 16 });
  renderMembers();
}
$('btnPrevView').addEventListener('click', () => cycleView(-1));
$('btnNextView').addEventListener('click', () => cycleView(1));
// Nút locate me: về vị trí của mình (đọc GPS như app chính) + về góc nhìn của mình
$('btnLocateMe').addEventListener('click', async () => {
  setView(null);
  if (myPos && map) map.flyTo({ center: [myPos.lng, myPos.lat], zoom: 16 });
  else await locateMe(true);
});
function cycleView(dir) {
  const others = activeMembers().filter((m) => m.uid !== currentUser?.uid);
  if (others.length === 0) { toast('Chưa có người khác trong phòng'); return; }
  let i = others.findIndex((m) => m.uid === viewUid);
  i = (i + dir + others.length) % others.length;
  setView(others[i].uid);
}

/* ========== Rời / kết thúc phiên ========== */
async function leaveRoomLocal(removeMe = true) {
  if (gpsInterval) { clearInterval(gpsInterval); gpsInterval = null; }
  if (geoWatchId != null) { try { navigator.geolocation.clearWatch(geoWatchId); } catch (e) {} geoWatchId = null; }
  if (animRafId != null) { cancelAnimationFrame(animRafId); animRafId = null; }
  memberAnims = {}; memberTargets = {};
  if (wxTimer) { clearInterval(wxTimer); wxTimer = null; }
  cleanupDataSubscriptions();
  clearSearchResultMarkers();
  if (roomUnsub) { roomUnsub(); roomUnsub = null; }
  if (removeMe && currentUser && roomCode) {
    await remove(ref(db, `live_rooms/${roomCode}/members/${currentUser.uid}`)).catch(() => {});
  }
  clearRoute();
  Object.values(memberMarkers).forEach((mk) => { try { mk.remove(); } catch (e) {} });
  memberMarkers = {};
  if (myMarker) { try { myMarker.remove(); } catch (e) {} myMarker = null; }
  if (destMarker) { try { destMarker.remove(); } catch (e) {} destMarker = null; }
  roomCode = null; isHost = false; members = []; navState = 'idle'; navDest = null; navigating = false; viewUid = null;
  closeSheets(); $('weatherCard').classList.add('hidden');
  showScreen('home');
}
$('btnLeaveRoom').addEventListener('click', async () => { await leaveRoomLocal(true); toast('Đã rời phòng'); });
$('btnEndSession').addEventListener('click', async () => {
  if (!isHost || !roomCode) return;
  if (!confirm('Kết thúc phiên cho cả phòng? Mọi người sẽ về màn hình chính Live Room.')) return;
  try { await set(ref(db, `live_rooms/${roomCode}/endedAt`), Date.now()); } catch (e) { toast('Lỗi: ' + (e.message || e)); }
  await leaveRoomLocal(true);
});

/* ========== Tìm kiếm (điểm đến) ========== */
$('btnSearch').addEventListener('click', () => { closeSheets(); $('searchPanel').classList.remove('hidden'); $('searchInput').focus(); });
$('btnCloseSearch').addEventListener('click', () => $('searchPanel').classList.add('hidden'));
let searchTimer = null;
$('searchInput').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(runSearch, 400);
});
// Đọc tọa độ từ link Google Maps dán vào ô tìm kiếm — y hệt app chính.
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
function calcDist(lat1, lng1, lat2, lng2) {
  const R = 6371000, dLat = (lat2 - lat1) * Math.PI / 180, dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
function clearSearchResultMarkers() {
  searchResultMarkers.forEach((m) => { try { m.remove(); } catch (e) {} });
  searchResultMarkers = [];
}
function renderSearchResultMarkers(results, originalQuery) {
  clearSearchResultMarkers();
  if (!map || !results || results.length === 0) return;
  const center = results[0];
  if (!center?.lat || !center?.lng) return;
  results.forEach((r) => {
    if (!r.lat || !r.lng) return;
    if (calcDist(center.lat, center.lng, r.lat, r.lng) > 1000 && r !== center) return;
    const el = document.createElement('div');
    el.className = 'search-result-pin';
    let displayName = (r.name || 'Địa điểm').split(',')[0];
    if (displayName.length > 25) displayName = displayName.substring(0, 25) + '...';
    el.innerHTML = `<div class="search-result-label">${esc(displayName)}</div><div class="search-result-dot"></div>`;
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([r.lng, r.lat]).addTo(map);
    el.addEventListener('click', (ev) => { ev.stopPropagation(); setDestination({ lat: r.lat, lng: r.lng, name: r.name }); });
    searchResultMarkers.push(marker);
  });
}
function addSugSection(box, icon, title) {
  const t = document.createElement('div');
  t.className = 'sug-section-title';
  t.innerHTML = `<i class="fas ${icon}"></i> ${esc(title)}`;
  box.appendChild(t);
}
function addSugItem(box, iconHtml, name, sub, onClick) {
  const d = document.createElement('div');
  d.className = 'sug-item';
  d.innerHTML = `${iconHtml}<div style="flex:1;min-width:0;"><div style="font-weight:700;">${esc(name)}</div>${sub ? `<div style="font-size:.7rem;color:var(--muted);font-weight:700;margin-top:2px;">${sub}</div>` : ''}</div>`;
  d.addEventListener('click', onClick);
  box.appendChild(d);
}
// Tìm kiếm như app chính: link Google Maps trước, rồi trạm dừng + POI cộng
// đồng đã tải (local), rồi mới tới kết quả Worker (tối đa 20 kết quả).
async function runSearch() {
  const qRaw = $('searchInput').value.trim();
  const box = $('searchResults');
  if (qRaw.length < 2) { box.innerHTML = ''; clearSearchResultMarkers(); return; }
  if (qRaw.startsWith('http://') || qRaw.startsWith('https://')) {
    if (qRaw.includes('google.com/maps') || qRaw.includes('goo.gl/maps')) {
      const coords = parseGmapsUrl(qRaw);
      box.innerHTML = '';
      if (coords) {
        addSugItem(box, '<i class="fas fa-map-marker-alt"></i>', coords.name || 'Vị trí từ Google Maps', '', () =>
          setDestination({ lat: coords.lat, lng: coords.lng, name: coords.name || 'Vị trí từ Google Maps' }));
      } else {
        box.innerHTML = '<div class="sug-item" style="color:var(--danger);">Không đọc được toạ độ từ link rút gọn.</div>';
      }
      return;
    }
  }
  const q = qRaw.toLowerCase();
  box.innerHTML = '';
  const restMatches = allRestStops.filter((p) => p.name && p.name.toLowerCase().includes(q));
  if (restMatches.length > 0) {
    addSugSection(box, 'fa-bed', `Trạm dừng nghỉ (${restMatches.length})`);
    restMatches.forEach((poi) => addSugItem(box, '<i class="fas fa-bed" style="color:#3b82f6;font-size:1.1rem;"></i>', poi.name,
      '<i class="fas fa-bed"></i> Trạm dừng nghỉ', () => setDestination({ lat: poi.lat, lng: poi.lng, name: poi.name })));
  }
  const poiMatches = allCommunityPois.filter((p) => p.name && p.name.toLowerCase().includes(q));
  if (poiMatches.length > 0) {
    addSugSection(box, 'fa-users', `Địa điểm cộng đồng (${poiMatches.length})`);
    poiMatches.forEach((poi) => {
      const conf = POI_TAG_CONFIG[poi.tag] || POI_TAG_CONFIG.supermarket;
      addSugItem(box, '<i class="fas fa-user-check" style="color:#10b981;"></i>', poi.name,
        `<i class="fas ${conf.icon}" style="color:${conf.color};"></i> ${esc(conf.label)}`,
        () => setDestination({ lat: poi.lat, lng: poi.lng, name: poi.name }));
    });
  }
  const loadingDiv = document.createElement('div');
  loadingDiv.className = 'sug-item';
  loadingDiv.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang tìm địa điểm khác...';
  box.appendChild(loadingDiv);
  try {
    let url = `${WORKER_URL}/api/search?q=${encodeURIComponent(qRaw)}`;
    if (myPos) url += `&lat=${myPos.lat}&lng=${myPos.lng}`;
    const r = await fetch(url);
    const j = await r.json();
    const results = j.results || [];
    loadingDiv.remove();
    const currentCount = restMatches.length + poiMatches.length;
    const displayResults = results.slice(0, Math.max(0, 20 - currentCount));
    if (displayResults.length > 0) {
      addSugSection(box, 'fa-map-marked-alt', 'Địa điểm khác');
      displayResults.forEach((res) => {
        const isPoi = res.type === 'poi';
        const typeIcon = isPoi ? 'fa-map-marker-alt' : (res.type === 'address' ? 'fa-location-dot' : (res.type === 'place' ? 'fa-map-location-dot' : 'fa-road'));
        const typeLabel = isPoi ? (res.category || 'Địa điểm') : res.type === 'address' ? 'Địa chỉ' : res.type === 'place' ? 'Địa danh' : (res.type === 'street' ? 'Đường' : 'Khác');
        const typeColor = isPoi ? '#10b981' : '#94a3b8';
        addSugItem(box, `<i class="fas ${typeIcon}" style="color:${typeColor};font-size:1rem;"></i>`,
          res.name || res.display_name || 'Địa điểm',
          `<i class="fas ${typeIcon}"></i> ${esc(typeLabel)}`,
          () => setDestination({ lat: res.lat, lng: res.lng ?? res.lon, name: res.name || res.display_name }));
      });
      renderSearchResultMarkers(displayResults, qRaw);
    } else if (restMatches.length === 0 && poiMatches.length === 0) {
      box.innerHTML = '<div class="sug-item">Không tìm thấy kết quả</div>';
    }
  } catch (e) {
    loadingDiv.remove();
    if (restMatches.length === 0 && poiMatches.length === 0) {
      box.innerHTML = '<div class="sug-item" style="color:var(--danger)">Lỗi kết nối</div>';
    }
  }
}
function setDestination(dest) {
  if (!dest?.lat || !dest?.lng) return;
  clearSearchResultMarkers();
  destination = dest;
  $('destName').textContent = dest.name || `${dest.lat.toFixed(5)}, ${dest.lng.toFixed(5)}`;
  $('destChip').classList.remove('hidden');
  $('searchPanel').classList.add('hidden');
  if (map) {
    if (destMarker) destMarker.remove();
    const el = document.createElement('div');
    el.style.cssText = 'width:28px;height:28px;border-radius:50% 50% 50% 0;background:#ef4444;border:2px solid #fff;transform:rotate(-45deg);box-shadow:0 2px 8px rgba(0,0,0,.4);';
    destMarker = new maplibregl.Marker({ element: el }).setLngLat([dest.lng, dest.lat]).addTo(map);
    map.flyTo({ center: [dest.lng, dest.lat], zoom: 15 });
  }
  toast('Đã chọn điểm đến — host bấm Chỉ đường để bắt đầu chọn xe');
}

/* ========== Chỉ đường: host mở bảng chọn xe, đủ X mới dẫn đường ========== */
$('btnDirections').addEventListener('click', async () => {
  if (!roomCode) return;
  if (!isHost) { toast('Chỉ host mới bắt đầu chỉ đường được'); return; }
  if (!destination) { toast('Chọn điểm đến trước (nút Tìm kiếm)'); closeSheets(); $('searchPanel').classList.remove('hidden'); return; }
  try {
    // Reset lựa chọn xe của mọi người rồi mở bảng chọn
    const updates = {};
    activeMembers().forEach((m) => { updates[`live_rooms/${roomCode}/members/${m.uid}/vehicle`] = null; });
    updates[`live_rooms/${roomCode}/nav`] = { state: 'choosing', dest: destination, hostUid: currentUser.uid, startedAt: Date.now() };
    await update(ref(db), updates);
  } catch (e) { toast('Lỗi: ' + (e.message || e)); }
});
$('btnCloseVehicle').addEventListener('click', () => $('vehiclePanel').classList.add('hidden'));
$('vehicleCancel').addEventListener('click', async () => {
  if (!isHost) { $('vehiclePanel').classList.add('hidden'); return; }
  try { await set(ref(db, `live_rooms/${roomCode}/nav`), { state: 'idle' }); } catch (e) {}
  $('vehiclePanel').classList.add('hidden');
});
function renderVehiclePanel() {
  const act = activeMembers();
  const chosen = act.filter((m) => m.vehicle);
  $('vehicleCount').textContent = `${chosen.length}/${act.length}`;
  $('whoChose').innerHTML = act.map((m) => {
    const v = VEHICLES.find((x) => x.mode === m.vehicle);
    return `${esc(m.name || 'User')}: ${v ? esc(v.label) : 'chưa chọn'}`;
  }).join('<br>');
  const list = $('vehicleList');
  list.innerHTML = '';
  const mine = myVehicle();
  VEHICLES.forEach((v) => {
    const b = document.createElement('button');
    b.className = 'vehicle-opt' + (mine === v.mode ? ' chosen' : '');
    b.innerHTML = `<i class="fas ${v.icon}"></i>${esc(v.label)}${mine === v.mode ? '<small>✓ đã chọn</small>' : ''}`;
    b.addEventListener('click', async () => {
      try {
        await set(ref(db, `live_rooms/${roomCode}/members/${currentUser.uid}/vehicle`), v.mode);
        toast(`Bạn chọn: ${v.label}`);
      } catch (e) { toast('Lỗi: ' + (e.message || e)); }
    });
    list.appendChild(b);
  });
}
async function fetchRoute(origin, dest, mode) {
  let url = `${WORKER_URL}/api/route?fromLat=${origin.lat}&fromLng=${origin.lng}&toLat=${dest.lat}&toLng=${dest.lng}&mode=${encodeURIComponent(mode)}`;
  let r = null, lastErr = '';
  for (let a = 0; a < 3; a++) {
    try {
      r = await fetch(url);
      if (r.ok) break;
      if ([502, 503, 504].includes(r.status)) { lastErr = 'Máy chủ dẫn đường đang khởi động lại'; if (a < 2) await new Promise((res) => setTimeout(res, 2000)); continue; }
      break;
    } catch (e) { lastErr = e.message || 'Lỗi kết nối'; if (a < 2) await new Promise((res) => setTimeout(res, 2000)); else throw e; }
  }
  if (!r || !r.ok) throw new Error(lastErr || 'Không tìm được tuyến đường');
  const j = await r.json();
  const routes = (j.routes || []).filter((x) => x.distance > 0 && Array.isArray(x.geometry?.coordinates) && x.geometry.coordinates.length >= 2);
  if (!routes.length) throw new Error('Không tìm được tuyến đường hợp lệ');
  routes.sort((a, b) => a.duration - b.duration);
  return routes[0];
}
async function startNavigation() {
  if (!navDest || !myPos) { toast('Chưa có vị trí GPS hoặc điểm đến'); return; }
  const mode = myVehicle() || 'driving';
  const label = VEHICLES.find((v) => v.mode === mode)?.label || mode;
  try {
    const route = await fetchRoute(myPos, navDest, mode);
    navRoute = route; navigating = true;
    drawRoute(route);
    $('navDest').textContent = `${navDest.name || 'Điểm đến'} • ${label}`;
    $('navMeta').textContent = `${(route.distance / 1000).toFixed(1)} km • khoảng ${Math.round(route.duration / 60)} phút`;
    $('navHud').classList.remove('hidden');
    toast('Đã đủ ' + activeMembers().length + '/' + activeMembers().length + ' — bắt đầu dẫn đường');
  } catch (e) {
    toast('Không dẫn đường được: ' + (e.message || e));
    if (isHost && roomCode) { try { await set(ref(db, `live_rooms/${roomCode}/nav`), { state: 'choosing', dest: navDest, hostUid: currentUser.uid, startedAt: Date.now() }); } catch (_) {} }
  }
}
function drawRoute(route) {
  if (!map) return;
  clearRoute();
  const coords = route.geometry.coordinates.map((c) => [c[1], c[0]]);
  map.addSource('lr-route-src', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: coords } } });
  map.addLayer({ id: 'lr-route-layer', type: 'line', source: 'lr-route-src', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#0f766e', 'line-width': 8 } });
  const bounds = new maplibregl.LngLatBounds();
  coords.forEach((p) => bounds.extend(p));
  map.fitBounds(bounds, { padding: { top: 90, bottom: 220, left: 30, right: 30 }, maxZoom: 16 });
}
function clearRoute() {
  if (!map) return;
  try { if (map.getLayer('lr-route-layer')) map.removeLayer('lr-route-layer'); } catch (e) {}
  try { if (map.getSource('lr-route-src')) map.removeSource('lr-route-src'); } catch (e) {}
  navRoute = null; navigating = false;
  $('navHud')?.classList.add('hidden');
}
$('btnEndNav').addEventListener('click', async () => {
  clearRoute();
  if (isHost && roomCode) { try { await set(ref(db, `live_rooms/${roomCode}/nav`), { state: 'idle' }); } catch (e) {} }
  toast('Đã kết thúc dẫn đường');
});

/* ========== Gọi (tạm khóa) ========== */
$('btnCall').addEventListener('click', () => toast('Tính năng gọi tạm khóa'));

/* ========== Thời tiết (vẫn có trong phòng) ========== */
$('weatherChip').addEventListener('click', () => $('weatherCard').classList.toggle('hidden'));
$('btnCloseWeather').addEventListener('click', () => $('weatherCard').classList.add('hidden'));
async function loadWeather() {
  if (!myPos) return;
  try {
    const r = await fetch(`${WORKER_URL}/api/weather/current?lat=${myPos.lat}&lon=${myPos.lng}`);
    if (!r.ok) return;
    const j = await r.json();
    const temp = Math.round(j.main?.temp ?? NaN);
    $('weatherText').textContent = isFinite(temp) ? `${temp}°` : '--°';
    $('wxTemp').textContent = isFinite(temp) ? `${temp}°` : '--°';
    $('wxDesc').textContent = j.weather?.[0]?.description || '';
    $('wxHum').textContent = j.main?.humidity != null ? `${j.main.humidity}%` : '--';
    $('wxWind').textContent = j.wind?.speed != null ? `${j.wind.speed} m/s` : '--';
  } catch (e) { /* giữ --° */ }
  if (wxTimer) clearInterval(wxTimer);
  wxTimer = setInterval(loadWeather, 30 * 60 * 1000);
}

/* ========== Thêm POI / Thêm cảnh báo ========== */
$('btnAddPoi').addEventListener('click', () => { closeSheets(); $('poiPanel').classList.remove('hidden'); });
$('btnClosePoi').addEventListener('click', () => $('poiPanel').classList.add('hidden'));
$('btnSavePoi').addEventListener('click', async () => {
  if (!currentUser) return toast('Chưa đăng nhập!');
  if (!myPos) return toast('Chưa lấy được vị trí GPS!');
  const name = $('poiNameInput').value.trim();
  if (name.length < 2) return toast('Tên địa điểm quá ngắn!');
  const tag = $('poiTypeSelect').value;
  try {
    await addDoc(collection(poiFsdb, tag === 'rest_stop' ? 'rest_stops' : 'community_pois'), {
      lat: myPos.lat, lng: myPos.lng, name, tag, uid: currentUser.uid,
      authorName: myName(), timestamp: Date.now(), upvotes: 0,
    });
    $('poiPanel').classList.add('hidden'); $('poiNameInput').value = '';
    toast('Đã thêm địa điểm!');
  } catch (e) { toast('Lỗi lưu: ' + (e.message || e)); }
});
$('btnAddWarning').addEventListener('click', () => { closeSheets(); $('warnPanel').classList.remove('hidden'); });
$('btnCloseWarn').addEventListener('click', () => $('warnPanel').classList.add('hidden'));
$('btnSaveWarn').addEventListener('click', async () => {
  if (!currentUser) return toast('Chưa đăng nhập!');
  if (!myPos) return toast('Chưa lấy được vị trí GPS!');
  const type = $('warnTypeSelect').value;
  const now = Date.now();
  try {
    await set(ref(poiDb, `reports/${now}_${currentUser.uid}`), {
      lat: myPos.lat, lng: myPos.lng, type, timestamp: now,
      expiresAt: now + (WARN_TTL[type] || 3600000), uid: currentUser.uid,
    });
    $('warnPanel').classList.add('hidden');
    toast('Đã gửi cảnh báo!');
  } catch (e) { toast('Lỗi: ' + (e.message || e)); }
});

// Mở sẵn màn hình chính; nếu URL có ?room=XXXXXX thì tự vào phòng đó sau khi đăng nhập
showScreen('home');
