export const financeRequests = {
  all: 'Tất cả',
  back: 'Quay lại',
  none: '—',
  yes: 'Có',
  no: 'Không',
  ui: {
    listSection: 'Yêu cầu đã duyệt chi',
    resultCount: '{{count}} kết quả',
    fromPlaceholder: 'Chọn ngày bắt đầu, ví dụ 01/11/2026',
    toPlaceholder: 'Chọn ngày kết thúc, ví dụ 30/11/2026',
    departmentPlaceholder: 'Chọn phòng ban (gõ tên để tìm)',
    empty: 'Chưa có yêu cầu đã duyệt chi khớp bộ lọc này.'
  },
  title: 'Theo dõi yêu cầu',
  description: 'Xem tiến độ và khoản cam kết của các yêu cầu đã được duyệt chi.',
  software: 'Phần mềm',
  plan: 'Gói',
  department: 'Phòng ban',
  costCenter: 'Trung tâm chi phí',
  requester: 'Người gửi',
  beneficiary: 'Người thụ hưởng',
  termMonths: 'Thời gian dùng (tháng)',
  budgetYear: 'Năm ngân sách',
  submittedAt: 'Ngày gửi',
  reserveUsed: 'Dùng dự phòng',
  stateLabel: 'Trạng thái',
  from: 'Gửi từ ngày',
  to: 'Đến ngày',
  dateRangeInvalid: 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.',
  groupLines: '{{count}} người (yêu cầu nhóm)',
  longTerm: 'Dùng lâu dài',
  oneTime: 'Mua bản quyền vĩnh viễn',
  view: {
    label: 'Tiến độ',
    open: 'Đang xử lý',
    ended: 'Đã kết thúc'
  },
  type: {
    label: 'Loại',
    GRANT: 'Cấp quyền',
    SERVICE_ACCOUNT: 'Tài khoản dịch vụ',
    RENEWAL: 'Gia hạn',
    GROUP_GRANT: 'Cấp quyền theo nhóm'
  },
  state: {
    PENDING: 'Đang chờ',
    WAITING_CONTROLLED: 'Chờ phân công',
    AWAITING_EXECUTION: 'Đã duyệt, chờ cấp quyền',
    AWAITING_IT_ASSESSMENT: 'Chờ IT thẩm định',
    AWAITING_SPEND_SUBMISSION: 'Chờ gửi duyệt chi',
    AWAITING_SPEND_DECISION: 'Chờ duyệt chi',
    AWAITING_REQUESTER_REVISION: 'Chờ người gửi sửa',
    REJECTED: 'Đã từ chối',
    IT_REJECTED: 'IT từ chối',
    EXECUTING: 'Đang cấp quyền',
    COMPLETED: 'Hoàn tất',
    FAILED: 'Thất bại',
    AWAITING_IT_CLOSE: 'Chờ IT đóng',
    WITHDRAWN: 'Đã rút',
    CANCELLED: 'Đã hủy'
  },
  detail: {
    title: 'Yêu cầu',
    summary: 'Tóm tắt',
    info: 'Thông tin yêu cầu',
    pricing: 'Số lượng và chi phí',
    requestQuantity: 'Số lượng người dùng',
    unitPrice: 'Đơn giá trong yêu cầu',
    noUnitPrice: 'Chưa có đơn giá',
    pricePerCycle: {
      MONTHLY: '{{price}} / tháng',
      QUARTERLY: '{{price}} / quý',
      ANNUAL: '{{price}} / năm'
    },
    annualPreTaxCost: 'Chi phí trước thuế năm {{year}}',
    reason: 'Lý do của người gửi',
    term: 'Thời gian dùng',
    months: '{{count}} tháng',
    vendorChargeUntilRenewal: 'Khoản trả nhà cung cấp đến kỳ gia hạn',
    vendorChargeUntilDate: '{{amount}} đến {{until}} ({{mode}})',
    vendorChargeTierStep: '{{seats}} suất mỗi bậc',
    vendorChargeModes: {
      ONE_OFF: 'Trả một lần',
      MONTHLY: 'Theo tháng'
    }
  },
  check: {
    nextYearCeilingRemaining: 'Trần năm sau còn lại sau yêu cầu · {{amount}}',
    nextYearCeilingWarning: 'Phần chi năm {{year}} vượt Trần năm.',
    title: 'Kiểm tra ngân sách',
    none: 'Chưa có kết quả kiểm tra ngân sách.',
    notReviewed: 'Yêu cầu chưa được gửi duyệt chi nên chưa có kết quả kiểm tra ngân sách.',
    outcome: 'Kết quả',
    bindingTotal: 'Số tiền dùng để kiểm tra ngân sách',
    overBy: 'Phần vượt',
    notOver: 'Không vượt',
    nextYear: 'Năm {{year}}: còn {{remaining}}, sau yêu cầu này còn {{after}}.',
    nextYearNoBudget: 'Năm {{year}}: chưa có ngân sách được ban hành nên chưa tính được số tiền còn lại.',
    nextYearUnavailable: 'chưa có số liệu',
    year: 'Năm',
    cost: 'Chi phí',
    effectiveBudget: 'Ngân sách hiệu lực',
    held: 'Cam kết đang giữ',
    remaining: 'Còn lại',
    code: 'Mã kết quả',
    outcomes: {
      WITHIN_BASE: 'Trong ngân sách cơ sở',
      USES_RESERVE: 'Dùng dự phòng',
      BLOCKED: 'Bị chặn'
    },
    reasons: {
      RESERVE_DRAW_OVER_CAP: 'Phần lấy từ dự phòng vượt trần 20%.',
      PRICE_EXPIRED: 'Báo giá đã hết hiệu lực.',
      NO_APPROVED_BUDGET: 'Chưa có ngân sách được duyệt.',
      OVER_RESERVE: 'Chi phí vượt cả ngân sách cơ sở và dự phòng.'
    },
    codes: {
      BUDGET_OK: 'Đủ ngân sách',
      HIGH_VALUE: 'Chi phí cao',
      INSUFFICIENT_BUDGET: 'Không đủ ngân sách',
      NO_ACTIVE_BUDGET: 'Chưa có ngân sách hiệu lực',
      CLOSED_OR_EXPIRED_BUDGET_PERIOD: 'Kỳ ngân sách đã đóng hoặc hết hạn',
      STALE_COST_EVIDENCE: 'Thông tin giá đã hết hiệu lực'
    }
  }
} as const
