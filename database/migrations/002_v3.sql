-- AI Balance 3.0 – nâng cấp CSDL (chạy MỘT lần trong Supabase → SQL Editor, SAU schema.sql + policies.sql).
-- Chỉ THÊM và nới rộng: không xoá bảng, không xoá dữ liệu đang có. Chạy lại nhiều lần vẫn an toàn.
-- Có gì mới:
--   1. Khôi phục danh tính khi đổi máy/mất phiên: mã khôi phục (máy chủ chỉ lưu bản băm) + bảng liên kết thiết bị.
--   2. Sự kiện mới: scenario (đèn giao thông AI), mission (nhiệm vụ), thêm cột cho check-in và Trạm 90 giây.
--   3. Khảo sát trước / giữa / sau chương trình (survey_responses).
--   4. Chương trình 4 tuần: Nhận biết – Làm chủ – Trách nhiệm – Cân bằng.
-- Vẫn KHÔNG có cột văn bản tự do: nhật ký và ghi chú chỉ nằm trên thiết bị của học sinh.

begin;

-- ===== 1. Danh tính: tách "tài khoản ẩn danh của thiết bị" khỏi "hồ sơ tham gia" =====
-- Trước đây participants.id = auth.uid() (khoá ngoại tới auth.users). Mất phiên thì không có đường quay lại hồ sơ cũ.
-- Giờ: hồ sơ giữ nguyên id cũ; thiết bị mới được LIÊN KẾT vào hồ sơ qua participant_devices. Dòng cũ vẫn hợp lệ.
alter table public.participants drop constraint if exists participants_id_fkey;

create table if not exists public.participant_devices (
  auth_uid       uuid primary key,
  participant_id uuid not null references public.participants(id) on delete cascade,
  linked_at      timestamptz not null default now()
);
create index if not exists participant_devices_p_idx on public.participant_devices (participant_id);

create table if not exists public.participant_recovery (
  participant_id uuid primary key references public.participants(id) on delete cascade,
  code_hash      text not null unique,           -- SHA-256 của mã khôi phục; mã gốc không bao giờ được lưu
  created_at     timestamptz not null default now()
);

alter table public.join_attempts add column if not exists kind text not null default 'join' check (kind in ('join','recover'));

-- Hồ sơ của phiên hiện tại: nếu thiết bị đã liên kết thì là hồ sơ được liên kết, nếu không thì chính auth.uid() (như cũ).
create or replace function public.current_participant() returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce((select d.participant_id from public.participant_devices d where d.auth_uid = (select auth.uid())),
                  (select auth.uid()))
$$;

-- ===== 2. Sự kiện: thêm loại và cột (đều có CHECK danh sách trắng, không có văn bản tự do) =====
alter table public.activity_events drop constraint if exists activity_events_event_type_check;
alter table public.activity_events add constraint activity_events_event_type_check
  check (event_type in ('checkin','pause','prompt','connect','scenario','mission'));

alter table public.activity_events drop constraint if exists activity_events_emotion_check;
alter table public.activity_events add constraint activity_events_emotion_check
  check (emotion in ('anxious','sad','angry','lonely','tired','calm','happy','grateful','stressed'));

alter table public.activity_events
  add column if not exists ai_urge         text     check (ai_urge in ('no','unsure','yes')),            -- check-in: lúc này có muốn hỏi AI về chuyện này không
  add column if not exists pause_secs      smallint check (pause_secs between 0 and 600),                -- Trạm 90 giây: số giây thực tế đã hoàn thành
  add column if not exists intensity_after smallint check (intensity_after between 1 and 10),            -- Trạm 90 giây: mức cảm xúc sau khi dừng
  add column if not exists pause_next      text     check (pause_next in ('no_ai','ask_ai','talk_person')), -- câu hỏi suy ngẫm cuối bài
  add column if not exists scenario_id     text     check (scenario_id ~ '^S[0-9]{2}$'),
  add column if not exists choice_idx      smallint check (choice_idx between 0 and 3),
  add column if not exists choice_rating   text     check (choice_rating in ('green','yellow','red')),  -- mức của phương án đã chọn (do nội dung quy định)
  add column if not exists mission_code    text     check (mission_code ~ '^W[1-4]M[1-3]$');

