// DriveKit AI router — tries providers in order, falls back on failure.
// Order: 100milionseek -> Gemini -> Groq -> GitHub Models -> Cloudflare Workers AI
// (Cach 2, user chon 2026-12-04: giu thu tu cu, milionseek dung dau de vat
// kiet nha mien phi, nhung timeout chi 20s — cham hon 20s thi fail nhanh
// qua Gemini; moi cau hoi moi deu thu lai tu dau).
// Secrets are bound in Worker settings (never in code).
// Chat history (D1 'historyai', binding CHAT_D1, acc adofminh123):
//   GET  /chat-history?uid=...&limit=50 -> {messages:[{role, content, provider, ts}]}
//   GET  /chat-history?uid=...&conv=<id>&limit=50 -> tin cua 1 doan chat
//   GET  /chat-history?uid=...&conv=__old__ -> tin cu chua co conv (truoc 2026-12-02)
//   GET  /chat-history?uid=...&list=1 -> [{conv, n, first_ts, last_ts, title}]
//   POST /chat-history {uid, conv?, messages:[...]} -> luu batch, giu 100 tin/conv
//   POST /chat-history {uid, conv, messages:[], adoptOld:true} -> gan tin cu (conv NULL) vao conv
//   DELETE /chat-history?uid=... -> xoa het lich su cua uid
//   DELETE /chat-history?uid=...&conv=<id> -> xoa 1 doan chat (conv=__old__ = tin cu)
// POST {messages, max_tokens?, temperature?, exclude?: ['gemini', ...]}
// exclude = skip those providers (frontend gui khi phan loai nhanh, hoac nut
// thu lai bo dan tung nha cung cap).
// Each provider call has its own timeout (see PROVIDERS[].timeout), so a slow
// provider fails over to the next one instead of hanging the whole request.
// Cloudflare account mapping (verified 2026-11-30):
//   WorkerAI_api  -> dcf6991485a8e5b03ab1242268fb8269 (anhminhadof123)
//   WorkerAI_api2 -> 866ade9cf59e603a9811adc3d11a7eda (adofminh123)
// Model notes (verified 2026-12-01):
//   Gemini 2.0-flash is gone; use gemini-2.5-flash.
//   Groq gpt-oss-20b returns empty content; use qwen/qwen3.8-27b.
//   GitHub models.github.ai returns plain "OK"; use Azure inference endpoint.
//   100milionseek is slow (~38s); cap timeout at 20s (Cach 2) so a slow
//   first attempt fails over fast instead of hanging the whole request.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-DK-Internal-Secret',
};

const CF_ACCOUNTS = {
  WorkerAI_api: 'dcf6991485a8e5b03ab1242268fb8269',
  WorkerAI_api2: '866ade9cf59e603a9811adc3d11a7eda',
};

const PROVIDERS = [
  { name: '100milionseek', keys: ['milionseek_api1', 'milionseek_api2'], model: 'deepseek-v4.1-flash-free', timeout: 20000 },
  { name: 'gemini', keys: ['Gemini_api1', 'Gemini_api2', 'Gemini_api3', 'Gemini_api4', 'Gemini_api5', 'Gemini_api6', 'Gemini_api7', 'Gemini_api8', 'Gemini_api9', 'Gemini_api10', 'Gemini_api11'], model: 'gemini-2.5-flash', timeout: 30000 },
  { name: 'groq', keys: ['Groq_api1', 'Groq_api2', 'Groq_api3'], model: 'qwen/qwen3.8-27b', timeout: 30000 },
  // Gate tat mac dinh vi trang thai dich vu chua xac nhan tu nguon chinh thuc.
  { name: 'github', keys: ['Api_AI_github1', 'API_AI_github2', 'API_AI_github3'], model: 'openai/gpt-4o-mini', timeout: 30000, gate: 'github' },
  { name: 'cloudflare', keys: ['WorkerAI_api', 'WorkerAI_api2'], model: '@cf/meta/llama-3.1-8b-instruct', timeout: 30000 },
  // [v263] Mistral La Plateforme (Experiment mien phi, khong can the): ~1 req/giay/model,
  // 500k token/phut, 1 ty token/thang/model. Key them dan: Mistral_api1..6.
  { name: 'mistral', keys: ['Mistral_api1', 'Mistral_api2', 'Mistral_api3', 'Mistral_api4', 'Mistral_api5', 'Mistral_api6'], model: 'mistral-large-latest', timeout: 30000 },
  // [v263] OpenRouter model :free (20 req/phut, 50/ngay; mua 10$ credit len 1000/ngay).
  { name: 'openrouter', keys: ['OpenRouter_api1', 'OpenRouter_api2', 'OpenRouter_api3', 'OpenRouter_api4', 'OpenRouter_api5'], model: 'openrouter/free', timeout: 30000 },
  // Cohere trial chi danh gia, khong thuong mai: mac dinh tat, chi bat bang co xac nhan rieng.
  { name: 'cohere', keys: ['Cohere_api1', 'Cohere_api2', 'Cohere_api3', 'Cohere_api4', 'Cohere_api5'], model: 'command-a-03-2025', timeout: 30000, gate: 'cohere' },
  { name: 'kilo', keys: ['Kilo_api1'], model: 'kilo-auto/free', timeout: 30000, anonymous: true },
  { name: 'zai', keys: ['Zai_api1'], model: 'glm-4.7-flash', timeout: 30000 },
  { name: 'llm7', keys: ['LLM7_api1'], model: 'gpt-oss:20b', timeout: 30000, anonymous: true },
];

function toGeminiBody(messages, maxTokens, temperature) {
  let system = null;
  const contents = [];
  for (const m of messages) {
    if (m.role === 'system') { system = m.content; continue; }
    contents.push({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content || '') }] });
  }
  const body = { contents, generationConfig: { maxOutputTokens: maxTokens, temperature } };
  if (system) body.system_instruction = { parts: [{ text: system }] };
  return body;
}

async function callOpenAICompatible(url, key, model, messages, maxTokens, temperature, timeout) {
  const r = await fetch(url, {
    method: 'POST',
    headers: key ? { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature }),
    signal: AbortSignal.timeout(timeout),
  });
  if (!r.ok) { const ra = r.headers.get('retry-after'); throw new Error('HTTP ' + r.status + (ra ? ' retry-after=' + ra : '')); }
  const j = await r.json();
  const text = j && j.choices && j.choices[0] && j.choices[0].message ? j.choices[0].message.content : null;
  if (!text) throw new Error('empty reply');
  const u = (j && j.usage) || null;
  return { text, usage: u ? { prompt: Number(u.prompt_tokens) || 0, completion: Number(u.completion_tokens) || 0 } : null };
}

async function callProvider(provider, keyName, key, env, messages, maxTokens, temperature, timeoutOverride) {
  const timeout = timeoutOverride || provider.timeout || 30000;
  switch (provider.name) {
    case '100milionseek':
      return callOpenAICompatible('https://100milionseek.top/v1/chat/completions', key, provider.model, messages, maxTokens, temperature, timeout);
    case 'groq':
      return callOpenAICompatible('https://api.groq.com/openai/v1/chat/completions', key, provider.model, messages, maxTokens, temperature, timeout);
    case 'github':
      return callOpenAICompatible('https://models.inference.ai.azure.com/chat/completions', key, provider.model, messages, maxTokens, temperature, timeout);
    case 'mistral':
      return callOpenAICompatible('https://api.mistral.ai/v1/chat/completions', key, provider.model, messages, maxTokens, temperature, timeout);
    case 'openrouter':
      return callOpenAICompatible('https://openrouter.ai/api/v1/chat/completions', key, provider.model, messages, maxTokens, temperature, timeout);
    case 'cohere':
      return callOpenAICompatible('https://api.cohere.ai/compatibility/v1/chat/completions', key, provider.model, messages, maxTokens, temperature, timeout);
    case 'kilo':
      return callOpenAICompatible('https://api.kilo.ai/api/gateway/chat/completions', key, provider.model, messages, maxTokens, temperature, timeout);
    case 'zai':
      return callOpenAICompatible('https://api.z.ai/api/paas/v4/chat/completions', key, provider.model, messages, maxTokens, temperature, timeout);
    case 'llm7':
      return callOpenAICompatible('https://api.llm7.io/v1/chat/completions', key, provider.model, messages, maxTokens, temperature, timeout);
    case 'gemini': {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + provider.model + ':generateContent?key=' + key, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toGeminiBody(messages, maxTokens, temperature)),
        signal: AbortSignal.timeout(timeout),
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const text = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0] ? j.candidates[0].content.parts[0].text : null;
      if (!text) throw new Error('empty reply');
      const um = (j && j.usageMetadata) || null;
      return { text, usage: um ? { prompt: Number(um.promptTokenCount) || 0, completion: Number(um.candidatesTokenCount) || 0 } : null };
    }
    case 'cloudflare': {
      const acct = CF_ACCOUNTS[keyName];
      const r = await fetch('https://api.cloudflare.com/client/v4/accounts/' + acct + '/ai/run/' + provider.model, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, max_tokens: maxTokens }),
        signal: AbortSignal.timeout(timeout),
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const text = j && j.result ? j.result.response : null;
      if (!text) throw new Error('empty reply');
      const cu = (j && j.result && j.result.usage) || null;
      return { text, usage: cu ? { prompt: Number(cu.prompt_tokens) || 0, completion: Number(cu.completion_tokens) || 0 } : null };
    }
    default:
      throw new Error('unknown provider');
  }
}

/* [Chat history D1 2026-12-01] Lich su chat AI dong bo qua cac may, luu theo
   Firebase UID (chuoi ngau nhien, khong doan duoc). Chi luu role/content/
   provider/ts, khong luu email hay ID tai khoan khac. */
