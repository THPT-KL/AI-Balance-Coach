# Giai đoạn 2 – Bảo mật (cập nhật 2.1)

## Đã kiểm thử thực tế (PostgreSQL 16 thật, không phải Supabase)
- RLS bật cho cả 5 bảng. `anon` không đọc/ghi được bảng nào và không gọi được `join_class`, `delete_my_data`, hàm trigger.
- `participants`, `activity_events`: chỉ đọc dòng của chính mình. Không UPDATE/DELETE trực tiếp. Người dùng B không ghi được sự kiện mang tên A, không ghi đè id của A, không đọc được dữ liệu của A dù cùng lớp.
- `classes`, `join_attempts`: không có policy, không có grant; học sinh (kể cả `authenticated`) không đọc được mã lớp.
- `authenticated` chỉ gọi được `join_class` và `delete_my_data`; không gọi trực tiếp được hàm trigger.
- `delete_my_data` xoá hồ sơ, sự kiện, dấu vết `join_attempts`, tài khoản ẩn danh; dữ liệu người khác nguyên vẹn.
- Giới hạn tốc độ 20 sự kiện/phút và kiểm tra thời gian hoạt động đúng.
- Không có cột để lưu ghi chú; schema chặn mọi giá trị ngoài danh sách mã.

## Đã kiểm tra bằng đọc mã và quét văn bản
- Không có `service_role` hay khoá bí mật trong repository (quét toàn bộ, chỉ còn dòng nhắc cấm trong tài liệu và `config.js`). `config.js` chỉ chứa khoá `sb_publishable_…`, vốn công khai theo thiết kế; an toàn nếu RLS đúng.
- `sync.js` dùng danh sách trắng cột; không đọc `record.local`. Test mock xác nhận payload không chứa ghi chú.
- Thư viện Supabase đặt trong repo (`assets/js/vendor/supabase-2.120.1.js`) kèm SRI; tránh phụ thuộc CDN. Cần cập nhật thủ công khi có bản vá bảo mật.

## CHƯA kiểm thử, bắt buộc trước khi dùng với học sinh
Chạy `tests/live_test.js` trên dự án Supabase **dev** thật. File này kiểm: đăng nhập ẩn danh, hai tài khoản, RLS qua PostgREST thật, mã lớp không đọc được, quyền RPC của khoá publishable chưa đăng nhập, xoá dữ liệu. Chưa từng được chạy (thiếu URL; sandbox bị chặn `supabase.com`).

## Rủi ro còn lại
1. Đăng nhập ẩn danh có thể bị tạo hàng loạt: bật CAPTCHA (Authentication → Attack Protection), giữ rate limit mặc định. Giới hạn đoán mã tính theo phiên chứ không theo IP; mã 8 ký tự (≈8,5·10¹¹ khả năng) làm việc này tốn kém; đóng lớp (`status='closed'`) khi hết dùng.
2. Giới hạn 300 sự kiện/ngày/người và 20/phút là phòng lạm dụng; một thiết bị tồn đọng hơn 300 bản ghi sẽ mất nhiều ngày để gửi hết.
3. Người quản trị dự án Supabase thấy toàn bộ dữ liệu ẩn danh; cần nêu trong hồ sơ phê duyệt.
4. Mất phiên ẩn danh = dữ liệu cũ trên máy chủ thành mồ côi (xem AUDIT).
5. Cần `RETENTION`, `CONTACT` và phê duyệt của nhà trường/phụ huynh trước khi đặt `APPROVED_FOR_STUDENTS = true`. Mặc định vẫn là `false`: dù có khoá, ứng dụng chạy chế độ cục bộ và không gửi gì đi.
6. Khoá publishable đã được gửi trong cuộc trò chuyện: không nhạy cảm, nhưng **không bao giờ gửi `service_role`/secret key** qua kênh nào, kể cả cho trợ lý.
