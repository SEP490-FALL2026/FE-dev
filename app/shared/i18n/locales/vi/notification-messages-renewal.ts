export const renewalAndPolicyMessages = {
  SUBSCRIPTION_RENEWAL_ALERT: {
    title: 'Đến lúc rà soát số suất cho kỳ tới',
    body: 'Thuê bao[ {{subscriptionId}}] sắp đến hạn vào {{baseDate}}.[ Còn {{milestoneDays}} ngày.]',
    adjust:
      'Từ {{renewalOn}}, thuê bao[ {{subscriptionId}}] cần {{seatsNeeded}} suất[ (hiện có {{purchasedQuantity}})]. Hãy làm việc với nhà cung cấp và ghi kết quả trước {{baseDate}}.',
    assign:
      'Thuê bao[ {{subscriptionId}}] chưa có người phụ trách. Hãy phân công quản trị viên IT để ghi kết quả trước {{baseDate}}. Từ {{renewalOn}}, cần {{seatsNeeded}} suất[ (hiện có {{purchasedQuantity}})].'
  },
  SUBSCRIPTION_RENEWAL_DATA_QUALITY: {
    title: 'Thuê bao thiếu thông tin hợp đồng',
    body: 'Thuê bao {{subscriptionId}} chưa có hạn báo hủy hoặc ngày hết hạn nên hệ thống chưa thể nhắc gia hạn. Vui lòng bổ sung thông tin hợp đồng.'
  },
  SUBSCRIPTION_RENEWAL_PROPOSED: {
    title: 'Có đề xuất gia hạn thuê bao chờ bạn xác nhận',
    body: 'IT Admin đề xuất {{choice}} cho thuê bao {{subscriptionId}}. Vui lòng xem xét và xác nhận.'
  },
  SUBSCRIPTION_RENEWAL_DECIDED: {
    title: 'Đã có quyết định gia hạn thuê bao',
    body: 'Phương án {{choice}} cho thuê bao {{subscriptionId}} đã được xác nhận và sẽ thực hiện {{executionPoint}}.'
  },
  SUBSCRIPTION_RENEWAL_LATE: {
    title: 'Gia hạn thuê bao chưa được thực hiện đúng hạn',
    body: 'Đã đến {{baseDate}} nhưng quyết định gia hạn thuê bao {{subscriptionId}} vẫn chưa ghi nhận kết quả với nhà cung cấp. Vui lòng thực hiện và cập nhật kết quả.'
  },
  SUBSCRIPTION_AUTO_RENEWAL_INCIDENT: {
    title: 'Thuê bao có thể đã tự động gia hạn ngoài ý muốn',
    body: 'Đã qua {{baseDate}} mà thuê bao {{subscriptionId}}, vốn tự động gia hạn, chưa có quyết định nào. Thuê bao có thể đã tự gia hạn. Vui lòng kiểm tra với nhà cung cấp.'
  },
  SUBSCRIPTION_EXPIRY_MARKED: {
    title: 'Thuê bao được đánh dấu sẽ kết thúc',
    body: 'Đã qua {{baseDate}} mà thuê bao {{subscriptionId}} chưa có quyết định gia hạn, nên thuê bao được đánh dấu sẽ kết thúc vào {{endDate}}. Khi endDate là null, bỏ cụm "vào {{endDate}}".'
  },
  SUBSCRIPTION_SEATS_INCREASED: {
    title: 'Thuê bao được mua thêm chỗ',
    body: '{{changedByEmployeeId}} đã tăng số chỗ của thuê bao {{subscriptionId}} từ {{fromQuantity}} lên {{toQuantity}}.'
  },
  PURCHASE_INVOICE_SUBMITTED: {
    title: 'Có hóa đơn chờ xác nhận chi',
    body: '"Hóa đơn mua hàng {{linkKind}} kỳ {{servicePeriodMonth}} đang chờ bạn xác nhận chi tiền."'
  },
  PURCHASE_INVOICE_CONFIRMED: {
    title: 'Hóa đơn đã được xác nhận',
    body: '"Finance đã xác nhận chi tiền cho hóa đơn mua hàng {{linkKind}} kỳ {{servicePeriodMonth}}."'
  },
  PURCHASE_INVOICE_RETURNED: {
    title: 'Hóa đơn bị trả lại',
    body: '"Finance đã trả lại hóa đơn mua hàng {{linkKind}} kỳ {{servicePeriodMonth}}. Mở hóa đơn để xem lý do, chỉnh sửa rồi nộp lại."'
  },
  DEPARTMENT_SOFTWARE_PROPOSED: {
    title: 'Có đề xuất thêm phần mềm cho phòng',
    body: 'Phòng {{departmentId}} đề xuất thêm {{applicationId}} (gói {{planId}}) vào danh sách phần mềm. Vui lòng xem xét. Khi planId là null, bỏ "(gói {{planId}})".'
  },
  DEPARTMENT_SOFTWARE_PROPOSAL_DECIDED: {
    title: 'Đề xuất phần mềm đã có kết quả',
    body: 'Đề xuất thêm {{applicationId}} vào danh sách phần mềm của phòng {{departmentId}} đã {{decision}}. Khi bị từ chối và có reason: thêm "Lý do: {{reason}}."'
  },
  DEPARTMENT_WITHOUT_HEAD: {
    title: 'Phòng chưa có trưởng phòng',
    body: '"Phòng {{departmentId}} hiện chưa có trưởng phòng[; có {{waitingCount}} yêu cầu đang chờ]. Vui lòng bổ nhiệm trưởng phòng." (phần trong ngoặc chỉ hiện khi waitingCount > 0).'
  },
  EMPLOYEE_PROFILE_CREATED: {
    title: 'Có nhân viên mới trong phòng',
    body: '{{employeeId}} vừa được thêm vào phòng {{departmentId}}. Vui lòng chuẩn bị các quyền phần mềm cần thiết cho nhân viên này.'
  },
  EMPLOYEE_PROFILE_UPDATED: {
    title: 'Hồ sơ nhân viên đã được cập nhật',
    body: 'Hồ sơ của {{employeeId}} vừa được cập nhật thông tin chính thức. Hãy mở hồ sơ để xem nội dung mới. (Khi người nhận chính là employeeId: "Hồ sơ của bạn vừa được cập nhật thông tin chính thức.")'
  },
  PERSONNEL_EVENT_RECORDED: {
    title: 'Có thay đổi nhân sự',
    body: '{{employeeId}}: {{eventKind}}. (Khi người nhận chính là employeeId, thay "{{employeeId}}" bằng "Bạn".)'
  },
  PERSONNEL_NOTICE_RECEIVED: {
    title: 'Có phiếu báo nhân sự mới',
    body: 'Trưởng phòng {{departmentId}} đã gửi phiếu báo: {{eventKind}} đối với {{employeeId}}. Vui lòng kiểm tra và xử lý.'
  },
  PERSONNEL_NOTICE_OVERDUE: {
    title: 'Phiếu báo nhân sự quá hạn xử lý',
    body: 'Phiếu báo "{{eventKind}}" đối với {{employeeId}} (do trưởng phòng {{departmentId}} gửi) đã quá hạn mà chưa được xử lý.'
  },
  ROLE_HOLDER_LEAVING: {
    title: 'Người giữ vai trò quan trọng sắp nghỉ việc',
    body: '{{employeeId}} đang giữ vai trò {{roleFlag}} và sẽ nghỉ việc từ {{effectiveOn}}. Cần có người nhận bàn giao vai trò này.'
  },
  VENDOR_ADMINS_BELOW_MINIMUM: {
    title: 'Gói phần mềm sắp không còn quản trị viên',
    body: 'Người quản trị cuối cùng của gói {{planId}} ({{applicationId}}) tại nhà cung cấp đang nghỉ việc và không còn ai khác quản trị gói này. Vui lòng sắp xếp người quản trị mới.'
  },
  IT_ADMIN_HANDOVER_PENDING: {
    title: 'IT Admin sắp rời vị trí, cần nhận bàn giao',
    body: 'IT Admin {{employeeId}} {{sourceKind}} từ {{dueOn}} nhưng vẫn còn phụ trách thuê bao hoặc ứng dụng. Cần có IT Admin nhận bàn giao.'
  },
  IT_ADMIN_HANDOVER_RECEIVED: {
    title: 'Bạn đã nhận bàn giao từ IT Admin khác',
    body: 'Bạn đã nhận bàn giao[ từ {{fromEmployeeId}}]: {{subscriptions}} thuê bao, {{applications}} ứng dụng[, {{workspaces}} workspace][, {{licenseLots}} lô license].'
  },
  DEVICE_RETURN_OVERDUE: {
    title: 'Quá hạn trả thiết bị',
    body: 'Tác vụ thu hồi thiết bị công ty đã quá hạn[ (hạn {{dueOn}})]. Vui lòng theo dõi và ghi nhận việc trả thiết bị.'
  },
  DEVICE_RETURN_WAITING: {
    title: 'Tác vụ trả thiết bị đang chờ xử lý',
    body: 'Có tác vụ thu hồi thiết bị đang chờ xử lý[ (hạn {{dueOn}})].'
  },
  DEPARTMENT_IT_SUBSTITUTE_APPOINTED: {
    title: 'Đã bổ nhiệm IT Admin thay thế cho phòng ban',
    body: 'Một IT Admin thay thế đã được chỉ định cho phòng ban[ đến {{endsOn}}].'
  },
  DEPARTMENT_IT_SUBSTITUTE_ENDED: {
    title: 'Kết thúc phân công IT Admin thay thế',
    body: 'Phân công IT Admin thay thế cho phòng ban đã kết thúc.'
  },
  DEPARTMENT_IT_COVERAGE_MISSING: {
    title: 'Phòng ban thiếu IT Admin phụ trách',
    body: 'Phòng ban hiện không có IT Admin đang làm việc phụ trách. Vui lòng chỉ định người thay thế hoặc phân công lại.'
  },
  UNPLACED_WORK_WAITING: {
    title: 'Công việc nhân sự chưa xếp phòng đang chờ IT Admin',
    body: 'Công việc liên quan đến nhân sự chưa xếp phòng đang chờ chỉ định IT Admin phụ trách.'
  },
  UNPLACED_WORK_DESIGNATED: {
    title: 'Đã chỉ định IT Admin cho công việc chưa xếp phòng',
    body: 'Một IT Admin đã được chỉ định phụ trách công việc của nhân sự chưa xếp phòng.'
  },
  SAAS_ISSUE_AWAITING_ASSIGNEE: {
    title: 'Sự cố SaaS đang chờ người phụ trách',
    body: 'Một sự cố SaaS đã được báo cáo và đang chờ IT Admin tiếp nhận xử lý.'
  },
  POLICY_PUBLISHED: {
    title: 'Chính sách mới có hiệu lực',
    body: 'Chính sách {{policyCode}} đã có phiên bản {{versionNumber}}. Khi requiresReacknowledgement = true: "Bạn cần đọc và xác nhận lại." Khi false: "Bạn không cần xác nhận lại."'
  }
} as const
