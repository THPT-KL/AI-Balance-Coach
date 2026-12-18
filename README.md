# AI Balance – Giai đoạn 2
Ứng dụng HTML/CSS/JS thuần trên GitHub Pages, dữ liệu tại Supabase. Khi chưa cấu hình (hoặc chưa được phê duyệt) ứng dụng chạy ở chế độ cục bộ như Giai đoạn 1.

## Thiết lập Supabase (người quản lý làm)
1. Tạo project tại supabase.com.
2. Authentication → Sign In / Providers → bật **Anonymous sign-ins**. Nên bật CAPTCHA ở Attack Protection.
3. SQL Editor: chạy lần lượt `database/schema.sql`, `database/policies.sql`, `database/seed.sql`.
4. Tạo lớp: sửa tên rồi chạy `database/create_class.sql`; đưa mã (8 ký tự) cho giáo viên.
5. Project Settings → API: sao chép Project URL và **publishable/anon key** vào `assets/js/config.js`. Không bao giờ đặt `service_role` vào repository.
6. Điền `RETENTION` và `CONTACT`. Chỉ đổi `APPROVED_FOR_STUDENTS` thành `true` sau khi nhà trường và phụ huynh/người giám hộ phê duyệt.

## Triển khai GitHub Pages
Commit và push lên `main`; Settings → Pages → `main` / root. Đường dẫn là tương đối nên chạy được trong repo có tên riêng.

## Kiểm thử
`python3 database/tests/run_tests.py` (pip install pgserver) và `node tests/sync_test.js`. Xem `GIAI_DOAN_2_TEST_REPORT.md`.

## Tài liệu
`GIAI_DOAN_2_AUDIT.md`, `GIAI_DOAN_2_DATABASE.md`, `GIAI_DOAN_2_SECURITY.md`, `GIAI_DOAN_2_TEST_REPORT.md`.
