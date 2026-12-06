export const policy = {
  download: {
    label: 'Tải chính sách',
    markdown: 'Tải Markdown',
    html: 'Tải HTML',
    pdf: 'Tải PDF',
    saved: 'Tệp chính sách đã sẵn sàng.',
    failed: 'Không tải được chính sách. Vui lòng thử lại.',
    unavailable: 'Phiên bản chính sách đã xuất bản này không còn khả dụng. Vui lòng quay lại thư viện chính sách.'
  },
  library: {
    eyebrow: 'Tuân thủ',
    description: 'Các chính sách đang có hiệu lực và lịch sử phiên bản bạn đã xác nhận.',
    title: 'Thư viện chính sách',
    back: 'Tất cả chính sách',
    current: 'Phiên bản hiện hành',
    historical: 'Phiên bản cũ · chỉ xem',
    versions: 'Lịch sử phiên bản',
    empty: 'Chưa có chính sách được công bố',
    pending: 'Cần xác nhận đã đọc',
    done: 'Đã xác nhận',
    notRequired: 'Không yêu cầu xác nhận',
    previous: 'Các phiên bản trước',
    next: 'Xem thêm phiên bản',
    consent: 'Tôi đã đọc và hiểu phiên bản chính sách này.',
    retryAfter: 'Thử lại sau {{seconds}} giây',
    uncertain: 'Mất phản hồi. Tải lại để kiểm tra xác nhận đã được ghi nhận hay chưa.'
  },
  checklist: {
    title: 'Câu hỏi kiểm tra theo chính sách',
    version: '{{policy}} · phiên bản {{version}}',
    yes: 'Có',
    no: 'Không',
    answerAllYes: 'Có cho tất cả',
    systemChecked: 'Hệ thống tự kiểm tra',
    loadError: 'Không tải được câu hỏi kiểm tra. Vui lòng thử lại.',
    retry: 'Tải lại câu hỏi',
    loading: 'Đang tải câu hỏi kiểm tra…',
    incomplete: 'Trả lời đủ các câu hỏi trước khi quyết định.',
    hasNo: 'Có câu trả lời "Không" nên chỉ còn từ chối hoặc trả về.',
    hasNoBlocking: 'Có câu trả lời "Không" nên không thể tiếp tục.',
    noReason: 'Không đạt: {{items}}'
  },
  gate: {
    title: 'Xác nhận đã đọc chính sách',
    hint: 'Bạn cần đọc và xác nhận các chính sách mới trước khi tiếp tục làm việc.',
    progress: 'Chính sách {{current}} / {{total}}',
    version: 'Phiên bản {{version}}',
    changeNote: 'Thay đổi trong phiên bản này',
    acknowledge: 'Tôi đã đọc và hiểu',
    acknowledged: 'Đã ghi nhận xác nhận của bạn.',
    error: 'Chưa ghi nhận được xác nhận. Vui lòng thử lại.',
    loadError: 'Không tải được nội dung chính sách.',
    retry: 'Tải lại',
    loading: 'Đang tải chính sách…'
  },
  errors: {
    versionChanged: 'Chính sách vừa có phiên bản mới. Hãy đọc lại các câu hỏi rồi trả lời lại.',
    incomplete: 'Bạn chưa trả lời đủ các câu hỏi của bước này.',
    hasNo: 'Không thể tiếp tục vì có câu trả lời "Không". Bạn có thể từ chối hoặc trả lại.',
    notInForce:
      'Bước này chưa có chính sách đang hiệu lực nên chưa thể ra quyết định. Hãy báo Super Admin ban hành chính sách.'
  }
} as const
