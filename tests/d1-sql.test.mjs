import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { d1Store, makePayHandlers } from '../worker-pay.js';
import { authorizeCallSession, touchCallSession } from '../worker-calltool.js';

function fakeD1() {
  const db = new DatabaseSync(':memory:');
  const convert = (sql) => sql;
  const prepare = (sql) => {
    let params = [];
    const stmt = {
      bind(...args) { params = args; return stmt; },
      async run() {
        const r = db.prepare(convert(sql)).run(...params);
        return { success: true, meta: { changes: Number(r.changes) } };
      },
      async first() { return db.prepare(convert(sql)).get(...params) || null; },
      async all() { return { success: true, results: db.prepare(convert(sql)).all(...params) }; },
      _exec() {
        const r = db.prepare(convert(sql)).run(...params);
        return { success: true, meta: { changes: Number(r.changes) } };
      },
    };
    return stmt;
  };
  return {
    prepare,
    async batch(statements) {
      db.exec('BEGIN');
      try {
        const out = statements.map((s) => s._exec());
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    _db: db,
  };
}

const now = Date.now();
const db = fakeD1();
// Simulate the production schema before migrations.
db._db.exec(`
CREATE TABLE pay_orders (code TEXT PRIMARY KEY, uid TEXT, plan_key TEXT, amount INTEGER, paid_total INTEGER DEFAULT 0, status TEXT, created_at INTEGER, expires_at INTEGER, paid_at INTEGER, sepay_txn_id INTEGER);
CREATE TABLE pay_txns (sepay_id INTEGER PRIMARY KEY, code TEXT, amount INTEGER, received_at INTEGER);
CREATE TABLE pay_plans (uid TEXT PRIMARY KEY, plan_key TEXT, expires_at INTEGER, updated_at INTEGER);
CREATE TABLE pay_usage (uid TEXT, kind TEXT, month TEXT, n INTEGER, PRIMARY KEY (uid, kind, month));
INSERT INTO pay_plans VALUES ('user-1','plus',${now + 15 * 86400000},${now});
`);
const store = d1Store(db);
await store.init();
await store.createOrder({ code: 'DK44444444', uid: 'user-1', plan_key: 'premium', amount: 69000, created_at: now, expires_at: now + 1800000 });
const pay = makePayHandlers({ store, env: { SEPAY_API_KEY: 'k', PLAN_CHANGE_POLICY: 'convert' }, verifyToken: async () => 'user-1' });
const req = (payload) => new Request('https://pay.test/webhook', { method: 'POST', headers: { Authorization: 'Apikey k', 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
let res = await pay.sepayWebhook(req({ id: 40, transferType: 'in', transferAmount: 69000, content: 'DK44444444' }));
assert.equal((await res.json()).outcome, 'activated');
assert.equal((await store.getOrder('DK44444444')).status, 'paid');
assert.equal((await store.getPlan('user-1')).plan_key, 'premium');
res = await pay.sepayWebhook(req({ id: 40, transferType: 'in', transferAmount: 69000, content: 'DK44444444' }));
assert.equal((await res.json()).duplicate, true);

// Call quota: fallback provider reuses one session; a second active call is
// rejected; ending it frees the account; identity is the uid passed by auth.
const env = { DRIVEKIT_D1: db };
const s1 = await authorizeCallSession(env, 'user-1', 'lr-test', 'call-12345678', 'agora');
assert.equal(s1.tier, 'PREMIUM');
assert.equal(s1.quota_min, 150);
const s2 = await authorizeCallSession(env, 'user-1', 'lr-test', 'call-12345678', 'livekit');
assert.equal(s2.expires_at, s1.expires_at);
await assert.rejects(() => authorizeCallSession(env, 'user-1', 'lr-other', 'call-87654321', 'agora'), /call_already_active/);
await touchCallSession(env, 'user-1', 'call-12345678', true);
const s3 = await authorizeCallSession(env, 'user-1', 'lr-other', 'call-87654321', 'agora');
assert.equal(s3.tier, 'PREMIUM');

console.log('D1 SQL tests passed');
