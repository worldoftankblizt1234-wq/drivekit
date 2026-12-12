// worker-calltool.js — Đường Việt Live Room call token server (2026-12-12)
// Worker "calltool" (Cloudflare account minhadof1@gmail.com).
// Secrets (Worker secret_text, never in code):
//   AGORA_APP_ID, AGORA_CERTIFICATE,
//   LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_URL,
//   EXPRESSTURN_USERNAME, EXPRESSTURN_PASSWORD, TURNIX_TOKEN
// One account per provider; fallback is cross-provider
// (Agora -> LiveKit, ExpressTURN -> Turnix).
// Auth: Firebase ID token (project drivekit-c88ef) required on all
// token/ICE endpoints so strangers cannot burn call minutes.

const FIREBASE_PROJECT = 'drivekit-c88ef';
const TOKEN_TTL = 7200; // 2 hours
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
async function agoraToken(env, channel, uid) {
  const appId = env.AGORA_APP_ID, cert = env.AGORA_CERTIFICATE;
  const issueTs = Math.floor(Date.now() / 1000);
  const salt = 1 + Math.floor(Math.random() * 99999999);
  const expire = TOKEN_TTL;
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
async function livekitToken(env, room, identity, name) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    iss: env.LIVEKIT_API_KEY,
    sub: identity,
    name: name || identity,
    nbf: now,
    exp: now + TOKEN_TTL,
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

/* ---------- Router ---------- */
const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(req) });
    }
    if (path === '/' || path === '/health') {
      return json(req, { ok: true, service: 'calltool' });
    }
    const user = await verifyFirebase(req);
    if (!user) return json(req, { error: 'unauthorized' }, 401);

    try {
      if (path === '/agora-token' && req.method === 'POST') {
        const body = await req.json().catch(() => ({}));
        const channel = String(body.channel || '');
        const uid = String(body.uid || user.sub).slice(0, 64);
        if (!NAME_RE.test(channel) || !NAME_RE.test(uid)) {
          return json(req, { error: 'invalid channel or uid' }, 400);
        }
        const token = await agoraToken(env, channel, uid);
        return json(req, { appId: env.AGORA_APP_ID, channel, uid, token, ttl: TOKEN_TTL });
      }
      if (path === '/livekit-token' && req.method === 'POST') {
        const body = await req.json().catch(() => ({}));
        const room = String(body.room || '');
        const identity = String(body.identity || user.sub).slice(0, 64);
        const name = String(body.name || '').slice(0, 64);
        if (!NAME_RE.test(room) || !NAME_RE.test(identity)) {
          return json(req, { error: 'invalid room or identity' }, 400);
        }
        const token = await livekitToken(env, room, identity, name);
        return json(req, { url: env.LIVEKIT_URL, room, identity, token, ttl: TOKEN_TTL });
      }
      if (path === '/ice' && req.method === 'GET') {
        return json(req, { iceServers: await iceServers(env, req) });
      }
      return json(req, { error: 'not found' }, 404);
    } catch (e) {
      return json(req, { error: 'internal error' }, 500);
    }
  },
};
