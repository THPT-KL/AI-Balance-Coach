# AI Balance 4.0 – Báo cáo Giai đoạn 3 (Database)

## File đã tạo/sửa
- Mới: `database/migrations/003_v4.sql`, `003_v4_down.sql`, `database/tests/v4_test.sql`, `database/tests/run_v4_pg.sh`, `database/README_4.0.md`.
- Sửa: `database/tests/supabase_stub.sql` (thêm cột email cho test). Mã website chưa đổi.

## Bảng và policy
11 bảng mới (class_groups, roster, participants, user_roles, teacher_classes, activity_events, survey_responses, presence, admin_audit_logs, claim_attempts, program_weeks), 29 hàm. RLS bật trên mọi bảng; học sinh chỉ có policy đọc/ghi dòng của mình; các bảng còn lại không có policy (chỉ qua hàm SECURITY DEFINER). Đã thu hồi quyền mặc định của anon/authenticated và quyền EXECUTE mặc định của hàm.

## Kiểm thử (PostgreSQL 16 thật + stub Supabase, 2 kịch bản: mô phỏng project cũ có 25 bảng / project trống; migration chạy 2 lần)
201 kiểm tra đạt, 0 lỗi (bài 3.0 cũ vẫn 256/256). Gồm: kích hoạt/mã sai/hết hạn/giới hạn đoán (theo tài khoản và theo mã học sinh), cấp lại tài khoản giữ nguyên dữ liệu, tạm khoá, không ghi trùng, học sinh A không đọc được dữ liệu B, giáo viên chỉ thấy lớp mình, Admin không tự nâng quyền, anon không gọi được hàm admin, không đọc trực tiếp roster/audit, đầu ra admin không chứa cảm xúc/nguyên nhân/lựa chọn/khảo sát (cả Super Admin), thống kê khớp dữ liệu nguồn, phân trang/tìm kiếm/chống chèn SQL, xoá dữ liệu cá nhân, nhật ký thao tác, bảng cũ còn nguyên (34 lớp, 1 admin cũ, 13 missions).

## Chưa kiểm thử được / cần kiểm trên Supabase thật
- Đăng ký email kỹ thuật `@aibalance.local` có được GoTrue chấp nhận không; cài đặt "Confirm email".
- supabase-js, PostgREST (đặc biệt quyền EXECUTE và cache schema sau migration), tốc độ với dữ liệu lớn, Realtime (chưa dùng).
- Gói Supabase và sao lưu của bạn.
## Hạn chế đã biết
- Giới hạn đoán mã theo tài khoản có thể vượt bằng cách tạo nhiều tài khoản; giới hạn theo mã học sinh (10 lần/giờ) chặn việc này nhưng cũng cho phép người lạ khoá kích hoạt của một học sinh trong 1 giờ.
- Teacher/Admin thấy tên học sinh (cần thiết để quản lý): cần thông báo và duyệt của nhà trường.
