export const overviewMetrics = {
  title: 'Tình hình vận hành',
  asOf: 'Dữ liệu ngày {{date}}',
  calendarRange: 'Khung 10 ngày làm việc tới: {{from}} – {{to}}',
  atSource: 'Xem tại danh sách',
  unavailable: 'Chưa khả dụng',
  noSource: 'Chưa có nguồn dữ liệu',
  missing: 'Chưa có số liệu tổng quan',
  review: 'Xem {{name}}',
  sections: {
    congestion: 'bước phê duyệt chậm hoặc tồn đọng',
    backgroundJobs: 'tác vụ nền',
    approverConfiguration: 'người duyệt chi',
    superAdminRole: 'tình trạng quản trị viên hệ thống',
    departmentsWithoutHead: 'phòng chưa có trưởng phòng',
    departmentsWithoutItAdmin: 'phòng chưa có quản trị viên công nghệ thông tin',
    accountCandidates: 'nhân viên có thể cấp tài khoản',
    personnelNotices: 'thông báo nhân sự',
    workspacesBelowVendorAdminMinimum: 'không gian làm việc thiếu quản trị viên nhà cung cấp',
    plansBelowVendorAdminMinimum: 'gói phần mềm thiếu quản trị viên nhà cung cấp'
  },
  groups: {
    departures: 'Nhân sự nghỉ việc',
    transfers: 'Điều chuyển phòng ban',
    seatsReturned: 'Ghế dùng chung đã thu hồi'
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