let chatTableReady = false;
async function ensureChatTable(env) {
  if (chatTableReady) return true;
  await env.CHAT_D1.prepare(`CREATE TABLE IF NOT EXISTS ai_chat_history (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL, provider TEXT, ts INTEGER NOT NULL)`).run();
  await env.CHAT_D1.prepare(`CREATE INDEX IF NOT EXISTS idx_ai_chat_uid_ts ON ai_chat_history (uid, ts)`).run();
  // [Doan chat 2026-12-02] Them cot conv (id doan chat). Bang cu chua co cot
  // nay nen ALTER 1 lan; cac isolate sau loi "trung cot" se bi bo qua.
  try { await env.CHAT_D1.prepare(`ALTER TABLE ai_chat_history ADD COLUMN conv TEXT`).run(); } catch (e) {}
  try { await env.CHAT_D1.prepare(`CREATE INDEX IF NOT EXISTS idx_ai_chat_uid_conv_ts ON ai_chat_history (uid, conv, ts)`).run(); } catch (e) {}
  chatTableReady = true;
  return true;
}
function chatJson(obj, status) {
  return new Response(JSON.stringify(obj), { status: status || 200, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
async function handleChatHistory(request, env) {
  if (!env.CHAT_D1) return chatJson({ error: 'chat history not configured' }, 500);
  const url = new URL(request.url);
  try { await ensureChatTable(env); } catch (e) { return chatJson({ error: 'db init failed' }, 500); }
  if (request.method === 'GET') {
    const uid = url.searchParams.get('uid') || '';
    const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit')) || 50));
    if (!uid || uid.length > 128) return chatJson({ error: 'missing uid' }, 400);
    // Danh sach cac doan chat (menu Lich su chat): moi conv 1 dong, title = tin
    // user dau tien. Tin cu chua co conv gom lai thanh conv '__old__'.
    if (url.searchParams.get('list') === '1') {
      const res = await env.CHAT_D1.prepare(
        `SELECT COALESCE(conv, '__old__') AS conv, COUNT(*) AS n, MIN(ts) AS first_ts, MAX(ts) AS last_ts, ` +
        `(SELECT content FROM ai_chat_history h2 WHERE h2.uid = ?1 AND COALESCE(h2.conv, '__old__') = COALESCE(h.conv, '__old__') AND h2.role = 'user' ORDER BY h2.ts ASC, h2.id ASC LIMIT 1) AS title ` +
        `FROM ai_chat_history h WHERE h.uid = ?1 GROUP BY COALESCE(conv, '__old__') ORDER BY last_ts DESC LIMIT 20`
      ).bind(uid).all();
      return chatJson({ convs: (res.results || []).map(c => ({ conv: c.conv, n: c.n, first_ts: c.first_ts, last_ts: c.last_ts, title: (typeof c.title === 'string' ? c.title.slice(0, 120) : '') })) });
    }
    const conv = url.searchParams.get('conv') || '';
    let res;
    if (conv === '__old__') {
      res = await env.CHAT_D1.prepare(`SELECT role, content, provider, ts FROM ai_chat_history WHERE uid = ?1 AND conv IS NULL ORDER BY ts DESC, id DESC LIMIT ?2`).bind(uid, limit).all();
    } else if (conv) {
      res = await env.CHAT_D1.prepare(`SELECT role, content, provider, ts FROM ai_chat_history WHERE uid = ?1 AND conv = ?2 ORDER BY ts DESC, id DESC LIMIT ?3`).bind(uid, conv, limit).all();
    } else {
      res = await env.CHAT_D1.prepare(`SELECT role, content, provider, ts FROM ai_chat_history WHERE uid = ?1 ORDER BY ts DESC, id DESC LIMIT ?2`).bind(uid, limit).all();
    }
    return chatJson({ messages: (res.results || []).reverse() });
  }
  if (request.method === 'POST') {
    let body;
    try { body = await request.json(); } catch (e) { return chatJson({ error: 'invalid JSON' }, 400); }
    const uid = String(body.uid || '');
    const conv = (typeof body.conv === 'string' && body.conv.length > 0 && body.conv.length <= 64) ? body.conv : null;
    const msgs = Array.isArray(body.messages) ? body.messages : [];
    if (!uid || uid.length > 128) return chatJson({ error: 'missing uid' }, 400);
    // adoptOld: gan toan bo tin cu chua co conv vao doan chat hien tai (chay 1
    // lan khi app bat dau dung conv, de khong mat lich su cu).
    if (body.adoptOld && conv) {
      await env.CHAT_D1.prepare(`UPDATE ai_chat_history SET conv = ?1 WHERE uid = ?2 AND conv IS NULL`).bind(conv, uid).run();
      if (!msgs.length) return chatJson({ ok: true, adopted: true, saved: 0 });
    }
    if (!msgs.length) return chatJson({ error: 'missing uid/messages' }, 400);
    // [v130] Khong tra 400 khi >100 tin nua — gay vong lap loi vinh vien o
    // app: backlog >100 tin thi moi lan luu deu 400, khong bao gio luu duoc.
    // Chi lay 100 tin moi nhat (Worker cung chi giu 100 tin moi nhat/doan).
    const toSave = msgs.length > 100 ? msgs.slice(-100) : msgs;
    const stmts = toSave
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.length > 0 && m.content.length <= 8000)
      .map(m => env.CHAT_D1.prepare(`INSERT INTO ai_chat_history (uid, role, content, provider, ts, conv) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`).bind(uid, m.role, m.content, (typeof m.provider === 'string' ? m.provider.slice(0, 64) : null), Number(m.ts) || Date.now(), conv));
    if (stmts.length) await env.CHAT_D1.batch(stmts);
    // Giu 100 tin moi nhat cho moi doan chat (truoc day la 100 tin/uid).
    if (conv) {
      await env.CHAT_D1.prepare(`DELETE FROM ai_chat_history WHERE uid = ?1 AND conv = ?2 AND id NOT IN (SELECT id FROM ai_chat_history WHERE uid = ?1 AND conv = ?2 ORDER BY ts DESC, id DESC LIMIT 100)`).bind(uid, conv).run();
    } else {
      await env.CHAT_D1.prepare(`DELETE FROM ai_chat_history WHERE uid = ?1 AND id NOT IN (SELECT id FROM ai_chat_history WHERE uid = ?1 ORDER BY ts DESC, id DESC LIMIT 100)`).bind(uid).run();
    }
    return chatJson({ ok: true, saved: stmts.length });
  }
  if (request.method === 'DELETE') {
    const uid = url.searchParams.get('uid') || '';
    const conv = url.searchParams.get('conv') || '';
    if (!uid || uid.length > 128) return chatJson({ error: 'missing uid' }, 400);
    if (conv === '__old__') {
      await env.CHAT_D1.prepare(`DELETE FROM ai_chat_history WHERE uid = ?1 AND conv IS NULL`).bind(uid).run();
    } else if (conv) {
      await env.CHAT_D1.prepare(`DELETE FROM ai_chat_history WHERE uid = ?1 AND conv = ?2`).bind(uid, conv).run();
    } else {
      await env.CHAT_D1.prepare(`DELETE FROM ai_chat_history WHERE uid = ?1`).bind(uid).run();
    }
    return chatJson({ ok: true });
  }
  return chatJson({ error: 'use GET, POST or DELETE' }, 405);
}

// [v168] Chuoi lon len truoc (truoc khi cat 50): du lieu Overture khong phan biet
// sieu thi that voi tap hoa nho (cung category grocery_store).
const NEARBY_CHAINS = ['lotte','co.opmart','coopmart','big c','mega market','mm mega','aeon','winmart','bach hoa xanh','emart','satra','go!','circle k','gs25','7-eleven','7 eleven','familymart','ministop',"b's mart",'shop&go','highlands','the coffee house','starbucks','phuc long','trung nguyen','pharmacity','long chau','an khang','petrolimex','pvoil'];
function nearbyIsChain(name){
  if(!name) return false;
  let nn = String(name).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d');
  if(nn.indexOf('big city') !== -1) return false;
  return NEARBY_CHAINS.some(c => nn.indexOf(c) !== -1);
}

// NEARBY ME (D1 places) — GET /api/nearby-me?lat=&lon=&radius_km=5&kinds=gas,coffee
// kinds: loai cach nhau dau phay; de trong = tat ca loai trong D1 nay.
// Tra ve {ok:true, results:[{id,name,lat,lon,kind,dist_km}]} sap theo khoang cach, toi da 50.
/* ===== PLACES PACKS: tim dia diem tu goi tinh, thay truy van D1 =====
   Goi nam tren Tigris qua Worker birthday-maps /api/places/.
   Tra ve null khi goi chua san sang hoac chua co loai duoc hoi (de duong lui D1 chay). */
const PLACES_PACK_BASE = 'https://birthday-maps.worldoftankblizt1234.workers.dev/api/places/';
let _placesManifest = null, _placesManifestAt = 0;
const _placesTileCache = new Map();
async function placesPackManifest() {
  if (_placesManifest && Date.now() - _placesManifestAt < 10 * 60 * 1000) return _placesManifest;
  const res = await fetch(PLACES_PACK_BASE + 'manifest.json');
  if (!res.ok) throw new Error('manifest ' + res.status);
  _placesManifest = await res.json();
  _placesManifestAt = Date.now();
  return _placesManifest;
}
async function placesPackTile(key) {
  if (_placesTileCache.has(key)) return _placesTileCache.get(key);
  const p = (async () => {
    const cacheKey = new Request(PLACES_PACK_BASE + key + '.gz');
    try { const hit = await caches.default.match(cacheKey); if (hit) return await hit.json(); } catch (e) {}
    const res = await fetch(PLACES_PACK_BASE + key + '.gz');
    if (!res.ok) return [];
    const text = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).text();
    const rows = [];
    for (const line of text.split('\n')) {
      if (!line) continue;
      const f = line.split('\t');
      if (f.length < 4) continue;
      rows.push({ name: f[0], lat: (+f[1]) / 1e5, lon: (+f[2]) / 1e5, kind: f[3] });
    }
    try { await caches.default.put(cacheKey, new Response(JSON.stringify(rows), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=86400' } })); } catch (e) {}
    return rows;
  })().catch(() => []);
  _placesTileCache.set(key, p);
  return p;
}
async function placesPackNearby(lat, lon, radiusKm, kinds) {
  try {
    const man = await placesPackManifest();
    if (!man || !man.tiles) return null;
    if (kinds.length && man.kinds) { for (const k of kinds) { if (!man.kinds[k]) return null; } }
    const cell = man.cell || 0.25;
    const dLat = radiusKm / 111.0;
    const dLon = radiusKm / (111.0 * Math.cos(lat * Math.PI / 180));
    const keys = [];
    for (let a = Math.floor((lat - dLat) / cell); a <= Math.floor((lat + dLat) / cell); a++) {
      for (let b = Math.floor((lon - dLon) / cell); b <= Math.floor((lon + dLon) / cell); b++) {
        const k = a + '_' + b;
        if (man.tiles[k]) keys.push(k);
      }
    }
    if (!keys.length) return null;
    const kindSet = kinds.length ? new Set(kinds) : null;
    const lists = await Promise.all(keys.map(placesPackTile));
    const R = 6371, toRad = d => d * Math.PI / 180;
    const out = [];
    for (const rows of lists) {
      for (const r of rows) {
        if (kindSet && !kindSet.has(r.kind)) continue;
        const a = Math.sin(toRad(r.lat - lat) / 2) ** 2 + Math.cos(toRad(lat)) * Math.cos(toRad(r.lat)) * Math.sin(toRad(r.lon - lon) / 2) ** 2;
        const d = 2 * R * Math.asin(Math.sqrt(a));
        if (d <= radiusKm) out.push({ id: null, name: r.name, lat: r.lat, lon: r.lon, kind: r.kind, dist_km: Math.round(d * 100) / 100 });
      }
    }
    out.sort((x, y) => ((nearbyIsChain(y.name) ? 1 : 0) - (nearbyIsChain(x.name) ? 1 : 0)) || (x.dist_km - y.dist_km));
    return out.slice(0, 50);
  } catch (e) {
    return null;
  }
}

async function handleNearbyMe(p, env){
  const ok=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{...CORS,'Content-Type':'application/json'}});
  const lat=parseFloat(p.get('lat')), lon=parseFloat(p.get('lon'));
  let radiusKm=parseFloat(p.get('radius_km')||p.get('radius')||'5');
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<-90||lat>90||lon<-180||lon>180) return ok({error:'invalid lat/lon'},400);
  if(!Number.isFinite(radiusKm)||radiusKm<=0||radiusKm>50) radiusKm=5;
  const d1=env.PLACES_D1||env.DRIVEKIT_D1;
  if(!d1) return ok({error:'d1 not configured'},500);
  const dLat=radiusKm/111.0;
  const dLon=radiusKm/(111.0*Math.cos(lat*Math.PI/180));
  const minLat=lat-dLat, maxLat=lat+dLat, minLon=lon-dLon, maxLon=lon+dLon;
  const kinds=(p.get('kinds')||'').split(',').map(s=>s.trim()).filter(Boolean);
  const packRes = await placesPackNearby(lat, lon, radiusKm, kinds);
  if (packRes) return ok({ok:true, results:packRes});
  /* Cache 30 phut theo o toa do lam tron 3 so le (~110m): giam doc D1 lap lai.
     Can index: CREATE INDEX IF NOT EXISTS idx_places_kind_lat_lon ON places(kind, lat, lon);
     CREATE INDEX IF NOT EXISTS idx_places_lat_lon ON places(lat, lon); */
  const cacheKey=new Request(`https://nearby-me.cache/${lat.toFixed(3)},${lon.toFixed(3)},${radiusKm},${kinds.slice().sort().join('.')}`);
  try{ const hit=await caches.default.match(cacheKey); if(hit) return hit; }catch(e){}
  let rows;
  if(kinds.length){
    const ph=kinds.map(()=>'?').join(',');
    rows=(await d1.prepare(`SELECT id, name, lat, lon, kind FROM places WHERE kind IN (${ph}) AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? LIMIT 300`).bind(...kinds, minLat, maxLat, minLon, maxLon).all()).results||[];
  }else{
    rows=(await d1.prepare(`SELECT id, name, lat, lon, kind FROM places WHERE lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? LIMIT 300`).bind(minLat, maxLat, minLon, maxLon).all()).results||[];
  }
  const R=6371, toRad=d=>d*Math.PI/180;
  const out=rows.map(r=>{
    const a=Math.sin(toRad(r.lat-lat)/2)**2+Math.cos(toRad(lat))*Math.cos(toRad(r.lat))*Math.sin(toRad(r.lon-lon)/2)**2;
    return {id:r.id, name:r.name, lat:r.lat, lon:r.lon, kind:r.kind, dist_km:Math.round(2*R*Math.asin(Math.sqrt(a))*100)/100};
  }).filter(r=>r.dist_km<=radiusKm).sort((a,b)=>((nearbyIsChain(b.name)?1:0)-(nearbyIsChain(a.name)?1:0))||(a.dist_km-b.dist_km)).slice(0,50);
  const resp=ok({ok:true, results:out});
  try{ const c=resp.clone(); const h=new Headers(c.headers); h.set('Cache-Control','public, max-age=1800'); await caches.default.put(cacheKey, new Response(c.body,{status:c.status,headers:h})); }catch(e){}
  return resp;
}

/* [v265 TC 2026-12-08, cong thuc v267] TC (AI credit) tru linh hoat theo token:
   token lam tron len moc 50; 300 token = 1 TC, moi +50 token +0,5 TC;
   tru them: >1000 moi 500 doi ra +0,5; >1950 moi 100 doi ra +0,5; >5000 moi 500 doi ra +0,5.
   Han muc: FREE 300, PLUS 500, PREMIUM 1500, CONNECT 1300; goi AI +2000.
   [v278] Uu tien xu ly theo goi: CONNECT hang 1, PREMIUM hang 2, PLUS/FREE thuong.
   Bonus nap PAYG: CONNECT +5 TC, PREMIUM +2 TC cho moi moc du 2500 TC nap vao.
   Token tinh = (prompt - system prompt) + completion; khong co usage thi uoc tinh ky tu/3.
   TC_ENFORCE=false: ghi nhan + bao so du, chua chan khi het (bat khi mo ban). */
const TC_ENFORCE = true; /* [v362] Chan server khi het TC de quota khong bi vuot; lenh local khong qua day, loi provider khong tru. */
/* [v272 Phan quyen] Admin: TC vo han, khong tru, khong chan. User thuong moi ap dung TC. */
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

/* [v362] Worker pay (pay.minhadof1.workers.dev) la nguon su that
   cua goi PLUS/PREMIUM/CONNECT. Hỏi /api/pay/plan bang idToken cua user, cap nhat
   tc_accounts.plan/plan_expires theo tier that. Cache 5 phut trong bo nho isolate.
   Loi mang/pay worker chet thi FAIL OPEN: giu plan dang luu, khong chan AI. */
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
  } catch (e) { /* fail open */ }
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


