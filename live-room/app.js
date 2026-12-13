/* =====================================================
   Đường Việt — Live Room (live-room/app.js) — v6
   Màn hình chính: Xin chào (tên), nút + tạo phòng, ô nhập mã.
   Trong phòng: bản đồ nền, thời tiết, chỉ đường (host mở bảng
   chọn xe, hiện 1/X, đủ X mới sang chế độ chỉ đường như app
   chính), tìm kiếm, gọi cả phòng + một một (Agora, LiveKit dự phòng), 2 nút <-> chuyển góc nhìn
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
   [v6 2026-12-03] AI chung (cùng Worker AI app chính) + gợi ý điểm
   hẹn / lập tuyến chung; click map hiện popup (Ghim / Thêm mới /
   Tới chỗ này / Chia sẻ); lịch trình phòng TẠM (chết cùng phòng,
   host out -> popup 'Chủ phòng đã thoát ra ngoài'); Firebase
   failover: phòng ở Firebase cũ, hết hạn mức thì nhảy sang Firebase
   mới (account-service-f81f3); chỉ đường Geoapify từ frontend
   (như app chính v149, MultiLineString đã flatten, không lang=vi);
   góc nhìn chỉ đường như app chính (tự do + nút ◎ về giữa);
   tiếng Việt (chỉ dẫn dịch qua dictionary.js); data app chính:
   biển báo Mapillary, trạm thu phí + giá GAS, thư viện địa điểm.
   ===================================================== */
const LR_VERSION = 'v6';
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
/* [v6] AI chung voi app chinh: cung Worker AI, cung fallback chain
   (100milionseek -> Gemini -> Groq -> GitHub -> Cloudflare), khong key
   trong frontend. */
const AI_WORKER_URL = 'https://ai.adofminh123.workers.dev/';
const AI_TIMEOUT_MS = 120000;
const AI_PROVIDER_ORDER = ['100milionseek', 'gemini', 'groq', 'github', 'cloudflare'];
/* [v6] Geoapify tu frontend (nhu app chinh v149): key da khoa Referer
   drive-kit.pages.dev + github.io, doc tu map/app.js — KHONG them key. */
const GEOAPIFY_FRONTEND_KEYS = [
  '93268deaaaf9489d879ec181f1384e9b',
  '4e7d216f24a14d54a8e667e28ca80989',
  'a676ffec760f48fe9a64c35989e4d0ab'
];
/* [v6] Data app chinh: bien bao Mapillary (vector tiles qua Worker) + tram
   thu phi (gia GAS + Sheet nhu app chinh) + thu vien dia diem. */
const MAPILLARY_SIGN_BASE = 'https://cdn.jsdelivr.net/gh/worldoftankblizt1234-wq/drivekit@main/map/mapillary_signs';
const MAPILLARY_VTP_URL = (z, x, y) => `${WORKER_URL}/api/mapillary-tiles/${z}/${x}/${y}`;
const TOLL_GAS_URL = 'https://script.google.com/macros/s/AKfycby9NHo4OXVriTIFxW3IfHbyzpiNn-q_JlmtvEV_C6QzSl7snO2l6xZQYSZ2Bvs0-EdU/exec';
const TOLL_PRICE_CACHE_KEY = 'drivekit_toll_prices_v1';
const TOLL_PRICE_CACHE_MS = 24 * 60 * 60 * 1000;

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

/* [v279] Ghi POI/canh bao qua Worker ai (Worker kiem tra dang nhap + quyen);
   Firebase POI chi doc cong khai, chan ghi truc tiep. Du lieu phong failover
   (live_rooms) van ghi truc tiep nhu cu. */
async function lrPoiWrite(op, payload) {
  if (!currentUser || !currentUser.getIdToken) throw new Error('Chưa đăng nhập!');
  const idToken = await currentUser.getIdToken();
  const r = await fetch('https://ai.adofminh123.workers.dev/poi/write', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken, op, ...(payload || {}) })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status));
  return j;
}

/* [Han muc Live Room that 2026-12-12] Goi tu Worker pay (/api/pay/plan).
   Suc chua phong theo goi cua CHU PHONG (host ghi hostLimits vao phong khi tao).
   Phien/ngay + cuoc goi/ngay dem tren may (localStorage theo ngay). Admin khong chan.
   Worker khong toi duoc -> dung cache/FREE, khong chan cung viec vao phong. */
const LR_PAY_BASE = 'https://pay.minhadof1.workers.dev';
const LR_ADMIN_UID = 'mdK5T70AE2aixOtJPYjV5H9zul02';
const LR_FREE_LIMITS = { live_members: 5, live_rooms: 1, live_session_min: 40, live_sessions_day: 3, live_calls_day: 15 };
let lrPlanCache = null;
async function lrPlan() {
  if (lrPlanCache) return lrPlanCache;
  let view = null;
  try { view = JSON.parse(localStorage.getItem('drivekit_pay_plan') || 'null'); } catch (e) {}
  try {
    if (currentUser && currentUser.getIdToken) {
      const token = await currentUser.getIdToken();
      const r = await fetch(LR_PAY_BASE + '/api/pay/plan', { headers: { Authorization: 'Bearer ' + token } });
      const j = await r.json().catch(() => null);
      if (r.ok && j && j.ok && j.plan) {
        view = j.plan;
        try { localStorage.setItem('drivekit_pay_plan', JSON.stringify(view)); } catch (e) {}
      }
    }
  } catch (e) {}
  if (!view || !view.tier || (view.tier !== 'FREE' && view.expires_at && view.expires_at <= Date.now())) {
    view = { tier: 'FREE', limits: LR_FREE_LIMITS };
  }
  lrPlanCache = { tier: view.tier, limits: Object.assign({}, LR_FREE_LIMITS, view.limits || {}) };
  return lrPlanCache;
}
function lrIsAdmin() { return !!(currentUser && currentUser.uid === LR_ADMIN_UID); }
function lrDayCount(key) {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const d = JSON.parse(localStorage.getItem(key) || 'null');
    return (d && d.day === today) ? (d.n || 0) : 0;
  } catch (e) { return 0; }
}
function lrDayBump(key) {
  try {
    const today = new Date().toISOString().slice(0, 10);
    localStorage.setItem(key, JSON.stringify({ day: today, n: lrDayCount(key) + 1 }));
  } catch (e) {}
}
/* [Presence + goi 2026-12-13] Giao thuc chung voi app chinh:
   public_users/<uid> co inLiveRoom / inCall de app chinh chan goi
   cheo ranh gioi (trong Live Room khong goi ra ngoai va nguoc lai)
   + biet ai dang ban. Node presence co the khong ton tai (tat radar)
   -> van update() toi thieu {inLiveRoom,inCall,ts} de app chinh doc
   duoc; roi phong/ket thuc goi thi ghi false (khong xoa ca node vi
   radar co the dang dung). Ghi ca 2 Firebase (cu + moi) vi app chinh
   doc presence o mot trong hai; ben con lai chi la node toi thieu
   khong co toa do nen khong hien tren radar. */
let lrLeaving = false;
let lrPresenceDiscBoundFor = null;
function lrPresence(inLiveRoom, inCall) {
  if (!currentUser) return;
  const val = { inLiveRoom: !!inLiveRoom, inCall: !!inCall, ts: Date.now() };
  [db, poiDb].forEach((inst) => {
    if (!inst) return;
    try {
      const r = ref(inst, `public_users/${currentUser.uid}`);
      update(r, val).catch(() => {});
      if (lrPresenceDiscBoundFor !== currentUser.uid) {
        // Tat app/mat mang giua chung: tu xoa 2 co nay (khong dung
        // node radar). Dang ky 1 lan cho moi uid.
        try { onDisconnect(r).update({ inLiveRoom: null, inCall: null }); } catch (e) {}
      }
    } catch (e) {}
  });
  lrPresenceDiscBoundFor = currentUser.uid;
}
let lrSessionTimer = null;
function lrStartSessionCap(minutes, tier) {
  if (lrSessionTimer) { clearTimeout(lrSessionTimer); lrSessionTimer = null; }
  if (lrIsAdmin() || !minutes) return;
  lrSessionTimer = setTimeout(async () => {
    toast('Đã hết ' + minutes + ' phút/phiên của gói ' + tier + '. Nâng cấp gói để ở lại lâu hơn nhé.', 6000);
    try { await leaveRoomLocal(true); } catch (e) {}
  }, minutes * 60 * 1000);
}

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
/* [v6] Firebase failover: phong o Firebase cu; het han muc (quota Spark)
   thi nhay sang Firebase moi (account-service-f81f3) cho du lieu phong. */
let lrDb = db, lrDbMode = 'old';
let lastRoomData = null; // snapshot phong gan nhat (de copy khi failover)
let hostSeenOnce = false, hostOutHandled = false;
/* [v6] Lich trinh phong (tam) + diem den AI goi y + goc nhin chi duong. */
let roomItinerary = null, suggestedDest = null;
let lrFollowMode = 'follow'; // 'follow' = camera bam theo minh | 'free' = keo map tu do
let lrLastCamAt = 0, lrNavSteps = [];
/* [v6] Data app chinh tren map phong. */
let allTollStations = [], allMandatoryPlaces = [];
let tollPricesCache = null, tollPricesPromise = null;
let mapDataLoaded = false, signLayerReady = false, signPreloadTimer = null;
let _loadingSignIcons = new Map();
let lrPopupCoords = null, touchMarker = null, touchPopup = null;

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
  ['searchPanel', 'vehiclePanel', 'poiPanel', 'warnPanel', 'aiPanel', 'itineraryPanel', 'mandPanel', 'tollPricePanel', 'callPanel'].forEach((id) => $(id)?.classList.add('hidden'));
}

/* ========== [v6] Firebase failover: cu -> moi khi het han muc ========== */
function lrDbRef(path) { return ref(lrDb, path); }
function lrQuotaError(e) {
  const m = String((e && (e.code || e.message)) || '').toLowerCase();
  return /quota|exceeded|resource[-_]exhausted|unavailable|too many|max.*connection|permission[-_]denied|limit/i.test(m);
}
function lrSetFbChip() {
  const el = $('fbChip'); if (!el) return;
  el.innerHTML = `FB: <b>${lrDbMode === 'new' ? 'mới' : 'cũ'}</b>`;
}
async function lrFailoverToNew(reason) {
  if (lrDbMode === 'new' || !roomCode) return false;
  console.warn('[LiveRoom] Failover sang Firebase mới:', reason);
  try {
    // Copy du lieu phong hien tai sang Firebase moi (cung duong dan) de
    // phong khong mat: thanh vien, nav, lich trinh, goi y.
    if (lastRoomData) await set(ref(poiDb, `live_rooms/${roomCode}`), lastRoomData);
  } catch (e) { console.warn('[LiveRoom] Failover copy:', e); }
  lrDb = poiDb; lrDbMode = 'new'; lrSetFbChip();
  // Dang ky lai: subscription phong + onDisconnect tren DB moi.
  try { subscribeRoom(roomCode); } catch (e) {}
  try {
    if (currentUser) {
      const myRef = lrDbRef(`live_rooms/${roomCode}/members/${currentUser.uid}`);
      onDisconnect(myRef).remove();
      await set(myRef, { uid: currentUser.uid, name: myName(), lat: myPos?.lat ?? null, lng: myPos?.lng ?? null, heading: 0, vehicle: myVehicle() || null, inLiveRoom: true, inCall: false, timestamp: Date.now() });
    }
  } catch (e) {}
  toast('Firebase cũ hết hạn mức — đã chuyển phòng sang Firebase mới');
  return true;
}
async function lrMaybeFailover(e) {
  if (lrQuotaError(e)) return lrFailoverToNew(String((e && (e.code || e.message)) || 'quota'));
  return false;
}
async function lrSetRoom(path, value) {
  try { await set(lrDbRef(path), value); }
  catch (e) {
    if (await lrMaybeFailover(e)) await set(lrDbRef(path), value);
    else throw e;
  }
}
async function lrUpdateRoom(updates) {
  try { await update(lrDbRef('/'), updates); }
  catch (e) {
    if (await lrMaybeFailover(e)) await update(lrDbRef('/'), updates);
    else throw e;
  }
}
async function lrRemoveRoom(path) {
  try { await remove(lrDbRef(path)); }
  catch (e) {
    if (await lrMaybeFailover(e)) await remove(lrDbRef(path));
    else throw e;
  }
}

