-- AI Balance 4.0 – Hệ thống dữ liệu tập trung toàn trường (migration 003_v4.sql)
-- CHỈ THÊM, không xoá, không sửa bất kỳ bảng cũ nào. Chạy lại nhiều lần an toàn (idempotent).
-- Dùng cho project Supabase đã có 25 bảng của hệ thống cũ (classes, profiles, admin_accounts, ...): KHÔNG đụng vào chúng.
-- Bảng lớp mới tên class_groups (tránh trùng với public.classes cũ). Không dùng pgcrypto: dùng sha256() có sẵn của PostgreSQL.
--
-- Nguyên tắc quyền riêng tư (được kiểm bằng database/tests/v4_test.sql):
--  * Admin/giáo viên KHÔNG đọc bảng trực tiếp: chỉ gọi hàm admin_* trả về dữ liệu hoạt động đã lọc.
--  * Không hàm nào trả về cảm xúc, mức độ, nguyên nhân, lựa chọn, điểm khảo sát của từng cá nhân. Nhật ký không có trong database.
--  * Vai trò chỉ nằm trong bảng user_roles (không đọc từ JWT/metadata do client gửi).
-- Hoàn tác: database/migrations/003_v4_down.sql (chỉ xoá các bảng và hàm do file này tạo).

-- ===== 1. Bảng =====
create table if not exists public.program_weeks (
  week          smallint primary key check (week between 1 and 4),
  title         text not null,
  activity_type text not null check (activity_type in ('checkin','pause','prompt','connect','scenario','mission')),
  target        smallint not null check (target between 1 and 50),
  codes         text not null,
  task          text not null,
  active        boolean not null default true,
  updated_at    timestamptz not null default now()
);

create table if not exists public.class_groups (
  id          uuid primary key default gen_random_uuid(),
  grade       smallint not null check (grade between 6 and 12),
  name        text not null check (char_length(name) between 1 and 40),
  school_year text check (school_year is null or char_length(school_year) <= 20),
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (grade, name)
);

create table if not exists public.roster (               -- danh sách học sinh được phê duyệt; học sinh không đọc được bảng này
  id                 uuid primary key default gen_random_uuid(),
  class_id           uuid not null references public.class_groups(id) on delete restrict,
  student_code       text not null unique check (student_code ~ '^[A-Z0-9._-]{3,20}$'),   -- đã chuẩn hoá chữ HOA; không dùng tên làm định danh
  display_name       text not null check (char_length(display_name) between 1 and 80),
  status             text not null default 'active' check (status in ('active','locked')),
  activation_salt    text,
  activation_hash    text,                                -- sha256(salt || mã); không bao giờ lưu mã gốc
  activation_expires timestamptz,
  user_id            uuid unique references auth.users(id) on delete set null,
  created_by         uuid,
  created_at         timestamptz not null default now(),
  activated_at       timestamptz
);
create index if not exists roster_class_idx on public.roster (class_id);

