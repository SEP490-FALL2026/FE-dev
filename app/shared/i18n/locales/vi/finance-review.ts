import type { financeReview as en } from '../en/finance-review'

type Shape<T> = { -readonly [K in keyof T]: T[K] extends string ? string : Shape<T[K]> }

export const financeReview: Shape<typeof en> = {
  year: 'Năm',
  month: 'Tháng',
  monthName: 'Tháng {{month}}',
  state: 'Trạng thái',
  reason: 'Lý do',
  note: 'Ghi chú',
  amount: 'Số tiền',
  none: 'Không có',
  back: 'Về danh sách',
  allStates: 'Mọi trạng thái',
  allCostCenters: 'Mọi trung tâm chi phí',
  costCenter: 'Trung tâm chi phí',
  noCostCenter: 'Chưa phân bổ trung tâm chi phí',
  yearInvalid: 'Nhập năm từ 2000 đến 2100.',
  periods: {
    priorYearReleased: 'Commitment năm trước đã giải phóng',
    title: 'Rà soát ngân sách',
    description:
      'Chốt tháng đã kết thúc, đọc số liệu từng trung tâm chi phí (chấm màu đánh dấu những trung tâm chi phí cần để mắt) và ký kỳ.',
    close: 'Chốt tháng',
    closeTitle: 'Chốt tháng',
    closeHint:
      'Chỉ chốt được tháng đã kết thúc, và mỗi tháng chốt một lần. Chốt sẽ tính lại suất-tháng rồi chụp số liệu mọi trung tâm chi phí có ngân sách. Tháng 3, 6, 9 mở rà soát quý.',
    closeSubmit: 'Chốt tháng',
    monthNotEnded: 'Tháng này chưa kết thúc. Chốt được từ ngày 1 của tháng sau.',
    period: 'Kỳ',
    periodLabel: '{{month}}/{{year}}',
    kind: { MONTH: 'Tháng', QUARTER: 'Quý' },
    state: {
      SNAPSHOT: 'Đã chụp số liệu',
      AWAITING_EXPLANATIONS: 'Chờ giải trình',
      SIGNED: 'Đã ký'
    },
    closedBy: 'Người chốt',
    closedByAt: '{{name}} · {{date}}',
    signedBy: 'Người ký',
    notSigned: 'Chưa ký',
    dueOn: 'Hạn giải trình',
    spent: 'Thực chi công ty',
    detailTitle: 'Rà soát {{month}}/{{year}}',
    sign: 'Ký kỳ',
    signTitle: 'Ký kỳ rà soát',
    signHintMonth: 'Ký là xác nhận số liệu đã chụp. Sau khi ký, kỳ không đổi nữa.',
    signHintQuarter:
      'Ký là xác nhận số liệu đã chụp. Ký được cả khi trưởng phòng chưa trả lời: các dòng đó ghi là "chưa giải trình khi Tài chính ký". Sau khi ký, kỳ không đổi nữa.',
    signSubmit: 'Ký',
    signNote: 'Ghi chú khi ký',
    signed: 'Đã ký bởi {{name}} lúc {{date}}',
    unexplainedWarning: '{{count}} trung tâm chi phí còn chờ giải trình. Ký sẽ ghi các dòng đó là chưa giải trình.',
    unexplainedWarningMore:
      'Ít nhất {{count}} trung tâm chi phí còn chờ giải trình (còn dòng ở các trang sau). Ký sẽ ghi các dòng đó là chưa giải trình.',
    sharedPoolUnallocated: 'Chưa phân bổ — kho dùng chung',
    sharedPoolReserve: 'Dự phòng kho dùng chung',
    overReserve: 'Dòng kho dùng chung vượt dự phòng.',
    annualCeiling: 'Trần năm',
    lines: 'Trung tâm chi phí',
    noLines: 'Kỳ này không có dòng nào.',
    changedBanner:
      'Có hóa đơn tới sau khi chụp. Số bên dưới là số lúc chốt; mục "Thay đổi sau ảnh chụp" cho thấy phần đã nhích từ đó.',
    awaitingBanner:
      'Trưởng phòng giải trình các dòng vàng, đỏ và dưới mức trước {{date}}. Trả lời muộn vẫn được nhận cho tới khi bạn ký.',
    lightLabel: 'Đèn {{name}}: {{meaning}}',
    lightNames: { GREEN: 'xanh', YELLOW: 'vàng', RED: 'đỏ', UNDER: 'dưới mức' },
    lightMeanings: {
      GREEN: 'không thuộc các trường hợp còn lại',
      YELLOW: 'dự kiến cuối năm vượt cơ sở, hoặc tốc độ chi vượt 110 % lịch',
      RED: 'dự kiến cuối năm vượt cơ sở cộng dự phòng',
      UNDER: 'từ tháng 6, dự kiến cuối năm dưới 70 % cơ sở'
    },
    base: 'Cơ sở hiệu lực',
    reserve: 'Dự phòng',
    spentCol: 'Thực chi lũy kế',
    spentAfterMonth: 'Đã ghi cho các tháng sau',
    committed: 'Cam kết còn giữ',
    pendingSpend: 'Chờ duyệt chi',
    remaining: 'Còn lại',
    forecast: 'Dự kiến cuối năm',
    pace: 'Tốc độ chi',
    paceValue: '{{percent}} % lịch',
    priceIncrease: 'Tăng giá đã biết',
    variance: 'Chi phí thực so với giá cam kết',
    changedAfterSnapshot: 'Thay đổi sau ảnh chụp',
    explanation: 'Giải trình của trưởng phòng',
    cause: 'Nguyên nhân',
    persistenceLabel: 'Kéo dài bao lâu',
    persistence: { ONE_OFF: 'Một lần', ONGOING: 'Kéo dài' },
    action: 'Hành động',
    knownNeeds: 'Nhu cầu đã biết tới cuối năm',
    explainedBy: 'Ghi bởi {{name}} lúc {{date}}',
    waitingHead: 'Đang chờ trưởng phòng giải trình.',
    noHeadNote: 'Phòng chưa có trưởng phòng lúc mở quý: không ai bị hỏi và không chặn ký.',
    unexplainedNote: 'Tài chính đã ký khi trưởng phòng chưa trả lời.',
    explanationStatus: {
      NOT_REQUIRED: 'Không cần giải trình',
      PENDING: 'Chờ giải trình',
      EXPLAINED: 'Đã giải trình',
      UNEXPLAINED: 'Chưa giải trình khi Tài chính ký',
      NO_HEAD: 'Phòng chưa có trưởng phòng'
    }
  },
  seats: {
    title: 'Chi phí theo suất',
    description: 'Xem chi phí theo người giữ suất và chi phí kho dùng chung từng tháng.',
    chooseMonth: 'Chọn năm và tháng để xem suất-tháng.',
    empty: 'Không có dữ liệu chi phí phù hợp với tháng và bộ lọc đã chọn.',
    noHolderCharges: 'Không có chi phí theo người giữ phù hợp với bộ lọc.',
    seatDetail: 'Chi tiết chi phí theo suất',
    poolDetail: 'Chi tiết chi phí kho dùng chung',
    poolBreakdown: 'Các khoản chi phí kho dùng chung',
    subscription: 'Thuê bao',
    allSubscriptions: 'Mọi thuê bao',
    employee: 'Người giữ',
    employeeCode: 'Mã nhân viên',
    department: 'Phòng',
    days: 'Số ngày giữ',
    monthlyPrice: 'Giá một tháng',
    appliedToCommitment: 'Đã trừ vào cam kết',
    poolTitle: 'Dòng kho dùng chung',
    poolHint:
      'Đã trả = đã phân cho các phòng + chưa phân bổ. Phần rơi vào phòng chưa có trung tâm chi phí đã nằm trong "Đã phân cho các phòng".',
    paid: 'Đã trả',
    paidUnknown: 'Chưa biết số suất hoặc giá',
    invoiced: 'Hóa đơn',
    allocated: 'Đã phân cho các phòng',
    allocatedShort: 'Đã phân bổ',
    unallocated: 'Chưa phân bổ — kho dùng chung',
    unallocatedShort: 'Chưa phân bổ',
    withoutCostCenter: 'Trong đó chưa có trung tâm chi phí',
    idleByLabel: {
      missedAdjustment: 'Lỡ nhịp điều chỉnh',
      reducible: 'Có thể giảm',
      lockedUntil: 'Khóa đến kỳ gia hạn'
    },
    poolFlags: {
      NO_PRICE: 'Thiếu đơn giá tháng',
      NO_QUANTITY: 'Thiếu số suất đã mua'
    }
  },
  adjustments: {
    verificationRequired: 'Cần kiểm tra danh sách điều chỉnh',
    title: 'Điều chỉnh ngân sách',
    detailTitle: 'Chi tiết điều chỉnh ngân sách',
    description:
      'Đề nghị Người duyệt chi bổ sung, chuyển, trả lại hoặc giảm ngân sách trong năm. Chỉ lập được khi kỳ lập ngân sách của năm đã khóa.',
    create: 'Lập điều chỉnh',
    createTitle: 'Lập điều chỉnh ngân sách',
    createSubmit: 'Gửi để quyết',
    kind: 'Loại',
    kinds: {
      SUPPLEMENT: 'Bổ sung',
      TRANSFER: 'Chuyển',
      RETURN: 'Trả lại',
      CEILING_REDUCTION: 'Giảm Trần năm'
    },
    kindHints: {
      SUPPLEMENT: 'Thêm ngân sách cho một trung tâm chi phí, lấy từ phần Trần chưa ai nhận.',
      TRANSFER: 'Chuyển ngân sách từ trung tâm chi phí này sang trung tâm chi phí khác.',
      RETURN: 'Trả ngân sách từ một trung tâm chi phí về phần chưa ai nhận.',
      CEILING_REDUCTION: 'Lãnh đạo lấy tiền: Trần năm giảm. Không chọn trung tâm chi phí.'
    },
    transferReasons: { COST_CENTER_CHANGE: 'Phòng đổi trung tâm chi phí giữa năm' },
    from: 'Từ trung tâm chi phí',
    to: 'Đến trung tâm chi phí',
    transferReason: 'Phòng đã đổi trung tâm chi phí giữa năm',
    amountInvalid: 'Nhập số tiền từ 1 đến 1.000.000.000.000 VND.',
    unallocatedHint: 'Phần chưa phân bổ của năm {{year}}: {{amount}}',
    sameCostCenter: 'Chọn hai trung tâm chi phí khác nhau.',
    createdAt: 'Lập',
    createdBy: '{{name}} · {{date}}',
    decision: 'Quyết định',
    decisionReason: 'Lý do quyết định',
    decidedBy: 'Quyết bởi {{name}} lúc {{date}}',
    pending: 'Chờ Người duyệt chi',
    createdVersion: 'Đã tạo phiên bản ngân sách do điều chỉnh cho trung tâm chi phí nhận.',
    states: { PENDING: 'Chờ quyết', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối' },
    cycleNotLocked: 'Lập được điều chỉnh khi kỳ ngân sách đã khóa, tức từ ngày sau hạn nộp.',
    cycleNotLockedOn: 'Lập được điều chỉnh từ ngày sau hạn nộp ({{date}}).'
  },
  parameters: {
    reason: 'Lý do thay đổi',
    reasonHint: 'Nêu lý do thay đổi trong 1–500 ký tự.',
    items: {
      BUDGET_RESERVE_DEFAULT_PERCENT: {
        label: 'Tỷ lệ dự phòng mặc định của ngân sách năm',
        description:
          'Tỷ lệ phần trăm của ngân sách cơ sở mà một phiên bản mới giữ làm dự phòng khi Tài chính không nhập số riêng.'
      },
      BUDGET_ZBB_KPI3_BELOW_PERCENT: {
        label: 'Ngưỡng sử dụng thấp cần giải trình',
        description:
          'Dòng ngân sách của một đề nghị cần giải trình rút gọn khi mức sử dụng của phần mềm đang chạy đã biết và thấp hơn tỷ lệ này.'
      },
      BUDGET_ZBB_PRICE_INCREASE_PERCENT: {
        label: 'Ngưỡng tăng đơn giá cần giải trình',
        description:
          'Dòng ngân sách của một đề nghị cần giải trình rút gọn khi đơn giá cao hơn giá tháng hiện tại quá tỷ lệ này.'
      }
    },
    title: 'Tham số ngân sách',
    description: 'Giá trị mặc định của ngân sách. Giá trị mới chỉ áp dụng cho việc tạo từ nay.',
    value: 'Giá trị',
    default: 'Mặc định',
    changedAt: 'Đổi lúc',
    edit: 'Đổi',
    editTitle: 'Đổi {{label}}',
    save: 'Lưu giá trị',
    history: 'Lịch sử',
    changedBy: 'Người thay đổi (mã tài khoản)',
    notRecorded: 'Chưa ghi nhận',
    historyEmpty: 'Chưa đổi lần nào.',
    historyMore: 'Còn các giá trị cũ hơn chưa hiển thị.',
    range: 'Từ {{min}} đến {{max}}',
    rangeInvalid: 'Nhập số nguyên từ {{min}} đến {{max}}.',
    isDefault: 'Mặc định',
    until: 'đến {{date}}',
    current: 'hiện tại',
    empty: 'Chưa có tham số ngân sách nào.'
  },
  ui: {
    yearPlaceholder: 'Ví dụ: {{year}}',
    costCenterPlaceholder: 'Chọn trung tâm chi phí (gõ tên hoặc mã để tìm)',
    costCenterFilterPlaceholder: 'Mọi trung tâm chi phí (gõ tên hoặc mã để tìm)',
    subscriptionFilterPlaceholder: 'Mọi thuê bao (gõ tên ứng dụng hoặc gói để tìm)',
    monthPlaceholder: 'Chọn tháng (gõ để tìm)',
    statePlaceholder: 'Chọn trạng thái (gõ để tìm)',
    kindPlaceholder: 'Chọn loại điều chỉnh (gõ để tìm)',
    amountPlaceholder: 'Số tiền VND, ví dụ 15000000',
    reasonPlaceholder: 'Ví dụ: Bổ sung ngân sách cho 5 suất Figma phát sinh trong quý 3',
    signNotePlaceholder: 'Ví dụ: Đã trao đổi với trưởng phòng Kinh doanh về các dòng vàng',
    parameterPlaceholder: 'Nhập số nguyên từ {{min}} đến {{max}}',
    unknownSubscription: 'Thuê bao không có trong danh mục',
    filters: 'Bộ lọc',
    periodList: 'Các kỳ đã chốt',
    adjustmentList: 'Danh sách điều chỉnh',
    seatLines: 'Suất-tháng theo người giữ',
    companyFigures: 'Số liệu công ty lúc chốt',
    periodFacts: 'Thông tin kỳ',
    parametersList: 'Tham số do Tài chính đặt',
    currentValue: 'Giá trị hiện tại',
    defaultValue: 'Mặc định {{value}}',
    changedOn: 'Đổi ngày {{date}}',
    neverChanged: 'Đang dùng mặc định',
    resultCount: '{{count}} kết quả',
    noAdjustments: 'Không có điều chỉnh nào khớp bộ lọc.',
    noPeriods: 'Năm này chưa có kỳ nào được chốt. Chốt một tháng đã kết thúc để bắt đầu rà soát.',
    explanationsDue: 'Hạn giải trình {{date}}'
  }
}
