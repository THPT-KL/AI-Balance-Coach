# Giai đoạn 2 – Báo cáo kiểm thử
Môi trường: PostgreSQL 16.2 thật (chạy tạm trong sandbox) cho database; Node.js với Supabase **giả lập (mock)** cho lớp đồng bộ. **Chưa kết nối Supabase thật, chưa mở trình duyệt, chưa thử trên điện thoại.**
Kết quả lần chạy cuối: database: Tất cả 41 kiểm tra đạt. · đồng bộ: Tất cả 19 kiểm tra đạt.
Chạy lại: `python3 database/tests/run_tests.py` (cần `pip install pgserver`) và `node tests/sync_test.js`.

| # | Tình huống | Cách kiểm | Kết quả |
|---|---|---|---|
| 1 | Người tham gia mới | PostgreSQL thật | Đạt |
| 2 | Mã lớp hợp lệ (gõ thường, có dấu gạch) | PostgreSQL thật | Đạt |
| 3 | Mã lớp sai / lớp đóng / đoán quá 5 lần | PostgreSQL thật | Đạt |
| 4 | Mất mạng, có mạng lại | Mock | Đạt (chưa thử mạng thật) |
| 5 | Supabase lỗi | Mock (lỗi ném ra; timeout 20s có mã nhưng chưa test) | Đạt một phần |
| 6 | Gửi một sự kiện nhiều lần | PostgreSQL + Mock | Đạt |
| 7 | Hai người dùng khác nhau | PostgreSQL thật | Đạt |
| 8 | Truy cập dữ liệu người khác (đọc, mạo danh, ghi đè id) | PostgreSQL thật | Đạt |
| 9 | Xoá dữ liệu (máy chủ và cục bộ) | PostgreSQL + Mock | Đạt |
| 10 | Tải CSV | Chưa kiểm thử tự động; logic xuất không đổi so với Giai đoạn 1 | **Chưa kiểm** |
| 11 | Ghi chú không lên máy chủ | Schema không có cột; mock xác nhận payload | Đạt (chưa kiểm trên Supabase thật) |
| 12 | RLS | PostgreSQL thật, gồm anon và authenticated | Đạt |
| 13 | Tải lại trang | Nâng cấp/đọc lại localStorage đã test bằng Node; chưa test trình duyệt | Đạt một phần |
| 14 | Điện thoại | Không thực hiện | **Chưa kiểm** |

## Chưa kiểm thử, cần làm trước khi dùng thật
Đăng nhập ẩn danh thật của Supabase; PostgREST `upsert` với `ignoreDuplicates` dưới RLS (chỉ có quyền INSERT); tải thư viện từ CDN; giao diện đồng ý/tham gia; CAPTCHA; thiết bị di động.
