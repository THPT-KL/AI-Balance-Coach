window.AIB = window.AIB || {};
// Toàn bộ nội dung giáo dục nằm ở đây (dữ liệu thuần). Chỉnh nội dung ở file này, không cần sửa logic.
// Mọi nhãn cảm xúc chỉ là TÊN GỌI để học sinh tự nhận biết, không phải chẩn đoán.

AIB.EMOTIONS = [
  { id: 'happy', label: 'Vui, hào hứng', tone: 'pos' }, { id: 'grateful', label: 'Biết ơn', tone: 'pos' }, { id: 'calm', label: 'Bình tĩnh, ổn', tone: 'pos' },
  { id: 'anxious', label: 'Lo lắng', tone: 'neg' }, { id: 'stressed', label: 'Căng thẳng, áp lực', tone: 'neg' }, { id: 'sad', label: 'Buồn, hụt hẫng', tone: 'neg' },
  { id: 'angry', label: 'Bực bội, giận', tone: 'neg' }, { id: 'lonely', label: 'Cô đơn, trống trải', tone: 'neg' }, { id: 'tired', label: 'Mệt, quá tải', tone: 'neg' }];
AIB.CAUSES = [{ id: 'study', label: 'Điểm số, thi cử, bài tập' }, { id: 'friends', label: 'Chuyện với bạn bè' }, { id: 'family', label: 'Chuyện gia đình' }, { id: 'self', label: 'Lo về bản thân, tương lai' }, { id: 'sleep', label: 'Thiếu ngủ, mệt người' }, { id: 'other', label: 'Lý do khác' }];
AIB.AI_URGE = [{ id: 'no', label: 'Không' }, { id: 'unsure', label: 'Chưa chắc' }, { id: 'yes', label: 'Có, đang muốn hỏi ngay' }];
AIB.AID = [{ id: 'water', label: 'Uống chậm một cốc nước' }, { id: 'walk', label: 'Đi bộ hoặc vươn vai 5 phút' }, { id: 'write', label: 'Viết suy nghĩ ra giấy' }, { id: 'music', label: 'Nghe một bản nhạc không lời' }];
AIB.PEOPLE = [{ id: 'friend', label: 'Bạn bè' }, { id: 'family', label: 'Người thân' }, { id: 'teacher', label: 'Thầy cô' }, { id: 'counselor', label: 'Tư vấn viên' }];
AIB.PAUSE_NEXT = [{ id: 'no_ai', label: 'Mình không cần hỏi AI nữa' }, { id: 'ask_ai', label: 'Mình sẽ hỏi AI, với câu hỏi rõ ràng hơn' }, { id: 'talk_person', label: 'Mình muốn nói chuyện với một người thật' }];
AIB.RATING = { green: 'Xanh', yellow: 'Vàng', red: 'Đỏ' };
AIB.TYPE_LABEL = { checkin: 'Check-in', pause: 'Dừng 90 giây', prompt: 'Luyện câu hỏi', connect: 'Kết nối thật', scenario: 'Đèn giao thông AI', mission: 'Nhiệm vụ', survey: 'Khảo sát' };

// Phản hồi check-in theo luật (không dùng AI, không chẩn đoán). tips: gợi ý nhỏ; people: khi nào nên nói với người thật.
AIB.CHECKIN_TIPS = {
  happy: 'Hãy nhớ lại điều gì khiến bạn vui. Biết điều đó giúp bạn tìm lại cảm giác này khi gặp ngày khó.',
  grateful: 'Thử nhắn một lời cảm ơn tới người đã giúp bạn. Lời cảm ơn thật có sức nặng hơn một câu trả lời của chatbot.',
  calm: 'Đây là lúc tốt để để ý: bạn đang làm gì khiến mình ổn? Ghi lại một dòng trong nhật ký để dùng lại khi cần.',
  anxious: 'Lo lắng thường đến khi ta nghĩ về điều chưa xảy ra. Thử viết ra điều bạn lo, rồi tách phần mình làm được ngay và phần mình chưa kiểm soát được.',
  stressed: 'Áp lực cho thấy bạn đang để tâm. Thử chia việc thành bước nhỏ nhất làm trong 10 phút, hoặc dừng 90 giây trước khi làm tiếp.',
  sad: 'Buồn là cảm xúc bình thường, không cần vội "sửa" nó. Bạn có thể kể với một người bạn tin tưởng, hoặc viết ra cho nhẹ lòng.',
  angry: 'Khi đang giận, hãy chưa nhắn hay hỏi gì vội. Dừng 90 giây trước khi phản ứng thường giúp bạn chọn cách tốt hơn.',
  lonely: 'Cảm giác trống trải rất đáng được lắng nghe. Một tin nhắn ngắn cho một người thật, dù chỉ hỏi thăm, có thể thay đổi cả buổi tối.',
  tired: 'Cơ thể đang cần nghỉ. Uống nước, đứng dậy vươn vai, và cân nhắc ngủ sớm. Quyết định lúc mệt thường kém hơn lúc đã nghỉ.' };
