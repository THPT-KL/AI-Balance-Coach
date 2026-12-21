# Hướng dẫn đưa AI Balance 3.0 lên (Windows 10, VS Code)

Bạn **không cần Supabase** để thấy app chạy: ở chế độ "chỉ lưu trên máy" mọi thứ hoạt động. Các bước Supabase chỉ để mở chế độ nghiên cứu cùng lớp, và chỉ làm khi nhà trường và phụ huynh đã cho phép.

## Phần A. Đưa mã lên GitHub (làm được ngay)
Mở **VS Code** → mở thư mục repo `AI-Balance-Coach` trên máy (nếu chưa có: mở **PowerShell**, chạy `git clone https://github.com/THPT-KL/AI-Balance-Coach.git`).

1. Giải nén file zip tôi gửi. Chép **toàn bộ nội dung bên trong** thư mục giải nén đè vào thư mục repo (chọn "Replace").
2. **Xoá thủ công các file cũ không còn dùng** trong thư mục repo (nếu có): `app.js`, `style.css` ở thư mục gốc, và `assets/css/main.min.css`. (Zip không xoá giúp bạn được.) Các file `GIAI_DOAN_2_*.md` đã được chuyển vào `docs/giai-doan-2/`, bạn có thể xoá bản cũ ở thư mục gốc.
3. Mở terminal trong VS Code (menu Terminal → New Terminal, đó là PowerShell) và chạy từng lệnh:
   - `git status` – xem những file đã đổi (chỉ để xem, không thay đổi gì).
   - `git add .` – đưa mọi thay đổi vào danh sách chuẩn bị lưu.
   - `git commit -m "AI Balance 3.0"` – lưu một mốc trên máy bạn.
   - `git push` – đẩy lên GitHub. Trang https://thpt-kl.github.io/AI-Balance-Coach/ cập nhật sau 1–2 phút.
4. Mở trang, bấm **Bắt đầu, chỉ lưu trên máy này**, thử check-in, Dừng 90 giây, đèn giao thông. Nếu bạn đã dùng bản cũ trên cùng trình duyệt, check-in và nhật ký cũ sẽ được giữ lại.

Kiểm tra: trang không báo lỗi; thử xoay điện thoại/thu nhỏ cửa sổ thấy không bị tràn ngang.

## Phần B. Bật chế độ nghiên cứu cùng lớp (chỉ khi đã được phê duyệt)
1. Đăng nhập supabase.com → chọn đúng dự án. **Xác nhận đây là dự án thử nghiệm (dev) trước.** Không dùng dự án có dữ liệu thật để thử lần đầu.
2. **Authentication → Sign In / Providers → Anonymous Sign-Ins**: bật. Vào **Attack Protection** bật CAPTCHA.
3. **SQL Editor → New query**: nếu dự án chưa có bảng, dán và chạy lần lượt `database/schema.sql`, `database/policies.sql`, `database/seed.sql`. Sau đó dán toàn bộ `database/migrations/002_v3.sql` và bấm **Run**. Kết quả "Success" là đạt. Chạy lại cũng an toàn.
4. Tạo lớp: sửa tên rồi chạy `database/create_class.sql`; đưa mã lớp 8 ký tự cho thầy cô.
5. Sửa `assets/js/config.js`: điền `RETENTION` (thời gian lưu dữ liệu) và `CONTACT` (người liên hệ) do **nhà trường cung cấp, đừng tự bịa**; chỉ khi được phê duyệt mới đổi `APPROVED_FOR_STUDENTS` thành `true`. Chỉ dùng khoá `sb_publishable_...` đã có. **Không bao giờ** dán khoá `service_role` hay secret vào file nào hay gửi cho ai (kể cả tôi).
6. Commit và push như Phần A.
7. (Khuyến nghị) Kiểm thử thật bằng máy bạn: trong PowerShell, tại thư mục repo: `npm i @supabase/supabase-js`, rồi `$env:SUPABASE_URL="https://....supabase.co"; $env:SUPABASE_KEY="sb_publishable_..."; node tests/live_test.js`. Dán kết quả cho tôi. Script này tạo vài tài khoản ẩn danh thử rồi xoá.

## Phần C. Xuất dữ liệu nghiên cứu
Chỉ người phụ trách nghiên cứu: Supabase → SQL Editor → mở `database/research_export.sql`, chạy từng câu một, bấm **Download CSV** ở bảng kết quả. File không có tên thật và không có nhật ký. Lớp dưới 5 em: đừng công bố số liệu riêng của lớp đó.

## Nếu gặp lỗi
- Trang trắng: mở bằng link GitHub Pages hoặc `npx serve` chứ không bấm đúp file khi dùng chế độ nghiên cứu; nhấn F12 → Console chụp ảnh lỗi gửi tôi.
- Nút "Tham gia lớp" không hiện: `APPROVED_FOR_STUDENTS` còn `false` (đúng thiết kế) hoặc chưa đẩy bản mới.
- "Mã không đúng": kiểm tra mã lớp; mã không có chữ I, O, số 0, 1.
