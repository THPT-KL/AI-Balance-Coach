# Báo cáo AI Balance 3.0

## 1. Cách làm và quyết định
Prompt 3.0 yêu cầu giữ HTML/CSS/JS thuần + GitHub Pages + Supabase hiện có. Báo cáo audit (giai đoạn 1) cho thấy repo có **hai ứng dụng song song** (bản chỉ lưu máy ở `index.html`, bản cloud ở `student.html`) và bản chạy công khai không gửi dữ liệu nào lên Supabase. Quyết định (chủ dự án giao cho tôi tự chọn): **gộp thành một ứng dụng `index.html`**, chạy được không cần Supabase, tự bật chế độ lớp khi `APPROVED_FOR_STUDENTS = true`. Không dùng React/Next, không tạo dự án Supabase mới, không dùng khoá AI, không có khoá bí mật trong mã.

## 2. Phân tích tác động (cái gì đổi, cái gì mất)
| Cũ | Mới | Ghi chú |
|---|---|---|
| `app.js`, `style.css` (bản local) | gỡ; thay bằng `assets/js/*`, `assets/css/main.css` | Check-in và nhật ký cũ trong `localStorage` (`aibalance.static.v1`) được **nhập tự động**, không mất |
| `student.html` + dữ liệu `aib.v3` | `student.html` chỉ chuyển hướng; dữ liệu `aib.v3` được nâng cấp lên `aib.v4`, ghi chú riêng chuyển sang nhật ký | khoá cũ giữ nguyên đến khi người dùng bấm Xoá dữ liệu |
| 4 tuần: Gọi tên cảm xúc / Dừng lại / Hỏi AI cho rõ / Kết nối | Nhận biết / Làm chủ / Trách nhiệm / Cân bằng (12 nhiệm vụ) | Prompt Coach và Kết nối thật **được giữ** làm công cụ trong nhiệm vụ. Dữ liệu `week` cũ vẫn hợp lệ |
| 8 tình huống đèn giao thông cũ | 12 tình huống mới, 6 chủ đề | tình huống cũ và câu trả lời cũ **không** chuyển sang (nội dung khác) |
| Điểm tích luỹ, chuỗi ngày | bỏ | prompt yêu cầu không trò chơi hoá, không suy diễn điểm cao = dùng AI tốt hơn |
| Google Fonts | phông tự lưu `assets/fonts` (giấy phép OFL) | không còn yêu cầu bên thứ ba |
| `participants.id` bắt buộc = `auth.users.id` | gỡ khoá ngoại, thêm `participant_devices` | dòng cũ vẫn hợp lệ (đã kiểm kịch bản nâng cấp) |
| Sự kiện 4 loại | thêm `scenario`, `mission`; thêm cột `ai_urge`, `pause_secs`, `intensity_after`, `pause_next`, `scenario_id`, `choice_idx`, `choice_rating`, `mission_code`; thêm nhãn cảm xúc `happy`, `grateful`, `stressed` | vẫn không có cột văn bản tự do |
| `CONSENT_VERSION` v2-cloud | `2026-12-v3` | **Quyết định cần người có thẩm quyền:** học sinh đã đồng ý bản cũ sẽ không bị hỏi lại; nếu nhà trường coi nội dung thu thập mới là thay đổi đáng kể thì cần xin đồng ý lại |

## 3. Kết quả kiểm thử (phân loại theo prompt)

