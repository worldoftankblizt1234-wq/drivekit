# Tin giao thông DriveKit

Mục tin dùng RSS công khai, chỉ hiện tiêu đề, ảnh nhỏ, thời gian, tên nguồn và liên kết bài gốc. Không nhúng iframe trang báo.

## Nguồn đang dùng

- Báo Giao thông: https://www.baogiaothong.vn/rss/home.rss
- Báo Nhân Dân: https://nhandan.vn/rss/xa-hoi.rss và https://nhandan.vn/rss/home.rss
- Báo Công an nhân dân: https://cand.com.vn/rss/giao-thong.rss và https://cand.com.vn/rss/xa-hoi.rss
- Tuổi Trẻ: https://tuoitre.vn/rss/thoi-su.rss và https://tuoitre.vn/rss/xe.rss
- Thanh Niên: https://thanhnien.vn/rss/thoi-su.rss và https://thanhnien.vn/rss/xe.rss
- VnExpress: https://vnexpress.net/rss/giao-thong.rss
- Dân trí: https://dantri.com.vn/rss/thoi-su.rss và https://dantri.com.vn/rss/o-to-xe-may.rss

## Nguồn bỏ

- VOV Giao thông: không tìm thấy RSS công khai còn sống, kết nối feed bị đóng hoặc 403.
- Cục Cảnh sát giao thông: không tìm thấy RSS công khai, trang đóng kết nối với máy lấy tin.
- Ủy ban An toàn giao thông Quốc gia: cơ quan đã giải thể năm 2026, không còn nguồn tin để lấy.

## Cách chạy và chi phí

- `functions/api/news.js` lấy RSS phía máy chủ, lọc từ khóa giao thông, đệm 15 phút. Người xem đọc bản đệm.
- `functions/api/news-read.js` trích đoạn chính của bài khi người dùng trong app bấm đọc, ghi nguồn và nút bài gốc, đệm 6 giờ.
- `News/news.json` là bản tĩnh dự phòng để hiện ngay khi hàm máy chủ chưa sẵn sàng.
- Chi phí tiền: 0 đồng trong hạn mức miễn phí Cloudflare Pages. Mỗi lần mở tab tin là tối đa một lượt gọi hàm, mỗi lần đọc bài là tối đa một lượt gọi hàm; phần lấy RSS và trích bài được đệm nên không nhân theo số người xem cùng lúc.
