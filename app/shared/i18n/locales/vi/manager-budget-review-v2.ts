export const managerBudgetReviewV2 = {
  currentTitle: 'Đèn ngân sách hiện tại',
  currentHint:
    'Tính lúc tải, độc lập với ảnh chụp rà soát quý. Đèn chỉ cảnh báo; yêu cầu vẫn phải qua kiểm tra ngân sách.',
  yearUnavailable: 'Chưa có số liệu đèn hiện tại cho năm tài chính này.',
  noFigures: 'Phòng chưa có số liệu ngân sách hiệu lực trong năm đã chọn.',
  asOf: 'Tính ngày {{date}} · đến tháng {{month}}',
  figures: {
    base: 'Số cơ sở hiệu lực',
    reserve: 'Dự phòng',
    spent: 'Thực chi đến tháng',
    committed: 'Cam kết',
    pendingSpend: 'Chờ duyệt chi',
    remaining: 'Còn lại',
    forecast: 'Dự kiến cuối năm (ước tính)'
  },
  awaitingIssue: 'Chờ ban hành',
  issued: 'Đã ban hành',
  awaitingIssueHint:
    'Người duyệt chi đã duyệt phiên bản này. Finance cần ban hành thì phiên bản mới thành ngân sách của phòng; trước đó yêu cầu vẫn có thể bị chặn do chưa có ngân sách hiệu lực.',
  requestsTitle: 'Đề nghị chuyển ngân sách',
  requestHint:
    'Xin thêm hoặc đề nghị chuyển phần dư và theo dõi câu trả lời của Finance. Đề nghị chưa làm thay đổi ngân sách hiệu lực.',
  askTitle: 'Xin thêm ngân sách',
  askHint: 'Finance chọn Cost Center nguồn và số tiền thực chuyển.',
  giveTitle: 'Đề nghị chuyển phần dư',
  giveHint: 'Đề nghị chuyển cho Cost Center khác. Finance quyết định nơi nhận và số tiền thực chuyển.',
  recipient: 'ID Cost Center nhận',
  recipientPlaceholder: 'Nhập ID chính thức của Cost Center nhận',
  recipientHint: 'Dùng UUID của Cost Center nhận do Finance cung cấp. Không nhập mã hoặc tên phòng vào ô này.',
  recipientInvalid: 'Nhập ID Cost Center nhận hợp lệ và khác Cost Center của phòng mình.',
  cycleNotLocked: 'Chỉ gửi đề nghị chuyển sau khi kỳ lập ngân sách đã khóa.',
  openExists: 'Cost Center đang có một đề nghị chờ Finance. Chờ kết quả trước khi gửi đề nghị khác.',
  reasonPlaceholder: 'Nêu nhu cầu phát sinh và lý do đề nghị số tiền này.',
  notEffective: 'Gửi đề nghị chưa làm thay đổi ngân sách. Finance cần thực hiện chuyển hoặc từ chối đề nghị.',
  send: 'Gửi đề nghị ngân sách',
  amountPositive: 'Nhập số tiền hợp lệ lớn hơn 0.',
  answer: 'Câu trả lời của Finance',
  awaitingAnswer: 'Chờ Finance trả lời',
  transferred: 'Finance đã thực hiện chuyển. Xem ngân sách hiệu lực để biết số tiền thực tế.',
  directions: { ASK: 'Xin thêm', GIVE: 'Đưa phần dư' },
  requestStates: { SUBMITTED: 'Chờ Finance', TRANSFERRED: 'Đã chuyển', DECLINED: 'Từ chối' },
  errors: {
    budgetRequestOpenExists: 'Cost Center đang có đề nghị chờ Finance trong năm này.',
    budgetRequestNotHead: 'Bạn không còn phụ trách Cost Center này. Hãy tải lại phạm vi phòng.',
    budgetVersionInFlight: 'Cost Center đang có phiên bản ngân sách dở dang hoặc chờ ban hành.',
    budgetInPreparation: 'Cost Center đang có đề xuất ngân sách chờ xử lý.',
    budgetCycleNotLocked: 'Kỳ lập ngân sách phải khóa trước khi gửi đề nghị chuyển.',
    budgetYearEnded: 'Năm tài chính đã kết thúc. Chọn năm hiện tại hoặc năm sau.',
    budgetNoBudget: 'Cần ngân sách hiệu lực trước khi đề nghị đưa phần dư sang Cost Center khác.'
  }
} as const
