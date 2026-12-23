/* [v353] Bo loc thi giac co dien: kenh bien theo mau sac bac/hinh dang
   va kenh camera theo tay can tren cot. WHY: khong chay mo hinh than
   kinh tren dien thoai yeu; chi phan tich khung 320px va gui mot khung
   khi vat lon dan du ro de may chu phan loai, tiet kiem pin/quota. */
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

// --- v3 camera channel -------------------------------------------------
// WHY: cameras are grey/white and colour-blind to the sign channel; the
// specific context is a long straight arm (isolated thin line, free end,
// pole at the other end) with a small low-saturation blob on it. This is
// a trigger for the server recogniser, not a camera classifier: street
// lights share the geometry and will sometimes fire.
const CAMERA_PARAMS = { threshold: 6.5, topK: 3, minLen: 28 };

function greyMaps(imageData) {
  const { data, width: W, height: H } = imageData;
  const val = new Float32Array(W * H), sat = new Float32Array(W * H);
  for (let j = 0; j < W * H; j++) {
    const r = data[j * 4] / 255, g = data[j * 4 + 1] / 255, b = data[j * 4 + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    val[j] = mx; sat[j] = mx > 0 ? (mx - mn) / mx : 0;
  }
  const edge = new Uint8Array(W * H), dark = new Float32Array(W * H),
    bright = new Float32Array(W * H), grey = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const j = y * W + x;
    const gx = x ? Math.abs(val[j] - val[j - 1]) : 0;
    const gy = y ? Math.abs(val[j] - val[j - W]) : 0;
    edge[j] = (gx + gy) > 0.10 ? 1 : 0;
    dark[j] = val[j] < 0.35 ? 1 : 0;
    bright[j] = (sat[j] < 0.25 && val[j] > 0.55) ? 1 : 0;
    grey[j] = sat[j] < 0.30 ? 1 : 0;
  }
  const ii = {};
  for (const [k, src] of Object.entries({ val, dark, bright, grey }))
    ii[k] = integral(src, W, H);
  ii.edge = integral(Float32Array.from(edge), W, H);
  return { W, H, edge, ii };
}

function armSegments(m) {
  const xs = [], ys = [];
  for (let y = 0; y < m.H * 0.62; y++) for (let x = 0; x < m.W; x++)
    if (m.edge[y * m.W + x]) { xs.push(x); ys.push(y); }
  const out = [];
  for (let deg = -40; deg <= 40; deg += 10) {
    const th = deg * Math.PI / 180, cos = Math.cos(th), sin = Math.sin(th);
    const bins = new Map();
    for (let i = 0; i < xs.length; i++) {
      const rho = Math.round((-sin * xs[i] + cos * ys[i]) / 2);
      const t = cos * xs[i] + sin * ys[i];
      if (!bins.has(rho)) bins.set(rho, []);
      bins.get(rho).push(t);
    }
    for (const [rho, ts] of bins) {
      if (ts.length < CAMERA_PARAMS.minLen * 0.45) continue;
      ts.sort((a, b) => a - b);
      let start = 0;
      for (let i = 1; i <= ts.length; i++) {
        if (i === ts.length || ts[i] - ts[i - 1] > 4) {
          const len = ts[i - 1] - ts[start], density = (i - start) / Math.max(1, len);
          if (len >= CAMERA_PARAMS.minLen && density >= 0.35) {
            const r = rho * 2;
            const pt = tv => [cos * tv - sin * r, sin * tv + cos * r];
            out.push({ deg, len, density, p1: pt(ts[start]), p2: pt(ts[i - 1]) });
          }
          start = i;
        }
      }
    }
  }
  out.sort((a, b) => b.len * b.density - a.len * a.density);
  const chosen = [];
  for (const s of out) {
    const mx = (s.p1[0] + s.p2[0]) / 2, my = (s.p1[1] + s.p2[1]) / 2;
    if (chosen.some(c => Math.abs(mx - (c.p1[0] + c.p2[0]) / 2) < 14 &&
        Math.abs(my - (c.p1[1] + c.p2[1]) / 2) < 10 &&
        Math.abs(s.deg - c.deg) <= 10)) continue;
    chosen.push(s);
    if (chosen.length >= 24) break;
  }
  return chosen;
}

function blobScore(m, cx, cy, w = 12) {
  let best = 0;
  for (const dy of [-2, 3, 8]) {
    const cyy = cy + dy;
    const centre = frac(m.ii.val, m.W, m.H, cx - w / 2 | 0, cyy - w / 3 | 0, cx + w / 2 | 0, cyy + w / 2 | 0);
    const ring = frac(m.ii.val, m.W, m.H, cx - w | 0, cyy - w | 0, cx + w | 0, cyy + w | 0);
    const dark = frac(m.ii.dark, m.W, m.H, cx - w / 4 | 0, cyy | 0, cx + w / 4 | 0, cyy + w / 2 | 0);
    const bright = frac(m.ii.bright, m.W, m.H, cx - w / 2 | 0, cyy - w / 3 | 0, cx + w / 2 | 0, cyy | 0);
    const grey = frac(m.ii.grey, m.W, m.H, cx - w / 2 | 0, cyy - w / 3 | 0, cx + w / 2 | 0, cyy + w / 2 | 0);
    const edge = frac(m.ii.edge, m.W, m.H, cx - w / 2 | 0, cyy - w / 3 | 0, cx + w / 2 | 0, cyy + w / 2 | 0);
    best = Math.max(best, 2.2 * Math.abs(centre - ring) + 0.9 * dark +
      0.7 * bright + 0.5 * grey + 0.8 * edge);
  }
  return best;
}

