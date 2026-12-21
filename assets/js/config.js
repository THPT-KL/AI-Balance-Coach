// Cấu hình AI Balance. File này được commit lên GitHub: CHỈ điền Project URL và publishable (anon) key. TUYỆT ĐỐI KHÔNG điền service_role.
// Phiên bản đồng ý đổi khi nội dung thu thập đổi (3.0 thêm tình huống, nhiệm vụ, khảo sát). Học sinh đã tham gia trước đó vẫn giữ hồ sơ cũ.
window.AIB_CONFIG = {
  SUPABASE_URL: "https://wftnktbnymdibcwfuvjm.supabase.co",  // Project URL (công khai)
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_qshVuw3qLkdsltgHooVxfQ_lqT9hbIX",  // khoá publishable (công khai theo thiết kế)
  APPROVED_FOR_STUDENTS: false,  // đổi thành true CHỈ sau khi nhà trường và phụ huynh/người giám hộ đã phê duyệt
  CONSENT_VERSION: "2026-12-v3",
  RETENTION: "",                 // thời gian lưu dữ liệu, do nhà trường/người phụ trách xác nhận
  CONTACT: ""                    // người liên hệ khi muốn xoá hoặc hỏi về dữ liệu
};
