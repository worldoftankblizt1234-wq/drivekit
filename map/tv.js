// Đường Việt — Giải trí: FM + Truyền hình trong một mục. Phát trong app
// bằng luồng công khai trên CDN của chính đài, kiểm chứng từng đài/kênh
// còn sống + cho phép nhúng (CORS) trước khi đưa vào danh sách.
(function () {
  var CHANNELS = [
    { name: 'VTV1', group: 'Quốc gia', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv1/master.m3u8' },
    { name: 'VTV2', group: 'Quốc gia', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv2/master.m3u8' },
    { name: 'VTV3', group: 'Quốc gia', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv3/master.m3u8' },
    { name: 'VTV4', group: 'Quốc gia', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv4/master.m3u8' },
    { name: 'VTV5', group: 'Quốc gia', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv5/master.m3u8' },
    { name: 'VTV5 Tây Nam Bộ', group: 'Quốc gia', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv5tnb/master.m3u8' },
    { name: 'VTV5 Tây Nguyên', group: 'Quốc gia', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv5tn/master.m3u8' },
    { name: 'VTV7', group: 'Quốc gia', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv7/master.m3u8' },
    { name: 'VTV8', group: 'Quốc gia', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv8/master.m3u8' },
    { name: 'VTV9', group: 'Quốc gia', url: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv9/master.m3u8' },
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
  ];

  var FM = [
    { name: 'VOV Giao thông Hà Nội', freq: 'FM 91', group: 'Giao thông', url: 'https://play.vovgiaothong.vn/live/gthn/playlist.m3u8' },
    { name: 'VOV Giao thông TP.HCM', freq: 'FM 91', group: 'Giao thông', url: 'https://play.vovgiaothong.vn/live/gthcm/playlist.m3u8' },
    { name: 'VOV Giao thông Mê Kông', freq: 'FM 90', group: 'Giao thông', url: 'https://str.vov.gov.vn/vovlive/vovgtMeKong.sdp_aac/playlist.m3u8' },
    { name: 'VOV1 — Thời sự', freq: 'FM 100', group: 'Quốc gia', url: 'https://audio-lss.vov.vn/live/vov1.m3u8' },
    { name: 'VOV2 — Văn hóa Xã hội', freq: 'FM 96.5', group: 'Quốc gia', url: 'https://audio-lss.vov.vn/live/vov2.m3u8' },
    { name: 'VOV3 — Âm nhạc', freq: 'FM 102.7', group: 'Quốc gia', url: 'https://audio-lss.vov.vn/live/vov3.m3u8' },
    { name: 'VOV4 — Dân tộc', freq: '', group: 'Quốc gia', url: 'https://audio-lss.vov.vn/live/vov4.m3u8' },
    { name: 'VOV5 — Đối ngoại', freq: '', group: 'Quốc gia', url: 'https://audio-lss.vov.vn/live/vov5.m3u8' },
    { name: 'Hải Phòng FM', freq: 'FM 102.2', group: 'Địa phương', url: 'https://cdn.thhp.vn/live/285c1421f29d05045909836b37313898e2f/playlist.m3u8' },
    { name: 'Đồng Tháp Radio', freq: '', group: 'Địa phương', url: 'https://618b88f69e53b.streamlock.net/THDTR/thdtradio/playlist.m3u8' },
    { name: 'Hà Nội Community Radio', freq: '', group: 'Địa phương', url: 'https://ha-noi-community-radio.radiocult.fm/stream' },
    { name: 'RFI Tiếng Việt', freq: '', group: 'Quốc tế', url: 'https://rfienvietnamien64k.ice.infomaniak.ch/rfienvietnamien-64.mp3' },
    { name: 'RVA Tiếng Việt', freq: '', group: 'Quốc tế', url: 'https://livestream.rvasia.org:8443/Vietnamese.mp3' },
  ];
  var tab = 'fm', fmCur = -1, fmHls = null, fmFilter = 'Tất cả';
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
      '#dkTvWrap{position:relative;display:none;background:#000}' +
      '#dkTvVideo{width:100%;aspect-ratio:16/9;background:#000;display:block}' +
      '#dkTvOverlay{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(0,0,0,.55);color:#fff;text-align:center;padding:16px;font-weight:700}' +
      '#dkTvOverlay button{padding:12px 26px;border-radius:999px;border:0;background:#fff;color:#111827;font-size:1rem;font-weight:800;cursor:pointer}' +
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
      '.dk-tv-empty{padding:24px 0;text-align:center;color:var(--text-muted,#6b7280)}' +
      '.dk-gt-tabs{display:flex;gap:8px;margin:2px 16px 4px}' +
      '.dk-gt-tab{flex:1;padding:12px;border-radius:14px;border:1px solid var(--border,#e5e7eb);background:var(--bg-2,#f8fafc);color:var(--text,#111827);font-size:1rem;font-weight:800;cursor:pointer}' +
      '.dk-gt-tab i{margin-right:8px;color:inherit}' +
      '.dk-gt-tab.sel{background:#111827;color:#fff;border-color:#111827}' +
      'body:not(.light-mode) .dk-gt-tab.sel{background:#fff;color:#111827;border-color:#fff}' +
      '#dkFmBar{display:none;align-items:center;gap:12px;margin:10px 16px 0;padding:12px 14px;border-radius:16px;background:#111827;color:#fff}' +
      'body:not(.light-mode) #dkFmBar{background:#fff;color:#111827}' +
      '#dkFmBar .dk-fm-now{flex:1;min-width:0;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#dkFmToggle{width:46px;height:46px;border-radius:50%;border:0;background:#2563eb;color:#fff;font-size:17px;cursor:pointer;flex:none;display:flex;align-items:center;justify-content:center}' +
      '#dkMiniTv{position:fixed;top:calc(64px + env(safe-area-inset-top));right:12px;width:min(46vw,224px);aspect-ratio:16/9;background:#000;border-radius:16px;overflow:hidden;box-shadow:0 10px 32px rgba(0,0,0,.45);z-index:11400;display:none;touch-action:none;cursor:pointer}' +
      '#dkMiniTv video{width:100%;height:100%;display:block;object-fit:cover;pointer-events:none}' +
      '#dkMiniTv .dk-mini-x{position:absolute;top:6px;right:6px;width:30px;height:30px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center}' +
      '#dkMiniTv .dk-mini-name{position:absolute;left:8px;bottom:6px;padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.6);color:#fff;font-size:.72rem;font-weight:800;pointer-events:none}' +
      '#dkMiniFm{position:fixed;left:12px;right:12px;bottom:calc(118px + env(safe-area-inset-bottom));z-index:11400;display:none;align-items:center;gap:10px;padding:10px 12px;border-radius:999px;background:#111827;color:#fff;box-shadow:0 10px 32px rgba(0,0,0,.4)}' +
      '#dkMiniFm .dk-mini-fm-name{flex:1;min-width:0;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}' +
      '#dkMiniFm button{width:38px;height:38px;border-radius:50%;border:0;cursor:pointer;flex:none;display:flex;align-items:center;justify-content:center;font-size:15px}' +
      '#dkMiniFmToggle{background:#2563eb;color:#fff}' +
      '#dkMiniFmX{background:rgba(255,255,255,.16);color:#fff}';
    document.head.appendChild(st);
    sheet = document.createElement('div');
    sheet.id = 'dkTvSheet';
    sheet.innerHTML =
      '<div class="dk-tv-head"><button class="dk-tv-x" id="dkTvClose" aria-label="Đóng">✕</button><h2>Giải trí</h2></div>' +
      '<div class="dk-gt-tabs"><button class="dk-gt-tab" id="dkGtTabFm"><i class="fas fa-radio" aria-hidden="true"></i> FM</button><button class="dk-gt-tab" id="dkGtTabTv"><i class="fas fa-tv" aria-hidden="true"></i> TV</button></div>' +
      '<div class="dk-tv-warn" id="dkGtWarn">⚠️ Không xem truyền hình khi đang lái xe. Chỉ xem khi đã đỗ xe an toàn hoặc để hành khách xem. Nghe FM thì cứ nghe thoải mái.</div>' +
      '<div id="dkFmBar"><button id="dkFmToggle" aria-label="Phát hoặc dừng FM"><i class="fas fa-pause" aria-hidden="true"></i></button><div class="dk-fm-now" id="dkFmNow"></div></div>' +
      '<div id="dkTvWrap"><video id="dkTvVideo" controls playsinline></video><div id="dkTvOverlay"><div id="dkTvOverlayMsg"></div><button id="dkTvOverlayBtn"></button></div></div>' +
      '<div class="dk-tv-now" id="dkTvNow"></div>' +
      '<input class="dk-tv-search" id="dkTvSearch" type="search" placeholder="Tìm kênh">' +
      '<div class="dk-tv-chips" id="dkTvChips"></div>' +
      '<div class="dk-tv-list" id="dkTvList"></div>';
    document.body.appendChild(sheet);
    var miniTv = document.createElement('div');
    miniTv.id = 'dkMiniTv';
    miniTv.innerHTML = '<span class="dk-mini-name" id="dkMiniTvName"></span><button class="dk-mini-x" id="dkMiniTvX" aria-label="Tắt TV"><i class="fas fa-xmark" aria-hidden="true"></i></button>';
    document.body.appendChild(miniTv);
    var miniFm = document.createElement('div');
    miniFm.id = 'dkMiniFm';
    miniFm.innerHTML = '<i class="fas fa-radio" aria-hidden="true"></i><div class="dk-mini-fm-name" id="dkMiniFmName"></div><button id="dkMiniFmToggle" aria-label="Phát hoặc dừng FM"><i class="fas fa-pause" aria-hidden="true"></i></button><button id="dkMiniFmX" aria-label="Tắt FM"><i class="fas fa-xmark" aria-hidden="true"></i></button>';
    document.body.appendChild(miniFm);
    document.getElementById('dkMiniTvX').onclick = function (e) { e.stopPropagation(); stopAll(); };
    document.getElementById('dkMiniFmX').onclick = function () { stopAll(); };
    document.getElementById('dkMiniFmToggle').onclick = fmToggle;
    document.getElementById('dkMiniFmName').onclick = function () { window.dkOpenGiaiTri('fm'); };
    makeDraggable(miniTv);
    document.getElementById('dkTvClose').onclick = function () { close(true); };
    document.getElementById('dkGtTabFm').onclick = function () { setTab('fm'); };
    document.getElementById('dkGtTabTv').onclick = function () { setTab('tv'); };
    document.getElementById('dkFmToggle').onclick = fmToggle;
    document.getElementById('dkTvSearch').oninput = render;
    setTab(tab);
  }


  function setTab(t) {
    tab = t;
    var fmBtn = document.getElementById('dkGtTabFm'), tvBtn = document.getElementById('dkGtTabTv');
    if (fmBtn) fmBtn.classList.toggle('sel', t === 'fm');
    if (tvBtn) tvBtn.classList.toggle('sel', t === 'tv');
    var warn = document.getElementById('dkGtWarn');
    if (warn) warn.style.display = t === 'tv' ? 'block' : 'none';
    var search = document.getElementById('dkTvSearch');
    if (search) search.placeholder = t === 'fm' ? 'Tìm đài FM' : 'Tìm kênh TV';
    renderChips(); render();
  }
  function renderChips() {
    var chips = document.getElementById('dkTvChips');
    if (!chips) return;
    chips.innerHTML = '';
    var groups = tab === 'fm' ? ['Tất cả', 'Giao thông', 'Quốc gia', 'Địa phương', 'Quốc tế'] : ['Tất cả', 'Địa phương', 'SCTV', 'Quốc gia'];
    var curFilter = tab === 'fm' ? fmFilter : filter;
    groups.forEach(function (g) {
      var b = document.createElement('button');
      b.className = 'dk-tv-chip' + (g === curFilter ? ' sel' : '');
      b.textContent = g;
      b.onclick = function () { if (tab === 'fm') fmFilter = g; else filter = g; renderChips(); render(); };
      chips.appendChild(b);
    });
  }
  var fmAudio = null, fmTimer = null;
  function fmStop() {
    if (fmTimer) { clearTimeout(fmTimer); fmTimer = null; }
    if (fmHls) { try { fmHls.destroy(); } catch (e) {} fmHls = null; }
    if (fmAudio) { fmAudio.pause(); fmAudio.removeAttribute('src'); fmAudio.load(); }
  }
  function fmBar(msg, show) {
    var bar = document.getElementById('dkFmBar');
    if (!bar) return;
    bar.style.display = show ? 'flex' : 'none';
    if (msg) document.getElementById('dkFmNow').textContent = msg;
    var ic = (fmAudio && !fmAudio.paused) ? '<i class="fas fa-pause" aria-hidden="true"></i>' : '<i class="fas fa-play" aria-hidden="true"></i>';
    document.getElementById('dkFmToggle').innerHTML = ic;
    var mt = document.getElementById('dkMiniFmToggle'); if (mt) mt.innerHTML = ic;
    var mn = document.getElementById('dkMiniFmName'); if (mn && msg) mn.textContent = msg;
  }
  function fmToggle() {
    if (!fmAudio || fmCur < 0) return;
    if (fmAudio.paused) { fmAudio.play().catch(function () {}); fmBar('Đang nghe: ' + FM[fmCur].name, true); }
    else { fmAudio.pause(); fmBar('Đã dừng: ' + FM[fmCur].name, true); }
    setTimeout(function () { fmBar(null, true); }, 300);
  }
  function fmPlay(i) {
    hideMinis(); restoreVideo();
    var st = FM[i];
    fmCur = i; render();
    stop(); cur = -1;
    var wrap = document.getElementById('dkTvWrap'); if (wrap) wrap.style.display = 'none';
    var now = document.getElementById('dkTvNow'); if (now) now.style.display = 'none';
    if (!fmAudio) { fmAudio = document.createElement('audio'); fmAudio.preload = 'none'; document.body.appendChild(fmAudio); }
    fmStop();
    fmBar('Đang tải ' + st.name + '…', true);
    fmAudio.onplaying = function () { if (fmTimer) { clearTimeout(fmTimer); fmTimer = null; } fmBar('Đang nghe: ' + st.name, true); };
    fmAudio.onerror = function () { if (fmCur === i && !fmHls) fmBar('Không nghe được ' + st.name + ', thử đài khác nhé', true); };
    fmTimer = setTimeout(function () { if (fmCur === i && fmAudio.paused) fmBar('Đài ' + st.name + ' chưa phát được, kiểm tra mạng rồi bấm lại', true); }, 20000);
    function go() {
      if (fmCur !== i) return;
      fmAudio.play().catch(function () { fmBar(st.name + ' đã sẵn sàng, bấm nút phát để nghe', true); });
    }
    if (/\.m3u8(\?|$)/.test(st.url)) {
      loadHls(function () {
        if (fmCur !== i) return;
        if (window.Hls && window.Hls.isSupported()) {
          fmHls = new window.Hls({ maxBufferLength: 20 });
          fmHls.loadSource(st.url); fmHls.attachMedia(fmAudio);
          fmHls.on(window.Hls.Events.MANIFEST_PARSED, go);
          fmHls.on(window.Hls.Events.ERROR, function (ev, d) {
            if (d && d.fatal && fmCur === i) fmBar('Không nghe được ' + st.name + ' (' + (d.details || d.type || 'lỗi luồng') + '), thử đài khác nhé', true);
          });
        } else { fmAudio.src = st.url; go(); }
      });
    } else { fmAudio.src = st.url; go(); }
  }
  function renderFm() {
    var q = norm(document.getElementById('dkTvSearch').value);
    var list = document.getElementById('dkTvList');
    list.innerHTML = '';
    var n = 0;
    FM.forEach(function (st, i) {
      if (fmFilter !== 'Tất cả' && st.group !== fmFilter) return;
      if (q && norm(st.name + ' ' + st.freq).indexOf(q) < 0) return;
      n++;
      var row = document.createElement('button');
      row.className = 'dk-tv-row' + (i === fmCur ? ' playing' : '');
      row.innerHTML = '<span class="dk-tv-num">' + n + '</span><span class="dk-tv-name"><b></b><small></small></span>' +
        '<span class="dk-tv-badge">Nghe trong app</span>';
      row.querySelector('b').textContent = st.name;
      row.querySelector('small').textContent = (st.freq ? st.freq + ' · ' : '') + st.group;
      row.onclick = function () { fmPlay(i); };
      list.appendChild(row);
    });
    if (!n) list.innerHTML = '<div class="dk-tv-empty">Không tìm thấy đài nào.</div>';
  }

  function render() {
    if (tab === 'fm') return renderFm();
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
        '<span class="dk-tv-badge">Xem trong app</span>';
      row.querySelector('b').textContent = ch.name;
      row.querySelector('small').textContent = ch.group === 'Quốc gia' ? 'Truyền hình quốc gia' : (ch.group === 'SCTV' ? 'Truyền hình cáp SCTV' : 'Truyền hình địa phương');
      row.onclick = function () { play(i); };
      list.appendChild(row);
    });
    if (!n) list.innerHTML = '<div class="dk-tv-empty">Không tìm thấy kênh nào.</div>';
  }

  var playTimer = null, recoveries = 0;
  function overlay(msg, btn, fn) {
    var o = document.getElementById('dkTvOverlay');
    if (!msg) { o.style.display = 'none'; return; }
    document.getElementById('dkTvOverlayMsg').textContent = msg;
    var b = document.getElementById('dkTvOverlayBtn');
    b.textContent = btn || ''; b.style.display = btn ? 'block' : 'none';
    b.onclick = fn || null;
    o.style.display = 'flex';
  }
  function stop() {
    if (playTimer) { clearTimeout(playTimer); playTimer = null; }
    var v = document.getElementById('dkTvVideo');
    if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
    if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
  }
  function fail(ch, detail) {
    if (playTimer) { clearTimeout(playTimer); playTimer = null; }
    document.getElementById('dkTvNow').textContent = 'Không phát được ' + ch.name + (detail ? ' (' + detail + ')' : '');
    overlay('Kênh ' + ch.name + ' chưa phát được. Kiểm tra mạng rồi thử lại, hoặc chọn kênh khác.', 'Thử lại', function () { play(cur); });
  }
  function tryPlay(ch) {
    var v = document.getElementById('dkTvVideo');
    var pr = v.play();
    if (pr && pr.catch) pr.catch(function (e) {
      if (e && e.name === 'NotAllowedError') {
        overlay(ch.name + ' đã sẵn sàng', 'Bấm để phát', function () { overlay(null); v.play().catch(function () {}); });
      }
    });
  }
  function play(i) {
    hideMinis(); restoreVideo();
    fmStop(); fmCur = -1; fmBar(null, false);
    var ch = CHANNELS[i];
    cur = i; recoveries = 0; render();
    var v = document.getElementById('dkTvVideo');
    var now = document.getElementById('dkTvNow');
    document.getElementById('dkTvWrap').style.display = 'block';
    now.style.display = 'block';
    now.textContent = 'Đang tải ' + ch.name + '…';
    overlay('Đang tải ' + ch.name + '…', null, null);
    stop();
    v.onplaying = function () {
      if (playTimer) { clearTimeout(playTimer); playTimer = null; }
      overlay(null); now.textContent = 'Đang phát: ' + ch.name;
    };
    v.onerror = function () { if (cur === i && !hls) fail(ch, 'lỗi phát'); };
    playTimer = setTimeout(function () { if (cur === i && v.paused) fail(ch, 'quá lâu không có hình'); }, 20000);
    loadHls(function () {
      if (cur !== i) return;
      if (window.Hls && window.Hls.isSupported()) {
        hls = new window.Hls({ maxBufferLength: 20, capLevelToPlayerSize: true });
        hls.loadSource(ch.url); hls.attachMedia(v);
        hls.on(window.Hls.Events.MANIFEST_PARSED, function () { tryPlay(ch); });
        hls.on(window.Hls.Events.ERROR, function (ev, d) {
          if (!d || !d.fatal || cur !== i) return;
          if (recoveries < 2 && d.type === window.Hls.ErrorTypes.NETWORK_ERROR) { recoveries++; hls.startLoad(); return; }
          if (recoveries < 2 && d.type === window.Hls.ErrorTypes.MEDIA_ERROR) { recoveries++; hls.recoverMediaError(); return; }
          fail(ch, d.details || d.type || 'lỗi luồng');
        });
      } else if (v.canPlayType('application/vnd.apple.mpegurl')) {
        v.src = ch.url; tryPlay(ch);
      } else {
        fail(ch, 'máy không hỗ trợ phát trực tiếp');
      }
    });
    var list = document.getElementById('dkTvList'); if (list) list.scrollTop = 0;
  }

  var hlsLoading = false, hlsQueue = [];
  function loadHls(cb) {
    if (window.Hls) return cb();
    hlsQueue.push(cb);
    if (hlsLoading) return;
    hlsLoading = true;
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js';
    s.onload = function () { hlsLoading = false; hlsQueue.splice(0).forEach(function (f) { f(); }); };
    s.onerror = function () {
      hlsLoading = false;
      var s2 = document.createElement('script');
      s2.src = 'https://unpkg.com/hls.js@1.5.20/dist/hls.min.js';
      s2.onload = s2.onerror = function () { hlsQueue.splice(0).forEach(function (f) { f(); }); };
      document.head.appendChild(s2);
    };
    document.head.appendChild(s);
  }

  function hideMinis() {
    var a = document.getElementById('dkMiniTv'); if (a) a.style.display = 'none';
    var b = document.getElementById('dkMiniFm'); if (b) b.style.display = 'none';
  }
  function restoreVideo() {
    var v = document.getElementById('dkTvVideo'), wrap = document.getElementById('dkTvWrap');
    if (v && wrap && v.parentNode !== wrap) { wrap.insertBefore(v, wrap.firstChild); v.controls = true; }
  }
  function makeDraggable(el) {
    var sx, sy, ox, oy, moved;
    el.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      var r = el.getBoundingClientRect();
      sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; moved = false;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', function (e) {
      if (sx === undefined) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      if (!moved) return;
      var w = el.offsetWidth, h = el.offsetHeight;
      el.style.left = Math.max(4, Math.min(window.innerWidth - w - 4, ox + dx)) + 'px';
      el.style.top = Math.max(4, Math.min(window.innerHeight - h - 4, oy + dy)) + 'px';
      el.style.right = 'auto';
    });
    el.addEventListener('pointerup', function () {
      var wasMoved = moved; sx = undefined;
      if (!wasMoved) window.dkOpenGiaiTri('tv');
    });
  }
  function minimize() {
    sheet.classList.remove('open');
    var v = document.getElementById('dkTvVideo');
    if (cur >= 0 && (hls || (v && v.src))) {
      var mini = document.getElementById('dkMiniTv');
      document.getElementById('dkMiniTvName').textContent = CHANNELS[cur].name;
      v.controls = false;
      mini.insertBefore(v, mini.firstChild);
      mini.style.display = 'block';
      if (v.paused) v.play().catch(function () {});
      return true;
    }
    if (fmCur >= 0 && fmAudio && (fmHls || fmAudio.src)) {
      document.getElementById('dkMiniFmName').textContent = 'Đang nghe: ' + FM[fmCur].name;
      document.getElementById('dkMiniFm').style.display = 'flex';
      fmBar(null, true);
      return true;
    }
    return false;
  }
  function stopAll() {
    hideMinis(); restoreVideo();
    stop(); fmStop(); fmCur = -1; fmBar(null, false); cur = -1; overlay(null);
    var w = document.getElementById('dkTvWrap'); if (w) w.style.display = 'none';
    var n = document.getElementById('dkTvNow'); if (n) n.style.display = 'none';
    if (sheet) sheet.classList.remove('open');
    render();
  }
  function close(min) {
    if (min && minimize()) { render(); return; }
    stopAll();
  }

  window.dkOpenGiaiTri = function (t) {
    build(); hideMinis(); restoreVideo(); sheet.classList.add('open'); loadHls(function () {});
    setTab(t === 'tv' ? 'tv' : 'fm');
  };
  window.dkOpenTv = function (query) {
    build(); hideMinis(); restoreVideo(); sheet.classList.add('open'); loadHls(function () {});
    setTab('tv');
    if (query) { var inp = document.getElementById('dkTvSearch'); if (inp) { inp.value = query; filter = 'Tất cả'; renderChips(); render(); } }
  };
  window.dkOpenFm = function (query) {
    build(); hideMinis(); restoreVideo(); sheet.classList.add('open'); loadHls(function () {});
    setTab('fm');
    if (query) { var inp = document.getElementById('dkTvSearch'); if (inp) { inp.value = query; fmFilter = 'Tất cả'; renderChips(); render(); } }
  };
  window.dkCloseTv = function () { if (sheet) close(); };
  window.dkCloseGiaiTri = window.dkCloseTv;
  window.dkFmPlayByName = function (query) {
    build(); hideMinis(); restoreVideo(); sheet.classList.add('open'); loadHls(function () {});
    setTab('fm');
    var q = norm(query).replace(/\b(dai|fm|radio|phat thanh)\b/g, ' ').replace(/\s+/g, ' ').trim();
    var best = -1, bestScore = 0;
    FM.forEach(function (st, i) {
      var n = norm(st.name), f = norm(st.freq);
      var score = 0;
      if (q && (n === q || f === 'fm ' + q || f.replace('fm ', '') === q)) score = 100;
      else if (q && n.indexOf(q) >= 0) score = 80 - Math.abs(n.length - q.length);
      else if (q) { q.split(' ').forEach(function (w) { if (w.length > 1 && (n.indexOf(w) >= 0 || f.indexOf(w) >= 0)) score += 10; }); }
      if (/giao thong/.test(q) && /giao thong/.test(n)) score += 15;
      if (score > bestScore) { bestScore = score; best = i; }
    });
    if (best < 0 || bestScore < 10) return null;
    var inp = document.getElementById('dkTvSearch'); if (inp) inp.value = '';
    fmFilter = 'Tất cả'; renderChips(); fmPlay(best);
    return FM[best].name;
  };
  window.dkTvPlayByName = function (query) {
    build(); hideMinis(); restoreVideo(); sheet.classList.add('open'); loadHls(function () {});
    setTab('tv');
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
    filter = 'Tất cả'; renderChips(); play(best);
    return CHANNELS[best].name;
  };
})();
