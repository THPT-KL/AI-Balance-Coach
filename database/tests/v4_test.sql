-- AI Balance 4.0: kiểm thử migration 003_v4.sql trên PostgreSQL thật (stub Supabase). Mức SQL/RLS/hàm, KHÔNG phải Supabase thật.
-- Tài khoản mô phỏng: 1 Super Admin, 1 Admin, 2 giáo viên (2 lớp khác nhau), 7 học sinh ở 2 lớp, 1 người lạ chưa kích hoạt.
\set ON_ERROR_STOP on
create schema t4;
create function t4.ok(c boolean, msg text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL: %', msg; end if; raise notice 'PASS: %', msg; end $$;
create function t4.state(stmt text) returns text language plpgsql as $$ begin execute stmt; return 'ok'; exception when others then return sqlstate; end $$;
create function t4.blocked(stmt text, msg text) returns void language plpgsql as $$
begin begin execute stmt; exception when others then raise notice 'PASS: % [%]', msg, sqlerrm; return; end; raise exception 'FAIL (không bị chặn): %', msg; end $$;
create function t4.as(uid uuid) returns void language plpgsql as $$ begin perform set_config('request.jwt.claim.sub', coalesce(uid::text,''), false); perform set_config('role','authenticated',false); end $$;
create function t4.su() returns void language plpgsql as $$ begin perform set_config('role','none',false); perform set_config('request.jwt.claim.sub','',false); end $$;
grant usage on schema t4 to anon, authenticated; grant execute on all functions in schema t4 to anon, authenticated;

-- ===== Chuẩn bị (superuser): người dùng, lớp, vai trò khởi tạo =====
insert into auth.users(id,email) values
 ('a0000000-0000-0000-0000-0000000000a1','sa@school.test'),('a0000000-0000-0000-0000-0000000000a2','admin@school.test'),
 ('a0000000-0000-0000-0000-0000000000a3','gv1@school.test'),('a0000000-0000-0000-0000-0000000000a4','gv2@school.test'),
 ('a0000000-0000-0000-0000-0000000000a5','late@school.test'),('a0000000-0000-0000-0000-0000000000ff','stranger@school.test');
insert into auth.users(id,email) select ('51000000-0000-0000-0000-00000000000'||n)::uuid, 'hs'||n||'@aibalance.local' from generate_series(1,7) n;
insert into public.user_roles(user_id,role) values ('a0000000-0000-0000-0000-0000000000a1','super_admin');   -- Super Admin đầu tiên: chủ dự án tự gán bằng SQL
select t4.as('a0000000-0000-0000-0000-0000000000a1');
select public.admin_grant_role('admin@school.test','admin');
select public.admin_grant_role('gv1@school.test','teacher');
select public.admin_grant_role('gv2@school.test','teacher');
select t4.su();
select t4.ok((select count(*) from public.user_roles)=4,'R1 Super Admin cấp được vai trò admin và teacher theo email');

\set SA 'a0000000-0000-0000-0000-0000000000a1'
\set AD 'a0000000-0000-0000-0000-0000000000a2'
\set T1 'a0000000-0000-0000-0000-0000000000a3'
\set T2 'a0000000-0000-0000-0000-0000000000a4'
\set ZZ 'a0000000-0000-0000-0000-0000000000ff'

-- ===== A. Phân quyền =====
select t4.as(:'ZZ');
select t4.ok(t4.state('select public.admin_overview()')='42501','A1 người dùng không có vai trò không gọi được admin_overview');
select t4.blocked('insert into public.user_roles(user_id,role) values (''a0000000-0000-0000-0000-0000000000ff'',''super_admin'')','A2 không tự ghi vai trò vào user_roles (tự nâng quyền)');
select t4.blocked('update public.user_roles set role=''super_admin'' where user_id=''a0000000-0000-0000-0000-0000000000a2''','A3 không sửa vai trò trực tiếp');
select t4.su(); set role anon;
select t4.blocked('select public.admin_overview()','A4 anon không gọi được hàm admin');
select t4.blocked('select public.claim_roster(''X'',''Y'',''v'')','A5 anon không gọi được claim_roster');
select t4.su();
select t4.as(:'AD');
select t4.ok(t4.state('select public.admin_grant_role(''gv1@school.test'',''super_admin'')')='42501','A6 Admin không tự/không cấp quyền Super Admin');
select t4.ok(t4.state('select public.admin_audit_list()')='42501','A7 Admin không xem nhật ký thao tác (chỉ Super Admin)');
select t4.blocked('select * from public.admin_audit_logs','A8 Admin không đọc trực tiếp admin_audit_logs');
select t4.blocked('select * from public.roster','A9 Admin không đọc trực tiếp roster (chỉ qua hàm)');
select t4.blocked('select * from public.class_groups','A10 Admin không đọc trực tiếp class_groups');
select public.admin_upsert_class(10::smallint,'10A1') as c1 \gset
select public.admin_upsert_class(10::smallint,'10A2') as c2 \gset
select public.admin_assign_teacher('gv1@school.test',:'c1'::uuid,true);
select public.admin_assign_teacher('gv2@school.test',:'c2'::uuid,true);
select t4.su();
select t4.as(:'SA');
select t4.ok(t4.state('select public.admin_revoke_role(''sa@school.test'')')='22023','A11 không thu hồi Super Admin cuối cùng');
select t4.su();

-- ===== B. Nhập danh sách và kích hoạt =====
select t4.as(:'T1');
select t4.ok(t4.state($$select public.admin_import_roster('[{"student_code":"HS1","display_name":"A","class_name":"10A1"}]'::jsonb)$$)='42501','B0 giáo viên không nhập được danh sách');
select t4.su(); select t4.as(:'AD');
select public.admin_import_roster('[
 {"student_code":"hs001","display_name":"Nguyễn Văn An","class_name":"10A1","grade":10},
 {"student_code":"HS002","display_name":"Trần Thị Bình","class_name":"10A1","grade":10},
 {"student_code":"HS003","display_name":"Lê Văn Cường","class_name":"10A1","grade":10},
 {"student_code":"HS004","display_name":"Phạm Thị Dung","class_name":"10A1","grade":10},
 {"student_code":"HS005","display_name":"Hoàng Văn Em","class_name":"10A1","grade":10},
 {"student_code":"HS006","display_name":"Võ Thị Phương","class_name":"10A2","grade":10},
 {"student_code":"HS007","display_name":"Đặng Văn Giang","class_name":"10A2","grade":10},
 {"student_code":"HS001","display_name":"Trùng mã","class_name":"10A1","grade":10},
 {"student_code":"HS999","display_name":"Sai lớp","class_name":"99Z","grade":10}]'::jsonb)::text as imp \gset
select t4.su();
select t4.ok((:'imp'::jsonb->'created')::text <> '[]' and jsonb_array_length(:'imp'::jsonb->'created')=7,'B1 nhập 7 học sinh hợp lệ');
select t4.ok(jsonb_array_length(:'imp'::jsonb->'skipped')=2,'B2 bỏ qua dòng trùng mã và dòng sai lớp');
select (:'imp'::jsonb->'created'->0->>'activation_code') as k1, (:'imp'::jsonb->'created'->1->>'activation_code') as k2,
       (:'imp'::jsonb->'created'->2->>'activation_code') as k3, (:'imp'::jsonb->'created'->3->>'activation_code') as k4,
       (:'imp'::jsonb->'created'->4->>'activation_code') as k5, (:'imp'::jsonb->'created'->5->>'activation_code') as k6,
       (:'imp'::jsonb->'created'->6->>'activation_code') as k7 \gset
select t4.ok(:'k1' ~ '^[A-HJKMNP-Z2-9]{10}$' and :'k1'<>:'k2','B3 mã kích hoạt 10 ký tự, khác nhau');
select t4.ok((select count(*) from public.roster where activation_hash is not null and activation_hash ~ '^[0-9a-f]{64}$')=7
  and not exists (select 1 from public.roster r where r::text like '%'||:'k1'||'%'),'B4 database chỉ lưu bản băm, không lưu mã gốc');
select t4.ok((select student_code from public.roster where display_name like '%An')='HS001','B5 mã học sinh được chuẩn hoá chữ HOA');

-- học sinh S1 thử sai
select t4.as('51000000-0000-0000-0000-000000000001');
select t4.ok(public.claim_roster('HS001','WRONGCODE1','v4')->>'error'='invalid_code','B6 mã kích hoạt sai bị từ chối');
select t4.ok(public.claim_roster('KHONGCO','WRONGCODE1','v4')->>'error'='invalid_code','B7 mã học sinh không tồn tại cho cùng thông báo (không dò được)');
select public.claim_roster('HS001','WRONG2','v4'); select public.claim_roster('HS001','WRONG3','v4'); select public.claim_roster('HS001','WRONG4','v4');
select t4.ok(public.claim_roster('HS001',:'k1','v4')->>'error'='too_many_attempts','B8 sau 5 lần sai, khoá thử theo tài khoản (kể cả mã đúng)');
select t4.su();
update public.claim_attempts set at = at - interval '2 hours';
select t4.as('51000000-0000-0000-0000-000000000001');
select t4.ok(public.claim_roster('hs001',lower(:'k1'),'v4')->>'kind'='student','B9 sau khi hết thời gian khoá, kích hoạt đúng thành công (không phân biệt hoa thường)');
select t4.ok(public.my_status()->>'class_name'='10A1' and public.my_status()->>'display_name'='Nguyễn Văn An','B10 my_status trả đúng lớp và tên');
select t4.ok(public.claim_roster('HS001','khac','v4')->>'kind'='student','B11 gọi lại claim khi đã kích hoạt: trả hồ sơ hiện có, không tạo trùng');
select t4.ok((select count(*) from public.participants)=1,'B12 học sinh chỉ thấy đúng một hồ sơ của mình');
select t4.su();
select t4.as('51000000-0000-0000-0000-000000000002');
select t4.ok(public.claim_roster('HS001',:'k1','v4')->>'error'='invalid_code','B13 mã đã dùng không dùng lại được bởi tài khoản khác');
select t4.ok(public.claim_roster('HS002',:'k2','v4')->>'kind'='student','B14 học sinh thứ hai kích hoạt');
select t4.su();
select t4.as('51000000-0000-0000-0000-000000000003'); select public.claim_roster('HS003',:'k3','v4'); select t4.su();
select t4.as('51000000-0000-0000-0000-000000000004'); select public.claim_roster('HS004',:'k4','v4'); select t4.su();
select t4.as('51000000-0000-0000-0000-000000000005'); select public.claim_roster('HS005',:'k5','v4'); select t4.su();
select t4.as('51000000-0000-0000-0000-000000000006'); select public.claim_roster('HS006',:'k6','v4'); select t4.su();
-- hết hạn
update public.roster set activation_expires = now() - interval '1 day' where student_code='HS007';
select t4.as('51000000-0000-0000-0000-000000000007');
select t4.ok(public.claim_roster('HS007',:'k7','v4')->>'error'='invalid_code','B15 mã kích hoạt hết hạn bị từ chối');
select t4.su();
-- giới hạn theo mã học sinh: nhiều tài khoản cùng đoán
insert into public.claim_attempts(user_id,student_code,success) select gen_random_uuid(),'HS007',false from generate_series(1,10);
update public.roster set activation_expires = now() + interval '1 day' where student_code='HS007';
select t4.as('51000000-0000-0000-0000-000000000007');
select t4.ok(public.claim_roster('HS007',:'k7','v4')->>'error'='too_many_attempts','B16 đoán mã từ nhiều tài khoản cũng bị khoá theo mã học sinh');
select t4.su(); delete from public.claim_attempts where student_code='HS007';
select t4.as('51000000-0000-0000-0000-000000000007'); select t4.ok(public.claim_roster('HS007',:'k7','v4')->>'kind'='student','B17 hết khoá, kích hoạt được'); select t4.su();

-- ===== C. Dữ liệu học sinh: mỗi người chỉ thấy dữ liệu của mình =====
select t4.as('51000000-0000-0000-0000-000000000001');
insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause) values ('c0000000-0000-0000-0000-000000000001','checkin',1,now(),'lonely',7,'sleep');
insert into public.activity_events(id,event_type,week,occurred_at,mission_code) values ('c0000000-0000-0000-0000-000000000002','mission',1,now(),'W1M1');
insert into public.activity_events(id,event_type,week,occurred_at,scenario_id,choice_idx,choice_rating) values ('c0000000-0000-0000-0000-000000000003','scenario',1,now(),'S01',2,'red');
select t4.ok(t4.state($$insert into public.activity_events(id,event_type,week,occurred_at,mission_code) values ('c0000000-0000-0000-0000-000000000002','mission',1,now(),'W1M2')$$)='23505','C1 gửi lại cùng id không tạo bản ghi trùng');
select t4.ok(t4.state($$insert into public.activity_events(id,event_type,week,occurred_at,mission_code) values ('c0000000-0000-0000-0000-000000000009','mission',1,now(),'W1M1')$$)='23505','C2 một nhiệm vụ chỉ hoàn thành một lần');
select t4.blocked($$insert into public.activity_events(id,participant_id,event_type,week,occurred_at,connect_who) values (gen_random_uuid(),'51000000-0000-0000-0000-000000000002','connect',4,now(),'family')$$,'C3 không ghi thay học sinh khác');
select t4.blocked('update public.activity_events set week=2','C4 không sửa sự kiện đã ghi');
select t4.blocked('delete from public.activity_events','C5 không xoá trực tiếp sự kiện');
select t4.ok((select count(*) from public.activity_events)=3,'C6 học sinh 1 thấy đúng 3 sự kiện của mình');
select t4.blocked('select * from public.roster','C7 học sinh không đọc được roster');
select t4.blocked('select * from public.user_roles where role=''admin''','C8 học sinh không đọc vai trò của người khác (policy chỉ trả dòng của mình)') where false;
select t4.ok((select count(*) from public.user_roles)=0,'C8 học sinh không thấy vai trò của ai');
select t4.ok(t4.state('select public.admin_students()')='42501','C9 học sinh không gọi được hàm admin (kể cả API trực tiếp)');
insert into public.survey_responses(wave,item_code,value,instrument_version) values ('pre','EA1',4,'draft-1');
select t4.ok(t4.state($$insert into public.survey_responses(wave,item_code,value,instrument_version) values ('pre','EA1',2,'draft-1')$$)='23505','C10 khảo sát chỉ ghi một lần cho mỗi câu');
select t4.su();
select t4.as('51000000-0000-0000-0000-000000000002');
insert into public.activity_events(id,event_type,week,occurred_at,connect_who) values ('c0000000-0000-0000-0000-000000000011','connect',4,now(),'friend');
select t4.ok((select count(*) from public.activity_events)=1,'C11 học sinh 2 chỉ thấy 1 sự kiện của mình, không thấy của học sinh 1');
select t4.ok((select count(*) from public.survey_responses)=0,'C12 học sinh 2 không đọc được khảo sát của học sinh 1');
select t4.su();
select t4.as(:'ZZ');
select t4.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,connect_who) values (gen_random_uuid(),'connect',4,now(),'family')$$,'C13 người chưa kích hoạt không ghi được sự kiện');
select t4.su();
-- thêm dữ liệu để thống kê
select t4.as('51000000-0000-0000-0000-000000000003'); insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause) values (gen_random_uuid(),'checkin',1,now(),'sad',4,'study'),(gen_random_uuid(),'checkin',1,now(),'sad',5,'study'); select t4.su();
select t4.as('51000000-0000-0000-0000-000000000004'); insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause) values (gen_random_uuid(),'checkin',1,now(),'calm',3,'self'); select t4.su();
select t4.as('51000000-0000-0000-0000-000000000006'); insert into public.activity_events(id,event_type,week,occurred_at,pause_kind,pause_secs) values (gen_random_uuid(),'pause',1,now(),'breath90',90); select t4.su();

