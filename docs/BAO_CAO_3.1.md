# Báo cáo AI Balance 3.1 – Giao diện responsive

Chỉ đổi giao diện. Không đổi logic JS, Supabase, CSDL, cấu trúc dữ liệu; không đổi tên ID/class mà JS dùng.

## File đã đổi
- `assets/css/main.css` – viết lại toàn bộ (hệ thống biến CSS, thành phần, lưới theo trang, hộp thoại).
- `index.html` – viewport-fit=cover, nút Cài đặt (`#gear`) trên header, `<nav id="nav">`.
- `assets/js/app.js` – CHỈ phần dựng thanh điều hướng (biểu tượng SVG, thanh dưới / thanh bên, bảng "Hoạt động"), gắn `data-page`, class `has-nav`. Router, dữ liệu, đồng bộ giữ nguyên.
- `tests/e2e_responsive.js` (mới), `tests/e2e_local.js` (chỉ bỏ qua URL `data:` ở kiểm tra N1 vì CSS có mũi tên select dạng data URI, không phải yêu cầu mạng).

## Cải thiện
- Mobile-first, hỗ trợ từ 320px; chữ `clamp()`, lưới `minmax`, không tràn ngang.
- Điện thoại: thanh dưới 5 mục (Hôm nay, Hoạt động, Nhiệm vụ, Nhật ký, Tiến độ), có trạng thái đang chọn, chừa vùng an toàn (safe-area), không che nội dung; "Hoạt động" mở bảng chọn Check-in, Dừng 90 giây, Đèn giao thông, Luyện câu hỏi, Kết nối thật, Khảo sát. Cài đặt ở nút trên header.
- Tablet (≥768px): thanh bên thu gọn (biểu tượng + nhãn), thẻ 2 cột.
- Máy tính (≥1024px): thanh bên đầy đủ có nhóm; nội dung tối đa 1120px; trang nhập liệu 720px; ≥1280px trang chủ 3 cột.
- Nút/ô nhập/lựa chọn/Likert/summary cao ≥44–48px; có hover, focus-visible, active, disabled, lỗi (`aria-invalid`); hộp thoại dạng bottom sheet dưới 600px; tôn trọng `prefers-reduced-motion`. Không dùng gradient, kính mờ, hoạt ảnh liên tục.

## Kiểm thử (Chrome headless, giả lập viewport – KHÔNG phải điện thoại thật)
- `tests/e2e_responsive.js`: 8 viewport (320×568, 375×667, 390×844, 430×932, 768×1024, 1024×768, 1366×768, 1920×1080) × 19 trạng thái màn hình: **441 pass / 0 fail** (không tràn ngang, vùng chạm ≥40px dưới 1024px, không bị thanh dưới che, không lỗi console).
- Hồi quy: logic_test 26/26, e2e_local 58/58, e2e_cloud_mock 41/41. (CSDL không bị chạm tới nên không chạy lại 256 ca PostgreSQL.)
- Ảnh trước/sau: `docs/anh-3.1/truoc`, `docs/anh-3.1/sau`.

## Còn lại / chưa kiểm
- Chưa thử trên điện thoại/tablet thật, Safari iOS, Firefox. `:has()` và `env(safe-area-inset-*)` cần trình duyệt đời mới; trình duyệt cũ sẽ mất bố cục 2 cột (vẫn dùng được 1 cột).
- Ảnh "trước" chỉ có 3 viewport (375, 768, 1366); "sau" có đủ 8 viewport.
- Tôi mới xem bằng mắt một số ảnh chính, các trang còn lại dựa vào kiểm tra tự động.
- Chưa có `.empty` trong các view (lớp CSS đã có, JS chưa dùng).
