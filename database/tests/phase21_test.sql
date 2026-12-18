-- Giai đoạn 2.1: các câu hỏi về hành vi mà trước đây chỉ được "cho là đúng". Chạy trên PostgreSQL thật sau rls_test.sql (dùng lại schema t).
-- Lưu ý: đây là kiểm tra mức SQL. PostgREST/Supabase thật chưa được kiểm ở đây (xem GIAI_DOAN_2_TEST_REPORT.md).
\set ON_ERROR_STOP on
create function t.state(stmt text) returns text language plpgsql as $$
begin execute stmt; return 'ok'; exception when others then return sqlstate || ':' || sqlerrm; end $$;
grant execute on function t.state(text) to anon, authenticated;
insert into auth.users(id,is_anonymous) values
 ('dddddddd-0000-0000-0000-000000000004',true),('eeeeeeee-0000-0000-0000-000000000005',true),('ffffffff-0000-0000-0000-000000000006',true);

-- Người dùng D và E vào lớp
set role authenticated; select set_config('request.jwt.claim.sub','dddddddd-0000-0000-0000-000000000004',false);
select public.join_class('TEST2345','v1');
select public.join_class('ZZZZZZZZ','v1');          -- 1 lần sai => có dấu vết trong join_attempts của D
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','eeeeeeee-0000-0000-0000-000000000005',false);
select public.join_class('TEST2345','v1');
reset role;

-- P1: câu lệnh mà PostgREST sinh ra cho upsert+ignoreDuplicates (ON CONFLICT (id) DO NOTHING) với cấu hình quyền hiện tại (INSERT + SELECT)
set role authenticated; select set_config('request.jwt.claim.sub','dddddddd-0000-0000-0000-000000000004',false);
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) values ('d0000000-0000-0000-0000-000000000001','prompt',1,now(),3) on conflict (id) do nothing$$)='ok','P1 ON CONFLICT DO NOTHING chạy được khi có INSERT+SELECT');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) values ('d0000000-0000-0000-0000-000000000001','prompt',1,now(),3) on conflict (id) do nothing$$)='ok'
        and (select count(*) from public.activity_events)=1,'P1b gửi lại cùng id: không lỗi, không tạo dòng thứ hai');
reset role;

-- P2: kịch bản "INSERT-only" mà báo cáo cũ nghi ngờ: thu hồi SELECT rồi thử lại
revoke select on public.activity_events from authenticated;
set role authenticated; select set_config('request.jwt.claim.sub','dddddddd-0000-0000-0000-000000000004',false);
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) values ('d0000000-0000-0000-0000-000000000002','prompt',1,now(),3) on conflict (id) do nothing$$) like '42501:%','P2 PHÁT HIỆN: ON CONFLICT DO NOTHING THẤT BẠI (42501 permission denied) khi chỉ có INSERT, không có SELECT');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) values ('d0000000-0000-0000-0000-000000000002','prompt',1,now(),3)$$) like '42501:%','P2b PHÁT HIỆN: INSERT thường cũng thất bại khi thiếu SELECT, vì trigger check_event_limits đếm bảng bằng quyền người gọi => quyền SELECT (chỉ dòng của mình, nhờ RLS) là BẮT BUỘC, không được thu hồi');
reset role;
grant select on public.activity_events to authenticated;

-- P3: id trùng với dòng của người khác
set role authenticated; select set_config('request.jwt.claim.sub','eeeeeeee-0000-0000-0000-000000000005',false);
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) values ('d0000000-0000-0000-0000-000000000001','prompt',1,now(),5) on conflict (id) do nothing$$)='ok'
        and (select count(*) from public.activity_events)=0,'P3 PHÁT HIỆN: DO NOTHING im lặng "thành công" dù dòng của E không được lưu (client sẽ báo đã gửi giả)');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) values ('d0000000-0000-0000-0000-000000000001','prompt',1,now(),5)$$) like '23505:%','P3b INSERT thường: báo 23505 (unique_violation) nên client biết và kiểm tra quyền sở hữu');