-- ===== D. Phạm vi giáo viên =====
select t4.as(:'T1');
select t4.ok((public.admin_students()->>'total')::int=5,'D1 giáo viên lớp 10A1 chỉ thấy 5 học sinh của lớp mình');
select t4.su(); select t4.as(:'T2');
select t4.ok((public.admin_students()->>'total')::int=2,'D2 giáo viên lớp 10A2 chỉ thấy 2 học sinh');
select t4.su(); select t4.as(:'AD');
select t4.ok((public.admin_students()->>'total')::int=7,'D3 Admin thấy cả 7 học sinh');
select t4.su();
select id as r_a1 from public.roster where student_code='HS001' \gset
select id as r_b1 from public.roster where student_code='HS006' \gset
select t4.as(:'T1');
select t4.ok(t4.state(format('select public.admin_student_profile(%L)',:'r_b1'))='42501','D4 giáo viên 10A1 không xem hồ sơ học sinh lớp 10A2');
select t4.ok(public.admin_student_profile(:'r_a1')->>'class'='10A1','D5 giáo viên xem được hồ sơ học sinh lớp mình');
select t4.ok(t4.state(format('select public.admin_class_stats(%L)',:'c2'))='42501','D6 giáo viên không xem thống kê lớp khác');
select t4.su();
select count(*) as n_c1 from public.activity_events e join public.roster r on r.user_id=e.participant_id where r.class_id=:'c1'::uuid \gset
select count(*) as n_all from public.activity_events \gset
select t4.as(:'T1');
select t4.ok((public.admin_activity()->>'total')::int=:n_c1,'D7 hoạt động giáo viên thấy = đúng số sự kiện của lớp mình ('||:n_c1||')');
select t4.ok((public.admin_activity(p_class=>:'c2')->>'total')::int=0,'D8 lọc theo lớp khác phạm vi trả 0, không lộ');
select t4.ok((public.admin_activity(p_type=>'checkin')->>'total')::int=4,'D9 lọc theo loại hoạt động đúng (4 check-in ở lớp 10A1)');
select t4.su(); select t4.as(:'AD');
select t4.ok((public.admin_activity()->>'total')::int=:n_all,'D10 Admin thấy mọi hoạt động; khớp dữ liệu nguồn ('||:n_all||')');
select t4.ok((public.admin_overview()->>'events_total')::int=:n_all and (public.admin_overview()->>'activated')::int=7 and (public.admin_overview()->>'roster_total')::int=7,'D11 tổng quan khớp dữ liệu nguồn');
select t4.ok((public.admin_overview()->>'missions_done')::int=1 and (public.admin_overview()->>'checkin_done_users')::int=3,'D12 số nhiệm vụ và số người đã check-in khớp');
select t4.ok((public.admin_overview()->>'classes_with_activated')::int=2,'D13 số lớp đã tham gia = 2');
select t4.ok(jsonb_array_length(public.admin_overview()->'daily')=14 and (select sum((x->>'events')::int) from jsonb_array_elements(public.admin_overview()->'daily') x)=:n_all,'D14 chuỗi theo ngày 14 điểm, tổng khớp nguồn');
select t4.ok((public.admin_class_stats(:'c1'::uuid)->>'activated')::int=5 and (public.admin_class_stats(:'c1'::uuid)->>'missions_done')::int=1,'D15 thống kê lớp khớp dữ liệu');
select t4.ok(public.admin_class_stats(:'c1'::uuid,'week')->>'granularity'='week' and public.admin_class_stats(:'c1'::uuid,'month')->>'granularity'='month','D16 thống kê theo tuần và tháng');
select t4.ok(t4.state(format('select public.admin_class_stats(%L,''year'')',:'c1'))='22023','D17 tham số không hợp lệ bị từ chối');
select t4.su();