/* ========== Chỉ chạy trong iframe của app chính ========== */
// Mở trực tiếp ngoài web (không gắn iframe) -> báo lỗi "Chưa được kết nối"
// và không cho dùng. Chỉ khi nằm trong iframe (app Đường Việt, cùng origin)
// thì window.self !== window.top mới đúng; nhúng ở web khác (khác origin,
// không đọc được window.top) cũng coi như chưa kết nối.
let inIframe = false;
try { inIframe = window.self !== window.top; } catch (e) { inIframe = false; }
try { document.getElementById('lrLoading')?.classList.add('hidden'); } catch (e) {}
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
  const plan = await lrPlan();
  if (!lrIsAdmin() && lrDayCount('drivekit_lr_sessions') >= plan.limits.live_sessions_day) {
    $('homeMsg').textContent = 'Đã hết ' + plan.limits.live_sessions_day + ' phiên Live Room hôm nay của gói ' + plan.tier + '. Nâng cấp gói để tạo thêm phòng nhé.';
    return;
  }
  const code = genCode();
  try {
    await lrSetRoom(`live_rooms/${code}`, { code, host: currentUser.uid, hostName: myName(), createdAt: Date.now(), public: false, hostTier: plan.tier, hostLimits: { members: plan.limits.live_members, sessionMin: plan.limits.live_session_min } });
    lrDayBump('drivekit_lr_sessions');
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
    // [v6] Phong co the da failover sang Firebase moi (host het han muc):
    // tim khong thay o cu thi thu o moi, thay thi dung moi luon.
    let snap = await get(lrDbRef(`live_rooms/${code}`));
    if (!snap.exists() && lrDbMode === 'old') {
      const snapNew = await get(ref(poiDb, `live_rooms/${code}`));
      if (snapNew.exists()) { lrDb = poiDb; lrDbMode = 'new'; lrSetFbChip(); snap = snapNew; }
    }
    if (!snap.exists()) { $('homeMsg').textContent = 'Phòng không tồn tại!'; return; }
    await joinRoomInner(code, false);
  } catch (e) { $('homeMsg').textContent = 'Lỗi vào phòng: ' + (e.message || e); }
});
$('btnCopyCode').addEventListener('click', () => {
  if (!roomCode) return;
  if (navigator.clipboard) navigator.clipboard.writeText(roomCode).then(() => toast('Đã copy mã phòng!'));
});
/* [v276 UX] QR + chia se link phong */
function roomJoinUrl(){
  return 'https://drive-kit.pages.dev/map/?room=' + encodeURIComponent(roomCode || '');
}
$('btnRoomQR')?.addEventListener('click', () => {
  if (!roomCode) return;
  const m = $('roomQRModal'); if (!m) return;
  $('roomQRCode').textContent = roomCode;
  $('roomQRImg').innerHTML = '<img src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=' + encodeURIComponent(roomJoinUrl()) + '" alt="QR vào phòng" style="width:220px;height:220px" onerror="this.outerHTML=\'<div style=\'padding:20px;color:#b91c1c\'>Không tải được QR, hãy copy mã phòng.</div>\'">';
  m.classList.remove('hidden');
});
$('btnCloseQR')?.addEventListener('click', () => { $('roomQRModal')?.classList.add('hidden'); });
$('btnRoomShare')?.addEventListener('click', async () => {
  if (!roomCode) return;
  const url = roomJoinUrl();
  if (navigator.share) { try { await navigator.share({ title: 'Đường Việt Live Room', text: 'Vào phòng Live Room mã ' + roomCode, url }); } catch (e) {} }
  else if (navigator.clipboard) { await navigator.clipboard.writeText(url); toast('Đã copy link phòng!'); }
});