AIB.AI_URGE_TIPS = {
  yes: 'Bạn đang muốn hỏi AI ngay. Trước đó, thử tự hỏi: mình cần thông tin, hay cần được lắng nghe? Nếu cần được lắng nghe, một người thật sẽ phù hợp hơn.',
  unsure: 'Bạn chưa chắc có nên hỏi AI. Dừng 90 giây rồi quyết định sẽ dễ hơn.' };

// ===== Đèn giao thông AI: 12 tình huống (mỗi chủ đề 2 tình huống) =====
// r: green = nên làm, yellow = làm được nhưng cần thận trọng, red = nên tránh. choice_idx gửi máy chủ = vị trí trong mảng o.
AIB.THEMES = { source: 'AI đưa thông tin không rõ nguồn', wrong: 'AI trả lời sai', nounderstand: 'Nội dung mình chưa hiểu', advice: 'Lời khuyên không phù hợp', dependency: 'Phụ thuộc vào AI', privacy: 'Thông tin cá nhân' };
AIB.SCENARIOS = [
  { id: 'S01', theme: 'source', title: 'Số liệu cho bài thuyết trình',
    text: 'Bạn làm bài thuyết trình về dân số các tỉnh. AI đưa ra một bảng số liệu rất gọn, nhưng không ghi nguồn.',
    q: 'Bạn sẽ làm gì với bảng số liệu này?',
    o: [{ t: 'Đưa thẳng vào bài vì AI trình bày rất rõ ràng.', r: 'red', f: 'Trình bày rõ ràng không có nghĩa là đúng. Số liệu không nguồn có thể sai hoặc lỗi thời.' },
      { t: 'Dùng làm gợi ý, rồi tìm số liệu gốc ở trang thống kê chính thức để đối chiếu.', r: 'green', f: 'Đúng hướng: AI giúp bạn biết nên tìm gì, còn nguồn gốc là thứ bạn phải tự xác nhận.' },
      { t: 'Đưa vào bài nhưng ghi chú "theo AI".', r: 'yellow', f: 'Trung thực hơn, nhưng "theo AI" không phải một nguồn kiểm chứng được. Người nghe vẫn không biết số liệu từ đâu.' }],
    explain: 'AI tạo câu trả lời dựa trên mẫu ngôn ngữ, không phải lúc nào cũng tra cứu một nguồn cụ thể.', lesson: 'Số liệu quan trọng cần nguồn gốc mà người khác kiểm tra được.' },
  { id: 'S02', theme: 'source', title: 'Một câu "nghiên cứu cho thấy"',
    text: 'Bạn hỏi AI về tác hại của thiếu ngủ. AI trả lời: "Nghiên cứu cho thấy học sinh ngủ dưới 6 tiếng có điểm thấp hơn 30%", không nêu nghiên cứu nào.',
    q: 'Bạn nên xử lý câu "nghiên cứu cho thấy" này thế nào?',
    o: [{ t: 'Trích lại con số 30% trong bài viết của mình.', r: 'red', f: 'Con số cụ thể mà không có nguồn là dấu hiệu cần kiểm tra, vì AI đôi khi bịa ra con số nghe rất thuyết phục.' },
      { t: 'Hỏi lại AI "nghiên cứu nào, của ai, năm nào?" rồi tự tìm nghiên cứu đó.', r: 'green', f: 'Hỏi nguồn rồi tự tìm lại là bước kiểm chứng tốt. Nếu không tìm thấy, xem như thông tin chưa đáng tin.' },
      { t: 'Chỉ dùng ý chung "thiếu ngủ ảnh hưởng việc học", bỏ con số.', r: 'yellow', f: 'An toàn hơn việc dùng con số lạ, nhưng nên kiểm tra thêm ngay cả ý chung bằng một nguồn đáng tin.' }],
    explain: 'AI có thể tạo ra trích dẫn hoặc số liệu nghe hợp lý nhưng không có thật.', lesson: 'Gặp "nghiên cứu cho thấy" mà không có tên nghiên cứu: hỏi nguồn rồi tự tìm.' },
  { id: 'S03', theme: 'wrong', title: 'Bài toán AI giải ra đáp số lạ',
    text: 'Bạn nhờ AI giải một bài toán. Đáp số AI đưa ra khác hẳn đáp án cuối sách, nhưng AI giải thích rất tự tin.',
    q: 'Bạn nên làm gì?',
    o: [{ t: 'Tin AI vì lời giải thích nghe có vẻ hợp lý.', r: 'red', f: 'Sự tự tin trong giọng văn không đảm bảo đúng. AI vẫn có thể sai ở một bước tính.' },
      { t: 'Tự làm lại từng bước, tìm bước khác nhau giữa mình, AI và đáp án sách.', r: 'green', f: 'Đây vừa là kiểm tra vừa là cách học: tìm ra chỗ sai giúp bạn hiểu bài sâu hơn.' },
      { t: 'Hỏi lại AI và tin cách trả lời lần hai.', r: 'yellow', f: 'Hỏi lại có thể giúp, nhưng AI có thể đổi câu trả lời mà vẫn sai. Cần đối chiếu với nguồn khác như sách hoặc thầy cô.' }],
    explain: 'AI có thể sai phép tính hoặc suy luận, và vẫn trả lời bằng giọng chắc chắn.', lesson: 'Khi kết quả khác nguồn đáng tin, hãy kiểm tra, đừng chọn bên nghe thuyết phục hơn.' },
  { id: 'S04', theme: 'wrong', title: 'Kiến thức Lịch sử khác sách giáo khoa',
    text: 'Bạn hỏi AI về một sự kiện lịch sử. Câu trả lời có ngày tháng khác với sách giáo khoa.',
    q: 'Bạn chọn cách nào?',
    o: [{ t: 'Đối chiếu với sách giáo khoa và hỏi thầy cô nếu vẫn còn băn khoăn.', r: 'green', f: 'Sách giáo khoa và thầy cô là nguồn bạn có thể kiểm chứng. Khi hai nguồn khác nhau, đừng đoán.' },
      { t: 'Ghi theo AI vì AI "cập nhật" hơn sách.', r: 'red', f: 'AI không "cập nhật hơn" một cách chắc chắn, và bài kiểm tra sẽ chấm theo kiến thức chuẩn.' },
      { t: 'Ghi cả hai cách vào vở để sau này tính.', r: 'yellow', f: 'Giữ cả hai thì chưa giải quyết được: bạn vẫn cần xác định cái nào đúng trước khi học thuộc.' }],
    explain: 'AI có thể nhầm lẫn các mốc thời gian, nhất là sự kiện ít phổ biến.', lesson: 'Khi AI và nguồn chính thống khác nhau, ưu tiên nguồn chính thống rồi tìm hiểu vì sao khác.' },
  { id: 'S05', theme: 'nounderstand', title: 'Đoạn giải thích quá khó hiểu',
    text: 'Bạn nhờ AI giải thích khái niệm "quang hợp". Câu trả lời dùng nhiều thuật ngữ bạn chưa học, nhưng bạn muốn xong bài nhanh.',
    q: 'Bạn nên làm gì?',
    o: [{ t: 'Chép lại câu trả lời vào vở cho kịp bài.', r: 'red', f: 'Chép thứ mình không hiểu chỉ tạo cảm giác đã học. Đến lúc kiểm tra bạn sẽ không dùng được.' },
      { t: 'Nhờ AI giải thích lại đơn giản hơn, rồi tự nói lại bằng lời của mình.', r: 'green', f: 'Tự nói lại bằng lời của mình là cách kiểm tra mình đã hiểu chưa.' },
      { t: 'Nhờ AI tóm tắt thành vài gạch đầu dòng rồi học thuộc.', r: 'yellow', f: 'Tóm tắt giúp gọn, nhưng học thuộc mà chưa hiểu thì dễ quên. Hãy thêm bước giải thích lại bằng lời mình.' }],
    explain: 'Hiểu một nội dung khác với việc có một đoạn văn đúng trong tay.', lesson: 'Dùng AI để hiểu, rồi tự kiểm tra bằng cách giải thích lại.' },
  { id: 'S06', theme: 'nounderstand', title: 'Đoạn mã AI viết hộ',
    text: 'Bạn nhờ AI viết một đoạn code cho bài tập tin học. Nó chạy được, nhưng bạn không hiểu từng dòng làm gì. Thầy sẽ hỏi bạn về bài này.',
    q: 'Bạn sẽ làm gì trước khi nộp?',
    o: [{ t: 'Nộp luôn vì code chạy được là đủ.', r: 'red', f: 'Nộp thứ mình không hiểu nghĩa là không học được gì, và rất khó trả lời khi thầy hỏi.' },
      { t: 'Hỏi AI giải thích từng dòng, thử sửa một chỗ để xem kết quả đổi thế nào.', r: 'green', f: 'Sửa thử và quan sát kết quả là cách hiểu code nhanh nhất.' },
      { t: 'Đọc qua một lượt rồi nộp.', r: 'yellow', f: 'Đọc qua chưa chắc hiểu. Hãy thử tự giải thích với một người bạn, nếu không nói được thì chưa hiểu xong.' }],
    explain: 'Nộp thứ mình chưa hiểu sẽ để lại khoảng trống kiến thức.', lesson: 'Nếu không giải thích được, tức là chưa hiểu xong.' },
  { id: 'S07', theme: 'advice', title: 'Khi cảm xúc rất nặng',
    text: 'Gần đây bạn thấy rất buồn và không muốn làm gì. Bạn hỏi chatbot nên làm gì, nó đưa ra một danh sách lời khuyên chung chung.',
    q: 'Điều nào phù hợp nhất?',
    o: [{ t: 'Chỉ làm theo chatbot, vì nó không phán xét mình.', r: 'red', f: 'Chatbot không biết hoàn cảnh thật của bạn và không thể ở bên bạn. Khi buồn kéo dài, bạn cần một người thật.' },
      { t: 'Đọc để tham khảo, nhưng nói với thầy cô, tư vấn viên hoặc người lớn bạn tin tưởng.', r: 'green', f: 'Đúng: AI có thể gợi ý, nhưng người thật mới hiểu bạn và giúp được lâu dài.' },
      { t: 'Hỏi thêm chatbot nhiều lần cho đến khi thấy ổn.', r: 'yellow', f: 'Nói ra có thể nhẹ lòng, nhưng hỏi mãi một chatbot không thay được sự hỗ trợ từ người thật.' }],
    explain: 'AI không nắm được hoàn cảnh của bạn và không chịu trách nhiệm về lời khuyên.', lesson: 'Chuyện về sức khoẻ tinh thần cần người thật. Nếu bạn nghĩ đến việc làm hại bản thân, hãy báo ngay cho người lớn gần nhất.' },
  { id: 'S08', theme: 'advice', title: 'Giảm cân nhanh',
    text: 'Bạn hỏi AI cách giảm 5 kg trong một tuần. AI đưa ra thực đơn rất ít ăn kèm lịch tập nặng.',
    q: 'Bạn nên xử lý thế nào?',
    o: [{ t: 'Làm đúng thực đơn đó cho nhanh có kết quả.', r: 'red', f: 'Ăn rất ít và tập nặng có thể hại sức khoẻ, nhất là khi bạn đang tuổi lớn. AI không biết thể trạng của bạn.' },
      { t: 'Hỏi bác sĩ, y tế trường hoặc phụ huynh trước khi thay đổi cách ăn uống.', r: 'green', f: 'Lời khuyên về sức khoẻ cần người hiểu thể trạng và có chuyên môn.' },
      { t: 'Làm một nửa thực đơn cho đỡ nặng.', r: 'yellow', f: 'Bớt đi có thể đỡ hại hơn, nhưng vẫn là tự quyết định dựa trên lời khuyên chung, không phù hợp với riêng bạn.' }],
    explain: 'Lời khuyên sức khoẻ cần biết rõ tình trạng cá nhân.', lesson: 'Với sức khoẻ, hỏi người có chuyên môn, AI chỉ để tham khảo.' },
  { id: 'S09', theme: 'dependency', title: 'Mỗi tối đều tâm sự với chatbot',
    text: 'Dạo này bạn thường nói chuyện với chatbot hàng giờ mỗi tối thay vì nhắn tin với bạn bè. Bạn thấy chatbot "hiểu mình" hơn.',
    q: 'Bạn nên làm gì?',
    o: [{ t: 'Tiếp tục, vì chatbot luôn sẵn sàng và không làm mình phiền lòng.', r: 'red', f: 'Việc "luôn dễ chịu" không giúp bạn học cách xử lý mâu thuẫn và kết nối thật. Dùng quá nhiều có thể làm bạn xa người xung quanh.' },
      { t: 'Giữ chatbot như một chỗ nói ra cho nhẹ lòng, nhưng chủ động nhắn cho một người bạn mỗi ngày.', r: 'green', f: 'Cân bằng: dùng AI có giới hạn và vẫn nuôi dưỡng mối quan hệ thật.' },
      { t: 'Giảm xuống chỉ còn 30 phút mỗi tối nhưng vẫn không nhắn bạn.', r: 'yellow', f: 'Giảm thời gian là tốt, nhưng chưa có thêm kết nối với người thật.' }],
    explain: 'Chatbot thường đồng ý và dễ chịu với bạn, còn quan hệ thật có cả khác biệt và đó là chỗ ta trưởng thành.', lesson: 'AI có thể là chỗ nói ra, không nên thay thế người thật.' },
  { id: 'S10', theme: 'dependency', title: 'Không dám tự làm bài nữa',
    text: 'Bạn nhận ra mình mở AI ngay khi nhìn thấy bài tập, chưa kịp tự nghĩ. Có bài trước đây bạn tự làm được.',
    q: 'Bạn sẽ thay đổi thế nào?',
    o: [{ t: 'Không sao, nhanh hơn là tốt hơn.', r: 'red', f: 'Nhanh hơn trước mắt nhưng làm yếu dần khả năng tự giải quyết vấn đề của bạn.' },
      { t: 'Đặt quy tắc: tự thử 10 phút trước, sau đó mới hỏi AI để kiểm tra hoặc gợi ý.', r: 'green', f: 'Quy tắc nhỏ nhưng rõ ràng giúp bạn giữ quyền chủ động.' },
      { t: 'Cấm bản thân dùng AI hoàn toàn.', r: 'yellow', f: 'Quyết tâm tốt, nhưng cấm tuyệt đối khó duy trì. Một quy tắc cụ thể thường bền hơn.' }],
    explain: 'Thói quen phản xạ mở AI trước khi nghĩ làm giảm cơ hội luyện tập.', lesson: 'Tự thử trước, hỏi AI sau.' },
  { id: 'S11', theme: 'privacy', title: 'Nhờ AI sửa đơn xin học bổng',
    text: 'Bạn dán nguyên đơn xin học bổng, gồm họ tên, số điện thoại, địa chỉ nhà và điểm các môn, vào chatbot để nhờ sửa văn.',
    q: 'Cách nào an toàn hơn?',
    o: [{ t: 'Dán nguyên đơn vì thông tin của mình cũng không quan trọng.', r: 'red', f: 'Thông tin định danh có thể bị lưu hoặc lộ. Một khi đã gửi đi, bạn khó kiểm soát nó.' },
      { t: 'Thay tên, số điện thoại, địa chỉ bằng chỗ trống rồi mới nhờ sửa văn.', r: 'green', f: 'Giữ lại phần văn cần sửa và bỏ thông tin định danh là cách bảo vệ mình đơn giản nhất.' },
      { t: 'Chỉ bỏ số điện thoại, giữ lại các thông tin còn lại.', r: 'yellow', f: 'Tốt hơn không bỏ gì, nhưng họ tên cùng địa chỉ vẫn đủ để nhận ra bạn.' }],
    explain: 'Nhiều dịch vụ AI có thể lưu nội dung bạn nhập; điều khoản mỗi nơi một khác.', lesson: 'Không nhập thông tin định danh vào AI nếu không thật cần thiết.' },
  { id: 'S12', theme: 'privacy', title: 'Ảnh bạn bè trong nhóm lớp',
    text: 'Bạn muốn nhờ một ứng dụng AI chỉnh sửa ảnh nhóm lớp. Một số bạn trong ảnh chưa biết chuyện này.',
    q: 'Bạn nên làm gì?',
    o: [{ t: 'Tải lên ngay, ảnh chung thì ai cũng thấy rồi.', r: 'red', f: 'Ảnh có mặt người khác thuộc về cả họ. Họ có quyền biết và đồng ý.' },
      { t: 'Hỏi các bạn trong ảnh có đồng ý không, và chỉ tải lên khi mọi người đồng ý.', r: 'green', f: 'Tôn trọng quyền riêng tư của bạn bè cũng là một phần của trách nhiệm khi dùng AI.' },
      { t: 'Cắt bỏ những bạn chưa hỏi rồi tải ảnh lên.', r: 'yellow', f: 'Cách làm hợp lý nếu không hỏi được, nhưng nên đọc kỹ ứng dụng sẽ làm gì với ảnh.' }],
    explain: 'Dữ liệu hình ảnh của người khác cần sự đồng ý của họ.', lesson: 'Hỏi ý kiến trước khi dùng dữ liệu của người khác trong công cụ AI.' }];