/* ================= [v279 Khoa POI] Ghi POI qua Worker =================
   Du lieu POI o project rieng account-service-f81f3; app dang nhap bang Auth
   project cu nen Rules POI khong nhan dien duoc user/Admin. Worker kiem tra
   ID token project cu, roi ghi bang tai khoan dich vu cua project POI
   (secret POI_SERVICE_EMAIL / POI_SERVICE_PASSWORD / POI_API_KEY).
   Rules POI: doc cong khai, chi tai khoan dich vu duoc ghi. */
const POI_PROJECT = 'account-service-f81f3';
const POI_FS_BASE = 'https://firestore.googleapis.com/v1/projects/' + POI_PROJECT + '/databases/(default)/documents';
const POI_RTDB_BASE = 'https://account-service-f81f3-default-rtdb.asia-southeast1.firebasedatabase.app';
const POI_FS_COLLECTIONS = new Set(['community_pois', 'rest_stops', 'avoid_zones', 'system_meta', 'reports']);
const POI_RTDB_ROOTS = new Set(['reports', 'avoid_zones', 'communityPois']);
let poiTokenCache = null;
async function poiServiceToken(env) {
  if (poiTokenCache && poiTokenCache.exp > Date.now() + 60000) return poiTokenCache.token;
  if (!env.POI_API_KEY || !env.POI_SERVICE_EMAIL || !env.POI_SERVICE_PASSWORD) return null;
  const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + env.POI_API_KEY, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: env.POI_SERVICE_EMAIL, password: env.POI_SERVICE_PASSWORD, returnSecureToken: true })
  });
  if (!r.ok) return null;
  const j = await r.json();
  if (!j.idToken) return null;
  poiTokenCache = { token: j.idToken, exp: Date.now() + (Number(j.expiresIn) || 3600) * 1000 };
  return j.idToken;
}
function poiFsVal(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(poiFsVal) } };
  if (typeof v === 'object') return { mapValue: { fields: poiFsFields(v) } };
  return { stringValue: String(v) };
}
function poiFsFields(obj) {
  const out = {};
  for (const k of Object.keys(obj || {})) out[k] = poiFsVal(obj[k]);
  return out;
}
async function poiFsCreate(env, collection, data, id) {
  const token = await poiServiceToken(env);
  if (!token) return { ok: false, status: 503, error: 'poi_service_not_configured' };
  const url = POI_FS_BASE + '/' + collection + (id ? '?documentId=' + encodeURIComponent(id) : '');
  const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: poiFsFields(data) }) });
  const j = await r.json().catch(() => null);
  if (!r.ok) return { ok: false, status: 502, error: 'poi_fs_create_failed', detail: r.status };
  return { ok: true, id: String((j && j.name) || '').split('/').pop() };
}
async function poiFsPatch(env, collection, id, data, merge) {
  const token = await poiServiceToken(env);
  if (!token) return { ok: false, status: 503, error: 'poi_service_not_configured' };
  let url = POI_FS_BASE + '/' + collection + '/' + encodeURIComponent(id);
  if (merge) {
    const mask = Object.keys(data || {}).map(k => 'updateMask.fieldPaths=' + encodeURIComponent(k)).join('&');
    if (mask) url += '?' + mask;
  }
  const r = await fetch(url, { method: 'PATCH', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: poiFsFields(data) }) });
  if (!r.ok) return { ok: false, status: 502, error: 'poi_fs_patch_failed', detail: r.status };
  return { ok: true, id };
}
async function poiFsDelete(env, collection, id) {
  const token = await poiServiceToken(env);
  if (!token) return { ok: false, status: 503, error: 'poi_service_not_configured' };
  const r = await fetch(POI_FS_BASE + '/' + collection + '/' + encodeURIComponent(id), { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
  if (!r.ok && r.status !== 404) return { ok: false, status: 502, error: 'poi_fs_delete_failed', detail: r.status };
  return { ok: true, id };
}
function poiRtdbPathOk(path) {
  const parts = String(path || '').split('/').filter(Boolean);
  if (!parts.length || parts.length > 3 || !POI_RTDB_ROOTS.has(parts[0])) return null;
  if (!parts.every(p => /^[A-Za-z0-9_-]{1,160}$/.test(p))) return null;
  return parts.join('/');
}
async function poiRtdbWrite(env, method, path, data) {
  const token = await poiServiceToken(env);
  if (!token) return { ok: false, status: 503, error: 'poi_service_not_configured' };
  // RTDB REST nhan ID token qua tham so ?auth= (Bearer chi cho OAuth2 token,
  // gui ID token bang Bearer bi 401 -> poi_rtdb_failed).
  const r = await fetch(POI_RTDB_BASE + '/' + path + '.json?auth=' + encodeURIComponent(token), { method, headers: { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data) });
  if (!r.ok) return { ok: false, status: 502, error: 'poi_rtdb_failed', detail: r.status };
  return { ok: true, path };
}
function poiIdOk(id) { return typeof id === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(id); }
function poiLatLngOk(d) {
  return d && Number.isFinite(Number(d.lat)) && Number.isFinite(Number(d.lng)) && Math.abs(Number(d.lat)) <= 90 && Math.abs(Number(d.lng)) <= 180;
}
function poiJson(out, status) {
  return new Response(JSON.stringify(out), { status: status || (out.ok ? 200 : 400), headers: { ...CORS, 'Content-Type': 'application/json' } });
}
async function handlePoiWrite(request, env) {
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const auth = await tcVerifyFirebaseToken(b.idToken);
  if (!auth) return poiJson({ ok: false, error: 'login required' }, 401);
  const admin = tcIsAdmin(auth);
  const op = String(b.op || '');
  const data = (b.data && typeof b.data === 'object' && !Array.isArray(b.data)) ? b.data : null;
  if (op === 'create_poi') {
    const collection = String(b.collection || '');
    if (!['community_pois', 'rest_stops'].includes(collection) || !data || !poiLatLngOk(data)) return poiJson({ ok: false, error: 'bad_poi' }, 400);
    const name = String(data.name || '').trim();
    if (name.length < 2 || name.length > 200) return poiJson({ ok: false, error: 'bad_poi_name' }, 400);
    const clean = {
      lat: Number(data.lat), lng: Number(data.lng), name,
      tag: String(data.tag || 'other').slice(0, 50),
      uid: auth.uid,
      authorName: String(data.authorName || (auth.email ? auth.email.split('@')[0] : '')).slice(0, 100),
      timestamp: Number(data.timestamp) || Date.now(), upvotes: 0
    };
    const out = await poiFsCreate(env, collection, clean);
    return poiJson(out.ok ? { ok: true, id: out.id } : out, out.ok ? 200 : out.status);
  }
  if (op === 'create_report') {
    if (!data || !poiLatLngOk(data)) return poiJson({ ok: false, error: 'bad_report' }, 400);
    const now = Date.now();
    const clean = {
      lat: Number(data.lat), lng: Number(data.lng),
      type: String(data.type || 'other').slice(0, 50),
      timestamp: Number(data.timestamp) || now,
      expiresAt: Number(data.expiresAt) || (now + 3600000),
      uid: auth.uid
    };
    // Bao cao bien bao: giu ma + ten bien (sanitize) de app ve lai icon bien.
    if (clean.type === 'traffic_sign') {
      const sc = String(data.sign_code || '').slice(0, 80);
      if (/^[a-z0-9-]+$/.test(sc)) clean.sign_code = sc;
      clean.sign_name = String(data.sign_name || '').slice(0, 120);
    }
    const out = await poiRtdbWrite(env, 'PUT', 'reports/' + now + '_' + auth.uid, clean);
    return poiJson(out.ok ? { ok: true, id: now + '_' + auth.uid } : out, out.ok ? 200 : out.status);
  }
  if (!admin) return poiJson({ ok: false, error: 'admin_only' }, 403);
  if (op === 'admin_create') {
    const collection = String(b.collection || '');
    if (!POI_FS_COLLECTIONS.has(collection) || !data) return poiJson({ ok: false, error: 'bad_admin_create' }, 400);
    const out = await poiFsCreate(env, collection, data, poiIdOk(b.id) ? b.id : undefined);
    if (!out.ok) return poiJson(out, out.status);
    const rtdbRoot = String(b.rtdbRoot || '');
    if (rtdbRoot) {
      if (!POI_RTDB_ROOTS.has(rtdbRoot)) return poiJson({ ok: false, error: 'bad_rtdb_root' }, 400);
      const w = await poiRtdbWrite(env, 'PUT', rtdbRoot + '/' + out.id, data);
      if (!w.ok) return poiJson(w, w.status);
    }
    if (b.versionCollection && POI_FS_COLLECTIONS.has(String(b.versionCollection))) {
      await poiFsPatch(env, 'system_meta', 'version', { [String(b.versionCollection)]: Date.now() }, true);
    }
    return poiJson({ ok: true, id: out.id });
  }
  if (op === 'admin_set') {
    if (!data) return poiJson({ ok: false, error: 'bad_admin_set' }, 400);
    if (b.target === 'rtdb') {
      const path = poiRtdbPathOk(b.path);
      if (!path) return poiJson({ ok: false, error: 'bad_path' }, 400);
      const out = await poiRtdbWrite(env, b.mode === 'update' ? 'PATCH' : 'PUT', path, data);
      return poiJson(out, out.ok ? 200 : out.status);
    }
    const collection = String(b.collection || '');
    if (!POI_FS_COLLECTIONS.has(collection) || !poiIdOk(b.id)) return poiJson({ ok: false, error: 'bad_admin_set' }, 400);
    const out = await poiFsPatch(env, collection, b.id, data, b.merge !== false);
    return poiJson(out, out.ok ? 200 : out.status);
  }
  if (op === 'admin_delete') {
    if (b.target === 'rtdb') {
      const path = poiRtdbPathOk(b.path);
      if (!path) return poiJson({ ok: false, error: 'bad_path' }, 400);
      const out = await poiRtdbWrite(env, 'DELETE', path);
      return poiJson(out, out.ok ? 200 : out.status);
    }
    const collection = String(b.collection || '');
    if (!POI_FS_COLLECTIONS.has(collection) || !poiIdOk(b.id)) return poiJson({ ok: false, error: 'bad_admin_delete' }, 400);
    const out = await poiFsDelete(env, collection, b.id);
    return poiJson(out, out.ok ? 200 : out.status);
  }
  if (op === 'admin_version') {
    const collection = String(b.collection || '');
    if (!POI_FS_COLLECTIONS.has(collection)) return poiJson({ ok: false, error: 'bad_version' }, 400);
    const out = await poiFsPatch(env, 'system_meta', 'version', { [collection]: Date.now() }, true);
    return poiJson(out, out.ok ? 200 : out.status);
  }
  if (op === 'admin_batch') {
    const items = Array.isArray(b.items) ? b.items.slice(0, 200) : [];
    let done = 0, failed = 0;
    for (const it of items) {
      let out;
      if (it && it.target === 'rtdb') {
        const path = poiRtdbPathOk(it.path);
        out = path ? await poiRtdbWrite(env, it.mode === 'update' ? 'PATCH' : 'PUT', path, it.data || {}) : { ok: false };
      } else if (it && POI_FS_COLLECTIONS.has(String(it.collection || '')) && poiIdOk(it.id)) {
        out = await poiFsPatch(env, String(it.collection), it.id, it.data || {}, false);
      } else out = { ok: false };
      if (out.ok) done++; else failed++;
    }
    return poiJson({ ok: failed === 0, done, failed }, failed === 0 ? 200 : 502);
  }
  return poiJson({ ok: false, error: 'bad_op' }, 400);
}

/* ================= [v277 Quan ly user] Admin xoa user: Auth + du lieu lien quan =================
   Xoa: Firebase Auth, Firestore users/{uid} (+ savedPlaces/savedRoutes/savedTrips/history),
   RTDB public_users + thanh vien live_rooms, D1 tc_accounts + ai_chat_history.
   KHONG dung toi POI (project account-service-f81f3) va du lieu canh bao.
   Can secret FIREBASE_SA_JSON (service account JSON cua project drivekit-c88ef). */
const FB_PROJECT = 'drivekit-c88ef';
const FB_RTDB = 'https://drivekit-c88ef-default-rtdb.asia-southeast1.firebasedatabase.app';
let saTokenCache = null;
function pemToArrayBuffer(pem) {
  const b64 = String(pem).replace(/-----BEGIN PRIVATE KEY-----/, '').replace(/-----END PRIVATE KEY-----/, '').replace(/\s/g, '');
  const bin = atob(b64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}
function b64url(data) {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let bin = '';
  bytes.forEach(b => bin += String.fromCharCode(b));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function saAccessToken(env) {
  if (saTokenCache && saTokenCache.exp > Date.now() + 60000) return saTokenCache.token;
  if (!env.FIREBASE_SA_JSON) return null;
  let sa;
  try { sa = JSON.parse(env.FIREBASE_SA_JSON); } catch (e) { return null; }
  if (!sa.client_email || !sa.private_key) return null;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const key = await crypto.subtle.importKey('pkcs8', pemToArrayBuffer(sa.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(header + '.' + claim));
  const jwt = header + '.' + claim + '.' + b64url(sig);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt });
  if (!r.ok) return null;
  const j = await r.json();
  if (!j.access_token) return null;
  saTokenCache = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return j.access_token;
}
async function fbAdminFetch(token, method, url, body) {
  const r = await fetch(url, { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text();
  let j = null; try { j = JSON.parse(txt); } catch (e) {}
  return { status: r.status, ok: r.ok, json: j, text: txt.slice(0, 300) };
}
async function adminListUsers(env) {
  const token = await saAccessToken(env);
  if (!token) return { error: 'sa_not_configured' };
  const users = [];
  let pageToken = '';
  for (let page = 0; page < 5; page++) {
    const url = 'https://identitytoolkit.googleapis.com/v1/projects/' + FB_PROJECT + '/accounts:batchGet?maxResults=200' + (pageToken ? '&nextPageToken=' + encodeURIComponent(pageToken) : '');
    const r = await fbAdminFetch(token, 'GET', url);
    if (!r.ok) return { error: 'auth_list_failed', status: r.status, detail: r.text };
    for (const u of (r.json.users || [])) {
      users.push({ uid: u.localId, email: u.email || '', name: u.displayName || '', createdAt: u.createdAt ? Number(u.createdAt) : null, lastLoginAt: u.lastLoginAt ? Number(u.lastLoginAt) : null, disabled: !!u.disabled, providers: (u.providerUserInfo || []).map(p => p.providerId) });
    }
    pageToken = r.json.nextPageToken || '';
    if (!pageToken) break;
  }
  // Ghep thong tin goi/TC tu D1
  try {
    await tcEnsureTable(env);
    const rows = await env.CHAT_D1.prepare('SELECT uid, plan, tc_used, payg_balance FROM tc_accounts').all();
    const byUid = {};
    for (const row of (rows.results || [])) byUid[row.uid] = row;
    for (const u of users) { const t = byUid[u.uid]; u.plan = t ? t.plan : 'free'; u.tc_used = t ? t.tc_used : 0; u.payg = t ? t.payg_balance : 0; u.role = TC_ADMIN_UIDS.has(u.uid) || (u.email && TC_ADMIN_EMAILS.has(u.email.toLowerCase())) ? 'admin' : 'user'; }
  } catch (e) {}
  users.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return { users };
}
async function adminDeleteUser(env, targetUid) {
  const token = await saAccessToken(env);
  if (!token) return { error: 'sa_not_configured' };
  const steps = {};
  const fsBase = 'https://firestore.googleapis.com/v1/projects/' + FB_PROJECT + '/databases/(default)/documents';
  // 1) Firestore subcollections + user doc
  try {
    let deletedDocs = 0;
    for (const sub of ['savedPlaces', 'savedRoutes', 'savedTrips', 'history']) {
      const list = await fbAdminFetch(token, 'GET', fsBase + '/users/' + targetUid + '/' + sub + '?pageSize=300');
      for (const d of ((list.json && list.json.documents) || [])) {
        const del = await fbAdminFetch(token, 'DELETE', 'https://firestore.googleapis.com/v1/' + d.name);
        if (del.ok) deletedDocs++;
      }
    }
    const delDoc = await fbAdminFetch(token, 'DELETE', fsBase + '/users/' + targetUid);
    steps.firestore = { ok: delDoc.ok || delDoc.status === 404, deletedDocs };
  } catch (e) { steps.firestore = { ok: false, error: String(e && e.message || e) }; }
  // 2) RTDB public_users + live_rooms members
  try {
    const delPub = await fbAdminFetch(token, 'DELETE', FB_RTDB + '/public_users/' + targetUid + '.json');
    let roomsCleaned = 0;
    const rooms = await fbAdminFetch(token, 'GET', FB_RTDB + '/live_rooms.json?shallow=true');
    for (const room of Object.keys((rooms.json && typeof rooms.json === 'object') ? rooms.json : {})) {
      const d = await fbAdminFetch(token, 'DELETE', FB_RTDB + '/live_rooms/' + room + '/members/' + targetUid + '.json');
      if (d.ok) roomsCleaned++;
    }
    steps.rtdb = { ok: delPub.ok, roomsCleaned };
  } catch (e) { steps.rtdb = { ok: false, error: String(e && e.message || e) }; }
  // 3) D1 TC + lich su chat AI
  try {
    await tcEnsureTable(env);
    await env.CHAT_D1.prepare('DELETE FROM tc_accounts WHERE uid = ?1').bind(targetUid).run();
    try { await env.CHAT_D1.prepare('DELETE FROM ai_chat_history WHERE uid = ?1').bind(targetUid).run(); } catch (e) {}
    steps.d1 = { ok: true };
  } catch (e) { steps.d1 = { ok: false, error: String(e && e.message || e) }; }
  // 4) Firebase Auth
  try {
    const del = await fbAdminFetch(token, 'POST', 'https://identitytoolkit.googleapis.com/v1/projects/' + FB_PROJECT + '/accounts:batchDelete', { localIds: [targetUid], force: true });
    steps.auth = { ok: del.ok, status: del.status, detail: del.ok ? undefined : del.text };
  } catch (e) { steps.auth = { ok: false, error: String(e && e.message || e) }; }
  return { steps };
}

async function dkSha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function dkNormSign(s) {
  return String(s || '').trim().toUpperCase().replace(/\s+/g, '').split('*')[0];
}
async function dkReadSignImage(env, imageDataUrl) {
  const data = String(imageDataUrl || '').split(',')[1] || '';
  if (!data) return '';
  for (let i = 1; i <= 11; i++) {
    const key = env['Gemini_api' + i];
    if (!key) continue;
    try {
      const g = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + key, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [
          { text: 'Day la bien bao giao thong Viet Nam nao? Tra loi dung ma bien, vi du P.102, W.201, R.301, hoac NONE neu khong co bien.' },
          { inline_data: { mime_type: 'image/jpeg', data } }
        ] }] })
      });
      if (!g.ok) continue;
      const gj = await g.json().catch(() => null);
      const text = (((gj && gj.candidates && gj.candidates[0] || {}).content || {}).parts || [])
        .map(p => p.text || '').join('').trim();
      if (text) return dkNormSign(text);
    } catch (e) {}
  }
  return '';
}
async function dkSignPointsRoute(request, url, env) {
  const db = env.CHAT_D1;
  if (url.pathname === '/api/sign-reports' && request.method === 'GET') {
    const rows = await db.prepare('SELECT sign, lat, lng, heading, devices FROM sign_confirmed ORDER BY ts DESC LIMIT 2000').all();
    return { handled: true, response: Response.json({ ok: true, signs: rows.results || [] }) };
  }
  if (url.pathname === '/api/sign-reports' && request.method === 'POST') {
    const b = await request.json().catch(() => ({}));
    const auth = b.idToken ? await tcVerifyFirebaseToken(b.idToken) : null;
    const uid = auth && (auth.uid || auth.sub || auth.user_id);
    if (!uid) return { handled: true, response: Response.json({ ok: false, error: 'need_login' }, { status: 401 }) };
    const lat = Number(b.lat), lng = Number(b.lng);
    if (!isFinite(lat) || !isFinite(lng)) return { handled: true, response: Response.json({ ok: false, error: 'bad_gps' }, { status: 400 }) };
    const claim = dkNormSign(b.sign);
    if (!claim || claim === 'NONE') return { handled: true, response: Response.json({ ok: true, sign: null, confirmed: 0 }) };
    const exist = await db.prepare('SELECT id FROM sign_confirmed WHERE sign=? AND ABS(lat-?)<0.00015 AND ABS(lng-?)<0.00015').bind(claim, lat, lng).first();
    if (exist) return { handled: true, response: Response.json({ ok: true, sign: claim, confirmed: 1, already: 1 }) };
    if (!b.image) return { handled: true, response: Response.json({ ok: true, sign: claim, confirmed: 0, need_image: 1 }) };
    const imgHash = await dkSha256Hex(String(b.image));
    const dupImg = await db.prepare('SELECT uid FROM sign_reports WHERE img_hash=? LIMIT 1').bind(imgHash).first();
    if (dupImg && dupImg.uid !== uid) return { handled: true, response: Response.json({ ok: true, sign: claim, confirmed: 0, rejected: 'dup_image' }) };
    const mine = await db.prepare('SELECT id FROM sign_reports WHERE uid=? AND sign=? AND ABS(lat-?)<0.00015 AND ABS(lng-?)<0.00015 AND ts>? LIMIT 1').bind(uid, claim, lat, lng, Date.now() - 30 * 86400000).first();
    if (mine) return { handled: true, response: Response.json({ ok: true, sign: claim, confirmed: 0, already_reported: 1 }) };
    const last = await db.prepare('SELECT lat, lng, ts FROM sign_reports WHERE uid=? ORDER BY ts DESC LIMIT 1').bind(uid).first();
    if (last && Date.now() - last.ts < 3600000) {
      const dKm = Math.hypot((lat - last.lat) * 111, (lng - last.lng) * 111 * Math.cos(lat * Math.PI / 180));
      const hours = Math.max((Date.now() - last.ts) / 3600000, 1 / 3600);
      if (dKm / hours > 160) return { handled: true, response: Response.json({ ok: true, sign: claim, confirmed: 0, rejected: 'gps_jump' }) };
    }
    const read = await dkReadSignImage(env, b.image);
    if (!read || read === 'NONE' || read !== claim) return { handled: true, response: Response.json({ ok: true, sign: claim, confirmed: 0, rejected: 'image_mismatch', read: read || null }) };
    await db.prepare('INSERT INTO sign_reports (device_id, uid, sign, lat, lng, heading, ts, img_hash) VALUES (?,?,?,?,?,?,?,?)').bind(String(b.device_id || ''), uid, claim, lat, lng, Number(b.heading) || 0, Date.now(), imgHash).run();
    const near = await db.prepare('SELECT COUNT(DISTINCT uid) AS n FROM sign_reports WHERE sign=? AND ABS(lat-?)<0.00015 AND ABS(lng-?)<0.00015 AND ts>? AND uid IS NOT NULL').bind(claim, lat, lng, Date.now() - 30 * 86400000).first();
    let confirmed = 0;
    if (near && near.n >= 3) {
      await db.prepare('INSERT INTO sign_confirmed (sign, lat, lng, heading, ts, devices) VALUES (?,?,?,?,?,?)').bind(claim, lat, lng, Number(b.heading) || 0, Date.now(), near.n).run();
      const first3 = await db.prepare('SELECT uid, MIN(ts) AS t FROM sign_reports WHERE sign=? AND ABS(lat-?)<0.00015 AND ABS(lng-?)<0.00015 AND uid IS NOT NULL GROUP BY uid ORDER BY t ASC LIMIT 3').bind(claim, lat, lng).all();
      for (const row of (first3.results || [])) {
        await db.prepare('INSERT INTO points_ledger (device_id, uid, delta, reason, ts) VALUES (?,?,?,?,?)').bind('', row.uid, 1, 'sign_confirmed:' + claim, Date.now()).run();
      }
      confirmed = 1;
    }
    return { handled: true, response: Response.json({ ok: true, sign: claim, devices: near ? near.n : 1, confirmed }) };
  }
  if (url.pathname === '/api/points' && request.method === 'POST') {
    const b = await request.json().catch(() => ({}));
    const auth = b.idToken ? await tcVerifyFirebaseToken(b.idToken) : null;
    const uid = auth && (auth.uid || auth.sub || auth.user_id);
    if (!uid) return { handled: true, response: Response.json({ ok: false, error: 'need_login' }, { status: 401 }) };
    if (b.device_id) {
      const claimed = await db.prepare("SELECT uid FROM points_ledger WHERE device_id=? AND uid IS NOT NULL AND uid<>'' LIMIT 1").bind(String(b.device_id)).first();
      if (!claimed || claimed.uid === uid) {
        await db.prepare("UPDATE points_ledger SET uid=? WHERE device_id=? AND (uid IS NULL OR uid='')").bind(uid, String(b.device_id)).run();
      }
    }
    const row = await db.prepare('SELECT COALESCE(SUM(delta),0) AS p FROM points_ledger WHERE uid=?').bind(uid).first();
    return { handled: true, response: Response.json({ ok: true, points: row ? row.p : 0 }) };
  }
  if (url.pathname === '/api/points/redeem' && request.method === 'POST') {
    const b = await request.json().catch(() => ({}));
    const auth = b.idToken ? await tcVerifyFirebaseToken(b.idToken) : null;
    const uid = auth && (auth.uid || auth.sub || auth.user_id);
    if (!uid) return { handled: true, response: Response.json({ ok: false, error: 'need_login' }, { status: 401 }) };
    const prices = { tc: 1, chat_kb: 1, routing: 1, weather: 1, plus_day: 200, premium_day: 250, connect_day: 280 };
    const price = prices[b.item];
    if (!price) return { handled: true, response: Response.json({ ok: false, error: 'bad_item' }, { status: 400 }) };
    const row = await db.prepare('SELECT COALESCE(SUM(delta),0) AS p FROM points_ledger WHERE uid=?').bind(uid).first();
    const points = row ? row.p : 0;
    if (points < price) return { handled: true, response: Response.json({ ok: false, error: 'not_enough', points }) };
    await db.prepare('INSERT INTO points_ledger (device_id, uid, delta, reason, ts) VALUES (?,?,?,?,?)').bind('', uid, -price, 'redeem:' + b.item, Date.now()).run();
    await db.prepare('INSERT INTO rewards_ledger (device_id, uid, item, ts) VALUES (?,?,?,?)').bind('', uid, b.item, Date.now()).run();
    return { handled: true, response: Response.json({ ok: true, points: points - price }) };
  }
  return { handled: false };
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
  'map.nearby', 'map.along_route', 'map.traffic', 'map.ev_charging', 'map.isochrone'
];
const MCP_CACHE_TTL = { 'flights.search': 900, 'hotels.search': 900, 'hotels.price_trends': 21600, 'weather.current': 600, 'weather.forecast': 1800 };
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
  const summaryCap = Math.max(300, (400 - mcpTokens(query)) * 3);
  result.summaryForAI = mcpText(result.summaryForAI || result.spoken || '', summaryCap);
  result.spoken = mcpText(result.spoken || result.summaryForAI, 450);
  const inputTokens = mcpTokens(query) + mcpTokens(result.summaryForAI);
  const outputTokens = mcpTokens(result.spoken);
  const totalTokens = inputTokens + outputTokens;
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
  const interval = (provider === 'kiwi' || provider === 'trivago') ? 500 : 200;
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
    const err = mcpFail(r.status === 429 ? 'provider_rate_limited' : 'provider_error',
      r.status === 429 ? 'Nhà cung cấp đang giới hạn tốc độ, bạn thử lại sau.' : 'Nhà cung cấp chưa trả dữ liệu lúc này.', r.status === 429 ? 429 : 502);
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
        r.status === 429 ? 'Nhà cung cấp đang giới hạn tốc độ, bạn thử lại sau.' : 'Nhà cung cấp MCP chưa trả dữ liệu lúc này.', r.status === 429 ? 429 : 502);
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
const MCP_METRO_STATIONS = [
  ['Bến Thành', 0, 10.7706, 106.6983, ['ben thanh', 'cho ben thanh']],
  ['Nhà hát Thành phố', 0.6, 10.7767, 106.7030, ['nha hat', 'nha hat thanh pho', 'opera']],
  ['Ba Son', 2.3, 10.7805, 106.7108, ['ba son']],
  ['Công viên Văn Thánh', 3.5, 10.7910, 106.7160, ['van thanh', 'cong vien van thanh']],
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
];
function mcpMetroStation(text) {
  const t = ' ' + mcpNorm(text) + ' ';
  let best = null;
  for (const s of MCP_METRO_STATIONS) {
    for (const a of s[4]) if (t.indexOf(' ' + a + ' ') >= 0 || t.indexOf(a) >= 0) {
      if (!best || a.length > best.alias.length) best = { station: s, alias: a };
    }
  }
  return best ? best.station : null;
}
function mcpMetroFare(km) {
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
function mcpMetroPlan(args, query) {
  const queryStations = [];
  const queryNorm = ' ' + mcpNorm(query) + ' ';
  for (const station of MCP_METRO_STATIONS) {
    let at = -1;
    for (const alias of station[4]) { const hit = queryNorm.indexOf(alias); if (hit >= 0 && (at < 0 || hit < at)) at = hit; }
    if (at >= 0) queryStations.push({ station, at });
  }
  queryStations.sort((a, b) => a.at - b.at);
  const from = mcpMetroStation(args.from || '') || (queryStations[0] && queryStations[0].station) || null;
  const to = mcpMetroStation(args.to || '') || (queryStations.length > 1 ? queryStations[queryStations.length - 1].station : null);
  let nearest = null;
  if (Number.isFinite(Number(args.lat)) && Number.isFinite(Number(args.lng))) {
    nearest = MCP_METRO_STATIONS.map(s => ({ s, d: mcpDistanceKm(Number(args.lat), Number(args.lng), s[2], s[3]) })).sort((a, b) => a.d - b.d)[0];
  }
  const start = from || (nearest ? nearest.s : null);
  const items = [];
  let spoken = '';
  if (start && to && start[0] !== to[0]) {
    const km = Math.abs(to[1] - start[1]);
    const cash = mcpMetroFare(km);
    items.push({ id: 'metro-route', title: start[0] + ' → ' + to[0], detail: 'Khoảng ' + km.toFixed(1) + ' km · vé lượt dự kiến ' + (cash - 1000).toLocaleString('vi-VN') + 'đ không tiền mặt, ' + cash.toLocaleString('vi-VN') + 'đ tiền mặt', lat: start[2], lng: start[3], actionLabel: 'Dẫn đường tới ga' });
    spoken = 'Đi Metro từ ' + start[0] + ' đến ' + to[0] + ' khoảng ' + km.toFixed(1) + ' km. Vé lượt dự kiến ' + (cash - 1000).toLocaleString('vi-VN') + ' đồng không tiền mặt hoặc ' + cash.toLocaleString('vi-VN') + ' đồng tiền mặt. Giá cuối theo cổng soát vé. Bạn muốn chuyển sang app mua vé không?';
  } else if (nearest) {
    items.push({ id: 'metro-nearest', title: 'Ga gần nhất: ' + nearest.s[0], detail: 'Cách khoảng ' + nearest.d.toFixed(1) + ' km đường chim bay · vé lượt 6.000–19.000đ không tiền mặt', lat: nearest.s[2], lng: nearest.s[3], actionLabel: 'Dẫn đường tới ga' });
    spoken = 'Ga Metro gần nhất là ' + nearest.s[0] + ', cách khoảng ' + nearest.d.toFixed(1) + ' km đường chim bay. Bạn muốn chuyển sang app mua vé, hay dẫn đường tới ga?';
  } else {
    items.push({ id: 'metro-line', title: 'Metro số 1 Bến Thành – Suối Tiên', detail: '14 ga · vé lượt 6.000–19.000đ không tiền mặt, 7.000–20.000đ tiền mặt · vé ngày 40.000đ', lat: 10.7706, lng: 106.6983, actionLabel: 'Dẫn đường tới Bến Thành' });
    spoken = 'Metro số 1 có 14 ga từ Bến Thành đến Bến xe Suối Tiên. Vé lượt không tiền mặt từ 6.000 đến 19.000 đồng tùy chặng. Bạn muốn chuyển sang app mua vé không?';
  }
  const play = id => 'https://play.google.com/store/apps/details?id=' + id;
  const intent = id => 'intent://#Intent;package=' + id + ';S.browser_fallback_url=' + encodeURIComponent(play(id)) + ';end';
  return mcpItemsResult('metro.plan', 'drivekit-metro', items, spoken, {
    actions: [
      { id: 'hurc', label: 'Mở HCMC Metro HURC', url: intent('com.fts.metro'), fallbackUrl: play('com.fts.metro') },
      { id: 'vneid', label: 'Mở VNeID', url: intent('com.vnid'), fallbackUrl: play('com.vnid'), hint: 'Vào Dịch vụ giao thông → Metro.' },
      { id: 'momo', label: 'Mở MoMo', url: intent('com.mservice.momotransfer'), fallbackUrl: play('com.mservice.momotransfer') },
      { id: 'station', label: 'Mua tại ga', lat: items[0].lat, lng: items[0].lng }
    ],
    askOpen: 'Bạn có muốn chuyển sang app mua vé Metro không? DriveKit chưa bán QR vé trong app.'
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
async function mcpRunTool(env, auth, row, admin, tool, args, query, idToken) {
  const paid = admin || ['plus', 'premium', 'connect'].includes(row.plan);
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
    if (env.WEATHERAPI_KEY) {
      const endpoint = tool === 'weather.forecast' ? 'forecast.json' : 'current.json';
      const data = await mcpProviderCall('weatherapi', await mcpHash(tool + lat + ',' + lng + ',' + days), () =>
        mcpFetchJson('https://api.weatherapi.com/v1/' + endpoint + '?key=' + encodeURIComponent(env.WEATHERAPI_KEY) + '&q=' + lat + ',' + lng + '&days=' + days + '&lang=vi', null, 'weatherapi'));
      const cur = data.current || {};
      const place = (data.location && data.location.name) || args.query || 'vị trí đã chọn';
      const detail = [cur.temp_c != null ? cur.temp_c + '°C' : '', cur.condition && cur.condition.text, cur.humidity != null ? 'ẩm ' + cur.humidity + '%' : '', cur.wind_kph != null ? 'gió ' + cur.wind_kph + ' km/h' : ''].filter(Boolean).join(' · ');
      return mcpItemsResult(tool, 'weatherapi', [{ id: 'weather', title: 'Thời tiết ' + place, detail }], 'Thời tiết ' + place + ': ' + detail + '.');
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
      const data = await mcpProviderCall('drivekit-map', await mcpHash(tool + mcpStable(args)), () =>
        mcpMapFetch('/api/search', { q: args.query, lat: args.lat, lng: args.lng, radius: args.radius }));
      const rows = mcpFindArray(data, ['results', 'data', 'items', 'places'], 0) || (data && data.lat != null ? [data] : []);
      const items = mcpMapItems(rows, tool === 'map.geocode' ? 1 : 5);
      return mcpItemsResult(tool, 'drivekit-map', items, 'Tôi tìm thấy ' + items.length + ' địa điểm. Kết quả đầu tiên là ' + (items[0] ? items[0].title : 'chưa có kết quả') + '.');
    }
    if (tool === 'map.reverse_geocode') {
      const data = await mcpProviderCall('drivekit-map', await mcpHash(tool + mcpStable(args)), () => mcpMapFetch('/api/geocode', { lat: args.lat, lng: args.lng }));
      const name = mcpText(data && (data.address || data.name || data.display_name || data.result), 220);
      if (!name) throw mcpFail('no_result', 'Chưa đổi được tọa độ thành địa chỉ, lượt này không trừ TC hay turn.', 404);
      return mcpItemsResult(tool, 'drivekit-map', [{ id: 'reverse', title: name, detail: args.lat + ', ' + args.lng, lat: Number(args.lat), lng: Number(args.lng) }], 'Địa chỉ gần tọa độ đó là ' + name + '.');
    }
    if (tool === 'map.route') {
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
      const key = env.TOMTOM_MCP_KEY || env.TOMTOM_KEY;
      if (!key) throw mcpFail('provider_not_configured', 'Giao thông TomTom chưa bật key MCP Server phía máy chủ, lượt này không trừ TC hay turn.', 503);
      const lat = Number(args.lat), lng = Number(args.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw mcpFail('missing_args', 'Cần vị trí để kiểm tra giao thông.');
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
      if (env.ORS_API_KEY) {
        const data = await mcpProviderCall('openrouteservice', await mcpHash(tool + lat + ',' + lng + minutes), () =>
          mcpFetchJson('https://api.openrouteservice.org/v2/isochrones/driving-car', {
            method: 'POST', headers: { Authorization: env.ORS_API_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({ locations: [[lng, lat]], range: [minutes * 60] })
          }, 'openrouteservice'));
        const feature = data && data.features && data.features[0];
        if (!feature) throw mcpFail('no_result', 'Chưa tính được vùng đi được, lượt này không trừ TC hay turn.', 404);
        return mcpItemsResult(tool, 'openrouteservice', [{ id: 'iso', title: 'Vùng đi được trong ' + minutes + ' phút', detail: 'Đã tính vùng quanh vị trí đã chọn', lat, lng }], 'Tôi đã tính vùng đi được trong khoảng ' + minutes + ' phút quanh vị trí đã chọn.');
      }
      throw mcpFail('provider_not_configured', 'Isochrone chưa có key OpenRouteService hoặc Geoapify phía máy chủ, lượt này không trừ TC hay turn.', 503);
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
        throw mcpFail('provider_error', 'Chưa đọc được Google Calendar. Worker lịch có thể chưa cập nhật endpoint đọc, lượt này không trừ TC hay turn.', 502);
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
function mcpStatus(env, row, admin, usage) {
  const plan = admin ? 'admin' : (row.plan || 'free');
  const quota = admin ? null : (MCP_TURN_QUOTA[plan] || MCP_TURN_QUOTA.free);
  return {
    ok: true, plan, turnQuota: quota,
    turnsUsed: admin ? 0 : usage.turns_used,
    turnsLeft: admin ? null : Math.max(0, quota - usage.turns_used),
    periodEnd: row.period_start + TC_PERIOD_MS,
    groups: [
      { id: 'calendar', label: 'Lịch', state: 'oauth', note: 'Đọc lịch cần kết nối Google Calendar; FREE chỉ đọc.' },
      { id: 'flights', label: 'Vé máy bay', state: 'ready', note: 'Kiwi tìm vé và trả link đặt.' },
      { id: 'hotels', label: 'Khách sạn', state: 'ready', note: 'trivago so giá và trả link nơi bán.' },
      { id: 'weather', label: 'Thời tiết', state: env.WEATHERAPI_KEY ? 'ready' : 'ready-fallback', note: env.WEATHERAPI_KEY ? 'WeatherAPI.' : 'Đang dùng OpenWeather qua DriveKit; chưa gắn WeatherAPI key.' },
      { id: 'map', label: 'Bản đồ & giao thông', state: 'ready', note: 'DriveKit Map MCP gộp tìm kiếm, tuyến, gần đây và EV; traffic/isochrone bật khi có key phía máy chủ.' },
      { id: 'metro', label: 'Metro TP.HCM', state: 'ready', note: 'Tính ga/giá dự kiến rồi hỏi chuyển app mua vé.' }
    ],
    tools: MCP_TOOLS
  };
}
async function handleMcp(request, env) {
  let body = {};
  try { body = await request.json(); } catch (e) {}
  const auth = await tcVerifyFirebaseToken(body.idToken);
  if (!auth) return mcpJson({ ok: false, error: 'login_required', message: 'Bạn đăng nhập để dùng MCP nhé.' }, 401);
  const admin = tcIsAdmin(auth);
  let row = admin ? { uid: auth.uid, plan: 'admin', period_start: Date.now(), tc_used: 0, payg_balance: 0 } : await tcGetAccount(env, auth.uid);
  if (!admin && typeof tcSyncPaidPlan === 'function') row = await tcSyncPaidPlan(env, row, body.idToken);
  if (new URL(request.url).pathname === '/api/mcp/status') {
    const usage = admin ? { turns_used: 0 } : await mcpUsageRow(env, auth.uid, row.period_start);
    return mcpJson(mcpStatus(env, row, admin, usage));
  }
  const tool = mcpText(body.tool, 60);
  const args = body.args && typeof body.args === 'object' && !Array.isArray(body.args) ? body.args : {};
  const query = mcpText(body.query || tool, 500);
  if (!MCP_TOOLS.includes(tool)) return mcpJson({ ok: false, error: 'unknown_tool', message: 'Tool MCP này chưa được DriveKit cho phép.' }, 400);
  let reservation = null;
  try {
    const cached = await mcpCacheGet(tool, args);
    reservation = await mcpReserve(env, auth, row, admin, 550, cached ? 0 : 1);
    const result = cached || await mcpRunTool(env, auth, row, admin, tool, args, query, body.idToken);
    await mcpCachePut(tool, args, result);
    const usage = await mcpSettle(env, auth, row, admin, reservation, result, query);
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
    await mcpRelease(env, reservation);
    return mcpJson({ ok: false, error: e.code || 'mcp_error', message: e.message || 'MCP chưa chạy được lúc này.', noMeter: true }, e.status || 502);
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }
    const _path = new URL(request.url).pathname.replace(/\/{2,}/g, '/');
    const _dk = await dkSignPointsRoute(request, new URL(request.url), env);
    if (_dk.handled) return _dk.response;
    if ((_path === '/api/mcp' || _path === '/api/mcp/status') && request.method === 'POST') return handleMcp(request, env);
    // sign-reports: POST/GET /api/sign-reports
    if (_path === '/api/sign-reports' && (request.method === 'GET' || request.method === 'POST')) {
      const _srH = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' };
      try {
        if (request.method === 'GET') {
          const _srR = await env.CHAT_D1.prepare('SELECT id, sign, lat, lng, heading, ts, devices FROM sign_confirmed ORDER BY id DESC LIMIT 2000').all();
          return new Response(JSON.stringify({ ok: true, signs: _srR.results || [] }), { headers: _srH });
        }
        const _srB = await request.json().catch(() => ({}));
        const _srDevice = String(_srB.device_id || '');
        const _srLat = Number(_srB.lat);
        const _srLng = Number(_srB.lng);
        const _srHeading = _srB.heading == null ? null : Number(_srB.heading);
        const _srTs = Number(_srB.ts) || Date.now();
        let _srSign = _srB.sign ? String(_srB.sign).trim() : '';
        if (!_srSign && _srB.image) {
          let _srImg = String(_srB.image);
          let _srMime = 'image/jpeg';
          const _srComma = _srImg.indexOf(',');
          if (_srImg.indexOf('data:') === 0 && _srComma > 0) { const _srMeta = _srImg.slice(5, _srComma); _srMime = _srMeta.split(';')[0] || _srMime; _srImg = _srImg.slice(_srComma + 1); }
          const _srKeys = [env.Gemini_api1, env.Gemini_api2, env.Gemini_api3, env.Gemini_api4, env.Gemini_api5, env.Gemini_api6, env.Gemini_api7, env.Gemini_api8, env.Gemini_api9, env.Gemini_api10, env.Gemini_api11].filter(Boolean);
          let _srText = '';
          for (const _srKey of _srKeys) {
            try {
              const _srResp = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(_srKey), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: 'Look at this road image. If a Vietnamese traffic sign is visible, reply with only its Vietnamese sign code, for example P.103, W.201 or R.301. If no traffic sign is visible, reply with only NONE.' }, { inline_data: { mime_type: _srMime, data: _srImg } }] }], generationConfig: { temperature: 0 } }) });
              const _srData = await _srResp.json().catch(() => null);
              const _srParts = _srData && _srData.candidates && _srData.candidates[0] && _srData.candidates[0].content ? _srData.candidates[0].content.parts : null;
              _srText = _srParts ? _srParts.map((p) => p.text || '').join(' ') : '';
              if (_srResp.ok && _srText.trim()) break;
            } catch (_srErr) { _srText = ''; }
          }
          _srSign = _srText.trim().split(' ')[0].replace(/[^A-Za-z0-9._-]/g, '');
        }
        _srSign = _srSign.toUpperCase();
        if (!_srSign || _srSign === 'NONE') return new Response(JSON.stringify({ ok: true, sign: null, confirmed: 0 }), { headers: _srH });
        await env.CHAT_D1.prepare('INSERT INTO sign_reports (device_id, sign, lat, lng, heading, ts) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(_srDevice, _srSign, _srLat, _srLng, _srHeading, _srTs).run();
        const _srSince = _srTs > 100000000000 ? _srTs - 2592000000 : _srTs - 2592000;
        const _srCount = await env.CHAT_D1.prepare('SELECT COUNT(DISTINCT device_id) AS devices FROM sign_reports WHERE sign = ?1 AND ABS(lat - ?2) <= 0.00015 AND ABS(lng - ?3) <= 0.00015 AND ts >= ?4').bind(_srSign, _srLat, _srLng, _srSince).first();
        const _srDevices = _srCount ? Number(_srCount.devices) || 0 : 0;
        let _srConfirmed = 0;
        if (_srDevices >= 3) {
          const _srExist = await env.CHAT_D1.prepare('SELECT id FROM sign_confirmed WHERE sign = ?1 AND ABS(lat - ?2) <= 0.00015 AND ABS(lng - ?3) <= 0.00015 LIMIT 1').bind(_srSign, _srLat, _srLng).first();
          if (!_srExist) { await env.CHAT_D1.prepare('INSERT INTO sign_confirmed (sign, lat, lng, heading, ts, devices) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(_srSign, _srLat, _srLng, _srHeading, _srTs, _srDevices).run(); try { const _ptFirst = await env.CHAT_D1.prepare('SELECT device_id, MIN(ts) AS first_ts FROM sign_reports WHERE sign = ?1 AND ABS(lat - ?2) <= 0.00015 AND ABS(lng - ?3) <= 0.00015 AND ts >= ?4 AND device_id IS NOT NULL AND LENGTH(device_id) > 0 GROUP BY device_id ORDER BY first_ts ASC LIMIT 3').bind(_srSign,_srLat,_srLng,_srSince).all(); for (const _ptR of ((_ptFirst && _ptFirst.results) || [])) { if (_ptR && _ptR.device_id) await env.CHAT_D1.prepare("INSERT INTO points_ledger (device_id, delta, reason, ts) VALUES (?, 1, 'sign_confirmed', ?)").bind(_ptR.device_id,Math.floor(Date.now() / 1000)).run(); } } catch (_ptAwardE) {} }
          _srConfirmed = 1;
        }
        return new Response(JSON.stringify({ ok: true, sign: _srSign, devices: _srDevices, confirmed: _srConfirmed }), { headers: _srH });
      } catch (_srE) {
        return new Response(JSON.stringify({ ok: false, error: String((_srE && _srE.message) || _srE) }), { status: 500, headers: _srH });
      }
    } if (_path === '/api/points' && request.method === 'GET') { try { const _ptDevice = new URL(request.url).searchParams.get('device_id') || ''; const _ptRow = await env.CHAT_D1.prepare('SELECT COALESCE(SUM(delta),0) AS points FROM points_ledger WHERE device_id = ?').bind(_ptDevice).first(); return new Response(JSON.stringify({ok:true,points:Number((_ptRow && _ptRow.points) || 0)}),{headers:{...CORS,'Content-Type':'application/json'}}); } catch (_ptE) { return new Response(JSON.stringify({ok:false,error:String((_ptE && _ptE.message) || _ptE)}),{status:500,headers:{...CORS,'Content-Type':'application/json'}}); } } if (_path === '/api/points/redeem' && request.method === 'POST') { try { const _rdB = await request.json().catch(() => ({})); const _rdDevice = String(_rdB.device_id || ''); const _rdItem = String(_rdB.item || ''); const _rdPrices = {tc:1,chat_kb:1,routing:1,weather:1,plus_day:200,premium_day:250,connect_day:280}; const _rdPrice = _rdPrices[_rdItem]; if (!_rdDevice || _rdPrice === undefined) return new Response(JSON.stringify({ok:false,error:'invalid'}),{status:400,headers:{...CORS,'Content-Type':'application/json'}}); const _rdRow = await env.CHAT_D1.prepare('SELECT COALESCE(SUM(delta),0) AS points FROM points_ledger WHERE device_id = ?').bind(_rdDevice).first(); const _rdPoints = Number((_rdRow && _rdRow.points) || 0); if (_rdPoints < _rdPrice) return new Response(JSON.stringify({ok:false,error:'not_enough'}),{headers:{...CORS,'Content-Type':'application/json'}}); const _rdTs = Math.floor(Date.now() / 1000); const _rdIns = await env.CHAT_D1.prepare('INSERT INTO points_ledger (device_id, delta, reason, ts) SELECT ?, ?, ?, ? WHERE (SELECT COALESCE(SUM(delta),0) FROM points_ledger WHERE device_id = ?) >= ?').bind(_rdDevice,-_rdPrice,'redeem:' + _rdItem,_rdTs,_rdDevice,_rdPrice).run(); if (!_rdIns || !_rdIns.meta || !_rdIns.meta.changes) return new Response(JSON.stringify({ok:false,error:'not_enough'}),{headers:{...CORS,'Content-Type':'application/json'}}); await env.CHAT_D1.prepare('INSERT INTO rewards_ledger (device_id, item, ts) VALUES (?, ?, ?)').bind(_rdDevice,_rdItem,_rdTs).run(); const _rdAfter = await env.CHAT_D1.prepare('SELECT COALESCE(SUM(delta),0) AS points FROM points_ledger WHERE device_id = ?').bind(_rdDevice).first(); return new Response(JSON.stringify({ok:true,points:Number((_rdAfter && _rdAfter.points) || 0)}),{headers:{...CORS,'Content-Type':'application/json'}}); } catch (_rdE) { return new Response(JSON.stringify({ok:false,error:String((_rdE && _rdE.message) || _rdE)}),{status:500,headers:{...CORS,'Content-Type':'application/json'}}); } }
    if (_path === '/api/ai-stream' && request.method === 'POST') {
      const body = await request.json();
      const tcAuth = body.idToken ? await tcVerifyFirebaseToken(body.idToken) : null;
      if (!tcAuth || !tcAuth.uid) return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } });
      if (!tcIsAdmin(tcAuth)) {
        const tcRow = await tcSyncPaidPlan(env, await tcGetAccount(env, tcAuth.uid), body.idToken);
        const tcV = tcView(tcRow);
        if (TC_ENFORCE && tcV.monthly_left + tcV.payg_left <= 0) return new Response(JSON.stringify({ error: 'tc_insufficient', tc: tcV }), { status: 402, headers: { ...CORS, 'Content-Type': 'application/json' } });
        await tcDeduct(env, tcRow, tcCostFromTokens(tcTokensFor(body.messages || [], '')));
      }
      const upstream = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=' + env.Gemini_api1,
        { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: (body.messages || []).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })) }) }
      );
      return new Response(upstream.body, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' } });
    }
    if (_path === '/chat-history') {
      return handleChatHistory(request, env);
    }
    if (_path === '/tc-balance' && request.method === 'POST') {
      let b = {};
      try { b = await request.json(); } catch (e) {}
      const auth = await tcVerifyFirebaseToken(b.idToken);
      if (!auth) return new Response(JSON.stringify({ error: 'login required' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } });
      if (tcIsAdmin(auth)) return new Response(JSON.stringify({ ok: true, tc: { unlimited: true, role: 'admin', plan: 'admin', monthly_left: null, payg_left: null, priority: 1 } }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
      const row = await tcSyncPaidPlan(env, await tcGetAccount(env, auth.uid), b.idToken);
      return new Response(JSON.stringify({ ok: true, tc: tcView(row) }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    if (_path === '/tc-topup' && request.method === 'POST') {
      // Cong TC PAYG tu he thong thanh toan. Chi goi noi bo bang secret rieng;
      // chua set TC_INTERNAL_SECRET thi khoa (503), khong mo cong cong.
      if (!env.TC_INTERNAL_SECRET) return new Response(JSON.stringify({ error: 'topup_not_configured' }), { status: 503, headers: { ...CORS, 'Content-Type': 'application/json' } });
      if (request.headers.get('x-dk-internal-secret') !== env.TC_INTERNAL_SECRET) return new Response(JSON.stringify({ error: 'forbidden' }), { status: 403, headers: { ...CORS, 'Content-Type': 'application/json' } });
      let b = {};
      try { b = await request.json(); } catch (e) {}
      const uid = String(b.uid || '');
      const tcAmount = Math.floor(Number(b.tc) || 0);
      if (!uid || uid.length > 128 || tcAmount <= 0 || tcAmount > 1000000) return new Response(JSON.stringify({ error: 'bad_topup' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
      const row = await tcGetAccount(env, uid);
      const bonus = paygBonusFor(row.plan, tcAmount);
      row.payg_balance += tcAmount + bonus;
      await env.CHAT_D1.prepare(`UPDATE tc_accounts SET payg_balance = ?1, updated_at = ?2 WHERE uid = ?3`).bind(row.payg_balance, Date.now(), uid).run();
      return new Response(JSON.stringify({ ok: true, credited: tcAmount, bonus, tc: tcView(row) }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    if ((_path === '/admin/users/list' || _path === '/admin/users/delete') && request.method === 'POST') {
      let b = {};
      try { b = await request.json(); } catch (e) {}
      const auth = await tcVerifyFirebaseToken(b.idToken);
      if (!auth || !tcIsAdmin(auth)) return new Response(JSON.stringify({ error: 'admin_only' }), { status: 403, headers: { ...CORS, 'Content-Type': 'application/json' } });
      if (_path === '/admin/users/list') {
        const out = await adminListUsers(env);
        return new Response(JSON.stringify(out.error ? { ok: false, ...out } : { ok: true, users: out.users }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
      }
      const targetUid = String(b.uid || '');
      if (!targetUid) return new Response(JSON.stringify({ ok: false, error: 'missing_uid' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
      if (targetUid === auth.uid || TC_ADMIN_UIDS.has(targetUid)) return new Response(JSON.stringify({ ok: false, error: 'cannot_delete_admin' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
      const out = await adminDeleteUser(env, targetUid);
      return new Response(JSON.stringify(out.error ? { ok: false, ...out } : { ok: true, steps: out.steps }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    if (_path === '/poi/write' && request.method === 'POST') {
      return handlePoiWrite(request, env);
    }
    if (_path === '/api/nearby-me' && request.method === 'GET') {
      return handleNearbyMe(new URL(request.url).searchParams, env);
    }
    if (request.method === 'GET') {
      return new Response(JSON.stringify({ ok: true, service: 'drivekit-ai-router', providers: PROVIDERS.map(p => p.name + ':' + p.keys.length + ' keys') }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'use POST' }), { status: 405, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return new Response(JSON.stringify({ error: 'invalid JSON' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const messages = body.messages || (body.prompt ? [{ role: 'user', content: body.prompt }] : null);
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return new Response(JSON.stringify({ error: 'missing messages (or prompt)' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const maxTokens = body.max_tokens || 1000;
    const temperature = body.temperature !== undefined ? body.temperature : 0.7;
    const exclude = Array.isArray(body.exclude) ? body.exclude.filter(x => typeof x === 'string') : [];
    // [v261] Thu tu nha cung cap theo loai viec (feature tu app gui):
    // - plan/advanced/route (viec nang, can chat luong): Gemini truoc.
    // - qa/places (hoi nhanh): Gemini truoc (Groq cat quota mien phi tu 14/12/2026:
    //   con 100 luot/ngay/to chuc, TPM 8k rat nho so voi prompt cua minh).
    // - khong co feature: giu Cach 2 (milionseek dau) nhu cu.
    const FEATURE_ORDER = {
      plan: ['gemini', 'mistral', 'zai', 'groq', 'github', 'kilo', 'openrouter', 'llm7', 'cloudflare', 'cohere', '100milionseek'],
      advanced: ['gemini', 'mistral', 'zai', 'groq', 'github', 'kilo', 'openrouter', 'llm7', 'cloudflare', 'cohere', '100milionseek'],
      route: ['gemini', 'mistral', 'groq', 'zai', 'github', 'kilo', 'openrouter', 'llm7', 'cloudflare', 'cohere', '100milionseek'],
      qa: ['gemini', 'mistral', 'groq', 'zai', 'github', 'kilo', 'openrouter', 'llm7', 'cloudflare', 'cohere', '100milionseek'],
      places: ['gemini', 'mistral', 'groq', 'zai', 'github', 'kilo', 'openrouter', 'llm7', 'cloudflare', 'cohere', '100milionseek']
    };
    const feature = typeof body.feature === 'string' ? body.feature : '';
    // [v265 TC] Xac thuc user + kiem tra so du truoc khi goi AI (internal = goi noi bo, khong tru TC)
    const tcInternal = body.internal === true;
    let tcRow = null;
    let tcAdmin = false;
    let reqPlan = 'free';
    let reqPriority = 3;
    if (!tcInternal && body.idToken) {
      const auth = await tcVerifyFirebaseToken(body.idToken);
      if (auth && tcIsAdmin(auth)) tcAdmin = true;
      if (auth && !tcAdmin) {
        try { tcRow = await tcSyncPaidPlan(env, await tcGetAccount(env, auth.uid), body.idToken); } catch (e) { tcRow = null; }
        if (tcRow) { reqPlan = tcRow.plan; reqPriority = planPriority(reqPlan); }
        if (tcRow && TC_ENFORCE) {
          const v = tcView(tcRow);
          if (v.monthly_left + v.payg_left <= 0) {
            return new Response(JSON.stringify({ error: 'tc_insufficient', tc: v }), { status: 402, headers: { ...CORS, 'Content-Type': 'application/json' } });
          }
        }
      }
    }
    if (tcAdmin) { reqPlan = 'admin'; reqPriority = 1; }
    // [v278] Uu tien xu ly theo goi: CONNECT/Admin hang 1 (nha nhanh truoc, nha cham
    // 100milionseek xuong cuoi, timeout ngan hon de fail nhanh), PREMIUM hang 2
    // (thu tu theo feature, khong co feature thi Gemini truoc), PLUS/FREE thuong
    // (giu Cach 2 vat kiet nha mien phi khi khong co feature).
    const FAST_ORDER = ['gemini', 'groq', 'mistral', 'zai', 'github', 'kilo', 'openrouter', 'llm7', 'cloudflare', 'cohere', '100milionseek'];
    let orderNames = FEATURE_ORDER[feature] || null;
    if (reqPriority === 1) orderNames = FAST_ORDER;
    else if (reqPriority === 2 && !orderNames) orderNames = FAST_ORDER;
    const ordered = orderNames
      ? orderNames.map(n => PROVIDERS.find(p => p.name === n)).filter(Boolean).concat(PROVIDERS.filter(p => !orderNames.includes(p.name)))
      : PROVIDERS;
    const providers = ordered.filter(p => !exclude.includes(p.name)
      && (p.gate !== 'github' || env.ENABLE_GITHUB_MODELS === '1')
      && (p.gate !== 'cohere' || (env.COHERE_TRIAL_ACK === '1' && (reqPlan === 'free' || tcAdmin))));
    if (!providers.length) {
      return new Response(JSON.stringify({ error: 'all providers excluded', attempts: [] }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const attempts = [];
    for (const provider of providers) {
      for (const keyName of provider.keys) {
        const key = env[keyName] || (provider.anonymous ? '' : null);
        if (key === null) { attempts.push(provider.name + '/' + keyName + ':missing'); continue; }
        try {
          const out = await callProvider(provider, keyName, key, env, messages, maxTokens, temperature, reqPriority === 1 ? Math.min(provider.timeout || 30000, 20000) : undefined);
          const reply = (out && typeof out === 'object') ? out.text : out;
          const usage = (out && typeof out === 'object') ? out.usage : null;
          let tc = null;
          if (!tcInternal) {
            const tokens = tcTokensFor(messages, reply, usage);
            if (tcAdmin) {
              tc = { cost: 0, tokens, unlimited: true, role: 'admin', priority: 1 };
            } else {
              const cost = tcCostFromTokens(tokens);
              tc = { cost, tokens, plan: reqPlan, priority: reqPriority };
              if (tcRow) {
                try { Object.assign(tc, await tcDeduct(env, tcRow, cost)); } catch (e) {}
              }
            }
          }
          return new Response(JSON.stringify({ reply, provider: provider.name, model: provider.model, key: keyName, attempts, excluded: exclude, tc }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
        } catch (e) {
          const msg = e && e.message ? e.message : 'error';
          attempts.push(provider.name + '/' + keyName + ':' + msg);
          // 429 la het han muc cua ca nha, thu key khac cung nha chi ton them luot.
          if (msg.indexOf('HTTP 429') === 0) break;
        }
      }
    }
    return new Response(JSON.stringify({ error: 'all providers failed', attempts }), { status: 502, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }
};

