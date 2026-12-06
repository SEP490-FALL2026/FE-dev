export const operatingDefinitions = {
  GRANT_SLA_WORKING_DAYS: {
    name: 'Hạn cấp quyền sau khi phê duyệt',
    description: 'Số ngày làm việc từ lần duyệt cuối trước khi nhắc việc cấp quyền chưa hoàn tất.'
  },
  PURCHASE_INVOICE_CONFIRM_WORKING_DAYS: {
    name: 'Hạn Finance ký hóa đơn mua hàng',
    description: 'Số ngày làm việc sau ngày nộp để Finance ký xác nhận hóa đơn mua hàng.'
  },
  K2_INVOICE_VARIANCE_THRESHOLD_PERCENT: {
    name: 'Ngưỡng lệch hóa đơn kho',
    description: 'Tỷ lệ lệch hóa đơn để mở hồ sơ sai lệch. Chỉ Finance được chỉnh sửa tham số này.'
  },
  FX_CARD_FEE_BP: {
    name: 'Phí giao dịch ngoại tệ thẻ công ty',
    description: 'Phí thẻ theo điểm cơ bản, cộng vào số VND gợi ý khi quy đổi hóa đơn. Chỉ Finance được chỉnh sửa.'
  },
  REVOCATION_DUE_WORKING_DAYS: {
    name: 'Hạn thu hồi thường (ghost seat)',
    description: 'Số ngày làm việc từ ngày sớm nhất được thu hồi để hoàn tất tác vụ thu hồi suất không sử dụng.'
  },
  SEAT_PURCHASE_INVOICE_DUE_WORKING_DAYS: {
    name: 'Hạn nộp hóa đơn mua suất bản quyền',
    description: 'Số ngày làm việc để IT Admin nộp hóa đơn cho đợt mua thêm suất bản quyền.'
  },
  SEAT_PURCHASE_LATE_INVOICE_DAYS: {
    name: 'Hạn nộp hóa đơn lập sau kỳ',
    description: 'Số ngày nộp hóa đơn đối với các đợt mua có nhà cung cấp xuất hóa đơn sau kỳ.'
  },
  SUBSCRIPTION_ADJUSTMENT_DAYS_MONTHLY: {
    name: 'Mốc mở điều chỉnh gói tháng',
    description: 'Số ngày trước kỳ thanh toán để bắt đầu ghi nhận điều chỉnh gói tháng.'
  },
  SUBSCRIPTION_ADJUSTMENT_DAYS_ANNUAL: {
    name: 'Mốc mở điều chỉnh gói năm',
    description: 'Số ngày trước hạn báo hủy để bắt đầu ghi nhận điều chỉnh gói năm.'
  },
  SUBSCRIPTION_RED_ALERT_DAYS_ANNUAL: {
    name: 'Mốc cảnh báo đỏ gói năm',
    description: 'Số ngày trước hạn báo hủy để phát cảnh báo đỏ khi chưa ghi nhận kết quả điều chỉnh.'
  },
  AI_PROVIDER_MODE: {
    name: 'Chế độ xử lý AI',
    description: 'Chọn chế độ giả lập hoặc kết nối mô hình AI thực tế theo cấu hình hệ thống.'
  },
  REQUEST_OPEN_NEW_LIMIT: {
    name: 'Giới hạn yêu cầu cấp mới mỗi tuần',
    description: 'Số yêu cầu cấp mới tối đa cho một nhân viên trong cùng một tuần.'
  },
  RENEWAL_WINDOW_DAYS: {
    name: 'Thời gian mở yêu cầu gia hạn',
    description: 'Số ngày trước khi quyền hết hạn mà nhân viên được phép gửi yêu cầu gia hạn.'
  },
  FORECAST_ERROR_THRESHOLD_PERCENT: {
    name: 'Ngưỡng sai số dự báo chi phí',
    description: 'Không hiển thị dự báo nếu tỷ lệ sai số vượt quá ngưỡng này.'
  },
  BUDGET_RESERVE_DEFAULT_PERCENT: {
    name: 'Tỷ lệ dự phòng ngân sách năm',
    description: 'Tỷ lệ dự phòng mặc định cho phiên bản ngân sách mới (chỉ bộ phận Tài chính được chỉnh sửa).'
  },
  BUDGET_ZBB_KPI3_BELOW_PERCENT: {
    name: 'Ngưỡng sử dụng cần giải trình ngân sách',
    description: 'Tham số ngân sách do bộ phận Tài chính quản lý (hiện chưa áp dụng).'
  },
  BUDGET_ZBB_PRICE_INCREASE_PERCENT: {
    name: 'Ngưỡng tăng đơn giá cần giải trình',
    description: 'Tham số ngân sách do bộ phận Tài chính quản lý (hiện chưa áp dụng).'
  },
  PERSONNEL_NOTICE_REVIEW_WORKING_DAYS: {
    name: 'Hạn xử lý thông báo biến động nhân sự',
    description: 'Số ngày làm việc để xác minh và xử lý thông báo thay đổi nhân sự.'
  },
  DEPARTURE_REVOCATION_WORKING_DAYS: {
    name: 'Hạn thu hồi quyền khi nghỉ việc',
    description: 'Số ngày làm việc tính từ ngày sau ngày làm việc cuối để hoàn tất thu hồi quyền.'
  },
  TRANSFER_GRACE_WORKING_DAYS: {
    name: 'Thời gian ân hạn quyền sau điều chuyển',
    description: 'Số ngày làm việc nhân viên được giữ quyền của phòng ban cũ kể từ ngày điều chuyển có hiệu lực.'
  },
  TRANSFER_GRACE_REMINDER_WORKING_DAYS: {
    name: 'Thời điểm nhắc trước khi hết ân hạn',
    description: 'Số ngày gửi nhắc nhở cho nhân viên trước khi hết thời gian giữ quyền của phòng ban cũ.'
  },
  PROVISIONING_RETRY_COUNT: {
    name: 'Số lần thử lại cấp hoặc thu hồi quyền',
    description: 'Số lần hệ thống tự thử lại trước khi chuyển tác vụ lỗi cho IT Admin xử lý.'
  },
  SAAS_ISSUE_RESPONSE_WORKING_DAYS: {
    name: 'Hạn tiếp nhận báo lỗi phần mềm',
    description: 'Số ngày làm việc trước khi nhắc IT Admin về phiếu báo lỗi chưa được tiếp nhận.'
  },
  SAAS_ISSUE_REOPEN_WORKING_DAYS: {
    name: 'Hạn mở lại báo lỗi phần mềm',
    description: 'Số ngày làm việc người báo lỗi được phép mở lại phiếu sau khi đã giải quyết.'
  },
  INVITATION_REMINDER_DAYS: {
    name: 'Thời gian nhắc lời mời chưa kích hoạt',
    description: 'Số ngày trước khi gửi nhắc cho người chưa kích hoạt tài khoản (phải nhỏ hơn thời gian thu hồi).'
  },
  INVITATION_WITHDRAW_DAYS: {
    name: 'Thời gian thu hồi lời mời chưa kích hoạt',
    description: 'Số ngày trước khi tự động thu hồi lời mời chưa kích hoạt (phải lớn hơn thời gian nhắc).'
  },
  DOCUMENT_MAX_SIZE_MB: {
    name: 'Dung lượng tệp tài liệu tối đa',
    description: 'Dung lượng tối đa cho phép đối với tệp chứng từ và tài liệu ngân sách (tính bằng MB).'
  },
  RENEWAL_ALERT_DAYS_BEFORE_DEADLINE: {
    name: 'Các mốc nhắc trước hạn hủy thuê bao',
    description: 'Các mốc ngày nhắc theo thứ tự giảm dần, mỗi số tương ứng một lần nhắc.'
  },
  DETECTION_THRESHOLD_DAYS: {
    name: 'Ngưỡng phát hiện suất bản quyền không sử dụng',
    description: 'Ba mốc số ngày tăng dần tương ứng với theo dõi, rà soát và đề nghị thu hồi.'
  },
  GHOST_SEAT_NEW_ASSIGNMENT_GRACE_DAYS: {
    name: 'Ân hạn cho suất bản quyền mới cấp',
    description: 'Suất bản quyền mới cấp trong khoảng thời gian này chưa bị đưa vào diện rà soát không sử dụng.'
  },
  GHOST_SEAT_DECISION_WORKING_DAYS: {
    name: 'Hạn trưởng phòng quyết định suất không sử dụng',
    description: 'Số ngày làm việc để trưởng phòng quyết định; quá hạn hệ thống chỉ nhắc, không tự quyết.'
  },
  GHOST_SEAT_REVOCATION_GRACE_DAYS: {
    name: 'Ân hạn trước khi thu hồi suất không sử dụng',
    description: 'Số ngày (theo lịch) cần chờ trước khi IT Admin hoàn tất thu hồi quyền.'
  },
  RULE_SCHEDULE_G1_G2: {
    name: 'Lịch rà soát lãng phí từ dữ liệu nội bộ',
    description: 'Tần suất kiểm tra các dấu hiệu lãng phí bản quyền từ dữ liệu nội bộ.'
  },
  RULE_SCHEDULE_G3_G4: {
    name: 'Lịch rà soát lãng phí từ dữ liệu sử dụng',
    description: 'Tần suất kiểm tra các dấu hiệu lãng phí bản quyền từ dữ liệu sử dụng thực tế.'
  },
  AI_ENABLED: {
    name: 'Bật tính năng AI toàn hệ thống',
    description: 'Tắt để tạm dừng toàn bộ các tính năng AI trên hệ thống.'
  },
  AI_APPROVER_ASSIST_ENABLED: {
    name: 'AI hỗ trợ người duyệt',
    description: 'Chỉ hoạt động khi tính năng AI toàn hệ thống đang được bật.'
  },
  AI_INVOICE_READING_ENABLED: {
    name: 'AI đọc hóa đơn mua hàng',
    description: 'Tự động trích xuất thông tin từ hóa đơn tải lên khi tính năng AI toàn hệ thống đang bật.'
  },
  AI_FINANCE_RECONCILIATION_ENABLED: {
    name: 'AI hỗ trợ đối soát tài chính',
    description: 'Hỗ trợ bộ phận Tài chính đối soát hóa đơn và cam kết khi tính năng AI toàn hệ thống đang bật.'
  }
} as const
