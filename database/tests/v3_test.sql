-- AI Balance 3.0: kiểm thử migration 002_v3.sql trên PostgreSQL thật (stub Supabase). Chạy SAU rls_test.sql và phase21_test.sql (dùng lại schema t).
-- Đây là kiểm thử mức SQL/RLS. supabase-js, GoTrue và Supabase thật được kiểm riêng (xem tài liệu).
\set ON_ERROR_STOP on
insert into auth.users(id,is_anonymous) values
 ('99999999-0000-0000-0000-000000000007',true),('88888888-0000-0000-0000-000000000008',true),('77777777-0000-0000-0000-000000000009',true),('66666666-0000-0000-0000-000000000010',true)
 on conflict do nothing;

-- ===== N: nâng cấp giữ nguyên người dùng và dữ liệu cũ (E là người dùng cũ còn lại sau các bài test giai đoạn 2; nếu chạy cài mới thì E đã được tạo trước 002) =====
select count(*) as e_events from public.activity_events where participant_id='eeeeeeee-0000-0000-0000-000000000005' \gset
select public_code as e_pub from public.participants where id='eeeeeeee-0000-0000-0000-000000000005' \gset
set role authenticated; select set_config('request.jwt.claim.sub','eeeeeeee-0000-0000-0000-000000000005',false);
select t.ok((select count(*) from public.activity_events)=:e_events and :e_events>=1,'N1 sau nâng cấp, người dùng cũ vẫn thấy đủ sự kiện của mình ('||:e_events||')');
select t.ok((public.join_class('TEST2345','v1')->>'public_code')=:'e_pub','N2 người dùng cũ vào lại: nhận đúng hồ sơ cũ');
select t.ok((select count(*) from public.participants)=1,'N3 vẫn chỉ thấy đúng một hồ sơ (của mình)');
reset role; update public.activity_events set received_at = received_at - interval '5 minutes' where participant_id='eeeeeeee-0000-0000-0000-000000000005';  -- bỏ giới hạn 20/phút do bài test trước để thử ghi mới
set role authenticated; select set_config('request.jwt.claim.sub','eeeeeeee-0000-0000-0000-000000000005',false);
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,connect_who) values ('e1000000-0000-0000-0000-000000000001','connect',4,now(),'family')$$)='ok','N4 người dùng cũ ghi sự kiện mới được (participant_id mặc định = current_participant)');
select t.ok((select participant_id from public.activity_events where id='e1000000-0000-0000-0000-000000000001')='eeeeeeee-0000-0000-0000-000000000005','N5 sự kiện mới gắn đúng hồ sơ');
reset role;

-- X: người dùng mới dùng cho phần còn lại
insert into auth.users(id,is_anonymous) values ('11111111-0000-0000-0000-0000000000a1',true) on conflict do nothing;
set role authenticated; select set_config('request.jwt.claim.sub','11111111-0000-0000-0000-0000000000a1',false);
select public.join_class('TEST2345','v3-test');
insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause) select gen_random_uuid(),'checkin',1,now(),'sad',4,'study' from generate_series(1,5);
reset role;
select count(*) as a_events from public.activity_events where participant_id='11111111-0000-0000-0000-0000000000a1' \gset
select public_code as a_pub from public.participants where id='11111111-0000-0000-0000-0000000000a1' \gset

