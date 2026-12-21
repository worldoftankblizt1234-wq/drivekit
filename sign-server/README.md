# Gói máy chủ model biển báo (Cloady + Render)

Một gói Docker duy nhất chạy model Sign107 Camera Merged V4 bằng ONNX Runtime CPU.
Dùng cho hai hãng lót đệm: Cloady (0.5 vCPU/1GB) và Render free (512MB, 0.1 CPU).

- `POST /predict` multipart `file` (ảnh JPEG), `conf` tùy chọn.
  Trả `{ok, detections:[{sign, conf, x, y, w, h}], ms}`, tọa độ chuẩn hóa 0-1 theo tâm.
- `GET /health` trả `{ok:true, classes:107}`.
- Env: `PORT` (mặc định 7860, Render tự cấp), `SHARED_KEY` (bật khóa bearer nếu đặt),
  `ORT_THREADS` (mặc định 1 cho máy yếu).
- Ảnh chỉ xử lý trong bộ nhớ rồi bỏ, không lưu đĩa.

Deploy: trỏ Cloady/Render vào thư mục này (Dockerfile ở gốc), không cần thẻ,
không nâng cấp trả phí. Render free ngủ sau 15 phút, thức khoảng 1 phút nên chỉ là lớp cuối.
