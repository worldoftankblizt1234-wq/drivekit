# Tổng kết 1 tuần Đường Việt (14–21/12/2026)

Bản này ghi những việc đã làm thật trong tuần 14–21/12/2026 cho Đường Việt (DriveKit) và người dùng Nguyễn Anh Minh, để AI khác đọc và làm tiếp. Việc còn nợ ghi riêng ở cuối. Không chứa giá trị khóa/mật khẩu nào.

## Bối cảnh ngắn

- Đường Việt là app bản đồ/dẫn đường Việt Nam theo hướng miễn phí trước: bản đồ và dẫn đường cơ bản miễn phí mãi, gói trả phí chỉ thêm giới hạn. Live tại drive-kit.pages.dev và worldoftankblizt1234-wq.github.io/drivekit/, chưa có tiền mua tên miền.
- Nguyên tắc ra mắt: "Khi nào còn lỗi khi đó chưa public được" — chưa public khi còn lỗi.
- Người dùng kiểm chứng trên REDMI A7 Pro 4GB; ảnh chụp/video từ máy đó là chuẩn đúng. Chưa có phán quyết trên máy thì chưa gọi là xong.
- Ràng buộc cứng: chưa có thẻ Visa, không dùng host/lưu trữ bắt thẻ, không xoay nhiều tài khoản để né quota, không đưa dữ liệu/model giấy phép phi thương mại vào app trả phí.

## Model nhận diện biển báo + camera (việc lớn nhất tuần)

- Model là của người dùng tự train từ YOLO26s trên Ultralytics, chạy trên máy, không phải dịch vụ AI mua ngoài. 107 lớp gồm biển báo QCVN 41:2024, lớp Camera, đèn đỏ/đèn xanh. Ngưỡng cảnh báo trong app: biển 0,6, Camera 0,45.
- 17/12: train model biển 107 lớp (bản cũ riêng), FP16, đưa lên host model.
- 19/12: test cứng bằng ảnh thật ngoài đường (nhỏ, nghiêng, che khuất, ban đêm) thay vì ảnh dễ: model biển đúng 4/18 ở ngưỡng thấp, 3/18 qua ngưỡng app; yếu ở biển tốc độ trên giá long môn, đèn giao thông, biển nhỏ/xa/ban đêm. Model camera riêng bắt được hộp camera vuông mặt trước, trượt camera giá long môn/ống/vòm/ban đêm (3/15 qua ngưỡng).
- 19/12: chỉnh tốc độ quét camera (input cố định 640, cắt đáy khung hình, ưu tiên GPU rồi dự phòng CPU). Thử input 512 bị trả lại vì model cố định 640.
- 20/12: gộp biển + camera thành một model để nhẹ RAM/pin/nóng, với điều kiện chất lượng ảnh cứng ít nhất bằng cũ. Nhiều lượt train: bản 50 epoch chưa đạt, bản 100 epoch chưa đạt ảnh cứng, bản v3 (18.374 ảnh) đưa vào app, rồi bản v4 (18.996 ảnh) đưa vào app cùng ngày sau khi người dùng ra lệnh dừng train ở epoch 87/100 và lấy bản tốt nhất. V4: camera ảnh mới 15/17, biển 7/15, val mAP50 0,964; nhưng camera ảnh cứng tụt 12/15 xuống 7/15. Bản v3 giữ để quay lui.
- 20/12: thêm bộ điều phối tài nguyên: chỉ nạp model khi dùng tính năng, quét camera thích ứng theo tốc độ/pin/độ lag, phân tầng máy (4GB là máy lái chính, 3GB giảm tải, 2GB chỉ dẫn đường cơ bản).
- 21/12: test 42 ảnh thật người dùng tự chụp quanh Giáo xứ Hà Phát. Kết quả: biển W.207 đúng trên ngưỡng ở 9 ảnh gần, xa thì trượt; biển I.423a không bao giờ đúng ở ngưỡng cảnh báo, ảnh gần rõ bị đọc nhầm thành I.420 với độ tin cậy 0,84; cột cờ bị báo nhầm Camera 0,56; đèn sân bóng bị nghi Camera 0,26; camera vòm thật chỉ được 0,11 (model camera cũ riêng được 0,61).
- Chẩn bệnh 21/12: nguyên nhân gốc là nhãn train bị nhiễm — 33 biển tam giác người đi bộ bị gán nhãn I.420 thay vì I.423a. Thêm: model gộp loãng lớp camera, thiếu ảnh âm tính cứng (cột cờ, đèn pha, hộp điện), biển xa bị thu nhỏ trong khung 640. Trước lượt train sau phải sửa nhãn I.420/I.423a, thêm ảnh âm tính cột cờ/đèn pha và ảnh dương camera vòm, train đủ epoch.
- 21/12: thử nén input 416 cho nhẹ RAM theo lệnh người dùng: camera ảnh mới tụt 15/17 xuống 10/17 nên không đẩy. Đề xuất 512 FP16 (ảnh cứng ngang 640, RAM kích hoạt giảm khoảng 36%), chờ người dùng chốt.
- Dữ liệu train: nguồn sạch giấy phép được ưu tiên; dữ liệu Mapillary/MTSD phi thương mại không được đưa vào app trả phí, các file dạng đó trong gói bổ sung phải gỡ trước khi bán. Thu hoạch thêm 370 ảnh cứng/553 hộp tối 20/12 để dành lượt train sau.
- 21/12 chiều: người dùng chụp thêm 60 ảnh duy nhất đưa vào thư mục Train trên Google Drive, đã tải về máy để test tiếp.

