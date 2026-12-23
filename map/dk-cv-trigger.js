/* [v351] Bo loc thi giac co dien: loc mau sac bac, hinh dang va cot
   doc de chon khung gui may chu doc bien. WHY: khong chay mo hinh
   than kinh tren dien thoai yeu; chi phan tich khung 320px va gui
   mot khung khi vat lon dan du ro, nen tiet kiem pin va luot may chu. */
(function(){
'use strict';

const CV2_PARAMS = {
  analysisWidth: 320, // WHY: measured same recall as 416, ~35% faster
  analyseEveryMs: 200,
  satMin: 0.17, // WHY: faded paint keeps hue, loses saturation
  valMin: 0.14,
  confirmFrames: 3,
  triggerWFrac: 0.016,
  maxTriggerWFrac: 0.16,
  cooldownFrames: 90,
  minGrowth: 1.12,
};

const OPERATING_POINTS = {
  highRecall: { threshold: 0.2, topK: 5 },
  balanced: { threshold: 0.4, topK: 5 },
  lowFalse: { threshold: 0.6, topK: 5 },
};

const SCORER = {
  weights: [-3.0945,-0.3706,0.7136,0.8443,-2.0026,0.4686,-0.7163,-0.1275,0.377,0.8792,-0.2951,-1.2763,-0.1446,-0.7754,-0.1597,0.6384,0.5575,-0.4986,0.3359,-0.2046,-0.171,0.3189,0.2845,0.1234,0.6224,0.1054,0.1218,-0.3624,0.0387,0.1967,-0.4309,-0.0284,0.1828,-0.1873,-0.5558],
  mu: [0,-3.6113,-3.4524,0.5282,0.4716,0.5113,0.5577,0.1356,-7.7977,0.5212,0.2474,0.3322,0.1613,0.2713,0.244,0.1216,0.2102,0.476,-0.1246,0.5579,0.2836,0.169,0.1207,0.1066,0.1176,0.1377,0.1937,0.2364,0.2901,0.2798,0.0419,0.0509,0.0078,0.014,0.0669],
  sd: [1,0.8315,0.8809,0.4389,0.7923,0.1677,0.3272,0.0993,1.4865,0.2459,0.1449,0.2502,0.2176,0.3235,0.2079,0.2244,0.1167,0.1763,0.1555,0.2773,0.3393,0.1851,0.1439,0.2018,0.204,0.2042,0.3952,0.4248,0.4538,0.4489,0.0582,0.0713,0.0396,0.0493,0.1384],
};

function integral(src, W, H) {
  const ii = new Float32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) {
      row += src[y * W + x];
      ii[(y + 1) * (W + 1) + x + 1] = ii[y * (W + 1) + x + 1] + row;
    }
  }
  return ii;
}
function frac(ii, W, H, x1, y1, x2, y2) {
  x1 = Math.max(0, Math.min(W, x1)); x2 = Math.max(0, Math.min(W, x2));
  y1 = Math.max(0, Math.min(H, y1)); y2 = Math.max(0, Math.min(H, y2));
  if (x2 <= x1 || y2 <= y1) return 0;
  const s = W + 1;
  return (ii[y2 * s + x2] - ii[y1 * s + x2] - ii[y2 * s + x1] + ii[y1 * s + x1])
    / ((x2 - x1) * (y2 - y1));
}

// WHY: separable sliding max/min makes closing radius 1-2 O(N) instead of
// O(N*r^2), which is the difference between smooth and lag on weak phones.
function morph(mask, W, H, radius, dilate) {
  const tmp = new Uint8Array(W * H), out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = dilate ? 0 : 1;
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = x + dx;
      const m = (nx < 0 || nx >= W) ? 0 : mask[y * W + nx];
      if (dilate ? m : !m) { v = dilate ? 1 : 0; break; }
    }
    tmp[y * W + x] = v;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = dilate ? 0 : 1;
    for (let dy = -radius; dy <= radius; dy++) {
      const ny = y + dy;
      const m = (ny < 0 || ny >= H) ? 0 : tmp[ny * W + x];
      if (dilate ? m : !m) { v = dilate ? 1 : 0; break; }
    }
    out[y * W + x] = v;
  }
  return out;
}
const closing = (mask, W, H, r) => morph(morph(mask, W, H, r, true), W, H, r, false);

function components(mask, W, H) {
  const seen = new Uint8Array(W * H), out = [], stack = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    let minX = W, maxX = 0, minY = H, maxY = 0, area = 0, perim = 0;
    stack.length = 0; stack.push(start); seen[start] = 1;
    while (stack.length) {
      const idx = stack.pop(), x = idx % W, y = (idx / W) | 0;
      area++;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      let border = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) { border = true; continue; }
        const n = ny * W + nx;
        if (!mask[n]) border = true;
        else if (!seen[n]) { seen[n] = 1; stack.push(n); }
      }
      if (border) perim++;
    }
    out.push({ x1: minX, y1: minY, x2: maxX + 1, y2: maxY + 1, area, perim });
  }
  return out;
}