create table if not exists public.participants (
  id              uuid primary key references auth.users(id) on delete cascade on update cascade,   -- = auth.uid()
  roster_id       uuid not null unique references public.roster(id) on delete cascade,
  consent_version text not null check (char_length(consent_version) between 1 and 40),
  consented_at    timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

create table if not exists public.user_roles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  role       text not null check (role in ('super_admin','admin','teacher')),
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.teacher_classes (
  user_id  uuid not null references auth.users(id) on delete cascade,
  class_id uuid not null references public.class_groups(id) on delete cascade,
  primary key (user_id, class_id)
);

create table if not exists public.activity_events (
  id              uuid primary key,                                  -- do client sinh: chống gửi trùng
  participant_id  uuid not null default auth.uid() references public.participants(id) on delete cascade on update cascade,
  event_type      text not null check (event_type in ('checkin','pause','prompt','connect','scenario','mission')),
  week            smallint not null check (week between 1 and 4),
  occurred_at     timestamptz not null,
  received_at     timestamptz not null default now(),
  emotion         text check (emotion in ('anxious','sad','angry','lonely','tired','calm','happy','grateful','stressed')),
  intensity       smallint check (intensity between 1 and 10),
  cause           text check (cause in ('study','friends','family','self','sleep','other')),
  ai_urge         text check (ai_urge in ('no','unsure','yes')),
  pause_kind      text check (pause_kind in ('breath90','aid')),
  aid             text check (aid in ('water','walk','write','music')),
  pause_secs      smallint check (pause_secs between 0 and 600),
  intensity_after smallint check (intensity_after between 1 and 10),
  pause_next      text check (pause_next in ('no_ai','ask_ai','talk_person')),
  prompt_score    smallint check (prompt_score between 0 and 5),
  connect_who     text check (connect_who in ('friend','family','teacher','counselor')),
  scenario_id     text check (scenario_id ~ '^S[0-9]{2}$'),
  choice_idx      smallint check (choice_idx between 0 and 3),
  choice_rating   text check (choice_rating in ('green','yellow','red')),
  mission_code    text check (mission_code ~ '^W[1-4]M[1-3]$'),
  constraint event_shape check (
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
  )
);
create index if not exists events_participant_time_idx on public.activity_events (participant_id, occurred_at desc);
create index if not exists events_time_idx             on public.activity_events (occurred_at desc);
create index if not exists events_type_idx             on public.activity_events (event_type, occurred_at desc);
create unique index if not exists events_mission_once  on public.activity_events (participant_id, mission_code) where event_type = 'mission';

create table if not exists public.survey_responses (
  participant_id     uuid not null default auth.uid() references public.participants(id) on delete cascade on update cascade,
  wave               text not null check (wave in ('pre','mid','post')),
  item_code          text not null check (item_code ~ '^(EA|SC|VF|PV|TL)[1-3]$'),
  value              smallint not null check (value between 1 and 5),
  instrument_version text not null check (instrument_version ~ '^[a-z0-9._-]{1,20}$'),
  answered_at        timestamptz not null default now(),
  primary key (participant_id, wave, item_code)
);

create table if not exists public.presence (              -- trạng thái trực tuyến ƯỚC TÍNH (heartbeat); hết hạn sau 3 phút
  participant_id uuid primary key references public.participants(id) on delete cascade on update cascade,
  last_seen      timestamptz not null default now(),
  activity       text check (activity in ('home','checkin','pause','lights','prompt','connect','program','journal','progress','survey','settings'))
);

create table if not exists public.admin_audit_logs (
  id         bigint generated always as identity primary key,
  actor      uuid,
  actor_role text,
  action     text not null,
  target     text,
  detail     jsonb,
  at         timestamptz not null default now()
);
create index if not exists audit_at_idx on public.admin_audit_logs (at desc);

create table if not exists public.claim_attempts (       -- giới hạn đoán mã kích hoạt
  id           bigint generated always as identity primary key,
  user_id      uuid,
  student_code text,
  success      boolean not null,
  at           timestamptz not null default now()
);
create index if not exists claim_user_idx on public.claim_attempts (user_id, at desc);
create index if not exists claim_code_idx on public.claim_attempts (student_code, at desc);

-- ===== 2. Hàm nội bộ và kiểm quyền (chạy trong database, không tin client) =====
create or replace function public.has_role(p_roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = any(p_roles))
$$;

-- Lớp mà người gọi được phép xem: admin/super_admin = mọi lớp; giáo viên = lớp được phân công.
create or replace function public.can_see_class(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_role(array['super_admin','admin'])
      or exists (select 1 from public.user_roles u join public.teacher_classes t on t.user_id = u.user_id
                 where u.user_id = (select auth.uid()) and u.role = 'teacher' and t.class_id = p_class)
$$;

-- Hồ sơ học sinh của người đang đăng nhập; trả NULL nếu tài khoản bị tạm khoá (RLS dùng hàm này nên bị khoá là không đọc/ghi được).
create or replace function public.current_participant() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.participants p join public.roster r on r.id = p.roster_id
  where p.id = (select auth.uid()) and r.status = 'active'
$$;

create or replace function public.audit(p_action text, p_target text, p_detail jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.admin_audit_logs(actor, actor_role, action, target, detail)
  select (select auth.uid()), (select role from public.user_roles where user_id = (select auth.uid())), p_action, p_target, p_detail
$$;

create or replace function public.new_activation_code() returns text   -- 10 ký tự, không có I,L,O,0,1; lấy từ gen_random_uuid() (CSPRNG)
language plpgsql set search_path = '' as $$
declare b bytea := decode(replace(gen_random_uuid()::text,'-',''),'hex'); a constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; s text := ''; i int;
begin
  for i in 0..9 loop s := s || substr(a, 1 + (get_byte(b, i) % 31), 1); end loop;
  return s;
end $$;

create or replace function public.hash_code(p_salt text, p_code text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_salt || ':' || upper(regexp_replace(coalesce(p_code,''), '[\s-]', '', 'g')), 'UTF8')), 'hex')
$$;

-- Giới hạn tốc độ ghi sự kiện và kiểm tra giờ
create or replace function public.check_event_limits() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.occurred_at > now() + interval '5 minutes' or new.occurred_at < now() - interval '45 days' then
    raise exception 'invalid_time' using errcode = 'P0001';
  end if;
  if (select count(*) from public.activity_events where participant_id = new.participant_id and received_at > now() - interval '1 minute') >= 20
     or (select count(*) from public.activity_events where participant_id = new.participant_id and received_at > now() - interval '1 day') >= 300 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists activity_events_limits on public.activity_events;
create trigger activity_events_limits before insert on public.activity_events for each row execute function public.check_event_limits();

-- ===== 3. Học sinh: kích hoạt tài khoản, trạng thái, hiện diện, xoá dữ liệu =====
-- Gọi SAU khi học sinh đã đăng ký tài khoản Supabase (email kỹ thuật maHS@...). Trả lỗi bằng JSON để lần thử sai vẫn được ghi.
create or replace function public.claim_roster(p_student_code text, p_activation_code text, p_consent_version text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid()); v_code text := upper(regexp_replace(coalesce(p_student_code,''), '\s', '', 'g'));
  r public.roster; v_old uuid; v_cls text;
begin
  if v_uid is null then return jsonb_build_object('error','not_authenticated'); end if;
  if p_consent_version is null or char_length(p_consent_version) not between 1 and 40 then return jsonb_build_object('error','invalid_consent'); end if;
  if exists (select 1 from public.participants where id = v_uid) then
    return public.my_status();
  end if;
  delete from public.claim_attempts where at < now() - interval '1 day';
  if (select count(*) from public.claim_attempts where user_id = v_uid and not success and at > now() - interval '1 hour') >= 5
     or (select count(*) from public.claim_attempts where student_code = v_code and not success and at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('error','too_many_attempts');
  end if;
  select * into r from public.roster where student_code = v_code for update;
  if not found or r.status <> 'active' or r.activation_hash is null or r.activation_expires < now()
     or r.activation_hash <> public.hash_code(r.activation_salt, p_activation_code) then
    insert into public.claim_attempts(user_id, student_code, success) values (v_uid, v_code, false);
    return jsonb_build_object('error','invalid_code');                 -- cùng một thông báo cho mọi nguyên nhân: không cho dò mã học sinh
  end if;
  select id into v_old from public.participants where roster_id = r.id;
  if v_old is not null then                                             -- cấp lại tài khoản: chuyển hồ sơ và dữ liệu sang tài khoản mới, huỷ tài khoản cũ
    update public.participants set id = v_uid, consent_version = p_consent_version, consented_at = now() where id = v_old;
    delete from auth.users where id = v_old;
  else
    insert into public.participants(id, roster_id, consent_version) values (v_uid, r.id, p_consent_version);
  end if;
  update public.roster set user_id = v_uid, activated_at = now(), activation_hash = null, activation_salt = null, activation_expires = null where id = r.id;
  insert into public.claim_attempts(user_id, student_code, success) values (v_uid, v_code, true);
  return public.my_status();
end $$;

create or replace function public.my_status() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_role text; v jsonb;
begin
  if v_uid is null then return jsonb_build_object('error','not_authenticated'); end if;
  select role into v_role from public.user_roles where user_id = v_uid;
  select jsonb_build_object('kind','student','display_name',r.display_name,'student_code',r.student_code,'class_name',c.name,'grade',c.grade,'status',r.status)
    into v from public.participants p join public.roster r on r.id = p.roster_id join public.class_groups c on c.id = r.class_id where p.id = v_uid;
  if v is not null then return v || jsonb_build_object('role', v_role); end if;
  if v_role is not null then return jsonb_build_object('kind','staff','role',v_role); end if;
  return jsonb_build_object('kind','none');
end $$;

create or replace function public.touch_presence(p_activity text) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := public.current_participant();
begin
  if v is null then return; end if;
  insert into public.presence(participant_id, last_seen, activity) values (v, now(), p_activity)
  on conflict (participant_id) do update set last_seen = now(), activity = excluded.activity
  where public.presence.last_seen < now() - interval '20 seconds';      -- chống gửi dồn
end $$;

-- Quyền xoá dữ liệu: xoá hồ sơ + sự kiện + khảo sát + tài khoản đăng nhập của chính mình. Dòng danh sách lớp được giữ để Admin cấp lại mã nếu cần.
create or replace function public.delete_my_data() returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := (select auth.uid());
begin
  if v is null then return; end if;
  if exists (select 1 from public.user_roles where user_id = v) then return; end if;      -- tài khoản quản trị không tự xoá bằng hàm này
  delete from public.participants where id = v;                  -- cascade: activity_events, survey_responses, presence
  update public.roster set user_id = null, activation_hash = null, activation_salt = null, activation_expires = null where user_id = v;
  delete from public.claim_attempts where user_id = v;
  delete from auth.users where id = v;
end $$;

-- ===== 4. Admin / giáo viên: chỉ qua hàm, chỉ thấy dữ liệu hoạt động =====
-- Mọi hàm admin_* kiểm quyền ở đầu thân hàm; thiếu quyền -> lỗi 42501.
create or replace function public.require_staff(p_roles text[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_role(p_roles) then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

create or replace function public.admin_overview() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jsonb;
begin
  perform public.require_staff(array['super_admin','admin','teacher']);
  with sc as (select r.id, r.class_id, r.user_id from public.roster r where public.can_see_class(r.class_id)),
       ev as (select e.* from public.activity_events e join sc on sc.user_id = e.participant_id)
  select jsonb_build_object(
    'generated_at', now(),
    'roster_total',        (select count(*) from sc),
    'activated',           (select count(*) from sc where user_id is not null),
    'classes_with_activated', (select count(distinct class_id) from sc where user_id is not null),
    'active_7d',           (select count(distinct participant_id) from ev where received_at > now() - interval '7 days'),
    'checkin_done_users',  (select count(distinct participant_id) from ev where event_type = 'checkin'),
    'program_users',       (select count(distinct participant_id) from ev where event_type = 'mission'),
    'missions_done',       (select count(*) from ev where event_type = 'mission'),
    'events_total',        (select count(*) from ev),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', d::date, 'users', coalesce(x.u,0), 'events', coalesce(x.n,0)) order by d)
                       from generate_series(current_date - 13, current_date, interval '1 day') d
                       left join (select occurred_at::date as day, count(distinct participant_id) u, count(*) n from ev
                                  where occurred_at >= current_date - 13 group by 1) x on x.day = d::date), '[]'::jsonb)
  ) into j;
  return j;
end $$;

create or replace function public.admin_students(p_search text default null, p_class uuid default null, p_status text default null,
  p_sort text default 'name', p_dir text default 'asc', p_limit int default 25, p_offset int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jsonb; v_lim int := least(greatest(coalesce(p_limit,25),1),100); v_off int := greatest(coalesce(p_offset,0),0);
        v_q text := nullif(btrim(coalesce(p_search,'')),''); v_desc boolean := lower(coalesce(p_dir,'asc')) = 'desc';
begin
  perform public.require_staff(array['super_admin','admin','teacher']);
  if p_status is not null and p_status not in ('active','locked','pending') then raise exception 'bad_status' using errcode = '22023'; end if;
  with sc as (
    select r.id, r.student_code, r.display_name, r.status, r.user_id, r.class_id, c.name as class_name, c.grade,
           (select count(*) from public.activity_events e where e.participant_id = r.user_id and e.event_type = 'mission') as missions,
           greatest((select max(e.received_at) from public.activity_events e where e.participant_id = r.user_id),
                    (select pr.last_seen from public.presence pr where pr.participant_id = r.user_id)) as last_active
    from public.roster r join public.class_groups c on c.id = r.class_id
    where public.can_see_class(r.class_id)
      and (p_class is null or r.class_id = p_class)
      and (p_status is null or (p_status = 'pending' and r.user_id is null) or (p_status in ('active','locked') and r.status = p_status))
      and (v_q is null or r.display_name ilike '%' || replace(replace(v_q,'%','\%'),'_','\_') || '%' or r.student_code like '%' || upper(replace(replace(v_q,'%','\%'),'_','\_')) || '%')
  ), pg as (
    select * from sc order by
      case when p_sort = 'name'   and not v_desc then display_name end asc,  case when p_sort = 'name'   and v_desc then display_name end desc,
      case when p_sort = 'class'  and not v_desc then class_name end asc,    case when p_sort = 'class'  and v_desc then class_name end desc,
      case when p_sort = 'progress' and not v_desc then missions end asc,    case when p_sort = 'progress' and v_desc then missions end desc,
      case when p_sort = 'last'   and not v_desc then last_active end asc,   case when p_sort = 'last'   and v_desc then last_active end desc,
      display_name, id
    limit v_lim offset v_off)
  select jsonb_build_object('total', (select count(*) from sc),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'student_code', student_code, 'display_name', display_name, 'class', class_name, 'grade', grade,
       'status', status, 'activated', user_id is not null, 'missions_done', missions, 'missions_total', 12, 'last_active', last_active)) from pg), '[]'::jsonb))
  into j;
  return j;
