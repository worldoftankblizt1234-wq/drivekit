/* [v363] Worker MCP rieng de Worker ai khong phai ganh them luot tim ve, phong, Metro va ban do. */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const TC_ENFORCE = true; 

const TC_ADMIN_UIDS = new Set(['mdK5T70AE2aixOtJPYjV5H9zul02']);
const TC_ADMIN_EMAILS = new Set(['worldoftankblizt1234@gmail.com']);
function tcIsAdmin(auth) {
  return !!auth && (TC_ADMIN_UIDS.has(auth.uid) || (auth.email && TC_ADMIN_EMAILS.has(String(auth.email).toLowerCase())));
}
const TC_ALLOWANCE = { free: 300, plus: 500, premium: 1500, connect: 1300 };
const PLAN_PRIORITY = { connect: 1, premium: 2, plus: 3, free: 3 };
const PAYG_BONUS_PER_2500 = { connect: 5, premium: 2 };
function planPriority(plan) { return PLAN_PRIORITY[plan] || 3; }
function paygBonusFor(plan, tcAmount) {
  const per = PAYG_BONUS_PER_2500[plan] || 0;
  const amt = Math.floor(Number(tcAmount) || 0);
  return per > 0 && amt > 0 ? Math.floor(amt / 2500) * per : 0;
}
const TC_AI_PLAN_BONUS = 2000;
const TC_PERIOD_MS = 30 * 24 * 3600 * 1000;
function tcCostFromTokens(t) {
  // [v267] Token lam tron len moc 50. Goc: 300 token = 1 TC, moi +50 token +0,5 TC.
  // Tru them theo tang: >1000 moi 500 doi ra +0,5; >1950 moi 100 doi ra +0,5; >5000 moi 500 doi ra +0,5.
  t = Math.ceil(Math.max(0, Math.floor(t) || 0) / 50) * 50;
  let tc = t <= 300 ? 1 : 1 + 0.5 * ((t - 300) / 50);
  if (t > 1000) tc += 0.5 * Math.ceil((t - 1000) / 500);
  if (t > 1950) tc += 0.5 * Math.ceil((t - 1950) / 100);
  if (t > 5000) tc += 0.5 * Math.ceil((t - 5000) / 500);
  return Math.max(1, Math.round(tc * 2) / 2);
}
function tcTokensFor(messages, reply, usage) {
  let sysChars = 0, otherChars = 0;
  for (const m of messages || []) {
    const c = String((m && m.content) || '').length;
    if (m && m.role === 'system') sysChars += c; else otherChars += c;
  }
  if (usage && (usage.prompt > 0 || usage.completion > 0)) {
    const promptPart = Math.max(0, usage.prompt - Math.ceil(sysChars / 3));
    return promptPart + usage.completion;
  }
  return Math.ceil((otherChars + String(reply || '').length) / 3);
}
let tcTableReady = false;
async function tcEnsureTable(env) {
  if (tcTableReady || !env.CHAT_D1) return;
  await env.CHAT_D1.prepare(`CREATE TABLE IF NOT EXISTS tc_accounts (uid TEXT PRIMARY KEY, plan TEXT NOT NULL DEFAULT 'free', plan_expires INTEGER NOT NULL DEFAULT 0, ai_expires INTEGER NOT NULL DEFAULT 0, period_start INTEGER NOT NULL DEFAULT 0, tc_used INTEGER NOT NULL DEFAULT 0, payg_balance INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0)`).run();
  tcTableReady = true;
}
async function tcGetAccount(env, uid) {
  await tcEnsureTable(env);
  const now = Date.now();
  let row = await env.CHAT_D1.prepare(`SELECT * FROM tc_accounts WHERE uid = ?1`).bind(uid).first();
  if (!row) {
    await env.CHAT_D1.prepare(`INSERT INTO tc_accounts (uid, plan, plan_expires, ai_expires, period_start, tc_used, payg_balance, updated_at) VALUES (?1, 'free', 0, 0, ?2, 0, 0, ?2)`).bind(uid, now).run();
    row = { uid, plan: 'free', plan_expires: 0, ai_expires: 0, period_start: now, tc_used: 0, payg_balance: 0 };
  }
  let dirty = false;
  if (row.plan !== 'free' && row.plan_expires > 0 && row.plan_expires < now) { row.plan = 'free'; dirty = true; }
  if (!row.period_start || now >= row.period_start + TC_PERIOD_MS) { row.period_start = now; row.tc_used = 0; dirty = true; }
  if (dirty) await env.CHAT_D1.prepare(`UPDATE tc_accounts SET plan = ?1, period_start = ?2, tc_used = ?3, updated_at = ?4 WHERE uid = ?5`).bind(row.plan, row.period_start, row.tc_used, now, uid).run();
  return row;
}

const TC_PAY_PLAN_URL = 'https://pay.minhadof1.workers.dev/api/pay/plan';
const tcPaidPlanCache = new Map();
async function tcSyncPaidPlan(env, row, idToken) {
  if (!row || !idToken) return row;
  try {
    const now = Date.now();
    const hit = tcPaidPlanCache.get(row.uid);
    let tier = null, expires = 0;
    if (hit && now - hit.at < 5 * 60 * 1000) { tier = hit.tier; expires = hit.expires; }
    else {
      const r = await fetch(TC_PAY_PLAN_URL, { headers: { Authorization: 'Bearer ' + idToken }, signal: AbortSignal.timeout(4000) });
      if (!r.ok) return row;
      const j = await r.json().catch(() => null);
      const p = j && j.ok && j.plan ? j.plan : null;
      if (!p || !p.tier) return row;
      tier = String(p.tier).toLowerCase();
      expires = Number(p.expires_at) || 0;
      if (TC_ALLOWANCE[tier] === undefined) tier = 'free';
      tcPaidPlanCache.set(row.uid, { tier, expires, at: now });
    }
    if (tier && (row.plan !== tier || (row.plan_expires || 0) !== expires)) {
      row.plan = tier; row.plan_expires = expires;
      try { await env.CHAT_D1.prepare(`UPDATE tc_accounts SET plan = ?1, plan_expires = ?2, updated_at = ?3 WHERE uid = ?4`).bind(tier, expires, now, row.uid).run(); } catch (e) {}
    }
  } catch (e) {  }
  return row;
}
function tcAllowance(row) {
  const base = TC_ALLOWANCE[row.plan] !== undefined ? TC_ALLOWANCE[row.plan] : TC_ALLOWANCE.free;
  return base + (row.ai_expires > Date.now() ? TC_AI_PLAN_BONUS : 0);
}
function tcView(row) {
  const allow = tcAllowance(row);
  return { plan: row.plan, ai_plan: row.ai_expires > Date.now(), allowance: allow, monthly_left: allow - row.tc_used, payg_left: row.payg_balance, priority: planPriority(row.plan), payg_bonus_per_2500: PAYG_BONUS_PER_2500[row.plan] || 0, period_end: row.period_start + TC_PERIOD_MS };
}
async function tcDeduct(env, row, cost) {
  const allow = tcAllowance(row);
  const beforeOver = Math.max(0, row.tc_used - allow);
  row.tc_used += cost;
  const afterOver = Math.max(0, row.tc_used - allow);
  const over = afterOver - beforeOver;
  if (over > 0) row.payg_balance = Math.max(0, row.payg_balance - over);
  await env.CHAT_D1.prepare(`UPDATE tc_accounts SET tc_used = ?1, payg_balance = ?2, updated_at = ?3 WHERE uid = ?4`).bind(row.tc_used, row.payg_balance, Date.now(), row.uid).run();
  return tcView(row);
}
let tcJwksCache = null;
async function tcVerifyFirebaseToken(idToken) {
  try {
    if (!idToken || typeof idToken !== 'string') return null;
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;
    const b64 = (x) => { x = x.replace(/-/g, '+').replace(/_/g, '/'); while (x.length % 4) x += '='; return atob(x); };
    const header = JSON.parse(b64(parts[0]));
    const payload = JSON.parse(b64(parts[1]));
    const now = Math.floor(Date.now() / 1000);
    if (!payload || payload.exp < now || payload.aud !== 'drivekit-c88ef' || payload.iss !== 'https://securetoken.google.com/drivekit-c88ef' || !payload.sub) return null;
    if (!tcJwksCache || tcJwksCache.at < Date.now() - 3600000) {
      const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
      if (!r.ok) return null;
      tcJwksCache = { at: Date.now(), keys: (await r.json()).keys || [] };
    }
    const jwk = tcJwksCache.keys.find(k => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const sig = Uint8Array.from(b64(parts[2]), c => c.charCodeAt(0));
    const data = new TextEncoder().encode(parts[0] + '.' + parts[1]);
    const okSig = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, data);
    return okSig ? { uid: String(payload.sub), email: payload.email ? String(payload.email) : null } : null;
  } catch (e) { return null; }
}


/* [v362] Gateway giu key va quota phia may chu de Lumi chi thay tool DriveKit da loc gon. */
const MCP_TURN_QUOTA = { free: 45, plus: 60, premium: 90, connect: 120 };
const MCP_TC_FACTOR = { free: 1, plus: 0.8, premium: 0.6, connect: 0.5 };
const MCP_MAP_WORKER = 'https://map-birthday.anhminhadof123.workers.dev';
const MCP_TOOLS = [
  'calendar.list', 'calendar.create', 'calendar.delete',
  'flights.search', 'hotels.search', 'hotels.price_trends',
  'weather.current', 'weather.forecast', 'metro.plan',
  'map.search_place', 'map.geocode', 'map.reverse_geocode', 'map.route',
  'map.nearby', 'map.along_route', 'map.traffic', 'map.ev_charging', 'map.isochrone', 'search.web'
];
const MCP_CACHE_TTL = { 'flights.search': 900, 'hotels.search': 900, 'hotels.price_trends': 21600, 'weather.current': 600, 'weather.forecast': 1800, 'search.web': 900 };
const mcpProviderState = new Map();

function mcpJson(obj, status) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
function mcpFail(code, message, status) {
  const e = new Error(message || code); e.code = code; e.status = status || 400; e.noMeter = true; return e;
}
function mcpText(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || 300); }
function mcpNorm(v) {
  return String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}
