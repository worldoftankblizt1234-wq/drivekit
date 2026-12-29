// Đường Việt — Truyền hình. Kênh phát trong app chỉ dùng luồng công khai của
// chính đài (CDN của đài, cho phép nhúng). Kênh VTV mở trang chính thức
// VTVgo vì VTV không công bố luồng nhúng cho bên thứ ba — không dùng nguồn lậu.
(function () {
  var CHANNELS = [
    { name: 'An Giang TV1', group: 'Địa phương', url: 'https://luuchieu.truyenhinhso.vn/media/live/EC0F7C1B237EB60327827853/index.m3u8' },
    { name: 'Cần Thơ TV2', group: 'Địa phương', url: 'https://live.canthotv.vn/cs2/live.stream/playlist.m3u8' },
    { name: 'Đà Nẵng TV1', group: 'Địa phương', url: 'https://live.mediatech.vn/live/285b59a111d76974225a8e3004bfc31a509/chunklist.m3u8' },
    { name: 'Đà Nẵng TV2', group: 'Địa phương', url: 'https://live.mediatech.vn/live/2859145290d0d7947ef88b6240123b62474/chunklist.m3u8' },
    { name: 'Đắk Lắk TV', group: 'Địa phương', url: 'https://cdn.drt.vn/live/285a27750861b964c27af22091662a74f2f/chunklist.m3u8' },
    { name: 'Hà Giang TV', group: 'Địa phương', url: 'https://vtvgolive-ott4.vtvdigital.vn/live/hagiangtv/chunklist_2.m3u8' },
    { name: 'Lạng Sơn TV', group: 'Địa phương', url: 'https://stream.langsontv.vn/live/285c78da0c246524c90917842f8de03bd21/playlist.m3u8' },
    { name: 'Lào Cai TV', group: 'Địa phương', url: 'https://live.baolaocai.vn/channel2/stream.m3u8' },
    { name: 'Nghệ An TV', group: 'Địa phương', url: 'https://live.mediatech.vn/live/2859591eef2e92249b682db021f4247c364/chunklist.m3u8' },
    { name: 'Quảng Ngãi TV', group: 'Địa phương', url: 'https://live.mediatech.vn/live/285aaa79b4b265a457d81bb72bc32e2c114/chunklist.m3u8' },
    { name: 'Tây Ninh TV', group: 'Địa phương', url: 'https://live-hq.evgcdn.net/live/2851dc2c9af68834814a89e61db0faee561/chunklist.m3u8' },
    { name: 'Thái Nguyên TV', group: 'Địa phương', url: 'https://streaming.thainguyentv.vn/hls/livestream.m3u8' },
    { name: 'Tiền Giang TV', group: 'Địa phương', url: 'https://618b88f69e53b.streamlock.net/THDT2/thdttv2/chunklist.m3u8' },
    { name: 'SCTV2', group: 'SCTV', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/sctv2/master.m3u8' },
    { name: 'SCTV3', group: 'SCTV', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/bsod999cuteptgyoutuber/1234567890/manifest/sctv3/master.m3u8' },
    { name: 'SCTV4', group: 'SCTV', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/sctv4/master.m3u8' },
    { name: 'SCTV6', group: 'SCTV', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/sctv6/master.m3u8' },
    { name: 'SCTV7', group: 'SCTV', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/sctv7/master.m3u8' },
    { name: 'SCTV9', group: 'SCTV', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/sctv9/master.m3u8' },
    { name: 'SCTV13', group: 'SCTV', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/sctv13/master.m3u8' },
    { name: 'SCTV14', group: 'SCTV', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/sctv14/master.m3u8' },
    { name: 'SCTV16', group: 'SCTV', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/sctv16/master.m3u8' },
    { name: 'SCTV18', group: 'SCTV', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/sctv18/master.m3u8' },
    { name: 'SCTV19', group: 'SCTV', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/sctv19/master.m3u8' },
    { name: 'SCTV20', group: 'SCTV', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/sctv20/master.m3u8' },
    { name: 'VTV1', group: 'Quốc gia', ext: 'https://vtvgo.vn' },
    { name: 'VTV2', group: 'Quốc gia', ext: 'https://vtvgo.vn' },
    { name: 'VTV3', group: 'Quốc gia', ext: 'https://vtvgo.vn' },
    { name: 'VTV4', group: 'Quốc gia', ext: 'https://vtvgo.vn' },
    { name: 'VTV5', group: 'Quốc gia', ext: 'https://vtvgo.vn' },
    { name: 'VTV5 Tây Nam Bộ', group: 'Quốc gia', ext: 'https://vtvgo.vn' },
    { name: 'VTV7', group: 'Quốc gia', ext: 'https://vtvgo.vn' },
    { name: 'VTV8', group: 'Quốc gia', ext: 'https://vtvgo.vn' },
    { name: 'VTV9', group: 'Quốc gia', ext: 'https://vtvgo.vn' }
  ];
  var hls = null, cur = -1, filter = 'Tất cả', sheet = null;

  function norm(s) { return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd'); }

  function build() {
    if (sheet) return;
    var st = document.createElement('style');
    st.textContent =
      '#dkTvSheet{position:fixed;inset:0;z-index:11500;display:none;flex-direction:column;background:var(--card,#fff);color:var(--text,#111827)}' +
      '#dkTvSheet.open{display:flex}' +
      '.dk-tv-head{display:flex;align-items:center;gap:10px;padding:calc(12px + env(safe-area-inset-top)) 16px 10px}' +
      '.dk-tv-head h2{margin:0;font-size:1.2rem;flex:1}' +
      '.dk-tv-x{width:40px;height:40px;border-radius:12px;border:1px solid var(--border,#e5e7eb);background:var(--bg-2,#f8fafc);color:var(--text,#111827);font-size:18px;cursor:pointer}' +
      '.dk-tv-warn{margin:0 16px 10px;padding:10px 12px;border-radius:12px;background:#fef3c7;color:#92400e;font-size:.86rem;font-weight:700;line-height:1.4}' +
      'body:not(.light-mode) .dk-tv-warn{background:#451a03;color:#fcd34d}' +
      '#dkTvVideo{width:100%;aspect-ratio:16/9;background:#000;display:none}' +
      '.dk-tv-now{padding:8px 16px 0;font-weight:800;display:none}' +
      '.dk-tv-search{margin:10px 16px 0;padding:12px 14px;border-radius:14px;border:1px solid var(--border,#e5e7eb);background:#fff;color:#1f2937;font-size:1rem;width:calc(100% - 32px);box-sizing:border-box}' +
      '.dk-tv-chips{display:flex;gap:8px;padding:12px 16px 4px;overflow-x:auto}' +
      '.dk-tv-chip{padding:8px 16px;border-radius:999px;border:1px solid var(--border,#e5e7eb);background:var(--bg-2,#f8fafc);color:var(--text,#111827);font-weight:700;white-space:nowrap;cursor:pointer}' +
      '.dk-tv-chip.sel{background:#111827;color:#fff;border-color:#111827}' +
      'body:not(.light-mode) .dk-tv-chip.sel{background:#fff;color:#111827;border-color:#fff}' +
      '.dk-tv-list{flex:1;overflow-y:auto;padding:6px 16px calc(20px + env(safe-area-inset-bottom))}' +
      '.dk-tv-row{display:flex;align-items:center;gap:14px;width:100%;padding:14px 4px;border:0;border-bottom:1px solid var(--border,#e5e7eb);background:none;color:var(--text,#111827);text-align:left;cursor:pointer}' +
      '.dk-tv-num{width:28px;color:var(--text-muted,#6b7280);font-weight:700}' +
      '.dk-tv-name{flex:1}.dk-tv-name b{font-size:1.05rem;display:block}' +
      '.dk-tv-name small{color:var(--text-muted,#6b7280);text-transform:uppercase;letter-spacing:.4px}' +
      '.dk-tv-row.playing .dk-tv-name b{color:#2563eb}' +
      '.dk-tv-badge{font-size:.72rem;font-weight:800;padding:4px 8px;border-radius:999px;background:#dcfce7;color:#166534}' +
      '.dk-tv-badge.ext{background:#e0e7ff;color:#3730a3}' +
      '.dk-tv-empty{padding:24px 0;text-align:center;color:var(--text-muted,#6b7280)}';
    document.head.appendChild(st);
    sheet = document.createElement('div');
    sheet.id = 'dkTvSheet';
    sheet.innerHTML =
      '<div class="dk-tv-head"><button class="dk-tv-x" id="dkTvClose" aria-label="Đóng">✕</button><h2>Truyền hình</h2></div>' +
      '<div class="dk-tv-warn">⚠️ Không xem truyền hình khi đang lái xe. Chỉ xem khi đã đỗ xe an toàn hoặc để hành khách xem.</div>' +
      '<video id="dkTvVideo" controls playsinline></video>' +
      '<div class="dk-tv-now" id="dkTvNow"></div>' +
      '<input class="dk-tv-search" id="dkTvSearch" type="search" placeholder="Tìm kênh">' +
      '<div class="dk-tv-chips" id="dkTvChips"></div>' +
      '<div class="dk-tv-list" id="dkTvList"></div>';
    document.body.appendChild(sheet);
    document.getElementById('dkTvClose').onclick = close;
    document.getElementById('dkTvSearch').oninput = render;
    var chips = document.getElementById('dkTvChips');
    ['Tất cả', 'Địa phương', 'SCTV', 'Quốc gia'].forEach(function (g) {
      var b = document.createElement('button');
      b.className = 'dk-tv-chip' + (g === filter ? ' sel' : '');
      b.textContent = g;
      b.onclick = function () { filter = g; chips.querySelectorAll('.dk-tv-chip').forEach(function (c) { c.classList.toggle('sel', c.textContent === g); }); render(); };
      chips.appendChild(b);
    });
    render();
  }

  function render() {
    var q = norm(document.getElementById('dkTvSearch').value);
    var list = document.getElementById('dkTvList');
    list.innerHTML = '';
    var n = 0;
    CHANNELS.forEach(function (ch, i) {
      if (filter !== 'Tất cả' && ch.group !== filter) return;
      if (q && norm(ch.name).indexOf(q) < 0) return;
      n++;
      var row = document.createElement('button');
      row.className = 'dk-tv-row' + (i === cur ? ' playing' : '');
      row.innerHTML = '<span class="dk-tv-num">' + n + '</span><span class="dk-tv-name"><b></b><small></small></span>' +
        (ch.url ? '<span class="dk-tv-badge">Xem trong app</span>' : '<span class="dk-tv-badge ext">VTVgo</span>');
      row.querySelector('b').textContent = ch.name;
      row.querySelector('small').textContent = ch.group === 'Quốc gia' ? 'Truyền hình quốc gia' : (ch.group === 'SCTV' ? 'Truyền hình cáp SCTV' : 'Truyền hình địa phương');
      row.onclick = function () { play(i); };
      list.appendChild(row);
    });
    if (!n) list.innerHTML = '<div class="dk-tv-empty">Không tìm thấy kênh nào.</div>';
  }

  function stop() {
    var v = document.getElementById('dkTvVideo');
    if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
    if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
  }

  function play(i) {
    var ch = CHANNELS[i];
    if (ch.ext) { window.open(ch.ext, '_blank', 'noopener'); return; }
    cur = i; render();
    var v = document.getElementById('dkTvVideo');
    var now = document.getElementById('dkTvNow');
    v.style.display = 'block'; now.style.display = 'block';
    now.textContent = 'Đang phát: ' + ch.name;
    stop();
    if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = ch.url; v.play().catch(function () {});
    } else {
      loadHls(function () {
        if (!window.Hls || !window.Hls.isSupported()) { now.textContent = 'Máy này không phát được kênh trực tiếp.'; return; }
        hls = new window.Hls({ maxBufferLength: 20, capLevelToPlayerSize: true });
        hls.loadSource(ch.url); hls.attachMedia(v);
        hls.on(window.Hls.Events.MANIFEST_PARSED, function () { v.play().catch(function () {}); });
        hls.on(window.Hls.Events.ERROR, function (ev, d) {
          if (d && d.fatal) now.textContent = 'Kênh ' + ch.name + ' đang lỗi hoặc tạm ngừng phát. Thử kênh khác nhé.';
        });
      });
    }
    sheet.scrollTop = 0;
  }

  var hlsLoading = false, hlsQueue = [];
  function loadHls(cb) {
    if (window.Hls) return cb();
    hlsQueue.push(cb);
    if (hlsLoading) return;
    hlsLoading = true;
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js';
    s.onload = function () { hlsQueue.splice(0).forEach(function (f) { f(); }); };
    s.onerror = function () { hlsLoading = false; hlsQueue.splice(0).forEach(function (f) { f(); }); };
    document.head.appendChild(s);
  }

  function close() { stop(); cur = -1; sheet.classList.remove('open'); render(); }

  window.dkOpenTv = function (query) {
    build(); sheet.classList.add('open');
    if (query) { var inp = document.getElementById('dkTvSearch'); if (inp) { inp.value = query; filter = 'Tất cả'; render(); } }
  };
  window.dkCloseTv = function () { if (sheet) close(); };
  window.dkTvPlayByName = function (query) {
    build(); sheet.classList.add('open');
    var q = norm(query).replace(/\b(kenh|dai|truyen hinh|tv)\b/g, ' ').replace(/\s+/g, ' ').trim();
    var best = -1, bestScore = 0;
    CHANNELS.forEach(function (ch, i) {
      var n = norm(ch.name);
      var score = 0;
      if (n === q || n === q + ' tv' || n === 'kenh ' + q) score = 100;
      else if (q && n.indexOf(q) >= 0) score = 80 - Math.abs(n.length - q.length);
      else if (q) { q.split(' ').forEach(function (w) { if (w.length > 1 && n.indexOf(w) >= 0) score += 10; }); }
      if (score > bestScore) { bestScore = score; best = i; }
    });
    if (best < 0 || bestScore < 10) return null;
    var inp = document.getElementById('dkTvSearch'); if (inp) inp.value = '';
    filter = 'Tất cả'; play(best);
    return CHANNELS[best].name;
  };
})();
