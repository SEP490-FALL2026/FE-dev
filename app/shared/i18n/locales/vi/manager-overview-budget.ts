export const managerOverviewBudget = {
  title: 'Ngân sách phòng ban',
  description: 'Ngân sách hiện hành của phòng ban bạn quản lý trong năm {{year}}.',
  costCenter: 'Cost Center: {{code}} · {{name}}',
  noDepartment: 'Chưa xác định được phòng ban bạn đang quản lý.',
  noCostCenter: 'Phòng ban chưa được gắn Cost Center. Liên hệ quản trị viên để kiểm tra.',
  unavailable: 'Không có dữ liệu ngân sách phù hợp với Cost Center của phòng ban.',
  noBudget: 'Cost Center của phòng ban chưa có ngân sách hiện hành trong năm này.',
  allocated: 'Ngân sách được duyệt',
  effective: 'Ngân sách hiệu lực',
  adjustment: 'Điều chỉnh đã duyệt (ròng)',
  structure: 'Cơ cấu ngân sách',
  usage: 'Tình hình sử dụng ngân sách',
  base: 'Ngân sách cơ sở',
  reserve: 'Dự phòng',
  spent: 'Đã chi',
  committed: 'Đã cam kết',
  pending: 'Chờ quyết chi',
  pendingYearNote:
    'Từ ngày 01/01, yêu cầu còn chờ duyệt chi từ năm trước được tính vào năm hiện tại theo số của lần kiểm ngân sách cuối; số này có thể thấp hơn chi phí cả năm sau khi định giá lại.',
  runningUncommitted: 'Chi phí đang chạy không cam kết',
  remaining: 'Còn lại, gồm dự phòng',
  notAvailable: 'Chưa có dữ liệu',
  available: 'Ngân sách còn lại',
  lessThan: '< {{percent}}',
  noRatio: 'Chưa có tỷ lệ',
  overBudget: 'Vượt ngân sách',
  usageNote:
    'Tỷ lệ tính trên ngân sách hiệu lực. Phần còn lại đã trừ đã chi, đã cam kết, chờ quyết chi và chi phí đang chạy không cam kết.',
  overBudgetNote:
    'Tổng đã chi, đã cam kết, chờ quyết chi và chi phí đang chạy không cam kết đã vượt ngân sách hiệu lực. Số âm là phần còn thiếu.',
  incomparable: 'Chưa thể hiển thị tỷ lệ vì số liệu thiếu, khác đơn vị tiền tệ hoặc chưa khớp tổng ngân sách.'
} as const