select t.ok((select count(*) from public.activity_events where id='d0000000-0000-0000-0000-000000000001')=0,'P3c E không đọc được dòng của D (nên client phân biệt được "trùng của mình" và "trùng của người khác")');
reset role;

-- P4: giới hạn tốc độ 20/phút và gửi theo lô
set role authenticated; select set_config('request.jwt.claim.sub','eeeeeeee-0000-0000-0000-000000000005',false);
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) select gen_random_uuid(),'prompt',1,now(),1 from generate_series(1,50)$$) like 'P0001:rate_limited%'
        and (select count(*) from public.activity_events)=0,'P4 PHÁT HIỆN: lô 50 bị huỷ TOÀN BỘ bằng rate_limited (bản cũ gửi lô 50 sẽ kẹt vĩnh viễn)');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) select gen_random_uuid(),'prompt',1,now(),1 from generate_series(1,10)$$)='ok','P4b lô 10 được nhận');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) select gen_random_uuid(),'prompt',1,now(),1 from generate_series(1,10)$$)='ok','P4c lô 10 thứ hai được nhận (tổng 20)');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) select gen_random_uuid(),'prompt',1,now(),1 from generate_series(1,1)$$) like 'P0001:rate_limited%','P4d sự kiện thứ 21 trong 1 phút bị chặn: client phải chờ rồi gửi lại');
reset role;

-- P5: xoá dữ liệu cá nhân xoá hết dấu vết
select t.ok((select count(*) from public.join_attempts where user_id='dddddddd-0000-0000-0000-000000000004')>=1,'P5 trước khi xoá: D có dấu vết trong join_attempts');
set role authenticated; select set_config('request.jwt.claim.sub','dddddddd-0000-0000-0000-000000000004',false);
select public.delete_my_data();
reset role;
select t.ok((select count(*) from public.participants where id='dddddddd-0000-0000-0000-000000000004')=0
        and (select count(*) from public.activity_events where participant_id='dddddddd-0000-0000-0000-000000000004')=0
        and (select count(*) from public.join_attempts where user_id='dddddddd-0000-0000-0000-000000000004')=0
        and (select count(*) from auth.users where id='dddddddd-0000-0000-0000-000000000004')=0,'P5b delete_my_data xoá hồ sơ, sự kiện, dấu vết đoán mã và tài khoản ẩn danh');
select t.ok((select count(*) from public.activity_events where participant_id='eeeeeeee-0000-0000-0000-000000000005')=20
        and (select count(*) from public.participants where id='eeeeeeee-0000-0000-0000-000000000005')=1,'P5c dữ liệu của người khác (E) không bị ảnh hưởng');

-- P6: người dùng chưa có hồ sơ không ghi được sự kiện; anon không gọi được RPC
set role authenticated; select set_config('request.jwt.claim.sub','ffffffff-0000-0000-0000-000000000006',false);
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,prompt_score) values (gen_random_uuid(),'prompt',1,now(),1)$$) like '23503:%','P6 người chưa tham gia lớp không ghi được sự kiện (khoá ngoại tới participants)');
reset role;
set role anon;
select t.ok(t.state($$select public.join_class('TEST2345','v1')$$) like '42501:%','P6b anon không gọi được join_class');
select t.ok(t.state($$select public.delete_my_data()$$) like '42501:%','P6c anon không gọi được delete_my_data');
select t.ok(t.state($$select public.check_event_limits()$$) like '42501:%','P6d anon không gọi được hàm trigger');
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','eeeeeeee-0000-0000-0000-000000000005',false);
select t.ok(t.state($$select public.check_event_limits()$$) like '42501:%','P6e authenticated không gọi trực tiếp được hàm trigger');
select t.ok(t.state($$select code from public.classes$$) like '42501:%','P6f authenticated không đọc được bảng classes (mã lớp)');
reset role;
