// Cấu hình AI Balance. File này được commit lên GitHub: CHỈ điền Project URL và publishable (anon) key. TUYỆT ĐỐI KHÔNG điền service_role.
window.AIB_CONFIG = {
  SUPABASE_URL: "",              // ví dụ: https://abcdxyz.supabase.co
  SUPABASE_PUBLISHABLE_KEY: "",  // khoá publishable/anon
  APPROVED_FOR_STUDENTS: false,  // đổi thành true CHỈ sau khi nhà trường và phụ huynh/người giám hộ đã phê duyệt
  CONSENT_VERSION: "2026-12-v2-cloud",
  RETENTION: "",                 // thời gian lưu dữ liệu, do nhà trường/người phụ trách xác nhận
  CONTACT: ""                    // người liên hệ khi muốn xoá hoặc hỏi về dữ liệu
};
