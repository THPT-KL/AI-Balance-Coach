-- Test RLS và ràng buộc. Chạy bằng tests/run_tests.py (PostgreSQL thật + stub Supabase).
\set ON_ERROR_STOP on
create schema t;
create function t.ok(c boolean, msg text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL: %', msg; end if; raise notice 'PASS: %', msg; end $$;
-- expect: chạy câu lệnh, bắt buộc phải bị chặn (bất kỳ lỗi nào)
create function t.blocked(stmt text, msg text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then raise notice 'PASS: % [%]', msg, sqlerrm; return; end;
  raise exception 'FAIL (không bị chặn): %', msg;
end $$;
grant usage on schema t to anon, authenticated; grant execute on all functions in schema t to anon, authenticated;
insert into auth.users(id,is_anonymous) values
 ('aaaaaaaa-0000-0000-0000-000000000001',true),('bbbbbbbb-0000-0000-0000-000000000002',true),('cccccccc-0000-0000-0000-000000000003',true);

-- ===== Người dùng A =====
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false);
select t.ok((public.join_class('ZZZZZZZZ','v1')->>'error')='invalid_code','T2 mã lớp sai bị từ chối');
select t.ok((public.join_class('SHUTDN99','v1')->>'error')='invalid_code','T2b lớp đã đóng bị từ chối');
select t.ok((select count(*) from public.participants)=0,'T2c lần sai không tạo participant');
select t.ok((public.join_class('test-2345','v1')->>'public_code') ~ '^[A-HJKMNP-Z2-9]{6}$','T1 mã đúng (gõ thường, có dấu gạch) tham gia được');
select t.ok((public.join_class('TEST2345','v1')->>'public_code') = (select public_code from public.participants),'T4 tham gia lại là idempotent');
select t.ok((select count(*) from public.participants)=1,'T4b chỉ một participant');
insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause) values ('a0000000-0000-0000-0000-000000000001','checkin',1,now(),'anxious',7,'study');
insert into public.activity_events(id,event_type,week,occurred_at,pause_kind) values ('a0000000-0000-0000-0000-000000000002','pause',2,now(),'breath90');
insert into public.activity_events(id,event_type,week,occurred_at,pause_kind,aid) values ('a0000000-0000-0000-0000-000000000003','pause',2,now(),'aid','water');
insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) values ('a0000000-0000-0000-0000-000000000004','prompt',3,now(),4);
insert into public.activity_events(id,event_type,week,occurred_at,connect_who) values ('a0000000-0000-0000-0000-000000000005','connect',4,now(),'teacher');
select t.ok((select count(*) from public.activity_events)=5,'T5 ghi được 4 loại sự kiện hợp lệ');
insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) values ('a0000000-0000-0000-0000-000000000004','prompt',3,now(),4) on conflict (id) do nothing;
select t.ok((select count(*) from public.activity_events)=5,'T6 gửi trùng cùng id không tạo bản ghi mới');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause) values (gen_random_uuid(),'checkin',1,now(),'anxious',11,'study')$$,'T11a mức độ 11 bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) values (gen_random_uuid(),'prompt',3,now(),6)$$,'T11b điểm prompt 6 bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause,prompt_score) values (gen_random_uuid(),'checkin',1,now(),'sad',3,'study',2)$$,'T11c trộn trường của loại khác bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause) values (gen_random_uuid(),'checkin',1,now(),'tự do viết gì đó',3,'study')$$,'T11d cảm xúc ngoài danh sách bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,pause_kind,aid) values (gen_random_uuid(),'pause',1,now(),'breath90','water')$$,'T11e breath90 kèm aid bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,connect_who,note) values (gen_random_uuid(),'connect',1,now(),'friend','ghi chú riêng')$$,'T11f không có cột để gửi ghi chú');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,connect_who) values (gen_random_uuid(),'connect',1,now()+interval '1 day','friend')$$,'T12a thời gian ở tương lai bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,connect_who) values (gen_random_uuid(),'connect',1,now()-interval '60 days','friend')$$,'T12b thời gian quá cũ bị chặn');
select t.blocked($$update public.activity_events set intensity=1$$,'T9a không sửa được sự kiện');
select t.blocked($$delete from public.activity_events$$,'T9b không xoá được sự kiện trực tiếp');
select t.blocked($$select * from public.classes$$,'T10a không đọc được bảng classes');
select t.blocked($$select * from public.join_attempts$$,'T10b không đọc được join_attempts');
select t.blocked($$insert into public.classes(code,name) values ('ABCDEFGH','Lớp tự tạo')$$,'T10c không tự tạo lớp');
select t.blocked($$insert into public.participants(id,class_id,public_code,consent_version) select gen_random_uuid(),id,'ABCDEF','v1' from public.classes$$,'T16a không chèn participant trực tiếp');
select t.blocked($$update public.participants set class_id=class_id$$,'T16b không sửa participant');
select t.blocked($$update public.program_weeks set target=1$$,'T16c không sửa nội dung chương trình');
select t.ok((select count(*) from public.program_weeks)=4,'Đọc được 4 tuần chương trình');
-- giới hạn tốc độ: tối đa 20 sự kiện / phút (đã có 5)
do $$ declare n int := 0; got boolean := false; begin
  for i in 1..30 loop begin insert into public.activity_events(id,event_type,week,occurred_at,pause_kind) values (gen_random_uuid(),'pause',1,now(),'breath90'); n:=n+1;
    exception when others then if sqlerrm='rate_limited' then got:=true; exit; end if; raise; end; end loop;
  perform t.ok(got and n=15,'T13 giới hạn 20 sự kiện/phút (thêm được '||n||')'); end $$;