-- ===== E: sự kiện mới và ràng buộc hình dạng =====
set role authenticated; select set_config('request.jwt.claim.sub','11111111-0000-0000-0000-0000000000a1',false);
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,scenario_id,choice_idx,choice_rating) values ('a2000000-0000-0000-0000-000000000001','scenario',1,now(),'S03',1,'yellow')$$)='ok','E1 ghi được sự kiện scenario hợp lệ');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,mission_code) values ('a2000000-0000-0000-0000-000000000002','mission',2,now(),'W2M1')$$)='ok','E2 ghi được nhiệm vụ hoàn thành');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,mission_code) values ('a2000000-0000-0000-0000-000000000003','mission',2,now(),'W2M1')$$) like '23505:%','E3 một nhiệm vụ chỉ hoàn thành một lần (unique)');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause,ai_urge) values ('a2000000-0000-0000-0000-000000000004','checkin',1,now(),'stressed',6,'study','unsure')$$)='ok','E4 check-in cảm xúc mới + ai_urge được ghi');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause) values ('a2000000-0000-0000-0000-000000000005','checkin',1,now(),'happy',8,'friends')$$)='ok','E5 cảm xúc tích cực happy được ghi');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,pause_kind,pause_secs,intensity_after,pause_next) values ('a2000000-0000-0000-0000-000000000006','pause',2,now(),'breath90',90,3,'talk_person')$$)='ok','E6 Trạm 90 giây có số giây, mức sau, lựa chọn suy ngẫm');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,pause_kind,aid,pause_secs) values (gen_random_uuid(),'pause',2,now(),'aid','water',60)$$,'E7 hoạt động aid không được kèm pause_secs');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,pause_kind,ai_urge) values (gen_random_uuid(),'pause',2,now(),'breath90','yes')$$,'E8 ai_urge chỉ thuộc check-in');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,scenario_id,choice_idx) values (gen_random_uuid(),'scenario',1,now(),'S03',1)$$,'E9 scenario thiếu choice_rating bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,scenario_id,choice_idx,choice_rating,emotion) values (gen_random_uuid(),'scenario',1,now(),'S03',1,'red','sad')$$,'E10 scenario kèm cảm xúc bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,scenario_id,choice_idx,choice_rating) values (gen_random_uuid(),'scenario',1,now(),'S3',1,'red')$$,'E11 scenario_id sai định dạng (S3) bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,scenario_id,choice_idx,choice_rating) values (gen_random_uuid(),'scenario',1,now(),'S03',7,'red')$$,'E12 choice_idx ngoài 0–3 bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,mission_code) values (gen_random_uuid(),'mission',2,now(),'W5M1')$$,'E13 mã nhiệm vụ W5M1 bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,mission_code,prompt_score) values (gen_random_uuid(),'mission',2,now(),'W1M1',3)$$,'E14 nhiệm vụ kèm trường khác bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause) values (gen_random_uuid(),'checkin',1,now(),'depressed',5,'study')$$,'E15 nhãn cảm xúc ngoài danh sách (chẩn đoán) bị chặn');
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,pause_kind,pause_secs) values (gen_random_uuid(),'pause',2,now(),'breath90',9999)$$,'E16 pause_secs quá lớn bị chặn');
reset role;

-- ===== S: khảo sát =====
set role authenticated; select set_config('request.jwt.claim.sub','11111111-0000-0000-0000-0000000000a1',false);
select t.ok(t.state($$insert into public.survey_responses(wave,item_code,value,instrument_version)
   select 'pre', g||n, 1 + (n % 5), 'draft-1' from unnest(array['EA','SC','VF','PV','TL']) g, generate_series(1,3) n$$)='ok','S1 gửi đủ 15 câu khảo sát "pre" một lần');
select t.ok((select count(*) from public.survey_responses where wave='pre')=15,'S2 đọc lại được 15 câu của mình');
select t.ok(t.state($$insert into public.survey_responses(wave,item_code,value,instrument_version) values ('pre','EA1',3,'draft-1')$$) like '23505:%','S3 không gửi lại cùng câu/đợt (không ghi đè kết quả)');
select t.blocked($$update public.survey_responses set value=5$$,'S4 không sửa được khảo sát đã gửi');
select t.blocked($$delete from public.survey_responses$$,'S5 không xoá lẻ khảo sát (chỉ xoá qua delete_my_data)');
select t.blocked($$insert into public.survey_responses(wave,item_code,value,instrument_version) values ('mid','EA1',6,'draft-1')$$,'S6 giá trị 6 bị chặn');
select t.blocked($$insert into public.survey_responses(wave,item_code,value,instrument_version) values ('mid','XX1',3,'draft-1')$$,'S7 mã câu hỏi lạ bị chặn');
select t.blocked($$insert into public.survey_responses(wave,item_code,value,instrument_version) values ('later','EA1',3,'draft-1')$$,'S8 đợt khảo sát lạ bị chặn');
select t.blocked($$insert into public.survey_responses(participant_id,wave,item_code,value,instrument_version) values ('bbbbbbbb-0000-0000-0000-000000000002','mid','EA1',3,'draft-1')$$,'S9 không ghi khảo sát thay người khác');
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);
select t.ok((select count(*) from public.survey_responses)=0,'S10 người khác không thấy khảo sát của A');
reset role;
set role anon;
select t.blocked($$select * from public.survey_responses$$,'S11 anon không đọc được khảo sát');
select t.blocked($$select * from public.participant_devices$$,'S12 anon không đọc được bảng liên kết thiết bị');
reset role;

-- ===== R: mã khôi phục =====
set role authenticated; select set_config('request.jwt.claim.sub','99999999-0000-0000-0000-000000000007',false);   -- G: thiết bị mới, chưa có hồ sơ
select t.ok((public.create_recovery_code()->>'error')='no_profile','R0 chưa có hồ sơ thì không tạo được mã');
select t.ok((public.recover_with_code('ABCD-EFGH-JKMN')->>'error')='invalid_code','R1 mã sai bị từ chối');
reset role;

