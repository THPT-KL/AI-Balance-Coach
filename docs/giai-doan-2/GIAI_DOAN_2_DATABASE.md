# Giai đoạn 2 – Database (cập nhật 2.1)
Dự án **mới**: chạy theo thứ tự trong Supabase SQL Editor: `schema.sql` → `policies.sql` → `seed.sql`. Dự án **đã chạy schema của Giai đoạn 2**: chạy thêm `database/migrations/001_delete_my_data_join_attempts.sql` một lần. `seed_dev.sql` chỉ dùng cho dự án thử nghiệm (lớp giả `TEST2345`, `SHUTDN99`), không chạy trên dự án thật. `create_class.sql` tạo lớp với mã ngẫu nhiên 8 ký tự.

| Bảng | Vai trò |
|---|---|
| `program_weeks` | Nội dung 4 tuần (người đã đăng nhập ẩn danh đọc được) |
| `classes` | Lớp và mã lớp. Học sinh không đọc được |
| `participants` | `id = auth.uid()`, lớp, mã công khai 6 ký tự, phiên bản đồng ý |
| `activity_events` | Sự kiện có cấu trúc. `id` do client sinh (UUID) |
| `join_attempts` | Chỉ để giới hạn đoán mã lớp |

Không có cột văn bản tự do: mọi cột chữ bị `CHECK` giới hạn trong danh sách mã; `event_shape` bắt mỗi loại sự kiện chỉ có đúng các trường của nó.

## Tương thích giữa frontend và schema (đã đo trên PostgreSQL 16 thật)
| Câu hỏi | Kết quả | Hệ quả |
|---|---|---|
| `ON CONFLICT DO NOTHING` (thứ mà `upsert`+`ignoreDuplicates` sinh ra) chạy được với INSERT+SELECT? | Có | — |
| Chạy được khi **chỉ** có INSERT? | **Không** (42501) | Ứng dụng không còn dùng đường này |
| INSERT thường chạy được khi chỉ có INSERT? | **Không** (42501, do trigger đếm bảng) | `grant select` là bắt buộc; RLS giới hạn ở dòng của mình |
| Id trùng với dòng của người khác + DO NOTHING | Im lặng bỏ qua, không lỗi | Có nguy cơ báo thành công giả → dùng INSERT thường |
| Id trùng + INSERT thường | Lỗi 23505; người kia không đọc được dòng của mình | Client kiểm tra quyền sở hữu bằng SELECT |
| Lô vượt 20 sự kiện/phút | Cả lệnh bị huỷ với `rate_limited` | Lô ≤ 10, chờ 65 giây khi gặp giới hạn |
| `delete_my_data` | Xoá hồ sơ, sự kiện (CASCADE), `join_attempts`, tài khoản ẩn danh; không đụng người khác | Đã kiểm |

**Chưa kiểm:** cách PostgREST thật chuyển `insert` của supabase-js thành SQL (header `Prefer`, mã lỗi trả về). Các mã lỗi mà client xử lý (`23505`, `23514`, `22P02`, thông báo `rate_limited`/`invalid_time`) là mã PostgreSQL chuẩn mà PostgREST chuyển tiếp, nhưng cần `tests/live_test.js` xác nhận trên dự án thật.

## Hàm và trigger
`join_class` (xác thực mã, tạo hồ sơ, idempotent, giới hạn 5 lần sai/giờ/phiên), `delete_my_data`, trigger `check_event_limits` (thời gian hợp lệ ±, tối đa 20 sự kiện/phút và 300/ngày). Chưa có `admin_users`, bảng báo cáo: thuộc Giai đoạn 3.