async function joinRoomInner(code, asHost) {
  if (!asHost && !lrIsAdmin()) {
    try {
      const snap = await get(lrDbRef(`live_rooms/${code}`));
      const room = snap.exists() ? snap.val() : null;
      const cap = room && room.hostLimits && room.hostLimits.members;
      const members = room && room.members ? Object.keys(room.members).length : 0;
      const alreadyIn = !!(room && room.members && room.members[currentUser.uid]);
      if (cap && !alreadyIn && members >= cap) {
        $('homeMsg').textContent = 'Phòng đã đủ ' + cap + ' người theo gói ' + (room.hostTier || 'FREE') + ' của chủ phòng. Chủ phòng nâng cấp CONNECT để chứa tới 20 người nhé.';
        return;
      }
      if (room && room.hostLimits && room.hostLimits.sessionMin) lrStartSessionCap(room.hostLimits.sessionMin, room.hostTier || 'FREE');
    } catch (e) {}
  }
  if (asHost) { const plan = await lrPlan(); lrStartSessionCap(plan.limits.live_session_min, plan.tier); }
  roomCode = code; isHost = asHost; lrLeaving = false;
  lrPresence(true, false);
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
  const myRef = lrDbRef(`live_rooms/${code}/members/${currentUser.uid}`);
  await lrSetRoom(`live_rooms/${code}/members/${currentUser.uid}`, { uid: currentUser.uid, name: myName(), photo: currentUser.photoURL || null, lat: myPos?.lat ?? null, lng: myPos?.lng ?? null, heading: 0, vehicle: null, inLiveRoom: true, inCall: false, timestamp: Date.now() });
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
  if (typeof maplibregl === 'undefined') { // maplibre tai defer, chua xong thi doi roi thu lai
    setTimeout(initMap, 400); return;
  }
  map = new maplibregl.Map({ container: 'map', style: MAP_STYLE, center: initialCenter(), zoom: 16, attributionControl: true,
    // Giới hạn zoom xa + vùng di chuyển (user chốt 2026-12-04, như app chính):
    // thu xa nhất mức 4, chỉ kéo trong VN + một phần Lào/Campuchia/nam TQ, bao hết Hoàng Sa + Trường Sa.
    minZoom: 4, maxBounds: [[100, 5], [118, 29]] });
  window.__liveRoomMap = map;
  map.on('load', () => { if (myPos) map.flyTo({ center: [myPos.lng, myPos.lat], zoom: 16 }); loadLrMapData(); });
  map.on('zoomend', renderDataMarkers);
  // [v6] Click map -> popup nhu app chinh. Marker DOM (thanh vien, POI,
  // ket qua tim kiem) khong kich hoat map click; layer GeoJSON (bien bao,
  // tram thu phi, thu vien) thi kiem tra hit de khong mo 2 popup.
  map.on('click', (e) => {
    try {
      const layers = [];
      if (map.getLayer('lr-signs')) layers.push('lr-signs');
      if (map.getLayer('lr-toll')) layers.push('lr-toll');
      if (map.getLayer('lr-mandatory')) layers.push('lr-mandatory');
      if (layers.length) {
        const hits = map.queryRenderedFeatures(e.point, { layers });
        if (hits && hits.length) return;
      }
    } catch (err) {}
    if (touchMarker) { try { touchMarker.remove(); } catch (err) {} touchMarker = null; return; }
    showLrLocationPopup(e.lngLat);
  });
  map.on('contextmenu', (e) => showLrLocationPopup(e.lngLat));
  // [v6] Goc nhin chi duong nhu app chinh: keo/xoay/nghieng map khi dang
  // dan duong -> chuyen sang 'free', chi bam nut ◎ moi ve lai goc nhin.
  map.on('dragstart', () => { if (navigating) lrSetFreeMode(); });
  map.on('rotatestart', () => { if (navigating) lrSetFreeMode(); });
  map.on('pitchstart', () => { if (navigating) lrSetFreeMode(); });
}
function lrSetFreeMode() {
  if (!navigating) return;
  lrFollowMode = 'free';
  $('btnLocateMe')?.classList.add('free-mode');
}
async function lrReverseGeocode(lat, lng) {
  try {
    const r = await fetch(`${WORKER_URL}/api/geocode?lat=${lat}&lng=${lng}`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return '';
    const j = await r.json();
    return j.name || '';
  } catch (e) { return ''; }
}
function showLrLocationPopup(lngLat) {
  if (!map) return;
  lrPopupCoords = { lat: lngLat.lat, lng: lngLat.lng };
  if (navigating) lrSetFreeMode();
  const loadingHtml = `<div style="text-align:center;padding:8px;min-width:140px;"><i class="fas fa-spinner fa-spin" style="color:#0f766e;font-size:1.2rem;margin-bottom:6px;"></i><br><span style="font-size:.85rem;font-weight:600;">Đang lấy địa chỉ...</span></div>`;
  touchPopup = new maplibregl.Popup({ offset: 10, maxWidth: '300px', closeOnClick: false, closeButton: true })
    .setLngLat([lngLat.lng, lngLat.lat]).setHTML(loadingHtml);
  const el = document.createElement('div');
  el.style.cssText = 'width:22px;height:22px;border-radius:50%;background:#ef4444;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.5);';
  touchMarker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([lngLat.lng, lngLat.lat]).setPopup(touchPopup).addTo(map);
  touchMarker.togglePopup();
  const markerRef = touchMarker;
  const lat = lngLat.lat, lng = lngLat.lng;
  (async () => {
    let name = '';
    try { const raw = await lrReverseGeocode(lat, lng); if (raw) name = raw.split(',').slice(0, 3).join(', '); } catch (e) {}
    const displayName = name || `Tọa độ: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    // Dang dan duong: an nut 'Toi cho nay' nhu app chinh.
    const goBtn = navigating ? '' : `<button data-lr-act="go" style="width:100%;padding:10px;background:#3b82f6;color:#fff;border:none;border-radius:8px;font-weight:800;font-size:.9rem;cursor:pointer;margin-bottom:6px;"><i class="fas fa-location-arrow"></i> Tới chỗ này</button>`;
    const html = `<div style="min-width:180px;">
      <div style="font-weight:800;font-size:.9rem;margin-bottom:8px;line-height:1.3;">${esc(displayName)}</div>
      <button data-lr-act="pin" style="width:100%;padding:10px;background:#10b981;color:#fff;border:none;border-radius:8px;font-weight:800;font-size:.9rem;cursor:pointer;margin-bottom:6px;"><i class="fas fa-bookmark"></i> Ghim địa điểm</button>
      <button data-lr-act="add" style="width:100%;padding:10px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;border:none;border-radius:8px;font-weight:800;font-size:.9rem;cursor:pointer;margin-bottom:6px;"><i class="fas fa-plus-circle"></i> Thêm địa điểm mới</button>
      ${goBtn}
      <button data-lr-act="share" style="width:100%;padding:10px;background:#334155;color:#f1f5f9;border:1px solid #475569;border-radius:8px;font-weight:800;font-size:.9rem;cursor:pointer;"><i class="fas fa-share-alt"></i> Chia sẻ</button>
    </div>`;
    if (touchMarker !== markerRef) return;
    try { touchPopup.setHTML(html); } catch (e) { return; }
    const popEl = touchPopup.getElement();
    if (!popEl) return;
    popEl.querySelector('[data-lr-act="pin"]')?.addEventListener('click', () => lrGhimPlace(lat, lng, displayName));
    popEl.querySelector('[data-lr-act="add"]')?.addEventListener('click', () => { closeSheets(); $('poiPanel').classList.remove('hidden'); $('poiNameInput').value = displayName; });
    popEl.querySelector('[data-lr-act="go"]')?.addEventListener('click', () => { setDestination({ lat, lng, name: displayName }); if (touchMarker) { try { touchMarker.remove(); } catch (e) {} touchMarker = null; } });
    popEl.querySelector('[data-lr-act="share"]')?.addEventListener('click', () => lrSharePoint(lat, lng, displayName));
  })();
}
async function lrGhimPlace(lat, lng, name) {
  if (!currentUser) { toast('Đăng nhập để ghim địa điểm'); return; }
  const place = { lat, lng, name, type: 'saved', timestamp: Date.now() };
  try {
    await addDoc(collection(fsdb, `users/${currentUser.uid}/savedPlaces`), place);
    toast('Đã ghim địa điểm');
  } catch (e) {
    // Het han muc Firestore -> luu tam tren may nhu app chinh.
    try {
      const arr = JSON.parse(localStorage.getItem('drivekit_saved_places') || '[]');
      arr.unshift(place);
      localStorage.setItem('drivekit_saved_places', JSON.stringify(arr.slice(0, 50)));
      toast('Đã ghim trên máy này (chưa đồng bộ)');
    } catch (e2) { toast('Ghim không được: ' + (e.message || e)); }
  }
}
function lrSharePoint(lat, lng, name) {
  const params = new URLSearchParams({ fromLat: lat, fromLng: lng, fromName: name, toLat: lat, toLng: lng, toName: name });
  const shareUrl = `https://drive-kit.pages.dev/map/?${params.toString()}`;
  if (navigator.share) {
    navigator.share({ title: 'Đường Việt - Vị trí', text: `Vị trí: ${name}`, url: shareUrl }).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(shareUrl).then(() => toast('Đã copy link!')).catch(() => prompt('Copy link này:', shareUrl));
  }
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
    await set(lrDbRef(`live_rooms/${roomCode}/members/${currentUser.uid}`), {
      uid: currentUser.uid, name: myName(), photo: currentUser.photoURL || null, lat: myPos.lat, lng: myPos.lng,
      heading: myHeading || 0, vehicle: myVehicle() || null,
      inLiveRoom: true, inCall: !!callState, timestamp: Date.now(),
    });
    // Lam tuoi ts presence cung nhip 7s de app chinh khong coi la cu.
    lrPresence(true, !!callState);
  } catch (e) { lrMaybeFailover(e); /* mất mạng: lần sau đẩy lại */ }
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
  // [v6] Goc nhin chi duong nhu app chinh: chi bam theo khi dang dan duong,
  // dang xem minh, va followMode='follow'. Keo map -> 'free', khong giat ve.
  if (viewUid === null && navigating && lrFollowMode === 'follow') lrUpdateNavCamera();
  if (navigating) lrUpdateNavHud();
}
function lrRouteBearingAhead(pos) {
  // Huong duong xanh phia truoc: tim diem tuyen gan nhat roi lay huong toi
  // diem cach do ~50m (giong getRouteBearingAhead cua app chinh).
  try {
    const coords = navRoute?.geometry?.coordinates;
    if (!coords || coords.length < 2 || !pos) return null;
    let best = 0, bestD = Infinity;
    for (let i = 0; i < coords.length; i++) {
      const d = calcDist(pos.lat, pos.lng, coords[i][0], coords[i][1]);
      if (d < bestD) { bestD = d; best = i; }
    }
    let ahead = best;
    for (let i = best + 1; i < coords.length; i++) {
      if (calcDist(coords[best][0], coords[best][1], coords[i][0], coords[i][1]) >= 50) { ahead = i; break; }
      ahead = i;
    }
    if (ahead === best) return null;
    const lat1 = coords[best][0] * Math.PI / 180, lat2 = coords[ahead][0] * Math.PI / 180;
    const dLng = (coords[ahead][1] - coords[best][1]) * Math.PI / 180;
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  } catch (e) { return null; }
}
function lrUpdateNavCamera() {
  if (!navigating || lrFollowMode !== 'follow' || !map || !myPos) return;
  const now = Date.now();
  if (now - lrLastCamAt < 350) return;
  lrLastCamAt = now;
  const rb = lrRouteBearingAhead(myPos);
  const useBearing = (rb !== null && rb !== undefined) ? rb : (myHeading || 0);
  try { map.easeTo({ center: [myPos.lng, myPos.lat], bearing: useBearing, pitch: 0, zoom: Math.max(map.getZoom(), 17), duration: 350, essential: false }); } catch (e) {}
}
function lrRecenterToRouteView() {
  // Nut ◎: ve goc nhin chi duong (bam theo minh + nhin doc duong xanh).
  try {
    lrFollowMode = 'follow';
    $('btnLocateMe')?.classList.remove('free-mode');
    if (map) map.stop();
    if (myPos && map) {
      const rb = lrRouteBearingAhead(myPos);
      const useBearing = (rb !== null && rb !== undefined) ? rb : (myHeading || 0);
      map.easeTo({ center: [myPos.lng, myPos.lat], bearing: useBearing, pitch: 0, zoom: Math.max(map.getZoom(), 17), duration: 500, essential: true });
    }
  } catch (e) {}
}
function lrUpdateNavHud() {
  // Chi dan re tiep theo (tieng Viet) tren HUD dan duong.
  const el = $('navNext'); if (!el || !myPos) return;
  try {
    const steps = lrNavSteps || [];
    let next = null, minD = Infinity;
    for (const st of steps) {
      const loc = st?.maneuver?.location; // [lng, lat] (dang Worker)
      if (!loc) continue;
      const d = calcDist(myPos.lat, myPos.lng, loc[1], loc[0]);
      if (d > 5 && d < minD) { minD = d; next = st; }
    }
    if (next) {
      const txt = lrTranslate(next.maneuver?.instruction || '');
      el.textContent = `➡️ ${txt}${minD < 1000 ? ` — còn ${Math.round(minD)} m` : ` — còn ${(minD / 1000).toFixed(1)} km`}`;
    } else el.textContent = '';
  } catch (e) {}
}
function lrTranslate(text) {
  try {
    if (typeof window !== 'undefined' && window.DRIVEKIT_DICT && typeof window.DRIVEKIT_DICT.translate === 'function') return window.DRIVEKIT_DICT.translate(text);
  } catch (e) {}
  return String(text || '');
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

/* ========== [v6] Data app chính trên map phòng: trạm thu phí + phí,
   thư viện địa điểm, biển báo Mapillary ========== */
function loadLrMapData() {
  if (!map || mapDataLoaded) return;
  mapDataLoaded = true;
  loadLrTollStations();
  loadLrMandatoryPlaces();
  initLrSigns();
}
/* ---- Trạm thu phí: 515 trạm (map/toll_stations.json), icon ₫ vàng ---- */
async function loadLrTollStations() {
  if (allTollStations.length) { addLrTollLayer(); return; }
  try {
    const r = await fetch('../map/toll_stations.json');
    const d = await r.json();
    allTollStations = (d.stations || []).filter((s) => s && typeof s.lat === 'number' && typeof s.lng === 'number');
    addLrTollLayer();
  } catch (e) { console.warn('[LiveRoom] Toll stations:', e); }
}
function lrTollStationsGeoJSON() {
  return { type: 'FeatureCollection', features: allTollStations.map((st) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [st.lng, st.lat] }, properties: { name: st.name || 'Trạm thu phí (chưa có tên)', lat: st.lat, lng: st.lng } })) };
}
function lrMakeTollIcon() {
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
let lrTollClickBound = false;
function addLrTollLayer() {
  if (!map || !allTollStations.length) return;
  try {
    if (!map.getSource('lr-toll-src')) map.addSource('lr-toll-src', { type: 'geojson', data: lrTollStationsGeoJSON() });
    else map.getSource('lr-toll-src').setData(lrTollStationsGeoJSON());
    if (!map.hasImage('lr-toll-icon')) map.addImage('lr-toll-icon', lrMakeTollIcon(), { pixelRatio: 2 });
    if (!map.getLayer('lr-toll')) {
      map.addLayer({ id: 'lr-toll', type: 'symbol', source: 'lr-toll-src', minzoom: 14, layout: { 'icon-image': 'lr-toll-icon', 'icon-size': 1, 'icon-allow-overlap': true } });
    }
    if (!map.getLayer('lr-toll-label')) {
      map.addLayer({ id: 'lr-toll-label', type: 'symbol', source: 'lr-toll-src', minzoom: 15, layout: { 'text-field': ['get', 'name'], 'text-size': 11, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-allow-overlap': false }, paint: { 'text-color': '#92400e', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } });
    }
    if (!lrTollClickBound) {
      lrTollClickBound = true;
      map.on('click', 'lr-toll', (e) => {
        const f = e.features && e.features[0];
        if (!f) return;
        const p = f.properties || {};
        const coords = f.geometry && f.geometry.coordinates;
        if (!coords) return;
        const pop = new maplibregl.Popup({ offset: 18 })
          .setLngLat(coords)
          .setHTML(`<div style="font-weight:700">${esc(p.name || 'Trạm thu phí')}</div><div style="font-size:.75rem;color:#666">Trạm thu phí · ${Number(p.lat).toFixed(5)}, ${Number(p.lng).toFixed(5)}</div><button data-lr-toll-price style="margin-top:8px;width:100%;padding:8px;border:0;border-radius:8px;background:#f59e0b;color:#fff;font-weight:800;cursor:pointer">💰 Tra cứu phí cao tốc</button>`)
          .addTo(map);
        pop.getElement()?.querySelector('[data-lr-toll-price]')?.addEventListener('click', () => { pop.remove(); openLrTollPricePanel(''); });
      });
    }
  } catch (e) { console.warn('[LiveRoom] Toll layer:', e); }
}
/* ---- Giá phí cao tốc: GAS + Google Sheet (như app chính). GAS chỉ có
   giá theo cặp đầu–cuối / toàn tuyến, KHÔNG có giá từng trạm lẻ. ---- */
function lrTollNormalize(s) {
  try { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  catch (e) { return String(s || '').toLowerCase(); }
}
function lrFormatVND(n) {
  const v = Number(n);
  if (!isFinite(v)) return '—';
  return v.toLocaleString('vi-VN') + 'đ';
}
async function lrLoadTollPrices() {
  if (tollPricesCache && tollPricesCache.length) return tollPricesCache;
  if (tollPricesPromise) return tollPricesPromise;
  tollPricesPromise = (async () => {
    try {
      const raw = localStorage.getItem(TOLL_PRICE_CACHE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && Array.isArray(saved.data) && saved.data.length && Date.now() - saved.at < TOLL_PRICE_CACHE_MS) {
          tollPricesCache = saved.data;
          return tollPricesCache;
        }
      }
    } catch (e) {}
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 10000);
      let r;
      try { r = await fetch(TOLL_GAS_URL, { signal: ctrl.signal }); }
      finally { clearTimeout(timer); }
      const d = await r.json();
      if (!Array.isArray(d) || !d.length) throw new Error('empty');
      tollPricesCache = d;
      try { localStorage.setItem(TOLL_PRICE_CACHE_KEY, JSON.stringify({ at: Date.now(), data: d })); } catch (e) {}
      return tollPricesCache;
    } catch (e) {
      try {
        const raw = localStorage.getItem(TOLL_PRICE_CACHE_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          if (saved && Array.isArray(saved.data) && saved.data.length) { tollPricesCache = saved.data; return tollPricesCache; }
        }
      } catch (e2) {}
      tollPricesCache = [];
      return tollPricesCache;
    }
  })();
  return tollPricesPromise;
}
function renderLrTollPrices(filter) {
  const box = $('tollPriceList'); if (!box) return;
  const rows = tollPricesCache || [];
  const q = lrTollNormalize(filter || '');
  const hits = rows.filter((r) => !q || lrTollNormalize(r.route || r.name || '').includes(q));
  if (!hits.length) { box.innerHTML = '<div style="color:var(--muted);font-size:.9rem;padding:8px 4px;">Không có giá cho tuyến này (giá theo cặp đầu–cuối, không có giá từng trạm lẻ).</div>'; return; }
  box.innerHTML = '';
  hits.slice(0, 30).forEach((r) => {
    const prices = Array.isArray(r.prices) ? r.prices : [];
    const d = document.createElement('div');
    d.className = 'toll-row';
    d.innerHTML = `<b>${esc(r.route || r.name || 'Tuyến cao tốc')}</b><div class="prices">${[1, 2, 3, 4, 5].map((g) => `Nhóm ${g}: <b>${lrFormatVND(prices[g - 1])}</b>`).join(' • ')}</div>`;
    box.appendChild(d);
  });
  if (hits.length > 30) {
    const more = document.createElement('div');
    more.style.cssText = 'color:var(--muted);font-size:.8rem;padding:8px 4px;';
    more.textContent = `Còn ${hits.length - 30} tuyến — gõ thêm để lọc.`;
    box.appendChild(more);
  }
}
function openLrTollPricePanel(filter) {
  closeSheets();
  $('tollPricePanel').classList.remove('hidden');
  const inp = $('tollPriceSearch');
  if (inp) { inp.value = filter || ''; }
  const box = $('tollPriceList');
  if (box) box.innerHTML = '<div style="color:var(--muted);font-size:.9rem;padding:8px 4px;">Đang tải giá phí…</div>';
  lrLoadTollPrices().then(() => renderLrTollPrices(inp ? inp.value : ''));
}
$('tollPriceSearch')?.addEventListener('input', () => renderLrTollPrices($('tollPriceSearch').value));
$('btnCloseTollPrice')?.addEventListener('click', () => $('tollPricePanel').classList.add('hidden'));
/* ---- Thư viện địa điểm: 174 chỗ (map/mandatory_places.json), pin ★ teal ---- */
async function loadLrMandatoryPlaces() {
  if (allMandatoryPlaces.length) { addLrMandatoryLayer(); return; }
  try {
    const r = await fetch('../map/mandatory_places.json');
    const d = await r.json();
    allMandatoryPlaces = (d.places || []).filter((p) => p && typeof p.lat === 'number' && typeof p.lon === 'number');
    addLrMandatoryLayer();
  } catch (e) { console.warn('[LiveRoom] Mandatory places:', e); }
}
function lrMandatoryGeoJSON() {
  return { type: 'FeatureCollection', features: allMandatoryPlaces.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { id: p.id || '', name: p.name, address: p.address || '', desc: p.desc || '', province: p.province || '', region: p.region || '' } })) };
}
function lrMakeMandatoryIcon() {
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
let lrMandatoryClickBound = false;
function addLrMandatoryLayer() {
  if (!map || !allMandatoryPlaces.length) return;
  try {
    if (!map.getSource('lr-mandatory-src')) map.addSource('lr-mandatory-src', { type: 'geojson', data: lrMandatoryGeoJSON() });
    else map.getSource('lr-mandatory-src').setData(lrMandatoryGeoJSON());
    if (!map.hasImage('lr-mandatory-icon')) map.addImage('lr-mandatory-icon', lrMakeMandatoryIcon(), { pixelRatio: 2 });
    if (!map.getLayer('lr-mandatory')) {
      map.addLayer({ id: 'lr-mandatory', type: 'symbol', source: 'lr-mandatory-src', minzoom: 10, layout: { 'icon-image': 'lr-mandatory-icon', 'icon-size': 1, 'icon-allow-overlap': true } });
    }
    if (!map.getLayer('lr-mandatory-label')) {
      map.addLayer({ id: 'lr-mandatory-label', type: 'symbol', source: 'lr-mandatory-src', minzoom: 12, layout: { 'text-field': ['get', 'name'], 'text-size': 11, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-allow-overlap': false }, paint: { 'text-color': '#0f766e', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } });
    }
    if (!lrMandatoryClickBound) {
      lrMandatoryClickBound = true;
      map.on('click', 'lr-mandatory', (e) => {
        const f = e.features && e.features[0];
        if (!f) return;
        const p = f.properties || {};
        const coords = f.geometry && f.geometry.coordinates;
        if (!coords) return;
        openLrMandatoryDetail(p.id, p, coords);
      });
    }
  } catch (e) { console.warn('[LiveRoom] Mandatory layer:', e); }
}
function openLrMandatoryDetail(id, props, coords) {
  const place = (allMandatoryPlaces || []).find((p) => p.id === id)
    || (allMandatoryPlaces || []).find((p) => p.name === (props && props.name));
  if (!place) return;
  $('mandTitle').textContent = place.name;
  const imgs = Array.isArray(place.images) ? place.images.slice(0, 2) : [];
  const photos = imgs.length
    ? `<div class="mand-photos">${imgs.map((im) => `<img src="${esc(im.url || '')}" alt="${esc(place.name)}" loading="lazy">`).join('')}</div>`
      + `<div class="mand-photo-credit">${imgs.map((im) => esc([im.credit, im.license].filter(Boolean).join(' • '))).filter(Boolean).join(' • ')}</div>`
    : '';
  $('mandBody').innerHTML = `
    ${photos}
    <div style="font-weight:900;font-size:1.05rem;margin-bottom:2px;">★ ${esc(place.name)}</div>
    <div style="color:var(--muted);font-size:.82rem;margin-bottom:8px;">${esc(place.address || '')}${place.province ? ' • ' + esc(place.province) : ''}</div>
    <div class="mand-place-desc">${esc(place.desc || '')}</div>
    <button class="cta" id="lrMandGoBtn" style="width:100%;padding:13px;border:none;border-radius:12px;background:#3b82f6;color:#fff;font-weight:800;font-size:.95rem;"><i class="fas fa-location-arrow"></i> Đi tới địa điểm này</button>`;
  closeSheets();
  $('mandPanel').classList.remove('hidden');
  $('lrMandGoBtn')?.addEventListener('click', () => {
    setDestination({ lat: place.lat, lng: place.lon, name: place.name });
    $('mandPanel').classList.add('hidden');
  });
}
$('btnCloseMand')?.addEventListener('click', () => $('mandPanel').classList.add('hidden'));
/* ---- Biển báo giao thông: Mapillary vector tiles (như app chính) ----
   Layer symbol minzoom 16, icon theo mã biển (object_value/value), nap
   SVG theo nhu cau qua 'styleimagemissing' + preload trong viewport. */
function lrMakeFallbackSignImage() {
  const size = 32;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ef4444';
  ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'white';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', size / 2, size / 2);
  return ctx.getImageData(0, 0, size, size);
}
function lrRasterizeSvg(url, size = 48) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size);
        resolve({ width: size, height: size, data: new Uint8Array(data.data.buffer) });
      } catch (e) { reject(e); }
    };
    img.onerror = () => reject(new Error('load svg: ' + url));
    img.src = url;
  });
}
async function lrEnsureSignIcon(code) {
  if (!code || typeof code !== 'string' || !map) return null;
  if (map.hasImage(code)) return code;
  if (_loadingSignIcons.has(code)) return _loadingSignIcons.get(code);
  const promise = (async () => {
    try {
      const raster = await lrRasterizeSvg(`${MAPILLARY_SIGN_BASE}/${code}.svg`, 48);
      if (!map.hasImage(code)) map.addImage(code, raster, { sdf: false });
      return code;
    } catch (err) {
      if (!map.hasImage('sign-fallback')) {
        try { map.addImage('sign-fallback', lrMakeFallbackSignImage()); } catch (e) {}
      }
      return 'sign-fallback';
    } finally { _loadingSignIcons.delete(code); }
  })();
  _loadingSignIcons.set(code, promise);
  return promise;
}
function lrPreloadVisibleSignIcons() {
  if (!map || !map.getLayer('lr-signs')) return;
  try {
    const features = map.queryRenderedFeatures({ layers: ['lr-signs'] }) || [];
    const codes = new Set();
    for (const f of features) {
      const code = f.properties && (f.properties.object_value || f.properties.value);
      if (code && typeof code === 'string') codes.add(code);
      if (codes.size >= 120) break;
    }
    codes.forEach((code) => lrEnsureSignIcon(code));
  } catch (e) {}
}
function addLrSignsLayer() {
  if (!map || !map.isStyleLoaded()) return false;
  if (!map.hasImage('sign-fallback')) { try { map.addImage('sign-fallback', lrMakeFallbackSignImage()); } catch (e) {} }
  if (map.getLayer('lr-signs')) return true;
  if (!map.getSource('lr-signs-src')) return false;
  try {
    map.addLayer({
      id: 'lr-signs', type: 'symbol', source: 'lr-signs-src', 'source-layer': 'traffic_sign', minzoom: 16,
      layout: {
        'icon-image': ['coalesce', ['get', 'object_value'], ['get', 'value'], 'sign-fallback'],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.4, 18, 0.9],
        'icon-allow-overlap': false, 'icon-ignore-placement': false, 'icon-padding': 4, 'icon-anchor': 'center'
      },
      paint: { 'icon-opacity': 0.95 }
    });
  } catch (e) { return false; }
  map.off('click', 'lr-signs');
  map.on('click', 'lr-signs', (ev) => {
    const f = ev.features && ev.features[0];
    if (!f) return;
    const code = (f.properties && (f.properties.object_value || f.properties.value)) || 'Không rõ';
    const imgUrl = `${MAPILLARY_SIGN_BASE}/${code}.svg`;
    new maplibregl.Popup({ offset: 12 }).setLngLat(ev.lngLat)
      .setHTML(`<div style="text-align:center;min-width:120px;"><b>Biển báo ${esc(code)}</b><br><img src="${esc(imgUrl)}" style="width:64px;height:64px;margin-top:6px;" onerror="this.style.display='none'"><br><small style="color:#666">Biển báo giao thông (Mapillary)</small></div>`)
      .addTo(map);
  });
  return true;
}
function initLrSigns() {
  if (!map || signLayerReady) return;
  signLayerReady = true;
  if (!map.getSource('lr-signs-src')) {
    try {
      map.addSource('lr-signs-src', { type: 'vector', tiles: [MAPILLARY_VTP_URL('{z}', '{x}', '{y}')], minzoom: 14, maxzoom: 14 });
    } catch (e) { console.warn('[LiveRoom] Signs source:', e); return; }
  }
  if (!map._lrSignImageMissingBound) {
    map._lrSignImageMissingBound = true;
    map.on('styleimagemissing', (e) => {
      const id = e.id;
      if (!id || id === 'sign-fallback') return;
      if (map.hasImage(id)) return;
      lrEnsureSignIcon(id);
    });
  }
  map.on('sourcedata', (e) => {
    if (e.sourceId !== 'lr-signs-src') return;
    addLrSignsLayer();
    if (!e.isSourceLoaded) return;
    if (signPreloadTimer) clearTimeout(signPreloadTimer);
    signPreloadTimer = setTimeout(lrPreloadVisibleSignIcons, 500);
  });
  addLrSignsLayer();
}

