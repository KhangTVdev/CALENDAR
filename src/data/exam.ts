export const EXAM_CHECKLIST_ITEMS = [
  { key: 'union', label: 'Là Đảng viên hoặc Đoàn viên (yêu cầu năm 2026)' },
  { key: 'height', label: 'Chiều cao đạt chuẩn (nam thường từ 1,64 m)' },
  { key: 'age', label: 'Độ tuổi: không quá 30 tính đến ngày thi' },
  { key: 'health', label: 'Khám và kiểm tra sức khỏe theo hướng dẫn' },
  { key: 'eyes', label: 'Kiểm tra thị lực (cận ≤ 3D, loạn < 1D)' },
  { key: 'tattoo', label: 'Tự rà soát không có hình xăm' },
  { key: 'documents', label: 'Chuẩn bị hồ sơ, văn bằng và giấy tờ' },
  { key: 'degree', label: 'Bằng đại học chính quy loại khá trở lên (một số ngành có ngoại lệ)' },
  { key: 'glasses', label: 'Nếu đeo kính: qua kính mỗi mắt từ 9/10, tổng từ 19/10' },
  { key: 'register', label: 'Đăng ký sơ tuyển tại Công an xã/phường (2026 mở từ giữa tháng 3)' },
  { key: 'fitness', label: 'Hỏi Công an phường: VB2 có kiểm tra thể lực không' },
] as const;

export const STUDY_RHYTHM_ITEMS = [
  { days: 'T2·4·6', title: 'Toán sáng', time: '06:45–07:10' },
  { days: 'T2', title: 'Zoom Nghị luận', time: '20:00–21:30' },
  { days: 'T4', title: 'Viết bài nghị luận', time: '19:45–20:50' },
  { days: 'T6', title: 'Làm đề Toán bấm giờ', time: '19:45–21:20' },
  { days: 'T7', title: 'Luyện đề tổng hợp', time: '14:00–17:00' },
  { days: 'CN', title: 'Sửa đề, ghi sổ lỗi sai', time: '14:00–16:00' },
  { days: 'CN', title: 'Zoom Toán', time: '20:00–21:30' },
] as const;
