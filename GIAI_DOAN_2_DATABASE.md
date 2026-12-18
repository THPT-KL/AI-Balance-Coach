# Giai đoạn 2 – Database
Chạy theo thứ tự trong Supabase SQL Editor: `schema.sql` → `policies.sql` → `seed.sql`. `seed_dev.sql` chỉ để thử (lớp giả), không chạy trên dự án thật. `create_class.sql` tạo lớp với mã ngẫu nhiên.

| Bảng | Vai trò |
|---|---|
| `program_weeks` | Nội dung 4 tuần (đọc được bởi người đã đăng nhập ẩn danh) |
| `classes` | Lớp và mã lớp. Học sinh không đọc được |
| `participants` | `id = auth.uid()`, lớp, mã công khai 6 ký tự, phiên bản đồng ý |
| `activity_events` | Sự kiện có cấu trúc. `id` do client sinh (chống trùng) |
| `join_attempts` | Chỉ để giới hạn đoán mã lớp (lý do bổ sung bảng) |

Không có cột văn bản tự do: mọi cột chữ bị `CHECK` giới hạn trong danh sách mã; `event_shape` bắt mỗi loại sự kiện chỉ có đúng các trường của nó. Chỉ mục: `(participant_id, occurred_at desc)`, `(event_type, week)`, `participants(class_id)`. Hàm: `join_class` (xác thực mã lớp, tạo hồ sơ, idempotent), `delete_my_data` (xoá hồ sơ, sự kiện, tài khoản ẩn danh), trigger `check_event_limits` (thời gian hợp lệ, tối đa 20 sự kiện/phút và 300/ngày).
Chưa có `admin_users`, bảng báo cáo: thuộc Giai đoạn 3.
