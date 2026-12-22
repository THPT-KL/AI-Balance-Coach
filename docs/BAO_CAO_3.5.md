# Báo cáo AI Balance 3.5 – Hệ màu và nâng cấp thị giác (chỉ CSS)

## Đã làm
- `assets/css/main.css`: thay toàn bộ khối biến màu (đổi tên `--green/--blue` thành `--pri/--acc`, thêm `--teal/--ok/--warn/--red/--grad/--ov`), thay mã màu cố định bằng biến, chỉnh style header, điều hướng, nút, ô nhập, chip, thanh tiến độ, hộp thoại. Khối 3.5 cuối file chỉ thêm gradient hero/nút chào và trạng thái disabled.
- `index.html`: `theme-color` = `#392bbe`. JS, Supabase, dữ liệu: không đổi.
- Gradient chỉ ở 3 nơi: header, thẻ hero trang chủ, nút chính màn chào.
- Nền `#ecefff`, thẻ trắng, viền ô nhập đậm hơn (`#8e96b3`), mục điều hướng đang chọn nền tím; focus viền tím + vòng mờ.

## Điều chỉnh so với bảng định hướng (để đủ độ tương phản chữ)
Chữ phụ `#5b6479`; chữ thành công `#0f7a55`; chữ lỗi `#b83a49`; link `#2f65cc`; placeholder `#666e87`; vàng cảnh báo dùng nền `#fff3d6` + chữ `#5b3f00`; màu gốc `#15966b`, `#e5a12b`, `#d94d5c` chỉ dùng cho vạch/chấm.
Tỷ lệ tương phản đã tính: chữ phụ/nền 5.2, link/nền 4.8, chip xanh/vàng/đỏ 6.3/8.8/6.1, chữ trắng trên tím 6.9, badge header 6.5–11.7.
Chữ trắng trên góc teal thuần của gradient chỉ đạt 3.4, nên nội dung chữ nhỏ không đặt ở góc đó (hero: chữ nằm bên tím, góc phải là vòng tiến độ lớn).

## Kiểm thử (Chrome headless giả lập, không phải thiết bị thật)
Responsive 441/441 (8 viewport), logic 26/26, e2e_local 58/58, e2e_cloud_mock 41/41. Ảnh: `docs/anh-3.5/`. Tương phản tính từ mã màu, không đo bằng công cụ trên pixel.
## Chưa làm
Logo thật; thử thiết bị thật/Safari/Firefox; ảnh tham chiếu chưa nhận được (làm theo bảng màu trong prompt).
