// worker-calltool.js — Đường Việt Live Room call token server (2026-12-12)
// Worker "calltool" (Cloudflare account minhadof1@gmail.com).
// Secrets (Worker secret_text, never in code):
//   AGORA_APP_ID, AGORA_CERTIFICATE,
//   LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_URL,
//   EXPRESSTURN_USERNAME, EXPRESSTURN_PASSWORD, TURNIX_TOKEN,
//   FIREBASE_SERVICE_ACCOUNT_JSON (FCM /push-call; JSON key of a
//   drivekit-c88ef service account, set as Worker secret only)
// One account per provider; fallback is cross-provider
// (Agora -> LiveKit, ExpressTURN -> Turnix).
// Auth: Firebase ID token (project drivekit-c88ef) required on all
// token/ICE endpoints so strangers cannot burn call minutes.

const FIREBASE_PROJECT = 'drivekit-c88ef';
const ADMIN_UID = 'mdK5T70AE2aixOtJPYjV5H9zul02';
const JOIN_GRACE_MS = 60_000;
export const CALL_PLANS = {
  free: { tier: 'FREE', session_min: 40, calls_day: 15 },
  plus: { tier: 'PLUS', session_min: 70, calls_day: 30 },
  plus_year: { tier: 'PLUS', session_min: 70, calls_day: 30 },
  premium: { tier: 'PREMIUM', session_min: 150, calls_day: 60 },
  premium_year: { tier: 'PREMIUM', session_min: 150, calls_day: 60 },
  connect: { tier: 'CONNECT', session_min: 290, calls_day: 90 },
  connect_year: { tier: 'CONNECT', session_min: 290, calls_day: 90 },
};
export function callDayKey(now = Date.now()) {
  const d = new Date(now + 7 * 3600_000); // Asia/Saigon, UTC+7 year-round
  return d.toISOString().slice(0, 10);
}
export function callPlanForRow(row, now = Date.now()) {
  if (row && CALL_PLANS[row.plan_key] && row.expires_at > now) return CALL_PLANS[row.plan_key];
  if (row && CALL_PLANS[row.queued_plan_key] && row.queued_expires_at > now) return CALL_PLANS[row.queued_plan_key];
  return CALL_PLANS.free;
}
export function callSessionExpiry(now, quotaMin) {
  return quotaMin ? now + quotaMin * 60_000 + JOIN_GRACE_MS : now + 12 * 3600_000;
}
const ALLOWED_ORIGINS = [
  'https://drive-kit.pages.dev',
  'https://worldoftankblizt1234-wq.github.io',
  'https://localhost',
  'http://localhost',
];

function corsHeaders(req) {
  const origin = req.headers.get('Origin') || '';
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
function json(req, obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  });
}

