/* Goi dia diem tinh nhung trong code (places-manifest.js + places-band-*.js).
   window.dkPlacesNearby(lat, lon, radiusKm, kinds) -> [{name,lat,lon,kind,dist_km}]
   Tra ve null khi goi chua co loai duoc hoi (app dung duong lui Worker). */
(function () {
  var BASE = 'https://hbbwlcugkfbdkgmqnlsy.supabase.co/storage/v1/object/public/places/';
  var GATE = 'https://hbbwlcugkfbdkgmqnlsy.supabase.co/functions/v1/dk-gate?type=places&path=';
  // [v115] Qua cong de dem chung va chan quet, cong loi thi lui ve kho nhu cu.
  async function gateFetch(url) {
    try { var r = await fetch(GATE + encodeURIComponent(url.slice(BASE.length)), { cache: 'force-cache' }); if (r.ok) return r; } catch (e) {}
    return fetch(url, { cache: 'force-cache' });
  }
  var tileMem = new Map();
  var bandLoading = new Map();
  var manPromise = null;
  var man2Promise = null;

  /* Dem trong may nguoi dung (Cache Storage): F5/mo lai khong goi Supabase
     lay muc luc nua. Muc luc dung ngay ban da luu, chi kiem tra ban moi
     toi da 24 gio mot lan o nen; mat mang/kiem tra loi thi dung tiep ban
     luu. Chi tiet dia chi + ghim duong lui dem theo khu, gioi han so khu,
     khu cu nhat bi xoa khi vuot. Muc luc doi ban thi xoa dem chi tiet/ghim
     de khong hien dia chi cu. */
  var PLACES_CACHE = 'dk-places-v1';
  var MAN_TTL = 24 * 60 * 60 * 1000;
  var DETAIL_MAX = 120;
  var TILE_MAX = 120;
  var DATA_TTL = 72 * 60 * 60 * 1000;
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function placesCache() {
    if (typeof caches === 'undefined') return Promise.resolve(null);
    return caches.open(PLACES_CACHE).catch(function () { return null; });
  }
  function fingerprint(text) {
    var h = 5381;
    for (var i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
    return text.length + ':' + h.toString(36);
  }
  async function pruneCache(cache, prefix, max) {
    try {
      var keys = await cache.keys();
      var mine = keys.filter(function (r) {
        return prefix === 'places-detail/'
          ? r.url.indexOf('places-detail/') !== -1
          : (r.url.slice(-3) === '.gz' && r.url.indexOf('places-detail/') === -1);
      });
      for (var i = 0; i < mine.length - max; i++) await cache.delete(mine[i]);
    } catch (e) {}
  }
  async function clearDataEntries(cache) {
    try {
      var keys = await cache.keys();
      for (var i = 0; i < keys.length; i++) {
        if (keys[i].url.indexOf('manifest.json') === -1) await cache.delete(keys[i]);
      }
    } catch (e) {}
    tileMem.clear();
    if (typeof detailMem !== 'undefined') detailMem.clear();
  }
  // Tra Response tu dem (dong thoi dua khu vua dung xuong cuoi de xoa cu nhat dung nghia).
  async function cacheHit(cache, url) {
    if (!cache) return null;
    try {
      var hit = await cache.match(url);
      if (!hit) return null;
      var at = +(hit.headers.get('x-dk-at') || 0);
      if (at && Date.now() - at > DATA_TTL) { await cache.delete(url); return null; }
      var keep = hit.clone();
      cache.delete(url).then(function () { return cache.put(url, keep); }).catch(function () {});
      return hit;
    } catch (e) { return null; }
  }
  async function fetchAndStore(cache, url) {
    var res = await gateFetch(url);
    if (!res.ok) return null;
    if (cache) {
      try {
        var buf = await res.clone().arrayBuffer();
        var hdrs = new Headers(res.headers); hdrs.set('x-dk-at', String(Date.now()));
        await cache.put(url, new Response(buf, { status: res.status, headers: hdrs }));
      } catch (e) {}
    }
    return res;
  }
  /* Muc luc: co ban luu thi tra ngay; qua 24 gio moi kiem tra ban moi o nen
     (khong chan tim kiem/ghim), ban moi khac ban cu thi thay ban luu va
     xoa dem chi tiet/ghim. Chua co ban luu thi tai thang nhu truoc. */
  async function loadManifestCached(url, lsKey) {
    var cache = await placesCache();
    var hit = cache ? await cache.match(url).catch(function () { return null; }) : null;
    if (hit) {
      try {
        var text = await hit.clone().text();
        var man = JSON.parse(text);
        if (man && man.tiles) {
          var checkedAt = +(lsGet(lsKey) || 0);
          if (Date.now() - checkedAt >= MAN_TTL) {
            lsSet(lsKey, String(Date.now()));
            gateFetch(url).then(async function (res) {
              if (!res.ok) return;
              var freshText = await res.clone().text();
              var fresh = JSON.parse(freshText);
              if (!fresh || !fresh.tiles) return;
              if (fingerprint(freshText) !== fingerprint(text)) {
                if (cache) { await cache.put(url, res.clone()).catch(function () {}); await clearDataEntries(cache); }
                if (url === BASE + 'manifest.json') window.DK_PLACES_MANIFEST = fresh;
              }
            }).catch(function () {});
          }
          return man;
        }
      } catch (e) {}
    }
    // Chua co ban luu: neu vua kiem tra gan day ma khong co muc luc
    // (tang phu chua tai len) thi khong goi lai trong 24 gio.
    var lastTry = +(lsGet(lsKey) || 0);
    if (lastTry && Date.now() - lastTry < MAN_TTL && lsGet(lsKey + ':none')) return null;
    try {
      var res2 = await fetchAndStore(cache, url);
      lsSet(lsKey, String(Date.now()));
      if (!res2) { lsSet(lsKey + ':none', '1'); return null; }
      lsSet(lsKey + ':none', '');
      var man2 = await res2.json();
      return (man2 && man2.tiles) ? man2 : null;
    } catch (e) { return null; }
  }
  /* File du lieu theo khu (chi tiet/ghim duong lui): dem truoc, chua co
     moi tai va luu; mat mang ma da co dem thi van dung duoc. */
  async function loadDataCached(url, prefix, max) {
    var cache = await placesCache();
    var hit = await cacheHit(cache, url);
    if (hit) return hit;
    var res = await fetchAndStore(cache, url);
    if (res && cache) pruneCache(cache, prefix, max);
    return res;
  }
  // Tang phu chi hien khi phong to tu muc nay: pin loi hien tu zoom 14,
  // nhan ten hien tu zoom 15, tang phu thap hon nen de zoom 16 cho do roi.
  var SECONDARY_MIN_ZOOM = 16.5;

  async function getManifest() {
    if (window.DK_PLACES_MANIFEST && window.DK_PLACES_MANIFEST.tiles) return window.DK_PLACES_MANIFEST;
    if (!manPromise) {
      manPromise = loadManifestCached(BASE + 'manifest.json', 'dkPlacesManAt').then(function (m) {
        if (m && m.tiles) window.DK_PLACES_MANIFEST = m;
        return m;
      }).catch(function () { return null; });
    }
    return manPromise;
  }

  // Manifest tang phu nam o tien to secondary/ tren cung bucket.
  // Chua tai len thi tra null va app chay nhu cu chi voi tang loi.
  async function getSecondaryManifest() {
    if (!man2Promise) {
      man2Promise = loadManifestCached(BASE + 'secondary/manifest.json', 'dkPlacesMan2At').catch(function () { return null; });
    }
    return man2Promise;
  }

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

  async function loadTile(key, man, prefix) {
    var cacheKey = (prefix || '') + key;
    if (tileMem.has(cacheKey)) return tileMem.get(cacheKey);
    var p = (async function () {
      var info = man.tiles[key];
      if (!prefix && info && info.f) {
        await loadBand(info.f);
        var b64 = window.DK_PLACES_PACKS && window.DK_PLACES_PACKS[key];
        if (b64) {
          var bin = atob(b64);
          var bytes = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return gunzipToRows(bytes.buffer);
        }
      }
      // Duong lui: dem trong may truoc, chua co moi tai tu may chu.
      try {
        var res = await loadDataCached(BASE + (prefix || '') + key + '.gz', '.gz', TILE_MAX);
        if (!res) return [];
        return gunzipToRows(await res.arrayBuffer());
      } catch (e) { return []; }
    })().catch(function () { return []; });
    tileMem.set(cacheKey, p);
    while (tileMem.size > 8) { var _old = tileMem.keys().next().value; if (_old === cacheKey) break; tileMem.delete(_old); }
    return p;
  }

  function normVi(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
  }
  var KIND_KEYS = [
    ['bank', ['ngan hang', 'nganhang']],
    ['atm', ['atm']],
    ['coffee', ['ca phe', 'caphe', 'cafe', 'coffee']],
    ['gas', ['cay xang', 'cay xan', 'tram xang', 'xang dau', 'xang']],
    ['pharmacy', ['nha thuoc', 'nhathuoc']],
    ['hospital', ['benh vien', 'phong kham', 'tram y te']],
    ['repair', ['sua xe', 'va lop', 'garage']],
    ['carwash', ['rua xe']],
    ['parking', ['bai do xe', 'bai do', 'do xe', 'giu xe']],
    ['convenience', ['tien loi', 'sieu thi', 'tap hoa']],
    ['police', ['cong an', 'don cong an']],
    ['rental', ['thue xe']],
    ['fire', ['cuu hoa']],
    ['restroom', ['nha ve sinh', 've sinh']],
    ['restaurant', ['nha hang', 'quan an', 'quan com']],
    ['supermarket', ['sieu thi']],
    ['hotel', ['khach san', 'nha nghi']],
    ['ev', ['tram sac', 'sac dien', 'sac xe', 'vinfast']],
    ['ev_bike', ['sac xe may', 'tram sac xe may']],
    ['battery_swap', ['doi pin', 'tu doi pin', 'tram doi pin', 'thay pin']],
    ['school', ['truong hoc', 'truong', 'dai hoc', 'mam non']],
    ['post', ['buu dien', 'buu cuc']],
    ['bus_station', ['ben xe']],
    ['train_station', ['ga tau', 'ga xe lua', 'nha ga']],
    ['worship', ['chua', 'nha tho', 'den', 'thanh duong']],
    ['shopping', ['mua sam', 'cua hang', 'thoi trang', 'dien may', 'dien thoai', 'qua tang', 'hoa tuoi']],
    ['beauty', ['lam dep', 'toc', 'nail', 'salon', 'tham my']],
    ['wellness', ['spa', 'massage', 'xong hoi']],
    ['entertainment', ['giai tri', 'karaoke', 'rap phim', 'cinema', 'bar', 'club', 'bao tang', 'cong vien']],
    ['sport', ['the thao', 'gym', 'phong tap', 'san bong', 'ho boi', 'yoga']],
    ['clinic', ['phong kham', 'nha khoa', 'rang ham mat', 'xet nghiem']],
    ['government', ['uy ban', 'co quan', 'hanh chinh', 'toa an']],
    ['car_dealer', ['showroom', 'dai ly xe', 'o to', 'xe may']],
    ['travel', ['du lich', 'tour', 've may bay', 'phong ve']],
    ['realestate', ['bat dong san', 'nha dat', 'can ho']],
    ['services', ['dich vu', 'van phong', 'cong ty']],
    ['pet', ['thu cung', 'thu y', 'cho meo']],
    ['farm', ['nong trai', 'trang trai']],
    ['airport', ['san bay']],
    ['rest_stop', ['tram dung nghi', 'dung chan', 'tram dung', 'rest stop']]
  ];
  /* Tim trong goi dia diem: khop ten (uu tien) + khop loai theo tu khoa.
     Tra ve [{name,lat,lon,kind,dist_km,byName}] hoac [] (khong tra null). */
  window.dkPlacesSearch = async function (query, lat, lon) {
    try {
      var man = await getManifest();
      if (!man || !man.tiles || lat == null || lon == null) return [];
      var qn = normVi(query);
      if (qn.length < 2) return [];
      var qns = qn.replace(/\s+/g, '');
      var qtokens = qn.split(/\s+/).filter(function (t) { return t.length >= 2; });
      var kinds = [];
      for (var i = 0; i < KIND_KEYS.length; i++) {
        var ks = KIND_KEYS[i][1];
        for (var j = 0; j < ks.length; j++) {
          if (qn.includes(ks[j]) || qns.includes(ks[j].replace(/\s+/g, ''))) { if (man.kinds && man.kinds[KIND_KEYS[i][0]]) kinds.push(KIND_KEYS[i][0]); break; }
        }
      }
      var kindSet = new Set(kinds);
      var cell = man.cell || 0.25;
      function tileKeys(manX, radiusKm) {
        var dLat = radiusKm / 111.0;
        var dLon = radiusKm / (111.0 * Math.cos(lat * Math.PI / 180));
        var keys = [];
        for (var a = Math.floor((lat - dLat) / cell); a <= Math.floor((lat + dLat) / cell); a++) {
          for (var b = Math.floor((lon - dLon) / cell); b <= Math.floor((lon + dLon) / cell); b++) {
            var k = a + '_' + b;
            if (manX.tiles[k]) keys.push(k);
          }
        }
        return keys;
      }
      function scanRows(lists, radiusKm, nameHits, kindHits, seen, tier) {
        for (var x = 0; x < lists.length; x++) {
          var rows = lists[x];
          for (var y = 0; y < rows.length; y++) {
            var r = rows[y];
            var d = hav(lat, lon, r.lat, r.lon);
            if (d > radiusKm) continue;
            var nn = normVi(r.name);
            var phrase = nn.includes(qn) || (qns.length >= 4 && nn.replace(/\s+/g, '').includes(qns));
            var score = 0;
            for (var t = 0; t < qtokens.length; t++) { if (nn.includes(qtokens[t])) score++; }
            var key = r.name + '|' + r.lat + '|' + r.lon;
            if (phrase || score >= Math.max(2, qtokens.length - 1)) {
              if (!seen[key]) { seen[key] = 1; nameHits.push({ name: r.name, lat: r.lat, lon: r.lon, kind: r.kind, dist_km: Math.round(d * 100) / 100, byName: true, tier: tier, _score: phrase ? 99 : score }); }
            } else if (kindSet.has(r.kind)) {
              if (!seen[key]) { seen[key] = 1; kindHits.push({ name: r.name, lat: r.lat, lon: r.lon, kind: r.kind, dist_km: Math.round(d * 100) / 100, byName: false, tier: tier }); }
            }
          }
        }
      }
      var nameHits = [], kindHits = [], seen = {};
      var stages = [30, 150, 600];
      async function scanTier(manX, prefix, tier) {
        for (var s = 0; s < stages.length; s++) {
          var keys = tileKeys(manX, stages[s]);
          if (!keys.length) continue;
          var lists = await Promise.all(keys.map(function (k) { return loadTile(k, manX, prefix); }));
          scanRows(lists, stages[s], nameHits, s === 0 ? kindHits : [], seen, tier);
          if (nameHits.length >= 5) break;
        }
      }
      await scanTier(man, '', 'core');
      // Tang phu chi khi tang loi khong ra ket qua nao.
      if (!nameHits.length && !kindHits.length) {
        var man2 = await getSecondaryManifest();
        if (man2) await scanTier(man2, 'secondary/', 'secondary');
      }
      nameHits.sort(function (p, q2) { return (q2._score - p._score) || (p.dist_km - q2.dist_km); });
      kindHits.sort(function (p, q2) { return p.dist_km - q2.dist_km; });
      return nameHits.slice(0, 30).concat(kindHits.slice(0, 30)).slice(0, 40).map(function (r) { return { name: r.name, lat: r.lat, lon: r.lon, kind: r.kind, dist_km: r.dist_km, byName: r.byName }; });
    } catch (e) { return []; }
  };

  window.dkPlacesNearby = async function (lat, lon, radiusKm, kinds) {
    try {
      var man = await getManifest();
      if (!man || !man.tiles) return null;
      var kindSet = (kinds && kinds.length) ? new Set(kinds) : null;
      if (kindSet && man.kinds) {
        for (var kk of kindSet) { if (!man.kinds[kk]) return null; }
      }
      var cell = man.cell || 0.25;
      var dLat = radiusKm / 111.0;
      var dLon = radiusKm / (111.0 * Math.cos(lat * Math.PI / 180));
      async function collect(manX, prefix, tier) {
        var keys = [];
        for (var a = Math.floor((lat - dLat) / cell); a <= Math.floor((lat + dLat) / cell); a++) {
          for (var b = Math.floor((lon - dLon) / cell); b <= Math.floor((lon + dLon) / cell); b++) {
            var k = a + '_' + b;
            if (manX.tiles[k]) keys.push(k);
          }
        }
        if (!keys.length) return null;
        var lists = await Promise.all(keys.map(function (k) { return loadTile(k, manX, prefix); }));
        var found = [];
        for (var i = 0; i < lists.length; i++) {
          var rows = lists[i];
          for (var j = 0; j < rows.length; j++) {
            var r = rows[j];
            if (kindSet && !kindSet.has(r.kind)) continue;
            var d = hav(lat, lon, r.lat, r.lon);
            if (d <= radiusKm) found.push({ name: r.name, lat: r.lat, lon: r.lon, kind: r.kind, dist_km: Math.round(d * 100) / 100, tier: tier });
          }
        }
        return found;
      }
      var out = await collect(man, '', 'core');
      if (!out) return null;
      // Quanh day khong co diem loi nao thi moi lay tang phu.
      if (!out.length) {
        var man2 = await getSecondaryManifest();
        if (man2) {
          var out2 = await collect(man2, 'secondary/', 'secondary');
          if (out2) out = out2;
        }
      }
      var CHAINS = ['lotte', 'big c', 'go!', 'coopmart', 'co.op', 'vinmart', 'winmart', 'bach hoa xanh', 'aeon', 'mega market', 'emart', 'kingfood', 'satramart', 'gs25', 'circle k', 'familymart', '7-eleven', 'ministop', 'long chau', 'pharmacity', 'an khang', 'trung son', 'highlands', 'the coffee house', 'phuc long', 'starbucks', 'vinfast', 'petrolimex', 'pvoil'];
      function isChain(nm) { var n = normVi(nm || ''); for (var ci = 0; ci < CHAINS.length; ci++) { if (n.indexOf(CHAINS[ci]) !== -1) return 1; } return 0; }
      out.sort(function (x, y) { return (isChain(y.name) - isChain(x.name)) || (x.dist_km - y.dist_km); });
      return out.slice(0, 120);
    } catch (e) {
      return null;
    }
  };

  /* Lay diem trong khung ban do de ve icon: bounds {west,south,east,north}.
     zoom >= SECONDARY_MIN_ZOOM thi them tang phu vao cho con trong cua cap. */
  var lastBoundsSig = '', lastBoundsRows = null;
  window.dkPlacesTilesForBounds = async function (bounds, kinds, cap, zoom) {
    var sig = [bounds.west, bounds.south, bounds.east, bounds.north].map(function (v) { return Math.round(v * 400); }).join(',') + '|' + (kinds || []).join('.') + '|' + (zoom >= SECONDARY_MIN_ZOOM ? 1 : 0);
    if (sig === lastBoundsSig && lastBoundsRows) return lastBoundsRows;
    try {
      var man = await getManifest();
      if (!man || !man.tiles) return [];
      var kindSet = (kinds && kinds.length) ? new Set(kinds) : null;
      var cell = man.cell || 0.25;
      var max = cap || 1500;
      if (zoom != null && zoom < 15) max = Math.min(max, 300);
      var out = [];
      var seen = {};
      async function collectBounds(manX, prefix, tier) {
        var keys = [];
        for (var a = Math.floor(bounds.south / cell); a <= Math.floor(bounds.north / cell); a++) {
          for (var b = Math.floor(bounds.west / cell); b <= Math.floor(bounds.east / cell); b++) {
            var k = a + '_' + b;
            if (manX.tiles[k]) keys.push(k);
          }
        }
        if (!keys.length || keys.length > 24) return;
        var lists = await Promise.all(keys.map(function (k) { return loadTile(k, manX, prefix); }));
        for (var i = 0; i < lists.length; i++) {
          var rows = lists[i];
          for (var j = 0; j < rows.length; j++) {
            var r = rows[j];
            if (kindSet && !kindSet.has(r.kind)) continue;
            if (r.lat < bounds.south || r.lat > bounds.north || r.lon < bounds.west || r.lon > bounds.east) continue;
            var key = r.name + '|' + r.lat + '|' + r.lon;
            if (seen[key]) continue;
            seen[key] = 1;
            out.push({ name: r.name, lat: r.lat, lon: r.lon, kind: r.kind, tier: tier });
            if (out.length >= max) return;
          }
        }
      }
      await collectBounds(man, '', 'core');
      if (zoom != null && zoom >= SECONDARY_MIN_ZOOM && out.length < max) {
        var man2 = await getSecondaryManifest();
        if (man2) await collectBounds(man2, 'secondary/', 'secondary');
      }
      lastBoundsSig = sig; lastBoundsRows = out;
      return out;
    } catch (e) { return []; }
  };

  /* Thong tin chi tiet (dia chi/dien thoai/web) theo o luoi: places-detail/<key>.gz
     Dong: ten \t latE5 \t lonE5 \t dia chi \t dien thoai \t web. Tai theo o khi bam diem. */
  var detailMem = new Map();
  async function loadDetailTile(key) {
    if (detailMem.has(key)) return detailMem.get(key);
    var p = (async function () {
      try {
        if (typeof DecompressionStream === 'undefined') return [];
        var res = await loadDataCached(BASE + 'places-detail/' + key + '.gz', 'places-detail/', DETAIL_MAX);
        if (!res) return [];
        var text = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).text();
        var rows = [];
        var lines = text.split('\n');
        for (var i = 0; i < lines.length; i++) {
          if (!lines[i]) continue;
          var f = lines[i].split('\t');
          if (f.length < 3) continue;
          rows.push({ name: f[0], lat: (+f[1]) / 1e5, lon: (+f[2]) / 1e5, address: f[3] || '', phone: f[4] || '', website: f[5] || '' });
        }
        return rows;
      } catch (e) { return []; }
    })().catch(function () { return []; });
    detailMem.set(key, p);
    while (detailMem.size > 8) { var _od = detailMem.keys().next().value; if (_od === key) break; detailMem.delete(_od); }
    return p;
  }

  /* Tra thong tin chi tiet cho 1 diem: khop toa do (5 chu so) + ten chuan hoa. Tra null neu khong co. */
  window.dkPlacesDetail = async function (name, lat, lon) {
    try {
      var man = await getManifest();
      var cell = (man && man.cell) || 0.25;
      var key = Math.floor(lat / cell) + '_' + Math.floor(lon / cell);
      var rows = await loadDetailTile(key);
      if (!rows.length) return null;
      var qn = normVi(name || '');
      var best = null, bestScore = -1;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var dLat = Math.abs(r.lat - lat), dLon = Math.abs(r.lon - lon);
        if (dLat > 0.002 || dLon > 0.002) continue;
        var score = 0;
        if (dLat < 0.00005 && dLon < 0.00005) score += 2;
        if (qn && normVi(r.name) === qn) score += 3;
        else if (qn && (normVi(r.name).indexOf(qn) >= 0 || qn.indexOf(normVi(r.name)) >= 0)) score += 1;
        if (score > bestScore) { bestScore = score; best = r; }
      }
      return bestScore >= 2 ? best : null;
    } catch (e) { return null; }
  };
})();
