// [v403] Benchmark cung do thi de so sanh khong lech du lieu giua hai thuat toan.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const packs = require('../map/dk-routing-packs.js');
const doc = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../map/graph-packs/advanced/cao-bang.json.gz', import.meta.url))).toString());
const src = packs.decodePack(doc);
const g = {
  lats: src.lats, lons: src.lons,
  eFrom: [], eTo: [], eOw: [], eSpd: [], eCls: [], eLen: []
};
for (const e of src.edges) {
  const h = e.head;
  g.eFrom.push(h[0]); g.eTo.push(h[1]); g.eOw.push(h[2]); g.eSpd.push(h[3]); g.eCls.push(h[4]);
  let la = src.lats[h[0]], lo = src.lons[h[0]], len = 0;
  for (let s = 0; s + 1 < e.shape.length; s += 2) {
    const nla = la + e.shape[s] / 1e6, nlo = lo + e.shape[s + 1] / 1e6;
    len += 111320 * Math.hypot(nla - la, (nlo - lo) * Math.cos(la * Math.PI / 180));
    la = nla; lo = nlo;
  }
  g.eLen.push(len);
}
const adj = packs.buildAdj(g);
const landmarks = packs.chooseLandmarks(g.lats, g.lons, doc.bbox, 6);
const tAlt0 = performance.now();
const alt = packs.buildAlt(g, adj, landmarks);
const altMs = performance.now() - tAlt0;

function nearest(lat, lon) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < g.lats.length; i++) {
    const d = Math.hypot(g.lats[i] - lat, g.lons[i] - lon);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
function run(label, a, b, forbid) {
  const start = nearest(a[0], a[1]), goal = nearest(b[0], b[1]);
  let t0 = performance.now();
  const base = packs.astarNode(g, adj, start, goal, forbid, null, null);
  const baseMs = performance.now() - t0;
  t0 = performance.now();
  const adv = packs.bidirectionalAlt(g, adj, start, goal, forbid, null, null, alt);
  const advMs = performance.now() - t0;
  console.log(JSON.stringify({
    label, start, goal,
    astar: base && { timeS: Math.round(base.time), expanded: base.expanded, ms: +baseMs.toFixed(2), slots: base.slots.length },
    bidirectionalAlt: adv && { timeS: Math.round(adv.time), expanded: adv.expanded, ms: +advMs.toFixed(2), slots: adv.slots.length },
    sameTime: !!(base && adv && Math.abs(base.time - adv.time) < 1)
  }));
}
console.log(JSON.stringify({ nodes: g.lats.length, edges: g.eFrom.length, landmarks, altBuildMs: +altMs.toFixed(2) }));
run('long', [22.67, 106.25], [22.85, 105.65], null);
run('short', [22.67, 106.25], [22.70, 106.30], null);
run('forbid-primary', [22.67, 106.25], [22.85, 105.65], (ei) => g.eCls[ei] === 3);
run('basic-classes-only', [22.67, 106.25], [22.85, 105.65], (ei) => g.eCls[ei] > 5);