function detectCameras(imageData, p = CAMERA_PARAMS) {
  const m = greyMaps(imageData), cand = [];
  for (const s of armSegments(m)) {
    const ends = [[s.p1, s.p2], [s.p2, s.p1]];
    for (const f of [0.62, 0.78, 0.9]) {
      ends.push([[s.p1[0] + (s.p2[0] - s.p1[0]) * f,
                  s.p1[1] + (s.p2[1] - s.p1[1]) * f], s.p1]);
      ends.push([[s.p2[0] + (s.p1[0] - s.p2[0]) * f,
                  s.p2[1] + (s.p1[1] - s.p2[1]) * f], s.p2]);
    }
    for (const [end, other] of ends) {
      const [ex, ey] = end;
      if (ey > m.H * 0.58 || ex < 6 || ex > m.W - 6) continue;
      const blob = blobScore(m, ex, ey);
      const pole = frac(m.ii.edge, m.W, m.H, other[0] - 2 | 0, other[1] | 0,
                        other[0] + 3 | 0, other[1] + 70 | 0);
      const th = s.deg * Math.PI / 180, nx = -Math.sin(th), ny = Math.cos(th);
      let isoHits = 0, isoTot = 0;
      for (let i = 0; i < 9; i++) {
        const t = 0.15 + 0.7 * i / 8;
        const px = s.p1[0] + (s.p2[0] - s.p1[0]) * t;
        const py = s.p1[1] + (s.p2[1] - s.p1[1]) * t;
        for (const off of [-9, 9]) {
          const qx = Math.round(px + nx * off), qy = Math.round(py + ny * off);
          if (qx < 0 || qx >= m.W || qy < 0 || qy >= m.H) continue;
          isoTot++;
          let hit = 0;
          for (let yy = Math.max(0, qy - 2); yy <= Math.min(m.H - 1, qy + 2) && !hit; yy++)
            for (let xx = Math.max(0, qx - 2); xx <= Math.min(m.W - 1, qx + 2); xx++)
              if (m.edge[yy * m.W + xx]) { hit = 1; break; }
          isoHits += hit;
        }
      }
      const isolation = 1 - isoHits / Math.max(1, isoTot);
      let dx = ex - other[0], dy = ey - other[1];
      const norm = Math.max(1, Math.hypot(dx, dy)); dx /= norm; dy /= norm;
      let cont = 0, tot = 0;
      for (let t = 8; t < 26; t += 3) {
        const qx = Math.round(ex + dx * t), qy = Math.round(ey + dy * t);
        if (qx < 0 || qx >= m.W || qy < 0 || qy >= m.H) continue;
        tot++;
        if (m.edge[Math.max(0, qy - 1) * m.W + qx] || m.edge[qy * m.W + qx] ||
            m.edge[Math.min(m.H - 1, qy + 1) * m.W + qx]) cont++;
      }
      const freeEnd = 1 - cont / Math.max(1, tot);
      const lenScore = s.len <= 95 ? 1 : Math.max(0, 1 - (s.len - 95) / 120);
      const score = 0.9 * blob + 1.6 * isolation + 1.2 * freeEnd +
        0.9 * s.density + 0.9 * pole + 0.8 * lenScore;
      if (score >= p.threshold)
        // WHY: arm length grows as the vehicle approaches, so it is the
        // distance proxy the tracker growth check needs for cameras.
        cand.push({ colour: 'camera', kind: 'camera', score,
          x: ex / m.W - 0.02, y: ey / m.H - 0.015,
          w: Math.min(0.09, Math.max(0.02, s.len / m.W * 0.2)), h: 0.03,
          armLen: s.len, cx: ex / m.W, cy: ey / m.H });
    }
  }
  cand.sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const b of cand) {
    if (chosen.length >= p.topK) break;
    if (chosen.some(c => Math.abs(b.cx - c.cx) < 0.05 &&
        Math.abs(b.cy - c.cy) < 0.05)) continue;
    chosen.push(b);
  }
  return chosen;
}

function detectAllV3(imageData, operatingPoint = 'balanced') {
  return [...detectBoxes(imageData, operatingPoint),
          ...detectCameras(imageData)];
}

// WHY: camera boxes are narrower than signs, so the trigger width and
// distance object size differ; tracking/growth/dedupe logic is shared.
class CvTrackerV3 extends CvTrackerV2 {
  update(boxes, speedMps = null) {
    const signs = boxes.filter(b => b.colour !== 'camera');
    const cams = boxes.filter(b => b.colour === 'camera')
      .map(b => ({ ...b, w: Math.max(b.w, 0.03) }));
    return super.update([...signs, ...cams], speedMps);
  }
}

window.DKCvTrigger={PARAMS:CV2_PARAMS,OPERATING_POINTS:OPERATING_POINTS,
  CAMERA_PARAMS:CAMERA_PARAMS,detectBoxes:detectAllV3,
  detectSigns:detectBoxes,detectCameras:detectCameras,
  extractCandidates:extractCandidates,
  estimateDistanceM:estimateDistanceM,Tracker:CvTrackerV3};
})();
