# Giai đoạn 2 – Báo cáo kiểm thử (cập nhật Giai đoạn 2.1)

## KẾT LUẬN: CHƯA ĐẠT YÊU CẦU HOÀN TẤT
Kết nối Supabase thật **chưa được thực hiện**. Lý do: (1) Project URL đã nhận (`wftnktbnymdibcwfuvjm.supabase.co`), nhưng **chưa rõ dự án đã bật Anonymous sign-ins và chạy schema chưa**; (2) lần chạy `live_test.js` từ sandbox cho kết quả `fetch failed` (không có kết nối mạng ra Supabase), nên **không kết luận được gì về dự án**; sandbox của Claude không truy cập được `supabase.com` (proxy từ chối, gói Free chỉ cho trình quản lý gói). Theo yêu cầu, không mục nào cần Supabase thật được đánh dấu đạt.

## Môi trường đã dùng
- **PostgreSQL 16.15 thật** (cài trong sandbox) + stub `auth` tối thiểu: kiểm RLS, quyền, trigger, RPC ở mức SQL. Không phải Supabase, không có PostgREST/GoTrue.
- **Node + mock Supabase**: lớp `store`/`sync`. Mock mô phỏng hành vi đã đo trên PostgreSQL (lô vượt giới hạn bị huỷ, id trùng → 23505).
- **jsdom 24 + mock**: giao diện (thông báo, huy hiệu, khoá nút). Không phải trình duyệt thật, không phải điện thoại.

Chạy lại: `bash database/tests/run_local_pg.sh` · `node tests/sync_test.js` · `npm i jsdom@24 && node tests/ui_smoke_test.js`.
Kết quả lần chạy cuối: database **61/61** · đồng bộ (mock) **31/31** · giao diện (jsdom) **11/11**.

## 15 bài kiểm tra bắt buộc
| # | Bài kiểm tra | Trạng thái | Cách đã kiểm / lý do chưa |
|---|---|---|---|
| 1 | Đăng nhập ẩn danh thật | **Chưa kiểm thử** | Cần Supabase thật. `live_test.js` L1 |
| 2 | Tham gia bằng mã lớp hợp lệ | Đạt ở mức SQL (PostgreSQL thật); **chưa kiểm** qua Supabase thật | `join_class` T1, T4; live L3 |
| 3 | Mã lớp không hợp lệ | Đạt ở mức SQL; **chưa kiểm** qua Supabase thật | T2, T3; live L2 |
| 4 | Check-in lên Supabase | Đạt ở mức SQL + mock; **chưa kiểm** thật | T5; live L4 |
| 5 | Pause | như trên | T5; live L4 |
| 6 | Prompt | như trên | T5; live L4 |
| 7 | Connect | như trên | T5; live L4 |
| 8 | Tải lại trang | Đạt một phần: khôi phục từ máy (jsdom) và `pull()` (mock). **Chưa kiểm** thật | T21-7..11; live L5 |
| 9 | Dữ liệu được khôi phục | như trên | |
| 10 | Hai tài khoản riêng biệt | Đạt ở mức SQL; **chưa kiểm** qua Supabase thật | T7, T8; live L7 |
| 11 | RLS | Đạt ở mức SQL (anon + authenticated); **chưa kiểm** trên Supabase thật | T14, T16, P6; live L7–L9 |
| 12 | Xoá dữ liệu | Đạt ở mức SQL (xoá hồ sơ, sự kiện, `join_attempts`, tài khoản); **chưa kiểm** thật | P5; live L11 + SQL xác minh |
| 13 | Mất mạng | Đạt bằng mock (trạng thái, không báo thành công giả, gửi lại); **chưa kiểm** mạng thật | T4, U5 |
| 14 | Gửi trùng | Đạt ở mức SQL + mock; hành vi PostgREST **chưa kiểm** | P1, P3; T6b, T21-4; live L6 |
| 15 | Điện thoại | **Chưa kiểm thử** | Cần thiết bị thật |

## Kiểm tra bổ sung của 2.1 (PostgreSQL thật)
| Mã | Phát hiện | Trạng thái |
|---|---|---|
| P1 | `ON CONFLICT DO NOTHING` chạy được khi có INSERT+SELECT | Đạt |
| P2 | Thất bại (42501) khi chỉ có INSERT | **Phát hiện lỗi cấu hình giả định**, đã loại bỏ upsert |
| P2b | INSERT thường cũng cần SELECT (trigger) | Ghi nhận, giữ `grant select` |
| P3 | DO NOTHING im lặng bỏ qua id của người khác | **Phát hiện nguy cơ báo thành công giả**, đã xử lý |
| P4 | Lô 50 bị huỷ toàn bộ vì `rate_limited` → bản cũ kẹt vĩnh viễn | **Phát hiện lỗi thật**, đã sửa (lô 10 + chờ 65 giây) |
| P5 | `delete_my_data` sót `join_attempts` | **Phát hiện**, đã sửa SQL + migration |
| P6 | Quyền anon/authenticated với RPC và `classes` | Đạt |

## Phân loại cuối
**Đã kiểm thử thực tế (PostgreSQL 16):** RLS, ràng buộc dữ liệu, RPC, giới hạn tốc độ, xoá dữ liệu, các hành vi P1–P6.
**Đã kiểm thử bằng mock/jsdom (không tính là thật):** gửi/tải lại, mất mạng, thông báo giao diện, khoá nút khi thiếu thư viện.
**Chưa kiểm thử:** Supabase Auth ẩn danh, PostgREST, CAPTCHA, tải CSV, trình duyệt thật, điện thoại, mạng thật.
**Cần người quản lý cấu hình:** xem README mục "Việc cần người quản lý làm".

Danh sách kiểm tra thủ công trên điện thoại (chưa thực hiện): mở GitHub Pages bằng Chrome/Safari di động; nhập mã lớp; check-in; thử máy bay → thao tác → tắt máy bay; tải lại trang; xoá dữ liệu; kiểm tra chữ, nút chạm và thanh điều hướng không bị che.