## Máy chủ cloud nhận diện biển (21/12)

- Web sập khi mở camera AI trên REDMI 4GB (trình duyệt hết bộ nhớ). Sửa vòng 1 chưa đủ, sập lại khi mở lại. Sửa vòng 2: giới hạn độ phân giải bản đồ trên máy ≤4GB, giảm luồng xử lý model xuống 1, camera 640x360, quét thưa hơn (khoảng 4 giây khi dẫn đường), camera tự tạm dừng khi áp lực bộ nhớ, bản đồ/dẫn đường luôn ưu tiên. Chưa có phán quyết trên máy.
- Người dùng chốt cần máy chủ cloud cho nhận diện biển, miễn phí cho mọi khách, không khóa theo gói; hết lượt thì báo thật thà và rớt về model trong máy, không giả vờ "bảo trì". Ảnh quét xử lý rồi bỏ, không lưu.
- Rà soát host free không thẻ: Hugging Face GPU free chỉ vài phút/ngày, Cloudflare Workers AI không chạy model tùy chỉnh, Modal bắt thẻ, Zeabur sắp đóng cửa 31/12/2026, SnapDeploy không đánh thức qua API được, Northflank/Koyeb bắt thẻ, Hugging Face Spaces Docker bắt gói trả phí.
- Chốt 3 lớp: Ultralytics chính, Roboflow dự phòng, Cloady lót cuối; bỏ Render dù đã dựng xong và khỏe. Model trong máy làm dự phòng mất mạng (việc bỏ hẳn model trong máy mới là đề xuất, chưa chốt).
- Ultralytics: tạo 3 deployment của model v4 ở Hong Kong, Singapore, Jakarta, gói free 1 CPU + 2GB, không trừ credit (giữ nguyên 11,90 đô). Test thật ảnh W.207 của người dùng qua router trả đúng W.207 độ tin cậy 0,785, khoảng 1,8 giây khi máy ấm, thức lạnh 16–28 giây.
- Cloady: service đã live, gắn vào router, kiểm tra sức khỏe ok đủ 107 lớp, trả lời khoảng 3 giây. Giới hạn free chỉ 4 giờ CPU/tháng nên chỉ lót cuối khẩn cấp.
- Worker chia tải sign-router đã live, app nối cloud-first, lỗi hết lượt báo thật thà. Khóa nằm trong Worker, không để ở frontend.
- Roboflow: workspace và project duongviet-signs đã tạo, khóa đã gắn vào Worker tối 21/12, nhưng deploy weights chưa xong vì khóa public không deploy được, đang chạy lại bằng khóa private. Chưa xác nhận model Roboflow chạy thật.
- Railway được rà thêm: free 5 đô/tháng không thẻ, 1 CPU/0,5GB, ngủ sau 5–10 phút, deploy từ GitHub không cần copy khóa. Người dùng nói lát bàn thêm Render/Railway và ping giữ thức sau khi xong Roboflow.

