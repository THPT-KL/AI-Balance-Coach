# Giai đoạn 2 – Audit (cập nhật Giai đoạn 2.1)

## Trạng thái tổng thể: CHƯA HOÀN TẤT
Mã nguồn và schema đã được rà soát, sửa và kiểm thử trên **PostgreSQL 16 thật** và bằng **mock**. Kết nối **Supabase thật chưa được thực hiện** vì thiếu Project URL và sandbox của Claude không truy cập được `supabase.com`. Không có mục nào dưới đây về Supabase thật được đánh dấu đạt.

| Phân loại | Nội dung |
|---|---|
| Đã hoàn thành (mã) | Sửa luồng gửi dữ liệu, tải lại dữ liệu, thông báo trung thực, vá SQL, thư viện đặt trong repo |
| Đã kiểm thử thực tế | Hành vi SQL/RLS/RPC trên PostgreSQL 16 thật (61 kiểm tra) |
| Chưa kiểm thử | Mọi thứ cần Supabase thật, PostgREST, trình duyệt, điện thoại |
| Cần người quản lý cấu hình | Project URL, bật Anonymous sign-ins, chạy SQL, tạo lớp, CAPTCHA, phê duyệt |

## Luồng dữ liệu hiện tại
Giao diện → `app.js: rec()` → `store.add()` → `localStorage['aib.v3']` → (chế độ cloud) `sync.push()` → Supabase `INSERT` vào `activity_events`. Khi mở ứng dụng, `sync.pull()` tải lại dữ liệu của chính người dùng. Ghi chú tự viết và nội dung prompt không bao giờ được đọc bởi `sync.js` (`toRow()` dùng danh sách trắng).

## Script được nạp trong HTML
`index.html`: `vendor/supabase-2.120.1.js` (có SRI) → `config.js` → `store.js` → `sync.js`.
`student.html`: thư viện → `config.js` → `content.js` → `ui.js` → `store.js` → `sync.js` → `app.js`. Thứ tự đúng, đã chạy thật trong jsdom không lỗi. Thư viện trước đây nạp từ CDN, nay nằm trong repo để không phụ thuộc mạng trường.

## Vấn đề phát hiện ở Giai đoạn 2.1
| # | Vấn đề | Bằng chứng | Xử lý |
|---|---|---|---|
| 1 | `upsert` + `ignoreDuplicates` (ON CONFLICT DO NOTHING) **thất bại** nếu chỉ có quyền INSERT (lỗi 42501) | PostgreSQL thật, test P2 | Bỏ upsert, dùng INSERT thường |
| 2 | Cũng trong cấu hình đó, **INSERT thường cũng thất bại** nếu thiếu SELECT, vì trigger `check_event_limits` đếm bảng bằng quyền người gọi | Test P2b | Giữ `grant select` (chỉ thấy dòng của mình nhờ RLS); ghi rõ là bắt buộc |
| 3 | DO NOTHING **im lặng "thành công"** khi id trùng với dòng của người khác: bản ghi không được lưu nhưng client sẽ đánh dấu đã gửi (báo thành công giả) | Test P3 | INSERT thường nhận 23505; client kiểm tra quyền sở hữu, nếu không phải của mình thì đánh dấu `rejected` |
| 4 | Gửi theo lô 50: máy chủ giới hạn 20 sự kiện/phút nên **cả lô bị huỷ**, client thử lại đúng lô đó mãi → kẹt vĩnh viễn nếu có hơn 20 bản ghi chờ (ví dụ khi nâng cấp từ chế độ cục bộ) | Test P4 | Lô tối đa 10; khi gặp `rate_limited` chờ 65 giây rồi gửi tiếp, trạng thái "Đang chờ gửi tiếp" |
| 5 | Thao tác thêm trong lúc đang gửi có thể bị bỏ sót đến lần sau | Đọc mã + test T21-6 | Cờ `again`: gửi lại ngay khi lượt hiện tại xong |
| 6 | Thông báo "Đã lưu/Đã ghi nhận" hiện ngay cả khi lưu thất bại (pause, prompt, connect không kiểm tra kết quả `store.add`) | Đọc mã + test U3 | Mọi thao tác qua `rec()`: kiểm tra kết quả lưu; thất bại thì báo lỗi |
| 7 | Ở chế độ cloud, thông báo "Đã lưu" không nói dữ liệu đang chờ gửi hay đã lên máy chủ | Đọc mã | "Đang gửi lên máy chủ…" rồi "Đã gửi lên máy chủ." hoặc "Chưa gửi được…" chỉ khi máy chủ xác nhận/từ chối |
| 8 | Chưa có chức năng tải lại dữ liệu từ máy chủ | Đọc mã | `sync.pull()` + `store.mergeRemote()` (chỉ thêm, không đụng ghi chú cục bộ) |
| 9 | Đã cấu hình nhưng thư viện không tải được → ứng dụng lặng lẽ chạy chế độ cục bộ dù người dùng được hứa gửi dữ liệu | Đọc mã | Nút "Bắt đầu" bị khoá kèm thông báo |
| 10 | Mất phiên ẩn danh chỉ có nhãn, không có đường khôi phục | Đọc mã | Nút "Tham gia lại bằng mã lớp" (`?rejoin=1`), gửi lại dữ liệu trên máy dưới hồ sơ mới |
| 11 | `delete_my_data` để sót bản ghi `join_attempts` của người dùng | Test P5 | Sửa SQL + `database/migrations/001_...sql` cho dự án đã chạy schema cũ |
| 12 | Một số giả định cũ (mock `upsert`) không phản ánh PostgreSQL thật | So sánh với test thật | Viết lại mock theo hành vi đã đo trên PostgreSQL |

## Vẫn mở
- Mất phiên ẩn danh (xoá dữ liệu trình duyệt) nghĩa là mất khả năng đọc lại dữ liệu cũ trên máy chủ: tài khoản ẩn danh gắn với trình duyệt. Dữ liệu cũ thành "mồ côi" dưới id cũ, nhà nghiên cứu không nối được với người dùng. Cần nói rõ trong thông tin đồng ý hoặc cân nhắc đăng nhập có khôi phục ở giai đoạn sau.
- Giới hạn đoán mã lớp theo phiên, không theo IP (xem GIAI_DOAN_2_SECURITY.md).
