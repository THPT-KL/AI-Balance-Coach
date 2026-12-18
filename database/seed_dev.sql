-- CHỈ DÙNG ĐỂ KIỂM THỬ. Lớp giả, không phải dữ liệu học sinh. Không chạy trên dự án thật.
insert into public.classes (code,name,start_date) values ('TEST2345','Lớp thử nghiệm A',current_date),('SHUTDN99','Lớp đã đóng',current_date)
on conflict do nothing;
update public.classes set status='closed' where code='SHUTDN99';
