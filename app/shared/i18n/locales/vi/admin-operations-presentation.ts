export const operationPresentation = {
  requester: 'Người yêu cầu',
  groups: {
    approvals: 'Yêu cầu và phê duyệt',
    licenses: 'Phần mềm và bản quyền',
    staffing: 'Nhân sự và thu hồi',
    controls: 'Quyền và kiểm toán'
  },
  controlledWaits: 'Bước chờ người phụ trách',
  stepAndReason: 'Bước xử lý và lý do chờ',
  recordCount: '{{count}} bản ghi',
  waitingReason: 'Lý do chờ',
  alertedAt: 'Thời điểm thông báo',
  waitingReasons: {
    NO_SPENDING_APPROVER: 'Chưa có người duyệt chi',
    NO_DEPARTMENT_HEAD: 'Chưa có trưởng phòng',
    SPENDING_APPROVER_IS_PARTY: 'Người duyệt chi có liên quan đến yêu cầu',
    NO_IT_ADMIN_IN_CHARGE: 'Chưa có IT Admin phụ trách'
  },
  configurationHints: {
    CONFIGURE_SPENDING_APPROVER: 'Cấu hình người duyệt chi',
    ASSIGN_DEPARTMENT_HEAD: 'Bổ nhiệm trưởng phòng',
    NAME_IT_ADMIN_IN_CHARGE: 'Chỉ định IT Admin phụ trách'
  },
  createdAt: 'Ngày tạo',
  dueAt: 'Hạn xử lý'
} as const