/* ========== Theo dõi phòng (thành viên + nav + kết thúc) ========== */
function subscribeRoom(code) {
  if (roomUnsub) { roomUnsub(); roomUnsub = null; }
  roomUnsub = onValue(lrDbRef(`live_rooms/${code}`), (snap) => {
    const data = snap.val();
    if (!data) { // phòng đã bị xóa
      if (roomCode && !hostOutHandled) { toast('Phòng đã đóng'); leaveRoomLocal(false); }
      return;
    }
    lastRoomData = data;
    if (data.endedAt) { // host kết thúc phiên -> mọi người out về màn hình chính Live Room
      if (roomCode) { toast('Host đã kết thúc phiên'); leaveRoomLocal(true); }
      return;
    }
    // [v6] Host out: host da tung co trong phong (hostSeenOnce) ma gio node
    // host bien mat (onDisconnect xoa khi host tat app/mat mang) -> ca phong
    // chet + lich trinh chet + popup 'Chu phong da thoat ra ngoai'.
    const hostUid = data.host;
    const hostMember = hostUid && data.members ? data.members[hostUid] : null;
    if (hostMember) hostSeenOnce = true;
    if (hostSeenOnce && !hostMember && !hostOutHandled && !isHost) {
      hostOutHandled = true;
      $('hostOutModal')?.classList.remove('hidden');
      // Dung day GPS ngay — khong thi set 7s/lan se hoi sinh node phong vua xoa.
      if (gpsInterval) { clearInterval(gpsInterval); gpsInterval = null; }
      // Xoa ca phong (lich trinh chet theo) — onValue nhan data=null se bi
      // chan boi hostOutHandled, khong toast 'Phong da dong' de.
      lrRemoveRoom(`live_rooms/${code}`).catch(() => {});
      return;
    }
    // [v6] Lich trinh phong (tam) + diem den AI goi y.
    roomItinerary = data.itinerary || null;
    suggestedDest = data.suggestedDest || null;
    renderItineraryBtn(); renderSuggestChip();
    members = Object.values(data.members || {});
    renderMembers();
    handleCallSignals(data.calls || null);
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
        lrSetRoom(`live_rooms/${code}/nav/state`, 'ready').catch(() => {});
      }
    }
  }, (err) => { console.warn('[LiveRoom] subscribe:', err); lrMaybeFailover(err); });
}
$('btnHostOutOk')?.addEventListener('click', async () => {
  $('hostOutModal')?.classList.add('hidden');
  await leaveRoomLocal(false);
});

