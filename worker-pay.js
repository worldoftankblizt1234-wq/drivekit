/* Duong Viet pay Worker (standalone) — SePay payment core.
   Deployed on Cloudflare account minhadof1@gmail.com as Worker "pay":
   https://pay.minhadof1.workers.dev
   Endpoints:
     POST /api/pay/create-order   {plan} + Bearer Firebase ID token
     GET  /api/pay/order-status?code=DK... + Bearer Firebase ID token
     POST /api/pay/sepay-webhook  (SePay calls; Authorization: Apikey <SEPAY_API_KEY>)
     GET  /api/pay/plan           + Bearer Firebase ID token
     POST /api/pay/usage          {kind} + Bearer Firebase ID token
   Bindings: D1 DRIVEKIT_D1 (database duongviet-pay).
   Vars: PAY_BANK=MBBank, FIREBASE_PROJECT_ID=drivekit-c88ef.
   Secrets (set by owner in dashboard, never in code): SEPAY_API_KEY, PAY_BANK_ACC.
   Webhook fails closed (503) until SEPAY_API_KEY is set.
   SePay payment code config: prefix DK, suffix 6-10 digits.
*/
export const PLANS = {
  plus:         { tier: 'PLUS',    amount: 39000,  days: 30,  limits: { weather_month: 100, weather_chip_month: 100, weather_route_month: 100, truck_route_month: 100, journey_mb: 5,  chat_mb: 15, live_members: 10, live_rooms: 2, live_session_min: 70,  live_sessions_day: 5,  live_calls_day: 30, tc_month: 500,  priority: 3 } },
  plus_year:    { tier: 'PLUS',    amount: 390000, days: 360, limits: { weather_month: 100, weather_chip_month: 100, weather_route_month: 100, truck_route_month: 100, journey_mb: 5,  chat_mb: 15, live_members: 10, live_rooms: 2, live_session_min: 70,  live_sessions_day: 5,  live_calls_day: 30, tc_month: 500,  priority: 3 } },
  premium:      { tier: 'PREMIUM', amount: 69000,  days: 30,  limits: { weather_month: 250, weather_chip_month: 250, weather_route_month: 250, truck_route_month: 300, journey_mb: 20, chat_mb: 25, live_members: 15, live_rooms: 3, live_session_min: 150, live_sessions_day: 10, live_calls_day: 60, tc_month: 1500, priority: 2 } },
  premium_year: { tier: 'PREMIUM', amount: 690000, days: 360, limits: { weather_month: 250, weather_chip_month: 250, weather_route_month: 250, truck_route_month: 300, journey_mb: 20, chat_mb: 25, live_members: 15, live_rooms: 3, live_session_min: 150, live_sessions_day: 10, live_calls_day: 60, tc_month: 1500, priority: 2 } },
  connect:      { tier: 'CONNECT', amount: 80000,  days: 30,  limits: { weather_month: 200, weather_chip_month: 200, weather_route_month: 200, truck_route_month: 250, journey_mb: 20, chat_mb: 20, live_members: 20, live_rooms: 5, live_session_min: 290, live_sessions_day: 15, live_calls_day: 90, tc_month: 1300, priority: 1 } },
  connect_year: { tier: 'CONNECT', amount: 800000, days: 360, limits: { weather_month: 200, weather_chip_month: 200, weather_route_month: 200, truck_route_month: 250, journey_mb: 20, chat_mb: 20, live_members: 20, live_rooms: 5, live_session_min: 290, live_sessions_day: 15, live_calls_day: 90, tc_month: 1300, priority: 1 } },
};
export const AI_PLANS = {
  ai:      { amount: 49000,  days: 30,  tc_bonus: 2000, chat_mb: 50 },
  ai_year: { amount: 490000, days: 360, tc_bonus: 2000, chat_mb: 50 },
};
export const PAYG_PACKS = [
  { tc: 500, amount: 10000 },
  { tc: 1800, amount: 30000 },
  { tc: 3500, amount: 50000 },
];
export const PAYG_BONUS_PER_2500 = { CONNECT: 5, PREMIUM: 2 };
export function paygBonusFor(tier, tcAmount) {
  const per = PAYG_BONUS_PER_2500[String(tier || '').toUpperCase()] || 0;
  const amt = Math.floor(Number(tcAmount) || 0);
  return per > 0 && amt > 0 ? Math.floor(amt / 2500) * per : 0;
}
export const FREE_LIMITS = { weather_month: 30, weather_chip_month: 30, weather_route_month: 30, truck_route_month: 20, journey_mb: 1, chat_mb: 10, live_members: 5, live_rooms: 1, live_session_min: 40, live_sessions_day: 3, live_calls_day: 15, tc_month: 300, priority: 3 };
export const ORDER_TTL_MS = 30 * 60 * 1000; // QR shown for 30 minutes
export const ORDER_GRACE_MS = 24 * 60 * 60 * 1000; // late full payment still activates within 24h

