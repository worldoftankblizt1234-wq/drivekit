/* Goi dia diem tinh (places packs) — tim quanh day tren may, thay truy van D1.
   Du lieu: cac o luoi 0.25 do tren Tigris qua Worker birthday-maps /api/places/.
   window.dkPlacesNearby(lat, lon, radiusKm, kinds) -> [{name,lat,lon,kind,dist_km}]
   Tra ve null khi goi chua san sang (app se dung duong lui Worker D1). */
(function () {
  var BASE = 'https://birthday-maps.worldoftankblizt1234.workers.dev/api/places/';
  var CACHE_NAME = 'drivekit-places-v1';
  var manifestP = null;
  var tileMem = new Map();

  function hav(lat1, lon1, lat2, lon2) {
    var R = 6371, t = Math.PI / 180;
    var a = Math.sin((lat2 - lat1) * t / 2) ** 2 + Math.cos(lat1 * t) * Math.cos(lat2 * t) * Math.sin((lon2 - lon1) * t / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  async function loadManifest() {
    if (!manifestP) {
      manifestP = (async function () {
        try {
          var cache = await caches.open(CACHE_NAME);
          var hit = await cache.match(BASE + 'manifest.json');
          if (hit) { try { return await hit.clone().json(); } catch (e) {} }
        } catch (e) {}
        var res = await fetch(BASE + 'manifest.json');
        if (!res.ok) throw new Error('manifest ' + res.status);
        var man = await res.json();
        try { var c2 = await caches.open(CACHE_NAME); await c2.put(BASE + 'manifest.json', new Response(JSON.stringify(man), { headers: { 'Content-Type': 'application/json' } })); } catch (e) {}
        return man;
      })().catch(function (e) { manifestP = null; throw e; });
    }
    return manifestP;
  }

  async function loadTile(key, man) {
    if (tileMem.has(key)) return tileMem.get(key);
    var p = (async function () {
      var url = BASE + key + '.gz';
      var buf = null;
      try {
        var cache = await caches.open(CACHE_NAME);
        var hit = await cache.match(url);
        if (hit) buf = await hit.arrayBuffer();
      } catch (e) {}
      if (!buf) {
        var res = await fetch(url);
        if (!res.ok) return [];
        buf = await res.arrayBuffer();
        try { var c2 = await caches.open(CACHE_NAME); await c2.put(url, new Response(buf.slice(0), { headers: { 'Content-Type': 'application/gzip' } })); } catch (e) {}
      }
      var text;
      if (typeof DecompressionStream !== 'undefined') {
        var stream = new Response(buf).body.pipeThrough(new DecompressionStream('gzip'));
        text = await new Response(stream).text();
      } else {
        return [];
      }
      var rows = [];
      var lines = text.split('\n');
      for (var i = 0; i < lines.length; i++) {
        if (!lines[i]) continue;
        var f = lines[i].split('\t');
        if (f.length < 4) continue;
        rows.push({ name: f[0], lat: (+f[1]) / 1e5, lon: (+f[2]) / 1e5, kind: f[3] });
      }
      return rows;
    })().catch(function () { return []; });
    tileMem.set(key, p);
    return p;
  }

  window.dkPlacesNearby = async function (lat, lon, radiusKm, kinds) {
    try {
      var man = await loadManifest();
      if (!man || !man.tiles) return null;
      var cell = man.cell || 0.25;
      var dLat = radiusKm / 111.0;
      var dLon = radiusKm / (111.0 * Math.cos(lat * Math.PI / 180));
      var keys = [];
      for (var a = Math.floor((lat - dLat) / cell); a <= Math.floor((lat + dLat) / cell); a++) {
        for (var b = Math.floor((lon - dLon) / cell); b <= Math.floor((lon + dLon) / cell); b++) {
          var k = a + '_' + b;
          if (man.tiles[k]) keys.push(k);
        }
      }
      if (!keys.length) return null;
      var kindSet = (kinds && kinds.length) ? new Set(kinds) : null;
      // Goi chua co loai duoc hoi -> tra null de app dung duong lui Worker.
      if (kindSet && man.kinds) {
        for (var kk of kindSet) { if (!man.kinds[kk]) return null; }
      }
      var lists = await Promise.all(keys.map(function (k) { return loadTile(k, man); }));
      var out = [];
      for (var i = 0; i < lists.length; i++) {
        var rows = lists[i];
        for (var j = 0; j < rows.length; j++) {
          var r = rows[j];
          if (kindSet && !kindSet.has(r.kind)) continue;
          var d = hav(lat, lon, r.lat, r.lon);
          if (d <= radiusKm) out.push({ name: r.name, lat: r.lat, lon: r.lon, kind: r.kind, dist_km: Math.round(d * 100) / 100 });
        }
      }
      out.sort(function (x, y) { return x.dist_km - y.dist_km; });
      return out.slice(0, 50);
    } catch (e) {
      return null;
    }
  };
})();