end $$;

create or replace function public.admin_student_profile(p_roster uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.roster; c public.class_groups; j jsonb;
begin
  perform public.require_staff(array['super_admin','admin','teacher']);
  select * into r from public.roster where id = p_roster;
  if not found or not public.can_see_class(r.class_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into c from public.class_groups where id = r.class_id;
  perform public.audit('view_student', r.id::text, null);
  select jsonb_build_object(
    'student_code', r.student_code, 'display_name', r.display_name, 'class', c.name, 'grade', c.grade, 'status', r.status,
    'activated', r.user_id is not null, 'joined_at', r.activated_at,
    'counts', coalesce((select jsonb_object_agg(event_type, n) from (select event_type, count(*) n from public.activity_events where participant_id = r.user_id group by 1) q), '{}'::jsonb),
    'missions_done', coalesce((select jsonb_agg(mission_code order by mission_code) from public.activity_events where participant_id = r.user_id and event_type = 'mission'), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('type', event_type, 'week', week, 'mission', mission_code, 'at', occurred_at) order by occurred_at desc)
                        from (select event_type, week, mission_code, occurred_at from public.activity_events where participant_id = r.user_id order by occurred_at desc limit 50) x), '[]'::jsonb))
  into j;
  return j;
end $$;

create or replace function public.admin_activity(p_from timestamptz default null, p_to timestamptz default null, p_class uuid default null,
  p_type text default null, p_limit int default 50, p_offset int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jsonb; v_lim int := least(greatest(coalesce(p_limit,50),1),200); v_off int := greatest(coalesce(p_offset,0),0);
begin
  perform public.require_staff(array['super_admin','admin','teacher']);
  with sc as (
    select e.id, r.display_name, c.name as class_name, e.event_type, e.week, e.mission_code, e.occurred_at
    from public.activity_events e join public.roster r on r.user_id = e.participant_id join public.class_groups c on c.id = r.class_id
    where public.can_see_class(r.class_id)
      and (p_class is null or r.class_id = p_class) and (p_type is null or e.event_type = p_type)
      and (p_from is null or e.occurred_at >= p_from) and (p_to is null or e.occurred_at < p_to)
  ), pg as (select * from sc order by occurred_at desc, id limit v_lim offset v_off)
  select jsonb_build_object('total', (select count(*) from sc), 'info', 'Chỉ là hoạt động đã được ghi nhận khi hoàn thành.',
    'rows', coalesce((select jsonb_agg(jsonb_build_object('name', display_name, 'class', class_name, 'type', event_type, 'week', week, 'mission', mission_code, 'at', occurred_at, 'status', 'completed') order by occurred_at desc) from pg), '[]'::jsonb))
  into j;
  return j;
end $$;

create or replace function public.admin_class_stats(p_class uuid, p_granularity text default 'day', p_from date default null, p_to date default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jsonb; v_g text := coalesce(p_granularity,'day'); v_from date := coalesce(p_from, current_date - 29); v_to date := coalesce(p_to, current_date);
begin
  perform public.require_staff(array['super_admin','admin','teacher']);
  if v_g not in ('day','week','month') then raise exception 'bad_granularity' using errcode = '22023'; end if;
  if not public.can_see_class(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_to - v_from > 400 then raise exception 'range_too_long' using errcode = '22023'; end if;
  with sc as (select r.user_id from public.roster r where r.class_id = p_class),
       ev as (select e.* from public.activity_events e join sc on sc.user_id = e.participant_id where e.occurred_at::date between v_from and v_to)
  select jsonb_build_object(
    'roster', (select count(*) from public.roster where class_id = p_class),
    'activated', (select count(*) from sc where user_id is not null),
    'checkin_users', (select count(distinct participant_id) from public.activity_events e join sc on sc.user_id = e.participant_id where e.event_type = 'checkin'),
    'missions_done', (select count(*) from public.activity_events e join sc on sc.user_id = e.participant_id where e.event_type = 'mission'),
    'mission_completion_pct', (select round(100.0 * count(*) / nullif(12 * (select count(*) from sc where user_id is not null), 0), 1) from public.activity_events e join sc on sc.user_id = e.participant_id where e.event_type = 'mission'),
    'granularity', v_g,
    'series', coalesce((select jsonb_agg(jsonb_build_object('period', p, 'users', u, 'events', n) order by p)
                        from (select date_trunc(v_g, occurred_at)::date as p, count(distinct participant_id) u, count(*) n from ev group by 1) s), '[]'::jsonb))
  into j;
  return j;
end $$;

-- Phân bố cảm xúc chỉ cho nhóm đủ lớn (>=5 học sinh có check-in) để không suy ra từng em. Admin xem tổng hợp, không bao giờ xem từng người.
create or replace function public.admin_emotion_summary(p_class uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_n int; j jsonb;
begin
  perform public.require_staff(array['super_admin','admin','teacher']);
  if not public.can_see_class(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  select count(distinct e.participant_id) into v_n from public.activity_events e join public.roster r on r.user_id = e.participant_id
    where r.class_id = p_class and e.event_type = 'checkin';
  if v_n < 5 then return jsonb_build_object('suppressed', true, 'min_group', 5); end if;
  select jsonb_build_object('suppressed', false, 'students', v_n, 'by_emotion',
    coalesce(jsonb_object_agg(emotion, n), '{}'::jsonb)) into j
  from (select e.emotion, count(*) n from public.activity_events e join public.roster r on r.user_id = e.participant_id
        where r.class_id = p_class and e.event_type = 'checkin' group by 1) q;
  return j;
end $$;

create or replace function public.admin_presence() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jsonb;
begin
  perform public.require_staff(array['super_admin','admin','teacher']);
  select jsonb_build_object('estimated', true, 'window_seconds', 180, 'info', 'Ước tính từ heartbeat, không phải số liệu chính xác.',
    'rows', coalesce(jsonb_agg(jsonb_build_object('name', r.display_name, 'class', c.name, 'activity', pr.activity, 'last_seen', pr.last_seen) order by pr.last_seen desc), '[]'::jsonb))
  into j
  from public.presence pr join public.roster r on r.user_id = pr.participant_id join public.class_groups c on c.id = r.class_id
  where pr.last_seen > now() - interval '3 minutes' and public.can_see_class(r.class_id);
  return j;
end $$;

-- Nhập danh sách: [{"student_code":"...","display_name":"...","class_name":"10A1","grade":10}]. Trả mã kích hoạt MỘT LẦN (không lưu mã gốc).
create or replace function public.admin_import_roster(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare x jsonb; v_code text; v_cls uuid; v_sal text; v_act text; v_out jsonb := '[]'::jsonb; v_skip jsonb := '[]'::jsonb; v_n int := 0;
begin
  perform public.require_staff(array['super_admin','admin']);
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 500 then raise exception 'bad_rows' using errcode = '22023'; end if;
  for x in select * from jsonb_array_elements(p_rows) loop
    v_code := upper(regexp_replace(coalesce(x->>'student_code',''), '\s', '', 'g'));
    select id into v_cls from public.class_groups where name = btrim(x->>'class_name') and (x->>'grade' is null or grade = (x->>'grade')::smallint) and active limit 1;
    if v_code !~ '^[A-Z0-9._-]{3,20}$' or v_cls is null or char_length(btrim(coalesce(x->>'display_name',''))) not between 1 and 80 then
      v_skip := v_skip || jsonb_build_object('student_code', x->>'student_code', 'reason', 'invalid_row'); continue;
    end if;
    if exists (select 1 from public.roster where student_code = v_code) then
      v_skip := v_skip || jsonb_build_object('student_code', v_code, 'reason', 'duplicate'); continue;
    end if;
    v_sal := replace(gen_random_uuid()::text,'-',''); v_act := public.new_activation_code();
    insert into public.roster(class_id, student_code, display_name, activation_salt, activation_hash, activation_expires, created_by)
      values (v_cls, v_code, btrim(x->>'display_name'), v_sal, public.hash_code(v_sal, v_act), now() + interval '30 days', (select auth.uid()));
    v_out := v_out || jsonb_build_object('student_code', v_code, 'display_name', btrim(x->>'display_name'), 'class', x->>'class_name', 'activation_code', v_act);
    v_n := v_n + 1;
  end loop;
  perform public.audit('import_roster', null, jsonb_build_object('created', v_n, 'skipped', jsonb_array_length(v_skip)));
  return jsonb_build_object('created', v_out, 'skipped', v_skip);
end $$;

create or replace function public.admin_reset_activation(p_roster uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_sal text := replace(gen_random_uuid()::text,'-',''); v_act text := public.new_activation_code(); r public.roster;
begin
  perform public.require_staff(array['super_admin','admin']);
  select * into r from public.roster where id = p_roster;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  update public.roster set activation_salt = v_sal, activation_hash = public.hash_code(v_sal, v_act), activation_expires = now() + interval '7 days' where id = p_roster;
  delete from public.claim_attempts where student_code = r.student_code;
  perform public.audit('reset_activation', p_roster::text, null);
  return jsonb_build_object('student_code', r.student_code, 'activation_code', v_act, 'expires_in_days', 7);
end $$;

create or replace function public.admin_set_status(p_roster uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_staff(array['super_admin','admin']);
  if p_status not in ('active','locked') then raise exception 'bad_status' using errcode = '22023'; end if;
  update public.roster set status = p_status where id = p_roster;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform public.audit('set_status', p_roster::text, jsonb_build_object('status', p_status));
end $$;

create or replace function public.admin_upsert_class(p_grade smallint, p_name text, p_active boolean default true) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform public.require_staff(array['super_admin','admin']);
  insert into public.class_groups(grade, name, active) values (p_grade, btrim(p_name), coalesce(p_active,true))
  on conflict (grade, name) do update set active = excluded.active returning id into v;
  perform public.audit('upsert_class', v::text, jsonb_build_object('name', p_name, 'grade', p_grade, 'active', p_active));
  return v;
end $$;

create or replace function public.admin_list_classes() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_staff(array['super_admin','admin','teacher']);
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'grade', c.grade, 'name', c.name, 'active', c.active) order by c.grade, c.name)
                   from public.class_groups c where public.can_see_class(c.id)), '[]'::jsonb);
end $$;

-- ===== 5. Super Admin: vai trò, phân công giáo viên, nhật ký thao tác =====
create or replace function public.admin_grant_role(p_email text, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform public.require_staff(array['super_admin']);
  if p_role not in ('super_admin','admin','teacher') then raise exception 'bad_role' using errcode = '22023'; end if;
  select id into v from auth.users where lower(email) = lower(btrim(p_email));
  if v is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.participants where id = v) then raise exception 'student_account' using errcode = '22023'; end if;   -- tài khoản học sinh không làm quản trị
  insert into public.user_roles(user_id, role, created_by) values (v, p_role, (select auth.uid()))
  on conflict (user_id) do update set role = excluded.role, created_by = excluded.created_by;
  perform public.audit('grant_role', v::text, jsonb_build_object('role', p_role));
end $$;

create or replace function public.admin_revoke_role(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid; v_role text;
begin
  perform public.require_staff(array['super_admin']);
  select id into v from auth.users where lower(email) = lower(btrim(p_email));
  select role into v_role from public.user_roles where user_id = v;
  if v_role is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if v_role = 'super_admin' and (select count(*) from public.user_roles where role = 'super_admin') <= 1 then raise exception 'last_super_admin' using errcode = '22023'; end if;
  delete from public.user_roles where user_id = v;
  delete from public.teacher_classes where user_id = v;
  perform public.audit('revoke_role', v::text, jsonb_build_object('role', v_role));
end $$;

create or replace function public.admin_assign_teacher(p_email text, p_class uuid, p_on boolean default true) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform public.require_staff(array['super_admin','admin']);
  select u.id into v from auth.users u join public.user_roles r on r.user_id = u.id where lower(u.email) = lower(btrim(p_email)) and r.role = 'teacher';
  if v is null then raise exception 'teacher_not_found' using errcode = 'P0002'; end if;
  if p_on then insert into public.teacher_classes(user_id, class_id) values (v, p_class) on conflict do nothing;
  else delete from public.teacher_classes where user_id = v and class_id = p_class; end if;
  perform public.audit(case when p_on then 'assign_teacher' else 'unassign_teacher' end, v::text, jsonb_build_object('class', p_class));
end $$;

create or replace function public.admin_list_staff() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_staff(array['super_admin']);
  return coalesce((select jsonb_agg(jsonb_build_object('email', u.email, 'role', r.role, 'classes',
            coalesce((select jsonb_agg(t.class_id) from public.teacher_classes t where t.user_id = r.user_id), '[]'::jsonb), 'since', r.created_at) order by r.created_at)
          from public.user_roles r join auth.users u on u.id = r.user_id), '[]'::jsonb);
end $$;

create or replace function public.admin_audit_list(p_limit int default 50, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_staff(array['super_admin']);
  return jsonb_build_object('total', (select count(*) from public.admin_audit_logs),
    'rows', coalesce((select jsonb_agg(to_jsonb(q)) from (select id, actor, actor_role, action, target, detail, at from public.admin_audit_logs
        order by at desc, id desc limit least(greatest(coalesce(p_limit,50),1),200) offset greatest(coalesce(p_offset,0),0)) q), '[]'::jsonb));
end $$;

-- ===== 6. Nội dung chương trình =====
insert into public.program_weeks (week,title,activity_type,target,codes,task) values
 (1,'Nhận biết','checkin',3,'W1M1–W1M3','Gọi tên cảm xúc, nhận ra lúc muốn mở AI và làm quen với đèn giao thông AI.'),
 (2,'Làm chủ','pause',3,'W2M1–W2M3','Dừng lại trước khi dùng AI, thử hoạt động không màn hình và tự đặt quy tắc dùng AI.'),
 (3,'Trách nhiệm','scenario',3,'W3M1–W3M3','Kiểm chứng thông tin, tự làm trước khi hỏi AI và bảo vệ thông tin cá nhân.'),
 (4,'Cân bằng','connect',3,'W4M1–W4M3','Kết nối với người thật, có thời gian không dùng AI và nhìn lại hành trình.')
on conflict (week) do update set title=excluded.title, activity_type=excluded.activity_type, target=excluded.target, codes=excluded.codes, task=excluded.task, updated_at=now();

-- ===== 7. RLS và quyền =====
alter table public.program_weeks    enable row level security;
alter table public.class_groups     enable row level security;
alter table public.roster           enable row level security;
alter table public.participants     enable row level security;
alter table public.user_roles       enable row level security;
alter table public.teacher_classes  enable row level security;
alter table public.activity_events  enable row level security;
alter table public.survey_responses enable row level security;
alter table public.presence         enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.claim_attempts   enable row level security;

drop policy if exists weeks_read   on public.program_weeks;    create policy weeks_read   on public.program_weeks    for select to authenticated using (active);
drop policy if exists part_own     on public.participants;     create policy part_own     on public.participants     for select to authenticated using (id = (select public.current_participant()));
drop policy if exists role_own     on public.user_roles;       create policy role_own     on public.user_roles       for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists events_read  on public.activity_events;  create policy events_read  on public.activity_events  for select to authenticated using (participant_id = (select public.current_participant()));
drop policy if exists events_write on public.activity_events;  create policy events_write on public.activity_events  for insert to authenticated with check (participant_id = (select public.current_participant()));
drop policy if exists survey_read  on public.survey_responses; create policy survey_read  on public.survey_responses for select to authenticated using (participant_id = (select public.current_participant()));
drop policy if exists survey_write on public.survey_responses; create policy survey_write on public.survey_responses for insert to authenticated with check (participant_id = (select public.current_participant()));
-- class_groups, roster, teacher_classes, presence, admin_audit_logs, claim_attempts: KHÔNG có policy nào -> chỉ truy cập qua hàm SECURITY DEFINER.

-- Thu hồi quyền mặc định rộng của Supabase (thêm một lớp bảo vệ bên cạnh RLS)
revoke all on public.program_weeks, public.class_groups, public.roster, public.participants, public.user_roles, public.teacher_classes,
  public.activity_events, public.survey_responses, public.presence, public.admin_audit_logs, public.claim_attempts from anon, authenticated;
grant select on public.program_weeks, public.participants, public.user_roles to authenticated;
grant select, insert on public.activity_events, public.survey_responses to authenticated;

-- Hàm: không ai gọi được trừ khi được cấp; anon không gọi được hàm nào.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('has_role','can_see_class','current_participant','audit','new_activation_code','hash_code','check_event_limits','require_staff',
             'claim_roster','my_status','touch_presence','delete_my_data','admin_overview','admin_students','admin_student_profile','admin_activity','admin_class_stats',
             'admin_emotion_summary','admin_presence','admin_import_roster','admin_reset_activation','admin_set_status','admin_upsert_class','admin_list_classes',
             'admin_grant_role','admin_revoke_role','admin_assign_teacher','admin_list_staff','admin_audit_list')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('has_role','can_see_class','current_participant','claim_roster','my_status','touch_presence','delete_my_data') or f.proname like 'admin\_%' then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
-- has_role/can_see_class/current_participant cần cho RLS và hàm khác chạy với quyền người gọi: giữ EXECUTE cho authenticated (chỉ trả về boolean/uuid của chính người gọi).
-- audit, new_activation_code, hash_code, require_staff chỉ gọi từ trong hàm SECURITY DEFINER (chạy bằng quyền chủ sở hữu), không mở cho client.

insert into public.admin_audit_logs(actor, actor_role, action, target, detail) select null, 'system', 'migration_003_v4', null, null
where not exists (select 1 from public.admin_audit_logs where action = 'migration_003_v4');