## Dữ liệu địa điểm

- Gói địa điểm đang live: 1.130.223 điểm trên Supabase, đã lọc điểm rơi xuống nước (v11 ngày 12/12, ngay trước tuần này nhưng là nền của tuần). Không dựng lại từ nguồn trước v11; mọi lần gộp mới phải chạy lại lọc nước.
- Thư viện địa điểm bắt buộc: 284 nơi có ảnh, luôn hiện ghim, tìm kiếm không dấu. Chợ/siêu thị/cửa hàng tiện lợi 2.142 điểm. Giá trạm thu phí 452/515 trạm. Nhà thuốc 16.752 điểm chỉ Việt Nam.
- Khách sạn: chỉ hiện giá và loại phòng, không đặt phòng trong app, không nút đặt phòng, mãi mãi. 19/12 làm lại giao diện trang khách sạn theo tông teal, theo chế độ tối của máy, lấy 50 kết quả rẻ nhất trước. Chờ phán quyết trên máy.
- 19/12: thêm 8 điểm SOS/camera tính từ mốc km: 3 trạm SOS đèo Khánh Lê QL27C và 5 camera QL28B/ĐT724, sai số khoảng 200m–1km, cảnh báo giọng nói trong 300m khi dẫn đường. Chờ kiểm chứng vị trí thật.
- Sửa lỗi zigzag giao thông thời gian thực live 19/12, chờ kiểm chứng trên QL1/Hoàng Văn Bổn/Xa lộ Hà Nội.
- Trang đích vẫn hiện 888.939 địa điểm trong khi gói hiện tại 1,13 triệu; chọn con số hiển thị chờ người dùng chốt.

## Thanh toán và gói

- Giá đang live: PLUS 39.000đ, PREMIUM 69.000đ, CONNECT 80.000đ mỗi 30 ngày; năm bằng giá 10 chu kỳ cho 12 chu kỳ; AI cộng thêm 49.000đ/30 ngày. TC mỗi 30 ngày: FREE 300, PLUS 500, PREMIUM 1.500, CONNECT 1.300. Phút gọi: FREE 40, PLUS 70, PREMIUM 150, CONNECT 290.
- SePay nối MB Bank đã chạy thật đầu-cuối từ 12/12: chọn ngân hàng VietQR, mã đơn + đếm ngược, tự kích hoạt; nội dung/số tiền chuyển khoản phải giữ nguyên nếu không kích hoạt thất bại. Đã có giao dịch mua PLUS thật thành công.
- 21/12: rà phương án thay SePay. payOS là ứng viên chính: tiền về thẳng MB, webhook tự kích hoạt, cá nhân đăng ký bằng CCCD, 600 giao dịch miễn phí tổng cộng (không phải mỗi tháng), sau đó khoảng 350đ/giao dịch. Tuổi tối thiểu chưa rõ, người dùng 15 tuổi nên chưa chắc đăng ký được. Hướng an toàn: giữ SePay, thử payOS song song một giao dịch nhỏ, chưa quyết chuyển.
- Công thức trừ TC cố ý không công bố. Cưỡng chế TC vẫn tắt cho tới khi public.

## Gọi điện và Live Room

- Ba chế độ gọi: gọi nhóm, gọi 1-1 trong Live Room, gọi tài xế cùng tuyến (chế độ cùng tuyến chưa dựng). Radar 5km, hiện diện phải bật mới thấy, mặc định tắt.
- Chạm người trong radar hiện ảnh/tên/nút Gọi; đang gọi là bận với mọi người; Live Room và ngoài phòng chặn nhau hai chiều; đồng hồ trừ phút gọi theo gói, hết thì tự kết thúc (trừ trên máy, phía máy chủ còn nợ).
- Lỗi gọi radar do tên kênh dài 69 ký tự vượt trần 64 đã sửa bằng tên băm ngắn, chờ test lại. Nhạc chuông + rung đã làm, chờ phán quyết. Đẩy thông báo đánh thức app Android khi bị tắt hẳn chưa xong (FCM + đường push phía Worker còn nợ).