reset role;

-- ===== Người dùng B =====
set role authenticated; select set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);
select t.ok((select count(*) from public.activity_events)=0 and (select count(*) from public.participants)=0,'T7 B chưa tham gia không thấy dữ liệu của A');
select t.ok((public.join_class('TEST2345','v1')->>'public_code') is not null,'B tham gia cùng lớp');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,connect_who,participant_id) values (gen_random_uuid(),'connect',1,now(),'friend','aaaaaaaa-0000-0000-0000-000000000001')$$,'T8 B không ghi sự kiện mạo danh A');
insert into public.activity_events(id,event_type,week,occurred_at,connect_who) values ('b0000000-0000-0000-0000-000000000001','connect',1,now(),'family');
select t.ok((select count(*) from public.activity_events)=1 and (select count(*) from public.participants)=1,'T7b B chỉ thấy dữ liệu của mình dù cùng lớp');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,connect_who) values ('a0000000-0000-0000-0000-000000000001','connect',1,now(),'family')$$,'T8b B không ghi đè id sự kiện của A');
reset role;

-- ===== Người dùng C: đoán mã lớp =====
set role authenticated; select set_config('request.jwt.claim.sub','cccccccc-0000-0000-0000-000000000003',false);
select public.join_class('AAAAAAA'||g,'v1') from generate_series(2,6) g;
select t.ok((public.join_class('TEST2345','v1')->>'error')='too_many_attempts','T3 sau 5 lần sai bị khoá, kể cả khi nhập đúng');
reset role;

-- ===== Chưa đăng nhập =====
set role anon; select set_config('request.jwt.claim.sub','',false);
select t.blocked($$select * from public.program_weeks$$,'T14a anon không đọc program_weeks');
select t.blocked($$select * from public.activity_events$$,'T14b anon không đọc activity_events');
select t.blocked($$select * from public.participants$$,'T14c anon không đọc participants');
select t.blocked($$select public.join_class('TEST2345','v1')$$,'T14d anon không gọi được join_class');
select t.blocked($$select public.delete_my_data()$$,'T14e anon không gọi được delete_my_data');
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','',false);
select t.ok((public.join_class('TEST2345','v1')->>'error')='not_authenticated','Phiên không có uid bị từ chối');
reset role;

-- ===== Xoá dữ liệu =====
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false);
select public.delete_my_data();
reset role;
select t.ok((select count(*) from public.participants where id='aaaaaaaa-0000-0000-0000-000000000001')=0
        and (select count(*) from public.activity_events where participant_id='aaaaaaaa-0000-0000-0000-000000000001')=0
        and (select count(*) from auth.users where id='aaaaaaaa-0000-0000-0000-000000000001')=0,'T9c delete_my_data xoá hồ sơ, sự kiện và tài khoản ẩn danh');
select t.ok((select count(*) from public.activity_events where participant_id='bbbbbbbb-0000-0000-0000-000000000002')=1,'T9d dữ liệu người khác còn nguyên');
select t.ok(not exists (select 1 from information_schema.columns where table_schema='public' and table_name='activity_events' and column_name in ('note','text','content','prompt','message')),'T11g schema không có cột văn bản tự do');