function mcpTokens(text) { return Math.max(1, Math.ceil(String(text || '').length / 3)); }
function mcpTcCost(totalTokens, plan, admin) {
  if (admin) return 0;
  const t = Math.max(1, Math.floor(Number(totalTokens) || 1));
  const base = t <= 50 ? 2 : t <= 100 ? 3 : 3 + 5 * Math.ceil((t - 100) / 100);
  return Math.max(1, Math.round(base * 1.05 * (MCP_TC_FACTOR[plan] || 1)));
}
function mcpTurnCost(totalTokens, realCalls) {
  if (!realCalls) return 0;
  return Math.max(realCalls, Math.ceil(Math.max(1, totalTokens) / 250));
}
async function mcpHash(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}
function mcpStable(v) {
  if (Array.isArray(v)) return '[' + v.map(mcpStable).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + mcpStable(v[k])).join(',') + '}';
  return JSON.stringify(v == null ? null : v);
}
async function mcpEnsureTables(env) {
  if (!env.CHAT_D1) throw mcpFail('mcp_not_configured', 'MCP chưa cấu hình bộ đếm.', 503);
  await env.CHAT_D1.prepare('CREATE TABLE IF NOT EXISTS mcp_usage (uid TEXT NOT NULL, period_start INTEGER NOT NULL, turns_used INTEGER NOT NULL DEFAULT 0, calls_used INTEGER NOT NULL DEFAULT 0, tc_used INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (uid, period_start))').run();
  await env.CHAT_D1.prepare('CREATE TABLE IF NOT EXISTS mcp_reservations (id TEXT PRIMARY KEY, uid TEXT NOT NULL, period_start INTEGER NOT NULL, tc_hold INTEGER NOT NULL DEFAULT 0, turn_hold INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL)').run();
}
async function mcpUsageRow(env, uid, periodStart) {
  await mcpEnsureTables(env);
  let row = await env.CHAT_D1.prepare('SELECT * FROM mcp_usage WHERE uid = ?1 AND period_start = ?2').bind(uid, periodStart).first();
  if (!row) {
    await env.CHAT_D1.prepare('INSERT OR IGNORE INTO mcp_usage (uid, period_start, turns_used, calls_used, tc_used, updated_at) VALUES (?1, ?2, 0, 0, 0, ?3)').bind(uid, periodStart, Date.now()).run();
    row = { uid, period_start: periodStart, turns_used: 0, calls_used: 0, tc_used: 0 };
  }
  return row;
}
async function mcpReserve(env, auth, row, admin, estTokens, realCallsPlanned) {
  if (admin) return null;
  const plan = row.plan || 'free';
  const quota = MCP_TURN_QUOTA[plan] || MCP_TURN_QUOTA.free;
  const usage = await mcpUsageRow(env, auth.uid, row.period_start);
  await env.CHAT_D1.prepare('DELETE FROM mcp_reservations WHERE expires_at < ?1').bind(Date.now()).run();
  const hold = await env.CHAT_D1.prepare('SELECT COALESCE(SUM(tc_hold),0) AS tc, COALESCE(SUM(turn_hold),0) AS turns FROM mcp_reservations WHERE uid = ?1 AND period_start = ?2 AND expires_at >= ?3').bind(auth.uid, row.period_start, Date.now()).first();
  const tcHold = Number(hold && hold.tc) || 0;
  const turnHold = Number(hold && hold.turns) || 0;
  const estTc = mcpTcCost(estTokens, plan, false);
  const estTurns = mcpTurnCost(estTokens, realCallsPlanned);
  const tcLeft = Math.max(0, tcView(row).monthly_left) + Math.max(0, row.payg_balance || 0);
  if (tcLeft - tcHold < estTc) throw mcpFail('tc_insufficient', 'Chưa đủ TC cho lượt MCP này.', 402);
  if (quota - usage.turns_used - turnHold < estTurns) throw mcpFail('mcp_turn_insufficient', 'Đã hết turn MCP của kỳ này.', 402);
  const id = crypto.randomUUID();
  await env.CHAT_D1.prepare('INSERT INTO mcp_reservations (id, uid, period_start, tc_hold, turn_hold, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(id, auth.uid, row.period_start, estTc, estTurns, Date.now() + 120000).run();
  return { id, usage, quota, estTc, estTurns };
}
async function mcpRelease(env, reservation) {
  if (!reservation) return;
  try { await env.CHAT_D1.prepare('DELETE FROM mcp_reservations WHERE id = ?1').bind(reservation.id).run(); } catch (e) {}
}
async function mcpSettle(env, auth, row, admin, reservation, result, query) {
  const counted = mcpTokenUsage(result, query);
  const inputTokens = counted.inputTokens;
  const outputTokens = counted.outputTokens;
  const totalTokens = counted.totalTokens;
  const realCalls = result.cache || result.shared ? 0 : Math.max(1, Number(result.providerCalls) || 1);
  const turns = admin ? 0 : mcpTurnCost(totalTokens, realCalls);
  const tc = mcpTcCost(totalTokens, row.plan || 'free', admin);
  let tcViewAfter = admin ? { unlimited: true, role: 'admin', plan: 'admin' } : tcView(row);
  let usage = reservation ? reservation.usage : await mcpUsageRow(env, auth.uid, row.period_start);
  if (!admin) {
    if (tc > 0) tcViewAfter = await tcDeduct(env, row, tc);
    await env.CHAT_D1.prepare('UPDATE mcp_usage SET turns_used = turns_used + ?1, calls_used = calls_used + ?2, tc_used = tc_used + ?3, updated_at = ?4 WHERE uid = ?5 AND period_start = ?6')
      .bind(turns, realCalls, tc, Date.now(), auth.uid, row.period_start).run();
    usage = await mcpUsageRow(env, auth.uid, row.period_start);
  }
  await mcpRelease(env, reservation);
  const quota = admin ? null : (MCP_TURN_QUOTA[row.plan] || MCP_TURN_QUOTA.free);
  return {
    inputTokens, outputTokens, totalTokens, tcCharged: tc, turnsCharged: turns,
    providerCalls: realCalls, cache: !!result.cache, shared: !!result.shared,
    turnQuota: quota, turnsUsed: admin ? 0 : usage.turns_used,
    turnsLeft: admin ? null : Math.max(0, quota - usage.turns_used),
    periodEnd: row.period_start + TC_PERIOD_MS, tc: tcViewAfter
  };
}
async function mcpCacheGet(tool, args) {
  const ttl = MCP_CACHE_TTL[tool] || (tool.indexOf('map.') === 0 ? 1800 : 0);
  if (!ttl || typeof caches === 'undefined') return null;
  try {
    const key = await mcpHash(tool + '|' + mcpStable(args));
    const hit = await caches.default.match(new Request('https://drivekit-mcp-cache.local/' + key));
    if (!hit) return null;
    const data = await hit.json();
    return data && data.result ? Object.assign({}, data.result, { cache: true, providerCalls: 0 }) : null;
  } catch (e) { return null; }
}
async function mcpCachePut(tool, args, result) {
  const ttl = MCP_CACHE_TTL[tool] || (tool.indexOf('map.') === 0 ? 1800 : 0);
  if (!ttl || typeof caches === 'undefined' || result.cache) return;
  try {
    const key = await mcpHash(tool + '|' + mcpStable(args));
    const clean = Object.assign({}, result); delete clean.cache; delete clean.shared;
    await caches.default.put(new Request('https://drivekit-mcp-cache.local/' + key),
      new Response(JSON.stringify({ result: clean }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + ttl } }));
  } catch (e) {}
}
async function mcpProviderCall(provider, dedupeKey, fn) {
  let st = mcpProviderState.get(provider);
  if (!st) { st = { next: 0, blockedUntil: 0, inflight: new Map() }; mcpProviderState.set(provider, st); }
  if (dedupeKey && st.inflight.has(dedupeKey)) {
    const shared = await st.inflight.get(dedupeKey);
    return Object.assign({}, shared, { shared: true, providerCalls: 0 });
  }
  const interval = provider === 'tinyfish' ? 2000 : provider === 'exa' ? 100 : (provider === 'kiwi' || provider === 'trivago') ? 500 : 200;
  const now = Date.now();
  const slot = Math.max(now, st.next, st.blockedUntil);
  if (slot - now > 5000) throw mcpFail('provider_rate_limited', 'Nhà cung cấp đang bận, bạn thử lại sau ít phút.', 429);
  st.next = slot + interval;
  const run = (async () => {
    const wait = slot - Date.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    try { return await fn(); }
    catch (e) {
      if (e && (e.status === 429 || e.code === 'provider_rate_limited')) {
        const retryMs = Math.min(60000, Math.max(30000, Number(e.retryAfterMs) || 30000));
        st.blockedUntil = Date.now() + retryMs;
        st.next = Math.max(st.next, st.blockedUntil);
      }
      throw e;
    }
  })();
  if (dedupeKey) st.inflight.set(dedupeKey, run);
  try { return await run; }
  finally { if (dedupeKey && st.inflight.get(dedupeKey) === run) st.inflight.delete(dedupeKey); }
}
async function mcpFetchJson(url, options, provider) {
  const r = await fetch(url, Object.assign({}, options || {}, { signal: AbortSignal.timeout(25000) }));
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) {}
  if (!r.ok) {
    const rawErr = data && data.error;
    const err = rawErr === 'not_connected' || rawErr === 'calendar_reauth_required'
      ? mcpFail('calendar_not_connected', 'Quyền Google Calendar đã hết hiệu lực hoặc chưa được lưu. Bạn kết nối lại Google Calendar để tôi tạo lịch nhé.', 401)
      : mcpFail(r.status === 429 ? 'provider_rate_limited' : 'provider_error',
        r.status === 429 ? 'Nhà cung cấp đang giới hạn tốc độ, bạn thử lại sau.' : 'Dịch vụ chưa trả dữ liệu lúc này, bạn thử lại sau nhé. Lượt lỗi không trừ TC hay turn.', r.status === 429 ? 429 : 502);
    const ra = Number(r.headers.get('retry-after'));
    if (ra > 0) err.retryAfterMs = ra * 1000;
    err.provider = provider; throw err;
  }
  return data;
}
function mcpParseRpc(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;
  try { return JSON.parse(trimmed); } catch (e) {}
  let found = null;
  for (const line of trimmed.split(/\r?\n/)) {
    if (line.indexOf('data:') !== 0) continue;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;
    try { const j = JSON.parse(payload); if (j && (j.result || j.error)) found = j; } catch (e) {}
  }
  return found;
}
async function mcpRemoteCall(endpoint, toolName, args, headers, provider) {
  let sessionId = '';
  async function rpc(method, params, id) {
    const h = Object.assign({ 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, headers || {});
    if (sessionId) h['Mcp-Session-Id'] = sessionId;
    const body = { jsonrpc: '2.0', method, params: params || {} };
    if (id != null) body.id = id;
    const r = await fetch(endpoint, { method: 'POST', headers: h, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
    const sid = r.headers.get('mcp-session-id');
    if (sid) sessionId = sid;
    if (!r.ok) {
      await r.text().catch(() => '');
      const err = mcpFail(r.status === 429 ? 'provider_rate_limited' : 'provider_error',
        r.status === 429 ? 'Nhà cung cấp đang giới hạn tốc độ, bạn thử lại sau.' : 'Dịch vụ chưa trả dữ liệu lúc này, bạn thử lại sau nhé. Lượt lỗi không trừ TC hay turn.', r.status === 429 ? 429 : 502);
      const ra = Number(r.headers.get('retry-after'));
      if (ra > 0) err.retryAfterMs = ra * 1000;
      err.provider = provider; throw err;
    }
    /* [v362] Luong SSE cua MCP giu ket noi mo sau cau tra loi nen phai dung khi du id, khong cho dong luong. */
    if (id == null) { try { await r.body.cancel(); } catch (e) {} return null; }
    let j = null;
    const contentType = r.headers.get('content-type') || '';
    if (contentType.indexOf('text/event-stream') < 0 || !r.body || !r.body.getReader) {
      j = mcpParseRpc(await r.text());
    } else {
      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      try {
        while (!j) {
          const chunk = await reader.read();
          if (chunk.done) break;
          buffer += decoder.decode(chunk.value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (line.indexOf('data:') !== 0) continue;
            try {
              const parsed = JSON.parse(line.slice(5).trim());
              if (parsed && parsed.id === id) { j = parsed; break; }
            } catch (e) {}
          }
        }
      } finally { try { await reader.cancel(); } catch (e) {} }
    }
    if (j && j.error) throw mcpFail('provider_error', 'Nhà cung cấp MCP báo lỗi: ' + mcpText(j.error.message || j.error.code, 160), 502);
    return j ? j.result : null;
  }
  await rpc('initialize', {
    protocolVersion: '2025-06-18', capabilities: {},
    clientInfo: { name: 'DriveKit MCP Gateway', version: '362' }
  }, 1);
  try { await rpc('notifications/initialized', {}, null); } catch (e) { if (e.status === 429) throw e; }
  const result = await rpc('tools/call', { name: toolName, arguments: args || {} }, 2);
  if (!result || result.isError) {
    const detail = result && result.content ? result.content.map(x => x && x.text).filter(Boolean).join(' ') : '';
    throw mcpFail('provider_error', 'Nhà cung cấp MCP báo lỗi' + (detail ? ': ' + mcpText(detail, 220) : ', chưa trả kết quả dùng được.'), 502);
  }
  return result;
}
function mcpUnwrapToolResult(result) {
  if (!result) return null;
  if (result.structuredContent) return result.structuredContent;
  const parts = Array.isArray(result.content) ? result.content : [];
  const texts = parts.map(p => p && (p.text || p.value || '')).filter(Boolean);
  for (const t of texts) { try { return JSON.parse(t); } catch (e) {} }
  return texts.length ? { text: texts.join('\n') } : result;
}
function mcpFindArray(value, keys, depth) {
  if (!value || depth > 5) return null;
  if (Array.isArray(value)) return value.length && typeof value[0] === 'object' ? value : null;
  if (typeof value !== 'object') return null;
  for (const k of keys) if (Array.isArray(value[k]) && value[k].length) return value[k];
  for (const k of Object.keys(value)) {
    const found = mcpFindArray(value[k], keys, depth + 1);
    if (found) return found;
  }
  return null;
}
function mcpPick(obj, keys) {
  for (const k of keys) if (obj && obj[k] != null && obj[k] !== '') return obj[k];
  return null;
}
function mcpMoney(v, currency) {
  const n = Number(v);
  if (!Number.isFinite(n)) return mcpText(v, 40);
  return n.toLocaleString('vi-VN') + ' ' + (currency || 'VND');
}
function mcpSafeUrl(v) {
  try { const u = new URL(String(v || '')); return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : ''; }
  catch (e) { return ''; }
}
function mcpFlightItems(data, args) {
  const rows = mcpFindArray(data, ['itineraries', 'flights', 'results', 'offers', 'data'], 0) || [];
  return rows.slice(0, 5).map((r, i) => {
    const price = mcpPick(r, ['price', 'totalPrice', 'amount', 'fare']);
    const currency = mcpPick(r, ['currency', 'currencyCode']) || args.currency || 'VND';
    const leg = r.outbound || r.inbound || {}; const seg = (leg.segments && leg.segments[0]) || {};
    const from = seg.fromCity || leg.from || mcpPick(r, ['flyFrom', 'origin', 'departureAirport', 'from']) || args.flyFrom;
    const to = seg.toCity || leg.to || mcpPick(r, ['flyTo', 'destination', 'arrivalAirport', 'to']) || args.flyTo;
    const dep = leg.departureTime || seg.departureTime || mcpPick(r, ['departureTime', 'departure', 'dTime', 'local_departure', 'departure_at']);
    const arr = leg.arrivalTime || seg.arrivalTime || mcpPick(r, ['arrivalTime', 'arrival', 'aTime', 'local_arrival', 'arrival_at']);
    const dur = mcpPick(r, ['duration', 'totalDuration', 'durationText']);
    const durSec = Number(mcpPick(r, ['totalDurationSeconds', 'durationSeconds']));
    const airlines = seg.carrierName || seg.carrier || mcpPick(r, ['airlines', 'airline', 'carrier', 'carriers']);
    const title = mcpText((Array.isArray(airlines) ? airlines.join(', ') : airlines || 'Chuyến bay') + ' · ' + from + ' → ' + to, 140);
    const detail = [price != null ? mcpMoney(price, currency) : '', dep ? 'đi ' + mcpText(dep, 32) : '', arr ? 'đến ' + mcpText(arr, 32) : '',
      dur ? mcpText(dur, 40) : (durSec > 0 ? Math.floor(durSec / 3600) + ' giờ ' + Math.round((durSec % 3600) / 60) + ' phút' : '')].filter(Boolean).join(' · ');
    return { id: 'flight-' + i, title, detail, price: Number(price) || null, currency, url: mcpSafeUrl(mcpPick(r, ['bookingUrl', 'booking_url', 'url', 'link', 'deepLink'])), actionLabel: 'Mở Kiwi đặt vé' };
  }).filter(x => x.title);
}
function mcpHotelItems(data, args) {
  const rows = mcpFindArray(data, ['accommodations', 'hotels', 'properties', 'results', 'offers', 'data'], 0) || [];
  return rows.slice(0, 5).map((r, i) => {
    const deals = Array.isArray(r.deals) ? r.deals.slice() : [];
    const dealPrice = d => Number(String((d && (d.price_per_stay || d.price_per_night)) || '').replace(/[^0-9]/g, '')) || Infinity;
    deals.sort((a, b) => dealPrice(a) - dealPrice(b));
    const deal = deals[0] || {};
    const price = mcpPick(r, ['price', 'totalPrice', 'nightlyPrice', 'minPrice', 'amount']);
    const priceText = deal.price_per_stay || deal.price_per_night || (price != null ? mcpMoney(price, mcpPick(r, ['currency', 'currencyCode']) || args.currency || 'VND') : '');
    const currency = deal.currency || mcpPick(r, ['currency', 'currencyCode']) || args.currency || 'VND';
    const name = mcpPick(r, ['accommodation_name', 'name', 'hotelName', 'title', 'propertyName']) || 'Khách sạn';
    const rating = mcpPick(r, ['review_rating', 'rating', 'reviewRating', 'score', 'guestRating']);
    const stars = mcpPick(r, ['hotel_rating', 'stars', 'starRating']);
    const address = mcpPick(r, ['distance', 'country_city', 'address', 'location', 'district', 'city']);
    const provider = deal.advertiser || mcpPick(r, ['provider', 'bookingSite', 'partner', 'source']);
    const attrs = Array.isArray(deal.price_attributes) ? deal.price_attributes.map(x => x && x.name).filter(Boolean).slice(0, 2).join(', ') : '';
    const detail = [priceText ? mcpText(priceText, 40) + '/kỳ ở' : '', stars ? stars + ' sao' : '', rating ? 'điểm ' + rating + (r.review_count ? ' (' + r.review_count + ' đánh giá)' : '') : '',
      address ? mcpText(typeof address === 'string' ? address : (address.name || address.city || ''), 80) : '', attrs, provider ? 'qua ' + mcpText(provider, 40) : ''].filter(Boolean).join(' · ');
    return {
      id: r.accommodation_id || ('hotel-' + i), title: mcpText(name, 140), detail,
      price: dealPrice(deal) === Infinity ? (Number(price) || null) : dealPrice(deal), currency,
      lat: Number(r.latitude), lng: Number(r.longitude), image: mcpSafeUrl(r.main_image),
      url: mcpSafeUrl(deal.deal_url || mcpPick(r, ['url', 'link', 'bookingUrl', 'deepLink', 'propertyUrl'])),
      actionLabel: 'Mở nơi bán đặt phòng'
    };
  }).filter(x => x.title);
}
function mcpItemsResult(tool, provider, items, spoken, extra) {
  if (!items.length) throw mcpFail('no_result', 'Chưa tìm thấy kết quả phù hợp, lượt này không trừ TC hay turn.', 404);
  return Object.assign({
    ok: true, tool, provider, items,
    summaryForAI: items.map((x, i) => (i + 1) + '. ' + x.title + (x.detail ? ' — ' + x.detail : '')).join('\n'),
    spoken, providerCalls: 1
  }, extra || {});
}
/* [v380] Bieu gia tach theo tuyen de lich kiem tra 3 ngay doi dung bang gia, khong sua logic tinh gia. */
const MCP_METRO_LINES = [
  {
    id: 'hcmc1', city: 'TP.HCM', label: 'Metro số 1 TP.HCM Bến Thành – Suối Tiên', short: 'Metro số 1 TP.HCM',
    fare: { effective_from: '2025-01-21', source: 'Quyết định 5327/QĐ-UBND TP.HCM ngày 21/11/2024', checked_at: '2026-12-25', day: 40000, rangeCash: [7000, 20000], rangeNonCash: [6000, 19000] },
    stations: [
      ['Bến Thành', 0, 10.7706, 106.6983, ['ben thanh', 'cho ben thanh']],
      ['Nhà hát Thành phố', 0.6, 10.7767, 106.7030, ['nha hat thanh pho', 'nha hat', 'opera']],
      ['Ba Son', 2.3, 10.7805, 106.7108, ['ba son']],
      ['Công viên Văn Thánh', 3.5, 10.7910, 106.7160, ['cong vien van thanh', 'van thanh']],
      ['Tân Cảng', 4.4, 10.7980, 106.7210, ['tan cang', 'landmark']],
      ['Thảo Điền', 5.5, 10.8020, 106.7330, ['thao dien']],
      ['An Phú', 6.7, 10.8030, 106.7450, ['an phu', 'vincom mega mall']],
      ['Rạch Chiếc', 8.2, 10.8080, 106.7580, ['rach chiec']],
      ['Phước Long', 9.7, 10.8210, 106.7720, ['phuoc long']],
      ['Bình Thái', 11.0, 10.8330, 106.7830, ['binh thai']],
      ['Thủ Đức', 12.8, 10.8460, 106.7880, ['thu duc']],
      ['Khu Công nghệ cao', 15.2, 10.8570, 106.8060, ['khu cong nghe cao', 'cong nghe cao', 'hi tech']],
      ['Đại học Quốc gia', 16.7, 10.8700, 106.8140, ['dai hoc quoc gia', 'dhqg', 'suoi tien park']],
      ['Bến xe Suối Tiên', 19.7, 10.8790, 106.8280, ['ben xe suoi tien', 'suoi tien', 'mien dong moi']]
    ]
  },
  {
    id: 'hn2a', city: 'Hà Nội', label: 'Metro Hà Nội tuyến 2A Cát Linh – Yên Nghĩa', short: 'Metro Hà Nội 2A',
    fare: {
      effective_from: '2025-08-01', checked_at: '2026-12-25',
      source: 'Quyết định 3316/QĐ-UBND Hà Nội ngày 27/6/2025, đính chính 3553/QĐ-UBND ngày 30/6/2025; ma trận tiền mặt Hanoi Metro',
      opening: 8000, perKm: 850, day: 40000, week: 160000, monthPriority: 140000, monthRegular: 280000,
      rangeCash: [9000, 19000], rangeNonCash: [8595, 18625],
      cashMatrix: [
        [0,9,10,11,12,13,14,15,16,17,18,19],[9,0,9,10,11,12,13,14,15,16,18,19],
        [10,9,0,9,10,11,13,14,15,16,17,18],[11,10,9,0,9,10,11,13,14,15,16,17],
        [12,11,10,9,0,9,11,12,13,14,15,16],[13,12,11,10,9,0,10,11,12,13,14,15],
        [14,13,13,12,11,10,0,9,11,12,13,14],[15,14,14,13,12,11,9,0,10,11,12,13],
        [16,15,15,14,13,12,11,10,0,10,11,12],[17,16,16,15,14,13,12,11,10,0,10,11],
        [18,18,17,16,15,14,13,12,11,10,0,9],[19,19,18,17,16,15,14,13,12,11,9,0]
      ]
    },
    stations: [
      ['Cát Linh', 0, 21.0283804, 105.8272765, ['cat linh']],
      ['La Thành', 0.7, 21.020154, 105.8253499, ['la thanh']],
      ['Thái Hà', 1.6, 21.0145568, 105.8194727, ['thai ha']],
      ['Láng', 2.61, 21.0063974, 105.816087, ['ga lang', 'lang']],
      ['Thượng Đình', 3.69, 20.9976814, 105.8122488, ['thuong dinh']],
      ['Vành đai 3', 4.74, 20.9922989, 105.8044206, ['vanh dai 3']],
      ['Phùng Khoang', 6.27, 20.9842848, 105.7930553, ['phung khoang']],
      ['Văn Quán', 7.44, 20.9777315, 105.7847989, ['van quan']],
      ['Hà Đông', 8.8, 20.9702189, 105.7749565, ['ga ha dong', 'ha dong']],
      ['La Khê', 9.95, 20.9638323, 105.7668089, ['la khe']],
      ['Văn Khê', 11.43, 20.9556405, 105.7561966, ['van khe']],
      ['Yên Nghĩa', 12.5, 20.9497797, 105.7484253, ['yen nghia']]
    ]
  },
  {
    id: 'hn31', city: 'Hà Nội', label: 'Metro Hà Nội tuyến 3.1 Nhổn – Cầu Giấy', short: 'Metro Hà Nội 3.1',
    fare: {
      effective_from: '2025-08-01', checked_at: '2026-12-25',
      source: 'Quyết định 3316/QĐ-UBND Hà Nội ngày 27/6/2025, đính chính 3553/QĐ-UBND ngày 30/6/2025; ma trận tiền mặt Hanoi Metro',
      opening: 8000, perKm: 850, day: 40000, week: 160000, monthPriority: 140000, monthRegular: 280000,
      rangeCash: [9000, 15000], rangeNonCash: [8935, 14290],
      cashMatrix: [
        [0,9,10,11,12,13,14,15],[9,0,9,10,11,12,13,14],[10,9,0,9,10,11,12,13],
        [11,10,9,0,9,10,11,12],[12,11,10,9,0,9,10,11],[13,12,11,10,9,0,9,10],
        [14,13,12,11,10,9,0,9],[15,14,13,12,11,10,9,0]
      ]
    },
    stations: [
      ['Nhổn', 0, 21.0525913, 105.7352317, ['nhon']],
      ['Minh Khai', 1.1, 21.0479764, 105.7448067, ['minh khai']],
      ['Phú Diễn', 2.24, 21.0439219, 105.7552704, ['phu dien']],
      ['Cầu Diễn', 3.04, 21.0412207, 105.7626912, ['cau dien']],
      ['Lê Đức Thọ', 4.13, 21.0380465, 105.7729903, ['le duc tho']],
      ['Đại học Quốc gia', 5.12, 21.0366627, 105.782693, ['dai hoc quoc gia ha noi', 'dai hoc quoc gia', 'dhqg ha noi', 'dhqg']],
      ['Chùa Hà', 6.31, 21.0349218, 105.7943718, ['chua ha']],
      ['Cầu Giấy', 7.4, 21.0292159, 105.8033629, ['cau giay']]
    ]
  }
];
const MCP_METRO_UNDERGROUND = [
  ['Kim Mã', ['kim ma']], ['Văn Miếu', ['van mieu']], ['Ga Hà Nội', ['ga ha noi']]
];
function mcpMetroAllStations() {
  const out = [];
  for (const line of MCP_METRO_LINES) line.stations.forEach((station, index) => out.push({ line, station, index }));
  return out;
}
function mcpMetroHits(text) {
  const t = ' ' + mcpNorm(text) + ' ';
  const hits = [];
  for (const entry of mcpMetroAllStations()) {
    let best = null;
    for (const alias of entry.station[4]) {
      const at = t.indexOf(' ' + alias + ' ');
      if (at >= 0 && (!best || alias.length > best.alias.length)) best = { entry, alias, at };
    }
    if (best) hits.push(best);
  }
  hits.sort((a, b) => a.at - b.at || b.alias.length - a.alias.length);
  const slots = [];
  for (const hit of hits) {
    const slot = slots.find(x => Math.abs(x.at - hit.at) <= 1 && x.alias === hit.alias);
    if (slot) slot.candidates.push(hit.entry);
    else if (!slots.some(x => hit.at >= x.at && hit.at < x.at + x.alias.length + 2)) {
      slots.push({ at: hit.at, alias: hit.alias, candidates: [hit.entry] });
    }
  }
  return slots;
}
function mcpMetroCityHint(query, args) {
  const t = ' ' + mcpNorm([query, args.city, args.from, args.to].filter(Boolean).join(' ')) + ' ';
  if (/ (ha noi|tuyen 2a|tuyen 3 1|cat linh ha dong|nhon cau giay) /.test(t)) return 'Hà Nội';
  if (/ (tp hcm|tphcm|sai gon|ho chi minh|metro so 1|ben thanh suoi tien) /.test(t)) return 'TP.HCM';
  return '';
}
function mcpMetroResolveSlots(slots, query, args) {
  const city = mcpMetroCityHint(query, args);
  const knownLineIds = new Set();
  for (const slot of slots) if (slot.candidates.length === 1) knownLineIds.add(slot.candidates[0].line.id);
  const lat = Number(args.lat), lng = Number(args.lng);
  const hasGps = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
  return slots.map(slot => {
    if (slot.candidates.length === 1) return slot.candidates[0];
    const sameLine = slot.candidates.filter(x => knownLineIds.has(x.line.id));
    if (sameLine.length === 1) return sameLine[0];
    const sameCity = city ? slot.candidates.filter(x => x.line.city === city) : [];
    if (sameCity.length === 1) return sameCity[0];
    if (hasGps) {
      const ranked = slot.candidates.map(x => ({ x, d: mcpDistanceKm(lat, lng, x.station[2], x.station[3]) })).sort((a, b) => a.d - b.d);
      if (ranked[0] && ranked[0].d <= 60) return ranked[0].x;
    }
    return null;
  });
}
function mcpMetroFareHcmc(km) {
  if (km <= 7) return 7000;
  if (km <= 8.5) return 9000;
  if (km <= 10) return 10000;
  if (km <= 11.5) return 12000;
  if (km <= 13.5) return 14000;
  if (km <= 16) return 16000;
  if (km <= 18) return 18000;
  return 20000;
}
function mcpDistanceKm(lat1, lng1, lat2, lng2) {
  const r = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * r / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lng2 - lng1) * r / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}
const MCP_METRO_FARE_POLICY = {
  base: { effective_from: '2025-01-21', source: 'Quyết định 5327/QĐ-UBND', checked_at: '2026-12-31' },
  freeDay: { date: '2027-01-01', source: 'Thông báo HURC1 tối 29/12/2026, báo chí dẫn lại', checked_at: '2026-12-31' },
  support: { effective_from: '2027-01-01', source: 'Nghị quyết 141/2026/NQ-HĐND ngày 09/12/2026; toàn văn qua cơ sở dữ liệu pháp luật và họp báo 24/12/2026', checked_at: '2026-12-31' }
};
/* [v404] Khoa ngay Asia/Saigon de overlay mien ve khong lech theo UTC cua Worker. */
function mcpMetroDateKey(nowMs) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Saigon', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(nowMs));
  const pick = type => (parts.find(p => p.type === type) || {}).value || '';
  return pick('year') + '-' + pick('month') + '-' + pick('day');
}
function mcpMetroPolicy(nowMs) {
  const dateKey = mcpMetroDateKey(Number.isFinite(nowMs) ? nowMs : Date.now());
  const freeToday = dateKey === MCP_METRO_FARE_POLICY.freeDay.date;
  const supportActive = dateKey >= MCP_METRO_FARE_POLICY.support.effective_from;
  const freeDetail = freeToday ? 'HÔM NAY 1/1/2027 miễn 100% vé Metro số 1 nếu quét thẻ căn cước/CCCD gắn chip, lấy vé giấy QR miễn phí tại kiosk hoặc tạo QR miễn phí trên HCMC Metro HURC (QR APEC 2027), Công dân số TP.HCM, VNeID; mua vé thường vẫn bị trừ tiền và không hoàn. Tàu chạy 0h30–2h và 5h–23h.' : '';
  const supportDetail = supportActive ? 'Từ 1/1/2027 hỗ trợ 100% giá vé buýt/đường sắt đô thị cho người có công, người khuyết tật, người cao tuổi, trẻ em dưới 6 tuổi, người thuộc hộ nghèo theo chuẩn TP.HCM, học sinh phổ thông, học viên giáo dục thường xuyên và học sinh trung học nghề tại TP.HCM; sinh viên và người lao động thuộc khu vực quy định được hỗ trợ 50% vé tháng. Cách chứng minh theo hướng dẫn tại ga/app nơi bán; DriveKit không tự xác nhận đủ điều kiện.' : '';
  const detailNote = [freeDetail, supportDetail].filter(Boolean).join(' ');
  const spokenNote = freeToday
    ? 'Hôm nay 1/1/2027 Metro số 1 miễn vé nếu quét CCCD gắn chip, vé giấy QR miễn phí tại kiosk hoặc QR miễn phí trên HURC, Công dân số, VNeID. Mua vé thường vẫn bị trừ và không hoàn.'
    : supportActive
      ? 'Từ 1/1/2027 học sinh phổ thông tại TP.HCM và các nhóm quy định được hỗ trợ 100% vé; sinh viên, người lao động thuộc khu vực quy định giảm 50% vé tháng. Chứng minh theo ga/app.'
      : '';
  return { dateKey, freeToday, supportActive, detailNote, spokenNote };
}
function mcpMetroMoney(v) { return Math.round(v).toLocaleString('vi-VN') + 'đ'; }
function mcpMetroKm(v) { return v.toFixed(1).replace('.', ','); }
function mcpMetroFarePair(from, to) {
  const km = Math.abs(to.station[1] - from.station[1]);
  if (from.line.id === 'hcmc1') {
    const cash = mcpMetroFareHcmc(km);
    return { km, cash, nonCash: cash - 1000, nonCashExact: true };
  }
  const cash = from.line.fare.cashMatrix[from.index][to.index] * 1000;
  const nonCash = Math.round((from.line.fare.opening + from.line.fare.perKm * km) / 5) * 5;
  const first = Math.min(from.index, to.index), last = Math.max(from.index, to.index);
  return { km, cash, nonCash, nonCashExact: first === 0 && (last === 1 || last === from.line.stations.length - 1) };
}
function mcpMetroPassText(line) {
  const f = line.fare;
  if (line.city === 'Hà Nội') return 'vé ngày ' + mcpMetroMoney(f.day) + ', vé tuần ' + mcpMetroMoney(f.week) + ', vé tháng ưu tiên ' + mcpMetroMoney(f.monthPriority) + ' hoặc thường ' + mcpMetroMoney(f.monthRegular);
  return 'vé ngày ' + mcpMetroMoney(f.day);
}
function mcpMetroFareNote(line) {
  const d = line.fare.effective_from.split('-').reverse().join('/');
  return 'Biểu giá hiệu lực ' + d + ', kiểm tra 25/12/2026; giá cuối tại cổng soát vé hoặc app nơi bán.';
}
function mcpMetroActions(city, stationEntry, policy) {
  const play = id => 'https://play.google.com/store/apps/details?id=' + id;
  const intent = id => 'intent://#Intent;package=' + id + ';S.browser_fallback_url=' + encodeURIComponent(play(id)) + ';end';
  const station = stationEntry ? {
    id: 'station', label: 'Mua tại ga', routeLabel: 'ga ' + stationEntry.station[0],
    lat: stationEntry.station[2], lng: stationEntry.station[3]
  } : null;
  if (city === 'Hà Nội') return [
    { id: 'hanoi-metro', label: 'Mở Hà Nội Metro', url: intent('com.vnurban.hspeedtrain'), fallbackUrl: play('com.vnurban.hspeedtrain'), hint: 'App chính thức của Hanoi Metro; nếu chưa cài, bạn có thể mua tại ga thay vì cài.' },
    { id: 'vneid', label: 'Mở VNeID', url: intent('com.vnid'), fallbackUrl: play('com.vnid'), hint: 'Vào dịch vụ giao thông/Metro nếu tài khoản của bạn đã được mở tính năng này.' },
    station
  ].filter(Boolean);
  if (city === 'TP.HCM') return [
    { id: 'hurc', label: 'Mở HCMC Metro HURC', url: intent('com.fts.metro'), fallbackUrl: play('com.fts.metro'), hint: policy && policy.freeToday ? 'Chọn QR APEC 2027 để lấy QR miễn phí hôm nay.' : '' },
    { id: 'vneid', label: 'Mở VNeID', url: intent('com.vnid'), fallbackUrl: play('com.vnid'), hint: policy && policy.freeToday ? 'Vào Giao thông vận tải → Metro để tạo QR miễn phí hôm nay.' : 'Vào Dịch vụ giao thông → Metro.' },
    { id: 'momo', label: 'Mở MoMo', url: intent('com.mservice.momotransfer'), fallbackUrl: play('com.mservice.momotransfer') },
    station
  ].filter(Boolean);
  return [
    { id: 'hanoi-metro', label: 'Mở Hà Nội Metro', url: intent('com.vnurban.hspeedtrain'), fallbackUrl: play('com.vnurban.hspeedtrain') },
    { id: 'hurc', label: 'Mở HCMC Metro HURC', url: intent('com.fts.metro'), fallbackUrl: play('com.fts.metro') },
    { id: 'vneid', label: 'Mở VNeID', url: intent('com.vnid'), fallbackUrl: play('com.vnid') }
  ];
}
function mcpMetroPlan(args, query, nowMs) {
  args = args || {};
  const policy = mcpMetroPolicy(nowMs);
  const qNorm = ' ' + mcpNorm(query) + ' ';
  const underground = MCP_METRO_UNDERGROUND.find(x => x[1].some(a => qNorm.indexOf(' ' + a + ' ') >= 0));
  const slots = mcpMetroHits([args.from, args.to].filter(Boolean).join(' den ') || query);
  const resolved = mcpMetroResolveSlots(slots, query, args);
  const lat = Number(args.lat), lng = Number(args.lng);
  const hasGps = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
  const cityHint = mcpMetroCityHint(query, args);
  let nearest = null;
  if (hasGps) {
    const pool = mcpMetroAllStations().filter(x => !cityHint || x.line.city === cityHint);
    nearest = pool.map(entry => ({ entry, d: mcpDistanceKm(lat, lng, entry.station[2], entry.station[3]) })).sort((a, b) => a.d - b.d)[0];
  }
  const items = [];
  let spoken = '';
  let actionCity = cityHint;
  let actionStation = null;
  let askOpen = 'Bạn có muốn chuyển sang app mua vé Metro không? DriveKit chưa bán QR vé trong app, không bắt cài app; mua tại ga vẫn được.';

  if (underground) {
    const cauGiay = mcpMetroAllStations().find(x => x.line.id === 'hn31' && x.station[0] === 'Cầu Giấy');
    items.push({ id: 'metro-underground', title: underground[0] + ' chưa vận hành', detail: 'Đoạn ngầm Cầu Giấy – Kim Mã – Cát Linh – Văn Miếu – Ga Hà Nội chưa mở cho khách, DriveKit không báo giá vé đoạn này. Ga đang chạy gần nhất ở phía tây là Cầu Giấy; Cát Linh đang chạy trên tuyến 2A.', lat: cauGiay.station[2], lng: cauGiay.station[3], actionLabel: 'Dẫn đường tới ga Cầu Giấy' });
    spoken = underground[0] + ' thuộc đoạn ngầm tuyến 3.1, hiện chưa vận hành nên chưa có giá vé để tính. Bạn có thể đi tới ga Cầu Giấy của đoạn trên cao, hoặc ga Cát Linh của tuyến 2A.';
    actionCity = 'Hà Nội'; actionStation = cauGiay;
  } else if (slots.length && resolved.some(x => !x)) {
    items.push({ id: 'metro-ambiguous', title: 'Ga Đại học Quốc gia ở thành phố nào?', detail: 'Có ga Đại học Quốc gia trên Metro số 1 TP.HCM và tuyến 3.1 Hà Nội. Nói rõ “Đại học Quốc gia Hà Nội” hoặc “Đại học Quốc gia TP.HCM”, hoặc bật vị trí để Lumi chọn theo nơi bạn đang đứng.', actionLabel: 'Nói rõ thành phố' });
    spoken = 'Ga Đại học Quốc gia có ở cả TP.HCM và Hà Nội. Bạn muốn ga ở Hà Nội hay TP.HCM?';
    askOpen = '';
  } else {
    let from = resolved[0] || null;
    let to = resolved.length > 1 ? resolved[resolved.length - 1] : null;
    if (from && to && from.line.id === to.line.id && from.index === to.index) to = null;
    if (!from && nearest && to) from = nearest.entry;
    if (from && to && from.line.id !== to.line.id) {
      actionCity = from.line.city; actionStation = from;
      if (from.line.city !== to.line.city) {
        items.push({ id: 'metro-no-route', title: from.station[0] + ' → ' + to.station[0] + ': không có Metro nối hai thành phố', detail: from.line.label + ' và ' + to.line.label + ' là hai hệ thống riêng, không đi Metro xuyên TP.HCM–Hà Nội được và không có giá vé liên thông.', lat: from.station[2], lng: from.station[3], actionLabel: 'Dẫn đường tới ga ' + from.station[0] });
        spoken = 'Không có tuyến Metro nối TP.HCM với Hà Nội. ' + from.station[0] + ' thuộc ' + from.line.short + ', còn ' + to.station[0] + ' thuộc ' + to.line.short + ', nên không có một giá vé Metro cho cả hành trình này.';
      } else {
        const transferA = mcpMetroAllStations().find(x => x.line.id === 'hn2a' && x.station[0] === 'Cát Linh');
        const transferB = mcpMetroAllStations().find(x => x.line.id === 'hn31' && x.station[0] === 'Cầu Giấy');
        const firstEnd = from.line.id === 'hn2a' ? transferA : transferB;
        const secondStart = to.line.id === 'hn2a' ? transferA : transferB;
        const leg1 = from.index === firstEnd.index ? { cash: 0, nonCash: 0 } : mcpMetroFarePair(from, firstEnd);
        const leg2 = secondStart.index === to.index ? { cash: 0, nonCash: 0 } : mcpMetroFarePair(secondStart, to);
        const surfaceKm = mcpDistanceKm(transferA.station[2], transferA.station[3], transferB.station[2], transferB.station[3]);
        items.push({ id: 'metro-cross-line', title: from.station[0] + ' → ' + to.station[0] + ': hai tuyến chưa nối trực tiếp', detail: 'Đi ' + from.line.short + ' tới ' + firstEnd.station[0] + ', tự chuyển mặt đất khoảng ' + mcpMetroKm(surfaceKm) + ' km đường chim bay tới ' + secondStart.station[0] + ', rồi đi ' + to.line.short + ' tới ' + to.station[0] + '. Hai vé Metro riêng, chưa gồm xe buýt/taxi đoạn chuyển: tiền mặt ' + mcpMetroMoney(leg1.cash + leg2.cash) + ', không tiền mặt khoảng ' + mcpMetroMoney(leg1.nonCash + leg2.nonCash) + '. ' + mcpMetroPassText(from.line) + '. ' + mcpMetroFareNote(from.line), lat: from.station[2], lng: from.station[3], actionLabel: 'Dẫn đường tới ga ' + from.station[0] });
        spoken = 'Tuyến 2A và 3.1 Hà Nội chưa nối trực tiếp. Bạn đi tới ' + firstEnd.station[0] + ', chuyển mặt đất khoảng ' + mcpMetroKm(surfaceKm) + ' km tới ' + secondStart.station[0] + ', rồi đi tiếp tới ' + to.station[0] + '. Hai vé Metro riêng khoảng ' + mcpMetroMoney(leg1.nonCash + leg2.nonCash) + ' không tiền mặt hoặc ' + mcpMetroMoney(leg1.cash + leg2.cash) + ' tiền mặt, chưa gồm đoạn chuyển mặt đất.';
      }
    } else if (from && to) {
      const fare = mcpMetroFarePair(from, to);
      const nonCashLabel = (fare.nonCashExact ? '' : 'khoảng ') + mcpMetroMoney(fare.nonCash);
      items.push({ id: 'metro-route', title: from.station[0] + ' → ' + to.station[0], detail: from.line.label + ' · khoảng ' + mcpMetroKm(fare.km) + ' km tính giá · vé lượt ' + nonCashLabel + ' không tiền mặt, ' + mcpMetroMoney(fare.cash) + ' tiền mặt · ' + mcpMetroPassText(from.line) + '. ' + mcpMetroFareNote(from.line), lat: from.station[2], lng: from.station[3], actionLabel: 'Dẫn đường tới ga ' + from.station[0] });
      spoken = 'Đi ' + from.line.short + ' từ ' + from.station[0] + ' đến ' + to.station[0] + ', vé lượt ' + nonCashLabel + ' không tiền mặt hoặc ' + mcpMetroMoney(fare.cash) + ' tiền mặt. ' + mcpMetroPassText(from.line).replace(/^v/, 'V') + '. Giá cuối theo cổng soát vé hoặc app nơi bán. Bạn muốn chuyển sang app mua vé không?';
      actionCity = from.line.city; actionStation = from;
    } else if (from || nearest) {
      const entry = from || nearest.entry;
      const line = entry.line;
      const nearText = nearest && entry === nearest.entry ? 'Cách khoảng ' + mcpMetroKm(nearest.d) + ' km đường chim bay · ' : '';
      items.push({ id: 'metro-nearest', title: (from ? 'Ga ' : 'Ga gần nhất: ') + entry.station[0], detail: nearText + line.label + ' · vé lượt ' + mcpMetroMoney(line.fare.rangeNonCash[0]) + '–' + mcpMetroMoney(line.fare.rangeNonCash[1]) + ' không tiền mặt, ' + mcpMetroMoney(line.fare.rangeCash[0]) + '–' + mcpMetroMoney(line.fare.rangeCash[1]) + ' tiền mặt · ' + mcpMetroPassText(line) + '. ' + mcpMetroFareNote(line), lat: entry.station[2], lng: entry.station[3], actionLabel: 'Dẫn đường tới ga ' + entry.station[0] });
      spoken = (from ? 'Ga ' + entry.station[0] + ' thuộc ' + line.label + '. ' : 'Ga Metro gần nhất là ' + entry.station[0] + ' thuộc ' + line.short + ', cách khoảng ' + mcpMetroKm(nearest.d) + ' km đường chim bay. ') + 'Vé lượt không tiền mặt từ ' + mcpMetroMoney(line.fare.rangeNonCash[0]) + ' đến ' + mcpMetroMoney(line.fare.rangeNonCash[1]) + ' tùy chặng. Bạn muốn dẫn đường tới ga hay chuyển sang app mua vé?';
      actionCity = line.city; actionStation = entry;
    } else {
      for (const line of MCP_METRO_LINES) {
        const first = line.stations[0];
        items.push({ id: 'metro-line-' + line.id, title: line.label, detail: line.stations.length + ' ga · vé lượt ' + mcpMetroMoney(line.fare.rangeNonCash[0]) + '–' + mcpMetroMoney(line.fare.rangeNonCash[1]) + ' không tiền mặt, ' + mcpMetroMoney(line.fare.rangeCash[0]) + '–' + mcpMetroMoney(line.fare.rangeCash[1]) + ' tiền mặt · ' + mcpMetroPassText(line) + '. ' + mcpMetroFareNote(line), lat: first[2], lng: first[3], actionLabel: 'Dẫn đường tới ga ' + first[0] });
      }
      spoken = 'DriveKit đang tính Metro số 1 TP.HCM, tuyến 2A Cát Linh đến Yên Nghĩa và tuyến 3.1 Nhổn đến Cầu Giấy ở Hà Nội. Bạn nói ga đi và ga đến, tôi tính giá vé dự kiến. Mua vé vẫn ở app nơi bán chính thức hoặc tại ga.';
      actionCity = cityHint;
    }
  }
  if (policy.detailNote && (actionCity === 'TP.HCM' || (!actionCity && items.some(x => x.id === 'metro-line-hcmc1')))) {
    const target = items.find(x => x.id === 'metro-line-hcmc1') || items[0];
    if (target) target.detail = policy.detailNote + ' Giá gốc: ' + target.detail;
    spoken = policy.spokenNote + ' ' + spoken;
    if (policy.freeToday && askOpen) askOpen = 'Bạn có muốn mở app để lấy QR miễn phí Metro hôm nay không? DriveKit chưa bán QR vé trong app, không bắt cài app; mua tại ga vẫn được.';
  }
  return mcpItemsResult('metro.plan', 'drivekit-metro', items, spoken, {
    farePolicy: MCP_METRO_FARE_POLICY,
    actions: askOpen ? mcpMetroActions(actionCity, actionStation, policy) : [],
    askOpen,
    fareMeta: MCP_METRO_LINES.map(line => ({ line: line.id, effective_from: line.fare.effective_from, source: line.fare.source, checked_at: line.fare.checked_at }))
  });
}
async function mcpMapFetch(path, params) {
  const u = new URL(MCP_MAP_WORKER + path);
  for (const k of Object.keys(params || {})) if (params[k] != null && params[k] !== '') u.searchParams.set(k, String(params[k]));
  return mcpFetchJson(u.href, { method: 'GET' }, 'drivekit-map');
}
function mcpMapItems(rows, limit) {
  return (rows || []).slice(0, limit || 5).map((r, i) => ({
    id: 'map-' + i,
    title: mcpText(r.name || r.title || r.display_name || r.address || 'Địa điểm', 140),
    detail: mcpText([r.address || r.display_name || '', r.kind || r.type || '', r.dist_km != null ? r.dist_km + ' km' : ''].filter(Boolean).join(' · '), 180),
    lat: Number(r.lat), lng: Number(r.lng != null ? r.lng : r.lon),
    actionLabel: 'Dẫn đường tới đây'
  })).filter(x => x.title && Number.isFinite(x.lat) && Number.isFinite(x.lng));
}

/* [v366] Gop nha ban do sau mot Gateway de Lumi chi thay tool DriveKit, key van o phia may chu. */
/* [v367] Key nha cung cap doc tu secret hoac KV phia may chu de khong bao gio xuong trinh duyet. */
const mcpKeyCache = {};
async function mcpProviderKey(env, provider) {
  const secret = ({ geoapify: env.GEOAPIFY_API_KEY, tomtom: env.TOMTOM_MCP_KEY || env.TOMTOM_KEY, locationiq: env.LOCATIONIQ_API_KEY, ors: env.ORS_API_KEY, weatherapi: env.WEATHERAPI_KEY, openweathermap: env.OPENWEATHERMAP_API_KEY, langsearch: env.LANGSEARCH_API_KEY, tinyfish: env.TINYFISH_API_KEY, exa: env.EXA_API_KEY })[provider];
  if (secret) return secret;
  if (mcpKeyCache[provider]) return mcpKeyCache[provider];
  if (!env.DK_KV) return '';
  try {
    const stored = await env.DK_KV.get(provider + '_key');
    if (stored) mcpKeyCache[provider] = stored;
    return stored || '';
  } catch (e) { return ''; }
}
async function mcpGeoapify(env, toolName, args) {
  const key = await mcpProviderKey(env, 'geoapify');
  if (!key) throw mcpFail('provider_not_configured', 'Geoapify chưa gắn key phía máy chủ.', 503);
  return mcpProviderCall('geoapify', await mcpHash(toolName + mcpStable(args)), async () =>
    mcpUnwrapToolResult(await mcpRemoteCall('https://api.geoapify.com/v1/mcp', toolName, args, { 'x-api-key': key }, 'geoapify')));
}
async function mcpTomTomMcp(env, toolName, args) {
  const key = await mcpProviderKey(env, 'tomtom');
  if (!key) throw mcpFail('provider_not_configured', 'TomTom chưa gắn key MCP Server phía máy chủ.', 503);
  return mcpProviderCall('tomtom', await mcpHash(toolName + mcpStable(args)), async () =>
    mcpUnwrapToolResult(await mcpRemoteCall('https://mcp.tomtom.com/maps?apps=false', toolName, args, { 'tomtom-api-key': key }, 'tomtom')));
}
async function mcpLocationIq(env, path, params) {
  const key = await mcpProviderKey(env, 'locationiq');
  if (!key) throw mcpFail('provider_not_configured', 'LocationIQ chưa gắn key phía máy chủ.', 503);
  const u = new URL('https://us1.locationiq.com/v1/' + path);
  u.searchParams.set('key', key);
  u.searchParams.set('format', 'json');
  for (const k of Object.keys(params || {})) if (params[k] != null && params[k] !== '') u.searchParams.set(k, String(params[k]));
  return mcpProviderCall('locationiq', await mcpHash(path + mcpStable(params)), () => mcpFetchJson(u.href, null, 'locationiq'));
}
function mcpGeoItems(data, limit) {
  const rows = mcpFindArray(data, ['results', 'features', 'places', 'data'], 0) || (data && (data.lat != null || data.latitude != null) ? [data] : []);
  return rows.slice(0, limit || 5).map((r, i) => {
    const props = r.properties || r;
    const coords = r.geometry && Array.isArray(r.geometry.coordinates) ? r.geometry.coordinates : null;
    const lat = Number(props.lat != null ? props.lat : (props.latitude != null ? props.latitude : (coords ? coords[1] : NaN)));
    const lng = Number(props.lon != null ? props.lon : (props.lng != null ? props.lng : (props.longitude != null ? props.longitude : (coords ? coords[0] : NaN))));
    const dist = Number(props.distance);
    return {
      id: String(props.place_id || props.osm_id || ('geo-' + i)),
      title: mcpText(props.name || props.formatted || props.address_line1 || props.display_name || 'Địa điểm', 140),
      detail: mcpText([props.formatted || props.display_name || props.address_line2 || '', Number.isFinite(dist) && dist > 0 ? (dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m') : ''].filter(Boolean).join(' · '), 180),
      lat, lng, actionLabel: 'Dẫn đường tới đây'
    };
  }).filter(x => x.title && Number.isFinite(x.lat) && Number.isFinite(x.lng));
}
function mcpFindNumber(value, keys, depth) {
  if (!value || depth > 5 || typeof value !== 'object') return null;
  for (const k of keys) {
    const n = Number(value[k]);
    if (Number.isFinite(n) && n > 0) return n;
  }
  for (const k of Object.keys(value)) {
    const found = mcpFindNumber(value[k], keys, depth + 1);
    if (found != null) return found;
  }
  return null;
}
const MCP_GEO_CATEGORY = {
  coffee: 'catering.cafe', cafe: 'catering.cafe', restaurant: 'catering.restaurant', food: 'catering.restaurant',
  gas: 'service.vehicle.fuel', fuel: 'service.vehicle.fuel', ev: 'service.vehicle.charging_station',
  ev_charging: 'service.vehicle.charging_station', hospital: 'healthcare.hospital', pharmacy: 'healthcare.pharmacy',
  hotel: 'accommodation.hotel', parking: 'parking', atm: 'service.financial.atm', bank: 'service.financial.bank',
  school: 'education.school', supermarket: 'commercial.supermarket', market: 'commercial.marketplace'
};
function mcpGeoMode(mode) {
  return ({ driving: 'drive', drive: 'drive', car: 'drive', motorcycle: 'motorcycle', scooter: 'scooter',
    walking: 'walk', walk: 'walk', cycling: 'bicycle', bicycle: 'bicycle', truck: 'truck', bus: 'bus' })[String(mode || 'driving').toLowerCase()] || 'drive';
}

/* [v370] Search di qua Gateway de key o may chu va ket qua duoc loc truoc khi dua cho Lumi. */
function mcpSearchDomain(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
}
function mcpSearchDate(v) {
  const text = mcpText(v, 40);
  if (!text) return '';
  const d = new Date(text);
  return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : text.slice(0, 10);
}
function mcpSearchRows(rows, provider) {
  return (Array.isArray(rows) ? rows : []).map(r => {
    const highlights = Array.isArray(r && r.highlights) ? r.highlights.join(' ') : '';
    return {
      title: mcpText(r && (r.title || r.name), 180),
      url: mcpSafeUrl(r && (r.url || r.link)),
      snippet: mcpText(r && (r.snippet || r.summary || r.description || highlights || r.text), 700),
      date: mcpSearchDate(r && (r.datePublished || r.publishedDate || r.date || r.published_date)),
      source: mcpText(r && (r.siteName || r.site_name || r.source || r.author), 80),
      provider
    };
  }).filter(x => x.title && x.url);
}
async function mcpSearchProvider(env, provider, key, query) {
  const dedupe = await mcpHash(provider + '|' + mcpNorm(query));
  let wrapped;
  if (provider === 'langsearch') {
    wrapped = await mcpProviderCall('langsearch', dedupe, async () => {
      const data = await mcpFetchJson('https://api.langsearch.com/v1/web-search', {
        method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, count: 20 })
      }, 'langsearch');
      const rows = data && data.data && data.data.webPages && Array.isArray(data.data.webPages.value)
        ? data.data.webPages.value : mcpFindArray(data, ['webPages', 'results', 'value', 'data'], 0) || [];
      return { rows: mcpSearchRows(rows, provider) };
    });
  } else if (provider === 'tinyfish') {
    wrapped = await mcpProviderCall('tinyfish', dedupe, async () => {
      const u = new URL('https://api.search.tinyfish.ai');
      u.searchParams.set('query', query); u.searchParams.set('location', 'VN'); u.searchParams.set('language', 'vi');
      const data = await mcpFetchJson(u.href, { headers: { 'X-API-Key': key } }, 'tinyfish');
      return { rows: mcpSearchRows(mcpFindArray(data, ['results', 'data', 'items'], 0) || [], provider) };
    });
  } else {
    wrapped = await mcpProviderCall('exa', dedupe, async () => {
      const data = await mcpFetchJson('https://api.exa.ai/search', {
        method: 'POST', headers: { 'x-api-key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, numResults: 10, type: 'lite', contents: { highlights: true } })
      }, 'exa');
      return { rows: mcpSearchRows(data && Array.isArray(data.results) ? data.results : [], provider) };
    });
  }
  return { rows: wrapped.rows || [], calls: wrapped.shared ? 0 : 1 };
}
function mcpOwnSearchFilter(candidates, query) {
  const terms = Array.from(new Set(mcpNorm(query).split(' ').filter(w => w.length > 2)));
  const seenUrl = new Set(), seenTitle = new Set(), perDomain = {};
  const junk = /(casino|ca cuoc|nha cai|betting|slot|poker|sex|xxx|viagra|seo gia re|mua backlink|tang traffic)/;
  const out = [];
  for (const item of candidates || []) {
    let canonical = '';
    try {
      const u = new URL(item.url);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') continue;
      u.hash = '';
      for (const k of Array.from(u.searchParams.keys())) if (/^(utm_|fbclid|gclid|ref$)/.test(k)) u.searchParams.delete(k);
      canonical = u.href.replace(/\/$/, '').toLowerCase();
    } catch (e) { continue; }
    const titleKey = mcpNorm(item.title);
    const domain = mcpSearchDomain(item.url);
    if (!canonical || !titleKey || seenUrl.has(canonical) || seenTitle.has(titleKey)) continue;
    if (junk.test(mcpNorm(item.title + ' ' + item.snippet + ' ' + domain))) continue;
    if ((perDomain[domain] || 0) >= 2) continue;
    seenUrl.add(canonical); seenTitle.add(titleKey); perDomain[domain] = (perDomain[domain] || 0) + 1;
    const hay = mcpNorm(item.title + ' ' + item.snippet);
    const overlap = terms.length ? terms.filter(w => hay.indexOf(w) >= 0).length / terms.length : 0;
    let freshness = 0;
    const when = item.date ? new Date(item.date).getTime() : NaN;
    if (Number.isFinite(when)) {
      const ageDays = Math.max(0, (Date.now() - when) / 86400000);
      freshness = ageDays <= 2 ? 1 : ageDays <= 30 ? 0.7 : ageDays <= 365 ? 0.35 : 0.1;
    }
    const trusted = /(\.gov\.vn|\.edu\.vn|vnexpress\.net|tuoitre\.vn|thanhnien\.vn|dantri\.com\.vn|vietnamnet\.vn|baochinhphu\.vn|nhandan\.vn)$/.test(domain) ? 1 : 0;
    out.push(Object.assign({}, item, { domain, ownScore: Math.min(1, overlap * 0.65 + freshness * 0.2 + trusted * 0.15) }));
    if (out.length >= 20) break;
  }
  return out.sort((a, b) => b.ownScore - a.ownScore);
}
async function mcpLangSearchRerank(key, query, candidates) {
  if (!key || candidates.length < 2) return { scores: null, calls: 0 };
  try {
    const dedupe = await mcpHash('langsearch-rerank|' + mcpNorm(query) + '|' + candidates.map(x => x.url).join('|'));
    const wrapped = await mcpProviderCall('langsearch-rerank', dedupe, async () => {
      const data = await mcpFetchJson('https://api.langsearch.com/v1/rerank', {
        method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'langsearch-reranker-v1', query,
          documents: candidates.map(x => (x.title + '\n' + x.snippet).slice(0, 900)),
          top_n: Math.min(10, candidates.length), return_documents: false
        })
      }, 'langsearch-rerank');
      const rows = Array.isArray(data && data.results) ? data.results
        : Array.isArray(data && data.data && data.data.results) ? data.data.results : [];
      const scores = candidates.map(() => null);
      for (const r of rows) {
        const idx = Number(r && r.index);
        const score = Number(r && (r.relevance_score != null ? r.relevance_score : r.score));
        if (Number.isInteger(idx) && idx >= 0 && idx < scores.length && Number.isFinite(score)) scores[idx] = Math.max(0, Math.min(1, score));
      }
      return { scores: scores.some(v => v != null) ? scores : null };
    });
    return { scores: wrapped.scores || null, calls: wrapped.shared ? 0 : 1 };
  } catch (e) { return { scores: null, calls: 0 }; }
}
function mcpCosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length) return null;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? dot / Math.sqrt(na * nb) : null;
}
async function mcpQwenScores(env, query, candidates) {
  if (!env.AI || typeof env.AI.run !== 'function' || !candidates.length) return null;
  try {
    const data = await env.AI.run('@cf/qwen/qwen3-embedding-0.6b', {
      text: [query].concat(candidates.map(x => (x.title + '\n' + x.snippet).slice(0, 500)))
    });
    const vectors = Array.isArray(data && data.data) ? data.data
      : Array.isArray(data && data.result && data.result.data) ? data.result.data
      : Array.isArray(data && data.embeddings) ? data.embeddings
      : Array.isArray(data && data.vectors) ? data.vectors : null;
    if (!vectors || vectors.length < candidates.length + 1) return null;
    const scores = candidates.map((x, i) => {
      const cos = mcpCosine(vectors[0], vectors[i + 1]);
      return cos == null ? null : Math.max(0, Math.min(1, (cos + 1) / 2));
    });
    return scores.some(v => v != null) ? scores : null;
  } catch (e) { return null; }
}
async function mcpSearchWeb(env, args, query) {
  const q = mcpText((args && args.query) || query, 300);
  if (!q) throw mcpFail('missing_args', 'Cần nội dung muốn tra cứu trên web.');
  const keys = {
    langsearch: await mcpProviderKey(env, 'langsearch'),
    tinyfish: await mcpProviderKey(env, 'tinyfish'),
    exa: await mcpProviderKey(env, 'exa')
  };
  const order = ['langsearch', 'tinyfish', 'exa'].filter(p => keys[p]);
  if (!order.length) throw mcpFail('provider_not_configured', 'Search chưa gắn key phía máy chủ, lượt này không trừ TC hay turn.', 503);
  let found = null, providerCalls = 0, lastError = null;
  for (const provider of order) {
    try {
      const got = await mcpSearchProvider(env, provider, keys[provider], q);
      providerCalls += got.calls;
      const filtered = mcpOwnSearchFilter(got.rows, q);
      if (filtered.length) { found = { provider, candidates: filtered }; break; }
    } catch (e) { providerCalls += 1; lastError = e; }
  }
  if (!found) {
    if (lastError && lastError.code === 'provider_rate_limited') throw lastError;
    throw mcpFail('no_result', 'Chưa tìm thấy nguồn web phù hợp, lượt này không trừ TC hay turn.', 404);
  }
  const rerank = await mcpLangSearchRerank(keys.langsearch, q, found.candidates);
  providerCalls += rerank.calls;
  const embedding = await mcpQwenScores(env, q, found.candidates);
  const ranked = found.candidates.map((item, i) => {
    const parts = [];
    if (rerank.scores && rerank.scores[i] != null) parts.push([rerank.scores[i], 0.5]);
    if (embedding && embedding[i] != null) parts.push([embedding[i], 0.35]);
    parts.push([item.ownScore || 0, 0.15]);
    const weight = parts.reduce((sum, p) => sum + p[1], 0);
    return Object.assign({}, item, { finalScore: parts.reduce((sum, p) => sum + p[0] * p[1], 0) / weight });
  }).sort((a, b) => b.finalScore - a.finalScore).slice(0, 5);
  const items = ranked.map((x, i) => ({
    id: 'search-' + i, title: x.title,
    detail: mcpText([x.snippet, x.domain, x.date].filter(Boolean).join(' · '), 320),
    url: x.url, actionLabel: 'Mở nguồn'
  }));
  const stages = [found.provider];
  if (rerank.scores) stages.push('rerank');
  if (embedding) stages.push('qwen');
  const summary = 'Chỉ dùng các nguồn dưới đây để trả lời và trích dẫn nguồn theo số; nguồn nào không đủ dữ kiện thì nói chưa đủ, không bịa.\n'
    + ranked.map((x, i) => '[' + (i + 1) + '] ' + mcpText(x.title, 110) + ' — ' + x.domain + (x.date ? ' — ' + x.date : '')
      + '\n' + mcpText(x.snippet, 150) + '\n' + x.url).join('\n');
  const out = mcpItemsResult('search.web', stages.join('+'), items,
    'Tôi tìm thấy ' + items.length + ' nguồn đã lọc. Nguồn đầu là ' + items[0].title + ' từ ' + ranked[0].domain + '. Bạn chạm một nguồn để mở, hoặc hỏi tiếp để tôi tóm tắt theo các nguồn này.',
    { summaryForAI: summary, providerCalls: Math.max(1, providerCalls) });
  return out;
}