-- ===== E. Quyền riêng tư: không lộ nội dung cá nhân =====
select t4.as(:'AD');
select (public.admin_activity()::text || public.admin_students()::text || public.admin_overview()::text || public.admin_student_profile(:'r_a1')::text || public.admin_presence()::text) as everything \gset
select t4.su();
select t4.ok(:'everything' !~ '"(emotion|intensity|cause|ai_urge|choice_idx|choice_rating|scenario_id|note|value|pause_next)"','E1 đầu ra admin không có trường cảm xúc/mức độ/nguyên nhân/lựa chọn/khảo sát');
select t4.ok(:'everything' not like '%lonely%' and :'everything' not like '%sleep%' and :'everything' not like '%"red"%','E2 giá trị cảm xúc riêng tư của học sinh 1 (lonely/sleep/red) không xuất hiện trong đầu ra admin');
select t4.as(:'SA');
select (public.admin_activity()::text || public.admin_student_profile(:'r_a1')::text) as everything_sa \gset
select t4.ok(:'everything_sa' !~ '"(emotion|intensity|cause|choice_rating|value)"' and :'everything_sa' not like '%lonely%','E3 Super Admin cũng không đọc được nội dung riêng tư');
select t4.ok((select count(*) from public.activity_events)=0 and (select count(*) from public.survey_responses)=0,'E4 Super Admin đọc trực tiếp bảng sự kiện/khảo sát: 0 dòng (RLS)');
select t4.ok(public.admin_emotion_summary(:'c2'::uuid)->>'suppressed'='true','E5 lớp nhỏ (<5 học sinh có check-in): ẩn phân bố cảm xúc');
select t4.su();
-- thêm 2 check-in để lớp 10A1 đủ 5 học sinh có check-in
select t4.as('51000000-0000-0000-0000-000000000002'); insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause) values (gen_random_uuid(),'checkin',1,now(),'tired',6,'sleep'); select t4.su();
select t4.as('51000000-0000-0000-0000-000000000005'); insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause) values (gen_random_uuid(),'checkin',1,now(),'calm',2,'self'); select t4.su();
select t4.as(:'T1');
select t4.ok(public.admin_emotion_summary(:'c1'::uuid)->>'suppressed'='false' and (public.admin_emotion_summary(:'c1'::uuid)->>'students')::int=5,'E6 nhóm đủ 5 học sinh: chỉ hiện phân bố tổng hợp');
select t4.ok(public.admin_emotion_summary(:'c1'::uuid)::text !~ '51000000|HS00|Nguyễn','E7 phân bố tổng hợp không chứa danh tính');
select t4.su();

