-- Tạo một lớp với mã ngẫu nhiên 8 ký tự (chạy trong SQL Editor bằng quyền chủ dự án). Đổi tên lớp rồi chạy; mã hiện ở kết quả.
insert into public.classes (code, name, start_date)
select (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random()*31)::int, 1), '') from generate_series(1,8)),
       'Tên lớp ở đây', current_date
returning code, name;
