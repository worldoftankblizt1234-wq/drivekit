/* [v405] WHY: chip mo hinh phai noi dung ban dang chay va de nguoi
   dung tu chon tai theo may, khong tu tai ban nang lam ton dung luong. */
(function () {
  'use strict';
  var BASE = 'https://dk-model-duongviet.pages.dev/';
  /* WHY: danh sach lop phai dung thu tu dau ra ONNX, lech mot lop la
     doc sai ten bien. */
  var CLASSES85 = ['P.102','P.103a','P.103c','P.104','P.106a','P.107','P.111','P.117','P.123a','P.123b','P.124a','P.124b1','P.124c','P.124d','P.127*40','P.127*50','P.127*60','P.127*80','P.128','P.129','P.130','P.131a','P.131b','P.131c','P.137','P.139','W.201a','W.201b','W.202b','W.203b','W.203c','W.205','W.205a','W.205b','W.205c','W.207','W.208','W.210','W.221b','W.224','W.225','W.233','W.239b','W.245a','W.246a','W.246c','R.301a','R.301e','R.302a','R.303','R.415a','I.407a','I.409','I.420','I.421','I.434a','S.505a*Xe máy','S.505a*Xe tải','S.505a*Xe tải và công','B.8a','Camera','P.103b','P.124b','P.125','P.127*20','P.127*30','P.127*70','P.127*100','P.133','P.134','P.135','P.136','W.201','W.203','W.209','W.227','R.301b','R.301c','R.301d','R.306*60','I.423a','I.437','I.438','I.442','traffic_camera'];
  var CATALOG = [
    { id: 'nano', name: 'Nano', sub: 'YOLO26n · 85 lớp', map50: 0.781, bytes: 4972785, file: 'sign85-yolo26n-fp16.onnx', cache: 'dk-sign-model-sign85-nano-v1', note: 'Nhẹ nhất, hợp máy yếu nhưng có thể lag khi quét liên tục.' },
    { id: 'small', name: 'Small', sub: 'YOLO26s · 85 lớp', map50: 0.921, bytes: 19148919, file: 'sign85-yolo26s-fp16.onnx', cache: 'dk-sign-model-sign85-small-v1', note: 'Cân bằng tốc độ và độ chính xác cho máy trung bình.' },
    { id: 'medium', name: 'Medium', sub: 'YOLO26m · 85 lớp', map50: 0.953, bytes: 40992433, file: 'sign85-yolo26m-fp16.onnx', cache: 'dk-sign-model-sign85-medium-v1', note: 'Chính xác nhất trong ba bản, nặng và tốn RAM hơn.' }
  ];
  CATALOG.forEach(function (m) { m.url = BASE + m.file; m.classes = CLASSES85; });
  function recommendedId(tier) {
    return tier === 'weak' ? 'nano' : tier === 'strong' ? 'medium' : 'small';
  }
  function fmtMb(bytes) { return (bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0).replace('.', ',') + ' MB'; }
  async function cacheState(m) {
    try {
      if (typeof caches === 'undefined') return false;
      var c = await caches.open(m.cache);
      return !!(await c.match(m.file));
    } catch (e) { return false; }
  }
  async function download(m, onPct) {
    var resp = await fetch(m.url);
    if (!resp.ok) throw new Error('máy chủ mô hình trả ' + resp.status);
    var loaded = 0, chunks = [];
    if (resp.body && resp.body.getReader) {
      var reader = resp.body.getReader();
      for (;;) {
        var part = await reader.read();
        if (part.done) break;
        chunks.push(part.value); loaded += part.value.length;
        if (onPct) onPct(Math.min(100, Math.round(loaded / m.bytes * 100)));
      }
    } else {
      chunks.push(new Uint8Array(await resp.arrayBuffer()));
      loaded = chunks[0].length;
    }
    var buf = new Uint8Array(loaded), off = 0;
    chunks.forEach(function (c) { buf.set(c, off); off += c.length; });
    var cache = await caches.open(m.cache);
    await cache.put(m.file, new Response(buf.buffer));
    if (onPct) onPct(100);
  }
  async function remove(m) {
    if (typeof caches !== 'undefined') await caches.delete(m.cache);
  }
  function mount(panel, hooks) {
    if (!panel || document.getElementById('dkCamModelChip')) return null;
    var style = document.createElement('style');
    style.textContent = [
      '#dkCamModelChip{position:absolute;top:calc(10px + var(--safe-top,0px));right:12px;z-index:6;max-width:46vw;padding:8px 12px;border:1px solid rgba(255,255,255,.28);border-radius:999px;background:rgba(10,15,25,.72);color:#fff;font:800 12.5px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}',
      '#dkCamModelMenu{position:absolute;top:calc(54px + var(--safe-top,0px));right:10px;z-index:7;width:min(340px,calc(100vw - 20px));max-height:calc(100dvh - 150px);overflow-y:auto;box-sizing:border-box;padding:12px;border-radius:20px;background:rgba(13,18,28,.94);border:1px solid rgba(255,255,255,.18);color:#fff;box-shadow:0 18px 44px rgba(0,0,0,.5);font-family:system-ui,sans-serif}',
      'body.light-mode #dkCamModelMenu{background:rgba(255,255,255,.96);color:#0f172a;border-color:rgba(15,23,42,.14)}',
      '.dkModelRow{padding:11px;border:1px solid rgba(127,127,127,.35);border-radius:16px;margin-top:9px}',
      '.dkModelRow.dkModelOn{border-color:#22c55e;box-shadow:inset 0 0 0 1px #22c55e}',
      '.dkModelBadge{display:inline-block;padding:2px 8px;border-radius:999px;background:#22c55e;color:#052e16;font-size:11px;font-weight:800;margin-left:6px}',
      '.dkModelBtns{display:flex;gap:7px;margin-top:9px}.dkModelBtns button{flex:1;padding:9px 6px;border-radius:999px;border:1px solid rgba(127,127,127,.45);background:transparent;color:inherit;font-weight:800;font-size:12.5px;cursor:pointer}',
      '.dkModelBtns button.dkModelPick{background:#22c55e;border-color:#22c55e;color:#052e16}',
      '.dkModelBtns button:disabled{opacity:.45;cursor:default}'
    ].join('\n');
    panel.appendChild(style);
    var chip = document.createElement('button');
    chip.id = 'dkCamModelChip'; chip.type = 'button';
    chip.setAttribute('aria-label', 'Chọn mô hình camera');
    panel.appendChild(chip);
    var menu = document.createElement('div');
    menu.id = 'dkCamModelMenu'; menu.style.display = 'none';
    menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'Mô hình camera');
    panel.appendChild(menu);
    var busy = {};
    function activeId() { return hooks.getActiveId ? hooks.getActiveId() : 'live108'; }
    function renderChip() {
      var id = activeId();
      var m = CATALOG.filter(function (x) { return x.id === id; })[0];
      chip.textContent = 'Mô hình: ' + (m ? m.name : '108 lớp') + ' ▾';
    }
    async function renderMenu() {
      var tier = hooks.getTier ? hooks.getTier() : 'medium';
      var rec = recommendedId(tier);
      var tierName = tier === 'weak' ? 'máy yếu' : tier === 'strong' ? 'máy mạnh' : 'máy trung bình';
      var html = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:15px">Mô hình camera</b><button id="dkCamModelClose" aria-label="Đóng chọn mô hình" style="border:none;background:transparent;color:inherit;font-size:20px;font-weight:800;cursor:pointer">×</button></div>'
        + '<div style="font-size:12.5px;line-height:1.45;opacity:.88;margin-top:4px">Máy này được xếp là <b>' + tierName + '</b>. Ba bản dưới đây là 85 lớp, thiếu một số lớp so với bản mặc định 108 lớp đang giữ làm mặc định.</div>';
      for (var i = 0; i < CATALOG.length; i++) {
        var m = CATALOG[i];
        var downloaded = await cacheState(m);
        var on = activeId() === m.id;
        html += '<div class="dkModelRow' + (on ? ' dkModelOn' : '') + '">'
          + '<div><b>' + m.name + '</b>' + (m.id === rec ? '<span class="dkModelBadge">Khuyến nghị</span>' : '') + (on ? '<span class="dkModelBadge">Đang dùng</span>' : '') + '</div>'
          + '<div style="font-size:12.5px;opacity:.88;margin-top:3px">' + m.sub + ' · ' + fmtMb(m.bytes) + ' · mAP50 ' + String(m.map50).replace('.', ',') + '</div>'
          + '<div style="font-size:12.5px;opacity:.88;margin-top:3px">' + m.note + '</div>'
          + '<div style="font-size:12px;font-weight:800;margin-top:5px" id="dkModelState-' + m.id + '">' + (downloaded ? 'Đã tải trên máy' : 'Chưa tải') + '</div>'
          + '<div class="dkModelBtns">'
          + '<button class="dkModelPick" data-dkmodel-pick="' + m.id + '"' + (busy[m.id] ? ' disabled' : '') + '>' + (on ? 'Đang dùng' : 'Chọn') + '</button>'
          + (downloaded
            ? '<button data-dkmodel-del="' + m.id + '"' + (busy[m.id] ? ' disabled' : '') + '>Xóa</button>'
            : '<button data-dkmodel-dl="' + m.id + '"' + (busy[m.id] ? ' disabled' : '') + '>Tải</button>')
          + '</div></div>';
      }
      html += '<button id="dkCamModelDefault" style="width:100%;margin-top:11px;padding:10px;border-radius:999px;border:1px solid rgba(127,127,127,.45);background:transparent;color:inherit;font-weight:800;cursor:pointer">Về mặc định 108 lớp</button>';
      menu.innerHTML = html;
      document.getElementById('dkCamModelClose').onclick = function () { menu.style.display = 'none'; };
      document.getElementById('dkCamModelDefault').onclick = async function () {
        if (hooks.onSelect) await hooks.onSelect(null);
        renderChip(); renderMenu();
      };
      menu.querySelectorAll('[data-dkmodel-pick]').forEach(function (b) {
        b.onclick = async function () {
          var m = CATALOG.filter(function (x) { return x.id === b.getAttribute('data-dkmodel-pick'); })[0];
          if (hooks.onSelect) await hooks.onSelect(m);
          renderChip(); renderMenu();
        };
      });
      menu.querySelectorAll('[data-dkmodel-dl]').forEach(function (b) {
        b.onclick = async function () {
          var m = CATALOG.filter(function (x) { return x.id === b.getAttribute('data-dkmodel-dl'); })[0];
          busy[m.id] = true; renderMenu();
          try {
            await download(m, function (pct) {
              var s = document.getElementById('dkModelState-' + m.id);
              if (s) s.textContent = 'Đang tải ' + pct + '%';
            });
            if (hooks.onStatus) hooks.onStatus('Đã tải mô hình ' + m.name + ' (' + fmtMb(m.bytes) + ').');
          } catch (e) {
            if (hooks.onStatus) hooks.onStatus('Chưa tải được mô hình ' + m.name + ': ' + String(e && e.message || e) + '. File có thể chưa được đưa lên máy chủ mô hình.');
          }
          busy[m.id] = false; renderMenu();
        };
      });
      menu.querySelectorAll('[data-dkmodel-del]').forEach(function (b) {
        b.onclick = async function () {
          var m = CATALOG.filter(function (x) { return x.id === b.getAttribute('data-dkmodel-del'); })[0];
          await remove(m);
          if (hooks.onStatus) hooks.onStatus('Đã xóa mô hình ' + m.name + ' khỏi máy.');
          renderChip(); renderMenu();
        };
      });
    }
    chip.onclick = function () {
      var open = menu.style.display !== 'none';
      menu.style.display = open ? 'none' : 'block';
      if (!open) renderMenu();
    };
    renderChip();
    return { renderChip: renderChip, renderMenu: renderMenu, chip: chip, menu: menu };
  }
  window.DKModelChip = { catalog: CATALOG, classes85: CLASSES85, recommendedId: recommendedId, mount: mount, cacheState: cacheState };
})();
