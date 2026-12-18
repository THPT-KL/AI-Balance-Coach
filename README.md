# AI Balance – Giai đoạn 1 (chạy cục bộ)
Đưa lên GitHub Pages: đẩy cả thư mục lên repo, Settings → Pages → chọn branch `main`, thư mục `/ (root)`. Mọi đường dẫn là tương đối nên chạy được trong repo có tên riêng.
Chạy thử trên máy: `python3 -m http.server` rồi mở http://localhost:8000.
Giai đoạn 1 chưa gửi dữ liệu đi đâu. `assets/js/config.js` để trống URL/key Supabase, sẽ điền ở Giai đoạn 2 (chỉ dùng publishable key).
Mã lớp hiện chỉ kiểm tra định dạng, chưa đối chiếu với danh sách lớp; Giai đoạn 2 sẽ kiểm tra bằng bảng `classes` trong Supabase.
