/* Goi dia diem tinh nhung trong code (places-manifest.js + places-band-*.js).
   window.dkPlacesNearby(lat, lon, radiusKm, kinds) -> [{name,lat,lon,kind,dist_km}]
   Tra ve null khi goi chua co loai duoc hoi (app dung duong lui Worker). */
(function () {
  var BASE = 'https://birthday-maps.worldoftankblizt1234.workers.dev/api/places/';
  var tileMem = new Map();
  var bandLoading = new Map();

  function hav(lat1, lon1, lat2, lon2) {
    var R = 6371, t = Math.PI / 180;
    var a = Math.sin((lat2 - lat1) * t / 2) ** 2 + Math.cos(lat1 * t) * Math.cos(lat2 * t) * Math.sin((lon2 - lon1) * t / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  function loadBand(file) {
    if (!bandLoading.has(file)) {
      bandLoading.set(file, new Promise(function (resolve) {
        var s = document.createElement('script');
        s.src = file;
        s.onload = function () { resolve(true); };
        s.onerror = function () { resolve(false); };
        document.head.appendChild(s);
      }));
    }
    return bandLoading.get(file);
  }

  async function gunzipToRows(buf) {
    if (typeof DecompressionStream === 'undefined') return [];
    var text = await new Response(new Response(buf).body.pipeThrough(new DecompressionStream('gzip'))).text();
    var rows = [];
    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      if (!lines[i]) continue;
      var f = lines[i].split('\t');
      if (f.length < 4) continue;
      rows.push({ name: f[0], lat: (+f[1]) / 1e5, lon: (+f[2]) / 1e5, kind: f[3] });
    }
    return rows;
  }

  async function loadTile(key, man) {
    if (tileMem.has(key)) return tileMem.get(key);
    var p = (async function () {
      var info = man.tiles[key];
      if (info && info.f) {
        await loadBand(info.f);
        var b64 = window.DK_PLACES_PACKS && window.DK_PLACES_PACKS[key];
        if (b64) {
          var bin = atob(b64);
          var bytes = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return gunzipToRows(bytes.buffer);
        }
      }
      // Duong lui: tai goi tu may chu.
      try {
        var res = await fetch(BASE + key + '.gz');
        if (!res.ok) return [];
        return gunzipToRows(await res.arrayBuffer());
      } catch (e) { return []; }
    })().catch(function () { return []; });
    tileMem.set(key, p);
    return p;
  }

  window.dkPlacesNearby = async function (lat, lon, radiusKm, kinds) {
    try {
      var man = window.DK_PLACES_MANIFEST;
      if (!man || !man.tiles) return null;
      var kindSet = (kinds && kinds.length) ? new Set(kinds) : null;
      if (kindSet && man.kinds) {
        for (var kk of kindSet) { if (!man.kinds[kk]) return null; }
      }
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