set role authenticated; select set_config('request.jwt.claim.sub','11111111-0000-0000-0000-0000000000a1',false);   -- A tạo mã
select public.create_recovery_code()->>'code' as code1 \gset
select t.ok(:'code1' ~ '^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$','R2 mã có dạng XXXX-XXXX-XXXX, bỏ ký tự dễ nhầm');
select t.ok((public.my_status()->>'has_recovery')::boolean and (public.my_status()->>'devices')::int=1,'R3 my_status: có mã, 1 thiết bị');
select t.blocked($$select * from public.participant_recovery$$,'R4 học sinh không đọc được bảng mã khôi phục (kể cả bản băm)');
select public.create_recovery_code()->>'code' as code2 \gset
select t.ok(:'code1' <> :'code2','R5 tạo lại cho mã khác');
reset role;
select t.ok((select count(*) from public.participant_recovery where code_hash like '%'||replace(:'code2','-','')||'%')=0
        and (select code_hash from public.participant_recovery where participant_id='11111111-0000-0000-0000-0000000000a1')=encode(sha256(convert_to(replace(:'code2','-',''),'UTF8')),'hex'),'R6 CSDL chỉ giữ bản băm SHA-256, không giữ mã gốc');

set role authenticated; select set_config('request.jwt.claim.sub','99999999-0000-0000-0000-000000000007',false);   -- G
select t.ok((public.recover_with_code(:'code1')->>'error')='invalid_code','R7 mã cũ đã bị thay thế nên không dùng được');
select t.ok((public.recover_with_code(lower(replace(:'code2','-',' ')))->>'public_code')=:'a_pub','R8 mã mới dùng được (gõ thường, dấu cách thay gạch)');
select t.ok((select count(*) from public.activity_events where participant_id='11111111-0000-0000-0000-0000000000a1')>=:a_events,'R9 thiết bị mới thấy toàn bộ sự kiện cũ');
select t.ok((select count(*) from public.survey_responses where wave='pre')=15,'R9b thiết bị mới thấy khảo sát cũ');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,connect_who) values ('99000000-0000-0000-0000-000000000001','connect',4,now(),'friend')$$)='ok','R10 thiết bị mới ghi được sự kiện');
select t.ok((select participant_id from public.activity_events where id='99000000-0000-0000-0000-000000000001')='11111111-0000-0000-0000-0000000000a1','R11 sự kiện từ thiết bị mới thuộc hồ sơ cũ (không tạo hồ sơ mới)');
select t.ok((select count(*) from public.participants)=1,'R12 chỉ thấy một hồ sơ');
select t.ok((public.my_status()->>'devices')::int=2,'R13 my_status: 2 thiết bị');
select t.ok((public.join_class('TEST2345','v1')->>'public_code')=:'a_pub','R14 vào lớp từ thiết bị đã liên kết: nhận hồ sơ cũ, không tạo hồ sơ mới');
select t.ok((public.recover_with_code(:'code2')->>'recovered')::boolean,'R15 khôi phục lặp lại trên máy đã liên kết là idempotent');
reset role;
select t.ok((select count(*) from public.participants where id='99999999-0000-0000-0000-000000000007')=0,'R16 không có hồ sơ mới cho thiết bị G');

set role authenticated; select set_config('request.jwt.claim.sub','ffffffff-0000-0000-0000-000000000006',false);   -- F: người khác, không liên kết
select t.ok((select count(*) from public.survey_responses)=0 and (select count(*) from public.activity_events where participant_id='11111111-0000-0000-0000-0000000000a1')=0,'R17 người không có mã không thấy dữ liệu của A');
reset role;

set role authenticated; select set_config('request.jwt.claim.sub','eeeeeeee-0000-0000-0000-000000000005',false);   -- D đã có hồ sơ riêng
select t.ok((public.recover_with_code(:'code2')->>'error')='already_joined','R18 phiên đã có hồ sơ riêng không bị gộp tự động');
reset role;

-- giới hạn đoán mã: 5 lần sai/giờ cho mỗi phiên
set role authenticated; select set_config('request.jwt.claim.sub','88888888-0000-0000-0000-000000000008',false);   -- H
select public.recover_with_code('AAAA-AAAA-AAA'||g) from generate_series(1,5) g;
select t.ok((public.recover_with_code(:'code2')->>'error')='too_many_attempts','R19 sau 5 lần sai, ngay cả mã đúng cũng bị khoá tạm thời');
reset role;
select t.ok((select count(*) from public.participant_devices where auth_uid='88888888-0000-0000-0000-000000000008')=0,'R20 phiên bị khoá không được liên kết');