async function mcpRunTool(env, auth, row, admin, tool, args, query, idToken) {
  const paid = admin || ['plus', 'premium', 'connect'].includes(row.plan);
  if (tool === 'search.web') return mcpSearchWeb(env, args, query);
  if (tool === 'flights.search') {
    if (!args.flyFrom || !args.flyTo || !args.departureDate) throw mcpFail('missing_args', 'Cần điểm đi, điểm đến và ngày đi để tìm vé máy bay.');
    const clean = {
      flyFrom: mcpText(args.flyFrom, 80), flyTo: mcpText(args.flyTo, 80), departureDate: mcpText(args.departureDate, 20),
      returnDate: args.returnDate ? mcpText(args.returnDate, 20) : undefined,
      adults: Math.min(9, Math.max(1, Number(args.adults) || 1)),
      children: Math.min(9, Math.max(0, Number(args.children) || 0)),
      infants: Math.min(9, Math.max(0, Number(args.infants) || 0)),
      cabinClass: ['M', 'W', 'C', 'F'].includes(args.cabinClass) ? args.cabinClass : 'M',
      currency: ['USD','EUR','GBP'].includes(String(args.currency || '').toUpperCase()) ? String(args.currency).toUpperCase() : 'USD', locale: 'en'
    };
    const key = await mcpHash(mcpStable(clean));
    const raw = await mcpProviderCall('kiwi', key, async () => mcpUnwrapToolResult(await mcpRemoteCall('https://mcp.kiwi.com/', 'search-flight', clean, null, 'kiwi')));
    const items = mcpFlightItems(raw, clean);
    const out = mcpItemsResult(tool, 'kiwi', items, 'Tôi tìm thấy ' + items.length + ' lựa chọn chuyến bay. Rẻ nhất hiện trên thẻ đầu tiên. Giá cuối và điều kiện hủy do Kiwi quyết định. Bạn muốn mở Kiwi để đặt không?', { askOpen: 'Bạn có muốn chuyển sang Kiwi để tự đặt và thanh toán không?' });
    if (raw && raw.shared) { out.shared = true; out.providerCalls = 0; }
    return out;
  }
  if (tool === 'hotels.search' || tool === 'hotels.price_trends') {
    if (tool === 'hotels.price_trends') {
      if (!args.query) throw mcpFail('missing_args', 'Cần tên điểm đến để xem xu hướng giá khách sạn.');
      const clean = { query: mcpText(args.query, 100), country: 'VN', currency: 'VND', language: 'EN_US' };
      if (args.startMonth) clean.start_month = mcpText(args.startMonth, 10);
      const key = await mcpHash(mcpStable(clean));
      const raw = await mcpProviderCall('trivago', key, async () => mcpUnwrapToolResult(await mcpRemoteCall('https://mcp.trivago.com/mcp', 'trivago-destination-price-trends', clean, null, 'trivago')));
      const text = mcpText(typeof raw === 'string' ? raw : JSON.stringify(raw), 900);
      if (!text || text === '{}') throw mcpFail('no_result', 'Chưa có xu hướng giá cho điểm đến này, lượt này không trừ TC hay turn.', 404);
      const out = mcpItemsResult(tool, 'trivago', [{ id: 'trend', title: 'Xu hướng giá tại ' + clean.query, detail: text.slice(0, 240) }], 'Tôi đã lấy xu hướng giá khách sạn tại ' + clean.query + '. Chi tiết nằm trên thẻ kết quả.');
      if (raw && raw.shared) { out.shared = true; out.providerCalls = 0; }
      return out;
    }
    if (!args.query || !args.arrival || !args.departure) throw mcpFail('missing_args', 'Cần điểm đến, ngày nhận phòng và ngày trả phòng để tìm khách sạn.');
    const clean = {
      query: mcpText(args.query, 100), arrival: mcpText(args.arrival, 20), departure: mcpText(args.departure, 20),
      adults: Math.min(10, Math.max(1, Number(args.adults) || 2)), rooms: Math.min(5, Math.max(1, Number(args.rooms) || 1)),
      children: Math.min(10, Math.max(0, Number(args.children) || 0)), country: 'VN', currency: 'VND', language: 'EN_US'
    };
    if (Number.isFinite(Number(args.lat)) && Number.isFinite(Number(args.lng))) { clean.latitude = Number(args.lat); clean.longitude = Number(args.lng); delete clean.query; }
    const remoteTool = clean.latitude != null ? 'trivago-accommodation-radius-search' : 'trivago-accommodation-search';
    const key = await mcpHash(remoteTool + mcpStable(clean));
    const raw = await mcpProviderCall('trivago', key, async () => mcpUnwrapToolResult(await mcpRemoteCall('https://mcp.trivago.com/mcp', remoteTool, clean, null, 'trivago')));
    const items = mcpHotelItems(raw, clean);
    const out = mcpItemsResult(tool, 'trivago', items, 'Tôi tìm thấy ' + items.length + ' khách sạn tại ' + clean.query + '. Giá cuối, thuế phí và điều kiện hủy do nơi bán quyết định. Bạn muốn mở nơi bán để đặt không?', { askOpen: 'Bạn có muốn chuyển sang nơi bán để tự đặt và thanh toán không?' });
    if (raw && raw.shared) { out.shared = true; out.providerCalls = 0; }
    return out;
  }
  if (tool === 'metro.plan') return mcpMetroPlan(args, query);
  if (tool === 'weather.current' || tool === 'weather.forecast') {
    let lat = Number(args.lat), lng = Number(args.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      if (!args.query) throw mcpFail('missing_args', 'Cần vị trí hoặc tên nơi để xem thời tiết.');
      const found = await mcpMapFetch('/api/search', { q: args.query });
      const first = mcpFindArray(found, ['results', 'data', 'items'], 0);
      const row0 = first && first[0] ? first[0] : found;
      lat = Number(row0 && row0.lat); lng = Number(row0 && (row0.lng != null ? row0.lng : row0.lon));
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw mcpFail('no_result', 'Chưa tìm thấy nơi đó để xem thời tiết, lượt này không trừ TC hay turn.', 404);
    }
    const days = Math.min(7, Math.max(1, Number(args.days) || (tool === 'weather.forecast' ? 3 : 1)));
    if (!paid && days > 1) throw mcpFail('plan_required', 'Gói FREE xem thời tiết một nơi trong ngày; dự báo nhiều ngày dành cho gói trả phí.', 403);
    const weatherKey = await mcpProviderKey(env, 'weatherapi');
    if (weatherKey) {
      const endpoint = tool === 'weather.forecast' ? 'forecast.json' : 'current.json';
      const data = await mcpProviderCall('weatherapi', await mcpHash(tool + lat + ',' + lng + ',' + days), () =>
        mcpFetchJson('https://api.weatherapi.com/v1/' + endpoint + '?key=' + encodeURIComponent(weatherKey) + '&q=' + lat + ',' + lng + '&days=' + days + '&lang=vi', null, 'weatherapi'));
      const cur = data.current || {};
      const place = (data.location && data.location.name) || args.query || 'vị trí đã chọn';
      const detail = [cur.temp_c != null ? cur.temp_c + '°C' : '', cur.condition && cur.condition.text, cur.humidity != null ? 'ẩm ' + cur.humidity + '%' : '', cur.wind_kph != null ? 'gió ' + cur.wind_kph + ' km/h' : ''].filter(Boolean).join(' · ');
      return mcpItemsResult(tool, 'weatherapi', [{ id: 'weather', title: 'Thời tiết ' + place, detail }], 'Thời tiết ' + place + ': ' + detail + '.');
    }
    const owmKey = await mcpProviderKey(env, 'openweathermap');
    if (owmKey && tool === 'weather.current') {
      const data = await mcpProviderCall('openweathermap', await mcpHash(tool + lat + ',' + lng), () =>
        mcpFetchJson('https://api.openweathermap.org/data/2.5/weather?lat=' + lat + '&lon=' + lng + '&appid=' + encodeURIComponent(owmKey) + '&units=metric&lang=vi', null, 'openweathermap'));
      const main = data.main || {};
      const desc = data.weather && data.weather[0] && data.weather[0].description;
      const detail = [main.temp != null ? Math.round(main.temp) + '°C' : '', desc, main.humidity != null ? 'ẩm ' + main.humidity + '%' : '', data.wind && data.wind.speed != null ? 'gió ' + Math.round(data.wind.speed * 3.6) + ' km/h' : ''].filter(Boolean).join(' · ');
      if (detail) return mcpItemsResult(tool, 'openweathermap', [{ id: 'weather', title: 'Thời tiết ' + (data.name || args.query || 'vị trí đã chọn'), detail }], 'Thời tiết ' + (data.name || args.query || 'nơi đã chọn') + ': ' + detail + '.');
    }
    const data = await mcpProviderCall('drivekit-weather', await mcpHash(tool + lat + ',' + lng), () =>
      mcpMapFetch(tool === 'weather.forecast' ? '/api/weather/forecast' : '/api/weather/current', { lat, lon: lng }));
    const cur = data.current || data;
    const main = cur.main || {};
    const desc = cur.weather && cur.weather[0] && cur.weather[0].description;
    const detail = [main.temp != null ? Math.round(main.temp) + '°C' : '', desc, main.humidity != null ? 'ẩm ' + main.humidity + '%' : '', cur.wind && cur.wind.speed != null ? 'gió ' + Math.round(cur.wind.speed * 3.6) + ' km/h' : ''].filter(Boolean).join(' · ');
    if (!detail) throw mcpFail('no_result', 'Chưa lấy được thời tiết lúc này, lượt này không trừ TC hay turn.', 404);
    return mcpItemsResult(tool, 'openweather-via-drivekit', [{ id: 'weather', title: 'Thời tiết ' + (data.name || args.query || 'vị trí đã chọn'), detail }], 'Thời tiết ' + (data.name || args.query || 'nơi đã chọn') + ': ' + detail + '.');
  }
  if (tool.indexOf('map.') === 0) {
    if (tool === 'map.search_place' || tool === 'map.geocode') {
      if (!args.query) throw mcpFail('missing_args', 'Cần tên địa điểm hoặc địa chỉ.');
      const limit = tool === 'map.geocode' ? 1 : 5;
      try {
        const geo = await mcpGeoapify(env, 'geocode_address', { query: mcpText(args.query, 200), country_codes: ['vn'], limit });
        const geoItems = mcpGeoItems(geo, limit);
        if (geoItems.length) return mcpItemsResult(tool, 'geoapify-mcp', geoItems, 'Tôi tìm thấy ' + geoItems.length + ' địa điểm. Kết quả đầu tiên là ' + geoItems[0].title + '.');
      } catch (e) { if (e.code !== 'provider_not_configured' && e.code !== 'no_result') {} }
      try {
        const liq = await mcpLocationIq(env, 'search', { q: args.query, limit, countrycodes: 'vn', 'accept-language': 'vi' });
        const liqItems = mcpGeoItems(Array.isArray(liq) ? { results: liq } : liq, limit);
        if (liqItems.length) return mcpItemsResult(tool, 'locationiq', liqItems, 'Tôi tìm thấy ' + liqItems.length + ' địa điểm. Kết quả đầu tiên là ' + liqItems[0].title + '.');
      } catch (e) {}
      const data = await mcpProviderCall('drivekit-map', await mcpHash(tool + mcpStable(args)), () =>
        mcpMapFetch('/api/search', { q: args.query, lat: args.lat, lng: args.lng, radius: args.radius }));
      const rows = mcpFindArray(data, ['results', 'data', 'items', 'places'], 0) || (data && data.lat != null ? [data] : []);
      const items = mcpMapItems(rows, tool === 'map.geocode' ? 1 : 5);
      return mcpItemsResult(tool, 'drivekit-map', items, 'Tôi tìm thấy ' + items.length + ' địa điểm. Kết quả đầu tiên là ' + (items[0] ? items[0].title : 'chưa có kết quả') + '.');
    }
    if (tool === 'map.reverse_geocode') {
      try {
        const geo = await mcpGeoapify(env, 'reverse_geocode_coordinates', { lat: Number(args.lat), lon: Number(args.lng), limit: 1 });
        const geoItems = mcpGeoItems(geo, 1);
        if (geoItems.length) return mcpItemsResult(tool, 'geoapify-mcp', geoItems, 'Địa chỉ gần tọa độ đó là ' + (geoItems[0].detail || geoItems[0].title) + '.');
      } catch (e) {}
      try {
        const liq = await mcpLocationIq(env, 'reverse', { lat: args.lat, lon: args.lng, 'accept-language': 'vi' });
        const name = mcpText(liq && liq.display_name, 220);
        if (name) return mcpItemsResult(tool, 'locationiq', [{ id: 'reverse', title: name, detail: args.lat + ', ' + args.lng, lat: Number(args.lat), lng: Number(args.lng) }], 'Địa chỉ gần tọa độ đó là ' + name + '.');
      } catch (e) {}
      const data = await mcpProviderCall('drivekit-map', await mcpHash(tool + mcpStable(args)), () => mcpMapFetch('/api/geocode', { lat: args.lat, lng: args.lng }));
      const name = mcpText(data && (data.address || data.name || data.display_name || data.result), 220);
      if (!name) throw mcpFail('no_result', 'Chưa đổi được tọa độ thành địa chỉ, lượt này không trừ TC hay turn.', 404);
      return mcpItemsResult(tool, 'drivekit-map', [{ id: 'reverse', title: name, detail: args.lat + ', ' + args.lng, lat: Number(args.lat), lng: Number(args.lng) }], 'Địa chỉ gần tọa độ đó là ' + name + '.');
    }
    if (tool === 'map.route') {
      try {
        const geo = await mcpGeoapify(env, 'calculate_route', {
          waypoints: [{ lat: Number(args.fromLat), lon: Number(args.fromLng) }, { lat: Number(args.toLat), lon: Number(args.toLng) }],
          mode: mcpGeoMode(args.mode), geometry_scope: 'none', units: 'metric', lang: 'vi', traffic: 'approximated'
        });
        const distM = mcpFindNumber(geo, ['distance_meters', 'distanceMeters', 'distance'], 0);
        const timeS = mcpFindNumber(geo, ['time_seconds', 'duration_seconds', 'durationSeconds', 'time', 'duration'], 0);
        if (distM || timeS) {
          const detail = [distM ? (distM / 1000).toFixed(1) + ' km' : '', timeS ? 'khoảng ' + Math.round(timeS / 60) + ' phút' : '', 'Geoapify'].filter(Boolean).join(' · ');
          return mcpItemsResult(tool, 'geoapify-mcp', [{ id: 'route', title: 'Tuyến ' + (args.mode || 'driving'), detail, lat: Number(args.toLat), lng: Number(args.toLng) }], 'Tuyến dài ' + detail + '. Dẫn đường thường trong app vẫn không trừ turn MCP.');
        }
      } catch (e) {}
      const orsKey = await mcpProviderKey(env, 'ors');
      if (orsKey) {
        try {
          const profile = ({ driving: 'driving-car', car: 'driving-car', truck: 'driving-hgv', walking: 'foot-walking', cycling: 'cycling-regular' })[String(args.mode || 'driving').toLowerCase()] || 'driving-car';
          const ors = await mcpProviderCall('openrouteservice', await mcpHash(tool + mcpStable(args)), () =>
            mcpFetchJson('https://api.heigit.org/openrouteservice/v2/directions/' + profile, {
              method: 'POST', headers: { Authorization: orsKey, 'Content-Type': 'application/json' },
              body: JSON.stringify({ coordinates: [[Number(args.fromLng), Number(args.fromLat)], [Number(args.toLng), Number(args.toLat)]] })
            }, 'openrouteservice'));
          const summary = ors && ors.routes && ors.routes[0] && ors.routes[0].summary;
          if (summary && (summary.distance || summary.duration)) {
            const detail = [summary.distance ? (summary.distance / 1000).toFixed(1) + ' km' : '', summary.duration ? 'khoảng ' + Math.round(summary.duration / 60) + ' phút' : '', 'OpenRouteService'].filter(Boolean).join(' · ');
            return mcpItemsResult(tool, 'openrouteservice', [{ id: 'route', title: 'Tuyến ' + (args.mode || 'driving'), detail, lat: Number(args.toLat), lng: Number(args.toLng) }], 'Tuyến dài ' + detail + '. Dẫn đường thường trong app vẫn không trừ turn MCP.');
          }
        } catch (e) {}
      }
      const data = await mcpProviderCall('drivekit-map', await mcpHash(tool + mcpStable(args)), () => mcpMapFetch('/api/route', {
        fromLat: args.fromLat, fromLng: args.fromLng, toLat: args.toLat, toLng: args.toLng, mode: args.mode || 'driving'
      }));
      const route = (data && (data.route || (data.routes && data.routes[0]) || data)) || {};
      const dist = Number(route.distanceKm || route.distance_km || (route.distance ? route.distance / 1000 : 0));
      const mins = Number(route.durationMin || route.duration_min || (route.duration ? route.duration / 60 : route.time ? route.time / 60 : 0));
      if (!dist && !mins) throw mcpFail('no_result', 'Chưa tính được tuyến, lượt này không trừ TC hay turn.', 404);
      const detail = [dist ? dist.toFixed(1) + ' km' : '', mins ? 'khoảng ' + Math.round(mins) + ' phút' : '', route.provider || data.provider || ''].filter(Boolean).join(' · ');
      return mcpItemsResult(tool, 'drivekit-map', [{ id: 'route', title: 'Tuyến ' + (args.mode || 'driving'), detail, lat: Number(args.toLat), lng: Number(args.toLng) }], 'Tuyến dài ' + detail + '. Dẫn đường thường trong app vẫn không trừ turn MCP.');
    }
    if (tool === 'map.nearby' || tool === 'map.ev_charging' || tool === 'map.along_route') {
      let lat = Number(args.lat), lng = Number(args.lng);
      if (tool === 'map.along_route') {
        if (![args.fromLat, args.fromLng, args.toLat, args.toLng].every(v => Number.isFinite(Number(v)))) throw mcpFail('missing_args', 'Cần điểm đầu và điểm cuối để tìm dọc tuyến.');
        lat = (Number(args.fromLat) + Number(args.toLat)) / 2;
        lng = (Number(args.fromLng) + Number(args.toLng)) / 2;
      }
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw mcpFail('missing_args', 'Cần vị trí để tìm quanh đây.');
      const kinds = tool === 'map.ev_charging' ? 'ev,ev_bike,battery_swap' : mcpText(args.kinds || '', 120);
      const geoCategory = tool === 'map.ev_charging' ? MCP_GEO_CATEGORY.ev : MCP_GEO_CATEGORY[String(kinds).split(',')[0].trim().toLowerCase()];
      if (geoCategory) {
        try {
          const geo = await mcpGeoapify(env, 'search_places', { category: geoCategory, lat, lon: lng, radius_meters: Math.round((Number(args.radiusKm) || 5) * 1000), limit: 5, lang: 'vi' });
          const geoItems = mcpGeoItems(geo, 5);
          if (geoItems.length) return mcpItemsResult(tool, 'geoapify-mcp', geoItems, 'Tôi tìm thấy ' + geoItems.length + ' điểm' + (tool === 'map.along_route' ? ' quanh giữa tuyến' : ' gần đây') + '. Gần nhất là ' + geoItems[0].title + '.');
        } catch (e) {}
      }
      const data = await mcpProviderCall('drivekit-map', await mcpHash(tool + lat + ',' + lng + kinds), () =>
        mcpMapFetch('/api/nearby-me', { lat, lon: lng, radius_km: args.radiusKm || 5, kinds }));
      let items = mcpMapItems(data.results || [], 5);
      if (tool === 'map.ev_charging' && !items.length) {
        const found = await mcpMapFetch('/api/search', { q: 'EV charging station', lat, lng, radius: Math.round((Number(args.radiusKm) || 5) * 1000) });
        items = mcpMapItems(mcpFindArray(found, ['results', 'data', 'items'], 0) || [], 5)
          .filter(x => /sạc|charging|charger|vinfast|\bEV\b/i.test(x.title));
      }
      return mcpItemsResult(tool, 'drivekit-map', items, 'Tôi tìm thấy ' + items.length + ' điểm' + (tool === 'map.along_route' ? ' quanh giữa tuyến' : ' gần đây') + '. Gần nhất là ' + (items[0] ? items[0].title : 'chưa có kết quả') + '.');
    }
    if (tool === 'map.traffic') {
      const key = await mcpProviderKey(env, 'tomtom');
      if (!key) throw mcpFail('provider_not_configured', 'Giao thông TomTom chưa bật key MCP Server phía máy chủ, lượt này không trừ TC hay turn.', 503);
      const lat = Number(args.lat), lng = Number(args.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw mcpFail('missing_args', 'Cần vị trí để kiểm tra giao thông.');
      try {
        const raw = await mcpTomTomMcp(env, 'tomtom-get-traffic', { where: { mode: 'nearby', position: [lat, lng], radiusMeters: 3000 }, maxResults: 5 });
        const cur = mcpFindNumber(raw, ['currentSpeed', 'current_speed', 'speed'], 0);
        const free = mcpFindNumber(raw, ['freeFlowSpeed', 'free_flow_speed'], 0);
        const summary = raw && raw.incidentSummary;
        const text = mcpText(typeof raw === 'string' ? raw : (raw && raw.text) || (summary ? 'Có ' + (summary.total || 0) + ' sự cố giao thông trong bán kính 3 km.' : ''), 300);
        if (cur || free) {
          const detail = 'Tốc độ hiện tại ' + Math.round(cur || 0) + ' km/h' + (free ? ', tốc độ thông thoáng ' + Math.round(free) + ' km/h' : '');
          return mcpItemsResult(tool, 'tomtom-mcp', [{ id: 'traffic', title: 'Giao thông quanh vị trí đã chọn', detail, lat, lng }], detail + '.');
        }
        if (text) return mcpItemsResult(tool, 'tomtom-mcp', [{ id: 'traffic', title: 'Giao thông quanh vị trí đã chọn', detail: text.slice(0, 240), lat, lng }], text.slice(0, 300));
      } catch (e) {}
      const data = await mcpProviderCall('tomtom', await mcpHash(tool + lat + ',' + lng), () =>
        mcpFetchJson('https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?point=' + lat + ',' + lng + '&key=' + encodeURIComponent(key), null, 'tomtom'));
      const seg = data && data.flowSegmentData;
      if (!seg) throw mcpFail('no_result', 'Chưa có dữ liệu giao thông tại điểm này, lượt này không trừ TC hay turn.', 404);
      const detail = 'Tốc độ hiện tại ' + seg.currentSpeed + ' km/h, tốc độ thông thoáng ' + seg.freeFlowSpeed + ' km/h';
      return mcpItemsResult(tool, 'tomtom', [{ id: 'traffic', title: 'Giao thông quanh vị trí đã chọn', detail, lat, lng }], detail + '.');
    }
    if (tool === 'map.isochrone') {
      const lat = Number(args.lat), lng = Number(args.lng), minutes = Math.min(120, Math.max(5, Number(args.minutes) || 30));
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw mcpFail('missing_args', 'Cần vị trí để tính vùng đi được.');
      try {
        const capped = Math.min(15, minutes);
        const geo = await mcpGeoapify(env, 'calculate_isoline', { origin: { lat, lon: lng }, type: 'time', ranges: [capped * 60], mode: mcpGeoMode(args.mode), units: 'metric', traffic: 'approximated' });
        const features = geo && Array.isArray(geo.features) ? geo.features : mcpFindArray(geo, ['features'], 0);
        if (features && features.length) {
          const note = minutes > 15 ? ' Gói Geoapify Free tính tối đa 15 phút nên tôi tính 15 phút.' : '';
          return mcpItemsResult(tool, 'geoapify-mcp', [{ id: 'iso', title: 'Vùng đi được trong ' + capped + ' phút', detail: 'Đã tính vùng quanh vị trí đã chọn bằng Geoapify', lat, lng }], 'Tôi đã tính vùng đi được trong khoảng ' + capped + ' phút quanh vị trí đã chọn.' + note);
        }
      } catch (e) {}
      const orsKey = await mcpProviderKey(env, 'ors');
      if (orsKey) {
        const data = await mcpProviderCall('openrouteservice', await mcpHash(tool + lat + ',' + lng + minutes), () =>
          mcpFetchJson('https://api.heigit.org/openrouteservice/v2/isochrones/driving-car', {
            method: 'POST', headers: { Authorization: orsKey, 'Content-Type': 'application/json' },
            body: JSON.stringify({ locations: [[lng, lat]], range: [minutes * 60] })
          }, 'openrouteservice'));
        const feature = data && data.features && data.features[0];
        if (!feature) throw mcpFail('no_result', 'Chưa tính được vùng đi được, lượt này không trừ TC hay turn.', 404);
        return mcpItemsResult(tool, 'openrouteservice', [{ id: 'iso', title: 'Vùng đi được trong ' + minutes + ' phút', detail: 'Đã tính vùng quanh vị trí đã chọn', lat, lng }], 'Tôi đã tính vùng đi được trong khoảng ' + minutes + ' phút quanh vị trí đã chọn.');
      }
      throw mcpFail('provider_not_configured', 'Vùng đi được chưa bật được: cần gắn GEOAPIFY_API_KEY hoặc ORS_API_KEY vào dk-mcp, lượt này không trừ TC hay turn.', 503);
    }
  }
  if (tool.indexOf('calendar.') === 0) {
    if (tool !== 'calendar.list' && !paid) throw mcpFail('plan_required', 'Gói FREE chỉ đọc lịch; tạo hoặc xóa lịch dành cho gói trả phí.', 403);
    if (tool === 'calendar.list') {
      let data;
      try {
        data = await mcpProviderCall('google-calendar', '', () => mcpFetchJson(MCP_MAP_WORKER + '/api/calendar/list', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: auth.uid, idToken, timeMin: args.timeMin, timeMax: args.timeMax, maxResults: Math.min(20, Math.max(1, Number(args.maxResults) || 10)) })
        }, 'google-calendar'));
      } catch (e) {
        if (e && e.code === 'calendar_not_connected') throw e;
        throw mcpFail('provider_error', 'Chưa đọc được Google Calendar lúc này, bạn thử lại sau nhé. Lượt này không trừ TC hay turn.', 502);
      }
      if (!data || data.ok === false) {
        if (data && data.error === 'not_connected') throw mcpFail('calendar_not_connected', 'Bạn chưa kết nối Google Calendar trong DriveKit.', 401);
        throw mcpFail('provider_error', 'Chưa đọc được Google Calendar. Worker lịch có thể chưa cập nhật endpoint đọc.', 502);
      }
      const events = Array.isArray(data.events) ? data.events : [];
      if (!events.length) throw mcpFail('no_result', 'Không thấy sự kiện nào trong khoảng đã hỏi, lượt này không trừ TC hay turn.', 404);
      const items = events.slice(0, 5).map((e, i) => ({
        id: e.id || ('event-' + i), title: mcpText(e.summary || 'Sự kiện', 140),
        detail: mcpText([e.start, e.location].filter(Boolean).join(' · '), 180), actionLabel: 'Xóa sự kiện này'
      }));
      return mcpItemsResult(tool, 'google-calendar', items, 'Bạn có ' + events.length + ' sự kiện sắp tới. Gần nhất là ' + items[0].title + (items[0].detail ? ', ' + items[0].detail : '') + '.');
    }
    if (tool === 'calendar.create') {
      if (!args.summary || !args.start || !args.end) throw mcpFail('missing_args', 'Cần tên sự kiện, giờ bắt đầu và giờ kết thúc.');
      const data = await mcpProviderCall('google-calendar', '', () => mcpFetchJson(MCP_MAP_WORKER + '/api/calendar/save', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: auth.uid, idToken, events: [{ summary: mcpText(args.summary, 200), description: mcpText(args.description || '', 1000), location: mcpText(args.location || '', 200), start: args.start, end: args.end }] })
      }, 'google-calendar'));
      if (!data || !data.created) throw mcpFail(data && data.error === 'not_connected' ? 'calendar_not_connected' : 'provider_error',
        data && data.error === 'not_connected' ? 'Bạn chưa kết nối Google Calendar trong DriveKit.' : 'Chưa tạo được sự kiện lịch.', data && data.error === 'not_connected' ? 401 : 502);
      return mcpItemsResult(tool, 'google-calendar', [{ id: (data.eventIds && data.eventIds[0]) || 'created', title: mcpText(args.summary, 140), detail: mcpText(args.start + ' → ' + args.end, 120) }], 'Đã tạo sự kiện ' + mcpText(args.summary, 100) + ' trên Google Calendar.');
    }
    if (tool === 'calendar.delete') {
      if (!args.eventId) throw mcpFail('missing_args', 'Cần mã sự kiện muốn xóa.');
      const data = await mcpProviderCall('google-calendar', '', () => mcpFetchJson(MCP_MAP_WORKER + '/api/calendar/delete', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: auth.uid, idToken, eventIds: [String(args.eventId)] })
      }, 'google-calendar'));
      if (!data || !data.deleted) throw mcpFail('provider_error', 'Chưa xóa được sự kiện lịch.', 502);
      return mcpItemsResult(tool, 'google-calendar', [{ id: String(args.eventId), title: 'Đã xóa sự kiện', detail: mcpText(args.summary || '', 140) }], 'Đã xóa sự kiện khỏi Google Calendar.');
    }
  }
  throw mcpFail('unknown_tool', 'Tool MCP này chưa được DriveKit cho phép.');
}
async function mcpStatus(env, row, admin, usage) {
  const plan = admin ? 'admin' : (row.plan || 'free');
  const quota = admin ? null : (MCP_TURN_QUOTA[plan] || MCP_TURN_QUOTA.free);
  const keyOf = async provider => Boolean(await mcpProviderKey(env, provider));
  const [geoKey, tomtomKey, liqKey, orsKey, weatherKey, owmKey, langKey, tinyKey, exaKey] = await Promise.all([
    keyOf('geoapify'), keyOf('tomtom'), keyOf('locationiq'), keyOf('ors'),
    keyOf('weatherapi'), keyOf('openweathermap'), keyOf('langsearch'), keyOf('tinyfish'), keyOf('exa')
  ]);
  const neuron = Boolean(env.AI && typeof env.AI.run === 'function');
  return {
    ok: true, plan, turnQuota: quota,
    turnsUsed: admin ? 0 : usage.turns_used,
    turnsLeft: admin ? null : Math.max(0, quota - usage.turns_used),
    periodEnd: row.period_start + TC_PERIOD_MS,
    groups: [
      { id: 'map', label: 'Map', state: (geoKey || tomtomKey || liqKey) ? 'ready' : 'ready-fallback',
        note: 'Tìm địa điểm, địa chỉ, gần đây và giao thông.' + ((geoKey || tomtomKey || liqKey) ? '' : ' Đang dùng backend DriveKit dự phòng.') },
      { id: 'weather', label: 'Thời tiết', state: (weatherKey || owmKey) ? 'ready' : 'ready-fallback',
        note: 'Thời tiết hiện tại và dự báo.' + ((weatherKey || owmKey) ? '' : ' Đang dùng thời tiết DriveKit dự phòng.') },
      { id: 'directions', label: 'Chỉ đường', state: (geoKey || orsKey) ? 'ready' : 'ready-fallback',
        note: 'Tính tuyến và thời gian tới nơi (ETA).' + ((geoKey || orsKey) ? '' : ' Đang dùng tuyến DriveKit dự phòng.') },
      { id: 'search', label: 'Search', state: langKey ? 'ready' : (tinyKey || exaKey) ? 'ready-fallback' : 'setup-needed',
        note: 'LangSearch + lọc LangSearch Rerank + Qwen neuron, TinyFish/Exa dự phòng.'
          + (langKey ? '' : (tinyKey || exaKey) ? ' Chưa có LangSearch key nên đang chạy dự phòng.' : ' Cần gắn key Search phía máy chủ.')
          + (neuron ? ' Qwen neuron đã sẵn sàng.' : ' Chưa có binding AI nên lọc neuron tạm tắt.') },
      { id: 'calendar', label: 'Google Calendar', state: 'oauth', note: 'Đọc lịch cần kết nối Google Calendar; FREE chỉ đọc, gói trả phí tạo/xóa được.' },
      { id: 'flights', label: 'Vé máy bay', state: 'ready', note: 'Kiwi tìm vé và trả link đặt; thanh toán ở nơi bán.' },
      { id: 'hotels', label: 'Khách sạn', state: 'ready', note: 'trivago so giá VND và trả link nơi bán.' },
      { id: 'metro', label: 'Metro Việt Nam', state: 'ready', note: mcpMetroPolicy().freeToday ? 'Hôm nay 1/1/2027 miễn vé Metro số 1 TP.HCM khi quét CCCD/QR miễn phí; mua thường vẫn bị trừ, không hoàn. Hà Nội 2A, 3.1 tính giá dự kiến.' : mcpMetroPolicy().supportActive ? 'TP.HCM tuyến 1, Hà Nội 2A và 3.1; từ 1/1/2027 học sinh phổ thông TP.HCM và nhóm quy định hỗ trợ 100% vé.' : 'TP.HCM tuyến 1, Hà Nội 2A và 3.1 Nhổn–Cầu Giấy; tính ga, giá vé dự kiến rồi hỏi chuyển app nơi bán hoặc mua tại ga.' }
    ],
    tools: MCP_TOOLS
  };
}
/* [v364] D1 TC o tai khoan khac nen Worker MCP goi diem dem noi bo bang ID token cua chinh nguoi dung. */
async function mcpMeterCall(env, body) {
  const r = await fetch(env.MCP_METER_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000)
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data || !data.ok) {
    throw mcpFail((data && data.error) || 'meter_error', (data && data.message) || 'Chưa kiểm tra được TC/turn MCP lúc này.', r.status || 502);
  }
  return data;
}
function mcpTokenUsage(result, query) {
  const summaryCap = Math.max(300, (400 - mcpTokens(query)) * 3);
  result.summaryForAI = mcpText(result.summaryForAI || result.spoken || '', summaryCap);
  result.spoken = mcpText(result.spoken || result.summaryForAI, 450);
  const inputTokens = mcpTokens(query) + mcpTokens(result.summaryForAI);
  const outputTokens = mcpTokens(result.spoken);
  return { inputTokens, outputTokens, totalTokens: inputTokens + outputTokens };
}
async function handleMcpMeter(request, env) {
  let body = {};
  try { body = await request.json(); } catch (e) {}
  const auth = await tcVerifyFirebaseToken(body.idToken);
  if (!auth) return mcpJson({ ok: false, error: 'login_required', message: 'Bạn đăng nhập để dùng MCP nhé.' }, 401);
  const admin = tcIsAdmin(auth);
  let row = admin ? { uid: auth.uid, plan: 'admin', period_start: Date.now(), tc_used: 0, payg_balance: 0 } : await tcGetAccount(env, auth.uid);
  if (!admin) row = await tcSyncPaidPlan(env, row, body.idToken);
  const action = String(body.action || '');
  try {
    if (action === 'status') {
      const usage = admin ? { turns_used: 0 } : await mcpUsageRow(env, auth.uid, row.period_start);
      const quota = admin ? null : (MCP_TURN_QUOTA[row.plan] || MCP_TURN_QUOTA.free);
      return mcpJson({ ok: true, admin, plan: admin ? 'admin' : row.plan, turnQuota: quota, turnsUsed: usage.turns_used,
        turnsLeft: admin ? null : Math.max(0, quota - usage.turns_used), periodEnd: row.period_start + TC_PERIOD_MS,
        tc: admin ? { unlimited: true, role: 'admin', plan: 'admin' } : tcView(row) });
    }
    if (action === 'reserve') {
      const estTokens = Math.min(2000, Math.max(1, Number(body.estTokens) || 550));
      const realCalls = Math.min(3, Math.max(0, Number(body.realCalls) || 0));
      const reservation = await mcpReserve(env, auth, row, admin, estTokens, realCalls);
      return mcpJson({ ok: true, admin, plan: admin ? 'admin' : row.plan, reservationId: reservation ? reservation.id : null,
        turnQuota: admin ? null : (MCP_TURN_QUOTA[row.plan] || MCP_TURN_QUOTA.free) });
    }
    if (action === 'release') {
      if (body.reservationId) await mcpRelease(env, { id: String(body.reservationId) });
      return mcpJson({ ok: true });
    }
    if (action === 'settle') {
      const inputTokens = Math.min(2000, Math.max(1, Number(body.inputTokens) || 1));
      const outputTokens = Math.min(1000, Math.max(1, Number(body.outputTokens) || 1));
      const reservation = body.reservationId ? { id: String(body.reservationId), usage: admin ? { turns_used: 0 } : await mcpUsageRow(env, auth.uid, row.period_start) } : null;
      const result = { summaryForAI: 'x'.repeat(Math.max(3, (inputTokens - 1) * 3)), spoken: 'x'.repeat(outputTokens * 3),
        cache: !!body.cache, shared: !!body.shared, providerCalls: Math.min(3, Math.max(0, Number(body.realCalls) || 0)) };
      const usage = await mcpSettle(env, auth, row, admin, reservation, result, '');
      return mcpJson({ ok: true, usage });
    }
    return mcpJson({ ok: false, error: 'unknown_action', message: 'Hành động đếm MCP không hợp lệ.' }, 400);
  } catch (e) {
    return mcpJson({ ok: false, error: e.code || 'meter_error', message: e.message || 'Chưa đếm được TC/turn MCP.', noMeter: true }, e.status || 502);
  }
}

