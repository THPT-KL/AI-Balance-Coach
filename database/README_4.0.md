# AI Balance 4.0 – Cơ sở dữ liệu (Giai đoạn 3)

`migrations/003_v4.sql` là file DUY NHẤT cần chạy cho 4.0 trên project Supabase hiện tại (đã có 25 bảng hệ thống cũ). Chỉ thêm, không sửa/xoá bảng cũ, chạy lại an toàn.
`migrations/003_v4_down.sql` hoàn tác (xoá dữ liệu 4.0). `schema.sql`, `policies.sql`, `002_v3.sql` là của chế độ ẩn danh 3.0: KHÔNG chạy trên project này.

## Chạy (Supabase → SQL Editor)
1. Dán toàn bộ `003_v4.sql` → Run. Kết quả mong đợi: "Success. No rows returned".
2. Authentication → Providers → Email: bật "Enable Email provider", TẮT "Confirm email". (Học sinh dùng email kỹ thuật `maHS@aibalance.local`.)
3. Tạo tài khoản quản trị: Authentication → Users → Add user (email thật + mật khẩu mạnh), rồi chạy MỘT lần trong SQL Editor, thay email của bạn:
   `insert into public.user_roles(user_id, role) select id, 'super_admin' from auth.users where email = 'EMAIL_CUA_BAN';`
4. Kiểm tra: `select count(*) from public.class_groups;` (0 là bình thường; lớp được tạo trong Admin Dashboard hoặc bằng admin_upsert_class).

## Bảng mới
class_groups, roster, participants, user_roles, teacher_classes, activity_events, survey_responses, presence, admin_audit_logs, claim_attempts, program_weeks.
Không có bảng nhật ký: nhật ký chỉ nằm trên máy học sinh.
## Quyền
RLS bật trên mọi bảng. Học sinh: chỉ đọc/ghi dòng của mình (qua current_participant(), tài khoản bị khoá thì không đọc/ghi được). Admin/giáo viên: không có quyền đọc bảng, chỉ gọi hàm admin_* (kiểm vai trò trong database), chỉ trả dữ liệu hoạt động, không trả cảm xúc/mức độ/nguyên nhân/lựa chọn/khảo sát cá nhân; thống kê cảm xúc ẩn nếu nhóm < 5 học sinh.
## Kiểm thử
`bash database/tests/run_v4_pg.sh` (cần PostgreSQL 16 + root): xem docs/BAO_CAO_4.0_GD3.md.