/* ========== [v6] Lịch trình phòng (TẠM) + điểm đến AI gợi ý ========== */
// Lich trinh phong luu Y NHU app chinh luu savedTrips (cung field/format),
// nhung nam o node phong live_rooms/<code>/itinerary nen chet cung phong:
// host ket thuc / host out -> node phong bi xoa, lich trinh chet theo.
function renderItineraryBtn() {
  $('btnItinerary')?.classList.toggle('hidden', !roomItinerary);
}
function renderItineraryPanel() {
  const body = $('itineraryBody');
  if (!body) return;
  if (!roomItinerary) { body.innerHTML = '<p style="color:var(--muted);font-size:.9rem;">Chưa có lịch trình phòng. Nhờ AI lập kế hoạch cho cả phòng nhé.</p>'; $('btnDeleteItinerary')?.classList.add('hidden'); return; }
  const t = roomItinerary;
  body.innerHTML = `
    <div style="font-weight:900;font-size:1rem;margin-bottom:4px;">${esc(t.name || 'Lịch trình phòng')}</div>
    <div style="color:var(--muted);font-size:.82rem;margin-bottom:10px;">${esc(t.city || '')}${t.checkin ? ' • ' + esc(t.checkin) : ''}${t.checkout ? ' – ' + esc(t.checkout) : ''} • bởi ${esc(t.createdByName || 'AI')}</div>
    <div style="font-size:.9rem;line-height:1.6;white-space:pre-wrap;">${esc(t.planText || '')}</div>
    <div style="color:var(--warn);font-size:.78rem;margin-top:12px;">Lịch trình tạm — kết thúc phòng là mất, không lưu vô hạn như app chính.</div>`;
  $('btnDeleteItinerary')?.classList.toggle('hidden', !isHost);
}
async function lrSaveRoomItinerary(trip) {
  if (!roomCode || !currentUser) return false;
  try {
    await lrSetRoom(`live_rooms/${roomCode}/itinerary`, {
      name: trip.name || `Lịch trình phòng ${roomCode}`,
      city: trip.city || (navDest?.name || destination?.name || ''),
      checkin: trip.checkin || null, checkout: trip.checkout || null,
      nights: trip.nights || null, adults: trip.adults || null, children: trip.children || null,
      departFrom: trip.departFrom || null, hotelArea: trip.hotelArea || null, hotelName: trip.hotelName || null,
      tripBudget: trip.tripBudget || null, hotelBudget: trip.hotelBudget || null,
      planText: (trip.planText || '').slice(0, 8000),
      timestamp: Date.now(), createdBy: currentUser.uid, createdByName: myName(),
    });
    toast('Đã lưu lịch trình phòng');
    return true;
  } catch (e) { toast('Lưu lịch trình không được: ' + (e.message || e)); return false; }
}
$('btnItinerary')?.addEventListener('click', () => { closeSheets(); renderItineraryPanel(); $('itineraryPanel').classList.remove('hidden'); });
$('btnCloseItinerary')?.addEventListener('click', () => $('itineraryPanel').classList.add('hidden'));
$('btnDeleteItinerary')?.addEventListener('click', async () => {
  if (!isHost || !roomCode) return;
  if (!confirm('Xóa lịch trình phòng?')) return;
  try { await lrRemoveRoom(`live_rooms/${roomCode}/itinerary`); toast('Đã xóa lịch trình phòng'); } catch (e) { toast('Lỗi: ' + (e.message || e)); }
});
// Diem den AI goi y: ghi vao node phong de ca phong thay; host bam
// 'Đặt làm điểm đến' thi lay lam diem den chung roi bam Chi duong.
function renderSuggestChip() {
  const chip = $('suggestChip'); if (!chip) return;
  if (!suggestedDest) { chip.classList.add('hidden'); return; }
  $('suggestText').textContent = `AI gợi ý: ${suggestedDest.name || 'điểm đến'}`;
  chip.classList.remove('hidden');
  $('btnAdoptSuggest').textContent = isHost ? 'Đặt làm điểm đến' : 'Đề xuất với host';
}
async function lrSuggestDest(dest) {
  if (!roomCode || !dest?.lat || !dest?.lng) return;
  try {
    await lrSetRoom(`live_rooms/${roomCode}/suggestedDest`, { lat: dest.lat, lng: dest.lng, name: dest.name || '', by: currentUser?.uid || '', byName: myName(), at: Date.now() });
  } catch (e) { toast('Gợi ý không được: ' + (e.message || e)); }
}
$('btnAdoptSuggest')?.addEventListener('click', () => {
  if (!suggestedDest) return;
  setDestination({ lat: suggestedDest.lat, lng: suggestedDest.lng, name: suggestedDest.name });
  toast(isHost ? 'Đã đặt làm điểm đến — bấm Chỉ đường để bắt đầu' : 'Đã lưu gợi ý — nhờ host bấm Chỉ đường');
});
$('btnViewSuggest')?.addEventListener('click', () => {
  if (!suggestedDest || !map) return;
  map.flyTo({ center: [suggestedDest.lng, suggestedDest.lat], zoom: 15 });
});

/* ========== [v6] Trợ lý AI chung (cùng Worker AI app chính) ========== */
const LR_AI_SYSTEM_PROMPT = 'Bạn là Trợ lý AI của ứng dụng bản đồ và dẫn đường Đường Việt (DriveKit) tại Việt Nam. '
  + 'Trả lời bằng tiếng Việt, ngắn gọn, dễ hiểu, đúng trọng tâm, dùng gạch đầu dòng khi liệt kê.\n'
  + 'Bạn đang trả lời trong Live Room — một phòng chia sẻ vị trí theo thời gian thực của nhiều người. '
  + 'Bạn được cung cấp dữ liệu phòng: danh sách thành viên + vị trí từng người, điểm đến chung, tuyến chung, lịch trình phòng. '
  + 'Dùng dữ liệu đó để trả lời, đừng đoán vị trí.\n'
  + 'Khi được nhờ gợi ý điểm hẹn cho cả phòng: chọn điểm gặp nhau hợp lý cho mọi người (thường là điểm giữa các thành viên, gần đường lớn, dễ tìm), '
  + 'rồi kết thúc câu trả lời bằng <!--ROOM_DEST: vĩ độ,kinh độ, tên điểm --> trên một dòng riêng (ví dụ <!--ROOM_DEST: 10.96864,106.89619, Ngã tư Tân Biên -->), không giải thích gì về dòng này.\n'
  + 'Khi được nhờ lập tuyến chung cho cả phòng: đề xuất 1 điểm đến chung rồi kết thúc bằng <!--ROOM_DEST: vĩ độ,kinh độ, tên điểm --> như trên.\n'
  + 'Khi bạn đưa ra một lịch trình hoàn chỉnh cho cả phòng (có điểm đến, lịch trình từng ngày và chi phí ước tính), hãy kết thúc câu trả lời bằng <!--SAVE_ROOM_TRIP--> trên một dòng riêng, không giải thích gì về dòng này. '
  + 'Chỉ thêm dòng này khi bài trả lời là một lịch trình hoàn chỉnh; không thêm cho câu hỏi thường hay khi chỉ gợi ý địa điểm.\n'
  + 'KHÔNG tự bịa giá trạm thu phí, giờ mở cửa hay số điện thoại — nếu không có dữ liệu thì nói rõ là chưa có. '
  + 'Bạn KHÔNG đặt chỗ hay gọi xe — chỉ tư vấn và chỉ đường.';
