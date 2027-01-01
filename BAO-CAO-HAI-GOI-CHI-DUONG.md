# Hai gói chỉ đường ngoại tuyến — bản local

Nền: `9aa49ca` (HEAD main khi làm, đã verify ls-remote). Chưa push, chưa deploy.

## Đã làm
- Module riêng `map/dk-routing-packs.js`, lazy-load chỉ khi tải basic cần tách gói hoặc route advanced.
- Gói cơ bản: đường chính cls<=5, A* thường, mặc định cho máy yếu.
- Gói nâng cao: cls<=8 (đường nhỏ), overlay cấm tải hiện có, Bidirectional A* + ALT 6 landmark/gói, A* thường dự phòng khi module lỗi/không ra tuyến.
- UI chọn Cơ bản/Nâng cao trong sheet Gói chỉ đường ngoại tuyến; trạng thái đã tải theo tầng, xoá cả hai tầng; nâng cao không tự tải; SOS/GPS/bản đồ cơ bản không khóa.
- Bộ tạo gói `tools/build-routing-packs.mjs`: tách file riêng theo tỉnh tại `map/graph-packs/basic/<slug>.json.gz` và `map/graph-packs/advanced/<slug>.json.gz` + `manifest.json`.
- Benchmark `tools/bench-routing-packs.mjs`.

## Đo thật trên gói Cao Bằng trong repo
- Basic: 7.084 nút, 7.525 cạnh, 469.570 byte gz; thành phần liên thông lớn nhất 6.950 nút.
- Advanced: 22.575 nút, 24.359 cạnh, 1.588.232 byte gz, 6 landmark; thành phần lớn nhất 20.897 nút.
- ALT build: khoảng 46–60 ms trên VM.
- Tuyến dài mẫu: A* thường 13.400 nút mở, 5.426 giây; Bidirectional A* + ALT 658 nút mở, cùng 5.426 giây.
- Tuyến ngắn mẫu: A* 1.602 nút mở; Bidirectional + ALT 148 nút mở, cùng 567 giây.
- Cấm đường primary mẫu: A* 11.346 nút mở; Bidirectional + ALT 700 nút mở, cùng 5.460 giây.
- Thời gian ms trên VM dao động theo tải máy, số nút mở là mốc ổn định hơn.

## Giới hạn thật
- Repo chỉ có file graph Cao Bằng; 33 tỉnh còn lại nằm trên Worker/Tigris, chưa có file basic/advanced riêng trên máy chủ. App thử tải `<slug>-basic.json.gz` trước; chưa có thì tải gói đầy đủ rồi tách basic ngay trên máy và lưu riêng — tiết kiệm bộ nhớ/RAM, chưa tiết kiệm dung lượng tải lần đầu cho tới khi upload file basic lên Tigris.
- Chưa thử điện thoại thật, chưa thử tải/xoá trên Cache Storage thật của Lê, chưa upload gói basic/advanced lên Tigris.
- Ảnh UI là preview 390×844 dùng đúng markup/biến màu của sheet, sáng và tối; chưa phải ảnh app thật trên điện thoại Lê.
- Bidirectional node-state không tính phạt rẽ trong lúc tìm như A* edge-state; phạt rẽ vẫn cộng vào thời gian hiển thị. Tuyến có thể khác A* thường ở ngã rẽ phức tạp.

## Kiểm chứng
- `node --check` app.js, dk-routing-packs.js, hai tool: đạt.
- Comment guardrail trên diff: 0 vi phạm.
- Benchmark khớp thời gian A* ở tuyến dài/ngắn/cấm primary.