-- ===== D: xoá dữ liệu từ thiết bị đã liên kết =====
set role authenticated; select set_config('request.jwt.claim.sub','99999999-0000-0000-0000-000000000007',false);   -- G
select public.delete_my_data();
reset role;
select t.ok((select count(*) from public.participants where id='11111111-0000-0000-0000-0000000000a1')=0
        and (select count(*) from public.activity_events where participant_id='11111111-0000-0000-0000-0000000000a1')=0
        and (select count(*) from public.survey_responses where participant_id='11111111-0000-0000-0000-0000000000a1')=0
        and (select count(*) from public.participant_devices)=0
        and (select count(*) from public.participant_recovery where participant_id='11111111-0000-0000-0000-0000000000a1')=0,'D1 xoá từ thiết bị liên kết: xoá hồ sơ, sự kiện, khảo sát, liên kết, mã');
select t.ok((select count(*) from auth.users where id in ('11111111-0000-0000-0000-0000000000a1','99999999-0000-0000-0000-000000000007'))=0,'D2 xoá luôn các tài khoản ẩn danh của cả hai thiết bị');
select t.ok((select count(*) from public.join_attempts where user_id in ('11111111-0000-0000-0000-0000000000a1','99999999-0000-0000-0000-000000000007'))=0,'D3 không để sót dấu vết thử mã');
select t.ok((select count(*) from public.participants where id='bbbbbbbb-0000-0000-0000-000000000002')=1,'D4 hồ sơ người khác không bị ảnh hưởng');
set role authenticated; select set_config('request.jwt.claim.sub','11111111-0000-0000-0000-0000000000a1',false);
select t.blocked($$insert into public.activity_events(id,event_type,week,occurred_at,connect_who) values (gen_random_uuid(),'connect',4,now(),'friend')$$,'D5 phiên cũ còn token nhưng hồ sơ đã xoá: không ghi được (khoá ngoại)');
reset role;

-- ===== P: quyền hàm =====
set role anon;
select t.blocked($$select public.create_recovery_code()$$,'P1 anon không gọi được create_recovery_code');
select t.blocked($$select public.recover_with_code('AAAA-AAAA-AAAA')$$,'P2 anon không gọi được recover_with_code');
select t.blocked($$select public.current_participant()$$,'P3 anon không gọi được current_participant');
reset role;
select t.ok(not has_function_privilege('authenticated','public.check_event_limits()','execute'),'P4 trigger không gọi trực tiếp được');

-- ===== H: HỢP ĐỒNG client <-> CSDL =====
-- contract_rows.json do tests/logic_test.js sinh ra từ mã client thật (logic.toRow / surveyRows): mọi loại sự kiện và khảo sát phải qua được CHECK/RLS thật.
\set crows `cat tests/contract_rows.json`
create temp table cr(j jsonb); insert into cr values (:'crows'::jsonb); grant select on cr to authenticated;
insert into auth.users(id,is_anonymous) values ('44444444-0000-0000-0000-0000000000c1',true) on conflict do nothing;
set role authenticated; select set_config('request.jwt.claim.sub','44444444-0000-0000-0000-0000000000c1',false);
select public.join_class('TEST2345','v3-contract');
select t.ok(t.state($$insert into public.activity_events(id,event_type,week,occurred_at,emotion,intensity,cause,ai_urge,pause_kind,aid,pause_secs,intensity_after,pause_next,prompt_score,connect_who,scenario_id,choice_idx,choice_rating,mission_code)
  select r.id,r.event_type,r.week,r.occurred_at,r.emotion,r.intensity,r.cause,r.ai_urge,r.pause_kind,r.aid,r.pause_secs,r.intensity_after,r.pause_next,r.prompt_score,r.connect_who,r.scenario_id,r.choice_idx,r.choice_rating,r.mission_code
  from cr, jsonb_populate_recordset(null::public.activity_events, cr.j->'events') r$$)='ok','H1 mọi loại sự kiện do client sinh ra (9 mẫu) đều qua CHECK event_shape và RLS thật');
select t.ok((select count(*) from public.activity_events)=9,'H2 đủ 9 sự kiện được ghi');
select t.ok(t.state($$insert into public.survey_responses(wave,item_code,value,instrument_version)
  select r.wave,r.item_code,r.value,r.instrument_version from cr, jsonb_populate_recordset(null::public.survey_responses, cr.j->'survey') r$$)='ok','H3 15 hàng khảo sát do client sinh ra qua được CHECK và RLS thật');
reset role;
