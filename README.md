# DriveKit

DriveKit là ứng dụng web bản đồ và dẫn đường dành cho người lái xe tại Việt Nam, hướng tới chạy mượt trên điện thoại yếu và dùng trực tiếp trên trình duyệt.

- Trang giới thiệu: https://drive-kit.pages.dev/
- Bản đồ: https://drive-kit.pages.dev/map/

## Tính năng chính

- Bản đồ, tìm địa điểm, chỉ đường và dẫn đường.
- Cảnh báo biển báo, camera giao thông và đóng góp dữ liệu cộng đồng.
- Nhận diện biển báo/camera bằng camera điện thoại, ưu tiên xử lý phía máy chủ và dự phòng trên thiết bị.
- Thời tiết, mưa theo phút, tin giao thông và tin tài chính.
- Trợ lý AI/Lumi cho hỏi đáp, lập kế hoạch chuyến đi và tra cứu thông tin.
- Kết nối các công cụ như bản đồ, thời tiết, tìm kiếm web, Metro, vé máy bay, khách sạn và Google Calendar theo quyền người dùng cấp.
- Gói dữ liệu ngoại tuyến theo tỉnh và chỉ đường ngoại tuyến trên thiết bị.
- Gọi điện, SOS và chia sẻ vị trí trong các tình huống khẩn cấp.

DriveKit chỉ tìm và so sánh vé, phòng hoặc dịch vụ của bên thứ ba. Việc đặt và thanh toán diễn ra tại nhà bán chính thức sau khi người dùng xác nhận.

## Kiến trúc

- `index.html`: trang giới thiệu và bảng giá.
- `map/`: ứng dụng bản đồ, giao diện dẫn đường, camera, Lumi và các mô-đun phía trình duyệt.
- `worker-ai-router.js`: Worker AI, lịch sử chat, TC và định tuyến nhà cung cấp AI.
- `worker-map-birthday.js`: Worker bản đồ, địa điểm, thời tiết và các API lõi.
- `worker-mcp.js`: cổng công cụ MCP cho Lumi và trợ lý AI.
- `worker-pay.js`: thanh toán, gói dịch vụ và hạn mức.
- `worker-calltool.js`: công cụ hỗ trợ cuộc gọi.

Ứng dụng được triển khai qua Cloudflare Pages. Các Worker chạy riêng trên Cloudflare và giữ khóa API phía máy chủ; khóa không được đưa vào mã phía trình duyệt.

## Trợ lý AI và bộ lọc quảng cáo

Chuỗi nhà cung cấp AI hiện tại trong Worker `ai`:

1. Kado cho người dùng FREE đã đăng nhập và nội dung không nhạy cảm.
2. Gemini.
3. Groq.
4. Vaaya cho nội dung không nhạy cảm.
5. Cloudflare Workers AI.
6. Z.ai.
7. OpenRouter với `data_collection: deny`.

GitHub Models đã bị gỡ sau khi dịch vụ ngừng hoạt động. Kilo, LLM7, 100milionseek, Mistral và Cohere không nằm trong chuỗi đang chạy.

Kado có thể chèn ưu đãi tài trợ vào câu trả lời có ý định mua sắm. Bộ lọc nằm ngay trong cùng Worker `ai`, không tải câu trả lời về một hệ thống khác rồi gửi lại:

- Nội dung cá cược, tài xỉu, vay tiền, crypto, người lớn và các nhóm nhạy cảm bị chặn trước khi gọi Kado.
- Dữ liệu Workspace, lịch, Drive, ghi chú, danh bạ và thông tin nhạy cảm không đi qua Kado hoặc Vaaya.
- Gói trả phí không dùng Kado.
- Câu trả lời Kado được giữ trong bộ nhớ Worker để kiểm tra trước khi trả cho người dùng.
- Quảng cáo chỉ được hiện khi nhà bán nằm trong allowlist đã duyệt thủ công, có nhãn **Tài trợ**, đúng một liên kết theo dõi của Kado và đủ điều kiện ưu đãi.
- Nhà bán chưa duyệt bị bỏ toàn bộ câu trả lời và hệ thống chuyển sang nhà cung cấp dự phòng. Metadata quảng cáo được đưa vào hàng chờ duyệt; cổng kiểm tra phụ bằng Cloudflare chỉ có quyền chặn thêm, không có quyền tự phê duyệt nhà bán mới.

## Dữ liệu và quyền riêng tư

- Khóa API của nhà cung cấp được giữ phía máy chủ. Một số khóa được mã hóa trong D1 và chỉ Worker mới giải mã khi gọi nhà cung cấp.
- `safety_identifier` gửi cho Kado là mã giả danh ổn định suy ra từ tài khoản, không chứa email, số điện thoại hoặc mã tài khoản gốc.
- Danh bạ chỉ gồm liên hệ người dùng tự thêm hoặc cấp quyền; DriveKit không đọc ngầm danh bạ điện thoại.
- Dữ liệu địa điểm và camera trên bản đồ phải có nguồn rõ ràng. Dữ liệu chưa chắc chắn không được đưa thẳng vào bản đồ công khai.

## Phát triển

DriveKit ưu tiên:

- Không xóa tính năng cũ hoặc đổi tên hàm khi vá lỗi.
- Kiểm tra cấu trúc bản live trước khi sửa bản đồ.
- Kiểm chứng trên điện thoại thật trước khi coi một lỗi là đã sửa.
- Hạn chế chi phí Worker và quota của nhà cung cấp; cảnh báo hết hạn mức chỉ hiện một lần, không tự mở trang bảng giá.
- Không dùng dữ liệu phi thương mại để huấn luyện mô hình thương mại.
- Không tạo thêm tài khoản hoặc khóa để nhân hạn mức miễn phí của một nhà cung cấp.

## Trạng thái

DriveKit đang được phát triển và kiểm thử liên tục. Một số tính năng có thể ở trạng thái thử nghiệm, phụ thuộc hạn mức của nhà cung cấp bên thứ ba hoặc cần kiểm chứng thêm trên thiết bị thật.