alter table public.activity_events drop constraint if exists event_shape;
alter table public.activity_events add constraint event_shape check (
     (event_type='checkin'  and num_nonnulls(emotion,intensity,cause)=3
        and num_nonnulls(pause_kind,aid,prompt_score,connect_who,scenario_id,choice_idx,choice_rating,mission_code,intensity_after,pause_secs,pause_next)=0)
  or (event_type='pause'    and num_nonnulls(emotion,intensity,cause,ai_urge,prompt_score,connect_who,scenario_id,choice_idx,choice_rating,mission_code)=0
        and ((pause_kind='breath90' and aid is null)
          or (pause_kind='aid' and aid is not null and num_nonnulls(pause_secs,intensity_after,pause_next)=0)))
  or (event_type='prompt'   and prompt_score is not null
        and num_nonnulls(emotion,intensity,cause,ai_urge,pause_kind,aid,connect_who,scenario_id,choice_idx,choice_rating,mission_code,intensity_after,pause_secs,pause_next)=0)
  or (event_type='connect'  and connect_who is not null
        and num_nonnulls(emotion,intensity,cause,ai_urge,pause_kind,aid,prompt_score,scenario_id,choice_idx,choice_rating,mission_code,intensity_after,pause_secs,pause_next)=0)
  or (event_type='scenario' and num_nonnulls(scenario_id,choice_idx,choice_rating)=3
        and num_nonnulls(emotion,intensity,cause,ai_urge,pause_kind,aid,prompt_score,connect_who,mission_code,intensity_after,pause_secs,pause_next)=0)
  or (event_type='mission'  and mission_code is not null
        and num_nonnulls(emotion,intensity,cause,ai_urge,pause_kind,aid,prompt_score,connect_who,scenario_id,choice_idx,choice_rating,intensity_after,pause_secs,pause_next)=0)
);

alter table public.activity_events alter column participant_id set default public.current_participant();

-- Mỗi nhiệm vụ chỉ được ghi hoàn thành một lần cho mỗi hồ sơ.
create unique index if not exists events_mission_once on public.activity_events (participant_id, mission_code) where event_type = 'mission';

-- ===== 3. Khảo sát trước / giữa / sau =====
create table if not exists public.survey_responses (
  participant_id     uuid not null default public.current_participant() references public.participants(id) on delete cascade,
  wave               text not null check (wave in ('pre','mid','post')),
  item_code          text not null check (item_code ~ '^(EA|SC|VF|PV|TL)[1-3]$'),
  value              smallint not null check (value between 1 and 5),
  instrument_version text not null check (instrument_version ~ '^[a-z0-9._-]{1,20}$'),  -- phiên bản bộ câu hỏi (hiện là bản NHÁP chưa kiểm định)
  answered_at        timestamptz not null default now(),
  primary key (participant_id, wave, item_code)
);

-- ===== 4. Chương trình 4 tuần (bản sao phía máy chủ; nội dung chi tiết nằm trong assets/js/content.js) =====
alter table public.program_weeks drop constraint if exists program_weeks_activity_type_check;
alter table public.program_weeks add constraint program_weeks_activity_type_check
  check (activity_type in ('checkin','pause','prompt','connect','scenario','mission'));
insert into public.program_weeks (week,title,activity_type,target,codes,task) values
 (1,'Nhận biết','checkin',3,'W1M1–W1M3','Gọi tên cảm xúc, nhận ra lúc muốn mở AI và làm quen với đèn giao thông AI.'),
 (2,'Làm chủ','pause',3,'W2M1–W2M3','Dừng lại trước khi dùng AI, thử hoạt động không màn hình và tự đặt quy tắc dùng AI.'),
 (3,'Trách nhiệm','scenario',3,'W3M1–W3M3','Kiểm chứng thông tin, tự làm trước khi hỏi AI và bảo vệ thông tin cá nhân.'),
 (4,'Cân bằng','connect',3,'W4M1–W4M3','Kết nối với người thật, có thời gian không dùng AI và nhìn lại hành trình.')
on conflict (week) do update set title=excluded.title, activity_type=excluded.activity_type, target=excluded.target,
  codes=excluded.codes, task=excluded.task, updated_at=now();

