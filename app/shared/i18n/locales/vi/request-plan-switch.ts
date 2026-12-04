export const requestPlanSwitch = {
  title: 'Đổi gói phần mềm',
  newRequest: 'Tạo yêu cầu đổi gói mới',
  select: 'Gói được thay thế',
  selectPlaceholder: 'Chọn gói đang sử dụng',
  confirm: 'Xác nhận đổi gói và cập nhật xem trước',
  refresh: 'Tải lại xem trước đổi gói',
  confirmHint: 'Gói mới thay cho {{name}}. IT sẽ thu hồi gói cũ trong 2 ngày làm việc sau khi cấp quyền mới.',
  paidThrough: 'Gói cũ đã trả trước tới {{date}}. Hệ thống không hoàn tiền cho phần này.',
  revocationUnderWay: 'Gói này đang có tác vụ thu hồi.',
  sourceUnavailable: 'Gói được chọn chưa thay được lúc này. Tải lại xem trước hoặc chọn gói khác.',
  replaces: 'Thay cho gói {{name}}',
  monthlyPrice: 'Gói cũ: {{amount}} / tháng',
  errors: {
    held: 'Bạn đang giữ gói trả phí khác của ứng dụng này. Hãy chọn gói được thay thế.',
    open: 'Đã có yêu cầu đang mở cho gói khác của ứng dụng này.',
    invalid: 'Quyền được chọn để thay thế không còn hợp lệ. Hãy tải lại xem trước.',
    busy: 'Quyền này đang có yêu cầu gia hạn hoặc đổi gói.',
    renewal: 'Quyền này đang có yêu cầu đổi gói. Hoàn tất hoặc rút yêu cầu đó trước khi gia hạn.'
  },
  recovery: {
    submit: 'Xem trước lại yêu cầu để chọn quyền thay thế hiện tại. Nội dung bạn đã nhập được giữ lại.',
    draft:
      'Gửi yêu cầu mới từ biểu mẫu và chọn gói được thay thế. Chỉ xóa nháp này sau khi xác nhận yêu cầu mới đã gửi thành công.',
    resubmit:
      'Rút yêu cầu đang bị trả về, sau đó tạo yêu cầu mới và chọn gói được thay thế. Thao tác gửi lại này không đổi được quyền nguồn.'
  },
  outcomes: {
    REVOKE_AFTER_GRANT: 'Đã mở tác vụ thu hồi gói cũ.',
    NOTHING_TO_REVOKE: 'Quyền cũ đã kết thúc trước khi cấp gói mới.',
    NOT_REVOKED: 'Quyền cũ cần IT kiểm tra và xử lý thủ công.'
  }
} as const