/* ---------- Firebase ID token verification (RS256 via Google JWKS) ---------- */
let jwksCache = { keys: null, at: 0 };
async function getJwks() {
  if (jwksCache.keys && Date.now() - jwksCache.at < 3600_000) return jwksCache.keys;
  const res = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if (!res.ok) throw new Error('jwks fetch failed');
  const data = await res.json();
  jwksCache = { keys: data.keys || [], at: Date.now() };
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
async function verifyFirebase(req) {
  const auth = req.headers.get('Authorization') || '';
  const m = auth.match(/^Bearer\s+(.+)$/);
  if (!m) return null;
  const parts = m[1].split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
    const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1])));
    const now = Math.floor(Date.now() / 1000);
    if (payload.aud !== FIREBASE_PROJECT) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT}`) return null;
    if (!payload.sub || payload.exp <= now || payload.iat > now + 300) return null;
    const keys = await getJwks();
    const jwk = keys.find(k => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key,
      b64urlToBytes(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
    return ok ? payload : null;
  } catch (e) { return null; }
}

/* ---------- Agora AccessToken2 (007) ---------- */
function packUint16(x) { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, x, true); return b; }
function packUint32(x) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, x >>> 0, true); return b; }
function packString(s) {
  const bytes = typeof s === 'string' ? new TextEncoder().encode(s) : s;
  return concat([packUint16(bytes.length), bytes]);
}
function packMapUint32(map) {
  const entries = Object.entries(map).sort((a, b) => Number(a[0]) - Number(b[0]));
  const parts = [packUint16(entries.length)];
  for (const [k, v] of entries) parts.push(packUint16(Number(k)), packUint32(v));
  return concat(parts);
}
function concat(parts) {
  const len = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}
async function hmacSha256(keyBytes, dataBytes) {
  const key = await crypto.subtle.importKey('raw', keyBytes,
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, dataBytes));
}
async function agoraToken(env, channel, uid, ttlSec) {
  const appId = env.AGORA_APP_ID, cert = env.AGORA_CERTIFICATE;
  const issueTs = Math.floor(Date.now() / 1000);
  const salt = 1 + Math.floor(Math.random() * 99999999);
  const expire = Math.max(60, Math.floor(ttlSec));
  // ServiceRtc: type 1, privileges join(1) + publish audio(2)
  const service = concat([
    packUint16(1),
    packMapUint32({ 1: expire, 2: expire }),
    packString(channel),
    packString(uid),
  ]);
  const data = concat([
    packString(appId), packUint32(issueTs), packUint32(expire),
    packUint32(salt), packUint16(1), service,
  ]);
  const hh = await hmacSha256(packUint32(issueTs), new TextEncoder().encode(cert));
  const signing = await hmacSha256(packUint32(salt), hh);
  const signature = await hmacSha256(signing, data);
  const plain = concat([packString(signature), data]);
  const stream = new Blob([plain]).stream().pipeThrough(new CompressionStream('deflate'));
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = '';
  for (const b of compressed) bin += String.fromCharCode(b);
  return '007' + btoa(bin);
}

/* ---------- LiveKit access token (JWT HS256) ---------- */
function b64url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function livekitToken(env, room, identity, name, ttlSec) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    iss: env.LIVEKIT_API_KEY,
    sub: identity,
    name: name || identity,
    nbf: now,
    exp: now + Math.max(60, Math.floor(ttlSec)),
    video: {
      room, roomJoin: true,
      canPublish: true, canSubscribe: true, canPublishData: true,
    },
  };
  const enc = new TextEncoder();
  const unsigned = b64url(enc.encode(JSON.stringify(header))) + '.' +
    b64url(enc.encode(JSON.stringify(payload)));
  const sig = await hmacSha256(enc.encode(env.LIVEKIT_API_SECRET), enc.encode(unsigned));
  return unsigned + '.' + b64url(sig);
}

/* ---------- Server-side call quota ----------
   The same D1 database as the pay Worker is bound as DRIVEKIT_D1. A call
   session is created when the first provider token is issued; asking the
   fallback provider with the same call_id reuses that session instead of
   counting a second call. Token identity is always the Firebase uid. */
let callDbReady = false;
async function ensureCallDb(db) {
  if (callDbReady) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS pay_plans (uid TEXT PRIMARY KEY, plan_key TEXT, expires_at INTEGER, updated_at INTEGER)`).run();
  const info = await db.prepare(`PRAGMA table_info(pay_plans)`).all();
  const cols = new Set((info.results || []).map((r) => r.name));
  if (!cols.has('queued_plan_key')) await db.prepare(`ALTER TABLE pay_plans ADD COLUMN queued_plan_key TEXT`).run();
  if (!cols.has('queued_expires_at')) await db.prepare(`ALTER TABLE pay_plans ADD COLUMN queued_expires_at INTEGER`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS call_sessions (id TEXT PRIMARY KEY, uid TEXT, call_id TEXT, channel TEXT, provider TEXT, tier TEXT, quota_min INTEGER, day_key TEXT, started_at INTEGER, expires_at INTEGER, last_seen_at INTEGER, ended_at INTEGER)`).run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS idx_call_sessions_uid_day ON call_sessions(uid, day_key)`).run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS idx_call_sessions_uid_seen ON call_sessions(uid, last_seen_at)`).run();
  callDbReady = true;
}

function callError(message, status, extra = {}) {
  const e = new Error(message);
  e.status = status;
  e.extra = extra;
  return e;
}

export async function authorizeCallSession(env, uid, channel, callId, provider) {
  const db = env.DRIVEKIT_D1;
  if (!db) throw callError('call_quota_unavailable', 503);
  await ensureCallDb(db);
  const now = Date.now();
  const id = uid + ':' + callId;
  const existing = await db.prepare(`SELECT * FROM call_sessions WHERE id=?1`).bind(id).first();
  if (existing) {
    if (existing.channel !== channel) throw callError('call_session_channel_mismatch', 409);
    if (existing.ended_at) throw callError('call_session_ended', 409);
    if (existing.expires_at <= now) throw callError('call_session_expired', 410);
    await db.prepare(`UPDATE call_sessions SET provider=?2, last_seen_at=?3 WHERE id=?1`).bind(id, provider, now).run();
    return {
      id, call_id: callId, tier: existing.tier, quota_min: existing.quota_min,
      expires_at: existing.expires_at, ttl: Math.max(1, Math.ceil((existing.expires_at - now) / 1000)),
    };
  }

  const isAdmin = uid === (env.ADMIN_UID || ADMIN_UID);
  const planRow = isAdmin ? null : await db.prepare(`SELECT * FROM pay_plans WHERE uid=?1`).bind(uid).first();
  const plan = isAdmin ? { tier: 'ADMIN', session_min: null, calls_day: 1000000 } : callPlanForRow(planRow, now);
  const dayKey = callDayKey(now);
  const expiresAt = callSessionExpiry(now, plan.session_min);
  const inserted = await db.prepare(`
    INSERT INTO call_sessions (id, uid, call_id, channel, provider, tier, quota_min, day_key, started_at, expires_at, last_seen_at, ended_at)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?9, NULL
    WHERE (SELECT COUNT(*) FROM call_sessions WHERE uid=?2 AND day_key=?8) < ?11
      AND NOT EXISTS (
        SELECT 1 FROM call_sessions
        WHERE uid=?2 AND id<>?1 AND ended_at IS NULL AND expires_at>?9 AND last_seen_at>?12
      )`)
    .bind(id, uid, callId, channel, provider, plan.tier, plan.session_min, dayKey, now, expiresAt, plan.calls_day, now - 45000)
    .run();
  if (!inserted.meta || inserted.meta.changes === 0) {
    const usedRow = await db.prepare(`SELECT COUNT(*) AS n FROM call_sessions WHERE uid=?1 AND day_key=?2`).bind(uid, dayKey).first();
    const used = usedRow ? Number(usedRow.n) || 0 : 0;
    if (used >= plan.calls_day) {
      throw callError('call_quota_exceeded', 429, { tier: plan.tier, calls_day: plan.calls_day, used });
    }
    throw callError('call_already_active', 409, { tier: plan.tier });
  }
  return {
    id, call_id: callId, tier: plan.tier, quota_min: plan.session_min,
    expires_at: expiresAt, ttl: Math.max(1, Math.ceil((expiresAt - now) / 1000)),
  };
}

export async function touchCallSession(env, uid, callId, end = false) {
  const db = env.DRIVEKIT_D1;
  if (!db) throw callError('call_quota_unavailable', 503);
  await ensureCallDb(db);
  const now = Date.now();
  const id = uid + ':' + callId;
  const row = await db.prepare(`SELECT * FROM call_sessions WHERE id=?1`).bind(id).first();
  if (!row) throw callError('call_session_not_found', 404);
  if (end) {
    await db.prepare(`UPDATE call_sessions SET ended_at=COALESCE(ended_at, ?2), last_seen_at=?2 WHERE id=?1`).bind(id, now).run();
    return { ok: true, ended: true };
  }
  if (row.ended_at) throw callError('call_session_ended', 409);
  if (row.expires_at <= now) throw callError('call_session_expired', 410);
  await db.prepare(`UPDATE call_sessions SET last_seen_at=?2 WHERE id=?1`).bind(id, now).run();
  return { ok: true, expires_at: row.expires_at, remaining_sec: Math.max(0, Math.ceil((row.expires_at - now) / 1000)) };
}

/* ---------- ICE servers: Google STUN + ExpressTURN + Turnix ---------- */
async function iceServers(env, req) {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
  if (env.EXPRESSTURN_USERNAME && env.EXPRESSTURN_PASSWORD) {
    servers.push({
      urls: [
        'turn:free.expressturn.com:3478?transport=udp',
        'turn:free.expressturn.com:3478?transport=tcp',
      ],
      username: env.EXPRESSTURN_USERNAME,
      credential: env.EXPRESSTURN_PASSWORD,
    });
  }
  if (env.TURNIX_TOKEN) {
    try {
      const headers = {
        'Authorization': `Bearer ${env.TURNIX_TOKEN}`,
        'Content-Type': 'application/json',
      };
      const clientIp = req.headers.get('CF-Connecting-IP');
      if (clientIp) headers['X-TURN-CLIENT-IP'] = clientIp;
      const res = await fetch('https://turnix.io/api/v1/credentials/ice', {
        method: 'POST', headers, body: '{}',
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = await res.json();
        const list = data.iceServers || data.ice_servers || data.servers || [];
        for (const s of list) if (s && s.urls) servers.push(s);
      }
    } catch (e) { /* Turnix is backup only; fail soft */ }
  }
  return servers;
}


/* ---------- FCM push for incoming calls (/push-call) ----------
   Caller (authenticated) asks Worker to wake callee device.
   Callee FCM token lives in RTDB fcm_tokens/<uid> (written by app
   after PushNotifications registration). Sending needs a Firebase
   service account: env.FIREBASE_SERVICE_ACCOUNT_JSON (Worker secret).
   Without it endpoint answers 503 fcm_not_configured, never fakes ok. */
let fcmTokenCache = { token: null, exp: 0 };
async function fcmAccessToken(env) {
  if (fcmTokenCache.token && Date.now() < fcmTokenCache.exp) return fcmTokenCache.token;
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const now = Math.floor(Date.now() / 1000);
  const enc = new TextEncoder();
  const unsigned = b64url(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))) + '.' +
    b64url(enc.encode(JSON.stringify({
      iss: sa.client_email, sub: sa.client_email,
      aud: 'https://oauth2.googleapis.com/token',
      scope: 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',
      iat: now, exp: now + 3600,
    })));
  const pem = String(sa.private_key || '').replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, '');
  const key = await crypto.subtle.importKey('pkcs8', b64urlToBytes(pem.replace(/\+/g, '-').replace(/\//g, '_')),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(unsigned));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=' + unsigned + '.' + b64url(new Uint8Array(sig)),
  });
  if (!res.ok) throw new Error('fcm_oauth_failed');
  const data = await res.json();
  fcmTokenCache = { token: data.access_token, exp: Date.now() + (data.expires_in - 60) * 1000 };
  return fcmTokenCache.token;
}
async function pushCall(env, caller, body) {
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const e = new Error('fcm_not_configured'); e.status = 503; throw e;
  }
  const calleeUid = String(body.calleeUid || body.toUid || '');
  if (!NAME_RE.test(calleeUid) || calleeUid === caller.sub) {
    const e = new Error('invalid callee'); e.status = 400; throw e;
  }
  const callerName = String(caller.name || body.callerName || body.fromName || 'Tài xế').slice(0, 64);
  const access = await fcmAccessToken(env);
  const rtdb = 'https://drivekit-c88ef-default-rtdb.asia-southeast1.firebasedatabase.app';
  const tokRes = await fetch(rtdb + '/fcm_tokens/' + encodeURIComponent(calleeUid) + '.json',
    { headers: { Authorization: 'Bearer ' + access } });
  const tokNode = tokRes.ok ? await tokRes.json() : null;
  const deviceToken = tokNode && (tokNode.token || tokNode);
  if (!deviceToken || typeof deviceToken !== 'string') return { ok: false, sent: 0, reason: 'no_fcm_token' };
  const res = await fetch('https://fcm.googleapis.com/v1/projects/' + FIREBASE_PROJECT + '/messages:send', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: {
      token: deviceToken,
      notification: { title: 'Cuộc gọi đến', body: callerName + ' đang gọi cho bạn' },
      data: { type: 'dk-call', callerUid: caller.sub, callerName: callerName },
      android: { priority: 'high', ttl: '45s', notification: { channel_id: 'dk_calls', sound: 'default', visibility: 'public' } },
    } }),
  });
  if (!res.ok) return { ok: false, sent: 0, reason: 'fcm_send_failed', status: res.status };
  return { ok: true, sent: 1 };
}

/* ---------- Router ---------- */
const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;
const CALL_ID_RE = /^[A-Za-z0-9_-]{8,80}$/;
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(req) });
    }
    if (path === '/' || path === '/health') {
      return json(req, { ok: true, service: 'calltool', quota: !!env.DRIVEKIT_D1 });
    }
    const user = await verifyFirebase(req);
    if (!user) return json(req, { error: 'unauthorized' }, 401);

    try {
      if ((path === '/agora-token' || path === '/livekit-token') && req.method === 'POST') {
        const body = await req.json().catch(() => ({}));
        const channel = String(body.channel || body.room || '');
        let callId = String(body.call_id || '');
        if (!NAME_RE.test(channel)) return json(req, { error: 'invalid channel or room' }, 400);
        if (!callId) {
          // Older installed clients do not send call_id yet. A short-lived
          // deterministic id lets Agora->LiveKit fallback reuse one quota
          // session during the rollout instead of breaking calls.
          let h = 2166136261;
          const seed = user.sub + '|' + channel + '|' + Math.floor(Date.now() / 120000);
          for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
          callId = 'legacy-' + (h >>> 0).toString(36);
        }
        if (!CALL_ID_RE.test(callId)) return json(req, { error: 'invalid call_id' }, 400);
        const provider = path === '/agora-token' ? 'agora' : 'livekit';
        const session = await authorizeCallSession(env, user.sub, channel, callId, provider);
        if (provider === 'agora') {
          const token = await agoraToken(env, channel, user.sub, session.ttl);
          return json(req, {
            appId: env.AGORA_APP_ID, channel, uid: user.sub, token,
            ttl: session.ttl, call_id: callId, tier: session.tier,
            quota_min: session.quota_min, expires_at: session.expires_at,
          });
        }
        const name = String(body.name || user.name || user.email || user.sub).slice(0, 64);
        const token = await livekitToken(env, channel, user.sub, name, session.ttl);
        return json(req, {
          url: env.LIVEKIT_URL, room: channel, identity: user.sub, token,
          ttl: session.ttl, call_id: callId, tier: session.tier,
          quota_min: session.quota_min, expires_at: session.expires_at,
        });
      }
      if ((path === '/call-heartbeat' || path === '/call-end') && req.method === 'POST') {
        const body = await req.json().catch(() => ({}));
        const callId = String(body.call_id || '');
        if (!CALL_ID_RE.test(callId)) return json(req, { error: 'invalid call_id' }, 400);
        return json(req, await touchCallSession(env, user.sub, callId, path === '/call-end'));
      }
      if (path === '/push-call' && req.method === 'POST') {
        const body = await req.json().catch(() => ({}));
        return json(req, await pushCall(env, user, body));
      }
      if (path === '/ice' && req.method === 'GET') {
        const callId = String(url.searchParams.get('call_id') || '');
        if (!CALL_ID_RE.test(callId)) return json(req, { error: 'invalid call_id' }, 400);
        await touchCallSession(env, user.sub, callId, false);
        return json(req, { iceServers: await iceServers(env, req) });
      }
      return json(req, { error: 'not found' }, 404);
    } catch (e) {
      const status = e && e.status ? e.status : 500;
      return json(req, { error: status === 500 ? 'internal error' : e.message, ...(e.extra || {}) }, status);
    }
  },
};