function extractCandidates(imageData, p = CV2_PARAMS) {
  const { data, width: W, height: H } = imageData;
  const N = W * H;
  const masks = { red: new Uint8Array(N), blue: new Uint8Array(N), yellow: new Uint8Array(N) };
  const white = new Float32Array(N), dark = new Float32Array(N),
    strong = new Float32Array(N), satA = new Float32Array(N),
    valA = new Float32Array(N), edge = new Float32Array(N);
  for (let j = 0; j < N; j++) {
    const r = data[j * 4] / 255, g = data[j * 4 + 1] / 255, b = data[j * 4 + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    const sat = mx > 0 ? d / mx : 0;
    satA[j] = sat; valA[j] = mx;
    white[j] = (sat < 0.16 && mx > 0.68) ? 1 : 0;
    dark[j] = mx < 0.30 ? 1 : 0;
    strong[j] = (sat >= 0.34 && mx >= 0.20) ? 1 : 0;
    if (d > 1e-9 && sat >= p.satMin && mx >= p.valMin) {
      let hue;
      if (mx === r) hue = (60 * ((g - b) / d) + 360) % 360;
      else if (mx === g) hue = 60 * ((b - r) / d) + 120;
      else hue = 60 * ((r - g) / d) + 240;
      if (hue >= 342 || hue <= 16) masks.red[j] = 1;
      else if (hue >= 180 && hue <= 265) masks.blue[j] = 1;
      else if (hue >= 28 && hue <= 75) masks.yellow[j] = 1;
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const j = y * W + x;
    const gx = x ? Math.abs(valA[j] - valA[j - 1]) : 0;
    const gy = y ? Math.abs(valA[j] - valA[j - W]) : 0;
    edge[j] = (gx + gy) > 0.18 ? 1 : 0;
  }
  const ii = {};
  for (const [k, src] of Object.entries({ white, dark, edge, strong, sat: satA, val: valA }))
    ii[k] = integral(src, W, H);
  for (const k of ['red', 'blue', 'yellow'])
    ii[k] = integral(Float32Array.from(masks[k]), W, H);

  const out = [];
  for (const colour of ['red', 'blue', 'yellow']) {
    for (const radius of [1, 2]) {
      const mask = closing(masks[colour], W, H, radius);
      for (const c of components(mask, W, H)) {
        const w = c.x2 - c.x1, h = c.y2 - c.y1;
        if (w < 0.008 * W || h < 0.008 * H || w > 0.6 * W || h > 0.7 * H) continue;
        if (c.y2 > 0.97 * H || w / h < 0.2 || w / h > 5) continue;
        const fill = c.area / (w * h);
        if (fill < 0.06) continue;
        const ix1 = c.x1 + (w >> 2), ix2 = c.x2 - (w >> 2);
        const iy1 = c.y1 + (h >> 2), iy2 = c.y2 - (h >> 2);
        const inner = frac(ii[colour], W, H, ix1, iy1, ix2, iy2);
        const boxCol = frac(ii[colour], W, H, c.x1, c.y1, c.x2, c.y2);
        const px1 = c.x1 + (w * 0.38 | 0), px2 = c.x1 + (w * 0.62 | 0);
        const pad = Math.max(2, 0.18 * Math.max(w, h) | 0);
        out.push({
          colour, x: c.x1 / W, y: c.y1 / H, w: w / W, h: h / H,
          areaFrac: c.area / N, fill, aspect: w / h,
          circ: Math.min(1.5, 4 * Math.PI * c.area / Math.max(1, c.perim * c.perim)),
          whiteFrac: frac(ii.white, W, H, c.x1, c.y1, c.x2, c.y2),
          darkFrac: frac(ii.dark, W, H, c.x1, c.y1, c.x2, c.y2),
          edgeFrac: frac(ii.edge, W, H, c.x1, c.y1, c.x2, c.y2),
          strongFrac: frac(ii.strong, W, H, c.x1, c.y1, c.x2, c.y2),
          satMean: frac(ii.sat, W, H, c.x1, c.y1, c.x2, c.y2),
          valMean: frac(ii.val, W, H, c.x1, c.y1, c.x2, c.y2),
          redFrac: frac(ii.red, W, H, c.x1, c.y1, c.x2, c.y2),
          blueFrac: frac(ii.blue, W, H, c.x1, c.y1, c.x2, c.y2),
          yellowFrac: frac(ii.yellow, W, H, c.x1, c.y1, c.x2, c.y2),
          ring: boxCol - inner, innerCol: inner,
          poleDark: frac(ii.dark, W, H, px1, c.y2, px2, c.y2 + (h * 1.6 | 0)),
          poleEdge: frac(ii.edge, W, H, px1, c.y2, px2, c.y2 + (h * 1.6 | 0)),
          surWhite: frac(ii.white, W, H, c.x1 - pad, c.y1 - pad, c.x2 + pad, c.y2 + pad),
        });
      }
    }
  }
  return out;
}

function scoreBox(b) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const la = Math.abs(Math.log(Math.max(b.aspect, 1e-3)));
  const f = [1, Math.log(b.w + 1e-4), Math.log(b.h + 1e-4), la, la * la,
    b.fill, b.circ, Math.abs(b.fill - 0.5), Math.log(b.areaFrac + 1e-6),
    cy, Math.abs(cx - 0.5), cy * cy, b.whiteFrac, b.darkFrac, b.edgeFrac,
    b.strongFrac, b.satMean, b.valMean, b.ring, b.innerCol, b.poleDark,
    b.poleEdge, b.surWhite, b.redFrac, b.blueFrac, b.yellowFrac,
    b.colour === 'red' ? 1 : 0, b.colour === 'blue' ? 1 : 0,
    b.colour === 'yellow' ? 1 : 0, 0, b.w, b.h,
    b.whiteFrac * (b.colour === 'red' ? 1 : 0), 0, b.fill * b.strongFrac];
  let z = 0;
  for (let i = 0; i < f.length; i++)
    z += SCORER.weights[i] * (f[i] - SCORER.mu[i]) / SCORER.sd[i];
  return 1 / (1 + Math.exp(-z));
}

const iou = (a, b) => {
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = a.w * a.h + b.w * b.h - inter;
  return union > 0 ? inter / union : 0;
};

function detectBoxes(imageData, operatingPoint = 'balanced') {
  const cfg = OPERATING_POINTS[operatingPoint];
  const scored = extractCandidates(imageData)
    .map(b => ({ ...b, score: scoreBox(b) }))
    .filter(b => b.score >= cfg.threshold)
    .sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const b of scored) {
    if (chosen.length >= cfg.topK) break;
    if (chosen.some(c => iou(b, c) > 0.3)) continue; // WHY: one trigger per sign
    chosen.push(b);
  }
  return chosen;
}