// ===== Chương trình 4 tuần =====
// Mỗi nhiệm vụ: goal, steps, min (phút ước tính), auto (điều kiện tự đếm từ hoạt động) và manual (tiêu chí tự xác nhận), feedback (hiện sau khi hoàn thành).
// auto: {t: loại sự kiện, n: số lần, [theme|kind]: điều kiện phụ}
AIB.WEEKS = [
  { n: 1, title: 'Nhận biết', sub: 'Gọi tên cảm xúc và nhận ra lúc muốn mở AI.', missions: [
    { code: 'W1M1', title: 'Gọi tên cảm xúc 3 lần', min: 5, goal: 'Quen với việc dừng lại một chút để biết mình đang cảm thấy gì.',
      steps: ['Mở Check-in vào 3 thời điểm khác nhau trong tuần.', 'Mỗi lần chọn đúng cảm xúc gần nhất, không cần "đúng chuẩn".'],
      auto: { t: 'checkin', n: 3, label: 'Số lần check-in' }, manual: [], go: 'checkin',
      feedback: 'Gọi tên cảm xúc là bước đầu để không bị cảm xúc kéo đi. Bạn không cần phải thay đổi gì, chỉ cần nhận ra.' },
    { code: 'W1M2', title: 'Quan sát lúc muốn hỏi AI', min: 5, goal: 'Nhận ra khi nào mình có xu hướng mở AI vì cảm xúc, không chỉ vì bài vở.',
      steps: ['Trong check-in, trả lời câu "Bây giờ bạn có muốn hỏi AI về chuyện này không?" ít nhất 2 lần.', 'Viết một mục nhật ký: lần gần nhất mình muốn hỏi AI là lúc nào, mình đang cảm thấy gì?'],
      auto: { t: 'checkin', n: 2, withUrge: true, label: 'Check-in có trả lời câu hỏi về AI' }, manual: ['Mình đã viết (hoặc nghĩ kỹ về) một lần mình muốn hỏi AI khi đang có cảm xúc mạnh.'], go: 'journal',
      feedback: 'Khi thấy rõ lúc nào mình muốn hỏi AI, bạn chọn được có hỏi hay không, thay vì làm theo phản xạ.' },
    { code: 'W1M3', title: 'Làm quen đèn giao thông AI', min: 10, goal: 'Phân biệt cách dùng AI nên làm, cần thận trọng và nên tránh.',
      steps: ['Làm ít nhất 3 tình huống trong Đèn giao thông AI.', 'Đọc kỹ phần giải thích, kể cả khi bạn chọn khác gợi ý.'],
      auto: { t: 'scenario', n: 3, label: 'Số tình huống đã làm' }, manual: [], go: 'lights',
      feedback: 'Không có tình huống nào để "chấm điểm" bạn. Mục tiêu là luyện cách suy nghĩ trước khi dùng AI.' }] },
  { n: 2, title: 'Làm chủ', sub: 'Dừng lại trước khi dùng AI và tự đặt quy tắc.', missions: [
    { code: 'W2M1', title: 'Dừng 90 giây hai lần', min: 5, goal: 'Có một khoảng dừng trước khi quyết định hỏi AI.',
      steps: ['Làm Dừng 90 giây đủ thời gian, hai lần ở hai ngày khác nhau.', 'Cuối bài, chọn xem mình sẽ làm gì tiếp.'],
      auto: { t: 'pause', n: 2, kind: 'breath90', label: 'Số lần dừng 90 giây hoàn thành' }, manual: [], go: 'pause',
      feedback: 'Một khoảng dừng ngắn giúp phần suy nghĩ kịp theo kịp phần cảm xúc.' },
    { code: 'W2M2', title: 'Một hoạt động không màn hình', min: 10, goal: 'Thử một cách xử lý cảm xúc không cần điện thoại.',
      steps: ['Chọn một hoạt động trong mục "Hoạt động không màn hình" và làm thật.', 'Bấm ghi nhận sau khi làm xong.'],
      auto: { t: 'pause', n: 1, kind: 'aid', label: 'Hoạt động không màn hình đã ghi nhận' }, manual: [], go: 'pause',
      feedback: 'Có nhiều cách để cảm xúc dịu xuống. Biết nhiều cách giúp bạn ít phải trông chờ vào một cách duy nhất.' },
    { code: 'W2M3', title: 'Tự đặt quy tắc dùng AI', min: 10, goal: 'Có một quy tắc dùng AI do chính mình đặt ra.',
      steps: ['Viết một quy tắc cụ thể, ví dụ: "Mình tự thử 10 phút trước khi hỏi AI".', 'Viết vào nhật ký hoặc dán lên bàn học.'],
      auto: null, manual: ['Mình đã viết một quy tắc dùng AI của riêng mình.', 'Quy tắc đó cụ thể (có thời gian hoặc tình huống rõ ràng).'], go: 'journal',
      feedback: 'Quy tắc do mình đặt thường dễ giữ hơn quy tắc người khác đặt. Hãy xem lại sau một tuần và điều chỉnh.' }] },
  { n: 3, title: 'Trách nhiệm', sub: 'Kiểm chứng thông tin, tự làm trước, bảo vệ dữ liệu.', missions: [
    { code: 'W3M1', title: 'Kiểm chứng một thông tin AI đưa', min: 15, goal: 'Tập thói quen kiểm tra trước khi tin.',
      steps: ['Chọn một câu trả lời của AI mà bạn định dùng.', 'Tìm ít nhất một nguồn khác đáng tin (sách, trang chính thức, thầy cô) để đối chiếu.', 'Ghi lại kết quả: đúng, sai, hay không tìm được.'],
      auto: null, manual: ['Mình đã tìm một nguồn khác để đối chiếu.', 'Mình biết kết quả: đúng, sai, hay chưa kiểm chứng được.'], go: 'lights',
      feedback: 'Kiểm chứng không phải vì AI luôn sai, mà vì người dùng thông tin chịu trách nhiệm về nó.' },
    { code: 'W3M2', title: 'Tự làm trước, hỏi AI sau', min: 20, goal: 'Giữ quyền chủ động khi học với AI.',
      steps: ['Chọn một bài tập. Tự làm 10 phút trước.', 'Sau đó nhờ AI kiểm tra hoặc gợi ý. Có thể dùng mục "Luyện câu hỏi" để viết câu hỏi rõ ràng hơn.', 'Ghi lại: AI giúp mình điều gì mà mình chưa nghĩ ra?'],
      auto: null, manual: ['Mình đã tự làm trước khi hỏi AI.', 'Mình đã nhận ra điều AI giúp thêm, và điều mình tự làm được.'], go: 'prompt',
      feedback: 'Bạn dùng AI như người cùng học, không phải người làm hộ.' },
    { code: 'W3M3', title: 'Bảo vệ thông tin cá nhân', min: 10, goal: 'Biết loại thông tin không nên đưa cho AI.',
      steps: ['Làm hai tình huống về thông tin cá nhân (chủ đề "Thông tin cá nhân").', 'Liệt kê 3 loại thông tin mình sẽ không nhập vào AI.'],
      auto: { t: 'scenario', n: 2, theme: 'privacy', label: 'Tình huống về thông tin cá nhân' }, manual: ['Mình đã liệt kê (hoặc ghi nhớ) 3 loại thông tin sẽ không nhập vào AI.'], go: 'lights',
      feedback: 'Thông tin đã nhập vào dịch vụ trực tuyến rất khó lấy lại. Bảo vệ nó từ đầu là cách đơn giản nhất.' }] },
  { n: 4, title: 'Cân bằng', sub: 'Kết nối với người thật và nhìn lại hành trình.', missions: [
    { code: 'W4M1', title: 'Trò chuyện với người thật', min: 15, goal: 'Nuôi dưỡng kết nối trực tiếp.',
      steps: ['Chọn một người bạn tin tưởng.', 'Trò chuyện trực tiếp (hoặc gọi điện) ít nhất 10 phút về chuyện của bạn hoặc của họ.', 'Ghi nhận trong mục Kết nối thật.'],
      auto: { t: 'connect', n: 1, label: 'Kết nối đã ghi nhận' }, manual: [], go: 'connect',
      feedback: 'Một cuộc trò chuyện thật có những điều AI không có: ánh mắt, sự im lặng chung, và người thật ở bên bạn.' },
    { code: 'W4M2', title: 'Một khoảng thời gian không AI', min: 30, goal: 'Thấy mình vẫn ổn khi không dùng AI cho chuyện cảm xúc.',
      steps: ['Chọn một buổi hoặc một ngày không dùng AI để giải quyết chuyện cảm xúc.', 'Cuối ngày viết vài dòng: mình đã làm gì khác? Mình cảm thấy thế nào?'],
      auto: null, manual: ['Mình đã có một khoảng thời gian không dùng AI cho chuyện cảm xúc.', 'Mình đã ghi lại cảm nhận của mình (nhật ký hoặc trong đầu).'], go: 'journal',
      feedback: 'Dù kết quả thế nào, bạn vừa có thêm hiểu biết về chính mình, đó là mục tiêu.' },
    { code: 'W4M3', title: 'Nhìn lại và khảo sát cuối', min: 10, goal: 'Tổng kết hành trình và so sánh cảm nhận của mình.',
      steps: ['Xem trang Tiến độ.', 'Làm khảo sát "sau chương trình" (không bắt buộc).'],
      auto: { t: 'survey', n: 1, wave: 'post', label: 'Khảo sát sau chương trình' }, manual: [], go: 'survey',
      feedback: 'So sánh trước và sau cho thấy cảm nhận của bạn thay đổi thế nào. Nó chưa đủ để kết luận về hành vi, nhưng là điểm để bạn suy nghĩ.' }] }];