let lrAiBusy = false, lrAiExclude = [], lrAiHistory = [];
function lrAiHistKey() { return roomCode ? `drivekit_lr_ai_${roomCode}` : 'drivekit_lr_ai'; }
function lrAiLoadHistory() {
  try {
    const raw = localStorage.getItem(lrAiHistKey());
    lrAiHistory = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(lrAiHistory)) lrAiHistory = [];
  } catch (e) { lrAiHistory = []; }
  const box = $('lrAiChat'); if (box) { box.innerHTML = ''; lrAiHistory.slice(-40).forEach((m) => lrAiAddMsg(m.role, m.content, { silent: true })); }
}
function lrAiSaveHistory() {
  try { localStorage.setItem(lrAiHistKey(), JSON.stringify(lrAiHistory.slice(-40))); } catch (e) {}
}
async function lrAiCallWorker(messages, exclude, opts) {
  opts = opts || {};
  const timeoutMs = (typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0) ? opts.timeoutMs : AI_TIMEOUT_MS;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const body = { messages, max_tokens: 4000, temperature: 0.7 };
    if (exclude && exclude.length) body.exclude = exclude;
    const r = await fetch(AI_WORKER_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || !j.reply) throw new Error('WORKER_ERROR');
    return j;
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error('AI_TIMEOUT');
    if (e && e.message === 'WORKER_ERROR') throw new Error('AI hiện không trả lời được, vui lòng thử lại sau.');
    throw new Error('Không kết nối được tới AI, kiểm tra mạng rồi thử lại.');
  } finally { clearTimeout(timer); }
}
function lrAiRoomContext() {
  const lines = [];
  try {
    if (roomCode) lines.push(`Phòng Live Room ${roomCode} — chủ phòng: ${members.find((m) => m.uid === lastRoomData?.host)?.name || ''}`);
    const act = activeMembers();
    if (act.length) {
      lines.push('Thành viên trong phòng (' + act.length + '): ' + act.map((m) => {
        let s = `${m.name || 'User'}${m.uid === currentUser?.uid ? ' (tôi)' : ''}${m.vehicle ? ' [' + m.vehicle + ']' : ''}`;
        if (m.lat && m.lng) {
          s += ` tại ${Number(m.lat).toFixed(5)}, ${Number(m.lng).toFixed(5)}`;
          if (myPos && m.uid !== currentUser?.uid) s += ` (cách tôi ${(calcDist(myPos.lat, myPos.lng, m.lat, m.lng) / 1000).toFixed(1)} km)`;
        }
        return s;
      }).join('; '));
    }
    if (myPos) lines.push(`Vị trí của tôi: ${myPos.lat.toFixed(5)}, ${myPos.lng.toFixed(5)}`);
    if (destination) lines.push(`Điểm đến đã chọn: ${destination.name || ''} (${destination.lat}, ${destination.lng})`);
    if (navDest) lines.push(`Điểm đến chung đang dẫn đường: ${navDest.name || ''} — trạng thái: ${navState}`);
    if (roomItinerary) lines.push(`Lịch trình phòng hiện có: ${roomItinerary.name || ''} — ${roomItinerary.city || ''}`);
    const wx = $('wxDesc')?.textContent;
    if (wx) lines.push('Thời tiết tại chỗ tôi: ' + wx);
  } catch (e) {}
  return lines.join('\n');
}
function lrAiRenderReply(text) {
  let t = esc(String(text || ''));
  t = t.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  t = t.replace(/^[-•]\s+/gm, '• ');
  return t.replace(/\n/g, '<br>');
}
function lrAiAddMsg(role, text, opts) {
  opts = opts || {};
  const box = $('lrAiChat'); if (!box) return null;
  const div = document.createElement('div');
  div.className = 'lr-ai-msg ' + (role === 'user' ? 'user' : 'ai');
  div.innerHTML = lrAiRenderReply(text);
  // [v6] Bai tra loi trong giong lich trinh -> nut luu lam lich trinh phong.
  if (role === 'assistant' && !opts.silent && /ngày 1|lịch trình|ngay 1|lich trinh/i.test(text)) {
    const wrap = document.createElement('div');
    wrap.className = 'lr-ai-suggest';
    wrap.innerHTML = `<div style="font-weight:800;font-size:.85rem;">Lịch trình này lưu cho cả phòng nhé?</div>`;
    const btn = document.createElement('button');
    btn.className = 'cta'; btn.textContent = '💾 Lưu làm lịch trình phòng';
    btn.addEventListener('click', async () => {
      const ok = await lrSaveRoomItinerary({ name: `Lịch trình phòng ${roomCode}`, city: navDest?.name || destination?.name || '', planText: text });
      if (ok) { renderItineraryPanel(); }
    });
    wrap.appendChild(btn);
    div.appendChild(wrap);
  }
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  return div;
}
function lrAiParseMarkers(reply) {
  // <!--ROOM_DEST: lat,lng, ten --> -> goi y diem den chung cho ca phong.
  const m = String(reply || '').match(/<!--\s*ROOM_DEST:\s*(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)\s*,\s*([^>-]+?)\s*-->/i);
  if (m) {
    const dest = { lat: parseFloat(m[1]), lng: parseFloat(m[2]), name: m[3].trim() };
    if (isFinite(dest.lat) && isFinite(dest.lng) && Math.abs(dest.lat) <= 90 && Math.abs(dest.lng) <= 180) {
      lrSuggestDest(dest);
      return { dest };
    }
  }
  return null;
}
async function lrAiAsk(userText, opts) {
  opts = opts || {};
  if (lrAiBusy) { toast('AI đang trả lời, đợi chút nhé'); return; }
  const text = String(userText || '').trim();
  if (!text) return;
  lrAiBusy = true;
  lrAiAddMsg('user', text);
  lrAiHistory.push({ role: 'user', content: text }); lrAiSaveHistory();
  const typing = document.createElement('div');
  typing.className = 'lr-typing'; typing.textContent = 'AI đang trả lời…';
  $('lrAiChat')?.appendChild(typing);
  try {
    const ctx = lrAiRoomContext();
    const system = LR_AI_SYSTEM_PROMPT + (ctx ? '\n\nDữ liệu phòng hiện tại:\n' + ctx : '');
    const history = lrAiHistory.slice(-20).map((m) => ({ role: m.role, content: m.content }));
    const messages = [{ role: 'system', content: system }, ...history];
    let j = null, lastErr = null;
    try { j = await lrAiCallWorker(messages, lrAiExclude); }
    catch (e) {
      lastErr = e;
      // [v6] Het 120s khong reply: goi lai 1 lan, bo nha cung cap dau tien
      // trong thu tu (100milionseek). Retry bo dan tu dau danh sach.
      if (e && e.message === 'AI_TIMEOUT') {
        const next = AI_PROVIDER_ORDER.find((p) => !lrAiExclude.includes(p));
        lrAiExclude = next ? lrAiExclude.concat([next]) : [];
        try { j = await lrAiCallWorker(messages, lrAiExclude); lastErr = null; } catch (e2) { lastErr = e2; }
      }
    }
    typing.remove();
    if (!j) throw lastErr || new Error('AI hiện không trả lời được, vui lòng thử lại sau.');
    let reply = String(j.reply || '');
    const hasSaveTrip = /<!--\s*SAVE_ROOM_TRIP\s*-->/.test(reply);
    reply = reply.replace(/<!--\s*ROOM_DEST:[^>]*-->/gi, '').replace(/<!--\s*SAVE_ROOM_TRIP\s*-->/gi, '').trim();
    const parsed = lrAiParseMarkers(j.reply);
    lrAiAddMsg('assistant', reply);
    lrAiHistory.push({ role: 'assistant', content: reply }); lrAiSaveHistory();
    if (hasSaveTrip) {
      await lrSaveRoomItinerary({ name: `Lịch trình phòng ${roomCode}`, city: navDest?.name || destination?.name || '', planText: reply });
    }
    if (parsed?.dest) toast(`AI gợi ý điểm đến: ${parsed.dest.name}`);
  } catch (e) {
    typing.remove();
    lrAiAddMsg('assistant', 'Lỗi: ' + (e.message || e));
  } finally { lrAiBusy = false; }
}
$('btnAi')?.addEventListener('click', () => {
  closeSheets();
  $('aiPanel').classList.remove('hidden');
  lrAiLoadHistory();
  $('lrAiInput')?.focus();
});
$('btnCloseAi')?.addEventListener('click', () => $('aiPanel').classList.add('hidden'));
function lrAiSend() {
  const inp = $('lrAiInput'); if (!inp) return;
  const v = inp.value.trim(); if (!v) return;
  inp.value = '';
  lrAiAsk(v);
}
$('lrAiSend')?.addEventListener('click', lrAiSend);
$('lrAiInput')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') lrAiSend(); });
$('chipAiQa')?.addEventListener('click', () => $('lrAiInput')?.focus());
$('chipAiMeet')?.addEventListener('click', () => lrAiAsk('Gợi ý điểm hẹn cho cả phòng mình gặp nhau. Tính từ vị trí các thành viên hiện tại.'));
$('chipAiRoute')?.addEventListener('click', () => lrAiAsk('Lập tuyến chung cho cả phòng đi chơi. Đề xuất 1 điểm đến chung và lịch trình gọn trong ngày.'));
function renderMembers() {
  const act = activeMembers();
  $('memberCount').textContent = act.length;
  const strip = $('membersStrip');
  strip.innerHTML = '';
  act.forEach((m) => {
    const isMe = m.uid === currentUser?.uid;
    const d = document.createElement('div');
    d.className = 'member-dot' + (isMe ? ' me' : '') + (viewUid === m.uid ? ' viewing' : '');
    if (m.photo) { d.innerHTML = `<img src="${esc(m.photo)}" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover;display:block;">`; d.style.overflow = 'hidden'; d.style.padding = '0'; }
    else d.textContent = (m.name || 'U').charAt(0).toUpperCase();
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
      el.className = 'live-pin';
      if (m.photo) { el.style.backgroundImage = `url("${m.photo}")`; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center'; }
      else el.textContent = (m.name || 'U').charAt(0).toUpperCase();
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
// Nút locate me (icon ◎): khi dang dan duong thi ve goc nhin chi duong
// (bam theo minh + nhin doc duong); khong dan duong thi ve vi tri cua minh.
$('btnLocateMe').addEventListener('click', async () => {
  setView(null);
  if (navigating) { lrRecenterToRouteView(); return; }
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
  lrLeaving = true;
  hangupCall(false).catch(() => {});
  lrPresence(false, false);
  if (gpsInterval) { clearInterval(gpsInterval); gpsInterval = null; }
  if (geoWatchId != null) { try { navigator.geolocation.clearWatch(geoWatchId); } catch (e) {} geoWatchId = null; }
  if (animRafId != null) { cancelAnimationFrame(animRafId); animRafId = null; }
  memberAnims = {}; memberTargets = {};
  if (wxTimer) { clearInterval(wxTimer); wxTimer = null; }
  cleanupDataSubscriptions();
  clearSearchResultMarkers();
  if (roomUnsub) { roomUnsub(); roomUnsub = null; }
  if (removeMe && currentUser && roomCode) {
    await lrRemoveRoom(`live_rooms/${roomCode}/members/${currentUser.uid}`).catch(() => {});
  }
  clearRoute();
  Object.values(memberMarkers).forEach((mk) => { try { mk.remove(); } catch (e) {} });
  memberMarkers = {};
  if (myMarker) { try { myMarker.remove(); } catch (e) {} myMarker = null; }
  if (destMarker) { try { destMarker.remove(); } catch (e) {} destMarker = null; }
  if (touchMarker) { try { touchMarker.remove(); } catch (e) {} touchMarker = null; }
  roomCode = null; isHost = false; members = []; navState = 'idle'; navDest = null; navigating = false; viewUid = null;
  // [v6] Reset trang thai phong: lich trinh, goi y, host-out, failover ve cu
  // (lan vao phong sau thu lai tu dau; neu cu van het han muc se failover lai).
  roomItinerary = null; suggestedDest = null; lastRoomData = null;
  hostSeenOnce = false; hostOutHandled = false;
  lrDb = db; lrDbMode = 'old'; lrSetFbChip();
  document.body.classList.remove('lr-navigating');
  $('hostOutModal')?.classList.add('hidden');
  closeSheets(); $('weatherCard').classList.add('hidden');
  showScreen('home');
}
$('btnLeaveRoom').addEventListener('click', async () => { await leaveRoomLocal(true); toast('Đã rời phòng'); });
$('btnEndSession').addEventListener('click', async () => {
  if (!isHost || !roomCode) return;
  if (!confirm('Kết thúc phiên cho cả phòng? Mọi người sẽ về màn hình chính Live Room.')) return;
  try {
    await lrSetRoom(`live_rooms/${roomCode}/endedAt`, Date.now());
    // [v6] Phong ket thuc -> lich trinh phong chet theo.
    await lrRemoveRoom(`live_rooms/${roomCode}/itinerary`).catch(() => {});
  } catch (e) { toast('Lỗi: ' + (e.message || e)); }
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
    await lrUpdateRoom(updates);
  } catch (e) { toast('Lỗi: ' + (e.message || e)); }
});
$('btnCloseVehicle').addEventListener('click', () => $('vehiclePanel').classList.add('hidden'));
$('vehicleCancel').addEventListener('click', async () => {
  if (!isHost) { $('vehiclePanel').classList.add('hidden'); return; }
  try { await lrSetRoom(`live_rooms/${roomCode}/nav`, { state: 'idle' }); } catch (e) {}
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
        await lrSetRoom(`live_rooms/${roomCode}/members/${currentUser.uid}/vehicle`, v.mode);
        toast(`Bạn chọn: ${v.label}`);
      } catch (e) { toast('Lỗi: ' + (e.message || e)); }
    });
    list.appendChild(b);
  });
}
/* [v6] Geoapify tu frontend (nhu app chinh v149): Geoapify chan IP
   Cloudflare Workers (403) nen Worker khong goi duoc; trinh duyet goi
   thang thi duoc. Xoay 3 key, timeout 8s/key. Khong lang=vi (Geoapify
   khong co tieng Viet, tra 400) — chi dan tieng Anh, dich qua
   dictionary.js khi hien. Geometry la MultiLineString -> flatten.
   Xe may: mode=motorcycle tu tranh cao toc theo thiet ke Geoapify. */
function lrGeoapifyMode(mode) {
  const m = String(mode || 'driving').toLowerCase();
  if (m === 'motorcycle') return 'motorcycle';
  if (m === 'hd') return 'scooter';
  if (m === 'truck') return 'truck';
  if (m === 'bus') return 'bus';
  if (m === 'walking' || m === 'pedestrian') return 'walk';
  if (m === 'bicycle' || m === 'bike') return 'bicycle';
  return 'drive';
}
function lrMapGeoapifyManeuver(text) {
  const t = String(text || '').toLowerCase();
  if (t.includes('turn left') || t.includes(' left')) return { type: 'turn', modifier: 'left' };
  if (t.includes('turn right') || t.includes(' right')) return { type: 'turn', modifier: 'right' };
  if (t.includes('u-turn') || t.includes('uturn')) return { type: 'turn', modifier: 'uturn' };
  if (t.includes('roundabout')) return { type: 'roundabout', modifier: '' };
  if (t.includes('arrive') || t.includes('destination')) return { type: 'arrive', modifier: '' };
  if (t.includes('depart') || t.includes('start')) return { type: 'depart', modifier: '' };
  return { type: 'continue', modifier: '' };
}
async function lrFetchGeoapifyRouteFrontend(from, to, mode) {
  const gMode = lrGeoapifyMode(mode);
  for (const key of GEOAPIFY_FRONTEND_KEYS) {
    try {
      const u = 'https://api.geoapify.com/v1/routing?waypoints=' + from.lat + ',' + from.lng + '|' + to.lat + ',' + to.lng + '&mode=' + gMode + '&apiKey=' + key;
      const r = await fetch(u, { headers: { 'Accept': 'application/json' }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) continue;
      const j = await r.json();
      const feats = Array.isArray(j.features) ? j.features : [];
      if (!feats.length) return null;
      const out = [];
      for (const f of feats) {
        const props = f.properties || {};
        const geom = f.geometry || {};
        // MultiLineString: coordinates = [ [[lon,lat],...], ... ] -> lam phang.
        let rawCoords = [];
        if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) {
          for (const line of geom.coordinates) { if (Array.isArray(line)) rawCoords.push(...line); }
        } else if (Array.isArray(geom.coordinates)) {
          rawCoords = geom.coordinates;
        }
        if (rawCoords.length < 2) continue;
        const coords = rawCoords.map((c) => [c[1], c[0]]); // GeoJSON [lon,lat] -> web [lat,lon] (nhu Worker)
        const steps = [];
        const legs = Array.isArray(props.legs) ? props.legs : [];
        for (const leg of legs) {
          for (const st of (Array.isArray(leg.steps) ? leg.steps : [])) {
            const idx = Number.isInteger(st.from_index) ? st.from_index : 0;
            const c = rawCoords[idx] || rawCoords[0];
            const text = (st.instruction && st.instruction.text) || '';
            const mapped = lrMapGeoapifyManeuver(text);
            steps.push({ maneuver: { location: [c[0], c[1]], type: mapped.type, modifier: mapped.modifier, instruction: text }, distance: st.distance || 0, duration: st.duration || 0 });
          }
        }
        out.push({ geometry: { coordinates: coords }, distance: Math.round(props.distance || 0), duration: Math.round(props.time || 0), legs: [{ steps }], provider: 'Geoapify', mode });
      }
      const good = out.filter((x) => x.distance > 0 && x.geometry.coordinates.length >= 2);
      if (good.length) return good;
      return null;
    } catch (e) { continue; }
  }
  return null;
}
async function fetchRoute(origin, dest, mode) {
  // [v6] Thu Geoapify tu frontend truoc (nhu app chinh v149); loi thi
  // roi xuong Worker nhu cu (Valhalla -> Geoapify -> TomTom -> LocationIQ).
  try {
    const gRoutes = await lrFetchGeoapifyRouteFrontend(origin, dest, mode);
    if (gRoutes && gRoutes.length) {
      gRoutes.sort((a, b) => a.duration - b.duration);
      return gRoutes[0];
    }
  } catch (e) { /* roi xuong Worker */ }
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
    // [v6] Chi dan re (da dich tieng Viet khi hien) + goc nhin follow.
    lrNavSteps = (route.legs && route.legs[0] && Array.isArray(route.legs[0].steps)) ? route.legs[0].steps : [];
    lrFollowMode = 'follow';
    $('btnLocateMe')?.classList.remove('free-mode');
    document.body.classList.add('lr-navigating');
    drawRoute(route);
    $('navDest').textContent = `${navDest.name || 'Điểm đến'} • ${label}`;
    $('navMeta').textContent = `${(route.distance / 1000).toFixed(1)} km • khoảng ${Math.round(route.duration / 60)} phút${route.provider ? ' • ' + route.provider : ''}`;
    $('navHud').classList.remove('hidden');
    lrUpdateNavCamera();
    toast('Đã đủ ' + activeMembers().length + '/' + activeMembers().length + ' — bắt đầu dẫn đường');
  } catch (e) {
    toast('Không dẫn đường được: ' + (e.message || e));
    if (isHost && roomCode) { try { await lrSetRoom(`live_rooms/${roomCode}/nav`, { state: 'choosing', dest: navDest, hostUid: currentUser.uid, startedAt: Date.now() }); } catch (_) {} }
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
  navRoute = null; navigating = false; lrNavSteps = [];
  document.body.classList.remove('lr-navigating');
  $('btnLocateMe')?.classList.remove('free-mode');
  $('navNext') && ($('navNext').textContent = '');
  $('navHud')?.classList.add('hidden');
}
$('btnEndNav').addEventListener('click', async () => {
  clearRoute();
  if (isHost && roomCode) { try { await lrSetRoom(`live_rooms/${roomCode}/nav`, { state: 'idle' }); } catch (e) {} }
  toast('Đã kết thúc dẫn đường');
});

