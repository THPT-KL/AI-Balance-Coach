-- AI Balance – Giai đoạn 2: RLS và phân quyền (chạy sau schema.sql)
alter table public.program_weeks   enable row level security;
alter table public.classes         enable row level security;
alter table public.participants    enable row level security;
alter table public.activity_events enable row level security;
alter table public.join_attempts   enable row level security;

-- Gỡ mọi quyền mặc định mà Supabase cấp cho anon/authenticated, rồi cấp lại tối thiểu.
revoke all on public.program_weeks, public.classes, public.participants, public.activity_events, public.join_attempts from anon, authenticated;
grant select on public.program_weeks, public.participants to authenticated;
grant select, insert on public.activity_events to authenticated;   -- không có update/delete

-- classes và join_attempts: bật RLS, không có policy, không có grant => chỉ hàm SECURITY DEFINER truy cập được.
create policy weeks_read   on public.program_weeks   for select to authenticated using (active);
create policy part_own     on public.participants    for select to authenticated using (id = (select auth.uid()));
create policy events_read  on public.activity_events for select to authenticated using (participant_id = (select auth.uid()));
create policy events_write on public.activity_events for insert to authenticated with check (participant_id = (select auth.uid()));

revoke execute on function public.join_class(text,text), public.delete_my_data(), public.check_event_limits() from public, anon, authenticated;
grant  execute on function public.join_class(text,text), public.delete_my_data() to authenticated;
