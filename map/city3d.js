/* Đường Việt — cảnh thành phố 3D nhẹ (canvas, không thư viện).
   Hiện một lần mỗi ngày sau khi tải, tự đóng, trả RAM. Máy yếu tự bỏ qua. */
(function () {
  'use strict';
  var KEY = 'dk_city3d_day';
  var today = new Date().toDateString();
  try { if (localStorage.getItem(KEY) === today) return; } catch (e) {}
  if ((navigator.deviceMemory && navigator.deviceMemory <= 2) ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)) return;

  var css = document.createElement('style');
  css.textContent =
    '#dkCity3d{position:fixed;inset:0;z-index:99990;background:#bfe3f5;font-family:system-ui,sans-serif}' +
    '#dkCity3d canvas{position:absolute;inset:0;width:100%;height:100%;display:block}' +
    '.dkc-card{position:absolute;left:14px;top:calc(14px + env(safe-area-inset-top));background:rgba(15,23,42,.92);color:#fff;border-radius:16px;padding:12px 16px;max-width:78vw}' +
    '.dkc-card b{font-size:19px}.dkc-card span{color:#38bdf8}' +
    '.dkc-card p{margin:4px 0 0;font-size:13px;color:#cbd5e1}' +
    '.dkc-btns{position:absolute;left:0;right:0;bottom:calc(20px + env(safe-area-inset-bottom));display:flex;gap:10px;justify-content:center}' +
    '.dkc-btns button{border:0;border-radius:999px;padding:13px 24px;font-size:15px;font-weight:700;cursor:pointer}' +
    '#dkcGo{background:#0284c7;color:#fff}#dkcSkip{background:rgba(15,23,42,.88);color:#fff}';
  document.head.appendChild(css);

  var wrap = document.createElement('div');
  wrap.id = 'dkCity3d';
  wrap.innerHTML = '<canvas></canvas>' +
    '<div class="dkc-card"><b>Đường <span>Việt</span></b><p>Thành phố 3D · dẫn đường rõ từng khúc cua</p></div>' +
    '<div class="dkc-btns"><button id="dkcSkip" type="button">Bỏ qua</button>' +
    '<button id="dkcGo" type="button">Vào bản đồ</button></div>';
  document.body.appendChild(wrap);
  try { localStorage.setItem(KEY, today); } catch (e) {}

  var cv = wrap.querySelector('canvas'), ctx = cv.getContext('2d');
  var W = 0, H = 0, raf = 0, last = 0, t0 = performance.now(), dead = false;

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = wrap.clientWidth; H = wrap.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize(); window.addEventListener('resize', resize);

  /* Chiếu đẳng cự: x ngang, y sâu, z cao */
  function P(x, y, z) {
    var s = Math.min(W, H) / 62;
    return [W / 2 + (x - y) * 0.866 * s, H * 0.62 + (x + y) * 0.5 * s - z * s];
  }
  function poly(pts, fill) {
    ctx.beginPath();
    pts.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  function box(x, y, w, d, h, cTop, cL, cR) {
    var a = P(x, y, 0), b = P(x + w, y, 0), c = P(x + w, y + d, 0), e = P(x, y + d, 0);
    var a2 = P(x, y, h), b2 = P(x + w, y, h), c2 = P(x + w, y + d, h), e2 = P(x, y + d, h);
    poly([e, c, c2, e2], cL); poly([b, c, c2, b2], cR); poly([a2, b2, c2, e2], cTop);
  }

  /* Nhà sinh sẵn theo hạt giống cố định, tránh sông (y>16) và đường cong */
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  var palette = [
    ['#f8fafc', '#cbd5e1', '#e2e8f0'], ['#fef3c7', '#fcd34d', '#fde68a'],
    ['#dbeafe', '#93c5fd', '#bfdbfe'], ['#fee2e2', '#fca5a5', '#fecaca'],
    ['#dcfce7', '#86efac', '#bbf7d0'], ['#ffedd5', '#fdba74', '#fed7aa']];
  var buildings = [];
  for (var gx = -26; gx < 26; gx += 3.1) for (var gy = -24; gy < 15; gy += 3.1) {
    if (Math.abs(gy - (gx * gx) / 90 + 4) < 3.4) continue;      /* hành lang đường */
    if (rnd() < 0.22) continue;
    var tall = Math.max(0, 1 - Math.hypot(gx + 4, gy + 8) / 26);
    buildings.push({ x: gx + rnd(), y: gy + rnd(), w: 1.7 + rnd() * 0.9,
      d: 1.7 + rnd() * 0.9, h: 1.6 + rnd() * 3 + tall * tall * 13 * rnd(),
      c: palette[(rnd() * palette.length) | 0] });
  }
  buildings.sort(function (a, b) { return (a.x + a.y) - (b.x + b.y); });
  /* Tháp biểu tượng */
  buildings.push({ x: -7, y: -13, w: 2.4, d: 2.4, h: 21, c: ['#e0f2fe', '#38bdf8', '#7dd3fc'] });
  buildings.sort(function (a, b) { return (a.x + a.y) - (b.x + b.y); });

  function roadPoint(u) { var x = -30 + u * 60; return [x, (x * x) / 90 - 4]; }

  function draw(now) {
    if (dead) return;
    raf = requestAnimationFrame(draw);
    if (now - last < 33) return;               /* trần ~30fps cho máy 4GB */
    last = now;
    var t = (now - t0) / 1000;

    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#7dd3fc'); sky.addColorStop(0.55, '#bae6fd'); sky.addColorStop(1, '#e0f2fe');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (var i = 0; i < 5; i++) {
      var cx = ((i * 23 + t * 1.2) % 120 - 10) / 100 * W, cy = H * (0.07 + i * 0.045);
      ctx.beginPath(); ctx.ellipse(cx, cy, 34, 11, 0, 0, 7); ctx.ellipse(cx + 24, cy + 3, 24, 9, 0, 0, 7); ctx.fill();
    }
    /* Mặt đất + sông */
    poly([P(-34, -28, 0), P(34, -28, 0), P(34, 16, 0), P(-34, 16, 0)], '#86c06c');
    poly([P(-34, 16, 0), P(34, 16, 0), P(34, 34, 0), P(-34, 34, 0)], '#38a3d1');
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
    for (i = 0; i < 6; i++) {
      var ry = 19 + i * 2.6, off = Math.sin(t * 1.4 + i) * 1.2;
      var r1 = P(-30 + off, ry, 0), r2 = P(30 + off, ry, 0);
      ctx.beginPath(); ctx.moveTo(r1[0], r1[1]); ctx.lineTo(r2[0], r2[1]); ctx.stroke();
    }
    /* Đường cong */
    ctx.lineCap = 'round';
    [5.4, 4.6].forEach(function (wd, k) {
      ctx.strokeStyle = k ? '#475569' : '#e2e8f0';
      ctx.lineWidth = wd * Math.min(W, H) / 62;
      ctx.beginPath();
      for (var u = 0; u <= 1.001; u += 0.02) {
        var rp = roadPoint(u), pp = P(rp[0], rp[1], 0.05);
        u === 0 ? ctx.moveTo(pp[0], pp[1]) : ctx.lineTo(pp[0], pp[1]);
      }
      ctx.stroke();
    });
    /* Cầu dây văng qua sông */
    var b1 = P(9, 13, 1.2), b2 = P(15, 30, 1.2);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = Math.min(W, H) / 62 * 2.6;
    ctx.beginPath(); ctx.moveTo(b1[0], b1[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke();
    var tower = P(12, 21.5, 13), towerBase = P(12, 21.5, 0);
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(towerBase[0], towerBase[1]); ctx.lineTo(tower[0], tower[1]); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.85)';
    for (i = -3; i <= 3; i++) {
      if (!i) continue;
      var deck = P(12 + i * 0.85, 21.5 + i * 2.4, 1.2);
      ctx.beginPath(); ctx.moveTo(tower[0], tower[1]); ctx.lineTo(deck[0], deck[1]); ctx.stroke();
    }
    /* Nhà */
    buildings.forEach(function (b) { box(b.x, b.y, b.w, b.d, b.h, b.c[0], b.c[1], b.c[2]); });
    /* Đường chỉ dẫn xanh phát sáng chạy dọc đường cong */
    ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 14;
    ctx.strokeStyle = '#06b6d4'; ctx.lineWidth = 4; ctx.setLineDash([16, 12]);
    ctx.lineDashOffset = -t * 46;
    ctx.beginPath();
    for (var u2 = 0; u2 <= 1.001; u2 += 0.02) {
      var rp2 = roadPoint(u2), pp2 = P(rp2[0], rp2[1], 0.35);
      u2 === 0 ? ctx.moveTo(pp2[0], pp2[1]) : ctx.lineTo(pp2[0], pp2[1]);
    }
    ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
    /* Xe nhỏ chạy */
    for (i = 0; i < 4; i++) {
      var uu = (t * 0.045 + i * 0.27) % 1, rp3 = roadPoint(uu), cp = P(rp3[0], rp3[1], 0.5);
      ctx.fillStyle = ['#ffffff', '#ef4444', '#f59e0b', '#e2e8f0'][i];
      ctx.beginPath(); ctx.ellipse(cp[0], cp[1], 7, 4, -0.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.ellipse(cp[0], cp[1] - 2.4, 3.6, 2.2, -0.5, 0, 7); ctx.fill();
    }
  }
  raf = requestAnimationFrame(draw);

  function close() {
    if (dead) return; dead = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVis);
    wrap.remove(); css.remove();
  }
  function onVis() { if (document.hidden) close(); }
  document.addEventListener('visibilitychange', onVis);
  wrap.querySelector('#dkcGo').addEventListener('click', close);
  wrap.querySelector('#dkcSkip').addEventListener('click', close);
  setTimeout(close, 8000);                     /* tự vào bản đồ, trả RAM */
})();
