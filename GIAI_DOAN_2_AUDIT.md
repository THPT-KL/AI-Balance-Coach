# Giai đoạn 2 – Audit
Đã clone repository `THPT-KL/AI-Balance-Coach` (1 commit) và đối chiếu từng file với bản Giai đoạn 1: HTML, `store.js`, `ui.js` giống hệt; `app.js`, `content.js`, `main.css` chỉ khác định dạng (VS Code tự format), logic không đổi.

## Luồng dữ liệu trước khi sửa
Giao diện → `store.add(type, data, localNote)` → `localStorage['aib.v3']` → CSV. Không có mạng, `id` bản ghi là chuỗi 8 ký tự, ghi chú nằm chung bản ghi (trường `local`), `data` chỉ gồm mã có cấu trúc.

## Vấn đề phát hiện và cách xử lý
| # | Vấn đề | Xử lý |
|---|---|---|
| 1 | Mã lớp Giai đoạn 1 như `10A1` rất dễ đoán; không thể dùng để xác thực | Mã lớp mới 8 ký tự ngẫu nhiên (K7QM-92XD), đoán sai tối đa 5 lần/giờ/phiên |
| 2 | `id` 8 ký tự, không phải UUID, dễ trùng | UUID v4; bản ghi cũ được đổi id khi tải, giữ nguyên nội dung |
| 3 | Thông báo "dữ liệu chỉ lưu trên thiết bị" sẽ sai khi bật máy chủ | Có hai bản thông báo; chế độ cloud nêu rõ dữ liệu gửi/không gửi, mục đích, người xem, thời gian lưu, cách xoá |
| 4 | Người dùng cũ đã đồng ý bản "chỉ lưu cục bộ" | Không tự gửi gì. Chỉ nâng cấp khi họ bấm "Tham gia nghiên cứu" và đồng ý lại |
| 5 | Xoá dữ liệu chỉ xoá cục bộ | Ở chế độ cloud, xoá máy chủ trước; chỉ khi máy chủ xác nhận mới xoá cục bộ |
| 6 | Chưa có cổng phê duyệt | `APPROVED_FOR_STUDENTS` mặc định `false`: dù có URL/key, ứng dụng vẫn ở chế độ cục bộ |