export function makeOrderCode(now = Date.now(), rand = Math.random) {
  const tail = String(Math.floor(rand() * 900000) + 100000); // 6 digits
  const head = String(now % 100).padStart(2, '0');
  return 'DK' + head + tail; // DK + 8 digits
}

export function extractOrderCode(payload) {
  if (payload && typeof payload.code === 'string' && /^DK\d{6,10}$/i.test(payload.code.trim())) {
    return payload.code.trim().toUpperCase();
  }
  const text = String((payload && payload.content) || '');
  const m = text.match(/DK\d{6,10}/i);
  return m ? m[0].toUpperCase() : null;
}

export function vietQrUrl(env, order) {
  const bank = encodeURIComponent(env.PAY_BANK || 'MBBank');
  const acc = encodeURIComponent(env.PAY_BANK_ACC || '');
  return `https://qr.sepay.vn/img?bank=${bank}&acc=${acc}&template=compact&amount=${order.amount}&des=${encodeURIComponent(order.code)}`;
}

/* Decide what a webhook payload does to an order. Pure; unit-tested.
   Partial payments accumulate (order.paid_total); activation happens when the
   cumulative total reaches the order amount, including within the 24h grace
   window after the QR expires. Returns {action, reason, new_total}. */
export function decideWebhook(payload, order, now = Date.now()) {
  if (!payload || payload.transferType !== 'in') return { action: 'ignore', reason: 'not_incoming' };
  if (!order) return { action: 'ignore', reason: 'unknown_order' };
  if (order.status === 'paid') return { action: 'ignore', reason: 'already_paid' };
  const amt = Number(payload.transferAmount);
  if (!Number.isFinite(amt) || amt <= 0) return { action: 'ignore', reason: 'bad_amount' };
  const new_total = (order.paid_total || 0) + amt;
  if (now > order.expires_at + ORDER_GRACE_MS) return { action: 'reject', reason: 'order_expired', new_total };
  if (new_total < order.amount) return { action: 'partial', reason: 'amount_too_small', new_total };
  return { action: 'activate', reason: 'ok', new_total };
}

export function extendExpiry(currentExpiresAt, now, days) {
  const base = Math.max(now, currentExpiresAt || 0);
  return base + days * 24 * 60 * 60 * 1000;
}

export function planView(planRow, now = Date.now()) {
  if (planRow && planRow.expires_at > now && PLANS[planRow.plan_key]) {
    const p = PLANS[planRow.plan_key];
    return { tier: p.tier, plan_key: planRow.plan_key, expires_at: planRow.expires_at, limits: p.limits };
  }
  return { tier: 'FREE', plan_key: 'free', expires_at: null, limits: FREE_LIMITS };
}

export function monthKey(now = Date.now()) {
  // Asia/Saigon = UTC+7 year-round (no DST): shift then read UTC fields.
  const d = new Date(now + 7 * 3600e3);
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
}

/* ---------------- Store interface ----------------
   D1Store for production; MemStore for tests. */
