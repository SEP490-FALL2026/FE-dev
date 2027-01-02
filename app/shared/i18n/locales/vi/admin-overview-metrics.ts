export const overviewMetrics = {
  title: 'Tình hình vận hành',
  asOf: 'Dữ liệu ngày {{date}}',
  calendarRange: 'Trong 10 ngày làm việc tới: {{from}} – {{to}}',
  atSource: 'Xem chi tiết danh sách',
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
    congestion: 'bước phê duyệt chậm hoặc tồn đọng',
    backgroundJobs: 'tác vụ nền',
    approverConfiguration: 'người duyệt chi',
    superAdminRole: 'tình trạng tài khoản Quản trị cấp cao',
    departmentsWithoutHead: 'phòng ban chưa có trưởng phòng',
    departmentsWithoutItAdmin: 'phòng ban chưa có IT Admin phụ trách',
    accountCandidates: 'nhân viên có thể cấp tài khoản',
    personnelNotices: 'thông báo biến động nhân sự',
    workspacesBelowVendorAdminMinimum: 'Workspace thiếu quản trị viên nhà cung cấp',
    plansBelowVendorAdminMinimum: 'gói phần mềm thiếu quản trị viên nhà cung cấp'
  },
  groups: {
    departures: 'Nhân sự nghỉ việc',
    transfers: 'Điều chuyển phòng ban',
    seatsReturned: 'Suất dùng chung đã thu hồi'
  },
  departures: {
    upcoming: 'Sắp nghỉ (10 ngày làm việc tới)',
    awaitingRevocation: 'Đang chờ thu hồi quyền',
    revocationOverdue: 'Quá hạn thu hồi quyền',
    closedThisMonth: 'Đã đóng trong tháng',
    itHandoverPending: 'Chờ bàn giao IT Admin',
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
