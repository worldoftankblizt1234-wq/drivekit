// [v344] Tài chính + xuất tuyến + mã giới thiệu từ link.
// Nạp sau app.js; chỉ dùng biến/hàm toàn cục app đã lộ ra, không đổi tên hàm cũ.
(function () {
  'use strict';

  // ---------- Xuất tuyến GPX/KML/link ----------
  function dkSelectedRoute() {
    try {
      const routes = window._previewRoutesV8 && window._previewRoutesV8();
      const idx = window._previewSelectedV8 && window._previewSelectedV8();
      if (routes && routes.length) return routes[idx || 0];
    } catch (e) { /* preview chưa mở */ }
    const st = window._dkRouteState && window._dkRouteState();
    return (st && st.currentRouteData) || null;
  }
  function dkRoutePoints() {
    const r = dkSelectedRoute();
    const st = window._dkRouteState && window._dkRouteState();
    const coords = (r && r.geometry && r.geometry.coordinates) || (st && st.currentRouteCoords) || [];
    // Geometry nội bộ là [lat, lng].
    return coords.filter((c) => Array.isArray(c) && isFinite(c[0]) && isFinite(c[1]));
  }
  function dkEsc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function dkDownload(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  window.dkExportRoute = function (kind) {
    const pts = dkRoutePoints();
    if (pts.length < 2) { alert('Chưa có tuyến nào để xuất. Hãy tìm đường trước.'); return; }
    const _st = window._dkRouteState && window._dkRouteState();
    const from = (_st && _st.startPoint) || { name: 'Điểm đi', lat: pts[0][0], lng: pts[0][1] };
    const to = (_st && _st.endPoint) || { name: 'Điểm đến', lat: pts[pts.length - 1][0], lng: pts[pts.length - 1][1] };
    const title = (from.name || 'Điểm đi') + ' - ' + (to.name || 'Điểm đến');
    if (kind === 'kml') {
      const kml = '<?xml version="1.0" encoding="UTF-8"?>\n'
        + '<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>' + dkEsc(title) + '</name>\n'
        + '<Placemark><name>' + dkEsc(from.name) + '</name><Point><coordinates>' + from.lng + ',' + from.lat + ',0</coordinates></Point></Placemark>\n'
        + '<Placemark><name>' + dkEsc(to.name) + '</name><Point><coordinates>' + to.lng + ',' + to.lat + ',0</coordinates></Point></Placemark>\n'
        + '<Placemark><name>Tuyến DriveKit</name><LineString><coordinates>'
        + pts.map((c) => c[1] + ',' + c[0] + ',0').join(' ')
        + '</coordinates></LineString></Placemark>\n</Document></kml>';
      dkDownload('drivekit-tuyen.kml', kml, 'application/vnd.google-earth.kml+xml');
    } else {
      const gpx = '<?xml version="1.0" encoding="UTF-8"?>\n'
        + '<gpx version="1.1" creator="DriveKit" xmlns="http://www.topografix.com/GPX/1/1">\n'
        + '<wpt lat="' + from.lat + '" lon="' + from.lng + '"><name>' + dkEsc(from.name) + '</name></wpt>\n'
        + '<wpt lat="' + to.lat + '" lon="' + to.lng + '"><name>' + dkEsc(to.name) + '</name></wpt>\n'
        + '<trk><name>' + dkEsc(title) + '</name><trkseg>\n'
        + pts.map((c) => '<trkpt lat="' + c[0] + '" lon="' + c[1] + '"/>').join('\n')
        + '\n</trkseg></trk></gpx>';
      dkDownload('drivekit-tuyen.gpx', gpx, 'application/gpx+xml');
    }
  };
  window.dkShareRouteLink = function () {
    const _st = window._dkRouteState && window._dkRouteState();
    const from = _st && _st.startPoint, to = _st && _st.endPoint;
    if (!from || !to) { alert('Chưa có tuyến nào để chia sẻ.'); return; }
    const u = new URL('/map/', location.origin);
    u.searchParams.set('fromLat', from.lat); u.searchParams.set('fromLng', from.lng);
    u.searchParams.set('fromName', from.name || '');
    u.searchParams.set('toLat', to.lat); u.searchParams.set('toLng', to.lng);
    u.searchParams.set('toName', to.name || '');
    let idx = 0;
    try { idx = (window._previewSelectedV8 && window._previewSelectedV8()) || 0; } catch (e) { idx = 0; }
    u.searchParams.set('route', String(idx));
    const link = u.toString();
    if (navigator.share) navigator.share({ title: 'Tuyến DriveKit', url: link }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => alert('Đã sao chép link tuyến.'));
    return link;
  };

  // ---------- Mã giới thiệu từ link ?reference-code= ----------
  // Chỉ áp dụng khi ĐĂNG KÝ tài khoản mới; đăng nhập không áp dụng;
  // mã nhập tay trong app (dkRedeemCode) giữ nguyên.
  const params = new URLSearchParams(location.search);
  const refCode = (params.get('reference-code') || '').trim().toUpperCase();
  if (refCode) {
    try { sessionStorage.setItem('dk_ref_code_pending', refCode); } catch (e) { /* bỏ qua */ }
    // Mở sẵn tab Đăng ký và điền mã cho người dùng nhìn thấy.
    const showRef = () => {
      if (window.dkSetAuthMode) window.dkSetAuthMode(true);
      let field = document.getElementById('authRefField');
      const form = document.getElementById('authForm');
      if (!field && form) {
        field = document.createElement('div');
        field.id = 'authRefField';
        field.innerHTML = '<label for="authRefCode">Mã giới thiệu</label>'
          + '<input id="authRefCode" readonly autocomplete="off">';
        form.appendChild(field);
      }
      const input = document.getElementById('authRefCode');
      if (input) input.value = refCode;
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showRef);
    else showRef();
    // Chỉ redeem sau khi tài khoản MỚI được tạo trong phiên này:
    // app đặt cờ dk_just_registered khi createUserWithEmailAndPassword thành công
    // hoặc khi Google sign-in tạo user mới (creationTime == lastSignInTime).
    const timer = setInterval(() => {
      let pending = null;
      try { pending = sessionStorage.getItem('dk_ref_code_pending'); } catch (e) { /* bỏ qua */ }
      if (!pending) { clearInterval(timer); return; }
      const justRegistered = sessionStorage.getItem('dk_just_registered') === '1';
      if (justRegistered && window.dkUid && window.dkRedeemCodeWith) {
        clearInterval(timer);
        try {
          sessionStorage.removeItem('dk_ref_code_pending');
          sessionStorage.removeItem('dk_just_registered');
        } catch (e) { /* bỏ qua */ }
        window.dkRedeemCodeWith(pending);
      }
    }, 800);
    setTimeout(() => clearInterval(timer), 10 * 60 * 1000);
  }

  // ---------- Mục Tài chính trong Tin tức ----------
  let dkFinanceCache = null, dkFinanceAt = 0, dkFinanceFilter = 'Tất cả';
  window.dkFinanceLoad = async function () {
    if (dkFinanceCache && Date.now() - dkFinanceAt < 5 * 60 * 1000) return dkFinanceCache;
    const r = await fetch('/api/finance');
    if (!r.ok) throw new Error('finance_failed');
    dkFinanceCache = await r.json();
    dkFinanceAt = Date.now();
    return dkFinanceCache;
  };
  window.dkFinanceRender = async function (mount) {
    const data = await window.dkFinanceLoad();
    const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('vi-VN'));
    const arrow = (n) => (n > 0 ? '▲' : n < 0 ? '▼' : '■');
    const cls = (n) => (n > 0 ? 'dk-up' : n < 0 ? 'dk-down' : '');
    // Thẻ giá chữ nhật lướt ngang: vàng + chỉ số các sàn, không mã riêng lẻ.
    const INDEX_NAMES = { VNINDEX: 'VN-Index · HOSE', VN30: 'VN30 · HOSE', HNXINDEX: 'HNX-Index · HNX', UPCOMINDEX: 'UPCoM-Index' };
    const stocks = data.stocks || [];
    const pct = (s) => '<span class="dk-pch ' + cls(s.change) + '">' + arrow(s.change) + ' '
      + Math.abs(s.changePct).toFixed(2).replace('.', ',') + '% hôm nay</span>';
    const goldItems = (data.gold && data.gold.items) || [];
    const card = (nm, vl, ch) => '<div class="dk-pricecard"><span class="dk-pnm">' + nm + '</span>'
      + '<span class="dk-pvl">' + vl + '</span>' + ch + '</div>';
    let html = '<div class="dk-pricerow">';
    if (goldItems[0]) html += card('🥇 Vàng SJC', fmt(goldItems[0].sell),
      '<span class="dk-pch ' + cls(goldItems[0].change) + '">Bán ra</span>');
    for (const s of stocks) {
      html += card(dkEsc(INDEX_NAMES[s.symbol] || s.symbol), fmt(Math.round(s.price)), pct(s));
    }
    for (const g of goldItems.slice(1)) {
      html += card('🥇 ' + dkEsc(g.name), fmt(g.sell),
        '<span class="dk-pch ' + cls(g.change) + '">Mua ' + fmt(g.buy) + ' · Bán ' + fmt(g.sell) + '</span>');
    }
    html += '</div><div class="dk-price-src">Vuốt ngang xem các sàn khác · Chỉ số: '
      + dkEsc(data.stockSource || '') + ' · Vàng: '
      + dkEsc((data.gold && data.gold.source) || '') + '</div>';
    const sources = ['Tất cả', ...new Set((data.items || []).map((i) => i.source))];
    html += '<div class="dkn-chips" style="padding:4px 0 12px;min-height:0">' + sources.map((s) =>
      '<button type="button" class="dkn-chip' + (s === dkFinanceFilter ? ' on' : '') + '" data-src="' + dkEsc(s) + '">' + dkEsc(s) + '</button>'
    ).join('') + '</div>';
    const ago = (iso) => {
      if (!iso) return '';
      const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
      if (m < 1) return 'vừa xong';
      if (m < 60) return m + ' phút trước';
      const h = Math.round(m / 60);
      return h < 24 ? h + ' giờ trước' : Math.round(h / 24) + ' ngày trước';
    };
    const list = (data.items || []).filter((i) => dkFinanceFilter === 'Tất cả' || i.source === dkFinanceFilter);
    if (!list.length) html += '<div class="dkn-empty">Chưa có tin nào từ nguồn này lúc này.<br>Chọn nguồn khác hoặc thử lại sau.</div>';
    list.forEach((it, idx) => {
      html += '<button type="button" class="dkn-card' + (idx === 0 ? ' dkn-featured' : '') + '" data-link="' + dkEsc(it.link) + '" data-source="' + dkEsc(it.source) + '">'
        + (it.image ? '<img loading="lazy" onerror="this.remove()" src="' + dkEsc(it.image) + '" alt="">' : '')
        + '<span class="dkn-pad"><span class="dkn-meta"><span class="dkn-src">' + dkEsc(it.source) + '</span><span>' + ago(it.published) + '</span></span>'
        + '<span class="dkn-title">' + dkEsc(it.title) + '</span>'
        + '<span class="dkn-sum">' + dkEsc(it.summary || '') + '</span></span></button>';
    });
    mount.innerHTML = html;
    const up = document.getElementById('dkNewsUpdated');
    if (up) up.textContent = 'Cập nhật ' + ago(data.updated) + ' · ' + (data.items || []).length + ' tin';
    mount.querySelectorAll('.dkn-chip').forEach((b) => b.addEventListener('click', () => {
      dkFinanceFilter = b.dataset.src;
      window.dkFinanceRender(mount);
    }));
    // Đọc trong trang: dùng lại reader Tin tức hiện có (dkNewsRead).
    mount.querySelectorAll('.dkn-card').forEach((b) => b.addEventListener('click', () => {
      if (window.dkNewsRead) window.dkNewsRead(b.dataset.link, b.dataset.source);
    }));
  };
})();