## Giọng đọc

- 20/12 chốt giọng máy của điện thoại cho cả bản đồ và trang tin, gỡ Piper vì tốn RAM. Đo thật DongLao trên REDMI: bộ nhớ 229,3MB, tạo 2,5 giây tiếng mất 26,26 giây — không dùng production được.
- Đọc tin có Nghe tin/Tạm dừng/Dừng, tốc độ 0,9–1,3x, ưu tiên giọng Bắc/Trung/Nam (mặc định Nam), mở rộng viết tắt (CSGT đọc thành cảnh sát giao thông).
- Speechify giọng Thanh Diệp là lựa chọn bật thêm được ghi nhớ, qua Worker riêng có bộ nhớ đệm 7 ngày và giới hạn ký tự tháng, lỗi thì rớt về giọng máy. Không xoay nhiều tài khoản để né quota.
- FPT.AI đã dừng dịch vụ cá nhân trong 2026, không còn đường dự phòng đó.

## Đóng góp ảnh biển lấy điểm

- Dựng xong 19/12, web đã live, chưa test upload thật trên máy: người dùng đồng ý thì app giữ tối đa 3 khung hình mỗi biển (xa/giữa/gần) kèm GPS/hướng/thời gian, vị trí biển suy từ tia hướng, khung hình ở trên máy tới khi bấm Gửi ảnh, không GPS thì không chụp/gửi.
- Ảnh lưu riêng tư trên Hugging Face qua hàm trung gian Supabase, kiểm tra đăng nhập + đồng ý + GPS trong Việt Nam. Điểm chờ duyệt, không tự cộng.
- Điểm đổi được gói hoặc TC theo chốt của người dùng; tỉ lệ đề xuất 1 điểm = 1.000đ, 5 ảnh được duyệt = 1 điểm, nhóm cứng nhân đôi, trần ngày/tháng, hết hạn 12 tháng — chờ người dùng chốt tỉ lệ.

## 3D và giao diện

- Chốt 19/12: 3D đẹp, đầy đủ, kiểu công nghiệp/tự động hóa, bật là hiện; không làm tay từng địa danh, không khối hộp chung chung. Cầu Rồng do người dùng tự tạo bằng Meshy đã đặt live 19/12, lỗi đầu rồng ở cả hai đầu (phía tây phải là đuôi), chờ phán quyết vị trí/hướng.
- Dữ liệu nhà 3D Overture demo Đà Nẵng 49.690 tòa so với OSM 1.552 chưa tích hợp, phủ toàn quốc chưa duyệt.
- Quy tắc giao diện: sạch kiểu Google Maps, biểu tượng tương phản theo nền thật, tấm trượt mở gọn để còn thấy bản đồ, kiểm chứng ở chế độ tối trên máy người dùng.
- Ghi nhận nguồn công khai chốt 20/12: chỉ ghi phần giấy phép bắt buộc, để ở chân trang qua liên kết "Ghi nhận nguồn", không liệt kê nhà cung cấp thương mại/AI lộ chiến lược quota free.

## APK

- APK Capacitor bọc web, có gói web cục bộ mở được khi mất mạng, service worker cập nhật nền từ trang live. Bài học đắt: chỉ xử lý file vỏ ứng dụng, ảnh để ngoài service worker, trang nhúng không được lưu đè trang chủ, cài đè giữ cache cũ nên sau đổi định dạng cache phải dặn xóa dữ liệu app một lần.
- Build APK chỉ kích hoạt khi đẩy thư mục android-app; đẩy web thuần phải chạm file kích hoạt và tăng số phiên bản để app đã cài làm mới.
- Đăng nhập Google gốc trong APK đã làm, còn thiếu thêm dấu vân tay SHA-1 vào Firebase mới ủy quyền được. Khóa định tuyến Geoapify trong APK cần thêm nguồn gốc localhost nếu không sẽ âm thầm rớt về Worker.

