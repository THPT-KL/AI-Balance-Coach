# Giai đoạn 2 – Bảo mật
- RLS bật cho cả 5 bảng. `anon` không có quyền gì; học sinh dùng vai trò `authenticated` (đăng nhập ẩn danh).
- `participants`, `activity_events`: chỉ đọc dòng có `id/participant_id = auth.uid()`. `activity_events` chỉ INSERT, không UPDATE/DELETE. Không có chính sách đọc toàn bảng.
- `classes`, `join_attempts`: bật RLS, không có policy, không có grant; chỉ hàm `SECURITY DEFINER` (`search_path = ''`) truy cập. Chọn RPC thay vì Edge Function vì ít thành phần hơn và kiểm thử được trên PostgreSQL thật; đổi lại giới hạn đoán mã theo phiên chứ không theo IP.
- Chỉ dùng publishable key ở frontend. `config.js` có ghi chú cấm `service_role`.
- Ghi chú và nội dung prompt không có cột để lưu, và `toRow()` dùng danh sách trắng.
- Lỗi hiển thị cho người dùng là thông báo chung, không kèm dữ liệu.

## Rủi ro còn lại (cần xử lý trên Supabase)
1. Đăng nhập ẩn danh có thể bị tạo hàng loạt. Cần bật CAPTCHA (Supabase → Authentication → Attack Protection) và giữ rate limit mặc định.
2. Giới hạn đoán mã theo phiên: kẻ tấn công tạo nhiều phiên có thể thử nhiều hơn. Mã 8 ký tự (≈8,5·10¹¹ khả năng) làm việc này rất tốn kém, nhưng nên đóng lớp (`status='closed'`) khi hết dùng.
3. Người quản trị dự án Supabase thấy toàn bộ dữ liệu ẩn danh; cần thuyết minh trong hồ sơ phê duyệt.
4. Cần thêm nội dung `RETENTION`, `CONTACT` và phê duyệt của nhà trường/phụ huynh trước khi đặt `APPROVED_FOR_STUDENTS = true`.