-- ===== 5. Hàm xử lý (SECURITY DEFINER) =====
-- Tham gia lớp: như cũ nhưng nhận ra thiết bị đã được liên kết.
create or replace function public.join_class(p_code text, p_consent_version text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_cur uuid := public.current_participant();
  v_p public.participants; v_c public.classes;
  v_norm text; v_pub text; v_alpha constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; i int := 0;
begin
  if v_uid is null then return jsonb_build_object('error','not_authenticated'); end if;
  select * into v_p from public.participants where id = v_cur;
  if found then
    select * into v_c from public.classes where id = v_p.class_id;
    return jsonb_build_object('public_code',v_p.public_code,'class_name',v_c.name,'start_date',v_c.start_date);
  end if;
  if p_consent_version is null or char_length(p_consent_version) not between 1 and 40 then
    return jsonb_build_object('error','invalid_consent');
  end if;
  delete from public.join_attempts where attempted_at < now() - interval '1 day';
  if (select count(*) from public.join_attempts where user_id = v_uid and kind = 'join' and not success
        and attempted_at > now() - interval '1 hour') >= 5 then
    return jsonb_build_object('error','too_many_attempts');
  end if;
  v_norm := upper(regexp_replace(coalesce(p_code,''), '[\s-]', '', 'g'));
  select * into v_c from public.classes where code = v_norm and status = 'active';
  if not found then
    insert into public.join_attempts(user_id, success, kind) values (v_uid, false, 'join');
    return jsonb_build_object('error','invalid_code');
  end if;
  loop
    i := i + 1; exit when i > 20;
    v_pub := (select string_agg(substr(v_alpha, 1 + floor(random()*31)::int, 1), '') from generate_series(1,6));
    begin
      insert into public.participants(id, class_id, public_code, consent_version) values (v_uid, v_c.id, v_pub, p_consent_version);
      insert into public.join_attempts(user_id, success, kind) values (v_uid, true, 'join');
      return jsonb_build_object('public_code',v_pub,'class_name',v_c.name,'start_date',v_c.start_date);
    exception when unique_violation then
      if exists (select 1 from public.participants where id = v_uid) then
        select * into v_p from public.participants where id = v_uid;
        return jsonb_build_object('public_code',v_p.public_code,'class_name',v_c.name,'start_date',v_c.start_date);
      end if;
    end;
  end loop;
  return jsonb_build_object('error','try_again');
end $$;

-- Tạo (hoặc tạo lại) mã khôi phục. Mã chỉ hiện ĐÚNG MỘT LẦN trong kết quả trả về; máy chủ chỉ giữ bản băm.
-- Tạo mã mới làm mã cũ mất hiệu lực (các thiết bị đã liên kết vẫn giữ nguyên).
create or replace function public.create_recovery_code() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_p uuid := public.current_participant();
  v_alpha constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_b bytea; v_code text := ''; v_pos int[] := array[0,1,2,3,4,5,9,10,11,12,13,14];  -- bỏ byte 6 và 8 của UUID v4 (bit cố định)
  i int;
begin
  if auth.uid() is null or not exists (select 1 from public.participants where id = v_p) then
    return jsonb_build_object('error','no_profile');
  end if;
  v_b := decode(replace(gen_random_uuid()::text,'-',''),'hex');       -- gen_random_uuid() dùng nguồn ngẫu nhiên mật mã của PostgreSQL
  for i in 1..12 loop v_code := v_code || substr(v_alpha, 1 + (get_byte(v_b, v_pos[i]) % 31), 1); end loop;
  insert into public.participant_recovery(participant_id, code_hash)
    values (v_p, encode(sha256(convert_to(v_code,'UTF8')),'hex'))
    on conflict (participant_id) do update set code_hash = excluded.code_hash, created_at = now();
  return jsonb_build_object('code', substr(v_code,1,4)||'-'||substr(v_code,5,4)||'-'||substr(v_code,9,4));
end $$;

-- Liên kết thiết bị hiện tại với hồ sơ cũ bằng mã khôi phục.
create or replace function public.recover_with_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_norm text; v_pid uuid; v_p public.participants; v_c public.classes;
begin
  if v_uid is null then return jsonb_build_object('error','not_authenticated'); end if;
  if public.current_participant() <> v_uid then   -- thiết bị này đã liên kết rồi
    select * into v_p from public.participants where id = public.current_participant();
    select * into v_c from public.classes where id = v_p.class_id;
    return jsonb_build_object('public_code',v_p.public_code,'class_name',v_c.name,'start_date',v_c.start_date,'recovered',true);
  end if;
  if exists (select 1 from public.participants where id = v_uid) then
    return jsonb_build_object('error','already_joined');   -- phiên này đã có hồ sơ riêng: không gộp tự động để tránh nhầm dữ liệu
  end if;
  delete from public.join_attempts where attempted_at < now() - interval '1 day';
  if (select count(*) from public.join_attempts where user_id = v_uid and kind = 'recover' and not success
        and attempted_at > now() - interval '1 hour') >= 5 then
    return jsonb_build_object('error','too_many_attempts');
  end if;
  v_norm := upper(regexp_replace(coalesce(p_code,''), '[^A-Za-z0-9]', '', 'g'));
  select participant_id into v_pid from public.participant_recovery
    where char_length(v_norm) = 12 and code_hash = encode(sha256(convert_to(v_norm,'UTF8')),'hex');
  if v_pid is null then
    insert into public.join_attempts(user_id, success, kind) values (v_uid, false, 'recover');
    return jsonb_build_object('error','invalid_code');
  end if;
  insert into public.participant_devices(auth_uid, participant_id) values (v_uid, v_pid) on conflict do nothing;
  insert into public.join_attempts(user_id, success, kind) values (v_uid, true, 'recover');
  select * into v_p from public.participants where id = v_pid;
  select * into v_c from public.classes where id = v_p.class_id;
  return jsonb_build_object('public_code',v_p.public_code,'class_name',v_c.name,'start_date',v_c.start_date,'recovered',true);
end $$;

-- Trạng thái hồ sơ của mình (không lộ mã hay bản băm).
create or replace function public.my_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'has_recovery', exists (select 1 from public.participant_recovery r where r.participant_id = public.current_participant()),
    'devices', 1 + (select count(*) from public.participant_devices d where d.participant_id = public.current_participant()
                    and d.auth_uid <> public.current_participant()))
  where exists (select 1 from public.participants p where p.id = public.current_participant())