/* ========== Gọi thoại Live Room (2026-12-12) ==========
   Cả phòng + một một. Agora là đường chính, LiveKit dự phòng khi
   Agora lỗi/hết hạn mức. Vé do Worker calltool ký (kiểm tra đăng
   nhập Firebase), khóa bí mật không nằm ở frontend.
   Tín hiệu mời gọi qua RTDB live_rooms/<mã>/calls. */
const CALL_WORKER_URL = 'https://calltool.minhadof1.workers.dev';
const AGORA_SDK_URL = 'https://download.agora.io/sdk/release/AgoraRTC_N-4.24.0.js';
const LIVEKIT_SDK_URL = 'https://cdn.jsdelivr.net/npm/livekit-client@2/dist/livekit-client.umd.min.js';
let callState = null; // {provider, client, room, localTrack, channel, label, muted, peers:Set, startedAt, quotaMin, tier, warned}
let pendingInvite = null, seenInviteTs = 0, seenGroupTs = 0, groupCallInfo = null;
let callPresence = {}; // uid -> {channel,label,ts} tu live_rooms/<ma>/calls/presence
let callTickTimer = null;
/* Phut goi moi phien theo goi (user chot 2026-12-13). Goi lay tu
   lrPlan() (Worker pay /api/pay/plan, cache drivekit_pay_plan);
   khong doc duoc thi FREE. Admin khong gioi han (nhu han muc phien). */