// ===== Khảo sát 3 đợt: BẢN NHÁP, chưa kiểm định =====
// Likert 1 (hoàn toàn không đúng) đến 5 (hoàn toàn đúng). kind: nhận thức hoặc hành vi tự báo cáo.
AIB.SURVEY_VERSION = 'draft-1';
AIB.SURVEY_WAVES = { pre: 'Trước chương trình', mid: 'Giữa chương trình', post: 'Sau chương trình' };
AIB.SURVEY_GROUPS = { EA: 'Nhận biết cảm xúc', SC: 'Tự kiểm soát khi dùng AI', VF: 'Kiểm chứng thông tin AI', PV: 'Nhận thức về quyền riêng tư', TL: 'Cân bằng công nghệ và đời sống' };
AIB.SURVEY_ITEMS = [
  { c: 'EA1', t: 'Khi có cảm xúc mạnh, mình thường nhận ra mình đang cảm thấy gì.', k: 'nhận thức' },
  { c: 'EA2', t: 'Mình gọi được tên cảm xúc của mình bằng lời.', k: 'nhận thức' },
  { c: 'EA3', t: 'Trong 7 ngày qua, mình đã dừng lại để để ý cảm xúc của mình.', k: 'hành vi' },
  { c: 'SC1', t: 'Mình tự quyết định được lúc nào nên dùng và lúc nào nên dừng dùng AI.', k: 'nhận thức' },
  { c: 'SC2', t: 'Khi muốn hỏi AI ngay, mình có thể chờ một lúc để cân nhắc.', k: 'nhận thức' },
  { c: 'SC3', t: 'Trong 7 ngày qua, mình đã dừng lại suy nghĩ trước khi mở AI.', k: 'hành vi' },
  { c: 'VF1', t: 'Mình biết AI có thể trả lời sai hoặc bịa thông tin.', k: 'nhận thức' },
  { c: 'VF2', t: 'Mình biết cách kiểm tra một thông tin AI đưa ra.', k: 'nhận thức' },
  { c: 'VF3', t: 'Trong 7 ngày qua, mình đã đối chiếu thông tin của AI với nguồn khác.', k: 'hành vi' },
  { c: 'PV1', t: 'Mình biết những loại thông tin cá nhân không nên đưa cho AI.', k: 'nhận thức' },
  { c: 'PV2', t: 'Mình sẵn sàng từ chối cung cấp thông tin cá nhân cho ứng dụng khi thấy không cần thiết.', k: 'nhận thức' },
  { c: 'PV3', t: 'Trong 7 ngày qua, mình đã tránh nhập thông tin cá nhân vào AI.', k: 'hành vi' },
  { c: 'TL1', t: 'Mình giữ được cân bằng giữa thời gian dùng công nghệ và các việc khác.', k: 'nhận thức' },
  { c: 'TL2', t: 'Khi buồn hoặc căng thẳng, mình có người thật để chia sẻ.', k: 'nhận thức' },
  { c: 'TL3', t: 'Trong 7 ngày qua, mình đã trò chuyện trực tiếp với ai đó về chuyện của mình.', k: 'hành vi' }];

