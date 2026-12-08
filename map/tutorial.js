/* ================= Duong Viet - Tutorial tuong tac cho nguoi moi =================
   File rieng cho huong dan nguoi moi: moi buoc bat buoc cham dung nut dang
   sang, kiem tra da tuong tac that (panel mo ra) moi cho sang buoc tiep.
   Mo lai bat cu luc nao: Menu -> Huong dan su dung (window.dkStartOnboard). */
(function(){
  var OB_KEY = 'drivekit_onboard_v3';

  try{
    var css = document.createElement('style');
    css.textContent = [
      '#dkObDim{position:fixed;inset:0;background:rgba(2,6,23,.55);z-index:11990;opacity:0;transition:opacity .25s;pointer-events:none}',
      '#dkObDim.on{opacity:1}',
      '.dk-ob-hl{position:relative !important;z-index:11995 !important;border-radius:14px;box-shadow:0 0 0 3px #14b8a6,0 0 0 9999px rgba(2,6,23,.55) !important;animation:dkObPulse 1.1s ease-in-out infinite}',
      '@keyframes dkObPulse{0%,100%{box-shadow:0 0 0 3px #0f766e,0 0 0 9999px rgba(2,6,23,.55)}50%{box-shadow:0 0 0 5px #5eead4,0 0 0 9999px rgba(2,6,23,.55)}}',
      '#dkObCard{position:fixed;left:50%;transform:translateX(-50%);width:min(92vw,430px);max-height:40vh;overflow-y:auto;background:var(--card,#fff);color:var(--text,#0f172a);border:1px solid var(--border,#e2e8f0);border-radius:18px;padding:14px 16px 12px;box-shadow:0 16px 44px rgba(0,0,0,.35);z-index:12000;animation:dkObIn .22s ease}',
      '@keyframes dkObIn{from{opacity:0;transform:translateX(-50%) translateY(8px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}',
      '#dkObCard.dk-ob-center{top:50%;transform:translate(-50%,-50%);text-align:center;max-height:70vh;animation:dkObInC .22s ease}',
      '@keyframes dkObInC{from{opacity:0;transform:translate(-50%,-46%)}to{opacity:1;transform:translate(-50%,-50%)}}',
      '.dk-ob-top{display:flex;align-items:center;gap:10px;margin-bottom:6px}',
      '#dkObCard.dk-ob-center .dk-ob-top{flex-direction:column;gap:6px}',
      '.dk-ob-ic{width:40px;height:40px;flex:none;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:18px;color:#fff;background:linear-gradient(135deg,#0f766e,#14b8a6);box-shadow:0 5px 14px rgba(13,148,136,.4)}',
      '#dkObCard.dk-ob-center .dk-ob-ic{width:58px;height:58px;border-radius:18px;font-size:25px}',
      '.dk-ob-step{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#0d9488}',
      '#dkObCard h4{margin:1px 0 0;font-size:16px;line-height:1.3}',
      '#dkObCard.dk-ob-center h4{font-size:19px}',
      '#dkObCard p{margin:0 0 8px;font-size:13.5px;line-height:1.5;color:var(--text-muted,#475569)}',
      '.dk-ob-do{font-weight:700;color:var(--text,#0f172a) !important}',
      '.dk-ob-tips{margin:0 0 8px;padding:8px 11px;background:var(--card-2,#f0fdfa);border:1px solid var(--border,#ccfbf1);border-radius:11px;text-align:left}',
      '.dk-ob-tips div{font-size:12.5px;line-height:1.45;color:var(--text-muted,#475569);padding-left:17px;position:relative}',
      '.dk-ob-tips div:before{content:"✓";position:absolute;left:0;color:#0d9488;font-weight:800}',
      '.dk-ob-status{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;margin:0 0 8px;color:#b45309}',
      '.dk-ob-status.ok{color:#0f766e}',
      '.dk-ob-dot{width:9px;height:9px;border-radius:99px;background:#f59e0b;flex:none;animation:dkObDot 1s ease-in-out infinite}',
      '.dk-ob-status.ok .dk-ob-dot{background:#14b8a6;animation:none}',
      '@keyframes dkObDot{0%,100%{opacity:1}50%{opacity:.3}}',
      '.dk-ob-bar{height:5px;border-radius:99px;background:var(--card-2,#e2e8f0);overflow:hidden;margin:0 0 10px}',
      '.dk-ob-bar i{display:block;height:100%;background:linear-gradient(90deg,#0f766e,#2dd4bf);border-radius:99px;transition:width .3s}',
      '.dk-ob-btns{display:flex;gap:8px;align-items:center}',
      '.dk-ob-btns button{border:0;border-radius:11px;padding:10px 14px;font-weight:700;font-size:13.5px;cursor:pointer}',
      '.dk-ob-next{background:linear-gradient(135deg,#0f766e,#14b8a6);color:#fff;flex:1;box-shadow:0 5px 14px rgba(13,148,136,.35)}',
      '.dk-ob-next:disabled{background:#94a3b8;box-shadow:none;opacity:.65;cursor:not-allowed}',
      '.dk-ob-back{background:var(--card-2,#f1f5f9);color:var(--text,#0f172a)}',
      '.dk-ob-skip{background:transparent;color:var(--text-muted,#64748b);padding:10px 6px !important}'
    ].join('\n');
    document.head.appendChild(css);
  }catch(e){}

  function has(id, cls){ var el = document.getElementById(id); return !!(el && el.classList.contains(cls)); }
  function call(fn){ try{ if (typeof window[fn] === 'function') window[fn](); }catch(e){} }

  var steps = [
    { center: true, icon: 'fa-map-location-dot', title: 'Chào mừng đến Đường Việt!',
      text: 'Bản đồ và dẫn đường cho xe máy, ô tô, xe tải và xe buýt khắp Việt Nam. Phần cơ bản luôn miễn phí. Hướng dẫn này bạn sẽ tự tay chạm thử từng nút, khoảng 1 phút là nắm hết.',
      tips: ['Bấm "Bỏ qua" bất cứ lúc nào nếu muốn tự khám phá', 'Xem lại trong Menu → Hướng dẫn sử dụng'],
      action: 'Bấm "Bắt đầu học" để vào bước đầu tiên.' },
    { sel: '#searchBar', icon: 'fa-magnifying-glass', title: 'Tìm địa điểm',
      action: 'Chạm vào ô tìm kiếm đang sáng ở phía trên.',
      text: 'Đây là nơi bạn gõ tên địa điểm, địa chỉ, dán link Google Maps hoặc tọa độ. Chạm vào ô là thấy địa điểm đã lưu và những nơi bạn tìm gần đây.',
      tips: ['Gõ không dấu vẫn tìm được, ví dụ "da lat"', 'Chạm một pin trên bản đồ để xem ảnh, giờ mở cửa và nút chỉ đường'],
      verify: function(){ return has('suggestionsBox','show') || document.activeElement === document.getElementById('topSearchInput'); },
      doneText: 'Đúng rồi! Bạn vừa mở tìm kiếm. Thử gõ tên một nơi bạn muốn đến.',
      cleanup: function(){ call('closeSearch'); } },
    { sel: '#mainDirBtn', icon: 'fa-diamond-turn-right', title: 'Mở chỉ đường',
      action: 'Chạm nút chỉ đường màu xanh đang sáng ở thanh dưới.',
      text: 'Nút này mở phần chỉ đường: nhập điểm đi và điểm đến, app tính tuyến, thời gian, phí trạm thu phí và thời tiết dọc đường.',
      tips: ['Điểm đi mặc định là vị trí GPS của bạn', 'Thêm được điểm dừng giữa đường cho chuyến nhiều chặng'],
      verify: function(){ return has('dirSheet','open'); },
      doneText: 'Đúng rồi! Bảng chỉ đường đã mở. Giờ chọn loại xe ở bước tiếp theo.' },
    { sel: '.vehicle-mode-btn[data-mode="motorcycle"]', icon: 'fa-motorcycle', title: 'Chọn loại xe',
      action: 'Chạm nút "Xe máy" đang sáng trong bảng chỉ đường.',
      text: 'Chọn đúng loại xe rất quan trọng: app sẽ tránh đường cấm theo loại xe, chọn tuyến phù hợp và tính phí thu phí đúng nhóm xe. Xe tải và xe buýt còn được tránh các tuyến bị cấm tải trọng.',
      tips: ['Đi xe nào chọn xe đó, đừng để mặc định ô tô khi đi xe máy'],
      verify: function(){ var b = document.querySelector('.vehicle-mode-btn[data-mode="motorcycle"]'); return !!(b && b.classList.contains('active')); },
      doneText: 'Đúng rồi! Đã chọn xe máy. Từ giờ tuyến đường sẽ tính theo xe máy.',
      cleanup: function(){ call('closeDirections'); } },
    { sel: '#btnLayerMenu', icon: 'fa-layer-group', title: 'Lớp bản đồ',
      action: 'Chạm nút lớp bản đồ đang sáng.',
      text: 'Tại đây bạn bật tắt: vệ tinh, giao thông trực tiếp, ảnh 360°, trạm thu phí, biển báo, chợ và siêu thị, bệnh viện, trạm dừng nghỉ...',
      tips: ['Đường xanh là thoáng, vàng là chậm, đỏ là kẹt xe', 'Ảnh 360° giúp xem trước mặt tiền và lối vào địa điểm'],
      verify: function(){ return has('layerMenu','show'); },
      doneText: 'Đúng rồi! Thử bật một lớp bất kỳ, ví dụ vệ tinh, rồi bấm Tiếp theo.',
      cleanup: function(){ var m = document.getElementById('layerMenu'); if (m) m.classList.remove('show'); } },
    { sel: '#btnNearbySearch', icon: 'fa-location-dot', title: 'Quanh đây',
      action: 'Chạm nút "Quanh đây" đang sáng.',
      text: 'Tìm nhanh thứ bạn cần gần vị trí hiện tại: cây xăn, trạm dừng nghỉ, khách sạn, quán ăn, bệnh viện... kèm khoảng cách và nút chỉ đường tới nơi.',
      tips: ['Rất tiện khi đang đi đường và cần dừng nghỉ gấp'],
      verify: function(){ return has('nearbySearchPanel','open'); },
      doneText: 'Đúng rồi! Chọn một nhóm, ví dụ cây xăn, app sẽ liệt kê các nơi gần bạn nhất.',
      cleanup: function(){ call('closeNearbySearchPanel'); } },
    { sel: '#btnReport', icon: 'fa-triangle-exclamation', title: 'Báo cáo cảnh báo',
      action: 'Chạm nút cảnh báo màu đỏ đang sáng.',
      text: 'Thấy kẹt xe, tai nạn, ngập nước hay đường xấu, bạn báo cáo tại đây để người đi sau biết mà tránh. Nút ghim xanh bên cạnh giúp thêm địa điểm còn thiếu lên bản đồ.',
      tips: ['Báo cáo của bạn hiện ngay trên bản đồ của mọi người'],
      verify: function(){ return has('reportModal','open'); },
      doneText: 'Đúng rồi! Đây là bảng báo cáo. Lần này đừng gửi thử, bấm Tiếp theo để đi tiếp.',
      cleanup: function(){ var m = document.getElementById('reportModal'); if (m) m.classList.remove('open'); } },
    { sel: '#mainLocateBtn', icon: 'fa-location-crosshairs', title: 'Về vị trí của bạn',
      action: 'Chạm nút định vị đang sáng.',
      text: 'Nút này đưa bản đồ về vị trí GPS của bạn. Khi dẫn đường, mũi tên bám sát tuyến, có giọng nói nhắc rẽ, vòng tròn tốc độ và cảnh báo phía trước.',
      tips: ['Kéo bản đồ xem trước đường đi, bấm nút này để quay lại vị trí'],
      verify: function(){ return true; },
      doneText: 'Đúng rồi! Bản đồ đã về vị trí của bạn.' },
    { sel: '#btnAiFab', icon: 'fa-robot', title: 'Trợ lý AI',
      action: 'Chạm nút AI đang sáng.',
      text: 'Hỏi AI lập kế hoạch chuyến đi, tính phí cầu đường, tìm khách sạn có giá thật, xem thời tiết dọc tuyến. Bấm nút micro để nói tiếng Việt thay vì gõ.',
      tips: ['Lệnh nhanh như "phóng to", "về nhà", "còn bao xa" chạy ngay trên máy, không tốn phí', 'AI nhớ chuyến đi để gợi ý điểm dừng hợp lý'],
      verify: function(){ return has('aiSheet','open'); },
      doneText: 'Đúng rồi! Thử hỏi AI một câu, ví dụ "Đi Đà Lạt qua mấy trạm thu phí?"',
      cleanup: function(){ call('closeAiSheet'); } },
    { sel: '#mainMenuBtn', icon: 'fa-bars', title: 'Menu chính',
      action: 'Chạm nút menu đang sáng ở góc trên.',
      text: 'Mọi thứ còn lại nằm ở đây: Live Room chia sẻ vị trí trực tiếp với bạn bè, tải bản đồ offline khi mất mạng, lộ trình và chuyến đi đã lưu, cài đặt sáng/tối và các gói cước.',
      tips: ['Cài Đường Việt vào màn hình chính để mở nhanh như app thật', 'Mục "Hướng dẫn sử dụng" cũng nằm trong menu này'],
      verify: function(){ return has('profileModal','open'); },
      doneText: 'Đúng rồi! Đây là menu chính. Bấm Tiếp theo để kết thúc hướng dẫn.',
      cleanup: function(){ call('closeMenu'); } },
    { center: true, icon: 'fa-circle-check', title: 'Sẵn sàng lên đường!',
      text: 'Bạn đã tự tay thử hết các tính năng chính. Chúc bạn có những chuyến đi an toàn và thuận lợi cùng Đường Việt.',
      tips: ['Xem lại hướng dẫn: Menu → Hướng dẫn sử dụng', 'Bản đồ và dẫn đường cơ bản luôn miễn phí'],
      action: 'Bấm "Bắt đầu khám phá" để dùng bản đồ.' }
  ];

  var idx = 0, card = null, dim = null, done = false, pollTimer = null, clickHandler = null, targetEl = null;

  function clearHl(){ document.querySelectorAll('.dk-ob-hl').forEach(function(el){ el.classList.remove('dk-ob-hl'); }); }
  function ensure(){
    if (!dim){ dim = document.createElement('div'); dim.id = 'dkObDim'; document.body.appendChild(dim); }
    if (!card){ card = document.createElement('div'); card.id = 'dkObCard'; document.body.appendChild(card); }
  }
  function stopWatch(){
    if (pollTimer){ clearInterval(pollTimer); pollTimer = null; }
    if (targetEl && clickHandler){ targetEl.removeEventListener('click', clickHandler); }
    clickHandler = null;
  }
  function placeCard(el){
    if (!el){ card.className = 'dk-ob-center'; card.style.top = ''; card.style.bottom = ''; return; }
    card.className = '';
    var r = el.getBoundingClientRect();
    var centerY = r.top + r.height / 2;
    if (centerY < window.innerHeight * 0.5){
      card.style.top = ''; card.style.bottom = 'calc(150px + var(--safe-bottom, 0px))';
    } else {
      card.style.bottom = ''; card.style.top = 'calc(150px + var(--safe-top, 0px))';
    }
  }
  function render(){
    var step = steps[idx];
    var pct = Math.round(((idx + 1) / steps.length) * 100);
    var tipsHtml = (step.tips && step.tips.length) ? '<div class="dk-ob-tips">' + step.tips.map(function(t){ return '<div>' + t + '</div>'; }).join('') + '</div>' : '';
    var statusHtml = '';
    if (!step.center){
      statusHtml = done
        ? '<div class="dk-ob-status ok"><span class="dk-ob-dot"></span>' + (step.doneText || 'Đúng rồi!') + '</div>'
        : '<div class="dk-ob-status"><span class="dk-ob-dot"></span>Đang chờ bạn chạm nút đang sáng...</div>';
    }
    var nextLabel = idx === 0 ? 'Bắt đầu học' : (idx === steps.length - 1 ? 'Bắt đầu khám phá' : 'Tiếp theo');
    card.innerHTML =
      '<div class="dk-ob-top"><div class="dk-ob-ic"><i class="fas ' + step.icon + '"></i></div>' +
      '<div><div class="dk-ob-step">Bước ' + (idx + 1) + ' / ' + steps.length + '</div><h4>' + step.title + '</h4></div></div>' +
      (step.action ? '<p class="dk-ob-do">👆 ' + step.action + '</p>' : '') +
      '<p>' + step.text + '</p>' + tipsHtml + statusHtml +
      '<div class="dk-ob-bar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="dk-ob-btns">' +
      (idx < steps.length - 1 ? '<button type="button" class="dk-ob-skip">Bỏ qua</button>' : '') +
      (idx > 0 ? '<button type="button" class="dk-ob-back">Quay lại</button>' : '') +
      '<button type="button" class="dk-ob-next"' + ((step.center || done) ? '' : ' disabled') + '>' + nextLabel + '</button></div>';
    var sk = card.querySelector('.dk-ob-skip'); if (sk) sk.onclick = finish;
    var bk = card.querySelector('.dk-ob-back'); if (bk) bk.onclick = function(){ go(idx - 1); };
    card.querySelector('.dk-ob-next').onclick = function(){ go(idx + 1); };
  }
  function markDone(){
    if (done) return;
    done = true;
    stopWatch();
    clearHl();
    if (dim) dim.classList.remove('on');
    render();
  }
  function watch(step){
    stopWatch();
    if (!targetEl) return;
    clickHandler = function(){
      var tries = 0;
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = setInterval(function(){
        tries++;
        var ok = true;
        try{ ok = step.verify ? !!step.verify() : true; }catch(e){ ok = true; }
        if (ok){ markDone(); }
        else if (tries > 30){ clearInterval(pollTimer); pollTimer = null; }
      }, 100);
    };
    targetEl.addEventListener('click', clickHandler);
    /* Truong hop panel da mo san tu truoc: coi nhu da tuong tac */
    try{ if (step.verify && step.verify() && idx > 0 && steps[idx - 1] && steps[idx - 1].cleanup == null) markDone(); }catch(e){}
  }
  function show(i){
    stopWatch(); clearHl();
    if (i >= steps.length){ finish(); return; }
    if (i < 0) i = 0;
    var step = steps[i];
    var el = step.sel ? document.querySelector(step.sel) : null;
    if (step.sel && !el){ show(i + 1); return; }
    idx = i; done = false; targetEl = el;
    ensure();
    if (el){ el.classList.add('dk-ob-hl'); dim.classList.remove('on'); }
    else { dim.classList.add('on'); }
    placeCard(el);
    render();
    if (el) watch(step);
  }
  function go(i){
    var cur = steps[idx];
    if (cur && cur.cleanup){ try{ cur.cleanup(); }catch(e){} }
    show(i);
  }
  function finish(){
    stopWatch(); clearHl();
    try{ localStorage.setItem(OB_KEY, '1'); }catch(e){}
    var cur = steps[idx];
    if (cur && cur.cleanup){ try{ cur.cleanup(); }catch(e){} }
    if (dim){ dim.remove(); dim = null; }
    if (card){ card.remove(); card = null; }
  }
  window.dkStartOnboard = function(){
    try{ if (typeof closeMenu === 'function') closeMenu(); }catch(e){}
    setTimeout(function(){ show(0); }, 250);
  };
  function maybeStart(){
    try{
      if (localStorage.getItem(OB_KEY)) return;
      var ui = document.getElementById('appUI');
      if (!ui || ui.classList.contains('hidden')) return;
      if (!document.querySelector('#searchBar')) return;
      setTimeout(function(){ if (!card) show(0); }, 1200);
    }catch(e){}
  }
  var timer = setInterval(function(){ maybeStart(); if (card) clearInterval(timer); }, 1500);
  setTimeout(function(){ clearInterval(timer); }, 60000);
})();