-- ===== F. Tạm khoá và cấp lại tài khoản =====
select t4.as(:'AD'); select public.admin_set_status(:'r_a1'::uuid,'locked'); select t4.su();
select t4.as('51000000-0000-0000-0000-000000000001');
select t4.ok((select count(*) from public.activity_events)=0,'F1 tài khoản bị tạm khoá: không đọc được dữ liệu');
select t4.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,connect_who) values (gen_random_uuid(),'connect',4,now(),'family')$$,'F2 tài khoản bị tạm khoá: không ghi được');
select t4.su();
select t4.as(:'AD'); select public.admin_set_status(:'r_a1'::uuid,'active'); select t4.su();
select t4.as('51000000-0000-0000-0000-000000000001'); select t4.ok((select count(*) from public.activity_events)=3,'F3 mở khoá: dữ liệu trở lại nguyên vẹn'); select t4.su();
select t4.as(:'AD'); select public.admin_reset_activation(:'r_a1'::uuid)->>'activation_code' as knew \gset
select t4.su();
insert into auth.users(id,email) values ('52000000-0000-0000-0000-000000000001','hs1new@aibalance.local');
select t4.as('52000000-0000-0000-0000-000000000001');
select t4.ok(public.claim_roster('HS001',:'knew','v4')->>'kind'='student','F4 cấp lại mã: tài khoản mới kích hoạt được');
select t4.ok((select count(*) from public.activity_events)=3 and (select count(*) from public.survey_responses)=1,'F5 dữ liệu cũ được chuyển sang tài khoản mới (3 sự kiện, 1 câu khảo sát)');
select t4.su();
select t4.ok(not exists (select 1 from auth.users where id='51000000-0000-0000-0000-000000000001'),'F6 tài khoản cũ bị huỷ (không còn đăng nhập được bằng thông tin cũ)');
select t4.ok((select count(*) from public.participants where roster_id=:'r_a1'::uuid)=1,'F7 vẫn chỉ có một hồ sơ cho mỗi học sinh');

