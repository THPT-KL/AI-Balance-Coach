# Báo cáo AI Balance 3.3 – Giao diện trực quan, ít chữ

## Audit
- **Logo: KHÔNG có** trong repo hay tài nguyên đã nhận (không .svg/.png/.ico; favicon đang trống). Không tự tạo logo. Hiện dùng **wordmark chữ "AI Balance" TẠM** ở header và sidebar. Khi có logo: đặt `assets/img/logo.svg`, thay `<span class="brand">` trong `index.html` bằng `<img class="brand-img" src="assets/img/logo.svg" alt="AI Balance" height="28">` (cao 28px mobile, 36px sidebar, 72px màn chào), và thêm `<link rel="icon">`.
- Đã rút gọn (nhóm B): mô tả mở đầu của Dừng 90 giây, Đèn giao thông, Luyện câu hỏi, Tiến độ, Chương trình → 1 câu + mục "Tìm hiểu thêm" (không xoá nội dung).
- Giữ nguyên (nhóm C): câu hỏi khảo sát, giải thích tình huống, cảnh báo an toàn, 111/115, thông điệp không phải chẩn đoán, cảnh báo "không xếp hạng".
- Chưa rút gọn: Cài đặt (các đoạn dài về danh tính/khôi phục) và trang Nhật ký, vì liên quan quyền riêng tư/an toàn dữ liệu; nên rà lại cùng người phụ trách.

## Đã làm
- Trang chủ: vòng tiến độ tuần, thẻ "Việc hôm nay", lưới 6 ô icon hoạt động (2 cột mobile, 3 cột tablet, bên phải thẻ chính ở ≥1280px). Thay thẻ "Tuần" cũ.
- Mỗi trang chức năng có tiêu đề ngắn + ô icon (check-in, dừng 90 giây, đèn giao thông, luyện câu hỏi, kết nối, chương trình, nhật ký, tiến độ, khảo sát, cài đặt).
- Icon: bộ SVG nét 1.8px sẵn có từ 3.1 (tự vẽ, không dùng emoji), điều hướng vẫn luôn kèm nhãn.
- File đổi: `assets/js/ui.js` (thêm `head`, `more`), `assets/js/app.js` (xuất `AIB.icon`), `assets/js/views-a.js`, `assets/js/views-b.js` (chỉ phần dựng giao diện/chuỗi hiển thị), `assets/css/main.css` (thêm khối 3.3). Logic, dữ liệu, Supabase không đổi.

## Kiểm thử (Chrome headless giả lập, không phải điện thoại thật)
- Responsive 8 viewport × 19 màn hình: 441/441. logic 26/26, e2e_local 58/58, e2e_cloud_mock 41/41.
- Ảnh sau: `docs/anh-3.3/`.
## Chưa làm / chưa kiểm
- Logo thật, favicon. Chưa thử thiết bị thật/Safari/Firefox. Chưa dùng `.empty` cho trạng thái trống.
