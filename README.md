# AI Balance – Giai đoạn 2.1
> **Trạng thái:** mã và database đã kiểm trên PostgreSQL thật; **kết nối Supabase thật CHƯA được kiểm thử**. Xem `GIAI_DOAN_2_TEST_REPORT.md`.

Ứng dụng HTML/CSS/JS thuần trên GitHub Pages, dữ liệu tại Supabase. Khi chưa cấu hình (hoặc chưa được phê duyệt) ứng dụng chạy ở chế độ cục bộ như Giai đoạn 1.

## Thiết lập Supabase (người quản lý làm)
1. Tạo project tại supabase.com.
2. Authentication → Sign In / Providers → bật **Anonymous sign-ins**. Nên bật CAPTCHA ở Attack Protection.
3. SQL Editor: chạy lần lượt `database/schema.sql`, `database/policies.sql`, `database/seed.sql`.
4. Tạo lớp: sửa tên rồi chạy `database/create_class.sql`; đưa mã (8 ký tự) cho giáo viên.
5. Project Settings → API: sao chép **Project URL** vào `SUPABASE_URL` trong `assets/js/config.js` (đã điền cùng khoá publishable). Không bao giờ đặt `service_role`/secret key vào repository hay gửi cho ai.
6. Điền `RETENTION` và `CONTACT`. Chỉ đổi `APPROVED_FOR_STUDENTS` thành `true` sau khi nhà trường và phụ huynh/người giám hộ phê duyệt.

## Việc cần người quản lý làm (Giai đoạn 2.1)
Dùng một dự án Supabase **dev** (không chứa dữ liệu học sinh) cho bước này.
1. Project URL đã được điền vào `config.js` (`https://wftnktbnymdibcwfuvjm.supabase.co`). Xác nhận đây là dự án **dev**.
2. Bật Anonymous sign-ins; chạy `schema.sql`, `policies.sql`, `seed.sql`, **và `seed_dev.sql`** (lớp giả `TEST2345`). Nếu dự án đã chạy schema Giai đoạn 2: chạy `database/migrations/001_delete_my_data_join_attempts.sql`.
3. Trên máy của bạn: `npm i @supabase/supabase-js` rồi `SUPABASE_URL=... SUPABASE_KEY=sb_publishable_... node tests/live_test.js` (thêm `RUN_RATE=1` để thử giới hạn tốc độ). Dán kết quả để cập nhật báo cáo.
4. Chạy câu SQL xác minh xoá mà script in ra ở bước L11; cả ba số phải bằng 0.
5. Kiểm tra thủ công trên điện thoại (danh sách trong báo cáo kiểm thử).
6. Trước khi dùng thật: dự án Supabase riêng cho học sinh, bật CAPTCHA, điền `RETENTION`, `CONTACT`, được nhà trường và phụ huynh phê duyệt rồi mới đặt `APPROVED_FOR_STUDENTS = true`.

## Triển khai GitHub Pages
Commit và push lên `main`; Settings → Pages → `main` / root. Đường dẫn là tương đối nên chạy được trong repo có tên riêng.

## Kiểm thử
- `bash database/tests/run_local_pg.sh` (PostgreSQL 16 thật, cần quyền root; hoặc `python3 database/tests/run_tests.py` với `pip install pgserver`)
- `node tests/sync_test.js` (mock) · `npm i jsdom@24 && node tests/ui_smoke_test.js` (giao diện giả lập)
- `tests/live_test.js`: kiểm thử trên Supabase thật (xem trên). Xem `GIAI_DOAN_2_TEST_REPORT.md`.

## Tài liệu
`GIAI_DOAN_2_AUDIT.md`, `GIAI_DOAN_2_DATABASE.md`, `GIAI_DOAN_2_SECURITY.md`, `GIAI_DOAN_2_TEST_REPORT.md`.
