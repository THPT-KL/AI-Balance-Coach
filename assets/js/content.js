window.AIB = window.AIB || {};
AIB.EMOTIONS = [{ id: 'anxious', label: 'Lo lắng, áp lực' }, { id: 'sad', label: 'Buồn, hụt hẫng' }, { id: 'angry', label: 'Bực bội' }, { id: 'lonely', label: 'Cô đơn, trống trải' }, { id: 'tired', label: 'Mệt, quá tải' }, { id: 'calm', label: 'Bình tĩnh, ổn' }];
AIB.CAUSES = [{ id: 'study', label: 'Điểm số, thi cử, bài tập' }, { id: 'friends', label: 'Chuyện với bạn bè' }, { id: 'family', label: 'Chuyện gia đình' }, { id: 'self', label: 'Lo về bản thân, tương lai' }, { id: 'sleep', label: 'Thiếu ngủ, mệt người' }, { id: 'other', label: 'Lý do khác' }];
AIB.AID = [{ id: 'water', label: 'Uống chậm một cốc nước' }, { id: 'walk', label: 'Đi bộ hoặc vươn vai 5 phút' }, { id: 'write', label: 'Viết suy nghĩ ra giấy' }, { id: 'music', label: 'Nghe một bản nhạc không lời' }];
AIB.PEOPLE = [{ id: 'friend', label: 'Bạn bè' }, { id: 'family', label: 'Người thân' }, { id: 'teacher', label: 'Thầy cô' }, { id: 'counselor', label: 'Tư vấn viên' }];
// Nội dung chương trình dạng dữ liệu. Giai đoạn 2 sẽ chuyển vào bảng program_weeks / activities.
AIB.WEEKS = [
    { n: 1, title: 'Gọi tên cảm xúc', codes: 'TC1–TC4', type: 'checkin', target: 3, task: 'Trước khi nhắn cho chatbot, hãy check-in để gọi tên cảm xúc và nguyên nhân. Mục tiêu: 3 lần trong tuần.' },
    { n: 2, title: 'Dừng lại trước khi dùng AI', codes: 'TC5–TC8', type: 'pause', target: 3, task: 'Làm Trạm cân bằng 90 giây hoặc một hoạt động không màn hình, rồi mới quyết định có dùng AI không. Mục tiêu: 3 lần.' },
    { n: 3, title: 'Hỏi AI cho rõ', codes: 'TC10–TC11', type: 'prompt', target: 3, task: 'Luyện viết câu hỏi cho AI với Prompt Coach, hướng tới việc giải quyết vấn đề. Mục tiêu: 3 lần.' },
    { n: 4, title: 'Kết nối với người thật', codes: 'TC9, TC12', type: 'connect', target: 4, task: 'Trò chuyện trực tiếp với một người bạn tin tưởng và ghi lại. Mục tiêu: 4 lần.' }];
AIB.TYPE_LABEL = { checkin: 'Check-in', pause: 'Cân bằng', prompt: 'Luyện prompt', connect: 'Kết nối thật' };