export function d1Store(db) {
  return {
    async init() {
      await db.prepare(`CREATE TABLE IF NOT EXISTS pay_orders (code TEXT PRIMARY KEY, uid TEXT, plan_key TEXT, amount INTEGER, paid_total INTEGER DEFAULT 0, status TEXT, created_at INTEGER, expires_at INTEGER, paid_at INTEGER, sepay_txn_id INTEGER)`).run();
      await db.prepare(`CREATE TABLE IF NOT EXISTS pay_txns (sepay_id INTEGER PRIMARY KEY, code TEXT, amount INTEGER, received_at INTEGER)`).run();
      await db.prepare(`CREATE TABLE IF NOT EXISTS pay_plans (uid TEXT PRIMARY KEY, plan_key TEXT, expires_at INTEGER, updated_at INTEGER)`).run();
      await db.prepare(`CREATE TABLE IF NOT EXISTS pay_usage (uid TEXT, kind TEXT, month TEXT, n INTEGER, PRIMARY KEY (uid, kind, month))`).run();
    },
    async createOrder(o) {
      await db.prepare(`INSERT INTO pay_orders (code, uid, plan_key, amount, status, created_at, expires_at) VALUES (?1,?2,?3,?4,'pending',?5,?6)`).bind(o.code, o.uid, o.plan_key, o.amount, o.created_at, o.expires_at).run();
      return o;
    },
    async getOrder(code) {
      return await db.prepare(`SELECT * FROM pay_orders WHERE code=?1`).bind(code).first();
    },
    async recordTxn(sepayId, code, amount, at) {
      const r = await db.prepare(`INSERT OR IGNORE INTO pay_txns (sepay_id, code, amount, received_at) VALUES (?1,?2,?3,?4)`).bind(sepayId, code, amount, at).run();
      return r.meta && r.meta.changes > 0;
    },
    async markPaid(code, sepayId, at, total) {
      await db.prepare(`UPDATE pay_orders SET status='paid', paid_at=?2, sepay_txn_id=?3, paid_total=?4 WHERE code=?1`).bind(code, at, sepayId, total).run();
    },
    async setPaidTotal(code, total) {
      await db.prepare(`UPDATE pay_orders SET paid_total=?2 WHERE code=?1`).bind(code, total).run();
    },
    async getPlan(uid) {
      return await db.prepare(`SELECT * FROM pay_plans WHERE uid=?1`).bind(uid).first();
    },
    async setPlan(uid, plan_key, expires_at, at) {
      await db.prepare(`INSERT INTO pay_plans (uid, plan_key, expires_at, updated_at) VALUES (?1,?2,?3,?4) ON CONFLICT(uid) DO UPDATE SET plan_key=?2, expires_at=?3, updated_at=?4`).bind(uid, plan_key, expires_at, at).run();
    },
    async getUsage(uid, kind, month) {
      const row = await db.prepare(`SELECT n FROM pay_usage WHERE uid=?1 AND kind=?2 AND month=?3`).bind(uid, kind, month).first();
      return row ? row.n : 0;
    },
    async bumpUsage(uid, kind, month) {
      await db.prepare(`INSERT INTO pay_usage (uid, kind, month, n) VALUES (?1,?2,?3,1) ON CONFLICT(uid, kind, month) DO UPDATE SET n=n+1`).bind(uid, kind, month).run();
      const row = await db.prepare(`SELECT n FROM pay_usage WHERE uid=?1 AND kind=?2 AND month=?3`).bind(uid, kind, month).first();
      return row ? row.n : 1;
    },
  };
}

export function memStore() {
  const orders = new Map(), txns = new Set(), plans = new Map(), usage = new Map();
  return {
    async init() {},
    async createOrder(o) { orders.set(o.code, { ...o, status: 'pending' }); return o; },
    async getOrder(code) { return orders.get(code) || null; },
    async recordTxn(id) { if (txns.has(id)) return false; txns.add(id); return true; },
    async markPaid(code, sepayId, at, total) { const o = orders.get(code); if (o) { o.status = 'paid'; o.paid_at = at; o.sepay_txn_id = sepayId; o.paid_total = total; } },
    async setPaidTotal(code, total) { const o = orders.get(code); if (o) o.paid_total = total; },
    async getPlan(uid) { return plans.get(uid) || null; },
    async setPlan(uid, plan_key, expires_at, at) { plans.set(uid, { uid, plan_key, expires_at, updated_at: at }); },
    async getUsage(uid, kind, month) { return usage.get(uid + '|' + kind + '|' + month) || 0; },
    async bumpUsage(uid, kind, month) { const k = uid + '|' + kind + '|' + month; const n = (usage.get(k) || 0) + 1; usage.set(k, n); return n; },
  };
}