### Đã kiểm thử và đạt
- **CSDL trên PostgreSQL 16 thật** (có lớp giả lập vai trò/`auth.uid()` của Supabase): 256 phép kiểm (128 × 2 kịch bản: *nâng cấp* từ CSDL giai đoạn 2 có dữ liệu cũ, và *cài mới*), 0 lỗi. Gồm: RLS cô lập từng hồ sơ; ràng buộc hình dạng sự kiện; khảo sát chỉ ghi một lần, không sửa/xoá lẻ; mã khôi phục (chỉ lưu bản băm, tạo lại làm mã cũ vô hiệu, giới hạn 5 lần sai/giờ, không gộp tự động khi phiên đã có hồ sơ); thiết bị mới đọc/ghi đúng hồ sơ cũ và không tạo hồ sơ mới; xoá từ thiết bị liên kết xoá sạch hồ sơ, sự kiện, khảo sát, liên kết và tài khoản ẩn danh; phiên cũ sau khi bị xoá không ghi được; anon không gọi được các hàm; migration chạy hai lần vẫn đúng; các truy vấn xuất CSV chạy không lỗi.
- **Hợp đồng client–CSDL:** 9 mẫu sự kiện và 15 câu khảo sát do **mã client thật** sinh ra đều qua CHECK và RLS thật.
- **Logic thuần** (Node): 26 phép kiểm (tuần chương trình, đồng hồ 90 giây, xu hướng, nhiệm vụ, khảo sát, CSV chống chèn công thức, đối xứng chuyển đổi bản ghi).
- **Chrome thật (headless), chế độ chỉ lưu trên máy:** 58 phép kiểm gồm toàn bộ luồng check-in, Dừng 90 giây (đồng hồ chạy theo giờ hệ thống, dừng giữa chừng không ghi nhận), đèn giao thông, nhiệm vụ, nhật ký (sửa/xoá/khoá mã hoá AES-GCM, sai cụm mật khẩu, nội dung không lộ trong `localStorage`), khảo sát, tiến độ, CSV, xoá dữ liệu, nhập dữ liệu bản cũ, không tràn ngang ở 360–420 px, **không có yêu cầu mạng ra ngoài**, không lỗi console.

### Kiểm thử một phần
- **Chế độ lớp với Supabase GIẢ LẬP trong Chrome thật:** 41 phép kiểm (tham gia, đồng ý, gửi lô ≤ 10, giới hạn tốc độ, ngoại tuyến, bản ghi bị từ chối, khôi phục trên thiết bị thứ hai, mất phiên, xoá từ thiết bị khác, nâng cấp local → lớp, nhật ký không bao giờ rời máy). Máy chủ giả mô phỏng các phản hồi đã thấy trên PostgreSQL thật nhưng **không phải** Supabase, không chạy RLS thật; thư viện `supabase-js` thật không được dùng trong bài này.
- Giao diện: đã nhìn ảnh chụp ở 420 px; chưa rà soát truy cập bằng trình đọc màn hình, chưa kiểm tương phản bằng công cụ.

### Chưa kiểm thử
- **Kết nối Supabase thật** (đăng nhập ẩn danh thật, PostgREST thật, supabase-js thật với RLS). `tests/live_test.js` đã được viết và mở rộng cho 3.0 nhưng **chưa ai chạy**. Tôi muốn dựng PostgREST thật + GoTrue giả để kiểm supabase-js; bước tải PostgREST bị một cơ chế an toàn tự động chặn nên tôi đã dừng và không tìm đường vòng.
- GitHub Pages thật, đường dẫn tương đối trong repo có tên riêng.
- Điện thoại thật, Safari, Firefox, Windows. Chỉ kiểm Chrome headless trên Linux.
- Hiệu năng với nhiều học sinh cùng lúc; CAPTCHA; giới hạn tốc độ theo IP.

### Không thể kiểm thử trong môi trường này
- Truy cập supabase.com / dự án Supabase của bạn (bị chặn); xác nhận dự án là dev hay thật.
- Tính hợp lệ khoa học của bộ khảo sát; thẩm định sư phạm/tâm lý của nội dung.

