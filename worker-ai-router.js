// DriveKit AI router — tries providers in order, falls back on failure.
// Order: 100milionseek -> Gemini -> Groq -> GitHub Models -> Cloudflare Workers AI
// Secrets are bound in Worker settings (never in code).
// Chat history (D1 'historyai', binding CHAT_D1, acc adofminh123):
//   GET  /chat-history?uid=...&limit=50 -> {messages:[{role, content, provider, ts}]}
//   POST /chat-history {uid, messages:[...]} -> luu batch, giu 100 tin moi nhat/uid
//   DELETE /chat-history?uid=... -> xoa het lich su cua uid
// POST {messages, max_tokens?, temperature?, exclude?: ['100milionseek', ...]}
// exclude = skip those providers (frontend sends this when a provider is too
// slow: after 2 min without a reply it retries without the first provider).
// Each provider call has its own timeout (see PROVIDERS[].timeout), so a slow
// provider fails over to the next one instead of hanging the whole request.
// Cloudflare account mapping (verified 2026-11-30):
//   WorkerAI_api  -> dcf6991485a8e5b03ab1242268fb8269 (anhminhadof123)
//   WorkerAI_api2 -> 866ade9cf59e603a9811adc3d11a7eda (adofminh123)
// Model notes (verified 2026-12-01):
//   Gemini 2.0-flash is gone; use gemini-2.5-flash.
//   Groq gpt-oss-20b returns empty content; use qwen/qwen3.8-27b.
//   GitHub models.github.ai returns plain "OK"; use Azure inference endpoint.
//   100milionseek is slow (~38s); allow 60s timeout.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const CF_ACCOUNTS = {
  WorkerAI_api: 'dcf6991485a8e5b03ab1242268fb8269',
  WorkerAI_api2: '866ade9cf59e603a9811adc3d11a7eda',
};

const PROVIDERS = [
  { name: '100milionseek', keys: ['milionseek_api1', 'milionseek_api2'], model: 'deepseek-v4.1-flash-free', timeout: 60000 },
  { name: 'gemini', keys: ['Gemini_api1', 'Gemini_api2', 'Gemini_api3', 'Gemini_api4', 'Gemini_api5', 'Gemini_api6', 'Gemini_api7', 'Gemini_api8', 'Gemini_api9', 'Gemini_api10', 'Gemini_api11'], model: 'gemini-2.5-flash', timeout: 30000 },
  { name: 'groq', keys: ['Groq_api1', 'Groq_api2', 'Groq_api3'], model: 'qwen/qwen3.8-27b', timeout: 30000 },
  { name: 'github', keys: ['Api_AI_github1', 'API_AI_github2', 'API_AI_github3'], model: 'openai/gpt-4o-mini', timeout: 30000 },
  { name: 'cloudflare', keys: ['WorkerAI_api', 'WorkerAI_api2'], model: '@cf/meta/llama-3.1-8b-instruct', timeout: 30000 },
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
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature }),
    signal: AbortSignal.timeout(timeout),
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  const text = j && j.choices && j.choices[0] && j.choices[0].message ? j.choices[0].message.content : null;
  if (!text) throw new Error('empty reply');
  return text;
}

async function callProvider(provider, keyName, key, env, messages, maxTokens, temperature) {
  const timeout = provider.timeout || 30000;
  switch (provider.name) {
    case '100milionseek':
      return callOpenAICompatible('https://100milionseek.top/v1/chat/completions', key, provider.model, messages, maxTokens, temperature, timeout);
    case 'groq':
      return callOpenAICompatible('https://api.groq.com/openai/v1/chat/completions', key, provider.model, messages, maxTokens, temperature, timeout);
    case 'github':
      return callOpenAICompatible('https://models.inference.ai.azure.com/chat/completions', key, provider.model, messages, maxTokens, temperature, timeout);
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
      return text;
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
      return text;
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
    const res = await env.CHAT_D1.prepare(`SELECT role, content, provider, ts FROM ai_chat_history WHERE uid = ?1 ORDER BY ts DESC, id DESC LIMIT ?2`).bind(uid, limit).all();
    return chatJson({ messages: (res.results || []).reverse() });
  }
  if (request.method === 'POST') {
    let body;
    try { body = await request.json(); } catch (e) { return chatJson({ error: 'invalid JSON' }, 400); }
    const uid = String(body.uid || '');
    const msgs = Array.isArray(body.messages) ? body.messages : [];
    if (!uid || uid.length > 128 || !msgs.length || msgs.length > 100) return chatJson({ error: 'missing uid/messages' }, 400);
    const stmts = msgs
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.length > 0 && m.content.length <= 8000)
      .map(m => env.CHAT_D1.prepare(`INSERT INTO ai_chat_history (uid, role, content, provider, ts) VALUES (?1, ?2, ?3, ?4, ?5)`).bind(uid, m.role, m.content, (typeof m.provider === 'string' ? m.provider.slice(0, 64) : null), Number(m.ts) || Date.now()));
    if (stmts.length) await env.CHAT_D1.batch(stmts);
    await env.CHAT_D1.prepare(`DELETE FROM ai_chat_history WHERE uid = ?1 AND id NOT IN (SELECT id FROM ai_chat_history WHERE uid = ?1 ORDER BY ts DESC, id DESC LIMIT 100)`).bind(uid).run();
    return chatJson({ ok: true, saved: stmts.length });
  }
  if (request.method === 'DELETE') {
    const uid = url.searchParams.get('uid') || '';
    if (!uid || uid.length > 128) return chatJson({ error: 'missing uid' }, 400);
    await env.CHAT_D1.prepare(`DELETE FROM ai_chat_history WHERE uid = ?1`).bind(uid).run();
    return chatJson({ ok: true });
  }
  return chatJson({ error: 'use GET, POST or DELETE' }, 405);
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }
    if (new URL(request.url).pathname === '/chat-history') {
      return handleChatHistory(request, env);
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
    const providers = PROVIDERS.filter(p => !exclude.includes(p.name));
    if (!providers.length) {
      return new Response(JSON.stringify({ error: 'all providers excluded', attempts: [] }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const attempts = [];
    for (const provider of providers) {
      for (const keyName of provider.keys) {
        const key = env[keyName];
        if (!key) { attempts.push(provider.name + '/' + keyName + ':missing'); continue; }
        try {
          const reply = await callProvider(provider, keyName, key, env, messages, maxTokens, temperature);
          return new Response(JSON.stringify({ reply, provider: provider.name, model: provider.model, key: keyName, attempts, excluded: exclude }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
        } catch (e) {
          attempts.push(provider.name + '/' + keyName + ':' + (e && e.message ? e.message : 'error'));
        }
      }
    }
    return new Response(JSON.stringify({ error: 'all providers failed', attempts }), { status: 502, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }
};
