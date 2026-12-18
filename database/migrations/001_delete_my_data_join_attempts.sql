-- Giai đoạn 2.1: dự án ĐÃ chạy schema.sql của Giai đoạn 2 cần chạy file này một lần trong SQL Editor.
-- (Dự án mới chạy schema.sql bản hiện tại thì không cần.) Quyền thực thi giữ nguyên khi CREATE OR REPLACE.
create or replace function public.delete_my_data() returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return; end if;
  delete from public.participants where id = v_uid;
  delete from public.join_attempts where user_id = v_uid;
  delete from auth.users where id = v_uid and is_anonymous;
end $$;
