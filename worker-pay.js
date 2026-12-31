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
  plus:         { tier: 'PLUS',    amount: 39000,  days: 30,  limits: { weather_month: 200, weather_chip_month: 200, weather_route_month: 200, truck_route_month: 100, journey_mb: 5,  chat_mb: 15, live_members: 10, live_rooms: 2, live_session_min: 70,  live_sessions_day: 5,  live_calls_day: 30, tc_month: 500,  camera_server_sec_month: 1200, priority: 3 } },
  plus_year:    { tier: 'PLUS',    amount: 390000, days: 360, limits: { weather_month: 200, weather_chip_month: 200, weather_route_month: 200, truck_route_month: 100, journey_mb: 5,  chat_mb: 15, live_members: 10, live_rooms: 2, live_session_min: 70,  live_sessions_day: 5,  live_calls_day: 30, tc_month: 500,  camera_server_sec_month: 1200, priority: 3 } },
  premium:      { tier: 'PREMIUM', amount: 69000,  days: 30,  limits: { weather_month: 500, weather_chip_month: 500, weather_route_month: 500, truck_route_month: 300, journey_mb: 20, chat_mb: 25, live_members: 15, live_rooms: 3, live_session_min: 150, live_sessions_day: 10, live_calls_day: 60, tc_month: 1500, camera_server_sec_month: 2100, priority: 2 } },
  premium_year: { tier: 'PREMIUM', amount: 690000, days: 360, limits: { weather_month: 500, weather_chip_month: 500, weather_route_month: 500, truck_route_month: 300, journey_mb: 20, chat_mb: 25, live_members: 15, live_rooms: 3, live_session_min: 150, live_sessions_day: 10, live_calls_day: 60, tc_month: 1500, camera_server_sec_month: 2100, priority: 2 } },
  connect:      { tier: 'CONNECT', amount: 80000,  days: 30,  limits: { weather_month: 400, weather_chip_month: 400, weather_route_month: 400, truck_route_month: 250, journey_mb: 20, chat_mb: 20, live_members: 20, live_rooms: 5, live_session_min: 290, live_sessions_day: 15, live_calls_day: 90, tc_month: 1300, camera_server_sec_month: 1800, priority: 1 } },
  connect_year: { tier: 'CONNECT', amount: 800000, days: 360, limits: { weather_month: 400, weather_chip_month: 400, weather_route_month: 400, truck_route_month: 250, journey_mb: 20, chat_mb: 20, live_members: 20, live_rooms: 5, live_session_min: 290, live_sessions_day: 15, live_calls_day: 90, tc_month: 1300, camera_server_sec_month: 1800, priority: 1 } },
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
export const FREE_LIMITS = { weather_month: 60, weather_chip_month: 60, weather_route_month: 60, truck_route_month: 20, journey_mb: 1, chat_mb: 10, live_members: 5, live_rooms: 1, live_session_min: 40, live_sessions_day: 3, live_calls_day: 15, tc_month: 300, camera_server_sec_month: 600, priority: 3 };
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
  const amt = Number(payload.transferAmount);
  if (!Number.isFinite(amt) || amt <= 0) return { action: 'review', reason: 'bad_amount' };
  if (!order) return { action: 'review', reason: 'unknown_order' };
  if (order.status === 'paid') return { action: 'review', reason: 'extra_payment_after_paid', new_total: (order.paid_total || 0) + amt };
  if (order.status === 'activating') {
    return order.activation_txn_id === Number(payload.id)
      ? { action: 'activate', reason: 'resume_activation', new_total: order.paid_total || 0 }
      : { action: 'busy', reason: 'activation_in_progress' };
  }
  if (order.status === 'needs_review' || order.status === 'expired') {
    return { action: 'review', reason: 'payment_after_review_state', new_total: (order.paid_total || 0) + amt };
  }
  const new_total = (order.paid_total || 0) + amt;
  if (now > order.expires_at + ORDER_GRACE_MS) return { action: 'review', reason: 'paid_after_grace', new_total };
  if (new_total < order.amount) return { action: 'partial', reason: 'amount_too_small', new_total };
  return { action: 'activate', reason: new_total > order.amount ? 'overpaid' : 'ok', new_total };
}

export const DAY_MS = 24 * 60 * 60 * 1000;
export function extendExpiry(currentExpiresAt, now, days) {
  const base = Math.max(now, currentExpiresAt || 0);
  return base + days * DAY_MS;
}

const TIER_RANK = { FREE: 0, PLUS: 1, PREMIUM: 2, CONNECT: 3 };
function planRank(planKey) {
  const plan = PLANS[planKey];
  return plan ? (TIER_RANK[plan.tier] || 0) : 0;
}
function dailyValue(planKey) {
  const plan = PLANS[planKey];
  return plan ? plan.amount / plan.days : 0;
}
function convertedMs(fromPlanKey, durationMs, toPlanKey) {
  const from = dailyValue(fromPlanKey), to = dailyValue(toPlanKey);
  if (!from || !to || durationMs <= 0) return 0;
  return Math.round(durationMs * from / to);
}