/* ---------------- Firebase ID token verification (RS256 via Google JWKS) ---------------- */
let jwksCache = { at: 0, keys: null };
async function googleJwks() {
  if (jwksCache.keys && Date.now() - jwksCache.at < 3600e3) return jwksCache.keys;
  const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  const j = await r.json();
  jwksCache = { at: Date.now(), keys: j.keys || [] };
  return jwksCache.keys;
}
function b64urlToBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export async function verifyFirebaseToken(token, projectId) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('bad_token');
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1])));
  const keys = await googleJwks();
  const jwk = keys.find(k => k.kid === header.kid);
  if (!jwk) throw new Error('unknown_kid');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  if (!ok) throw new Error('bad_signature');
  if (payload.aud !== projectId) throw new Error('bad_aud');
  if (payload.iss !== 'https://securetoken.google.com/' + projectId) throw new Error('bad_iss');
  if (!payload.exp || payload.exp * 1000 < Date.now()) throw new Error('expired');
  return payload.sub;
}

/* ---------------- HTTP handlers ---------------- */
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type' } });
}

export function makePayHandlers({ store, env, verifyToken }) {
  const verify = verifyToken || ((t) => verifyFirebaseToken(t, env.FIREBASE_PROJECT_ID || 'drivekit-c88ef'));
  async function uidOf(req) {
    const h = req.headers.get('Authorization') || '';
    const m = h.match(/^Bearer\s+(.+)$/i);
    if (!m) return null;
    try { return await verify(m[1]); } catch (e) { return null; }
  }
  return {
    async createOrder(req) {
      const uid = await uidOf(req);
      if (!uid) return json({ ok: false, error: 'login_required' }, 401);
      let body = {};
      try { body = await req.json(); } catch (e) {}
      const plan = PLANS[body.plan];
      if (!plan) return json({ ok: false, error: 'unknown_plan' }, 400);
      const now = Date.now();
      let order = null;
      for (let i = 0; i < 3 && !order; i++) {
        const cand = { code: makeOrderCode(now), uid, plan_key: body.plan, amount: plan.amount, created_at: now, expires_at: now + ORDER_TTL_MS };
        try { await store.createOrder(cand); order = cand; }
        catch (e) { if (!/unique|constraint/i.test(String(e && e.message))) throw e; }
      }
      if (!order) return json({ ok: false, error: 'code_collision' }, 500);
      return json({ ok: true, code: order.code, amount: order.amount, plan: plan.tier, expires_at: order.expires_at, qr: vietQrUrl(env, order), bank: env.PAY_BANK || 'MBBank', account: env.PAY_BANK_ACC || '' });
    },
    async orderStatus(req) {
      const uid = await uidOf(req);
      if (!uid) return json({ ok: false, error: 'login_required' }, 401);
      const code = new URL(req.url).searchParams.get('code') || '';
      const order = await store.getOrder(code.toUpperCase());
      if (!order || order.uid !== uid) return json({ ok: false, error: 'not_found' }, 404);
      const view = planView(await store.getPlan(uid));
      return json({ ok: true, status: order.status, code: order.code, amount: order.amount, plan: view });
    },
    async sepayWebhook(req) {
      const auth = req.headers.get('Authorization') || '';
      // Fail closed: without a configured key nobody may activate plans via webhook.
      if (!env.SEPAY_API_KEY) return json({ success: false, error: 'webhook_not_configured' }, 503);
      if (auth !== 'Apikey ' + env.SEPAY_API_KEY) return json({ success: false }, 401);
      let payload = {};
      try { payload = await req.json(); } catch (e) { return json({ success: false }, 400); }
      const now = Date.now();
      const code = extractOrderCode(payload);
      const order = code ? await store.getOrder(code) : null;
      const fresh = payload.id != null ? await store.recordTxn(Number(payload.id), code || '', Number(payload.transferAmount) || 0, now) : true;
      if (!fresh) return json({ success: true }); // duplicate delivery; already handled
      const d = decideWebhook(payload, order, now);
      if (d.action === 'partial') {
        await store.setPaidTotal(order.code, d.new_total);
      }
      if (d.action === 'activate') {
        await store.markPaid(order.code, Number(payload.id) || null, now, d.new_total);
        const cur = await store.getPlan(order.uid);
        const exp = extendExpiry(cur && cur.plan_key === order.plan_key ? cur.expires_at : 0, now, PLANS[order.plan_key].days);
        await store.setPlan(order.uid, order.plan_key, exp, now);
      }
      // Always acknowledge with success so SePay stops retrying; rejects are logged via order state.
      return json({ success: true });
    },
    async plan(req) {
      const uid = await uidOf(req);
      if (!uid) return json({ ok: false, error: 'login_required' }, 401);
      return json({ ok: true, plan: planView(await store.getPlan(uid)) });
    },
    async usageState(req) {
      const uid = await uidOf(req);
      if (!uid) return json({ ok: false, error: 'login_required' }, 401);
      const view = planView(await store.getPlan(uid));
      const month = monthKey();
      const kinds = { weather_chip: 'weather_chip_month', weather_route: 'weather_route_month', truck_route: 'truck_route_month' };
      const usage = {};
      for (const [kind, limitKey] of Object.entries(kinds)) {
        const limit = view.limits[limitKey];
        const used = await store.getUsage(uid, kind, month);
        usage[kind] = { used, limit, remaining: Math.max(0, limit - used) };
      }
      return json({ ok: true, usage, tier: view.tier });
    },
    async usage(req) {
      const uid = await uidOf(req);
      if (!uid) return json({ ok: false, error: 'login_required' }, 401);
      let body = {};
      try { body = await req.json(); } catch (e) {}
      const kind = body.kind;
      const limitKey = { weather: 'weather_route_month', weather_chip: 'weather_chip_month', weather_route: 'weather_route_month', truck_route: 'truck_route_month' }[kind];
      if (!limitKey) return json({ ok: false, error: 'unknown_kind' }, 400);
      const view = planView(await store.getPlan(uid));
      const limit = view.limits[limitKey];
      const month = monthKey();
      const storeKind = kind === 'weather' ? 'weather_route' : kind;
      const used = await store.getUsage(uid, storeKind, month);
      if (used >= limit) return json({ ok: false, used, limit, tier: view.tier, error: 'quota_exceeded' });
      const n = await store.bumpUsage(uid, storeKind, month);
      return json({ ok: true, used: n, limit, tier: view.tier });
    },
  };
}