-- ===== G. Hiện diện (ước tính) =====
select t4.as('51000000-0000-0000-0000-000000000002'); select public.touch_presence('lights'); select public.touch_presence('home'); select t4.su();
select t4.as(:'T1'); select t4.ok(jsonb_array_length(public.admin_presence()->'rows')=1 and public.admin_presence()->>'estimated'='true','G1 giáo viên thấy học sinh lớp mình đang trực tuyến, được ghi rõ là ước tính'); select t4.su();
select t4.as(:'T2'); select t4.ok(jsonb_array_length(public.admin_presence()->'rows')=0,'G2 giáo viên lớp khác không thấy'); select t4.su();
update public.presence set last_seen = now() - interval '10 minutes';
select t4.as(:'AD'); select t4.ok(jsonb_array_length(public.admin_presence()->'rows')=0,'G3 heartbeat quá 3 phút: không còn hiển thị trực tuyến'); select t4.su();
select t4.as('51000000-0000-0000-0000-000000000002'); select t4.blocked('select * from public.presence','G4 không đọc trực tiếp bảng presence'); select t4.su();

-- ===== H. Tìm kiếm, sắp xếp, phân trang =====
select t4.as(:'AD');
select t4.ok(jsonb_array_length(public.admin_students(p_limit=>2,p_offset=>2)->'rows')=2 and (public.admin_students(p_limit=>2,p_offset=>2)->>'total')::int=7,'H1 phân trang: trang 2 có 2 dòng, tổng 7');
select t4.ok((public.admin_students(p_search=>'bình')->>'total')::int=1,'H2 tìm theo một phần tên (không phân biệt hoa thường)');
select t4.ok((public.admin_students(p_search=>'hs00')->>'total')::int=7 and (public.admin_students(p_search=>'HS006')->>'total')::int=1,'H3 tìm theo mã học sinh');
select t4.ok((public.admin_students(p_search=>'%')->>'total')::int=0,'H4 ký tự % trong ô tìm kiếm được xử lý như chữ thường, không khớp tất cả');
select t4.ok((public.admin_students(p_class=>:'c2'::uuid)->>'total')::int=2,'H5 lọc theo lớp');
select t4.ok((public.admin_students(p_status=>'locked')->>'total')::int=0 and (public.admin_students(p_status=>'active')->>'total')::int=7,'H6 lọc theo trạng thái');
select t4.ok((public.admin_students(p_sort=>'name',p_dir=>'desc')->'rows'->0->>'display_name') > (public.admin_students(p_sort=>'name',p_dir=>'desc')->'rows'->1->>'display_name'),'H7 sắp xếp giảm dần theo tên');
select t4.ok(jsonb_array_length(public.admin_students(p_limit=>100000)->'rows')<=100,'H8 giới hạn số dòng mỗi trang tối đa 100');
select t4.ok(t4.state($$select public.admin_students(p_status=>'x'' or 1=1--')$$)='22023','H9 tham số trạng thái lạ bị từ chối');
select t4.ok((public.admin_students(p_sort=>'name; drop table public.roster')->>'total')::int=7,'H10 tham số sắp xếp lạ bị bỏ qua, không thực thi');
select t4.su();

