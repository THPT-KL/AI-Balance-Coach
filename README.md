# AI Balance 3.1
> **Trạng thái trung thực:** mã chạy được trong Chrome thật ở chế độ chỉ lưu trên máy; CSDL (RLS, khôi phục danh tính, khảo sát) đã kiểm trên PostgreSQL 16 thật; **kết nối Supabase thật, GitHub Pages thật và điện thoại thật CHƯA được kiểm thử**. Xem `docs/BAO_CAO_3.0.md`.

Ứng dụng giáo dục cho học sinh THPT: nhận biết cảm xúc, dùng AI có chủ đích. HTML/CSS/JavaScript thuần, chạy trên GitHub Pages, dữ liệu nghiên cứu (nếu được phê duyệt) lưu ở Supabase hiện có. Không có bước build, không có khoá bí mật trong mã.

**Không phải công cụ chẩn đoán hay điều trị.** Nội dung giáo dục, không thay thầy cô, gia đình hay chuyên gia.

## Có gì trong 3.0
Trang Hôm nay (việc nên làm) · Check-in cảm xúc có phản hồi theo luật và xu hướng · Dừng 90 giây (đồng hồ theo giờ hệ thống, 4 pha thở, 2 câu suy ngẫm) · Đèn giao thông AI (12 tình huống, 6 chủ đề) · Chương trình 4 tuần Nhận biết – Làm chủ – Trách nhiệm – Cân bằng (12 nhiệm vụ) · Nhật ký riêng chỉ ở trong máy (sửa/xoá/xuất, khoá bằng cụm mật khẩu tuỳ chọn) · Tiến độ cá nhân, không bảng xếp hạng · Khảo sát trước/giữa/sau (bản nháp chưa kiểm định) · Mã khôi phục khi đổi máy · Xuất CSV cho nghiên cứu (SQL chạy trong Supabase).

## Hai chế độ
- **Chỉ lưu trên máy** (mặc định): không cần Supabase, không gửi gì đi.
- **Tham gia lớp** (chỉ mở khi `APPROVED_FOR_STUDENTS = true`): gửi sự kiện có cấu trúc + khảo sát lên Supabase. Nhật ký không bao giờ được gửi.

## Cấu trúc
```
index.html                trang duy nhất (student.html chỉ chuyển hướng về đây)
assets/js/                config, content (nội dung giáo dục), logic (thuần, có test), ui, store, journal, sync, views-a/b, app
assets/css/main.css       giao diện điềm tĩnh, phông Be Vietnam Pro tự lưu trong assets/fonts (không gọi Google)
database/schema.sql, policies.sql, seed.sql, seed_dev.sql, create_class.sql    nền (giai đoạn 2)
database/migrations/002_v3.sql                                              nâng cấp 3.0 (chạy một lần, chạy lại vẫn an toàn)
database/research_export.sql                                                xuất CSV cho người nghiên cứu
tests/                    logic_test.js, e2e_local.js, e2e_cloud_mock.js, live_test.js (chạy trên Supabase thật)
database/tests/           run_local_pg.sh + các file SQL kiểm thử
docs/                     BAO_CAO_3.0.md, giai-doan-2/ (tài liệu cũ)
```

## Cài đặt (xem `HUONG_DAN_3.0.md` – từng bước cho người mới)
1. Supabase → SQL Editor: nếu dự án chưa có bảng, chạy `schema.sql`, `policies.sql`, `seed.sql`; sau đó chạy `migrations/002_v3.sql`.
2. Authentication → bật **Anonymous sign-ins**; nên bật CAPTCHA.
3. Tạo lớp bằng `create_class.sql`.
4. `assets/js/config.js`: giữ `APPROVED_FOR_STUDENTS: false` cho đến khi nhà trường và phụ huynh/người giám hộ phê duyệt; điền `RETENTION`, `CONTACT`. Chỉ dùng khoá **publishable**; không bao giờ đưa `service_role`/secret key vào repo.
5. Commit và push lên `main` (GitHub Pages).

## Kiểm thử
```
node tests/logic_test.js                                   # logic thuần (26)
npm i puppeteer-core && node tests/e2e_local.js            # Chrome thật, chế độ local (58)
node tests/e2e_cloud_mock.js                               # Chrome thật + Supabase GIẢ (41)
bash database/tests/run_local_pg.sh                        # PostgreSQL 16 thật, cần root (2 kịch bản: nâng cấp + cài mới)
SUPABASE_URL=... SUPABASE_KEY=sb_publishable_... node tests/live_test.js   # Supabase THẬT (chưa ai chạy)
```