## Đối thủ

- MapCar (Z-SOFT) theo dõi hàng tuần thứ Hai: 14/12 bản Android 2.1.0 thêm chọn trạm sạc xe điện, điểm đổi pin xe máy, thêm điểm dừng, khoảng 1.699 lượt cài. 21/12 bản 2.1.1 thêm đọc tên đường, ảnh địa điểm, chọn loại biển, 1.965 lượt cài; iOS 4,7 sao/225 đánh giá; giá và web không đổi.
- GOFA được gắn cờ 13/12, đề xuất theo dõi hàng tuần chưa trả lời. niMap tới 19/12 vẫn chưa public.

## Học tập và tiền bạc cá nhân

- Người dùng lớp 10A10, sinh 12/12/2011, vừa tròn 15 tuổi 12/12. Thi Văn chiều 21/12, live Vật lí tối 22/12, thi Vật lí 23/12. Đã soạn tờ ôn Vật lí 25 phút tối 21/12 gồm 4 công thức chuyển động và 6 bài ngắn. Bài dạy bù Toán bị lỡ 20/12 còn nợ khi có tài liệu của bạn cùng lớp/thầy cô.
- Tài liệu học: giữ nguyên nội dung file gốc, chỉ thêm phần được yêu cầu, ảnh thật không ảnh AI, ngôn ngữ lớp 10 đơn giản.
- Cổ phiếu 21/12: giữ VCB giá vốn khoảng 47.550đ, VNM lời khoảng 800đ, ETF VN30 lỗ khoảng 300đ, VCB lỗ khoảng 2.000đ, tài khoản khoảng 129.000đ. VCB đóng cửa 21/12 ở 45.300đ giảm 3% theo cả ngành ngân hàng. Cổ phiếu về bán được 13h ngày 22/12, hẹn nhắc 13h05 xem giá thật rồi quyết, kế hoạch cũ bán quanh 48.000đ để gỡ vốn. Không vay margin, không all-in một mã, không bán tháo đuổi mã đang xanh.
- Giấy tờ: CCCD gắn chip rồi SIM chính chủ rồi ngân hàng; kết quả CCCD/SIM chưa báo. Techcombank đăng nhập lỗi chưa rõ, chưa có Visa, Visa Debit mở tại quầy từ 15 tuổi với CCCD là đường đã rà.

## Việc còn nợ / chưa xong

1. Phán quyết trên REDMI cho nhiều bản 19–21/12: camera biển, sửa sập web vòng 2, giọng đọc tin, điểm SOS/camera, Cầu Rồng, zigzag giao thông, trang khách sạn, bộ điều phối tài nguyên, upload ảnh đóng góp, gọi trực tiếp từ radar, nhạc chuông/rung.
2. Roboflow deploy weights chưa xong; gắn model ID vào Worker và test thật lớp Roboflow còn nợ. Bàn Render/Railway + ping giữ thức sau.
3. Lượt train sau: sửa nhãn I.420/I.423a, thêm ảnh âm tính cột cờ/đèn pha, ảnh dương camera vòm, train đủ epoch, cổng chất lượng ảnh cứng. Quyết định 42 ảnh và 60 ảnh mới làm bộ test cố định hay đưa vào train chưa chốt. Chốt input 512 hay 416 chưa có.
4. Cổng cứng trước public/bán: công bố luật Firebase POI, thêm SHA-1 Firebase, thêm nguồn gốc localhost cho khóa Geoapify.
5. Tỉ lệ điểm đóng góp ảnh chờ chốt; luồng duyệt/cộng điểm chưa chạy thật.
6. Trừ phút gọi phía máy chủ, đẩy thông báo Android FCM, đường mua AI cộng thêm và nạp TC lẻ chưa nối.
7. Con số địa điểm trên trang đích chờ chọn; token GitHub hết hạn 19/12 chưa xác nhận gia hạn; các khóa từng dán trong chat đã khuyên xoay, chưa xác nhận.
8. Học tập: live Vật lí 22/12, thi 23/12, dạy bù Toán khi có tài liệu. Cổ phiếu: nhắc 13h05 ngày 22/12.