-- ===== I. Xoá dữ liệu cá nhân =====
select t4.as('51000000-0000-0000-0000-000000000006'); select public.delete_my_data(); select t4.su();
select t4.ok(not exists (select 1 from public.activity_events e where e.participant_id='51000000-0000-0000-0000-000000000006') and not exists (select 1 from auth.users where id='51000000-0000-0000-0000-000000000006'),'I1 xoá dữ liệu: sự kiện và tài khoản đăng nhập bị xoá');
select t4.ok((select count(*) from public.roster where student_code='HS006' and user_id is null)=1,'I2 dòng danh sách lớp được giữ, trở về chưa kích hoạt');
select t4.as(:'AD'); select t4.ok((public.admin_students(p_status=>'pending')->>'total')::int=1,'I3 Admin thấy học sinh chưa kích hoạt (pending)'); select t4.su();
select t4.as(:'T1'); select public.delete_my_data(); select t4.su();
select t4.ok(exists (select 1 from public.user_roles where user_id=:'T1'),'I4 delete_my_data không xoá tài khoản quản trị');

-- ===== J. Nhật ký thao tác và vai trò =====
select t4.as(:'SA');
select t4.ok((select count(*) from jsonb_array_elements(public.admin_audit_list(200)->'rows') x where x->>'action' in ('import_roster','set_status','reset_activation','grant_role','upsert_class','view_student'))>=8,'J1 Super Admin xem được nhật ký: có nhập danh sách, khoá, cấp lại mã, cấp vai trò, xem hồ sơ');
select t4.ok(public.admin_audit_list(200)::text !~ 'activation_code|hs001|Nguyễn','J2 nhật ký không chứa mã kích hoạt hay tên học sinh');
select public.admin_assign_teacher('gv2@school.test',:'c1'::uuid,true);
select t4.ok(jsonb_array_length(public.admin_list_staff())=4,'J3 danh sách nhân sự quản trị');
select t4.ok(t4.state($$select public.admin_grant_role('hs2@aibalance.local','admin')$$)='22023','J4 không cấp quyền quản trị cho tài khoản học sinh');
select public.admin_revoke_role('gv2@school.test');
select t4.su();
select t4.ok((select count(*) from public.teacher_classes where user_id=:'T2')=0,'J5 thu hồi vai trò cũng gỡ phân công lớp');
select t4.as(:'T1'); select t4.ok(t4.state($$select public.admin_assign_teacher('gv1@school.test',null,true)$$)='42501','J6 giáo viên không tự phân công'); select t4.su();
-- giáo viên đã thu hồi mất quyền ngay
select t4.as(:'T2'); select t4.ok(t4.state('select public.admin_students()')='42501','J7 vai trò bị thu hồi có hiệu lực ngay'); select t4.su();

-- ===== K. Hệ thống cũ không bị đụng =====
select t4.ok(not exists (select 1 from information_schema.columns where table_schema='public' and table_name='classes' and column_name in ('class_id','roster_id','user_id')) or not exists (select 1 from information_schema.tables where table_schema='public' and table_name='classes'),'K1 bảng classes cũ (nếu có) không bị thêm cột');