async function handleMcp(request, env) {
  let body = {};
  try { body = await request.json(); } catch (e) {}
  const auth = await tcVerifyFirebaseToken(body.idToken);
  if (!auth) return mcpJson({ ok: false, error: 'login_required', message: 'Bạn đăng nhập để dùng MCP nhé.' }, 401);
  const admin = tcIsAdmin(auth);
  const remoteMeter = !!env.MCP_METER_URL;
  let row = admin ? { uid: auth.uid, plan: 'admin', period_start: Date.now(), tc_used: 0, payg_balance: 0 }
    : remoteMeter ? { uid: auth.uid, plan: 'free', period_start: Date.now(), tc_used: 0, payg_balance: 0 }
    : await tcGetAccount(env, auth.uid);
  if (!admin && !remoteMeter) row = await tcSyncPaidPlan(env, row, body.idToken);
  if (new URL(request.url).pathname === '/api/mcp/status') {
    if (remoteMeter) {
      try {
        const st = await mcpMeterCall(env, { idToken: body.idToken, action: 'status' });
        row.plan = st.plan; row.period_start = st.periodEnd - TC_PERIOD_MS;
        const out = await mcpStatus(env, row, !!st.admin, { turns_used: st.turnsUsed });
        out.turnsLeft = st.turnsLeft; out.tc = st.tc;
        return mcpJson(out);
      } catch (e) {
        return mcpJson({ ok: false, error: e.code || 'meter_error', message: e.message }, e.status || 502);
      }
    }
    const usage = admin ? { turns_used: 0 } : await mcpUsageRow(env, auth.uid, row.period_start);
    return mcpJson(await mcpStatus(env, row, admin, usage));
  }
  const tool = mcpText(body.tool, 60);
  const args = body.args && typeof body.args === 'object' && !Array.isArray(body.args) ? body.args : {};
  const query = mcpText(body.query || tool, 500);
  if (!MCP_TOOLS.includes(tool)) return mcpJson({ ok: false, error: 'unknown_tool', message: 'Tool MCP này chưa được DriveKit cho phép.' }, 400);
  let reservation = null;
  try {
    const cached = await mcpCacheGet(tool, args);
    let remoteReservationId = null;
    if (remoteMeter) {
      const held = await mcpMeterCall(env, { idToken: body.idToken, action: 'reserve', estTokens: 550, realCalls: cached ? 0 : tool === 'search.web' ? 2 : 1 });
      remoteReservationId = held.reservationId;
      row.plan = held.plan;
      reservation = { remoteId: remoteReservationId };
    } else {
      reservation = await mcpReserve(env, auth, row, admin, 550, cached ? 0 : tool === 'search.web' ? 2 : 1);
    }
    const result = cached || await mcpRunTool(env, auth, row, admin, tool, args, query, body.idToken);
    await mcpCachePut(tool, args, result);
    let usage;
    if (remoteMeter) {
      const counted = mcpTokenUsage(result, query);
      const settled = await mcpMeterCall(env, { idToken: body.idToken, action: 'settle', reservationId: remoteReservationId,
        inputTokens: counted.inputTokens, outputTokens: counted.outputTokens,
        realCalls: result.cache || result.shared ? 0 : Math.max(1, Number(result.providerCalls) || 1),
        cache: !!result.cache, shared: !!result.shared });
      usage = settled.usage;
    } else {
      usage = await mcpSettle(env, auth, row, admin, reservation, result, query);
    }
    reservation = null;
    return mcpJson({
      ok: true, tool, provider: result.provider, items: result.items || [],
      summaryForAI: result.summaryForAI, spoken: result.spoken,
      actions: result.actions || [], askOpen: result.askOpen || '',
      usage, receipt: 'MCP · ' + usage.inputTokens + ' token vào + ' + usage.outputTokens + ' token ra = ' + usage.totalTokens +
        ' · -' + usage.tcCharged + ' TC · -' + usage.turnsCharged + ' turn' +
        (usage.turnsLeft == null ? '' : ' · còn ' + usage.turnsLeft + '/' + usage.turnQuota + ' turn')
    });
  } catch (e) {
    if (reservation && reservation.remoteId) {
      try { await mcpMeterCall(env, { idToken: body.idToken, action: 'release', reservationId: reservation.remoteId }); } catch (e2) {}
    } else {
      await mcpRelease(env, reservation);
    }
    return mcpJson({ ok: false, error: e.code || 'mcp_error', message: e.message || 'MCP chưa chạy được lúc này.', noMeter: true }, e.status || 502);
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const path = new URL(request.url).pathname.replace(/\/{2,}/g, '/');
    if (path === '/internal/mcp-meter' && request.method === 'POST' && !env.MCP_METER_URL) return handleMcpMeter(request, env);
    /* [v370] Trang nhap key mot lan chi mo khi con KEY_SETUP_TOKEN, xoa token la trang bien mat. */
    if (path === '/setup/search-keys' && request.method === 'GET') {
      const token = new URL(request.url).searchParams.get('token') || '';
      if (!env.KEY_SETUP_TOKEN || token !== env.KEY_SETUP_TOKEN) return mcpJson({ ok: false, error: 'not_found' }, 404);
      const html = '<!doctype html><html lang="vi"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gắn key Search DriveKit</title>'
        + '<body style="font-family:system-ui;margin:20px;max-width:560px"><h2>Gắn key Search vào dk-mcp</h2>'
        + '<p>Dán key lấy từ dashboard của từng hãng trên chính điện thoại này. Key đi thẳng vào KV phía máy chủ, không qua chat. Ô nào chưa có key thì để trống.</p>'
        + '<label>LangSearch key<br><input id="langsearch" type="password" autocomplete="off" style="width:100%;padding:10px"></label><br><br>'
        + '<label>TinyFish key mới (acc anh trên 18, không dùng key đã dán trong chat)<br><input id="tinyfish" type="password" autocomplete="off" style="width:100%;padding:10px"></label><br><br>'
        + '<label>Exa key<br><input id="exa" type="password" autocomplete="off" style="width:100%;padding:10px"></label><br><br>'
        + '<button id="save" style="padding:12px 20px;font-size:16px">Lưu key vào server</button><p id="out"></p>'
        + '<script>const token=' + JSON.stringify(token) + ';document.getElementById("save").onclick=async()=>{const out=document.getElementById("out");out.textContent="Đang lưu...";let done=[];for(const p of ["langsearch","tinyfish","exa"]){const v=document.getElementById(p).value.trim();if(!v)continue;const r=await fetch("/internal/store-key",{method:"POST",headers:{"x-setup-token":token,"x-provider":p,"x-api-key":v}});const d=await r.json().catch(()=>({}));done.push(p+": "+(d.ok?"đã lưu":"lỗi "+(d.error||r.status)));document.getElementById(p).value="";}out.textContent=done.length?done.join(" · ")+" — xong, báo lại cho trợ lý để khóa trang này.":"Chưa nhập key nào.";};</script></body></html>';
      return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
    }
    if (path === '/internal/store-key' && request.method === 'POST') {
      if (!env.KEY_SETUP_TOKEN || request.headers.get('x-setup-token') !== env.KEY_SETUP_TOKEN || !env.DK_KV) return mcpJson({ ok: false, error: 'not_found' }, 404);
      const provider = request.headers.get('x-provider');
      const key = provider === 'tomtom' ? request.headers.get('tomtom-api-key') : provider === 'ors' ? request.headers.get('authorization') : ['geoapify', 'locationiq', 'weatherapi', 'openweathermap', 'langsearch', 'tinyfish', 'exa'].includes(provider) ? request.headers.get('x-api-key') : '';
      if (!key || key.length < 16) return mcpJson({ ok: false, error: 'missing_key' }, 400);
      await env.DK_KV.put(provider + '_key', key);
      mcpKeyCache[provider] = key;
      return mcpJson({ ok: true, provider, stored: true });
    }
    if (path === '/internal/verify-key' && request.method === 'POST') {
      if (!env.KEY_SETUP_TOKEN || request.headers.get('x-setup-token') !== env.KEY_SETUP_TOKEN) return mcpJson({ ok: false, error: 'not_found' }, 404);
      const provider = request.headers.get('x-provider');
      try {
        if (provider === 'geoapify') {
          const raw = await mcpGeoapify(env, 'geocode_address', { query: 'Chợ Bến Thành, Quận 1, TP.HCM', country_codes: ['vn'], limit: 1 });
          const items = mcpGeoItems(raw, 1);
          return mcpJson({ ok: items.length > 0, provider, title: items[0] ? items[0].title : null });
        }
        if (provider === 'tomtom') {
          const raw = await mcpTomTomMcp(env, 'tomtom-get-traffic', { where: { mode: 'nearby', position: [10.7725, 106.698], radiusMeters: 3000 }, maxResults: 5 });
          const summary = raw && raw.incidentSummary;
          const text = mcpText(typeof raw === 'string' ? raw : (raw && raw.text) || '', 200);
          return mcpJson({ ok: Boolean(summary || text), provider, incidents: summary ? (summary.total || 0) : null, text: text || null });
        }
      } catch (e) {
        return mcpJson({ ok: false, provider, error: e.code || 'provider_error', status: e.status || 502, message: e.message || '' });
      }
      try {
      if (provider === 'locationiq') {
          const raw = await mcpLocationIq(env, 'search', { q: 'Ben Thanh Market, Ho Chi Minh City, Vietnam', limit: 1 });
          const items = mcpGeoItems(raw, 1);
          return mcpJson({ ok: items.length > 0, provider, title: items[0] ? items[0].title : null });
        }
        if (provider === 'ors') {
          const key = await mcpProviderKey(env, 'ors');
          if (!key) return mcpJson({ ok: false, provider, error: 'provider_not_configured' });
          const data = await mcpFetchJson('https://api.heigit.org/openrouteservice/v2/directions/driving-car', {
            method: 'POST', headers: { Authorization: key, 'Content-Type': 'application/json' },
            body: JSON.stringify({ coordinates: [[106.698, 10.7725], [106.6602, 10.7626]] })
          }, 'openrouteservice');
          const summary = data && data.routes && data.routes[0] && data.routes[0].summary;
          return mcpJson({ ok: Boolean(summary && summary.distance), provider, distanceKm: summary ? Math.round(summary.distance / 100) / 10 : null });
        }
        if (provider === 'weatherapi') {
          const key = await mcpProviderKey(env, 'weatherapi');
          if (!key) return mcpJson({ ok: false, provider, error: 'provider_not_configured' });
          const data = await mcpFetchJson('https://api.weatherapi.com/v1/current.json?key=' + encodeURIComponent(key) + '&q=10.7725,106.698&lang=vi', null, 'weatherapi');
          return mcpJson({ ok: Boolean(data && data.current), provider, tempC: data && data.current ? data.current.temp_c : null, place: data && data.location ? data.location.name : null });
        }
      if (provider === 'openweathermap') {
          const key = await mcpProviderKey(env, 'openweathermap');
          if (!key) return mcpJson({ ok: false, provider, error: 'provider_not_configured' });
          const data = await mcpFetchJson('https://api.openweathermap.org/data/2.5/weather?lat=10.7725&lon=106.698&appid=' + encodeURIComponent(key) + '&units=metric&lang=vi', null, 'openweathermap');
          return mcpJson({ ok: Boolean(data && data.main), provider, tempC: data && data.main ? Math.round(data.main.temp) : null, place: data ? data.name : null });
        }
      } catch (e) {
        return mcpJson({ ok: false, provider, error: e.code || 'provider_error', status: e.status || 502, message: e.message || '' });
      }
      return mcpJson({ ok: false, error: 'bad_provider' }, 400);
    }
    if ((path === '/api/mcp' || path === '/api/mcp/status') && request.method === 'POST') return handleMcp(request, env);
    if (path === '/' || path === '/health') return mcpJson({ ok: true, service: 'dk-mcp' });
    return mcpJson({ ok: false, error: 'not_found' }, 404);
  }
};
