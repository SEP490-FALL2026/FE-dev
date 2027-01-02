export const itTransfers = {
  cancellation: {
    title: 'Yêu cầu còn mở của phòng cũ',
    hint: 'Chỉ đóng phần yêu cầu của người đã chuyển phòng. Ghi rõ lý do và đính kèm bằng chứng nếu đã bắt đầu cấp quyền.',
    closeRequest: 'Đóng yêu cầu do chuyển phòng',
    closeLine: 'Đóng dòng nhân viên do chuyển phòng',
    reason: 'Lý do đóng (bắt buộc)',
    confirm: 'Xác nhận đóng'
  },
  title: 'Điều chuyển phòng ban',
  listTitle: 'Danh sách điều chuyển',
  listCount: '{{count}} điều chuyển',
  hint: 'Hồ sơ tự đóng sau khi thu hồi hết quyền ở phòng cũ.',
  back: 'Về danh sách điều chuyển',
  refresh: 'Làm mới điều chuyển',
  details: 'Xem điều chuyển',
  all: 'Tất cả trạng thái',
  status: 'Trạng thái',
  phase: 'Giai đoạn',
  employeeId: 'Nhân viên',
  employeePlaceholder: 'Chọn nhân viên từ danh bạ phòng ban (không bắt buộc)',
  employeeSelected: 'Đang lọc theo nhân viên đã chọn',
  from: 'Phòng ban cũ',
  to: 'Phòng ban mới',
  effectiveOn: 'Ngày hiệu lực',
  effectiveFrom: 'Hiệu lực từ ngày',
  effectiveTo: 'Hiệu lực đến ngày',
  graceEndsBefore: 'Ân hạn kết thúc trước',
  graceEndsFrom: 'Ân hạn kết thúc từ',
  graceEndsBeforeHint: 'Điều chuyển có ân hạn kết thúc trước ngày này (không tính ngày đó).',
  graceEndsOn: 'Ngày cuối ân hạn',
  graceReminderOn: 'Ngày nhắc',
  graceUntil: 'Ân hạn tới {{date}}',
  commitmentsReleased: 'Đã trả về ngân sách phòng cũ',
  applyFilters: 'Áp dụng bộ lọc',
  closedAt: 'Đã đóng lúc {{at}}',
  cancelledAt: 'Đã hủy lúc {{at}}',
  viewRevocationTask: 'Xem tác vụ thu hồi',
  reopenRevocations: 'Tạo lại tác vụ thu hồi',
  reopenRevocationsHint:
    'Chỉ quản trị viên IT phụ trách phòng tiếp nhận mới có thể tạo lại tác vụ bị lỗi hoặc còn thiếu.',
  accessMethods: {
    K1: 'Tài khoản cá nhân',
    K2: 'Suất sử dụng trong không gian làm việc',
    K3: 'Tài khoản dùng chung',
    K4: 'Khóa bản quyền',
    K5: 'Quyền thủ công'
  },
  closedBySystem: 'Hệ thống đã đóng lúc {{at}}',
  supersededAt: 'Hồ sơ nghỉ việc đã tiếp quản lúc {{at}}; hạn thu hồi của hồ sơ đó áp lên quyền cũ',
  unknown: 'Chưa có dữ liệu',
  oldRights: 'Quyền cũ',
  snapshotOn: 'Ảnh quyền ngày {{date}}',
  noOldRights: 'Không có quyền cũ cần thu hồi.',
  regranted: 'Đã cấp lại trên cùng thuê bao; không thu hồi',
  revocationTask: 'Tác vụ thu hồi: {{status}}',
  values: {
    PENDING: 'Đã lên lịch',
    EFFECTIVE: 'Đã có hiệu lực',
    CANCELLED: 'Đã hủy'
  },
  phases: {
    PENDING: 'Chờ tới ngày',
    IN_GRACE: 'Đang trong ân hạn',
    REVOKING: 'Đang thu hồi quyền cũ',
    CLOSED: 'Đã đóng',
    CANCELLED: 'Đã hủy',
    SUPERSEDED: 'Nghỉ việc đã tiếp quản'
  },
  phaseHints: {
    IN_GRACE: 'Người chuyển giữ quyền cũ tới hết ân hạn và có thể xin lại cùng phần mềm ở phòng mới.',
    REVOKING: 'Một số quyền chưa có tác vụ thu hồi hoặc tác vụ trước đã thất bại.'
  },
  rightStates: {
    HELD: 'Còn giữ',
    REVOKING: 'Đang thu hồi',
    ENDED: 'Đã kết thúc'
  },
  outcomes: {
    REVOKED: 'Đã thu hồi',
    ENDED: 'Đã kết thúc',
    REGRANTED: 'Đã cấp lại',
    TAKEN_OVER: 'Quyền mới đã thay thế'
  },
  taskStates: {
    QUEUED: 'Đang chờ',
    IN_PROGRESS: 'Đang làm',
    RETRY_SCHEDULED: 'Đã hẹn thử lại',
    FAILED: 'Thất bại',
    COMPLETED: 'Hoàn tất',
    CANCELLED: 'Đã hủy',
    CLOSED_FAILED: 'Đã đóng sau lỗi'
  }
} as const
