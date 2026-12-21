-- AI Balance 3.0 – XUẤT DỮ LIỆU NGHIÊN CỨU (CSV)
-- Chỉ người phụ trách nghiên cứu chạy trong Supabase → SQL Editor (đăng nhập bằng tài khoản chủ dự án).
-- KHÔNG đưa khoá service_role vào web hay vào GitHub. Mỗi câu lệnh dưới đây chạy riêng; sau khi chạy bấm "Download CSV" ở bảng kết quả.
--
-- Nguyên tắc dữ liệu:
--  * Chỉ dùng mã tham gia ngẫu nhiên 6 ký tự (public_code) + tên lớp. Không có tên thật, không có auth id, không có nhật ký/ghi chú (các thứ này không bao giờ lên máy chủ).
--  * Chỉ phân tích dữ liệu của người đã đồng ý (mọi dòng trong participants đều đã qua bước đồng ý, ghi phiên bản consent_version).
--  * Lớp quá nhỏ (dưới 5 em) dễ nhận ra từng người: không công bố riêng số liệu theo lớp khi lớp có ít hơn 5 em.
--  * Bộ câu hỏi khảo sát (instrument_version = draft-1) là BẢN NHÁP chưa kiểm định: cần người có chuyên môn xem lại trước khi dùng kết luận.

-- 1) Sự kiện hoạt động, mỗi dòng một sự kiện (dạng "dài", dùng được cho mọi phần mềm phân tích)
select p.public_code as participant, c.name as class_name, e.event_type, e.week, e.occurred_at, e.received_at,
       e.emotion, e.intensity, e.cause, e.ai_urge,
       e.pause_kind, e.aid, e.pause_secs, e.intensity_after, e.pause_next,
       e.prompt_score, e.connect_who,
       e.scenario_id, e.choice_idx, e.choice_rating, e.mission_code
from public.activity_events e
join public.participants p on p.id = e.participant_id
join public.classes c on c.id = p.class_id
order by c.name, p.public_code, e.occurred_at;

-- 2) Khảo sát, dạng "rộng": mỗi dòng một người + một đợt (pre / mid / post), mỗi câu một cột
select p.public_code as participant, c.name as class_name, s.wave, min(s.instrument_version) as instrument_version, min(s.answered_at) as answered_at,
       max(value) filter (where item_code='EA1') as ea1, max(value) filter (where item_code='EA2') as ea2, max(value) filter (where item_code='EA3') as ea3,
       max(value) filter (where item_code='SC1') as sc1, max(value) filter (where item_code='SC2') as sc2, max(value) filter (where item_code='SC3') as sc3,
       max(value) filter (where item_code='VF1') as vf1, max(value) filter (where item_code='VF2') as vf2, max(value) filter (where item_code='VF3') as vf3,
       max(value) filter (where item_code='PV1') as pv1, max(value) filter (where item_code='PV2') as pv2, max(value) filter (where item_code='PV3') as pv3,
       max(value) filter (where item_code='TL1') as tl1, max(value) filter (where item_code='TL2') as tl2, max(value) filter (where item_code='TL3') as tl3
from public.survey_responses s
join public.participants p on p.id = s.participant_id
join public.classes c on c.id = p.class_id
group by p.public_code, c.name, s.wave
order by c.name, p.public_code, s.wave;

-- 3) Điểm trung bình từng nhóm chỉ số theo đợt khảo sát (mỗi nhóm 3 câu; câu *3 là hành vi tự báo cáo, câu *1–*2 là nhận thức)
--    Chỉ gồm người có cả đợt pre và post, để so sánh trước/sau trên cùng một người.
with paired as (
  select participant_id from public.survey_responses where wave in ('pre','post')
  group by participant_id having count(distinct wave) = 2
)
select left(s.item_code,2) as indicator_group,
       case when right(s.item_code,1)='3' then 'hanh_vi_tu_bao_cao' else 'nhan_thuc' end as item_kind,
       s.wave, count(distinct s.participant_id) as n_participants, round(avg(s.value)::numeric, 2) as mean_value
from public.survey_responses s join paired using (participant_id)
where s.wave in ('pre','post')
group by 1, 2, 3 order by 1, 2, 3;

-- 4) Mức độ tham gia theo người (số hoạt động mỗi loại) – dùng để mô tả mức tham gia, KHÔNG phải điểm đánh giá học sinh
select p.public_code as participant, c.name as class_name,
       count(*) filter (where e.event_type='checkin')  as checkins,
       count(*) filter (where e.event_type='pause')    as pauses,
       count(*) filter (where e.event_type='scenario') as scenarios,
       count(*) filter (where e.event_type='mission')  as missions,
       count(*) filter (where e.event_type='connect')  as connects,
       count(*) filter (where e.event_type='prompt')   as prompt_practices
from public.participants p
join public.classes c on c.id = p.class_id
left join public.activity_events e on e.participant_id = p.id
group by p.public_code, c.name
order by c.name, p.public_code;

-- 5) Kiểm tra cỡ lớp trước khi công bố số liệu theo lớp
select c.name as class_name, count(p.id) as n_participants, count(p.id) < 5 as too_small_to_report
from public.classes c left join public.participants p on p.class_id = c.id
group by c.name order by c.name;