const LR_CALL_MINUTES = { FREE: 40, PLUS: 70, PREMIUM: 150, CONNECT: 290 };
function lrFmtClock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
function lrMemberBusy(m) {
  if (!m || m.uid === currentUser?.uid) return false;
  if (m.inCall) return true;
  const p = callPresence[m.uid];
  return !!(p && Date.now() - (p.ts || 0) < 2 * 3600_000);
}
function lrCallTick() {
  if (!callState) return;
  const elapsed = (Date.now() - callState.startedAt) / 1000;
  const el = $('callElapsed'); if (el) el.textContent = lrFmtClock(elapsed);
  const rem = $('callRemaining');
  if (callState.quotaMin) {
    const left = callState.quotaMin * 60 - elapsed;
    if (rem) rem.textContent = left > 0 ? `• còn ${lrFmtClock(left)} (gói ${callState.tier})` : '';
    if (left <= 60 && left > 0 && !callState.warned) {
      callState.warned = true;
      toast('Cuộc gọi còn 1 phút theo hạn mức gói ' + callState.tier + ' nhé.', 5000);
    }
    if (left <= 0) {
      const q = callState.quotaMin, tier = callState.tier;
      hangupCall(false).catch(() => {});
      toast('Đã hết ' + q + ' phút gọi của gói ' + tier + ' — cuộc gọi đã tự kết thúc. Nâng cấp gói để gọi lâu hơn nhé.', 7000);
    }
  } else if (rem) rem.textContent = '• không giới hạn';
}
function lrStartCallTick() {
  if (callTickTimer) clearInterval(callTickTimer);
  lrCallTick();
  callTickTimer = setInterval(lrCallTick, 1000);
}
function lrStopCallTick() {
  if (callTickTimer) { clearInterval(callTickTimer); callTickTimer = null; }
}
const _loadedScripts = {};
function loadScriptOnce(url) {
  if (_loadedScripts[url]) return _loadedScripts[url];
  _loadedScripts[url] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url; s.onload = resolve; s.onerror = () => reject(new Error('Không tải được thư viện gọi'));
    document.head.appendChild(s);
  });
  return _loadedScripts[url];
}
async function callApi(path, body) {
  if (!currentUser) throw new Error('Chưa đăng nhập!');
  const idToken = await currentUser.getIdToken();
  const r = await fetch(CALL_WORKER_URL + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + idToken },
    body: JSON.stringify(body || {}),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || ('Lỗi máy chủ gọi ' + r.status));
  return j;
}
function pairChannel(uidA, uidB) {
  const s = [uidA, uidB].sort().join('|');
  let h1 = 0, h2 = 0;
  for (let i = 0; i < s.length; i++) { h1 = (h1 * 31 + s.charCodeAt(i)) >>> 0; h2 = (h2 * 17 + s.charCodeAt(i)) >>> 0; }
  return 'lr1-' + h1.toString(36) + h2.toString(36);
}
function callUiUpdate() {
  const bar = $('callBar');
  if (!callState) { bar.classList.add('hidden'); bar.classList.remove('minimized'); return; }
  bar.classList.remove('hidden');
  $('callLabel').textContent = callState.label;
  const n = callState.peers.size;
  $('callStatus').textContent = callState.connecting
    ? 'Đang kết nối…'
    : (n > 0 ? `Đang nói chuyện • ${n + 1} người` : 'Đang chờ người kia vào…');
  $('btnMute').classList.toggle('muted', !!callState.muted);
  $('btnMute').innerHTML = callState.muted
    ? '<i class="fas fa-microphone-slash"></i>' : '<i class="fas fa-microphone"></i>';
  lrCallTick();
}
const MIC_PERMISSION_MSG = 'Chưa cấp quyền micro. Hãy cho phép micro cho Đường Việt trong cài đặt ứng dụng/trình duyệt rồi gọi lại.';
function isMicPermissionError(e) {
  const name = String(e?.name || '');
  const msg = String(e?.message || e || '').toLowerCase();
  return name === 'NotAllowedError' || name === 'PermissionDeniedError' ||
    msg.includes('permission denied') || msg.includes('notallowederror') ||
    msg.includes('permission dismissed') || msg.includes('denied permission');
}
async function ensureMicPermission() {
  if (!navigator.mediaDevices?.getUserMedia) {
    const e = new Error('mic_unsupported'); e.name = 'NotSupportedError'; throw e;
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  stream.getTracks().forEach((track) => track.stop());
}
function friendlyCallError(e) {
  if (isMicPermissionError(e)) return MIC_PERMISSION_MSG;
  const name = String(e?.name || '');
  const msg = String(e?.message || e || '');
  const low = msg.toLowerCase();
  if (name === 'NotFoundError' || low.includes('device not found') || low.includes('no microphone')) {
    return 'Không tìm thấy micro trên máy. Hãy kiểm tra micro rồi gọi lại.';
  }
  if (name === 'NotReadableError' || low.includes('track start') || low.includes('could not start audio source')) {
    return 'Micro đang bị ứng dụng khác dùng. Hãy đóng ứng dụng đó rồi gọi lại.';
  }
  if (name === 'NotSupportedError' || low.includes('mic_unsupported')) {
    return 'Trình duyệt này không hỗ trợ gọi thoại. Hãy mở Đường Việt bằng ứng dụng hoặc trình duyệt khác.';
  }
  if (low.includes('không tải được thư viện gọi')) {
    return 'Không tải được thư viện gọi. Hãy kiểm tra mạng rồi gọi lại.';
  }
  if (low.includes('chưa đăng nhập') || low.includes('401') || low.includes('403') ||
      low.includes('unauthorized') || low.includes('invalid token') || low.includes('token')) {
    return 'Máy chủ gọi chưa xác thực được tài khoản. Hãy đăng nhập lại rồi gọi lại.';
  }
  if (low.includes('quota') || low.includes('limit exceeded') || low.includes('hết hạn mức')) {
    return 'Hạn mức gọi thoại đang hết. Hãy thử lại sau.';
  }
  if (low.includes('failed to fetch') || low.includes('network') || low.includes('offline') ||
      low.includes('timeout') || low.includes('timed out') || low.includes('connection')) {
    return 'Mạng yếu hoặc mất kết nối. Hãy kiểm tra mạng rồi gọi lại.';
  }
  if (low.includes('lỗi máy chủ gọi') || low.includes('server error') || low.includes('500') ||
      low.includes('502') || low.includes('503') || low.includes('504')) {
    return 'Máy chủ gọi đang lỗi. Hãy thử lại sau ít phút.';
  }
  return 'Không gọi được lúc này. Hãy thử lại sau.';
}
async function cleanupCallAttempt() {
  if (!callState) return;
  try { callState.localTrack?.stop(); callState.localTrack?.close(); } catch (e) {}
  try { await callState.client?.leave(); } catch (e) {}
  try { await callState.room?.disconnect(); } catch (e) {}
  callState.client = null; callState.room = null; callState.localTrack = null;
}
async function joinAgora(channel) {
  const t = await callApi('/agora-token', { channel, uid: currentUser.uid });
  await loadScriptOnce(AGORA_SDK_URL);
  const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
  callState.client = client;
  client.on('user-published', async (user, mediaType) => {
    await client.subscribe(user, mediaType);
    if (mediaType === 'audio') { user.audioTrack?.play(); callState.peers.add(String(user.uid)); callUiUpdate(); }
  });
  client.on('user-unpublished', (user) => { callState.peers.delete(String(user.uid)); callUiUpdate(); });
  client.on('user-left', (user) => { callState.peers.delete(String(user.uid)); callUiUpdate(); });
  await client.join(t.appId, channel, t.token, currentUser.uid);
  const track = await AgoraRTC.createMicrophoneAudioTrack();
  callState.localTrack = track;
  await client.publish([track]);
}
async function joinLiveKit(channel) {
  const t = await callApi('/livekit-token', { room: channel, identity: currentUser.uid, name: myName() });
  await loadScriptOnce(LIVEKIT_SDK_URL);
  const room = new LivekitClient.Room();
  callState.room = room;
  room.on(LivekitClient.RoomEvent.TrackSubscribed, (track, pub, participant) => {
    if (track.kind === 'audio') {
      const el = track.attach(); el.style.display = 'none'; document.body.appendChild(el);
      callState.peers.add(participant.identity); callUiUpdate();
    }
  });
  room.on(LivekitClient.RoomEvent.ParticipantDisconnected, (p) => {
    callState.peers.delete(p.identity); callUiUpdate();
  });
  await room.connect(t.url, t.token);
  await room.localParticipant.setMicrophoneEnabled(true);
}
async function joinCall(channel, label) {
  if (!currentUser || !roomCode) return toast('Chưa vào phòng!');
  try {
    await ensureMicPermission();
  } catch (e) {
    toast(friendlyCallError(e), 6000);
    return;
  }
  if (callState) await hangupCall(false);
  const plan = await lrPlan().catch(() => ({ tier: 'FREE' }));
  callState = { provider: null, client: null, room: null, localTrack: null,
    channel, label, muted: false, peers: new Set(), connecting: true,
    startedAt: Date.now(), tier: plan.tier || 'FREE', warned: false,
    quotaMin: lrIsAdmin() ? null : (LR_CALL_MINUTES[plan.tier] ?? LR_CALL_MINUTES.FREE) };
  lrPresence(true, true);
  try { update(lrDbRef(`live_rooms/${roomCode}/members/${currentUser.uid}`), { inCall: true }).catch(() => {}); } catch (e) {}
  $('callBar')?.classList.remove('minimized');
  callUiUpdate();
  lrStartCallTick();
  $('callPanel').classList.add('hidden');
  try {
    await joinAgora(channel);
    callState.provider = 'agora';
  } catch (e1) {
    if (isMicPermissionError(e1)) {
      await cleanupCallAttempt();
      callState = null; lrStopCallTick(); lrPresence(!!roomCode && !lrLeaving, false); callUiUpdate();
      toast(MIC_PERMISSION_MSG, 6000);
      return;
    }
    console.warn('[Call] Agora fail, fallback LiveKit:', e1);
    await cleanupCallAttempt();
    try {
      await joinLiveKit(channel);
      callState.provider = 'livekit';
    } catch (e2) {
      await cleanupCallAttempt();
      callState = null; lrStopCallTick(); lrPresence(!!roomCode && !lrLeaving, false); callUiUpdate();
      toast(friendlyCallError(e2), 6000);
      return;
    }
  }
  callState.connecting = false;
  callUiUpdate();
  try {
    const pRef = lrDbRef(`live_rooms/${roomCode}/calls/presence/${currentUser.uid}`);
    onDisconnect(pRef).remove();
    await set(pRef, { channel, label, name: myName(), ts: Date.now() });
  } catch (e) {}
}
async function hangupCall(notify = true) {
  if (!callState) return;
  const st = callState; callState = null;
  lrStopCallTick();
  lrPresence(!!roomCode && !lrLeaving, false);
  if (currentUser && roomCode && !lrLeaving) {
    try { update(lrDbRef(`live_rooms/${roomCode}/members/${currentUser.uid}`), { inCall: false }).catch(() => {}); } catch (e) {}
  }
  try { st.localTrack?.stop(); st.localTrack?.close(); } catch (e) {}
  try { await st.client?.leave(); } catch (e) {}
  try { await st.room?.disconnect(); } catch (e) {}
  if (currentUser && roomCode) {
    lrRemoveRoom(`live_rooms/${roomCode}/calls/presence/${currentUser.uid}`).catch(() => {});
  }
  callUiUpdate();
  if (notify) toast('Đã kết thúc cuộc gọi');
}
function renderCallPanel() {
  const btn = $('btnGroupCall');
  btn.innerHTML = groupCallInfo && groupCallInfo.by !== currentUser?.uid
    ? `<i class="fas fa-users"></i> Tham gia gọi cả phòng (${esc(groupCallInfo.byName || '')} đang gọi)`
    : '<i class="fas fa-users"></i> Gọi cả phòng';
  btn.disabled = !!callState;
  btn.style.opacity = callState ? '.55' : '';
  const list = $('callMemberList');
  const others = activeMembers().filter((m) => m.uid !== currentUser?.uid);
  list.innerHTML = others.length ? '' :
    '<p style="color:var(--muted);font-size:.85rem;padding:8px 0;">Chưa có ai khác trong phòng.</p>';
  for (const m of others) {
    const busy = lrMemberBusy(m);
    const row = document.createElement('div');
    row.className = 'call-member';
    row.innerHTML = `<div class="nm">${esc(m.name || 'Tài xế')}<div class="st${busy ? ' busy' : ''}">${busy ? 'Đang bận' : (m.vehicle ? esc(m.vehicle) : 'Đang trong phòng')}</div></div>`;
    const b = document.createElement('button');
    b.innerHTML = '<i class="fas fa-phone"></i>';
    b.title = busy ? (m.name || 'Tài xế') + ' đang bận' : 'Gọi ' + (m.name || '');
    b.disabled = busy || !!callState;
    if (callState && !busy) b.title = 'Bạn đang trong cuộc gọi khác';
    b.addEventListener('click', () => startDirectCall(m));
    row.appendChild(b);
    list.appendChild(row);
  }
}
async function lrCallGate() {
  if (lrIsAdmin()) return true;
  const plan = await lrPlan();
  if (lrDayCount('drivekit_lr_calls') >= plan.limits.live_calls_day) {
    toast('Đã hết ' + plan.limits.live_calls_day + ' cuộc gọi hôm nay của gói ' + plan.tier + '. Nâng cấp CONNECT để gọi 90 cuộc/ngày nhé.', 5000);
    return false;
  }
  lrDayBump('drivekit_lr_calls');
  return true;
}
async function startGroupCall() {
  if (!roomCode || !currentUser) return;
  if (callState) { toast('Bạn đang trong cuộc gọi khác. Kết thúc cuộc gọi hiện tại trước nhé.'); return; }
  if (!(await lrCallGate())) return;
  try {
    await lrSetRoom(`live_rooms/${roomCode}/calls/group`,
      { by: currentUser.uid, byName: myName(), ts: Date.now() });
  } catch (e) {}
  joinCall('lr-' + roomCode, 'Gọi cả phòng');
}
async function startDirectCall(member) {
  if (!roomCode || !currentUser) return;
  // Chi goi nguoi trong phong nay (danh sach da chi co thanh vien phong);
  // nguoi dang trong cuoc goi khac thi ban, khong goi duoc.
  const fresh = members.find((m) => m.uid === member.uid);
  if (!fresh) { toast('Người này không còn trong phòng. Đang trong Live Room thì chỉ gọi được người trong phòng thôi nhé.', 5000); return; }
  if (callState) { toast('Bạn đang trong cuộc gọi khác. Kết thúc cuộc gọi hiện tại trước nhé.'); return; }
  if (lrMemberBusy(fresh)) { toast((fresh.name || 'Tài xế') + ' đang bận trong cuộc gọi khác.', 5000); renderCallPanel(); return; }
  if (!(await lrCallGate())) return;
  const channel = pairChannel(currentUser.uid, member.uid);
  try {
    await lrSetRoom(`live_rooms/${roomCode}/calls/invites/${member.uid}`,
      { from: currentUser.uid, fromName: myName(), channel, ts: Date.now() });
  } catch (e) {}
  toast('Đang gọi ' + (member.name || 'tài xế') + '…');
  joinCall(channel, 'Gọi ' + (member.name || 'tài xế'));
}
function handleCallSignals(calls) {
  if (!currentUser || !roomCode) return;
  callPresence = calls?.presence || {};
  if (!$('callPanel')?.classList.contains('hidden')) renderCallPanel();
  groupCallInfo = calls?.group && Date.now() - calls.group.ts < 4 * 3600_000 ? calls.group : null;
  if (groupCallInfo && groupCallInfo.by !== currentUser.uid &&
      groupCallInfo.ts > seenGroupTs && !callState) {
    seenGroupTs = groupCallInfo.ts;
    toast((groupCallInfo.byName || 'Một tài xế') + ' đang gọi cả phòng — bấm Gọi để tham gia', 5000);
  }
  const inv = calls?.invites?.[currentUser.uid];
  if (inv && inv.ts > seenInviteTs && Date.now() - inv.ts < 60000 && !callState) {
    seenInviteTs = inv.ts;
    pendingInvite = inv;
    $('incomingText').textContent = (inv.fromName || 'Một tài xế') + ' đang gọi cho bạn';
    $('incomingCall').classList.remove('hidden');
    setTimeout(() => {
      if (pendingInvite === inv) { pendingInvite = null; $('incomingCall').classList.add('hidden'); }
    }, 45000);
  }
}
$('btnCall').addEventListener('click', () => {
  closeSheets(); renderCallPanel(); $('callPanel').classList.remove('hidden');
});
/* [Nav 2026-12-13] Nut Goi o thanh den app chinh mo Live Room kem &call=1:
   vao phong xong tu mo panel goi (giong bam nut Goi trong phong). */
try {
  if (new URLSearchParams(location.search).get('call') === '1') {
    let _callTries = 0;
    const _callIv = setInterval(() => {
      _callTries++;
      if (roomCode && currentUser) {
        clearInterval(_callIv);
        closeSheets(); renderCallPanel(); $('callPanel').classList.remove('hidden');
      } else if (_callTries > 120) clearInterval(_callIv);
    }, 500);
  }
} catch (e) {}
$('btnCloseCall').addEventListener('click', () => $('callPanel').classList.add('hidden'));
$('btnGroupCall').addEventListener('click', startGroupCall);
$('btnHangup').addEventListener('click', () => hangupCall(true));
$('btnCallMin')?.addEventListener('click', () => {
  const bar = $('callBar'); if (!bar) return;
  const min = bar.classList.toggle('minimized');
  $('btnCallMin').innerHTML = min ? '<i class="fas fa-chevron-up"></i>' : '<i class="fas fa-chevron-down"></i>';
  $('btnCallMin').title = min ? 'Mở rộng' : 'Thu gọn';
  $('btnCallMin').setAttribute('aria-label', min ? 'Mở rộng bong bóng cuộc gọi' : 'Thu gọn bong bóng cuộc gọi');
});
$('btnMute').addEventListener('click', async () => {
  if (!callState) return;
  callState.muted = !callState.muted;
  try {
    if (callState.provider === 'agora') await callState.localTrack?.setMuted(callState.muted);
    else if (callState.provider === 'livekit') {
      await callState.room?.localParticipant.setMicrophoneEnabled(!callState.muted);
    }
  } catch (e) {}
  callUiUpdate();
});
$('btnAcceptCall').addEventListener('click', () => {
  const inv = pendingInvite; pendingInvite = null;
  $('incomingCall').classList.add('hidden');
  if (!inv) return;
  lrRemoveRoom(`live_rooms/${roomCode}/calls/invites/${currentUser.uid}`).catch(() => {});
  joinCall(inv.channel, 'Gọi ' + (inv.fromName || 'tài xế'));
});
$('btnDeclineCall').addEventListener('click', () => {
  pendingInvite = null;
  $('incomingCall').classList.add('hidden');
  if (roomCode && currentUser) {
    lrRemoveRoom(`live_rooms/${roomCode}/calls/invites/${currentUser.uid}`).catch(() => {});
  }
});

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
  // [v6] Them tu popup click map: dung toa do diem cham; khong thi dung GPS.
  const pos = lrPopupCoords || myPos;
  if (!pos) return toast('Chưa lấy được vị trí GPS!');
  const name = $('poiNameInput').value.trim();
  if (name.length < 2) return toast('Tên địa điểm quá ngắn!');
  const tag = $('poiTypeSelect').value;
  try {
    await lrPoiWrite('create_poi', { collection: tag === 'rest_stop' ? 'rest_stops' : 'community_pois', data: {
      lat: pos.lat, lng: pos.lng, name, tag, uid: currentUser.uid,
      authorName: myName(), timestamp: Date.now(), upvotes: 0,
    } });
    $('poiPanel').classList.add('hidden'); $('poiNameInput').value = '';
    lrPopupCoords = null;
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
    await lrPoiWrite('create_report', { data: {
      lat: myPos.lat, lng: myPos.lng, type, timestamp: now,
      expiresAt: now + (WARN_TTL[type] || 3600000), uid: currentUser.uid,
    } });
    $('warnPanel').classList.add('hidden');
    toast('Đã gửi cảnh báo!');
  } catch (e) { toast('Lỗi: ' + (e.message || e)); }
});

// Mở sẵn màn hình chính; nếu URL có ?room=XXXXXX thì tự vào phòng đó sau khi đăng nhập
showScreen('home');