$$;

-- Xoá dữ liệu: hồ sơ + sự kiện + khảo sát + liên kết + mọi tài khoản ẩn danh đã liên kết với hồ sơ này.
create or replace function public.delete_my_data() returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_p uuid := public.current_participant(); v_uids uuid[];
begin
  if v_uid is null then return; end if;
  select coalesce(array_agg(x), '{}') into v_uids from (
    select v_uid as x union select v_p union select auth_uid from public.participant_devices where participant_id = v_p) s;
  delete from public.participants where id = v_p;               -- cascade: sự kiện, khảo sát, liên kết thiết bị, mã khôi phục
  delete from public.join_attempts where user_id = any(v_uids);
  delete from auth.users where id = any(v_uids) and is_anonymous;
end $$;

-- ===== 6. Quyền và RLS =====
alter table public.participant_devices  enable row level security;
alter table public.participant_recovery enable row level security;
alter table public.survey_responses     enable row level security;
revoke all on public.participant_devices, public.participant_recovery, public.survey_responses from anon, authenticated;
grant select, insert on public.survey_responses to authenticated;      -- không update/delete: kết quả khảo sát không bị sửa sau khi gửi

drop policy if exists part_own     on public.participants;
drop policy if exists events_read  on public.activity_events;
drop policy if exists events_write on public.activity_events;
drop policy if exists survey_read  on public.survey_responses;
drop policy if exists survey_write on public.survey_responses;
create policy part_own     on public.participants    for select to authenticated using (id = (select public.current_participant()));
create policy events_read  on public.activity_events for select to authenticated using (participant_id = (select public.current_participant()));
create policy events_write on public.activity_events for insert to authenticated with check (participant_id = (select public.current_participant()));
create policy survey_read  on public.survey_responses for select to authenticated using (participant_id = (select public.current_participant()));
create policy survey_write on public.survey_responses for insert to authenticated with check (participant_id = (select public.current_participant()));

revoke execute on function public.current_participant(), public.create_recovery_code(), public.recover_with_code(text),
  public.my_status(), public.join_class(text,text), public.delete_my_data() from public, anon, authenticated;
grant  execute on function public.current_participant(), public.create_recovery_code(), public.recover_with_code(text),
  public.my_status(), public.join_class(text,text), public.delete_my_data() to authenticated;

commit;
