# Routing tiers

Nền: `1e4a633` trên `b43d65b`/`ac37a09`, chain HEAD `9aa49ca`. Lê đã duyệt đẩy + upload gói basic/advanced lên Tigris và ra lệnh bỏ câu UI giải thích FREE tự chỉ đường.

## Spec đã gắn

- FREE người dùng tự bấm chỉ đường: được tải/dùng gói cơ bản, gói nâng cao Bidirectional A* + ALT và routing online/provider.
- FREE AI chat/Lumi: chỉ dùng gói cơ bản A* ngoại tuyến đã tải; không dùng gói nâng cao dù đã tải, không dùng routing online/provider.
- PLUS chỉ đường thường và AI/Lumi: gói nâng cao ngoại tuyến, không fallback online/provider.
- PREMIUM/CONNECT chỉ đường thường và AI/Lumi: routing TomTom hoặc Geoapify qua đường provider hiện tại.
- AI chat và Lumi bằng nhau, dùng chung module/gói đã tải trong phạm vi quyền của gói; AI không tải bản riêng.
- Admin đầy đủ. Khách dùng thử giữ giới hạn hiện tại và gói cơ bản.
- Thiếu gói/tỉnh ở đường bị gate thì báo tỉnh còn thiếu và hướng tải đúng gói, không tự mở bảng giá.
- Đã bỏ câu UI giải thích FREE tự chỉ đường cơ bản/nâng cao/online trong sheet gói; nhãn rút còn `FREE · cơ bản/nâng cao + online`. Logic gate giữ nguyên, nút chọn/tải nâng cao của FREE không bị khóa.
- SOS/GPS/bản đồ cơ bản không khóa.
- Cache đồ thị tách theo tầng basic/advanced để AI FREE không dùng lại graph nâng cao đã nạp cho chỉ đường thường.
- `app.js?v=2027010118`, shell `drivekit-shell-v107`.

## Kiểm chứng VM 390×844

Provider stub đếm lượt gọi, manifest stub 1 tỉnh Cao Bằng, dùng file basic/advanced Cao Bằng thật trong repo:

- FREE tự bấm, đã tải nâng cao: chạy Offline nâng cao · Bidirectional A* + ALT, 2 tuyến, **0 lượt provider**.
- FREE AI/Lumi khi máy chỉ có nâng cao: bị gate báo thiếu gói cơ bản Cao Bằng, **0 lượt provider**, không chạy nâng cao.
- FREE tự bấm online: gọi provider stub, nhận 2 tuyến.
- FREE AI/Lumi, đã tải cơ bản: chạy Offline cơ bản · A*, 2 tuyến, **0 lượt provider**.
- PLUS AI/Lumi và chỉ đường thường: chạy Offline nâng cao · Bidirectional A* + ALT, **0 lượt provider**.
- PREMIUM AI/Lumi: gọi provider stub, nhận 2 tuyến.
- CONNECT AI/Lumi: gọi provider stub, nhận 2 tuyến.
- Sáng/tối sau khi bỏ câu: `shots/07-routing-tiers-no-sentence-light.png`, `shots/07-routing-tiers-no-sentence-dark.png` (preview đúng markup/biến màu sheet; CDN ngoài bị chặn trong VM nên app module không khởi động để chụp trực tiếp).
- 0 pageerror. `node --check` đạt. Comment guardrail đạt.

## Giới hạn thật

- Repo mới có graph Cao Bằng; 33 tỉnh còn lại chưa có file basic riêng trên Tigris, lần tải basic đầu vẫn có thể phải tải gói đầy đủ rồi tách trên máy.
- Mỗi tỉnh hiện lưu một tầng đã tải; FREE muốn AI dùng basic thì cần tải basic của tỉnh đó, kể cả khi trước đó đã tải advanced.
- Chưa thử điện thoại thật, chưa thử tải gói thật/Cache Storage thật trên máy Lê, chưa gọi TomTom/Geoapify thật trong kiểm chứng này.
- Trạng thái push/Tigris/Pages ghi ở mục dưới sau khi thực hiện.

## Push / Tigris / Pages

- Đã bỏ câu UI: “FREE tự chỉ đường được dùng cơ bản, nâng cao và online; AI chat/Lumi FREE chỉ dùng cơ bản ngoại tuyến, không dùng nâng cao hay online. PLUS dùng nâng cao ngoại tuyến. AI dùng chung gói đã tải trong quyền của gói, không tải bản riêng. SOS, GPS và bản đồ cơ bản không khóa.”
- Commit local bỏ câu: `7506bcc`. Đã push GitHub main commit `1ab19777537f2b2a335e7ad477188b0d7897dd78` (9 file text; ảnh PNG binary không qua được push-files, vẫn ở local `shots/`).
- Verify FETCH_HEAD `1ab1977`; root `index.html` blob `74aaf15` không đổi; blob `map/index.html`/`map/app.js`/`map/sw.js`/`map/dk-routing-packs.js` khớp local.
- Pages live `/map/` HTTP 200, `app.js?v=2027010118`, shell `drivekit-shell-v107`; app.js live không còn câu đã bỏ, có nhãn `FREE · cơ bản/nâng cao + online` và `dkRoutingPolicy`.
- Tigris CHƯA upload được từ máy ảo: không có key Tigris/connector Tigris; Cloudflare đang nối là adofminh123@gmail.com, còn Worker `birthday-maps` giữ secret Tigris nằm ở tài khoản worldoftankblizt1234. Kiểm tra live: `cao-bang-basic.json.gz` và `cao-bang-advanced.json.gz` đều 404.
- File sẵn để upload vào gốc bucket `drivekit`: `cao-bang-basic.json.gz` 469.570 byte sha256 `b393c4c0d372adfeb28ceb31f8ba0719b5df9f1dab15ebe68e69f201d2a34136`; `cao-bang-advanced.json.gz` 1.588.232 byte sha256 `166db379e6b7180842619113afb26ff4d4c1bd6aef11a092172a4b047c54749c`. Zip: `drivekit-cao-bang-basic-advanced-tigris.zip`.
- Chưa thử điện thoại thật; chưa gọi là fixed trên máy Lê.

## Cập nhật 2027-01-01 18:49–19:02 Asia/Saigon

- Advanced Bidirectional A* + ALT đủ 34/34 tỉnh trên Tigris; basic A* đủ 34/34 tỉnh.
- Commit thuật toán `92dba85` được re-chain qua call `f2d274e` và landing song song `22ba6c6`; phát hiện commit call từng ghi đè mất phân tầng routing trong `map/app.js`, đã khôi phục routing và gắn lại call identity/FCM/DND.
- App tải trực tiếp `<slug>-advanced.json.gz`, cache riêng, fallback gói graph cũ nếu advanced lỗi; FREE AI/Lumi chỉ basic, PLUS advanced không provider, PREMIUM/CONNECT provider.
- Push main `c33c292d1f18d3e9adc7492f77fd95560d952355`, 4 file: `map/app.js`, `map/dk-routing-packs.js`, `map/index.html`, `map/sw.js`.
- Pages live `/map/` HTTP 200, `app.js?v=2027010119`, shell `drivekit-shell-v108`, marker `dkGraphAdvancedUrl` có trong app.js live.
- Kiểm chứng: `node --check` đạt, comment guardrail 1 dòng mới 0 vi phạm, gate FREE/PLUS/PREMIUM/CONNECT đúng, gói advanced Cao Bằng 6 landmark. Chưa thử điện thoại thật.