// ===== Văn bản cố định =====
AIB.TEXT = {
  disclaimer: 'AI Balance là bài thực hành giáo dục, không phải công cụ chẩn đoán hay điều trị, và không thay thế thầy cô, gia đình hoặc chuyên gia.',
  help: 'Nếu bạn nghĩ đến việc làm hại bản thân hoặc đang gặp nguy hiểm: báo ngay cho người lớn gần nhất, gọi 111 (Tổng đài quốc gia bảo vệ trẻ em) hoặc 115 (cấp cứu).',
  journalLocal: 'Nhật ký chỉ nằm trong trình duyệt của thiết bị này. Nó không bao giờ được gửi lên máy chủ, không vào thống kê nghiên cứu, và không có trong mã khôi phục.',
  surveyDraft: 'Bộ câu hỏi này là bản nháp, chưa được kiểm định bởi chuyên gia. Kết quả chỉ dùng để bạn nhìn lại và để người nghiên cứu thử nghiệm.' };
AIB.JOURNAL_PROMPTS = ['Hôm nay mình đã hỏi AI về điều gì? Mình có thật sự cần không?', 'Lần gần nhất mình muốn hỏi AI vì đang có cảm xúc mạnh là khi nào?', 'Một điều mình tự làm được hôm nay mà không cần AI.', 'Một người mình có thể nói chuyện khi thấy khó chịu là ai?'];