/* Effective plan at `now`, including a queued downgrade/renewal. */
export function effectivePlanRow(planRow, now = Date.now()) {
  if (!planRow) return null;
  if (PLANS[planRow.plan_key] && planRow.expires_at > now) return planRow;
  if (PLANS[planRow.queued_plan_key] && planRow.queued_expires_at > now) {
    return {
      uid: planRow.uid,
      plan_key: planRow.queued_plan_key,
      expires_at: planRow.queued_expires_at,
      queued_plan_key: null,
      queued_expires_at: null,
      updated_at: planRow.updated_at,
    };
  }
  return null;
}

/* Work out the stored plan after a paid order.
   policy: 'convert' (default, preserve the money value of remaining days),
   'carry' (add every remaining day to the new plan), or 'queue' (start the
   bought plan after the current one). A downgrade is always queued so the
   customer keeps the higher plan already paid for. */
export function planAfterPayment(currentRow, boughtPlanKey, now = Date.now(), policy = 'convert') {
  const bought = PLANS[boughtPlanKey];
  if (!bought) throw new Error('unknown_plan');
  const boughtMs = bought.days * DAY_MS;
  const cur = effectivePlanRow(currentRow, now);
  if (!cur) {
    return { plan_key: boughtPlanKey, expires_at: now + boughtMs, queued_plan_key: null, queued_expires_at: null };
  }

  const curRank = planRank(cur.plan_key);
  const boughtRank = planRank(boughtPlanKey);
  const queuedKey = PLANS[cur.queued_plan_key] && cur.queued_expires_at > cur.expires_at ? cur.queued_plan_key : null;
  const queuedMs = queuedKey ? Math.max(0, cur.queued_expires_at - cur.expires_at) : 0;

  if (boughtRank === curRank) {
    return {
      plan_key: boughtPlanKey,
      expires_at: cur.expires_at + boughtMs,
      queued_plan_key: queuedKey,
      queued_expires_at: queuedKey ? cur.queued_expires_at + boughtMs : null,
    };
  }

  if (boughtRank > curRank && policy !== 'queue') {
    let extraMs = 0;
    if (policy === 'carry') {
      extraMs = Math.max(0, cur.expires_at - now) + queuedMs;
    } else {
      extraMs = convertedMs(cur.plan_key, Math.max(0, cur.expires_at - now), boughtPlanKey);
      if (queuedKey) extraMs += convertedMs(queuedKey, queuedMs, boughtPlanKey);
    }
    return {
      plan_key: boughtPlanKey,
      expires_at: now + boughtMs + extraMs,
      queued_plan_key: null,
      queued_expires_at: null,
    };
  }

  // Downgrade, or an upgrade the owner chose to queue. Preserve any plan
  // already queued by extending it or converting its value into the new one.
  if (!queuedKey) {
    return {
      plan_key: cur.plan_key,
      expires_at: cur.expires_at,
      queued_plan_key: boughtPlanKey,
      queued_expires_at: cur.expires_at + boughtMs,
    };
  }
  if (planRank(queuedKey) === boughtRank) {
    return {
      plan_key: cur.plan_key,
      expires_at: cur.expires_at,
      queued_plan_key: boughtPlanKey,
      queued_expires_at: cur.queued_expires_at + boughtMs,
    };
  }
  if (boughtRank > planRank(queuedKey)) {
    return {
      plan_key: cur.plan_key,
      expires_at: cur.expires_at,
      queued_plan_key: boughtPlanKey,
      queued_expires_at: cur.expires_at + boughtMs + convertedMs(queuedKey, queuedMs, boughtPlanKey),
    };
  }
  return {
    plan_key: cur.plan_key,
    expires_at: cur.expires_at,
    queued_plan_key: queuedKey,
    queued_expires_at: cur.queued_expires_at + convertedMs(boughtPlanKey, boughtMs, queuedKey),
  };
}

export function planView(planRow, now = Date.now()) {
  const effective = effectivePlanRow(planRow, now);
  if (effective) {
    const p = PLANS[effective.plan_key];
    const queued = PLANS[effective.queued_plan_key] && effective.queued_expires_at > effective.expires_at
      ? { tier: PLANS[effective.queued_plan_key].tier, plan_key: effective.queued_plan_key, starts_at: effective.expires_at, expires_at: effective.queued_expires_at }
      : null;
    return { tier: p.tier, plan_key: effective.plan_key, expires_at: effective.expires_at, limits: p.limits, queued };
  }
  return { tier: 'FREE', plan_key: 'free', expires_at: null, limits: FREE_LIMITS, queued: null };
}

export function monthKey(now = Date.now()) {
  // Asia/Saigon = UTC+7 year-round (no DST): shift then read UTC fields.
  const d = new Date(now + 7 * 3600e3);
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
}