/* ---------------- Standalone Worker entry ---------------- */
const CORS_ORIGINS = new Set([
  'https://drive-kit.pages.dev',
  'https://worldoftankblizt1234-wq.github.io',
]);
function corsOrigin(req) {
  const o = req.headers.get('Origin') || '';
  if (CORS_ORIGINS.has(o)) return o;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) return o;
  return null;
}
function withCors(req, res) {
  const o = corsOrigin(req);
  const h = new Headers(res.headers);
  if (o) {
    h.set('Access-Control-Allow-Origin', o);
    h.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    h.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    h.set('Vary', 'Origin');
  } else {
    h.delete('Access-Control-Allow-Origin');
  }
  return new Response(res.body, { status: res.status, headers: h });
}
let initDone = false;
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method === 'OPTIONS') return withCors(request, new Response(null, { status: 204 }));
    if (path === '/' || path === '/health') {
      return withCors(request, json({ ok: true, service: 'duongviet-pay', webhook_configured: !!env.SEPAY_API_KEY }));
    }
    const store = d1Store(env.DRIVEKIT_D1);
    if (!initDone) { await store.init(); initDone = true; }
    const pay = makePayHandlers({ store, env });
    let res;
    if (path === '/api/pay/create-order' && request.method === 'POST') res = await pay.createOrder(request);
    else if (path === '/api/pay/order-status') res = await pay.orderStatus(request);
    else if (path === '/api/pay/sepay-webhook' && request.method === 'POST') res = await pay.sepayWebhook(request);
    else if (path === '/api/pay/plan') res = await pay.plan(request);
    else if (path === '/api/pay/usage-state' && request.method === 'GET') res = await pay.usageState(request);
    else if (path === '/api/pay/usage' && request.method === 'POST') res = await pay.usage(request);
    else res = json({ ok: false, error: 'not_found' }, 404);
    return withCors(request, res);
  },
};
