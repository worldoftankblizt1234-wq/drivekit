/* ================= Duong Viet - Tutorial tuong tac cho nguoi moi =================
   Theo mau coach-mark cua cac app lon: bong bong nho neo canh nut dang sang
   (co mui ten chi vao nut), moi buoc chi 1 hanh dong, lam dung thi xac nhan
   va tu qua buoc sau. Chi tiet day du nam trong muc "Chi tiet" mo rong.
   Hai che do: Hoc nhanh (cac buoc cot loi) va Hoc het (toan bo tinh nang,
   tru phan cong dong). Mo lai: Menu -> Huong dan su dung. */
(function(){
  var OB_KEY = 'drivekit_onboard_v6';

  try{
    var css = document.createElement('style');
    css.textContent = [
      '#dkObDim{position:fixed;inset:0;background:rgba(2,6,23,.55);z-index:11990;opacity:0;transition:opacity .25s;pointer-events:none}',
      '#dkObDim.on{opacity:1}',
      '.dk-ob-dim{position:fixed;background:rgba(2,6,23,.62);z-index:11990;pointer-events:auto}',
      '#dkObRing{position:fixed;border:3px solid #2dd4bf;border-radius:16px;z-index:11996;pointer-events:none;box-shadow:0 0 0 3px rgba(20,184,166,.35),0 0 22px rgba(45,212,191,.75);animation:dkObRingPulse 1.1s ease-in-out infinite}',
      '@keyframes dkObRingPulse{0%,100%{box-shadow:0 0 0 3px rgba(20,184,166,.35),0 0 18px rgba(45,212,191,.65)}50%{box-shadow:0 0 0 6px rgba(20,184,166,.25),0 0 30px rgba(45,212,191,.95)}}',
      '#dkObCard{position:fixed;width:min(88vw,360px);background:var(--card,#fff);color:var(--text,#0f172a);border:1px solid var(--border,#e2e8f0);border-radius:16px;padding:13px 15px 11px;box-shadow:0 14px 40px rgba(0,0,0,.35);z-index:12000;animation:dkObIn .2s ease}',
      '@keyframes dkObIn{from{opacity:0}to{opacity:1}}',
      '#dkObCard.dk-ob-center{left:50% !important;top:50% !important;transform:translate(-50%,-50%);text-align:center;width:min(92vw,400px);max-height:78vh;overflow-y:auto}',
      '.dk-ob-arrow{position:absolute;width:14px;height:14px;background:var(--card,#fff);border-left:1px solid var(--border,#e2e8f0);border-top:1px solid var(--border,#e2e8f0);transform:rotate(45deg);z-index:-1}',
      '.dk-ob-top{display:flex;align-items:center;gap:10px;margin-bottom:5px}',
      '#dkObCard.dk-ob-center .dk-ob-top{flex-direction:column;gap:6px}',
      '.dk-ob-ic{width:38px;height:38px;flex:none;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:17px;color:#fff;background:linear-gradient(135deg,#0f766e,#14b8a6);box-shadow:0 5px 14px rgba(13,148,136,.4)}',
      '#dkObCard.dk-ob-center .dk-ob-ic{width:58px;height:58px;border-radius:18px;font-size:25px}',
      '.dk-ob-step{font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#0d9488}',
      '#dkObCard h4{margin:1px 0 0;font-size:15.5px;line-height:1.3}',
      '#dkObCard.dk-ob-center h4{font-size:19px}',
      '#dkObCard p{margin:0 0 7px;font-size:13.5px;line-height:1.5;color:var(--text-muted,#475569)}',
      '.dk-ob-do{font-weight:700;color:var(--text,#0f172a) !important}',
      '.dk-ob-more{font-size:12.5px;font-weight:700;color:#0d9488;cursor:pointer;margin:0 0 7px;display:inline-block}',
      '.dk-ob-detail{display:none;max-height:30vh;overflow-y:auto;margin:0 0 8px}',
      '.dk-ob-detail.open{display:block}',
      '.dk-ob-tips{margin:6px 0 2px;padding:8px 11px;background:var(--card-2,#f0fdfa);border:1px solid var(--border,#ccfbf1);border-radius:11px;text-align:left}',
      '.dk-ob-tips div{font-size:12.5px;line-height:1.45;color:var(--text-muted,#475569);padding-left:17px;position:relative}',
      '.dk-ob-tips div:before{content:"✓";position:absolute;left:0;color:#0d9488;font-weight:800}',
      '.dk-ob-status{display:flex;align-items:flex-start;gap:8px;font-size:13px;font-weight:700;margin:0 0 8px;color:#b45309;line-height:1.45}',
      '.dk-ob-status.ok{color:#0f766e}',
      '.dk-ob-dot{width:9px;height:9px;border-radius:99px;background:#f59e0b;flex:none;margin-top:4px;animation:dkObDot 1s ease-in-out infinite}',
      '.dk-ob-status.ok .dk-ob-dot{background:#14b8a6;animation:none}',
      '@keyframes dkObDot{0%,100%{opacity:1}50%{opacity:.3}}',
      '.dk-ob-dots{display:flex;gap:4px;justify-content:center;margin:0 0 10px;flex-wrap:wrap}',
      '.dk-ob-dots i{width:7px;height:7px;border-radius:99px;background:var(--card-2,#cbd5e1)}',
      '.dk-ob-dots i.on{background:#14b8a6;width:18px}',
      '.dk-ob-dots i.done{background:#0f766e}',
      '.dk-ob-btns{display:flex;gap:8px;align-items:center}',
      '.dk-ob-btns button{border:0;border-radius:11px;padding:10px 14px;font-weight:700;font-size:13.5px;cursor:pointer}',
      '.dk-ob-next{background:linear-gradient(135deg,#0f766e,#14b8a6);color:#fff;flex:1;box-shadow:0 5px 14px rgba(13,148,136,.35)}',
      '.dk-ob-next:disabled{background:#94a3b8;box-shadow:none;opacity:.65;cursor:not-allowed}',
      '.dk-ob-back{background:var(--card-2,#f1f5f9);color:var(--text,#0f172a)}',
      '.dk-ob-skip{background:transparent;color:var(--text-muted,#64748b);padding:10px 6px !important}',
      '.dk-ob-mode{display:flex;flex-direction:column;gap:8px;margin:4px 0 8px}',
      '.dk-ob-mode button{border:1px solid var(--border,#e2e8f0);border-radius:13px;padding:12px;background:var(--card-2,#f8fafc);color:var(--text,#0f172a);cursor:pointer;text-align:left}',
      '.dk-ob-mode button b{display:block;font-size:14.5px;margin-bottom:2px}',
      '.dk-ob-mode button span{font-size:12.5px;color:var(--text-muted,#64748b)}',
      '.dk-ob-mode button.dk-ob-mode-main{background:linear-gradient(135deg,#0f766e,#14b8a6);color:#fff;border:0}',
      '.dk-ob-mode button.dk-ob-mode-main span{color:#ccfbf1}'
    ].join('\n');
    document.head.appendChild(css);
  }catch(e){}

  function has(id, cls){ var el = document.getElementById(id); return !!(el && el.classList.contains(cls)); }
  function call(fn){ try{ if (typeof window[fn] === 'function') window[fn](); }catch(e){} }

  var ALL = [
    { center: true, welcome: true, icon: 'fa-map-location-dot', title: 'Chào mừng đến Đường Việt!',
      hook: 'Bản đồ và dẫn đường miễn phí cho xe máy, ô tô, xe tải, xe buýt khắp Việt Nam.',
      text: 'Hướng dẫn này bạn tự tay chạm thử từng nút, làm đúng là qua bước. Chọn cách học phù hợp với bạn:' },
    { core: true, chapter: 'Tìm và đi', sel: '#searchBar', icon: 'fa-magnifying-glass', title: 'Tìm địa điểm',
      hook: 'Muốn đi đâu, bắt đầu tại đây.',
      action: 'Chạm vào ô tìm kiếm đang sáng.',
      text: 'Gõ tên địa điểm hoặc địa chỉ, dán link Google Maps, hoặc nhập tọa độ. Chạm vào ô là thấy địa điểm đã lưu (Nhà, Công ty...) và những nơi bạn tìm gần đây.',
      tips: ['Gõ không dấu vẫn tìm được, ví dụ "da lat"', 'Chạm một pin trên bản đồ để mở thẻ chi tiết: ảnh thật, giờ mở cửa, nút Chỉ đường, Lưu và Chia sẻ'],
      verify: function(){ return has('suggestionsBox','show') || document.activeElement === document.getElementById('topSearchInput'); },
      doneText: 'Đúng rồi! Bạn vừa mở tìm kiếm. Thử gõ tên một nơi bạn muốn đến.',
      cleanup: function(){ call('closeSearch'); } },
    { core: true, chapter: 'Tìm và đi', sel: ['#hbDir', '#mainDirBtn'], icon: 'fa-diamond-turn-right', title: 'Mở chỉ đường',
      hook: 'Nút này tính đường đi cho bạn.',
      action: 'Chạm nút chỉ đường màu xanh đang sáng.',
      text: 'Bảng chỉ đường gồm ô Điểm đi (mặc định là vị trí GPS của bạn) và ô Điểm đến. Bạn có thể chọn điểm trên bản đồ, đổi chiều đi về, và xem mọi tuyến đường khả thi.',
      tips: ['Bấm nút mũi tên cạnh Điểm đi để cập nhật lại GPS'],
      verify: function(){ return has('dirSheet','open'); },
      doneText: 'Đúng rồi! Bảng chỉ đường đã mở.' },
    { core: true, chapter: 'Tìm và đi', sel: '.vehicle-mode-btn[data-mode="motorcycle"]', panel: '#dirSheet', icon: 'fa-motorcycle', title: 'Chọn loại xe',
      hook: 'Chọn đúng xe, đường đi mới đúng.',
      action: 'Chạm nút "Xe máy" đang sáng.',
      text: 'Có 8 chế độ: Ô tô, Kẹt xe (né tắc đường), Xe CN, Xe tải, Xe buýt, Xe máy, Đi bộ và Xe đạp. Chọn đúng xe thì app tránh đường cấm theo loại xe, tránh tuyến cấm tải trọng với xe tải/xe buýt và tính phí thu phí đúng nhóm xe.',
      tips: ['Đi xe nào chọn xe đó, đừng để mặc định ô tô khi đi xe máy'],
      verify: function(){ var b = document.querySelector('.vehicle-mode-btn[data-mode="motorcycle"]'); return !!(b && b.classList.contains('active')); },
      doneText: 'Đúng rồi! Đã chọn xe máy, tuyến đường sẽ tính theo xe máy.' },
    { core: true, chapter: 'Tìm và đi', sel: '#dirInputEnd', panel: '#dirSheet', icon: 'fa-flag-checkered', title: 'Nhập điểm đến và xem tuyến',
      hook: 'Nhập nơi đến, app lo phần còn lại.',
      action: 'Chạm ô "Điểm đến" đang sáng.',
      text: 'Nhập điểm đến xong, bấm "Xem tất cả tuyến đường" để so sánh các tuyến: thời gian, quãng đường, phí trạm thu phí từng trạm, thời tiết dọc tuyến theo giờ đến và giờ đến dự kiến. Trong bản xem tuyến bạn thêm được điểm dừng giữa đường và chia sẻ lộ trình cho người khác.',
      tips: ['Tuyến có phí thu phí sẽ hiện rõ từng trạm và giá theo nhóm xe', 'Thời tiết dọc tuyến cảnh báo đoạn nào sắp mưa để bạn chuẩn bị'],
      verify: function(){ return has('suggestionsBox','show') || document.activeElement === document.getElementById('dirInputEnd'); },
      doneText: 'Đúng rồi! Nhập điểm đến tại đây, app sẽ tính tuyến cho bạn.',
      cleanup: function(){ call('closeSearch'); call('closeDirections'); } },
    { chapter: 'Khám phá bản đồ', sel: '#btnLayerMenu', icon: 'fa-layer-group', title: 'Lớp bản đồ',
      hook: 'Đổi cách nhìn bản đồ theo nhu cầu.',
      action: 'Chạm nút lớp bản đồ đang sáng.',
      text: 'Đổi nền bản đồ giữa bản đồ đường phố và vệ tinh, bật giao thông trực tiếp để thấy đường nào đang kẹt: xanh là thoáng, vàng là chậm, đỏ là kẹt cứng.',
      tips: ['Vệ tinh giúp nhìn rõ lối vào, bãi xe và mặt tiền địa điểm'],
      verify: function(){ return has('layerMenu','show'); },
      doneText: 'Đúng rồi! Bảng lớp bản đồ đã mở.' },
    { chapter: 'Khám phá bản đồ', sel: '#btnLayerMore', panel: '#layerMenu', icon: 'fa-database', title: 'Lớp dữ liệu trên bản đồ',
      hook: 'Thêm thông tin lên bản đồ khi cần tra cứu.',
      action: 'Chạm nút "Thêm lớp dữ liệu" đang sáng.',
      text: 'Bật tắt từng lớp: Thư viện địa điểm nổi bật khắp cả nước (dấu sao), trạm dừng nghỉ, biển báo giao thông, trạm thu phí kèm giá. Chợ, siêu thị và cửa hàng tiện lợi tự hiện khi bạn phóng to bản đồ. Chạm vào pin bất kỳ để xem thẻ chi tiết và ảnh 360° nếu nơi đó có.',
      tips: ['Tắt bớt lớp khi bản đồ rối, bật lại khi cần tra cứu'],
      verify: function(){ var s = document.getElementById('layerDataSection'); return !!(s && s.style.display !== 'none'); },
      doneText: 'Đúng rồi! Thử tắt bật một lớp, ví dụ Trạm thu phí.',
      cleanup: function(){ var m = document.getElementById('layerMenu'); if (m) m.classList.remove('show'); } },
    { chapter: 'Khám phá bản đồ', sel: ['#hbNearby', '#btnNearbySearch'], icon: 'fa-location-dot', title: 'Quanh đây',
      hook: 'Cần gì gần bạn, tìm tại đây.',
      action: 'Chạm nút "Quanh đây" đang sáng.',
      text: 'Tìm nhanh thứ bạn cần gần vị trí hiện tại: cây xăn, trạm dừng nghỉ, khách sạn, quán ăn, bệnh viện, chợ... kèm khoảng cách và nút chỉ đường. Bạn cũng chọn được tâm tìm kiếm khác trên bản đồ, không nhất thiết là vị trí của bạn.',
      tips: ['Rất tiện khi đang đi đường và cần dừng nghỉ gấp', 'Nhiều địa điểm có ảnh thật và giờ mở cửa để bạn chọn'],
      verify: function(){ return has('nearbySearchPanel','open'); },
      doneText: 'Đúng rồi! Chọn một nhóm, ví dụ cây xăn, app liệt kê các nơi gần bạn nhất.',
      cleanup: function(){ call('closeNearbySearchPanel'); } },
    { chapter: 'Khám phá bản đồ', sel: '#mainLocateBtn', icon: 'fa-location-crosshairs', title: 'Vị trí và dẫn đường',
      hook: 'Lạc giữa bản đồ? Nút này đưa bạn về.',
      action: 'Chạm nút định vị đang sáng.',
      text: 'Nút này đưa bản đồ về vị trí GPS của bạn. Khi dẫn đường: mũi tên bám sát tuyến, giọng nói tiếng Việt nhắc rẽ, vòng tròn tốc độ kèm giới hạn tốc độ, cảnh báo biển báo và camera phía trước, quãng đường và thời gian còn lại. Đi sai đường, app tự tính lại tuyến.',
      tips: ['Kéo bản đồ xem trước đường đi, bấm nút này để quay lại vị trí', 'Đang dẫn đường, hỏi AI "còn bao xa" để nghe trả lời ngay'],
      verify: null,
      doneText: 'Đúng rồi! Bản đồ đã về vị trí của bạn.' },
    { chapter: 'Khám phá bản đồ', sel: '#btnCompass', icon: 'fa-compass', title: 'La bàn và xoay bản đồ',
      hook: 'Giữ đúng hướng khi di chuyển.',
      action: 'Chạm nút la bàn đang sáng.',
      text: 'Xoay bản đồ theo hướng bạn đang đi hoặc đưa về hướng bắc ở trên. Khi dẫn đường, bản đồ tự xoay theo hướng di chuyển để bạn luôn nhìn về phía trước.',
      tips: ['Chạm la bàn một lần nữa để khóa hướng bắc cố định'],
      verify: null,
      doneText: 'Đúng rồi! Bạn vừa chạm la bàn. Thử xoay bản đồ bằng hai ngón tay xem sao.' },
    { core: true, chapter: 'AI và nhóm', sel: '#btnAiFab', icon: 'fa-robot', title: 'Trợ lý AI',
      hook: 'Hỏi gì về chuyến đi cũng được.',
      action: 'Chạm nút AI đang sáng.',
      text: 'AI có 5 chế độ: Hỏi đáp, Tìm địa điểm, Lập kế hoạch chuyến đi, Phân tích tuyến đường và Phân tích nâng cao. AI tính phí cầu đường, tìm khách sạn có giá thật, xem thời tiết dọc tuyến, gợi ý điểm dừng nghỉ và lưu được chuyến đi cho bạn. Bấm nút micro để nói tiếng Việt thay vì gõ.',
      tips: ['Lệnh nhanh như "phóng to", "về nhà", "còn bao xa", "tìm cây xăn gần đây" chạy ngay trên máy, không tốn phí', 'Số TC trên góc là hạn mức AI của gói bạn đang dùng'],
      verify: function(){ return has('aiSheet','open'); },
      doneText: 'Đúng rồi! Thử hỏi AI: "Đi Đà Lạt qua mấy trạm thu phí, hết bao nhiêu tiền?"',
      cleanup: function(){ call('closeAiSheet'); } },
    { core: true, chapter: 'AI và nhóm', sel: '#mainMenuBtn', icon: 'fa-bars', title: 'Menu chính',
      hook: 'Mọi tiện ích còn lại nằm ở đây.',
      action: 'Chạm nút menu đang sáng ở góc trên.',
      text: 'Menu chứa: Live Room, chia sẻ lộ trình hiện tại, chế độ Sáng/Tối, Cài đặt, Tải offline, lộ trình đã lưu, chuyến đi đã lưu, lịch sử chuyến đi, link đã chia sẻ và Hướng dẫn sử dụng này. Các bước sau mình vào từng mục.',
      tips: ['Chế độ tối tự bật ban đêm nếu bạn chưa chọn thủ công'],
      verify: function(){ return has('profileModal','open'); },
      doneText: 'Đúng rồi! Đây là menu chính. Giữ nguyên menu, mình xem Live Room trước.' },
    { chapter: 'AI và nhóm', sel: '#liveRoomCard button', panel: '#profileModal', icon: 'fa-users', title: 'Live Room: đi cùng nhau',
      hook: 'Đi nhóm không sợ lạc nhau.',
      action: 'Chạm nút "Mở Live Room" đang sáng.',
      text: 'Live Room chia sẻ vị trí trực tiếp với cả nhóm: tạo phòng nhận mã 6 ký tự, gửi mã hoặc link/QR cho bạn bè vào phòng, mọi người thấy nhau trên bản đồ theo thời gian thực. Rất tiện khi đi phượt hoặc đón nhau.',
      tips: ['Đóng Live Room bằng dấu X đỏ ở góc trên'],
      verify: function(){ var w = document.getElementById('liveRoomFrameWrap'); return !!(w && w.style.display === 'block'); },
      doneText: 'Đúng rồi! Live Room đã mở. Tạo phòng thử hoặc chờ qua bước tiếp theo.',
      cleanup: function(){ call('closeLiveRoomFrame'); call('openMenu'); } },
    { chapter: 'Tiện ích', sel: 'button[onclick="dkOpenOffline()"]', panel: '#profileModal', icon: 'fa-download', title: 'Tải bản đồ offline',
      hook: 'Mất sóng vẫn đi được.',
      action: 'Chạm nút "Tải offline" đang sáng.',
      text: 'Tải trước bản đồ của vùng bạn sắp đi, kèm dữ liệu chỉ đường offline, để mất sóng vẫn xem bản đồ và dẫn đường được. Kéo bản đồ chọn vùng, xem dung lượng rồi bấm Tải xuống.',
      tips: ['Nên tải offline trước chuyến đi xa hoặc vùng núi ít sóng'],
      verify: function(){ var sh = document.getElementById('dkOffSheet'); return !!(sh && sh.getBoundingClientRect().top < window.innerHeight * 0.9); },
      doneText: 'Đúng rồi! Đây là màn hình tải offline.',
      cleanup: function(){ call('dkCloseOffline'); call('openMenu'); } },
    { chapter: 'Tiện ích', sel: '#savedRoutesList', panel: '#profileModal', icon: 'fa-bookmark', title: 'Đã lưu và lịch sử',
      hook: 'Lưu một lần, mở lại bất cứ lúc nào.',
      action: 'Chạm vào mục "Lộ trình đã lưu" đang sáng.',
      text: 'Mọi thứ bạn lưu đều ở đây: địa điểm đã lưu như Nhà và Công ty (lưu từ thẻ chi tiết của pin), lộ trình đã lưu, chuyến đi đã lưu kể cả chuyến AI lập cho bạn, lịch sử chuyến đi và các link bạn đã chia sẻ. Bấm vào một mục để mở lại ngay.',
      tips: ['Nút "Chia sẻ lộ trình hiện tại" ở trên gửi tuyến đường cho người khác mở'],
      verify: null,
      doneText: 'Đúng rồi! Sau này lưu gì, cứ vào menu tìm tại đây.' },
    { chapter: 'Tiện ích', sel: 'button[onclick="openSettings()"]', panel: '#profileModal', icon: 'fa-gear', title: 'Cài đặt',
      hook: 'Chỉnh app theo thói quen của bạn.',
      action: 'Chạm nút "Cài đặt" đang sáng.',
      text: 'Ba nhóm cài đặt: Giọng nói (âm lượng, nhắc rẽ, cảnh báo), Hiển thị biển báo (bật tắt biển, chỉ hiện biển tốc độ, cỡ biển nhỏ vừa lớn) và Tuyến đường (khi đi sai đường: hỏi bạn hay tự động đổi tuyến).',
      tips: ['Đi xe máy nên bật cảnh báo giọng nói để không phải nhìn màn hình'],
      verify: function(){ return has('settingsModal','open'); },
      doneText: 'Đúng rồi! Chỉnh thử một mục, ví dụ cỡ biển báo.',
      cleanup: function(){ call('closeSettings'); call('closeMenu'); } },
    { center: true, chapter: 'Tiện ích', icon: 'fa-tags', title: 'Gói cước: cơ bản luôn miễn phí',
      hook: 'Trả phí chỉ để tăng hạn mức, không khóa tính năng cơ bản.',
      text: 'Bản đồ và dẫn đường cơ bản miễn phí mãi mãi. Các gói trả phí chỉ tăng hạn mức: PLUS 39.000đ, PREMIUM 69.000đ, CONNECT 80.000đ cho 30 ngày (gói năm rẻ hơn), thêm hạn mức AI, thời tiết, Live Room lớn hơn và ưu tiên xử lý. Gói AI riêng 49.000đ, hoặc nạp TC lẻ dùng dần không hết hạn. Xem chi tiết tại mục Bảng giá trên trang chủ.',
      tips: ['Dùng thử FREE thoải mái, chỉ nâng gói khi cần hạn mức cao hơn'] },
    { center: true, chapter: 'Tiện ích', icon: 'fa-mobile-screen-button', title: 'Cài app vào màn hình chính',
      hook: 'Mở nhanh như app thật, khỏi mở trình duyệt.',
      text: 'Cài Đường Việt vào màn hình chính để mở nhanh như app thật. App sẽ hiện gợi ý cài đặt; trên iPhone, bấm nút Chia sẻ rồi chọn "Thêm vào Màn hình chính".',
      tips: ['Cài xong vẫn dùng chung tài khoản và dữ liệu đã lưu của bạn'] },
    { center: true, finish: true, icon: 'fa-circle-check', title: 'Sẵn sàng lên đường!',
      hook: 'Bạn đã tự tay thử hết các tính năng chính.',
      text: 'Chúc bạn có những chuyến đi an toàn và thuận lợi cùng Đường Việt. Muốn xem lại hướng dẫn bất cứ lúc nào: Menu → Hướng dẫn sử dụng.' }
  ];

  var steps = ALL, idx = 0, card = null, dim = null, done = false;
  var spotEls = [], ringEl = null, expandTried = false;
  var pollTimer = null, autoTimer = null, clickHandler = null, targetEl = null, detailOpen = false;

  function clearHl(){
    spotEls.forEach(function(el){ el.remove(); }); spotEls = [];
    if (ringEl){ ringEl.remove(); ringEl = null; }
  }
  function isVisible(el){
    if (!el) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return false;
    var cs = window.getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }
  function pickEl(step){
    var sels = Array.isArray(step.sel) ? step.sel : [step.sel];
    for (var i = 0; i < sels.length; i++){
      var el = document.querySelector(sels[i]);
      if (isVisible(el)) return el;
    }
    return null;
  }
  function expandHomeSheet(){
    var sheet = document.getElementById('homeBottomSheet');
    if (sheet && sheet.classList.contains('hb-collapsed')){
      var t = sheet.querySelector('#hbToggle');
      if (t) t.click();
      return true;
    }
    return false;
  }
  function placeSpotlight(el){
    clearHl();
    if (!el) return;
    var r = el.getBoundingClientRect(), pad = 6;
    var x1 = Math.max(0, r.left - pad), y1 = Math.max(0, r.top - pad);
    var x2 = Math.min(window.innerWidth, r.right + pad), y2 = Math.min(window.innerHeight, r.bottom + pad);
    function piece(l, t, w, h){
      if (w <= 0 || h <= 0) return;
      var d = document.createElement('div'); d.className = 'dk-ob-dim';
      d.style.left = l + 'px'; d.style.top = t + 'px'; d.style.width = w + 'px'; d.style.height = h + 'px';
      document.body.appendChild(d); spotEls.push(d);
    }
    piece(0, 0, window.innerWidth, y1);
    piece(0, y2, window.innerWidth, window.innerHeight - y2);
    piece(0, y1, x1, y2 - y1);
    piece(x2, y1, window.innerWidth - x2, y2 - y1);
    ringEl = document.createElement('div'); ringEl.id = 'dkObRing';
    ringEl.style.left = x1 + 'px'; ringEl.style.top = y1 + 'px';
    ringEl.style.width = (x2 - x1) + 'px'; ringEl.style.height = (y2 - y1) + 'px';
    document.body.appendChild(ringEl);
  }
  function ensure(){
    if (!dim){ dim = document.createElement('div'); dim.id = 'dkObDim'; document.body.appendChild(dim); }
    if (!card){ card = document.createElement('div'); card.id = 'dkObCard'; document.body.appendChild(card); }
  }
  function stopWatch(){
    if (pollTimer){ clearInterval(pollTimer); pollTimer = null; }
    if (autoTimer){ clearTimeout(autoTimer); autoTimer = null; }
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
  function placeBubble(step, el){
    if (!el){ card.className = 'dk-ob-center'; card.style.left = ''; card.style.top = ''; return; }
    card.className = '';
    var vw = window.innerWidth, vh = window.innerHeight;
    var ar = anchorRect(step, el), tr = el.getBoundingClientRect();
    var bw = Math.min(vw * 0.88, 360);
    var cx = tr.left + tr.width / 2;
    var left = Math.max(10, Math.min(cx - bw / 2, vw - bw - 10));
    card.style.left = left + 'px';
    card.style.visibility = 'hidden';
    var bh = card.offsetHeight || 220;
    var top, arrowDir;
    var spaceBelow = vh - ar.bottom, spaceAbove = ar.top;
    if (spaceBelow >= bh + 26){ top = ar.bottom + 14; arrowDir = 'up'; }
    else if (spaceAbove >= bh + 26){ top = ar.top - bh - 14; arrowDir = 'down'; }
    else if (spaceBelow >= spaceAbove){ top = Math.min(ar.bottom + 14, vh - bh - 12); arrowDir = 'up'; }
    else { top = Math.max(12, ar.top - bh - 14); arrowDir = 'down'; }
    card.style.top = top + 'px';
    card.style.visibility = '';
    var arrow = card.querySelector('.dk-ob-arrow');
    if (arrow){
      var ax = Math.max(22, Math.min(cx - left - 7, bw - 36));
      arrow.style.left = ax + 'px';
      if (arrowDir === 'up'){ arrow.style.top = '-8px'; arrow.style.bottom = ''; arrow.style.transform = 'rotate(45deg)'; }
      else { arrow.style.bottom = '-8px'; arrow.style.top = ''; arrow.style.transform = 'rotate(225deg)'; }
    }
  }
  function dotsHtml(){
    var h = '<div class="dk-ob-dots">';
    for (var i = 0; i < steps.length; i++){
      h += '<i class="' + (i < idx ? 'done' : (i === idx ? 'on' : '')) + '"></i>';
    }
    return h + '</div>';
  }
  function render(){
    var step = steps[idx];
    var nextStep = steps[idx + 1];
    var tipsHtml = (step.tips && step.tips.length) ? '<div class="dk-ob-tips">' + step.tips.map(function(t){ return '<div>' + t + '</div>'; }).join('') + '</div>' : '';
    var statusHtml = '';
    if (!step.center){
      statusHtml = done
        ? '<div class="dk-ob-status ok"><span class="dk-ob-dot"></span><span>' + (step.doneText || 'Đúng rồi!') + (nextStep ? '<br>Tiếp theo: ' + nextStep.title : '') + '</span></div>'
        : '<div class="dk-ob-status"><span class="dk-ob-dot"></span><span>Đang chờ bạn chạm nút đang sáng...</span></div>';
    }
    var nextLabel = idx === steps.length - 1 ? 'Bắt đầu khám phá' : (step.center ? 'Đã hiểu' : 'Tiếp theo');
    var bodyHtml = '';
    if (step.welcome){
      bodyHtml = '<div class="dk-ob-mode">' +
        '<button type="button" class="dk-ob-mode-main" id="dkObFull"><b>Học hết tính năng</b><span>19 bước, khoảng 2 phút, chỉ hết mọi tính năng</span></button>' +
        '<button type="button" id="dkObQuick"><b>Học nhanh</b><span>8 bước cốt lõi, khoảng 1 phút</span></button></div>';
    } else if (step.center){
      bodyHtml = '<p>' + step.text + '</p>' + tipsHtml;
    } else {
      bodyHtml = (step.action ? '<p class="dk-ob-do">👆 ' + step.action + '</p>' : '') +
        '<span class="dk-ob-more" id="dkObMore">' + (detailOpen ? 'Thu gọn chi tiết ▴' : 'Chi tiết tính năng ▾') + '</span>' +
        '<div class="dk-ob-detail' + (detailOpen ? ' open' : '') + '"><p>' + step.text + '</p>' + tipsHtml + '</div>' + statusHtml;
    }
    card.innerHTML =
      '<div class="dk-ob-arrow"></div>' +
      '<div class="dk-ob-top"><div class="dk-ob-ic"><i class="fas ' + step.icon + '"></i></div>' +
      '<div><div class="dk-ob-step">' + (step.chapter ? step.chapter + ' · ' : '') + 'Bước ' + (idx + 1) + ' / ' + steps.length + '</div><h4>' + step.title + '</h4></div></div>' +
      (step.hook ? '<p>' + step.hook + '</p>' : '') + bodyHtml + dotsHtml() +
      '<div class="dk-ob-btns">' +
      (idx < steps.length - 1 ? '<button type="button" class="dk-ob-skip">Bỏ qua</button>' : '') +
      (idx > 0 ? '<button type="button" class="dk-ob-back">Quay lại</button>' : '') +
      (step.welcome ? '' : '<button type="button" class="dk-ob-next"' + ((step.center || done) ? '' : ' disabled') + '>' + nextLabel + '</button>') + '</div>';
    var sk = card.querySelector('.dk-ob-skip'); if (sk) sk.onclick = finish;
    var bk = card.querySelector('.dk-ob-back'); if (bk) bk.onclick = function(){ go(idx - 1); };
    var nx = card.querySelector('.dk-ob-next'); if (nx) nx.onclick = function(){ go(idx + 1); };
    var more = card.querySelector('#dkObMore');
    if (more) more.onclick = function(){ detailOpen = !detailOpen; render(); placeBubble(step, targetEl); };
    var full = card.querySelector('#dkObFull');
    if (full) full.onclick = function(){ steps = ALL; idx = 0; show(1); };
    var quick = card.querySelector('#dkObQuick');
    if (quick) quick.onclick = function(){ steps = ALL.filter(function(s){ return s.center || s.core; }); idx = 0; show(1); };
  }
  function markDone(){
    if (done) return;
    done = true;
    stopWatch();
    clearHl();
    if (dim) dim.classList.remove('on');
    render();
    var step = steps[idx];
    if (step && targetEl) placeBubble(step, targetEl);
    autoTimer = setTimeout(function(){ go(idx + 1); }, 1600);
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
    var el = step.sel ? pickEl(step) : null;
    if (step.sel && !el && !expandTried && expandHomeSheet()){
      expandTried = true;
      setTimeout(function(){ show(i); }, 450);
      return;
    }
    expandTried = false;
    if (step.sel && !el){ show(i + 1); return; }
    idx = i; done = false; detailOpen = false; targetEl = el;
    ensure();
    if (el){ dim.classList.remove('on'); try{ el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }catch(e){} }
    else { dim.classList.add('on'); }
    render();
    card.style.visibility = 'hidden';
    setTimeout(function(){
      if (el) placeSpotlight(el);
      placeBubble(step, el);
      card.style.visibility = '';
      if (el) watch(step);
    }, el ? 320 : 30);
  }
  function go(i){
    stopWatch();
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
    steps = ALL;
  }
  window.addEventListener('resize', function(){
    if (card && targetEl && !done){ placeSpotlight(targetEl); placeBubble(steps[idx], targetEl); }
  });
  window.dkStartOnboard = function(){
    try{ if (typeof closeMenu === 'function') closeMenu(); }catch(e){}
    steps = ALL;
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
