-- Nội dung chương trình 4 tuần (an toàn cho môi trường thật). KHÔNG chứa lớp hay học sinh.
insert into public.program_weeks (week,title,activity_type,target,codes,task) values
 (1,'Gọi tên cảm xúc','checkin',3,'TC1–TC4','Trước khi nhắn cho chatbot, hãy check-in để gọi tên cảm xúc và nguyên nhân. Mục tiêu: 3 lần trong tuần.'),
 (2,'Dừng lại trước khi dùng AI','pause',3,'TC5–TC8','Làm Trạm cân bằng 90 giây hoặc một hoạt động không màn hình, rồi mới quyết định có dùng AI không. Mục tiêu: 3 lần.'),
 (3,'Hỏi AI cho rõ','prompt',3,'TC10–TC11','Luyện viết câu hỏi cho AI với Prompt Coach, hướng tới việc giải quyết vấn đề. Mục tiêu: 3 lần.'),
 (4,'Kết nối với người thật','connect',4,'TC9, TC12','Trò chuyện trực tiếp với một người bạn tin tưởng và ghi lại. Mục tiêu: 4 lần.')
on conflict (week) do update set title=excluded.title, activity_type=excluded.activity_type, target=excluded.target, codes=excluded.codes, task=excluded.task, updated_at=now();
