export const overviewMetrics = {
  title: 'Tình hình vận hành',
  display: 'Nội dung tổng quan',
  priority: 'Cần chú ý',
  all: 'Tất cả chỉ số',
  noPriority: 'Hiện chưa ghi nhận cảnh báo từ các chỉ số đã có dữ liệu.',
  shortcuts: 'Lối tắt',
  links: {
    accountCandidates: 'Mời tạo tài khoản',
    congestion: 'Xem hàng đợi duyệt',
    approverConfiguration: 'Xem người duyệt chi'
  },
  asOf: 'Dữ liệu ngày {{date}}',
  calendarRange: '10 ngày làm việc tới · {{from}} – {{to}}',
  atSource: 'Tại nguồn',
  unavailable: 'Chưa khả dụng',
  noSource: 'Chưa có nguồn dữ liệu',
  reasons: {
    FINANCE_FIGURES_NOT_DELIVERED: 'Chưa có dữ liệu tài chính',
    USAGE_DATA_NOT_DELIVERED: 'Chưa có dữ liệu sử dụng',
    NO_DATA_SOURCE: 'Chưa có nguồn dữ liệu'
  },
  missing: 'Chưa có số liệu tổng quan',
  review: 'Xem {{name}}',
  sections: {
    congestion: 'bước duyệt chậm hoặc tồn đọng',
    backgroundJobs: 'tác vụ chạy nền',
    approverConfiguration: 'người duyệt chi',
    superAdminRole: 'tài khoản Quản trị cấp cao',
    departmentsWithoutHead: 'phòng ban chưa có trưởng phòng',
    departmentsWithoutItAdmin: 'phòng ban chưa có IT Admin',
    accountCandidates: 'nhân viên có thể cấp tài khoản',
    personnelNotices: 'thông báo biến động nhân sự',
    workspacesBelowVendorAdminMinimum: 'không gian làm việc thiếu quản trị viên',
    plansBelowVendorAdminMinimum: 'gói phần mềm thiếu quản trị viên'
  },
  groups: {
    organization: 'Phòng ban và nhân sự',
    access: 'Phê duyệt và phân quyền',
    platform: 'Quản trị dịch vụ',
    departures: 'Nhân sự nghỉ việc',
    transfers: 'Điều chuyển phòng ban',
    seatsReturned: 'Suất dùng chung'
  },
  departures: {
    upcoming: 'Sắp nghỉ trong 10 ngày làm việc',
    awaitingRevocation: 'Đang chờ thu hồi quyền',
    revocationOverdue: 'Quá hạn thu hồi quyền',
    closedThisMonth: 'Đã đóng trong tháng',
    itHandoverPending: 'Chờ IT bàn giao',
    mailboxLockPending: 'Chờ khóa hộp thư'
  },
  transfers: {
    inGrace: 'Đang trong thời gian ân hạn',
    graceEndingSoon: 'Sắp hết thời gian ân hạn',
    revoking: 'Đang thu hồi quyền cũ',
    revocationFailed: 'Thu hồi quyền thất bại'
  },
  seatsReturned: {
    thisMonth: 'Thu hồi trong tháng',
    reusedThisMonth: 'Tái sử dụng trong tháng'
  }
}
