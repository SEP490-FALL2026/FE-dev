export const requestPlanSwitch = {
  newRequest: 'Tạo yêu cầu đổi gói mới',
  select: 'Gói được thay thế',
  selectPlaceholder: 'Chọn gói đang sử dụng',
  confirm: 'Xác nhận đổi gói và cập nhật xem trước',
  refresh: 'Tải lại xem trước đổi gói',
  confirmHint: 'Gói mới sẽ thay cho {{name}}. Nếu cùng kỳ thuê bao, gói được đổi tại chỗ khi cấp xong.',
  revocationUnderWay: 'Gói này đang có tác vụ thu hồi.',
  replaces: 'Thay cho gói {{name}}',
  selectionUnavailable: 'Gói được chọn chưa thay được lúc này. Tải lại xem trước hoặc chọn gói khác.',
  detailOutcomes: {
    PENDING: 'Gói cũ tiếp tục dùng đến khi cấp xong gói mới.',
    IN_PLACE: 'Đã đổi gói trong cùng kỳ thuê bao, không cần thu hồi riêng.',
    REVOKE_AFTER_GRANT: 'Đã mở tác vụ thu hồi gói cũ.',
    NOTHING_TO_REVOKE: 'Quyền cũ đã kết thúc trước khi cấp gói mới.',
    NOT_REVOKED: 'Quyền cũ cần IT kiểm tra và xử lý thủ công.'
  },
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
  withdrawAndNew: 'Rút và tạo yêu cầu mới',
  withdrawHint: 'Yêu cầu hiện tại sẽ được rút. Sau đó bạn có thể chọn gói và nguồn thay thế trong yêu cầu mới.',
  confirmReplacement:
    'Gói mới thay cho gói {{name}}. Gói cũ sẽ được thu hồi trong 2 ngày làm việc sau khi cấp gói mới.',
  openRelated: 'Mở yêu cầu đang chặn đổi gói',
  source: 'Gói cần thay thế',
  hint: 'Bạn đang giữ gói khác của ứng dụng này. Chọn gói cần thay thế. Quyền của gói cũ sẽ được thu hồi sau khi gói mới được cấp.',
  recheck: 'Kiểm tra lại mục này sau khi chọn gói cần thay thế.',
  paidThrough: 'Đã thanh toán đến {{date}}',
  revoking: 'Gói này đã có tác vụ thu hồi đang mở. Kiểm tra điều kiện thay thế trước khi gửi.',
  title: 'Đổi gói',
  previous: 'Gói hiện tại cần thay thế',
  requested: 'Gói được yêu cầu',
  monthlyPrice: '{{amount}} mỗi tháng trước thuế',
  budget: 'Kiểm tra ngân sách tính toàn bộ chi phí của gói được yêu cầu.',
  from: 'Thay thế gói {{name}}',
  oldPrice: 'Giá tháng của gói cũ',
  paidThroughLabel: 'Gói cũ đã thanh toán đến',
  openRevocation: 'Mở tác vụ thu hồi gói cũ',
  unknown: 'Chưa có thông tin trạng thái đổi gói.',
  holdsOther: 'Chọn gói đang giữ cần thay thế rồi kiểm tra lại mục này.',
  openRequest: 'Còn yêu cầu đang mở cho gói khác của ứng dụng này. Hoàn tất hoặc rút yêu cầu đó trước.',
  invalidSource: 'Quyền được chọn không còn đủ điều kiện thay thế. Kiểm tra các gói đang giữ rồi chọn lại.',
  busySource: 'Quyền được chọn đang có yêu cầu gia hạn hoặc đổi gói. Hoàn tất hoặc rút yêu cầu đó trước.',
  renewalPending: 'Quyền này đang có yêu cầu đổi gói, chưa thể xin dùng tiếp.',
  sourceUnavailable: 'Gói được chọn chưa thay được lúc này. Kiểm tra quyền hiện tại và các yêu cầu đang mở.',
  resubmitNew: 'Yêu cầu bị trả về không đổi được nguồn thay thế. Rút yêu cầu rồi gửi yêu cầu đổi gói mới.',
  outcomes: {
    PENDING: 'Gói cũ tiếp tục dùng đến khi cấp xong gói mới.',
    IN_PLACE: 'Đã đổi gói trong cùng kỳ thuê bao, không cần thu hồi riêng.',
    REVOKE_AFTER_GRANT: 'Gói cũ đã được đưa vào hàng thu hồi.',
    NOTHING_TO_REVOKE: 'Quyền của gói cũ đã kết thúc.',
    NOT_REVOKED: 'Gói cũ cần được kiểm tra và thu hồi thủ công.'
  }
}
