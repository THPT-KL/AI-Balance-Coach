-- Hoàn tác 003_v4.sql: chỉ xoá bảng và hàm do 003 tạo. KHÔNG đụng 25 bảng cũ của hệ thống trước.
-- CẢNH BÁO: xoá toàn bộ dữ liệu học sinh/danh sách/vai trò của hệ thống 4.0. Hãy xuất dữ liệu trước nếu cần.
drop function if exists public.admin_audit_list(int,int), public.admin_list_staff(), public.admin_assign_teacher(text,uuid,boolean), public.admin_revoke_role(text),
  public.admin_grant_role(text,text), public.admin_list_classes(), public.admin_upsert_class(smallint,text,boolean), public.admin_set_status(uuid,text),
  public.admin_reset_activation(uuid), public.admin_import_roster(jsonb), public.admin_presence(), public.admin_emotion_summary(uuid),
  public.admin_class_stats(uuid,text,date,date), public.admin_activity(timestamptz,timestamptz,uuid,text,int,int), public.admin_student_profile(uuid),
  public.admin_students(text,uuid,text,text,text,int,int), public.admin_overview(), public.require_staff(text[]), public.delete_my_data(),
  public.touch_presence(text), public.my_status(), public.claim_roster(text,text,text) cascade;
drop table if exists public.presence, public.survey_responses, public.activity_events, public.participants, public.teacher_classes, public.user_roles,
  public.roster, public.class_groups, public.claim_attempts, public.admin_audit_logs cascade;
drop function if exists public.check_event_limits(), public.hash_code(text,text), public.new_activation_code(), public.audit(text,text,jsonb),
  public.current_participant(), public.can_see_class(uuid), public.has_role(text[]) cascade;
-- program_weeks được giữ lại (an toàn, chỉ là nội dung chương trình); xoá bằng: drop table public.program_weeks;
