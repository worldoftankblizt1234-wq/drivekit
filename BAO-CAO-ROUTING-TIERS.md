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

- Đang thực hiện theo duyệt của Lê; kết quả cuối ghi tại đây.
