-- AI Balance – Giai đoạn 2: schema (chạy trong Supabase SQL Editor, trước policies.sql)
-- Không có cột nào chứa văn bản tự do của học sinh: mọi cột chữ đều bị CHECK giới hạn trong danh sách mã.

create table public.program_weeks (
  week          smallint primary key check (week between 1 and 4),
  title         text not null,
  activity_type text not null check (activity_type in ('checkin','pause','prompt','connect')),
  target        smallint not null check (target between 1 and 50),
  codes         text not null,
  task          text not null,
  active        boolean not null default true,
  updated_at    timestamptz not null default now()
);

create table public.classes (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique check (code ~ '^[A-HJKMNP-Z2-9]{8}$'),  -- 8 ký tự ngẫu nhiên, không có I,L,O,0,1
  name       text not null check (char_length(name) between 1 and 60),
  start_date date,
  status     text not null default 'active' check (status in ('active','closed')),
  created_at timestamptz not null default now()
);

create table public.participants (
  id              uuid primary key references auth.users(id) on delete cascade,  -- = auth.uid() của phiên ẩn danh
  class_id        uuid not null references public.classes(id) on delete restrict,
  public_code     text not null unique check (public_code ~ '^[A-HJKMNP-Z2-9]{6}$'),
  consent_version text not null check (char_length(consent_version) between 1 and 40),
  consented_at    timestamptz not null default now(),
  created_at      timestamptz not null default now()
);
create index participants_class_idx on public.participants (class_id);

create table public.activity_events (
  id             uuid primary key,                                   -- do client sinh: chống gửi trùng
  participant_id uuid not null default auth.uid() references public.participants(id) on delete cascade,
  event_type     text not null check (event_type in ('checkin','pause','prompt','connect')),
  week           smallint not null check (week between 1 and 4),
  occurred_at    timestamptz not null,                               -- giờ ghi nhận trên thiết bị
  received_at    timestamptz not null default now(),                 -- giờ máy chủ nhận
  emotion        text check (emotion in ('anxious','sad','angry','lonely','tired','calm')),
  intensity      smallint check (intensity between 1 and 10),
  cause          text check (cause in ('study','friends','family','self','sleep','other')),
  pause_kind     text check (pause_kind in ('breath90','aid')),
  aid            text check (aid in ('water','walk','write','music')),
  prompt_score   smallint check (prompt_score between 0 and 5),
  connect_who    text check (connect_who in ('friend','family','teacher','counselor')),
  constraint event_shape check (
    (event_type='checkin' and emotion is not null and intensity is not null and cause is not null
       and pause_kind is null and aid is null and prompt_score is null and connect_who is null)
 or (event_type='pause' and emotion is null and intensity is null and cause is null and prompt_score is null and connect_who is null
       and ((pause_kind='breath90' and aid is null) or (pause_kind='aid' and aid is not null)))
 or (event_type='prompt' and prompt_score is not null
       and emotion is null and intensity is null and cause is null and pause_kind is null and aid is null and connect_who is null)
 or (event_type='connect' and connect_who is not null
       and emotion is null and intensity is null and cause is null and pause_kind is null and aid is null and prompt_score is null))
);
create index events_participant_time_idx on public.activity_events (participant_id, occurred_at desc);
create index events_type_week_idx        on public.activity_events (event_type, week);

create table public.join_attempts (          -- chỉ dùng để giới hạn đoán mã lớp
  id           bigint generated always as identity primary key,
  user_id      uuid not null,
  success      boolean not null,
  attempted_at timestamptz not null default now()
);
create index join_attempts_user_idx on public.join_attempts (user_id, attempted_at desc);

-- Kiểm tra thời gian và giới hạn tốc độ khi ghi sự kiện
create function public.check_event_limits() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.occurred_at > now() + interval '5 minutes' or new.occurred_at < now() - interval '45 days' then
    raise exception 'invalid_time' using errcode = 'P0001';
  end if;
  if (select count(*) from public.activity_events where participant_id = new.participant_id
        and received_at > now() - interval '1 minute') >= 20
     or (select count(*) from public.activity_events where participant_id = new.participant_id
        and received_at > now() - interval '1 day') >= 300 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger activity_events_limits before insert on public.activity_events
  for each row execute function public.check_event_limits();

-- Tham gia lớp: kiểm tra mã bằng SECURITY DEFINER, học sinh không bao giờ đọc được bảng classes.
-- Trả lỗi bằng JSON (không raise) để việc ghi nhận lần thử sai không bị rollback.
create function public.join_class(p_code text, p_consent_version text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_p public.participants; v_c public.classes;
  v_norm text; v_pub text; v_alpha constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; i int := 0;
begin
  if v_uid is null then return jsonb_build_object('error','not_authenticated'); end if;
  select * into v_p from public.participants where id = v_uid;
  if found then
    select * into v_c from public.classes where id = v_p.class_id;
    return jsonb_build_object('public_code',v_p.public_code,'class_name',v_c.name,'start_date',v_c.start_date);
  end if;
  if p_consent_version is null or char_length(p_consent_version) not between 1 and 40 then
    return jsonb_build_object('error','invalid_consent');
  end if;
  delete from public.join_attempts where attempted_at < now() - interval '1 day';
  if (select count(*) from public.join_attempts where user_id = v_uid and not success
        and attempted_at > now() - interval '1 hour') >= 5 then
    return jsonb_build_object('error','too_many_attempts');
  end if;
  v_norm := upper(regexp_replace(coalesce(p_code,''), '[\s-]', '', 'g'));
  select * into v_c from public.classes where code = v_norm and status = 'active';
  if not found then
    insert into public.join_attempts(user_id, success) values (v_uid, false);
    return jsonb_build_object('error','invalid_code');
  end if;
  loop
    i := i + 1; exit when i > 20;
    v_pub := (select string_agg(substr(v_alpha, 1 + floor(random()*31)::int, 1), '') from generate_series(1,6));
    begin
      insert into public.participants(id, class_id, public_code, consent_version) values (v_uid, v_c.id, v_pub, p_consent_version);
      insert into public.join_attempts(user_id, success) values (v_uid, true);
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

-- Quyền xoá dữ liệu: xoá hồ sơ + toàn bộ sự kiện của chính mình (và tài khoản ẩn danh).
create function public.delete_my_data() returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return; end if;
  delete from public.participants where id = v_uid;          -- sự kiện bị xoá theo (ON DELETE CASCADE)
  delete from public.join_attempts where user_id = v_uid;     -- không để sót dấu vết của người này
  delete from auth.users where id = v_uid and is_anonymous;
end $$;
