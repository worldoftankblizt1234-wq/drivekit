import assert from 'node:assert/strict';
import { memStore, makePayHandlers, planAfterPayment, DAY_MS } from '../worker-pay.js';

const now = Date.now();
async function fixture() {
  const store = memStore();
  await store.init();
  const pay = makePayHandlers({ store, env: { SEPAY_API_KEY: 'test-key', PAY_BANK: 'MBBank', PAY_BANK_ACC: '123' }, verifyToken: async () => 'user-1' });
  return { store, pay };
}
function webhook(pay, payload) {
  return pay.sepayWebhook(new Request('https://pay.test/api/pay/sepay-webhook', {
    method: 'POST',
    headers: { Authorization: 'Apikey test-key', 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }));
}
async function body(res) { return { status: res.status, json: await res.json() }; }

// Wrong content and unknown code are retained for manual review.
{
  const { store, pay } = await fixture();
  let r = await body(await webhook(pay, { id: 1, transferType: 'in', transferAmount: 39000, content: 'hello' }));
  assert.equal(r.json.outcome, 'needs_review');
  assert.equal(r.json.reason, 'no_order_code');
  r = await body(await webhook(pay, { id: 2, transferType: 'in', transferAmount: 39000, content: 'DK12345678' }));
  assert.equal(r.json.reason, 'unknown_order');
  const review = await store.listReview();
  assert.equal(review.txns.length, 2);
  assert.equal(review.txns[1].content, 'hello');
}

// Partial payments accumulate once per SePay transaction, then activate.
{
  const { store, pay } = await fixture();
  await store.createOrder({ code: 'DK11111111', uid: 'user-1', plan_key: 'plus', amount: 39000, created_at: now, expires_at: now + 30 * 60000 });
  let r = await body(await webhook(pay, { id: 10, transferType: 'in', transferAmount: 10000, content: 'DK11111111' }));
  assert.equal(r.json.outcome, 'partial');
  assert.equal(r.json.remaining, 29000);
  r = await body(await webhook(pay, { id: 10, transferType: 'in', transferAmount: 10000, content: 'DK11111111' }));
  assert.equal(r.json.duplicate, true);
  assert.equal((await store.getOrder('DK11111111')).paid_total, 10000);
  r = await body(await webhook(pay, { id: 11, transferType: 'in', transferAmount: 30000, content: 'DK11111111' }));
  assert.equal(r.json.outcome, 'activated');
  assert.equal(r.json.excess_amount, 1000);
  const order = await store.getOrder('DK11111111');
  assert.equal(order.status, 'paid');
  assert.equal(order.review_reason, 'overpaid');
  r = await body(await webhook(pay, { id: 12, transferType: 'in', transferAmount: 39000, content: 'DK11111111' }));
  assert.equal(r.json.reason, 'extra_payment_after_paid');
  assert.equal((await store.getOrder('DK11111111')).excess_amount, 40000);
}

// A payment after the grace window is held for review, not silently dropped.
{
  const { store, pay } = await fixture();
  await store.createOrder({ code: 'DK22222222', uid: 'user-1', plan_key: 'plus', amount: 39000, created_at: now - 2 * DAY_MS, expires_at: now - 25 * 3600000 });
  const r = await body(await webhook(pay, { id: 20, transferType: 'in', transferAmount: 39000, content: 'DK22222222' }));
  assert.equal(r.json.reason, 'paid_after_grace');
  const order = await store.getOrder('DK22222222');
  assert.equal(order.status, 'needs_review');
  assert.equal(order.excess_amount, 39000);
  assert.equal(await store.getPlan('user-1'), null);
}

// If activation completion fails once, the same SePay retry resumes instead
// of being treated as an already-handled duplicate.
{
  const { store, pay } = await fixture();
  await store.createOrder({ code: 'DK33333333', uid: 'user-1', plan_key: 'premium', amount: 69000, created_at: now, expires_at: now + 30 * 60000 });
  const original = store.completeActivation.bind(store);
  let fail = true;
  store.completeActivation = async (args) => {
    if (fail) { fail = false; throw new Error('simulated_d1_failure'); }
    return original(args);
  };
  let r = await body(await webhook(pay, { id: 30, transferType: 'in', transferAmount: 69000, content: 'DK33333333' }));
  assert.equal(r.status, 503);
  assert.equal((await store.getOrder('DK33333333')).status, 'activating');
  r = await body(await webhook(pay, { id: 30, transferType: 'in', transferAmount: 69000, content: 'DK33333333' }));
  assert.equal(r.json.outcome, 'activated');
  assert.equal((await store.getOrder('DK33333333')).paid_total, 69000);
  assert.equal((await store.getPlan('user-1')).plan_key, 'premium');
}

// Plan changes preserve remaining value by default; annual same-tier extends.
{
  const cur = { uid: 'u', plan_key: 'plus', expires_at: now + 15 * DAY_MS };
  const converted = planAfterPayment(cur, 'premium', now, 'convert');
  assert.equal(converted.plan_key, 'premium');
  assert.ok(converted.expires_at > now + 38 * DAY_MS && converted.expires_at < now + 39 * DAY_MS);
  const carried = planAfterPayment(cur, 'premium', now, 'carry');
  assert.equal(carried.expires_at, now + 45 * DAY_MS);
  const annual = planAfterPayment(cur, 'plus_year', now, 'convert');
  assert.equal(annual.expires_at, now + 375 * DAY_MS);
  const downgrade = planAfterPayment({ uid: 'u', plan_key: 'premium', expires_at: now + 10 * DAY_MS }, 'plus', now, 'convert');
  assert.equal(downgrade.plan_key, 'premium');
  assert.equal(downgrade.queued_plan_key, 'plus');
  assert.equal(downgrade.queued_expires_at, now + 40 * DAY_MS);
}

console.log('payment audit tests passed');

import { CALL_PLANS, callDayKey, callPlanForRow, callSessionExpiry } from '../worker-calltool.js';
assert.equal(CALL_PLANS.free.session_min, 40);
assert.equal(CALL_PLANS.connect.calls_day, 90);
assert.equal(callPlanForRow({ plan_key: 'plus', expires_at: now - 1, queued_plan_key: 'premium', queued_expires_at: now + DAY_MS }, now).tier, 'PREMIUM');
assert.equal(callSessionExpiry(now, 40), now + 41 * 60000);
assert.match(callDayKey(now), /^\d{4}-\d{2}-\d{2}$/);
console.log('call quota helper tests passed');

// Geocode ambiguity guard: extract the shipped function and run it with
// controlled search results (no GPS/map centre, then with a nearby centre).
{
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../map/app.js', import.meta.url), 'utf8');
  const start = src.indexOf('window.dkGeocodePlaceName = async function(name) {');
  const end = src.indexOf('window.dkResolveShortMapsLink', start);
  assert.ok(start >= 0 && end > start);
  const fnSrc = src.slice(start, end);
  const normalizeVi = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const results = [
    { name: 'Giáo Xứ Hà Phát', lat: 10.98068, lng: 106.89540 },
    { name: 'Giáo Xứ Hà Phát', lat: 21.0285, lng: 105.8542 },
    { name: 'Nhà Thờ Minh Phát', lat: 11.1, lng: 107.1 },
  ];
  const makeFn = (pos) => {
    const window = {};
    const apiSearch = async () => ({ results });
    const lastUserPos = pos;
    const map = pos ? { getCenter: () => pos } : null;
    eval(fnSrc);
    return window.dkGeocodePlaceName;
  };
  assert.equal(await makeFn(null)('Nhà Thờ Hà Phát'), null);
  const near = await makeFn({ lat: 10.98, lng: 106.89 })('Nhà Thờ Hà Phát');
  assert.equal(near.lat, 10.98068);
  console.log('geocode ambiguity tests passed');
}

// Route alternatives merge: duplicate geometry is removed, distinct routes
// are kept up to five.
{
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../map/app.js', import.meta.url), 'utf8');
  const start = src.indexOf('function dkRouteSignature(route) {');
  const end = src.indexOf('async function fetchGeoapifyRouteVariants', start);
  assert.ok(start >= 0 && end > start);
  eval(src.slice(start, end) + '\nglobalThis.dkMergeRouteAlternatives = dkMergeRouteAlternatives;');
  const route = (offset) => ({
    distance: 10000 + offset,
    duration: 1200,
    geometry: { coordinates: [[10, 106], [10.01 + offset / 1000, 106.01], [10.02, 106.02]] },
  });
  const merged = dkMergeRouteAlternatives([[route(0), route(0), route(1)], [route(2), route(3), route(4), route(5)]], 5);
  assert.equal(merged.length, 5);
  console.log('route alternatives merge tests passed');
}