/* ---------------- Store interface ----------------
   D1Store for production; MemStore for tests.
   A SePay transaction is claimed before processing and only marked
   processed in the same write that records its outcome. If a later write
   fails, the claim is released and SePay's retry resumes the same
   transaction instead of being mistaken for an already-handled duplicate. */
async function ensureColumns(db, table, columns) {
  const info = await db.prepare(`PRAGMA table_info(${table})`).all();
  const existing = new Set((info.results || []).map((r) => r.name));
  for (const [name, type] of Object.entries(columns)) {
    if (!existing.has(name)) await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`).run();
  }
}

export function d1Store(db) {
  return {
    async init() {
      await db.prepare(`CREATE TABLE IF NOT EXISTS pay_orders (code TEXT PRIMARY KEY, uid TEXT, plan_key TEXT, amount INTEGER, paid_total INTEGER DEFAULT 0, status TEXT, created_at INTEGER, expires_at INTEGER, paid_at INTEGER, sepay_txn_id INTEGER)`).run();
      await db.prepare(`CREATE TABLE IF NOT EXISTS pay_txns (sepay_id INTEGER PRIMARY KEY, code TEXT, amount INTEGER, received_at INTEGER)`).run();
      await db.prepare(`CREATE TABLE IF NOT EXISTS pay_plans (uid TEXT PRIMARY KEY, plan_key TEXT, expires_at INTEGER, updated_at INTEGER)`).run();
      await db.prepare(`CREATE TABLE IF NOT EXISTS pay_usage (uid TEXT, kind TEXT, month TEXT, n INTEGER, PRIMARY KEY (uid, kind, month))`).run();
      await db.prepare(`CREATE TABLE IF NOT EXISTS pay_order_payments (txn_id INTEGER PRIMARY KEY, order_code TEXT, amount INTEGER, first_seen_at INTEGER, counted INTEGER DEFAULT 0)`).run();
      await db.prepare(`CREATE TABLE IF NOT EXISTS pay_plan_grants (order_code TEXT PRIMARY KEY, uid TEXT, plan_key TEXT, txn_id INTEGER, applied_at INTEGER, plan_key_after TEXT, expires_at_after INTEGER, queued_plan_key TEXT, queued_expires_at INTEGER)`).run();
      await ensureColumns(db, 'pay_orders', {
        review_reason: 'TEXT', excess_amount: 'INTEGER DEFAULT 0', updated_at: 'INTEGER', activation_txn_id: 'INTEGER', last_payment_txn_id: 'INTEGER',
      });
      await ensureColumns(db, 'pay_txns', {
        content: 'TEXT', transfer_type: 'TEXT', gateway: 'TEXT', reference_code: 'TEXT',
        outcome: 'TEXT', reason: 'TEXT', processed_at: 'INTEGER', attempts: 'INTEGER DEFAULT 0',
        processing_at: 'INTEGER', claim_token: 'TEXT',
      });
      await ensureColumns(db, 'pay_plans', {
        queued_plan_key: 'TEXT', queued_expires_at: 'INTEGER',
      });
    },
    async createOrder(o) {
      await db.prepare(`INSERT INTO pay_orders (code, uid, plan_key, amount, paid_total, excess_amount, status, created_at, expires_at, updated_at) VALUES (?1,?2,?3,?4,0,0,'pending',?5,?6,?5)`)
        .bind(o.code, o.uid, o.plan_key, o.amount, o.created_at, o.expires_at).run();
      return o;
    },
    async getOrder(code) {
      return await db.prepare(`SELECT * FROM pay_orders WHERE code=?1`).bind(code).first();
    },
    async claimTxn(txn, claimToken, now) {
      await db.prepare(`INSERT OR IGNORE INTO pay_txns (sepay_id, code, amount, received_at, content, transfer_type, gateway, reference_code, attempts) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,0)`)
        .bind(txn.id, txn.code || '', txn.amount || 0, now, txn.content || '', txn.transfer_type || '', txn.gateway || '', txn.reference_code || '').run();
      const claimed = await db.prepare(`UPDATE pay_txns SET code=?2, amount=?3, content=?4, transfer_type=?5, gateway=?6, reference_code=?7, attempts=COALESCE(attempts,0)+1, processing_at=?8, claim_token=?9, outcome=NULL, reason=NULL WHERE sepay_id=?1 AND processed_at IS NULL AND (processing_at IS NULL OR processing_at<?10)`)
        .bind(txn.id, txn.code || '', txn.amount || 0, txn.content || '', txn.transfer_type || '', txn.gateway || '', txn.reference_code || '', now, claimToken, now - 120000).run();
      if (claimed.meta && claimed.meta.changes > 0) return { state: 'claimed' };
      const row = await db.prepare(`SELECT processed_at, outcome, reason FROM pay_txns WHERE sepay_id=?1`).bind(txn.id).first();
      return row && row.processed_at ? { state: 'processed', outcome: row.outcome, reason: row.reason } : { state: 'busy' };
    },
    async finishTxn(id, claimToken, outcome, reason, now) {
      const r = await db.prepare(`UPDATE pay_txns SET outcome=?3, reason=?4, processed_at=?5, processing_at=NULL, claim_token=NULL WHERE sepay_id=?1 AND claim_token=?2 AND processed_at IS NULL`)
        .bind(id, claimToken, outcome, reason || '', now).run();
      return !!(r.meta && r.meta.changes > 0);
    },
    async releaseTxn(id, claimToken, reason) {
      await db.prepare(`UPDATE pay_txns SET outcome='error', reason=?3, processing_at=NULL, claim_token=NULL WHERE sepay_id=?1 AND claim_token=?2 AND processed_at IS NULL`)
        .bind(id, claimToken, reason || 'processing_error').run();
    },
    async getOrderPayment(txnId) {
      return await db.prepare(`SELECT * FROM pay_order_payments WHERE txn_id=?1`).bind(txnId).first();
    },
    async applyOrderPayment(code, txnId, amount, now) {
      const results = await db.batch([
        db.prepare(`INSERT OR IGNORE INTO pay_order_payments (txn_id, order_code, amount, first_seen_at, counted) VALUES (?1,?2,?3,?4,0)`)
          .bind(txnId, code, amount, now),
        db.prepare(`UPDATE pay_orders SET paid_total=COALESCE(paid_total,0)+?3, status=CASE WHEN COALESCE(paid_total,0)+?3>=amount THEN status ELSE 'partial' END, last_payment_txn_id=?2, updated_at=?4 WHERE code=?1 AND status IN ('pending','partial') AND EXISTS (SELECT 1 FROM pay_order_payments WHERE txn_id=?2 AND order_code=?1 AND counted=0)`)
          .bind(code, txnId, amount, now),
        db.prepare(`UPDATE pay_order_payments SET counted=1 WHERE txn_id=?1 AND order_code=?2 AND EXISTS (SELECT 1 FROM pay_orders WHERE code=?2 AND last_payment_txn_id=?1)`)
          .bind(txnId, code),
      ]);
      const contribution = await db.prepare(`SELECT counted FROM pay_order_payments WHERE txn_id=?1 AND order_code=?2`).bind(txnId, code).first();
      const order = await this.getOrder(code);
      const appliedNow = !!(results[1] && results[1].meta && results[1].meta.changes > 0);
      return { appliedNow, alreadyApplied: !!(contribution && contribution.counted), order };
    },
    async finishWithOrderReview({ code, txnId, claimToken, status, reason, excessDelta, now }) {
      const results = await db.batch([
        db.prepare(`UPDATE pay_orders SET status=CASE WHEN ?2 IS NULL THEN status ELSE ?2 END, review_reason=?3, excess_amount=COALESCE(excess_amount,0)+?4, updated_at=?5 WHERE code=?1`)
          .bind(code, status, reason || '', excessDelta || 0, now),
        db.prepare(`UPDATE pay_txns SET outcome='needs_review', reason=?3, processed_at=?4, processing_at=NULL, claim_token=NULL WHERE sepay_id=?1 AND claim_token=?2 AND processed_at IS NULL`)
          .bind(txnId, claimToken, reason || '', now),
      ]);
      const last = results[results.length - 1];
      return !!(last && last.meta && last.meta.changes > 0);
    },
    async claimActivation(code, txnId, now) {
      const r = await db.prepare(`UPDATE pay_orders SET status='activating', activation_txn_id=?2, updated_at=?3 WHERE code=?1 AND ((status IN ('pending','partial') AND COALESCE(paid_total,0)>=amount) OR (status='activating' AND activation_txn_id=?2))`)
        .bind(code, txnId, now).run();
      return !!(r.meta && r.meta.changes > 0);
    },
    async completeActivation({ order, txnId, claimToken, planAfter, excessAmount, now }) {
      const reviewReason = excessAmount > 0 ? 'overpaid' : '';
      const results = await db.batch([
        db.prepare(`INSERT OR IGNORE INTO pay_plan_grants (order_code, uid, plan_key, txn_id, applied_at, plan_key_after, expires_at_after, queued_plan_key, queued_expires_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)`)
          .bind(order.code, order.uid, order.plan_key, txnId, now, planAfter.plan_key, planAfter.expires_at, planAfter.queued_plan_key, planAfter.queued_expires_at),
        db.prepare(`INSERT INTO pay_plans (uid, plan_key, expires_at, queued_plan_key, queued_expires_at, updated_at) SELECT uid, plan_key_after, expires_at_after, queued_plan_key, queued_expires_at, applied_at FROM pay_plan_grants WHERE order_code=?1 ON CONFLICT(uid) DO UPDATE SET plan_key=excluded.plan_key, expires_at=excluded.expires_at, queued_plan_key=excluded.queued_plan_key, queued_expires_at=excluded.queued_expires_at, updated_at=excluded.updated_at`)
          .bind(order.code),
        db.prepare(`UPDATE pay_orders SET status='paid', paid_at=?2, sepay_txn_id=?3, excess_amount=?4, review_reason=?5, updated_at=?2 WHERE code=?1 AND status='activating' AND activation_txn_id=?3`)
          .bind(order.code, now, txnId, excessAmount || 0, reviewReason),
        db.prepare(`UPDATE pay_txns SET outcome='activated', reason=?4, processed_at=?5, processing_at=NULL, claim_token=NULL WHERE sepay_id=?1 AND claim_token=?2 AND processed_at IS NULL AND EXISTS (SELECT 1 FROM pay_orders WHERE code=?3 AND status='paid')`)
          .bind(txnId, claimToken, order.code, reviewReason || 'ok', now),
      ]);
      const last = results[results.length - 1];
      return !!(last && last.success !== false && last.meta && last.meta.changes > 0);
    },
    async getPlan(uid) {
      return await db.prepare(`SELECT * FROM pay_plans WHERE uid=?1`).bind(uid).first();
    },
    async setPlan(uid, plan_key, expires_at, at) {
      await db.prepare(`INSERT INTO pay_plans (uid, plan_key, expires_at, updated_at) VALUES (?1,?2,?3,?4) ON CONFLICT(uid) DO UPDATE SET plan_key=?2, expires_at=?3, updated_at=?4`).bind(uid, plan_key, expires_at, at).run();
    },
    async listReview(limit = 100) {
      const txns = await db.prepare(`SELECT sepay_id, code, amount, received_at, content, gateway, reference_code, outcome, reason FROM pay_txns WHERE outcome='needs_review' ORDER BY received_at DESC LIMIT ?1`).bind(limit).all();
      const orders = await db.prepare(`SELECT code, uid, plan_key, amount, paid_total, excess_amount, status, review_reason, created_at, expires_at, paid_at FROM pay_orders WHERE status='needs_review' OR COALESCE(review_reason,'')<>'' ORDER BY COALESCE(updated_at, created_at) DESC LIMIT ?1`).bind(limit).all();
      return { txns: txns.results || [], orders: orders.results || [] };
    },
    async getUsage(uid, kind, month) {
      const row = await db.prepare(`SELECT n FROM pay_usage WHERE uid=?1 AND kind=?2 AND month=?3`).bind(uid, kind, month).first();
      return row ? row.n : 0;
    },
    async bumpUsage(uid, kind, month, amount = 1) {
      const amt = Math.max(1, Math.floor(Number(amount) || 1));
      await db.prepare(`INSERT INTO pay_usage (uid, kind, month, n) VALUES (?1,?2,?3,?4) ON CONFLICT(uid, kind, month) DO UPDATE SET n=n+?4`).bind(uid, kind, month, amt).run();
      const row = await db.prepare(`SELECT n FROM pay_usage WHERE uid=?1 AND kind=?2 AND month=?3`).bind(uid, kind, month).first();
      return row ? row.n : 1;
    },
  };
}

export function memStore() {
  const orders = new Map(), txns = new Map(), plans = new Map(), usage = new Map(), grants = new Map(), payments = new Map();
  return {
    _orders: orders, _txns: txns, _plans: plans, _grants: grants, _payments: payments,
    async init() {},
    async createOrder(o) { orders.set(o.code, { ...o, paid_total: 0, excess_amount: 0, status: 'pending', updated_at: o.created_at }); return o; },
    async getOrder(code) { const o = orders.get(code); return o ? { ...o } : null; },
    async claimTxn(txn, claimToken, now) {
      let row = txns.get(txn.id);
      if (!row) {
        row = { sepay_id: txn.id, code: txn.code || '', amount: txn.amount || 0, received_at: now, content: txn.content || '', transfer_type: txn.transfer_type || '', gateway: txn.gateway || '', reference_code: txn.reference_code || '', attempts: 0, processed_at: null, processing_at: null, claim_token: null };
        txns.set(txn.id, row);
      }
      if (row.processed_at) return { state: 'processed', outcome: row.outcome, reason: row.reason };
      if (row.processing_at && row.processing_at >= now - 120000 && row.claim_token !== claimToken) return { state: 'busy' };
      Object.assign(row, { code: txn.code || '', amount: txn.amount || 0, content: txn.content || '', transfer_type: txn.transfer_type || '', gateway: txn.gateway || '', reference_code: txn.reference_code || '', attempts: (row.attempts || 0) + 1, processing_at: now, claim_token: claimToken, outcome: null, reason: null });
      return { state: 'claimed' };
    },
    async finishTxn(id, claimToken, outcome, reason, now) {
      const row = txns.get(id);
      if (!row || row.claim_token !== claimToken || row.processed_at) return false;
      Object.assign(row, { outcome, reason: reason || '', processed_at: now, processing_at: null, claim_token: null });
      return true;
    },
    async releaseTxn(id, claimToken, reason) {
      const row = txns.get(id);
      if (row && row.claim_token === claimToken && !row.processed_at) Object.assign(row, { outcome: 'error', reason: reason || 'processing_error', processing_at: null, claim_token: null });
    },
    async getOrderPayment(txnId) { const r = payments.get(txnId); return r ? { ...r } : null; },
    async applyOrderPayment(code, txnId, amount, now) {
      const o = orders.get(code);
      let contribution = payments.get(txnId);
      if (!contribution) {
        contribution = { txn_id: txnId, order_code: code, amount, first_seen_at: now, counted: 0 };
        payments.set(txnId, contribution);
      }
      let appliedNow = false;
      if (o && ['pending', 'partial'].includes(o.status) && contribution.order_code === code && !contribution.counted) {
        o.paid_total = (o.paid_total || 0) + amount;
        if (o.paid_total < o.amount) o.status = 'partial';
        o.last_payment_txn_id = txnId;
        o.updated_at = now;
        contribution.counted = 1;
        appliedNow = true;
      }
      return { appliedNow, alreadyApplied: !!contribution.counted, order: o ? { ...o } : null };
    },
    async finishWithOrderReview({ code, txnId, claimToken, status, reason, excessDelta, now }) {
      const o = orders.get(code);
      if (o) {
        if (status) o.status = status;
        o.review_reason = reason || '';
        o.excess_amount = (o.excess_amount || 0) + (excessDelta || 0);
        o.updated_at = now;
      }
      return await this.finishTxn(txnId, claimToken, 'needs_review', reason, now);
    },
    async claimActivation(code, txnId, now) {
      const o = orders.get(code);
      if (!o) return false;
      const can = ((['pending', 'partial'].includes(o.status) && (o.paid_total || 0) >= o.amount) || (o.status === 'activating' && o.activation_txn_id === txnId));
      if (!can) return false;
      o.status = 'activating'; o.activation_txn_id = txnId; o.updated_at = now;
      return true;
    },
    async completeActivation({ order, txnId, claimToken, planAfter, excessAmount, now }) {
      const o = orders.get(order.code);
      if (!o || o.status !== 'activating' || o.activation_txn_id !== txnId) return false;
      if (!grants.has(order.code)) {
        grants.set(order.code, { order_code: order.code, uid: order.uid, plan_key: order.plan_key, txn_id: txnId, applied_at: now, plan_key_after: planAfter.plan_key, expires_at_after: planAfter.expires_at, queued_plan_key: planAfter.queued_plan_key, queued_expires_at: planAfter.queued_expires_at });
      }
      const g = grants.get(order.code);
      plans.set(order.uid, { uid: order.uid, plan_key: g.plan_key_after, expires_at: g.expires_at_after, queued_plan_key: g.queued_plan_key, queued_expires_at: g.queued_expires_at, updated_at: g.applied_at });
      o.status = 'paid'; o.paid_at = now; o.sepay_txn_id = txnId; o.excess_amount = excessAmount || 0;
      o.review_reason = excessAmount > 0 ? 'overpaid' : ''; o.updated_at = now;
      return await this.finishTxn(txnId, claimToken, 'activated', o.review_reason || 'ok', now);
    },
    async getPlan(uid) { const p = plans.get(uid); return p ? { ...p } : null; },
    async setPlan(uid, plan_key, expires_at, at) { plans.set(uid, { uid, plan_key, expires_at, updated_at: at }); },
    async listReview(limit = 100) {
      return {
        txns: [...txns.values()].filter((t) => t.outcome === 'needs_review').slice(-limit).reverse(),
        orders: [...orders.values()].filter((o) => o.status === 'needs_review' || o.review_reason).slice(-limit).reverse(),
      };
    },
    async getUsage(uid, kind, month) { return usage.get(uid + '|' + kind + '|' + month) || 0; },
    async bumpUsage(uid, kind, month, amount = 1) { const k = uid + '|' + kind + '|' + month; const n = (usage.get(k) || 0) + Math.max(1, Math.floor(Number(amount) || 1)); usage.set(k, n); return n; },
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
      const now = Date.now();
      let status = order.status;
      let reviewReason = order.review_reason || '';
      if ((status === 'pending' || status === 'partial') && now > order.expires_at + ORDER_GRACE_MS) {
        status = (order.paid_total || 0) > 0 ? 'needs_review' : 'expired';
        reviewReason = (order.paid_total || 0) > 0 ? 'partial_payment_expired' : 'order_expired';
      }
      const view = planView(await store.getPlan(uid), now);
      return json({
        ok: true, status, code: order.code, amount: order.amount,
        paid_total: order.paid_total || 0,
        remaining: Math.max(0, order.amount - (order.paid_total || 0)),
        excess_amount: order.excess_amount || 0,
        review_reason: reviewReason,
        expires_at: order.expires_at,
        grace_expires_at: order.expires_at + ORDER_GRACE_MS,
        plan: view,
      });
    },
    async reviewQueue(req) {
      const uid = await uidOf(req);
      const adminUid = env.ADMIN_UID || 'mdK5T70AE2aixOtJPYjV5H9zul02';
      if (!uid || uid !== adminUid) return json({ ok: false, error: 'admin_required' }, 403);
      return json({ ok: true, ...(await store.listReview(100)) });
    },
    async sepayWebhook(req) {
      const auth = req.headers.get('Authorization') || '';
      // Fail closed: without a configured key nobody may activate plans via webhook.
      if (!env.SEPAY_API_KEY) return json({ success: false, error: 'webhook_not_configured' }, 503);
      if (auth !== 'Apikey ' + env.SEPAY_API_KEY) return json({ success: false }, 401);
      let payload = {};
      try { payload = await req.json(); } catch (e) { return json({ success: false }, 400); }
      const txnId = Number(payload.id);
      if (!Number.isFinite(txnId) || txnId <= 0) return json({ success: false, error: 'missing_transaction_id' }, 503);

      const now = Date.now();
      const code = extractOrderCode(payload);
      const claimToken = (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(now) + '-' + Math.random();
      const claim = await store.claimTxn({
        id: txnId,
        code: code || '',
        amount: Number(payload.transferAmount) || 0,
        content: String(payload.content || payload.description || '').slice(0, 500),
        transfer_type: String(payload.transferType || ''),
        gateway: String(payload.gateway || '').slice(0, 80),
        reference_code: String(payload.referenceCode || '').slice(0, 120),
      }, claimToken, now);
      if (claim.state === 'processed') return json({ success: true, duplicate: true, outcome: claim.outcome, reason: claim.reason });
      if (claim.state === 'busy') return json({ success: false, error: 'transaction_processing' }, 503);

      try {
        if (payload.transferType !== 'in') {
          await store.finishTxn(txnId, claimToken, 'ignored', 'not_incoming', now);
          return json({ success: true, outcome: 'ignored' });
        }
        const amount = Number(payload.transferAmount);
        if (!Number.isFinite(amount) || amount <= 0) {
          await store.finishTxn(txnId, claimToken, 'needs_review', 'bad_amount', now);
          return json({ success: true, outcome: 'needs_review', reason: 'bad_amount' });
        }
        const order = code ? await store.getOrder(code) : null;
        if (!order) {
          const reason = code ? 'unknown_order' : 'no_order_code';
          await store.finishTxn(txnId, claimToken, 'needs_review', reason, now);
          return json({ success: true, outcome: 'needs_review', reason });
        }

        const priorPayment = await store.getOrderPayment(txnId);
        const alreadyCounted = !!(priorPayment && priorPayment.counted && priorPayment.order_code === order.code);
        if (order.status === 'paid' && alreadyCounted) {
          await store.finishTxn(txnId, claimToken, 'activated', 'contributed_to_activation', now);
          return json({ success: true, outcome: 'activated', reason: 'contributed_to_activation' });
        }
        if (order.status === 'paid') {
          await store.finishWithOrderReview({ code: order.code, txnId, claimToken, status: null, reason: 'extra_payment_after_paid', excessDelta: amount, now });
          return json({ success: true, outcome: 'needs_review', reason: 'extra_payment_after_paid' });
        }
        if (order.status === 'activating' && order.activation_txn_id !== txnId) {
          await store.releaseTxn(txnId, claimToken, 'activation_in_progress');
          return json({ success: false, error: 'activation_in_progress' }, 503);
        }
        if (order.status === 'needs_review' || order.status === 'expired') {
          if (alreadyCounted) {
            const reason = order.review_reason || 'payment_after_review_state';
            await store.finishTxn(txnId, claimToken, 'needs_review', reason, now);
            return json({ success: true, outcome: 'needs_review', reason });
          }
          await store.finishWithOrderReview({ code: order.code, txnId, claimToken, status: 'needs_review', reason: order.review_reason || 'payment_after_review_state', excessDelta: amount, now });
          return json({ success: true, outcome: 'needs_review', reason: 'payment_after_review_state' });
        }

        let freshOrder = order;
        const resuming = order.status === 'activating' && order.activation_txn_id === txnId;
        if (!resuming && !alreadyCounted) {
          const applied = await store.applyOrderPayment(order.code, txnId, amount, now);
          if (!applied.alreadyApplied) {
            await store.releaseTxn(txnId, claimToken, 'order_state_changed');
            return json({ success: false, error: 'order_state_changed' }, 503);
          }
          freshOrder = applied.order || await store.getOrder(order.code);
        }

        if (now > freshOrder.expires_at + ORDER_GRACE_MS && !resuming) {
          await store.finishWithOrderReview({ code: order.code, txnId, claimToken, status: 'needs_review', reason: 'paid_after_grace', excessDelta: freshOrder.paid_total || 0, now });
          return json({ success: true, outcome: 'needs_review', reason: 'paid_after_grace' });
        }
        if ((freshOrder.paid_total || 0) < freshOrder.amount) {
          await store.finishTxn(txnId, claimToken, 'partial', 'amount_too_small', now);
          return json({ success: true, outcome: 'partial', remaining: freshOrder.amount - (freshOrder.paid_total || 0) });
        }

        const claimed = await store.claimActivation(order.code, txnId, now);
        if (!claimed) {
          await store.releaseTxn(txnId, claimToken, 'activation_claim_failed');
          return json({ success: false, error: 'activation_claim_failed' }, 503);
        }
        freshOrder = await store.getOrder(order.code);
        const policy = ['convert', 'carry', 'queue'].includes(env.PLAN_CHANGE_POLICY) ? env.PLAN_CHANGE_POLICY : 'convert';
        const planAfter = planAfterPayment(await store.getPlan(freshOrder.uid), freshOrder.plan_key, now, policy);
        const excessAmount = Math.max(0, (freshOrder.paid_total || 0) - freshOrder.amount);
        const completed = await store.completeActivation({
          order: freshOrder, txnId, claimToken, planAfter, excessAmount, now,
        });
        if (!completed) throw new Error('activation_completion_failed');
        return json({ success: true, outcome: 'activated', excess_amount: excessAmount });
      } catch (e) {
        try { await store.releaseTxn(txnId, claimToken, String((e && e.message) || 'processing_error').slice(0, 160)); } catch (ignored) {}
        return json({ success: false, error: 'processing_failed' }, 503);
      }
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
      const kinds = { weather: 'weather_month', truck_route: 'truck_route_month', camera_server: 'camera_server_sec_month' };
      const usage = {};
      for (const [kind, limitKey] of Object.entries(kinds)) {
        const limit = view.limits[limitKey];
        let used = await store.getUsage(uid, kind, month);
        if (kind === 'weather') {
          const legacyChip = await store.getUsage(uid, 'weather_chip', month);
          const legacyRoute = await store.getUsage(uid, 'weather_route', month);
          used = Math.max(used, legacyChip, legacyRoute);
        }
        usage[kind] = { used, limit, remaining: Math.max(0, limit - used) };
      }
      usage.weather_chip = usage.weather;
      usage.weather_route = usage.weather;
      return json({ ok: true, usage, tier: view.tier });
    },
    async usage(req) {
      const uid = await uidOf(req);
      if (!uid) return json({ ok: false, error: 'login_required' }, 401);
      let body = {};
      try { body = await req.json(); } catch (e) {}
      const kind = body.kind;
      const limitKey = { weather: 'weather_month', weather_chip: 'weather_month', weather_route: 'weather_month', truck_route: 'truck_route_month', camera_server: 'camera_server_sec_month' }[kind];
      if (!limitKey) return json({ ok: false, error: 'unknown_kind' }, 400);
      const view = planView(await store.getPlan(uid));
      const limit = view.limits[limitKey];
      const month = monthKey();
      const storeKind = (kind === 'weather_chip' || kind === 'weather_route') ? 'weather' : kind;
      let used = await store.getUsage(uid, storeKind, month);
      const unifiedUsed = used;
      if (storeKind === 'weather') {
        const legacyChip = await store.getUsage(uid, 'weather_chip', month);
        const legacyRoute = await store.getUsage(uid, 'weather_route', month);
        used = Math.max(used, legacyChip, legacyRoute);
      }
      if (used >= limit) return json({ ok: false, used, limit, remaining: 0, tier: view.tier, error: 'quota_exceeded' });
      /* camera_server tinh theo giay that may chu quet thay khi may
         cang RAM, client bao theo dot toi da 120 giay; cac loai khac
         tinh theo luot nhu cu. */
      const amount = kind === 'camera_server'
        ? Math.max(1, Math.min(120, Math.floor(Number(body.amount) || 1))) : 1;
      let n = unifiedUsed;
      const target = Math.min(limit, used + amount);
      while (n < target) n = await store.bumpUsage(uid, storeKind, month, target - n);
      const remaining = Math.max(0, limit - n);
      if (remaining <= 0) return json({ ok: false, used: n, limit, remaining: 0, tier: view.tier, error: 'quota_exceeded' });
      return json({ ok: true, used: n, limit, remaining, tier: view.tier });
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
    else if (path === '/api/pay/review-queue') res = await pay.reviewQueue(request);
    else if (path === '/api/pay/sepay-webhook' && request.method === 'POST') res = await pay.sepayWebhook(request);
    else if (path === '/api/pay/plan') res = await pay.plan(request);
    else if (path === '/api/pay/usage-state' && request.method === 'GET') res = await pay.usageState(request);
    else if (path === '/api/pay/usage' && request.method === 'POST') res = await pay.usage(request);
    else res = json({ ok: false, error: 'not_found' }, 404);
    return withCors(request, res);
  },
};