## 4. Đối chiếu yêu cầu prompt
- **Dashboard cá nhân:** trang Hôm nay (việc hôm nay, nhiệm vụ gợi ý, tuần hiện tại, cảm xúc gần đây).
- **Check-in giáo dục:** 9 nhãn cảm xúc tên gọi (không chẩn đoán), mức 1–10, nhóm nguyên nhân, câu "có muốn hỏi AI không", phản hồi theo luật, thẻ hỗ trợ khi cảm xúc tiêu cực mạnh, xu hướng theo thời gian chỉ mô tả. Thống kê cá nhân (trong app) tách khỏi thống kê nghiên cứu (chỉ qua SQL của người phụ trách; app không hiện số liệu của người khác).
- **Dừng 90 giây:** đếm ngược theo `Date.now()`, hướng dẫn 4-4-4-4 sống, 2 câu suy ngẫm, chỉ ghi nhận khi đủ 90 giây.
- **Đèn giao thông:** 12 tình huống (mô tả, câu hỏi, 3 phương án có phản hồi riêng, giải thích, bài học; 6 chủ đề × 2).
- **4 tuần:** 12 nhiệm vụ với mục tiêu, hướng dẫn, thời gian, tiêu chí hoàn thành (tự đếm + tự xác nhận), phản hồi giáo dục.
- **Nhật ký:** chỉ trong máy, sửa/xoá/lịch sử/xuất, khoá tuỳ chọn; không vào CSV hay đồng bộ.
- **Tiến độ:** mức tham gia, nhiệm vụ, cảm xúc, hiệu quả dừng (chỉ mô tả, cần ≥ 3 lần), khảo sát tự đánh giá; phần "Cách đọc các số này" tách hoạt động / khảo sát / thay đổi nhận thức / hành vi tự báo cáo; không xếp hạng.
- **Supabase:** danh tính khôi phục bằng mã (đổi máy không tạo hồ sơ mới), RLS theo hồ sơ, xoá toàn bộ từ bất kỳ thiết bị liên kết, xử lý mất phiên/ngoại tuyến/hồ sơ bị xoá, nhật ký không đồng bộ.
- **Nghiên cứu:** khảo sát pre/mid/post với 5 nhóm chỉ số × 3 câu, đồng ý trước khi tham gia, định danh tối thiểu (mã 6 ký tự + tên lớp), xoá dữ liệu, `database/research_export.sql` cho CSV (sự kiện dạng dài, khảo sát dạng rộng, trung bình trước/sau cho cùng một người, mức tham gia, kiểm tra cỡ lớp < 5).

## 5. Rủi ro và việc cần con người quyết định
1. **Đồng ý và phê duyệt:** chưa có thông tin `RETENTION`, `CONTACT` (để trống, app ghi "nhà trường sẽ thông báo"). Cần nhà trường và phụ huynh/người giám hộ phê duyệt trước khi đặt `APPROVED_FOR_STUDENTS = true`; cần quyết định có xin đồng ý lại không (mục 2).
2. **Khảo sát là bản nháp** (`draft-1`), 15 câu do tôi soạn, chưa kiểm định độ tin cậy/giá trị. Cần người có chuyên môn xem lại trước khi dùng để kết luận. Khảo sát chỉ gửi một lần cho mỗi đợt (không sửa) để bảo toàn dữ liệu.
3. **Nội dung tình huống và lời khuyên cảm xúc** cần thầy cô/tư vấn viên đọc duyệt. Số 111 và 115 trong `content.js` cần xác nhận còn đúng.
4. **Danh tính ẩn danh:** mất mã khôi phục và mất phiên trình duyệt thì dữ liệu cũ không thuộc về học sinh nữa (vẫn nằm ở máy chủ cho đến khi bị xoá). Mã khôi phục có ~59 bit ngẫu nhiên; giới hạn 5 lần sai/giờ tính theo phiên, kẻ tấn công tạo được nhiều phiên ẩn danh, vì vậy nên bật CAPTCHA.
5. **Nhật ký:** xoá dữ liệu trình duyệt hoặc đổi máy thì mất nhật ký (đúng thiết kế, vì không gửi lên máy chủ). Cụm mật khẩu quên thì không khôi phục được.
6. **Dự án Supabase:** chưa xác nhận là dev hay thật. Nên chạy `002_v3.sql` trên dự án dev trước. Migration thay chính sách RLS và hàm `join_class`/`delete_my_data`.
7. Con số "hiệu quả dừng 90 giây" và mọi so sánh trước/sau chỉ mô tả, không chứng minh nhân quả.