function estimateDistanceM(boxWFrac, objectWidthM = 0.6, fovDeg = 70) {
  if (boxWFrac <= 0) return Infinity;
  return (objectWidthM / boxWFrac) / (2 * Math.tan(fovDeg * Math.PI / 360));
}

class CvTrackerV2 {
  constructor(p = CV2_PARAMS) { this.p = p; this.tracks = []; this.frame = 0; }
  update(boxes, speedMps = null) {
    this.frame++;
    const triggers = [], used = new Set();
    for (const b of boxes) {
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      let best = -1, bestD = 0.10;
      this.tracks.forEach((t, i) => {
        if (used.has(i) || t.colour !== b.colour) return;
        const d = Math.abs(t.cx - cx) + Math.abs(t.cy - cy);
        if (d < bestD) { best = i; bestD = d; }
      });
      if (best < 0) {
        this.tracks.push({ cx, cy, w: b.w, w0: b.w, seen: 1, sent: false,
                           last: this.frame, colour: b.colour });
        used.add(this.tracks.length - 1);
        continue;
      }
      const t = this.tracks[best]; used.add(best);
      const ratio = b.w / Math.max(t.w, 1e-6);
      if (this.frame - t.last === 1 && ratio >= 0.7 && ratio <= 1.8) t.seen++;
      else { t.seen = 1; t.w0 = b.w; }
      t.cx = cx; t.cy = cy; t.w = b.w; t.last = this.frame;
      // WHY: parked clutter does not grow; a real sign does while moving.
      const grew = b.w >= t.w0 * this.p.minGrowth ||
        (speedMps !== null && speedMps < 1);
      if (!t.sent && t.seen >= this.p.confirmFrames && grew &&
          b.w >= this.p.triggerWFrac && b.w <= this.p.maxTriggerWFrac) {
        t.sent = true;
        triggers.push({ ...b, distanceM: estimateDistanceM(b.w) });
      }
    }
    this.tracks = this.tracks.filter(t => this.frame - t.last <= this.p.cooldownFrames);
    return triggers;
  }
}

window.DKCvTrigger={PARAMS:CV2_PARAMS,OPERATING_POINTS:OPERATING_POINTS,
  detectBoxes:detectBoxes,extractCandidates:extractCandidates,
  estimateDistanceM:estimateDistanceM,Tracker:CvTrackerV2};
})();
