// [v403] Module rieng de goi co ban khong phai tai thuat toan nang cao.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.dkRoutingPacks = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  var BASIC_MAX_CLS = 5;
  var ADVANCED_MAX_CLS = 8;

  function scanInts(str, onInt) {
    var v = 0, sign = 1, has = false;
    str = String(str || '');
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c === 45) { sign = -1; has = true; }
      else if (c >= 48 && c <= 57) { v = v * 10 + (c - 48); has = true; }
      else if (has) { onInt(v * sign); v = 0; sign = 1; has = false; }
    }
    if (has) onInt(v * sign);
  }

  function decodePack(doc) {
    var n = doc.nNodes | 0;
    var ids = new Float64Array(n), lats = new Float64Array(n), lons = new Float64Array(n);
    var p = 0, prev = 0;
    scanInts(doc.ids, function (v) { prev = p === 0 ? v : prev + v; if (p < n) ids[p++] = prev; });
    var q = 0, plat = 0, plon = 0, isLat = true;
    scanInts(doc.xy, function (v) {
      if (isLat) { plat = q === 0 ? v : plat + v; lats[q] = plat / 1e6; }
      else { plon = q === 0 ? v : plon + v; lons[q] = plon / 1e6; q++; }
      isLat = !isLat;
    });
    var edges = [], head = [], shape = [];
    scanInts(doc.edges, function (v) {
      if (head.length < 7) {
        head.push(v);
        if (head.length === 7 && head[6] <= 0) { edges.push({ head: head, shape: [] }); head = []; }
        return;
      }
      shape.push(v);
      if (shape.length >= head[6] * 2) { edges.push({ head: head, shape: shape }); head = []; shape = []; }
    });
    return { doc: doc, ids: ids, lats: lats, lons: lons, edges: edges };
  }

  function encodePack(src, tier, keepEdge, extra) {
    var used = new Uint8Array(src.ids.length), kept = [];
    src.edges.forEach(function (e) {
      if (!keepEdge(e)) return;
      kept.push(e); used[e.head[0]] = 1; used[e.head[1]] = 1;
    });
    var remap = new Int32Array(src.ids.length).fill(-1), nodes = [];
    for (var i = 0; i < used.length; i++) if (used[i]) { remap[i] = nodes.length; nodes.push(i); }
    var nameRemap = new Map(), names = [];
    function nameIdx(old) {
      if (old < 0 || !src.doc.names || src.doc.names[old] == null) return -1;
      if (!nameRemap.has(old)) { nameRemap.set(old, names.length); names.push(src.doc.names[old]); }
      return nameRemap.get(old);
    }
    var ids = [], xy = [], prevId = 0, prevLat = 0, prevLon = 0;
    nodes.forEach(function (old, idx) {
      var id = src.ids[old], la = Math.round(src.lats[old] * 1e6), lo = Math.round(src.lons[old] * 1e6);
      ids.push(idx === 0 ? id : id - prevId); prevId = id;
      xy.push(idx === 0 ? la : la - prevLat, idx === 0 ? lo : lo - prevLon); prevLat = la; prevLon = lo;
    });
    var edgeInts = [], totalLenM = 0;
    kept.forEach(function (e) {
      var h = e.head;
      edgeInts.push(remap[h[0]], remap[h[1]], h[2], h[3], h[4], nameIdx(h[5]), h[6]);
      for (var s = 0; s < e.shape.length; s++) edgeInts.push(e.shape[s]);
      totalLenM += edgeLength(src, e);
    });
    var out = {
      v: src.doc.v || 1, code: src.doc.code, name: src.doc.name, bbox: src.doc.bbox,
      tier: tier, nNodes: nodes.length, nEdges: kept.length, totalLenM: Math.round(totalLenM),
      ids: ids.join(' '), xy: xy.join(' '), edges: edgeInts.join(' '), names: names,
      source: src.doc.source || 'drivekit-graph'
    };
    if (extra) Object.keys(extra).forEach(function (k) { out[k] = extra[k]; });
    return out;
  }

  function edgeLength(src, e) {
    var la = src.lats[e.head[0]], lo = src.lons[e.head[0]], len = 0;
    for (var s = 0; s + 1 < e.shape.length; s += 2) {
      var nla = la + e.shape[s] / 1e6, nlo = lo + e.shape[s + 1] / 1e6;
      len += 111320 * Math.hypot(nla - la, (nlo - lo) * Math.cos(la * Math.PI / 180));
      la = nla; lo = nlo;
    }
    return len;
  }

  function chooseLandmarks(lats, lons, bbox, count) {
    count = Math.max(4, Math.min(8, count || 6));
    var bb = bbox || [Math.min.apply(null, Array.from(lons)), Math.min.apply(null, Array.from(lats)),
      Math.max.apply(null, Array.from(lons)), Math.max.apply(null, Array.from(lats))];
    var anchors = [
      [bb[1], bb[0]], [bb[1], bb[2]], [bb[3], bb[0]], [bb[3], bb[2]],
      [(bb[1] + bb[3]) / 2, bb[0]], [(bb[1] + bb[3]) / 2, bb[2]],
      [bb[1], (bb[0] + bb[2]) / 2], [bb[3], (bb[0] + bb[2]) / 2]
    ].slice(0, count);
    var picked = [];
    anchors.forEach(function (a) {
      var best = -1, bd = Infinity, cos = Math.cos(a[0] * Math.PI / 180);
      for (var i = 0; i < lats.length; i++) {
        var d = Math.hypot(lats[i] - a[0], (lons[i] - a[1]) * cos);
        if (d < bd && picked.indexOf(i) < 0) { bd = d; best = i; }
      }
      if (best >= 0) picked.push(best);
    });
    return picked;
  }

  function deriveBasicPack(doc) {
    var src = decodePack(doc);
    return encodePack(src, 'basic', function (e) { return e.head[4] <= BASIC_MAX_CLS; });
  }

  function deriveAdvancedPack(doc, landmarkCount) {
    var src = decodePack(doc);
    var landmarks = chooseLandmarks(src.lats, src.lons, src.doc.bbox, landmarkCount || 6);
    return encodePack(src, 'advanced', function (e) { return e.head[4] <= ADVANCED_MAX_CLS; }, {
      altVersion: 1,
      altLandmarks: landmarks.map(function (i) { return { id: src.ids[i], lat: src.lats[i], lon: src.lons[i] }; })
    });
  }

  function buildAdj(g) {
    var n = g.lats.length, deg = new Int32Array(n), e, k;
    for (e = 0; e < g.eFrom.length; e++) {
      if (g.eOw[e] === 0 || g.eOw[e] === 1) deg[g.eFrom[e]]++;
      if (g.eOw[e] === 0 || g.eOw[e] === 2) deg[g.eTo[e]]++;
    }
    var off = new Int32Array(n + 1);
    for (var i = 0; i < n; i++) off[i + 1] = off[i] + deg[i];
    var total = off[n], to = new Int32Array(total), from = new Int32Array(total),
      tim = new Float64Array(total), ei = new Int32Array(total), edir = new Uint8Array(total);
    var cur = Int32Array.from(off);
    for (e = 0; e < g.eFrom.length; e++) {
      var t = g.eLen[e] / (g.eSpd[e] * 1000 / 3600);
      if (g.eOw[e] === 0 || g.eOw[e] === 1) { k = cur[g.eFrom[e]]++; to[k] = g.eTo[e]; from[k] = g.eFrom[e]; tim[k] = t; ei[k] = e; edir[k] = 1; }
      if (g.eOw[e] === 0 || g.eOw[e] === 2) { k = cur[g.eTo[e]]++; to[k] = g.eFrom[e]; from[k] = g.eTo[e]; tim[k] = t; ei[k] = e; edir[k] = 2; }
    }
    return { off: off, to: to, from: from, tim: tim, ei: ei, edir: edir };
  }

  function reverseAdj(adj, n) {
    var deg = new Int32Array(n), k;
    for (k = 0; k < adj.to.length; k++) deg[adj.to[k]]++;
    var off = new Int32Array(n + 1);
    for (var i = 0; i < n; i++) off[i + 1] = off[i] + deg[i];
    var slots = new Int32Array(adj.to.length), cur = Int32Array.from(off);
    for (k = 0; k < adj.to.length; k++) slots[cur[adj.to[k]]++] = k;
    return { off: off, slots: slots };
  }

  function heapPush(hf, hu, f, u) {
    hf.push(f); hu.push(u);
    var i = hf.length - 1;
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (hf[p] <= hf[i]) break;
      var tf = hf[p]; hf[p] = hf[i]; hf[i] = tf;
      var tu = hu[p]; hu[p] = hu[i]; hu[i] = tu; i = p;
    }
  }
  function heapPop(hf, hu) {
    var top = [hf[0], hu[0]], lf = hf.pop(), lu = hu.pop();
    if (hf.length) {
      hf[0] = lf; hu[0] = lu;
      var i = 0;
      for (;;) {
        var l = i * 2 + 1, r = l + 1, s = i;
        if (l < hf.length && hf[l] < hf[s]) s = l;
        if (r < hf.length && hf[r] < hf[s]) s = r;
        if (s === i) break;
        var tf = hf[s]; hf[s] = hf[i]; hf[i] = tf;
        var tu = hu[s]; hu[s] = hu[i]; hu[i] = tu; i = s;
      }
    }
    return top;
  }

  function dijkstra(adj, rev, source, reverse) {
    var n = adj.off.length - 1, dist = new Float64Array(n).fill(Infinity), done = new Uint8Array(n);
    var hf = [], hu = [];
    dist[source] = 0; heapPush(hf, hu, 0, source);
    while (hf.length) {
      var popped = heapPop(hf, hu), u = popped[1];
      if (done[u]) continue;
      done[u] = 1;
      if (!reverse) {
        for (var k = adj.off[u]; k < adj.off[u + 1]; k++) {
          var v = adj.to[k], nd = dist[u] + adj.tim[k];
          if (nd < dist[v]) { dist[v] = nd; heapPush(hf, hu, nd, v); }
        }
      } else {
        for (var j = rev.off[u]; j < rev.off[u + 1]; j++) {
          var slot = rev.slots[j], w = adj.from[slot], rd = dist[u] + adj.tim[slot];
          if (rd < dist[w]) { dist[w] = rd; heapPush(hf, hu, rd, w); }
        }
      }
    }
    return dist;
  }

  function buildAlt(g, adj, landmarkNodes) {
    var rev = reverseAdj(adj, g.lats.length), from = [], to = [];
    landmarkNodes.forEach(function (lm) {
      from.push(dijkstra(adj, rev, lm, false));
      to.push(dijkstra(adj, rev, lm, true));
    });
    return { landmarks: landmarkNodes.slice(), from: from, to: to };
  }

  function altLowerBound(alt, v, goal) {
    if (!alt) return 0;
    var best = 0;
    for (var i = 0; i < alt.landmarks.length; i++) {
      var a = alt.from[i][goal] - alt.from[i][v];
      var b = alt.to[i][v] - alt.to[i][goal];
      if (isFinite(a) && a > best) best = a;
      if (isFinite(b) && b > best) best = b;
    }
    return best;
  }

  function slotCost(g, adj, k, penMap, speedCapKmh) {
    var t = adj.tim[k];
    if (speedCapKmh) t = Math.max(t, g.eLen[adj.ei[k]] / (speedCapKmh * 1000 / 3600));
    return t * (penMap ? (penMap.get(adj.ei[k]) || 1) : 1);
  }

  function astarNode(g, adj, start, goal, forbid, penMap, speedCapKmh) {
    var n = g.lats.length, dist = new Float64Array(n).fill(Infinity),
      prev = new Int32Array(n).fill(-1), done = new Uint8Array(n), hf = [], hu = [], expanded = 0;
    var glat = g.lats[goal], glon = g.lons[goal], cosg = Math.cos(glat * Math.PI / 180);
    function h(v) { return 111320 * Math.hypot(g.lats[v] - glat, (g.lons[v] - glon) * cosg) / (130 * 1000 / 3600); }
    dist[start] = 0; heapPush(hf, hu, h(start), start);
    while (hf.length) {
      var u = heapPop(hf, hu)[1];
      if (done[u]) continue;
      done[u] = 1; expanded++;
      if (u === goal) break;
      for (var k = adj.off[u]; k < adj.off[u + 1]; k++) {
        if (forbid && forbid(adj.ei[k], adj.edir[k])) continue;
        var v = adj.to[k], nd = dist[u] + slotCost(g, adj, k, penMap, speedCapKmh);
        if (nd < dist[v]) { dist[v] = nd; prev[v] = k; heapPush(hf, hu, nd + h(v), v); }
      }
    }
    if (!isFinite(dist[goal])) return null;
    var slots = [], cur = goal;
    while (cur !== start) { var s = prev[cur]; if (s < 0) return null; slots.push(s); cur = adj.from[s]; }
    slots.reverse();
    return { time: dist[goal], slots: slots, expanded: expanded };
  }

  function bidirectionalAlt(g, adj, start, goal, forbid, penMap, speedCapKmh, alt) {
    if (start === goal) return { time: 0, slots: [], expanded: 0 };
    var n = g.lats.length, rev = adj._dkRev || (adj._dkRev = reverseAdj(adj, n));
    var distF = new Float64Array(n).fill(Infinity), distB = new Float64Array(n).fill(Infinity);
    var prevF = new Int32Array(n).fill(-1), nextB = new Int32Array(n).fill(-1);
    var doneF = new Uint8Array(n), doneB = new Uint8Array(n);
    var hf = [], hu = [], hb = [], hv = [], expanded = 0, mu = Infinity, meet = -1;
    distF[start] = 0; distB[goal] = 0;
    var hStartGoal = altLowerBound(alt, start, goal);
    var potCache = new Float64Array(n).fill(NaN);
    function potential(v) {
      var cached = potCache[v];
      if (cached === cached) return cached;
      var value = (altLowerBound(alt, v, goal) - altLowerBound(alt, start, v)) / 2;
      potCache[v] = value;
      return value;
    }
    heapPush(hf, hu, potential(start), start);
    heapPush(hb, hv, -potential(goal), goal);
    function cleanTop(h, nodes, dist, done, forward) {
      while (h.length) {
        var u = nodes[0], key = forward ? dist[u] + potential(u) : dist[u] - potential(u);
        if (!done[u] && h[0] <= key + 1e-9) return h[0];
        heapPop(h, nodes);
      }
      return Infinity;
    }
    while (hf.length && hb.length) {
      var topF = cleanTop(hf, hu, distF, doneF, true);
      var topB = cleanTop(hb, hv, distB, doneB, false);
      if (!isFinite(topF) || !isFinite(topB) || topF + topB >= mu - hStartGoal) break;
      if (topF <= topB) {
        var u = heapPop(hf, hu)[1];
        if (doneF[u]) continue;
        doneF[u] = 1; expanded++;
        if (isFinite(distB[u]) && distF[u] + distB[u] < mu) { mu = distF[u] + distB[u]; meet = u; }
        for (var k = adj.off[u]; k < adj.off[u + 1]; k++) {
          if (forbid && forbid(adj.ei[k], adj.edir[k])) continue;
          var v = adj.to[k], nd = distF[u] + slotCost(g, adj, k, penMap, speedCapKmh);
          if (nd < distF[v]) {
            distF[v] = nd; prevF[v] = k;
            heapPush(hf, hu, nd + potential(v), v);
            if (isFinite(distB[v]) && nd + distB[v] < mu) { mu = nd + distB[v]; meet = v; }
          }
        }
      } else {
        var x = heapPop(hb, hv)[1];
        if (doneB[x]) continue;
        doneB[x] = 1; expanded++;
        if (isFinite(distF[x]) && distF[x] + distB[x] < mu) { mu = distF[x] + distB[x]; meet = x; }
        for (var j = rev.off[x]; j < rev.off[x + 1]; j++) {
          var slot = rev.slots[j];
          if (forbid && forbid(adj.ei[slot], adj.edir[slot])) continue;
          var w = adj.from[slot], rd = distB[x] + slotCost(g, adj, slot, penMap, speedCapKmh);
          if (rd < distB[w]) {
            distB[w] = rd; nextB[w] = slot;
            heapPush(hb, hv, rd - potential(w), w);
            if (isFinite(distF[w]) && distF[w] + rd < mu) { mu = distF[w] + rd; meet = w; }
          }
        }
      }
    }
    if (!isFinite(mu) || meet < 0) return null;
    var slots = [], cur = meet, guard = 0;
    while (cur !== start) {
      var s = prevF[cur];
      if (s < 0 || ++guard > n + 5) return null;
      slots.push(s); cur = adj.from[s];
    }
    slots.reverse();
    cur = meet; guard = 0;
    while (cur !== goal) {
      var t = nextB[cur];
      if (t < 0 || ++guard > n + 5) return null;
      slots.push(t); cur = adj.to[t];
    }
    return { time: mu, slots: slots, expanded: expanded };
  }

  return {
    BASIC_MAX_CLS: BASIC_MAX_CLS, ADVANCED_MAX_CLS: ADVANCED_MAX_CLS,
    decodePack: decodePack, deriveBasicPack: deriveBasicPack, deriveAdvancedPack: deriveAdvancedPack,
    chooseLandmarks: chooseLandmarks, buildAdj: buildAdj, buildAlt: buildAlt,
    altLowerBound: altLowerBound, astarNode: astarNode, bidirectionalAlt: bidirectionalAlt
  };
});
