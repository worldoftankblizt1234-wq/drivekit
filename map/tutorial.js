/* ================= Duong Viet - Tutorial tuong tac cho nguoi moi =================
   File rieng cho huong dan nguoi moi: moi buoc bat buoc cham dung nut dang
   sang, kiem tra da tuong tac that (panel mo ra) moi cho sang buoc tiep.
   Mo lai bat cu luc nao: Menu -> Huong dan su dung (window.dkStartOnboard). */
(function(){
  var OB_KEY = 'drivekit_onboard_v4';

  try{
    var css = document.createElement('style');
    css.textContent = [
      '#dkObDim{position:fixed;inset:0;background:rgba(2,6,23,.55);z-index:11990;opacity:0;transition:opacity .25s;pointer-events:none}',
      '#dkObDim.on{opacity:1}',
      '.dk-ob-hl{position:relative !important;z-index:11995 !important;border-radius:14px;box-shadow:0 0 0 3px #14b8a6,0 0 0 9999px rgba(2,6,23,.55) !important;animation:dkObPulse 1.1s ease-in-out infinite}',
      '@keyframes dkObPulse{0%,100%{box-shadow:0 0 0 3px #0f766e,0 0 0 9999px rgba(2,6,23,.55)}50%{box-shadow:0 0 0 5px #5eead4,0 0 0 9999px rgba(2,6,23,.55)}}',
      '#dkObCard{position:fixed;left:50%;transform:translateX(-50%);width:min(92vw,430px);max-height:42vh;overflow-y:auto;background:var(--card,#fff);color:var(--text,#0f172a);border:1px solid var(--border,#e2e8f0);border-radius:18px;padding:14px 16px 12px;box-shadow:0 16px 44px rgba(0,0,0,.35);z-index:12000;animation:dkObIn .22s ease}',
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
      text: 'Bản đồ và dẫn đường cho xe máy, ô tô, xe tải và xe buýt khắp Việt Nam. Phần bản đồ và dẫn đường cơ bản luôn miễn phí. Hướng dẫn này chỉ hết mọi tính năng trong app: bạn sẽ tự tay chạm thử từng nút, khoảng 2 phút là nắm hết.',
      tips: ['Bấm "Bỏ qua" bất cứ lúc nào nếu muốn tự khám phá', 'Xem lại trong Menu → Hướng dẫn sử dụng'],
      action: 'Bấm "Bắt đầu học" để vào bước đầu tiên.' },
    { sel: '#searchBar', icon: 'fa-magnifying-glass', title: 'Tìm địa điểm',
      action: 'Chạm vào ô tìm kiếm đang sáng ở phía trên.',
      text: 'Gõ tên địa điểm hoặc địa chỉ, dán link Google Maps, hoặc nhập tọa độ. Chạm vào ô là thấy địa điểm đã lưu (Nhà, Công ty...) và những nơi bạn tìm gần đây.',
      tips: ['Gõ không dấu vẫn tìm được, ví dụ "da lat"', 'Chạm một pin trên bản đồ để mở thẻ chi tiết: ảnh thật, giờ mở cửa, nút Chỉ đường, Lưu và Chia sẻ'],
      verify: function(){ return has('suggestionsBox','show') || document.activeElement === document.getElementById('topSearchInput'); },
      doneText: 'Đúng rồi! Bạn vừa mở tìm kiếm. Thử gõ tên một nơi bạn muốn đến.',
      cleanup: function(){ call('closeSearch'); } },
    { sel: '#mainDirBtn', icon: 'fa-diamond-turn-right', title: 'Mở chỉ đường',
      action: 'Chạm nút chỉ đường màu xanh đang sáng ở thanh dưới.',
      text: 'Bảng chỉ đường gồm ô Điểm đi (mặc định là vị trí GPS của bạn) và ô Điểm đến. Bạn có thể chọn điểm trên bản đồ, đổi chiều đi về, và xem mọi tuyến đường khả thi.',
      tips: ['Bấm nút mũi tên cạnh Điểm đi để cập nhật lại GPS'],
      verify: function(){ return has('dirSheet','open'); },
      doneText: 'Đúng rồi! Bảng chỉ đường đã mở. Giờ chọn loại xe ở bước tiếp theo.' },
    { sel: '.vehicle-mode-btn[data-mode="motorcycle"]', panel: '#dirSheet', icon: 'fa-motorcycle', title: 'Chọn loại xe',
      action: 'Chạm nút "Xe máy" đang sáng trong bảng chỉ đường.',
      text: 'Có 8 chế độ: Ô tô, Kẹt xe (né tắc đường), Xe CN, Xe tải, Xe buýt, Xe máy, Đi bộ và Xe đạp. Chọn đúng xe thì app tránh đường cấm theo loại xe, tránh tuyến cấm tải trọng với xe tải/xe buýt và tính phí thu phí đúng nhóm xe.',
      tips: ['Đi xe nào chọn xe đó, đừng để mặc định ô tô khi đi xe máy'],
      verify: function(){ var b = document.querySelector('.vehicle-mode-btn[data-mode="motorcycle"]'); return !!(b && b.classList.contains('active')); },
      doneText: 'Đúng rồi! Đã chọn xe máy. Từ giờ tuyến đường tính theo xe máy.' },
    { sel: '#dirInputEnd', panel: '#dirSheet', icon: 'fa-flag-checkered', title: 'Nhập điểm đến và xem tuyến',
      action: 'Chạm ô "Điểm đến" đang sáng.',
      text: 'Nhập điểm đến xong, bấm "Xem tất cả tuyến đường" để so sánh các tuyến: thời gian, quãng đường, phí trạm thu phí từng trạm, thời tiết dọc tuyến theo giờ đến và giờ đến dự kiến. Trong bản xem tuyến bạn thêm được điểm dừng giữa đường và chia sẻ lộ trình cho người khác.',
      tips: ['Tuyến có phí thu phí sẽ hiện rõ từng trạm và giá theo nhóm xe', 'Thời tiết dọc tuyến cảnh báo đoạn nào sắp mưa để bạn chuẩn bị'],
      verify: function(){ return has('suggestionsBox','show') || document.activeElement === document.getElementById('dirInputEnd'); },
      doneText: 'Đúng rồi! Nhập điểm đến tại đây, app sẽ tính tuyến cho bạn.',
      cleanup: function(){ call('closeSearch'); call('closeDirections'); } },
    { sel: '#btnLayerMenu', icon: 'fa-layer-group', title: 'Lớp bản đồ',
      action: 'Chạm nút lớp bản đồ đang sáng.',
      text: 'Đổi nền bản đồ giữa bản đồ đường phố và vệ tinh, bật giao thông trực tiếp để thấy đường nào đang kẹt: xanh là thoáng, vàng là chậm, đỏ là kẹt cứng.',
      tips: ['Vệ tinh giúp nhìn rõ lối vào, bãi xe và mặt tiền địa điểm'],
      verify: function(){ return has('layerMenu','show'); },
      doneText: 'Đúng rồi! Bảng lớp bản đồ đã mở. Bước sau mình mở thêm lớp dữ liệu.' },
    { sel: '#btnLayerMore', panel: '#layerMenu', icon: 'fa-database', title: 'Lớp dữ liệu trên bản đồ',
      action: 'Chạm nút "Thêm lớp dữ liệu" đang sáng.',
      text: 'Bật tắt từng lớp: Thư viện địa điểm nổi bật khắp cả nước (dấu sao), trạm dừng nghỉ, biển báo giao thông, trạm thu phí kèm giá. Chợ, siêu thị và cửa hàng tiện lợi tự hiện khi bạn phóng to bản đồ. Chạm vào pin bất kỳ để xem thẻ chi tiết và ảnh 360° nếu nơi đó có.',
      tips: ['Tắt bớt lớp khi bản đồ rối, bật lại khi cần tra cứu'],
      verify: function(){ var s = document.getElementById('layerDataSection'); return !!(s && s.style.display !== 'none'); },
      doneText: 'Đúng rồi! Thử tắt bật một lớp, ví dụ Trạm thu phí, rồi bấm Tiếp theo.',
      cleanup: function(){ var m = document.getElementById('layerMenu'); if (m) m.classList.remove('show'); } },
    { sel: '#btnNearbySearch', icon: 'fa-location-dot', title: 'Quanh đây',
      action: 'Chạm nút "Quanh đây" đang sáng.',
      text: 'Tìm nhanh thứ bạn cần gần vị trí hiện tại: cây xăn, trạm dừng nghỉ, khách sạn, quán ăn, bệnh viện, chợ... kèm khoảng cách và nút chỉ đường. Bạn cũng chọn được tâm tìm kiếm khác trên bản đồ, không nhất thiết là vị trí của bạn.',
      tips: ['Rất tiện khi đang đi đường và cần dừng nghỉ gấp', 'Nhiều địa điểm có ảnh thật và giờ mở cửa để bạn chọn'],
      verify: function(){ return has('nearbySearchPanel','open'); },
      doneText: 'Đúng rồi! Chọn một nhóm, ví dụ cây xăn, app liệt kê các nơi gần bạn nhất.',
      cleanup: function(){ call('closeNearbySearchPanel'); } },
    { sel: '#mainLocateBtn', icon: 'fa-location-crosshairs', title: 'Vị trí và dẫn đường',
      action: 'Chạm nút định vị đang sáng.',
      text: 'Nút này đưa bản đồ về vị trí GPS của bạn. Khi dẫn đường: mũi tên bám sát tuyến, giọng nói tiếng Việt nhắc rẽ, vòng tròn tốc độ kèm giới hạn tốc độ, cảnh báo biển báo và camera phía trước, quãng đường và thời gian còn lại. Đi sai đường, app tự tính lại tuyến.',
      tips: ['Kéo bản đồ xem trước đường đi, bấm nút này để quay lại vị trí', 'Đang dẫn đường, hỏi AI "còn bao xa" để nghe trả lời ngay'],
      verify: null,
      doneText: 'Đúng rồi! Bản đồ đã về vị trí của bạn.' },
    { sel: '#btnCompass', icon: 'fa-compass', title: 'La bàn và xoay bản đồ',
      action: 'Chạm nút la bàn đang sáng.',
      text: 'Xoay bản đồ theo hướng bạn đang đi hoặc đưa về hướng bắc ở trên. Khi dẫn đường, bản đồ tự xoay theo hướng di chuyển để bạn luôn nhìn về phía trước.',
      tips: ['Chạm la bàn một lần nữa để khóa hướng bắc cố định'],
      verify: null,
      doneText: 'Đúng rồi! Bạn vừa chạm la bàn. Thử xoay bản đồ bằng hai ngón tay xem sao.' },
    { sel: '#btnAiFab', icon: 'fa-robot', title: 'Trợ lý AI',
      action: 'Chạm nút AI đang sáng.',
      text: 'AI có 5 chế độ: Hỏi đáp, Tìm địa điểm, Lập kế hoạch chuyến đi, Phân tích tuyến đường và Phân tích nâng cao. AI tính phí cầu đường, tìm khách sạn có giá thật, xem thời tiết dọc tuyến, gợi ý điểm dừng nghỉ và lưu được chuyến đi cho bạn. Bấm nút micro để nói tiếng Việt thay vì gõ.',
      tips: ['Lệnh nhanh như "phóng to", "về nhà", "còn bao xa", "tìm cây xăn gần đây" chạy ngay trên máy, không tốn phí', 'Số TC trên góc là hạn mức AI của gói bạn đang dùng'],
      verify: function(){ return has('aiSheet','open'); },
      doneText: 'Đúng rồi! Thử hỏi AI: "Đi Đà Lạt qua mấy trạm thu phí, hết bao nhiêu tiền?"',
      cleanup: function(){ call('closeAiSheet'); } },
    { sel: '#mainMenuBtn', icon: 'fa-bars', title: 'Menu chính',
      action: 'Chạm nút menu đang sáng ở góc trên.',
      text: 'Menu chứa: Live Room, chia sẻ lộ trình hiện tại, chế độ Sáng/Tối, Cài đặt, Tải offline, lộ trình đã lưu, chuyến đi đã lưu, lịch sử chuyến đi, link đã chia sẻ và Hướng dẫn sử dụng này. Các bước sau mình vào từng mục.',
      tips: ['Chế độ tối tự bật ban đêm nếu bạn chưa chọn thủ công'],
      verify: function(){ return has('profileModal','open'); },
      doneText: 'Đúng rồi! Đây là menu chính. Giữ nguyên menu, mình xem Live Room trước.' },
    { sel: '#liveRoomCard button', panel: '#profileModal', icon: 'fa-users', title: 'Live Room: đi cùng nhau',
      action: 'Chạm nút "Mở Live Room" đang sáng.',
      text: 'Live Room chia sẻ vị trí trực tiếp với cả nhóm: tạo phòng nhận mã 6 ký tự, gửi mã hoặc link/QR cho bạn bè vào phòng, mọi người thấy nhau trên bản đồ theo thời gian thực. Rất tiện khi đi phượt hoặc đón nhau.',
      tips: ['Đóng Live Room bằng dấu X đỏ ở góc trên'],
      verify: function(){ var w = document.getElementById('liveRoomFrameWrap'); return !!(w && w.style.display === 'block'); },
      doneText: 'Đúng rồi! Live Room đã mở. Tạo phòng thử hoặc bấm Tiếp theo để đi tiếp.',
      cleanup: function(){ call('closeLiveRoomFrame'); call('openMenu'); } },
    { sel: 'button[onclick="dkOpenOffline()"]', panel: '#profileModal', icon: 'fa-download', title: 'Tải bản đồ offline',
      action: 'Chạm nút "Tải offline" đang sáng trong menu.',
      text: 'Tải trước bản đồ của vùng bạn sắp đi, kèm dữ liệu chỉ đường offline, để mất sóng vẫn xem bản đồ và dẫn đường được. Kéo bản đồ chọn vùng, xem dung lượng rồi bấm Tải xuống.',
      tips: ['Nên tải offline trước chuyến đi xa hoặc vùng núi ít sóng'],
      verify: function(){ var sh = document.getElementById('dkOffSheet'); return !!(sh && sh.getBoundingClientRect().top < window.innerHeight * 0.9); },
      doneText: 'Đúng rồi! Đây là màn hình tải offline. Vuốt xuống để đóng, hoặc bấm Tiếp theo.',
      cleanup: function(){ call('dkCloseOffline'); call('openMenu'); } },
    { sel: '#savedRoutesList', panel: '#profileModal', icon: 'fa-bookmark', title: 'Đã lưu và lịch sử',
      action: 'Chạm vào mục "Lộ trình đã lưu" đang sáng.',
      text: 'Mọi thứ bạn lưu đều ở đây: địa điểm đã lưu như Nhà và Công ty (lưu từ thẻ chi tiết của pin), lộ trình đã lưu, chuyến đi đã lưu kể cả chuyến AI lập cho bạn, lịch sử chuyến đi và các link bạn đã chia sẻ. Bấm vào một mục để mở lại ngay.',
      tips: ['Nút "Chia sẻ lộ trình hiện tại" ở trên gửi tuyến đường cho người khác mở'],
      verify: null,
      doneText: 'Đúng rồi! Sau này lưu gì, cứ vào menu tìm tại đây.' },
    { sel: 'button[onclick="openSettings()"]', panel: '#profileModal', icon: 'fa-gear', title: 'Cài đặt',
      action: 'Chạm nút "Cài đặt" đang sáng.',
      text: 'Ba nhóm cài đặt: Giọng nói (âm lượng, nhắc rẽ, cảnh báo), Hiển thị biển báo (bật tắt biển, chỉ hiện biển tốc độ, cỡ biển nhỏ vừa lớn) và Tuyến đường (khi đi sai đường: hỏi bạn hay tự động đổi tuyến).',
      tips: ['Đi xe máy nên bật cảnh báo giọng nói để không phải nhìn màn hình'],
      verify: function(){ return has('settingsModal','open'); },
      doneText: 'Đúng rồi! Chỉnh thử một mục, ví dụ cỡ biển báo, rồi bấm Tiếp theo.',
      cleanup: function(){ call('closeSettings'); call('closeMenu'); } },
    { center: true, icon: 'fa-tags', title: 'Gói cước: cơ bản luôn miễn phí',
      text: 'Bản đồ và dẫn đường cơ bản miễn phí mãi mãi. Các gói trả phí chỉ tăng hạn mức: PLUS 39.000đ, PREMIUM 69.000đ, CONNECT 80.000đ cho 30 ngày (gói năm rẻ hơn), thêm hạn mức AI, thời tiết, Live Room lớn hơn và ưu tiên xử lý. Gói AI riêng 49.000đ, hoặc nạp TC lẻ dùng dần không hết hạn. Xem chi tiết tại mục Bảng giá trên trang chủ.',
      tips: ['Dùng thử FREE thoải mái, chỉ nâng gói khi cần hạn mức cao hơn'],
      action: 'Bấm "Đã hiểu" để sang bước cuối.' },
    { center: true, icon: 'fa-mobile-screen-button', title: 'Cài app vào màn hình chính',
      text: 'Cài Đường Việt vào màn hình chính để mở nhanh như app thật, không cần mở trình duyệt. App sẽ hiện gợi ý cài đặt; trên iPhone, bấm nút Chia sẻ rồi chọn "Thêm vào Màn hình chính".',
      tips: ['Cài xong vẫn dùng chung tài khoản và dữ liệu đã lưu của bạn'],
      action: 'Bấm "Đã hiểu" để kết thúc hướng dẫn.' },
    { center: true, icon: 'fa-circle-check', title: 'Sẵn sàng lên đường!',
      text: 'Bạn đã tự tay thử hết mọi tính năng trong app. Chúc bạn có những chuyến đi an toàn và thuận lợi cùng Đường Việt.',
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
  function anchorRect(step, el){
    if (step && step.panel){
      var p = document.querySelector(step.panel);
      if (p){ var pr = p.getBoundingClientRect(); if (pr.height > 40) return pr; }
    }
    return el ? el.getBoundingClientRect() : null;
  }
  function placeCard(step, el){
    if (!el){ card.className = 'dk-ob-center'; card.style.top = ''; card.style.bottom = ''; card.style.maxHeight = ''; return; }
    card.className = '';
    var vh = window.innerHeight;
    var ar = anchorRect(step, el);
    var tr = el.getBoundingClientRect();
    var avoidTop = Math.min(ar.top, tr.top);
    var avoidBottom = Math.max(ar.bottom, tr.bottom);
    var centerY = (avoidTop + avoidBottom) / 2;
    if (centerY < vh * 0.5){
      card.style.top = ''; card.style.bottom = 'calc(150px + var(--safe-bottom, 0px))';
      card.style.maxHeight = Math.max(170, Math.min(vh * 0.42, vh - avoidBottom - 165)) + 'px';
    } else {
      card.style.bottom = ''; card.style.top = 'calc(132px + var(--safe-top, 0px))';
      card.style.maxHeight = Math.max(170, Math.min(vh * 0.42, avoidTop - 147)) + 'px';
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
    var nextLabel = idx === 0 ? 'Bắt đầu học' : (idx === steps.length - 1 ? 'Bắt đầu khám phá' : (step.center ? 'Đã hiểu' : 'Tiếp theo'));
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
    var step = steps[idx];
    if (step && targetEl) placeCard(step, targetEl);
  }
  function watch(step){
    stopWatch();
    if (step.verify){
      pollTimer = setInterval(function(){
        var ok = false;
        try{ ok = !!step.verify(); }catch(e){ ok = false; }
        if (ok) markDone();
      }, 300);
    } else if (targetEl){
      clickHandler = function(){ markDone(); };
      targetEl.addEventListener('click', clickHandler);
    }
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
    placeCard(step, el);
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
