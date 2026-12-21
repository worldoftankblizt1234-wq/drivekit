/* Duong Viet - Nhap tuyen tu tep (.gpx/.kml/.kmz/.tcx/.geojson)
   va dan link Google Maps / Apple Maps. Phan tich ngay tren may,
   khong tai tep len may chu. */
(function () {
  'use strict';

  function haversine(a, b) {
    var R = 6371000, dLat = (b[1] - a[1]) * Math.PI / 180, dLng = (b[0] - a[0]) * Math.PI / 180;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a[1] * Math.PI / 180) * Math.cos(b[1] * Math.PI / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(s));
  }
  function routeLength(coords) {
    var t = 0; for (var i = 1; i < coords.length; i++) t += haversine(coords[i - 1], coords[i]);
    return t;
  }
  function valid(lng, lat) { return isFinite(lng) && isFinite(lat) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0); }

  function parseGpx(text) {
    var coords = [], re = /<(?:trkpt|rtept|wpt)\b[^>]*\blat="(-?[\d.]+)"[^>]*\blon="(-?[\d.]+)"/g, m;
    while ((m = re.exec(text))) { var lat = +m[1], lng = +m[2]; if (valid(lng, lat)) coords.push([lng, lat]); }
    if (!coords.length) { // thu tu lon truoc lat
      re = /<(?:trkpt|rtept|wpt)\b[^>]*\blon="(-?[\d.]+)"[^>]*\blat="(-?[\d.]+)"/g;
      while ((m = re.exec(text))) { var lng2 = +m[1], lat2 = +m[2]; if (valid(lng2, lat2)) coords.push([lng2, lat2]); }
    }
    return coords;
  }
  function parseTcx(text) {
    var coords = [], re = /<LatitudeDegrees>(-?[\d.]+)<\/LatitudeDegrees>\s*<LongitudeDegrees>(-?[\d.]+)<\/LongitudeDegrees>/g, m;
    while ((m = re.exec(text))) { var lat = +m[1], lng = +m[2]; if (valid(lng, lat)) coords.push([lng, lat]); }
    return coords;
  }
  function parseKml(text) {
    var coords = [], re = /<coordinates>([\s\S]*?)<\/coordinates>/g, m;
    while ((m = re.exec(text))) {
      m[1].trim().split(/\s+/).forEach(function (tuple) {
        var p = tuple.split(','); if (p.length >= 2) { var lng = +p[0], lat = +p[1]; if (valid(lng, lat)) coords.push([lng, lat]); }
      });
    }
    return coords;
  }
  function parseGeoJson(text) {
    var data = JSON.parse(text), coords = [];
    function line(c) { (c || []).forEach(function (p) { if (Array.isArray(p) && valid(+p[0], +p[1])) coords.push([+p[0], +p[1]]); }); }
    function walk(g) {
      if (!g) return;
      if (g.type === 'LineString') line(g.coordinates);
      else if (g.type === 'MultiLineString') (g.coordinates || []).forEach(line);
      else if (g.type === 'Point') line([g.coordinates]);
      else if (g.type === 'MultiPoint') line(g.coordinates);
      else if (g.type === 'Feature') walk(g.geometry);
      else if (g.type === 'FeatureCollection') (g.features || []).forEach(walk);
      else if (g.type === 'GeometryCollection') (g.geometries || []).forEach(walk);
    }
    walk(data);
    return coords;
  }
  function parseText(name, text) {
    var ext = (String(name || '').split('.').pop() || '').toLowerCase();
    if (ext === 'gpx') return parseGpx(text);
    if (ext === 'tcx') return parseTcx(text);
    if (ext === 'kml') return parseKml(text);
    if (ext === 'geojson' || ext === 'json') return parseGeoJson(text);
    // khong ro duoi: doan theo noi dung
    var t = text.trim();
    if (t[0] === '{') return parseGeoJson(text);
    if (/<gpx[\s>]/i.test(t)) return parseGpx(text);
    if (/TrainingCenterDatabase/i.test(t)) return parseTcx(text);
    if (/<kml[\s>]/i.test(t)) return parseKml(text);
    return [];
  }

  /* KMZ = zip chua KML. Doc bang zip local header, giai nen deflate. */
  function unzipKml(buffer, inflate) {
    var bytes = new Uint8Array(buffer), view = new DataView(buffer), off = 0, entries = [];
    while (off + 30 <= bytes.length && view.getUint32(off, true) === 0x04034b50) {
      var method = view.getUint16(off + 8, true);
      var compSize = view.getUint32(off + 18, true);
      var nameLen = view.getUint16(off + 26, true);
      var extraLen = view.getUint16(off + 28, true);
      var name = new TextDecoder().decode(bytes.subarray(off + 30, off + 30 + nameLen));
      var dataStart = off + 30 + nameLen + extraLen;
      entries.push({ name: name, method: method, data: bytes.subarray(dataStart, dataStart + compSize) });
      off = dataStart + compSize;
    }
    var kml = entries.filter(function (e) { return /\.kml$/i.test(e.name); })[0] || entries[0];
    if (!kml) return Promise.reject(new Error('KMZ khong co tep KML'));
    if (kml.method === 0) return Promise.resolve(new TextDecoder().decode(kml.data));
    if (kml.method === 8) return inflate(kml.data).then(function (buf) { return new TextDecoder().decode(buf); });
    return Promise.reject(new Error('KMZ nen kieu khong ho tro'));
  }
  function browserInflate(data) {
    var ds = new DecompressionStream('deflate-raw');
    return new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer();
  }

  function coordPair(s) {
    if (!s) return null;
    var m = String(s).match(/(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
    if (!m) return null;
    var lat = +m[1], lng = +m[2];
    return valid(lng, lat) ? [lng, lat] : null;
  }
  /* Trich toa do tu link dai Google/Apple Maps. Tra {coords, namesOnly} */
  function parseMapLink(raw) {
    var url = String(raw || '').trim(), coords = [];
    var decoded = url; try { decoded = decodeURIComponent(url); } catch (e) {}
    var q = {};
    var qi = decoded.indexOf('?');
    if (qi >= 0) decoded.slice(qi + 1).split('&').forEach(function (kv) {
      var i = kv.indexOf('='); if (i > 0) q[kv.slice(0, i)] = kv.slice(i + 1).replace(/\+/g, ' ');
    });
    // Google /dir/diem-di/diem-den/...
    var dir = decoded.match(/\/dir\/([^/]+)\/([^/@]+)/);
    if (dir) { [dir[1], dir[2]].forEach(function (p) { var c = coordPair(p); if (c) coords.push(c); }); }
    ['origin', 'destination', 'saddr', 'daddr'].forEach(function (k) {
      var c = coordPair(q[k]); if (c && !coords.some(function (x) { return x[0] === c[0] && x[1] === c[1]; })) coords.push(c);
    });
    if (!coords.length) {
      var c2 = coordPair(q.q) || coordPair(q.ll) || coordPair(q.center) || coordPair(q.query);
      if (c2) coords.push(c2);
    }
    if (!coords.length) {
      var d34 = decoded.match(/!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/);
      if (d34 && valid(+d34[2], +d34[1])) coords.push([+d34[2], +d34[1]]);
    }
    if (!coords.length) {
      var at = decoded.match(/@(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/);
      if (at && valid(+at[2], +at[1])) coords.push([+at[2], +at[1]]);
    }
    var namesOnly = !coords.length && !!(q.q || q.daddr || q.destination || q.query);
    return { coords: coords, namesOnly: namesOnly };
  }
  function isShortLink(url) { return /https?:\/\/(maps\.app\.goo\.gl\/|goo\.gl\/maps\/)/.test(String(url || '')); }
  var LINK_WORKER = 'https://dk-link.minhadof1.workers.dev/resolve';
  function resolveShortLink(url) {
    // Uu tien ham chung cua app.js: link khong toa do thi tra ten dia diem.
    if (typeof window !== 'undefined' && window.dkResolveShortMapsLink) return window.dkResolveShortMapsLink(url);
    return fetch(LINK_WORKER, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: String(url).trim() }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.ok) throw new Error((j && j.message) || 'Không mở được link rút gọn.'); return j; }); });
  }

  var api = { resolveShortLink: resolveShortLink, isShortLink: isShortLink, parseText: parseText, parseGpx: parseGpx, parseTcx: parseTcx, parseKml: parseKml, parseGeoJson: parseGeoJson, parseMapLink: parseMapLink, unzipKml: unzipKml, routeLength: routeLength, haversine: haversine };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  window.DKRouteImport = api;

  /* ===== Giao dien ===== */
  var SRC = 'dk-imported-route', markers = [];
  function el(tag, css, html) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (html != null) e.innerHTML = html; return e; }

  var btn = el('button',
    'position:fixed;right:12px;bottom:150px;z-index:1200;display:flex;align-items:center;gap:6px;' +
    'background:#ffffff;color:#0f172a;border:0;border-radius:999px;padding:9px 14px;' +
    'font:600 13px system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.28);cursor:pointer',
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"><circle cx="5" cy="19" r="2.4"/><circle cx="19" cy="5" r="2.4"/><path d="M7.4 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h.6"/></svg>Nhập tuyến');
  btn.id = 'dkRouteImportBtn';
  btn.setAttribute('aria-label', 'Nhập tuyến từ tệp hoặc link');

  var sheet = el('div',
    'position:fixed;left:10px;right:10px;bottom:86px;z-index:1201;background:#ffffff;color:#1f2937;' +
    'border-radius:16px;box-shadow:0 6px 28px rgba(0,0,0,.32);padding:8px 16px 14px;display:none;' +
    'font:400 14px system-ui,sans-serif;max-height:46vh;overflow:auto');
  sheet.id = 'dkRouteImportSheet';
  sheet.innerHTML =
    '<div style="width:38px;height:4px;border-radius:2px;background:#cbd5e1;margin:2px auto 10px"></div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center">' +
    '<b style="font-size:15px">Nhập tuyến</b>' +
    '<button id="dkRiClose" aria-label="Đóng" style="border:0;background:none;font-size:20px;color:#0f172a;cursor:pointer;line-height:1">×</button></div>' +
    '<p style="margin:6px 0 10px;color:#475569;font-size:13px">Chọn tệp tuyến .gpx, .kml, .kmz, .tcx, .geojson từ điện thoại, hoặc dán link Google Maps / Apple Maps. Tệp được đọc ngay trên máy, không tải lên máy chủ.</p>' +
    '<label style="display:block;background:#0f172a;color:#ffffff;text-align:center;border-radius:10px;padding:11px;font-weight:700;cursor:pointer">Chọn tệp tuyến' +
    '<input id="dkRiFile" type="file" accept=".gpx,.kml,.kmz,.tcx,.geojson,.json" style="display:none"></label>' +
    '<div style="display:flex;gap:8px;margin-top:10px">' +
    '<input id="dkRiLink" type="url" inputmode="url" placeholder="Dán link Google Maps / Apple Maps" ' +
    'style="flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:10px;padding:10px;font-size:14px;color:#1f2937;background:#ffffff">' +
    '<button id="dkRiGo" style="border:0;border-radius:10px;padding:10px 16px;background:#1a73e8;color:#ffffff;font-weight:700;cursor:pointer">Mở</button></div>' +
    '<div id="dkRiInfo" style="margin-top:10px;font-size:13px;line-height:1.55"></div>' +
    '<button id="dkRiClear" style="display:none;margin-top:10px;width:100%;border:1px solid #cbd5e1;background:#ffffff;color:#b91c1c;border-radius:10px;padding:10px;font-weight:700;cursor:pointer">Xóa tuyến đã nhập</button>';

  function info(html) { sheet.querySelector('#dkRiInfo').innerHTML = html; }
  function fmtKm(m) { return m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m) + ' m'; }

  function clearRoute() {
    var map = window.map;
    markers.forEach(function (mk) { try { mk.remove(); } catch (e) {} }); markers = [];
    if (map) ['dk-ri-line', 'dk-ri-casing'].forEach(function (id) { if (map.getLayer(id)) map.removeLayer(id); });
    if (map && map.getSource(SRC)) map.removeSource(SRC);
    sheet.querySelector('#dkRiClear').style.display = 'none';
  }

  function distToRoute(pt, coords) {
    var best = Infinity, step = Math.max(1, Math.floor(coords.length / 4000));
    for (var i = 0; i < coords.length; i += step) { var d = haversine(pt, coords[i]); if (d < best) best = d; }
    return best;
  }
  function warningsNear(coords) {
    return new Promise(function (resolve) {
      function done(cams) {
        if (!Array.isArray(cams) || coords.length < 2) return resolve([]);
        resolve(cams.filter(function (c) {
          return c && typeof c.lat === 'number' && typeof c.lon === 'number' && distToRoute([c.lon, c.lat], coords) <= 300;
        }));
      }
      if (Array.isArray(window.DRIVEKIT_CAMERAS)) return done(window.DRIVEKIT_CAMERAS);
      var s = document.createElement('script'); s.src = 'cameras.js';
      s.onload = function () { done(window.DRIVEKIT_CAMERAS); };
      s.onerror = function () { resolve([]); };
      document.head.appendChild(s);
    });
  }

  function drawRoute(coords, label) {
    var map = window.map;
    if (!map || !coords.length) { info('Bản đồ chưa sẵn sàng, đợi vài giây rồi thử lại.'); return; }
    clearRoute();
    if (coords.length >= 2) {
      var data = { type: 'Feature', geometry: { type: 'LineString', coordinates: coords } };
      if (map.getSource(SRC)) map.getSource(SRC).setData(data); else map.addSource(SRC, { type: 'geojson', data: data });
      if (!map.getLayer('dk-ri-casing')) map.addLayer({ id: 'dk-ri-casing', type: 'line', source: SRC, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.9 } });
      if (!map.getLayer('dk-ri-line')) map.addLayer({ id: 'dk-ri-line', type: 'line', source: SRC, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#7c3aed', 'line-width': 5.5 } });
    }
    if (window.maplibregl) {
      [[coords[0], '#16a34a', 'Điểm đầu'], [coords[coords.length - 1], '#dc2626', coords.length > 1 ? 'Điểm cuối' : 'Điểm đến']].forEach(function (it) {
        var dot = el('div', 'width:16px;height:16px;border-radius:50%;background:' + it[1] + ';border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.4)');
        dot.title = it[2];
        markers.push(new window.maplibregl.Marker({ element: dot }).setLngLat(it[0]).addTo(map));
      });
    }
    var b = coords.reduce(function (acc, c) { return acc.extend(c); }, new window.maplibregl.LngLatBounds(coords[0], coords[0]));
    map.fitBounds(b, { padding: { top: 90, bottom: 220, left: 40, right: 40 }, maxZoom: 16, duration: 700 });
    sheet.querySelector('#dkRiClear').style.display = 'block';
    var head = '<b>' + label + '</b><br>' +
      (coords.length > 1 ? 'Độ dài tuyến: <b>' + fmtKm(routeLength(coords)) + '</b> · ' + coords.length.toLocaleString('vi-VN') + ' điểm<br>' : '') +
      'Điểm đầu: ' + coords[0][1].toFixed(5) + ', ' + coords[0][0].toFixed(5) +
      (coords.length > 1 ? '<br>Điểm cuối: ' + coords[coords.length - 1][1].toFixed(5) + ', ' + coords[coords.length - 1][0].toFixed(5) : '');
    info(head + '<br><span style="color:#475569">Đang tìm camera tốc độ gần tuyến…</span>');
    warningsNear(coords).then(function (cams) {
      var extra = cams.length
        ? '<br><b style="color:#b45309">⚠ ' + cams.length + ' camera tốc độ trong 300 m dọc tuyến</b>' +
          cams.slice(0, 5).map(function (c) { return '<br>• ' + String(c.name || c.ref || 'Camera tốc độ').replace(/</g, '&lt;'); }).join('')
        : '<br><span style="color:#475569">Không thấy camera tốc độ nào trong dữ liệu app nằm gần tuyến này.</span>';
      info(head + extra);
    });
  }

  function handleFile(file, done) {
    if (!file) return;
    info('Đang đọc <b>' + file.name.replace(/</g, '&lt;') + '</b>…');
    var ext = (file.name.split('.').pop() || '').toLowerCase();
    var read = ext === 'kmz'
      ? file.arrayBuffer().then(function (buf) { return unzipKml(buf, browserInflate); })
      : file.text();
    read.then(function (text) {
      var coords = parseText(ext === 'kmz' ? 'route.kml' : file.name, text);
      if (coords.length < 1) { info('Không đọc được điểm nào trong tệp này. Kiểm tra lại tệp có đúng định dạng tuyến không.'); if (done) done(null); return; }
      drawRoute(coords, 'Tuyến từ tệp ' + file.name.replace(/</g, '&lt;'));
      if (done) done(coords);
    }).catch(function (e) { info('Đọc tệp lỗi: ' + String(e && e.message || e).replace(/</g, '&lt;')); if (done) done(null); });
  }

  function handleLink() {
    var raw = sheet.querySelector('#dkRiLink').value.trim();
    if (!raw) { info('Dán link Google Maps hoặc Apple Maps vào ô trên trước đã.'); return; }
    var parsed = parseMapLink(raw);
    if (parsed.coords.length) { drawRoute(parsed.coords, parsed.coords.length > 1 ? 'Tuyến từ link Maps' : 'Điểm đến từ link Maps'); return; }
    if (isShortLink(raw)) {
      info('Link rút gọn, đang mở để lấy tọa độ…');
      resolveShortLink(raw).then(function (j) {
        var coords = [];
        if (j.origin) coords.push([j.origin.lng, j.origin.lat]);
        coords.push([j.lng, j.lat]);
        drawRoute(coords, coords.length > 1 ? 'Tuyến từ link Google Maps' : ('Điểm đến: ' + (j.name || 'từ link Google Maps')));
      }).catch(function (e) {
        info(String(e && e.message || 'Không mở được link rút gọn này.').replace(/</g, '&lt;') + ' Bạn có thể dán <b>link dài</b> Google Maps, hoặc tọa độ dạng <b>10.7769, 106.7009</b>.');
      });
      return;
    }
    var bare = coordPair(raw);
    if (bare) { drawRoute([bare], 'Điểm đến từ tọa độ'); return; }
    var placeName = (typeof window !== 'undefined' && window.dkPlaceNameFromMapsUrl) ? window.dkPlaceNameFromMapsUrl(raw) : null;
    if (placeName && window.dkGeocodePlaceName) {
      info('Link không có tọa độ, đang tra địa điểm <b>' + placeName.replace(/</g, '&lt;') + '</b>…');
      window.dkGeocodePlaceName(placeName).then(function (hit) {
        if (hit) drawRoute([[hit.lng, hit.lat]], 'Điểm đến: ' + hit.name);
        else info('Không tra được địa điểm từ link này. Dán tọa độ dạng <b>10.7769, 106.7009</b> nhé.');
      }).catch(function () { info('Không tra được địa điểm từ link này. Dán tọa độ dạng <b>10.7769, 106.7009</b> nhé.'); });
      return;
    }
    info('Không thấy tọa độ trong link này. Dán link dài Google Maps / Apple Maps, hoặc tọa độ dạng <b>10.7769, 106.7009</b>.');
  }

  function mount() {
    if (!document.body || document.getElementById('dkRouteImportBtn')) return;
    document.body.appendChild(btn);
    document.body.appendChild(sheet);
    btn.addEventListener('click', function () { sheet.style.display = sheet.style.display === 'none' ? 'block' : 'none'; });
    sheet.querySelector('#dkRiClose').addEventListener('click', function () { sheet.style.display = 'none'; });
    sheet.querySelector('#dkRiFile').addEventListener('change', function (e) { handleFile(e.target.files[0]); e.target.value = ''; });
    sheet.querySelector('#dkRiGo').addEventListener('click', handleLink);
    sheet.querySelector('#dkRiLink').addEventListener('keydown', function (e) { if (e.key === 'Enter') handleLink(); });
    sheet.querySelector('#dkRiClear').addEventListener('click', function () { clearRoute(); info('Đã xóa tuyến đã nhập.'); });
  }
  api.handleFileExternal = function (file, done) { mount(); handleFile(file, done); };
  api.drawRouteExternal = function (coords, label) { mount(); drawRoute(coords, label); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
