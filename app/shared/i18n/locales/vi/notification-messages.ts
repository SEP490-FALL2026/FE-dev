import { renewalAndPolicyMessages } from './notification-messages-renewal'
// Copy from the documented in-app notification catalogue.
import { notificationMessagesW3 } from './notification-messages-w3'

export const notificationMessages = {
  ...notificationMessagesW3,
  REQUEST_SUBMITTED: {
    title: 'Đã gửi yêu cầu',
    body: 'WAITING_NEED_DECISION: "Yêu cầu {{requestId}} đã được gửi và đang chờ người duyệt nhu cầu." · WAITING_CONTROLLED: "Yêu cầu {{requestId}} đã được gửi nhưng hiện chưa có người duyệt nhu cầu. Quản trị viên đã được báo để thiết lập; bạn không cần làm thêm gì." · CONFIRMED: "Yêu cầu {{requestId}} đã được gửi và nhu cầu được xác nhận ngay khi gửi."'
  },
  REQUEST_NEED_APPROVED: {
    title: 'Nhu cầu đã được duyệt',
    body: '"Nhu cầu cho yêu cầu {{requestId}} đã được duyệt. Bước tiếp theo: {{next}}."'
  },
  REQUEST_REJECTED: {
    title: 'Yêu cầu bị từ chối',
    body: '"Yêu cầu {{requestId}} bị từ chối ở bước {{by}}.[ Lý do: {{reason}}.][ Gói tương đương trong danh mục: {{suggestedPlanId}}.]"'
  },
  REQUEST_RETURNED: {
    title: 'Yêu cầu được trả lại để bổ sung',
    body: 'Yêu cầu {{requestId}} được trả lại ở bước {{by}}.[ Lý do: {{reason}}.] Hãy xem lại và bổ sung thông tin.'
  },
  REQUEST_IT_REJECTED: {
    title: 'IT Admin từ chối yêu cầu',
    body: 'IT đã từ chối yêu cầu {{requestId}} vì {{kind}}.[ Lý do: {{reason}}.][ Gói thay thế: {{alternativePlanId}}.][ Gợi ý: {{alternativeNote}}.]',
    noAlternative: 'Không có phương án thay thế.'
  },
  REQUEST_SPEND_APPROVED: {
    title: 'Khoản chi đã được duyệt',
    body: '"Khoản chi cho yêu cầu {{requestId}} đã được duyệt. IT Admin sẽ tiến hành cấp quyền."'
  },
  REQUEST_GRANTED: {
    title: 'Đã cấp quyền',
    body: '"Quyền dùng {{requestId}} đã được cấp. {{accessGuide}}.[ Trang chủ: {{homepageUrl}}.]"'
  },
  REQUEST_FAILED: {
    title: 'Không cấp được quyền',
    body: '"Yêu cầu {{requestId}} chưa cấp được quyền. Vui lòng liên hệ {{contact}} để được hỗ trợ."'
  },
  REQUEST_WITHDRAWN: {
    title: 'Yêu cầu đã được rút',
    body: 'byRequester = true: "Yêu cầu {{requestId}} đã được người yêu cầu rút lại." · byRequester = false: "Yêu cầu {{requestId}} đã được trưởng phòng rút lại.[ Lý do: {{reason}}.]"'
  },
  REQUEST_WITHDRAWAL_PENDING: {
    title: 'Yêu cầu chưa kết thúc',
    body: '"Trưởng phòng đã rút yêu cầu {{requestId}}, nhưng yêu cầu chưa kết thúc: đang chờ IT Admin đóng tác vụ cấp quyền."'
  },
  REQUEST_CANCELLED: {
    title: 'Yêu cầu đã được đóng',
    body: '"Yêu cầu {{requestId}} đã được đóng vì {{reasonKind}}."'
  },
  STEP_ASSIGNED: {
    title: 'Bạn có việc cần xử lý',
    body: '"Bạn được giao bước {{stepKind}} của yêu cầu {{requestId}} ({{cause}})."'
  },
  STEP_CLOSED_BY_WITHDRAWAL: {
    title: 'Bước bạn phụ trách đã đóng',
    body: '"Yêu cầu {{requestId}} đã được rút nên bước {{stepKind}} bạn đang giữ được đóng. Bạn không cần xử lý nữa."'
  },
  WITHDRAWAL_AWAITING_IT_CLOSE: {
    title: 'Cần đóng tác vụ cấp quyền',
    body: '"Yêu cầu {{requestId}} đã bị rút nhưng việc cấp quyền từng thất bại. Vui lòng kiểm tra và đóng tác vụ để kết thúc yêu cầu."'
  },
  COMMITMENT_RELEASED_BY_WITHDRAWAL: {
    title: 'Ngân sách giữ chỗ đã được hoàn trả',
    body: '"Yêu cầu {{requestId}} đã bị rút nên khoản ngân sách giữ chỗ cho yêu cầu này đã được trả về ngân sách."'
  },
  GRANT_TASK_CANCELLED: {
    title: 'Tác vụ cấp quyền đã bị hủy',
    body: '"Tác vụ cấp quyền của yêu cầu {{requestId}} đã bị hủy; bạn không cần xử lý tác vụ này nữa."'
  },
  SERVICE_ACCOUNT_BOUNDARY_ACCEPTED: {
    title: 'Tài khoản dịch vụ được chấp nhận',
    body: '"IT Admin đã chấp nhận yêu cầu {{requestId}} về tài khoản dịch vụ; yêu cầu chuyển sang bước cấp quyền."'
  },
  RETURN_REQUESTED: {
    title: 'Quyền của bạn sắp được thu hồi',
    body: 'HEAD_CONFIRMATION: "Trưởng phòng đã xác nhận bạn không còn cần dùng {{planId}}. IT Admin sẽ thu hồi quyền này." · EMPLOYEE_RETURN: "Yêu cầu trả quyền {{planId}} của bạn đã được gửi; IT Admin sẽ thu hồi quyền này."'
  },
  RETURN_COMPLETED: {
    title: 'Quyền đã được thu hồi',
    body: '"IT Admin đã thu hồi xong quyền theo yêu cầu trả quyền. Quyền này không còn hiệu lực."'
  },
  RETURN_FAILED: {
    title: 'Chưa thu hồi được quyền',
    body: '"IT Admin chưa thu hồi được quyền theo yêu cầu trả quyền; quyền vẫn đang còn hiệu lực. Vui lòng liên hệ IT Admin."'
  },
  REQUEST_RENEWAL_APPLIED: {
    title: 'Quyền đã được gia hạn',
    body: '"Quyền dùng {{requestId}} đã được gia hạn[ đến {{newExpectedEndDate}}]."'
  },
  REQUEST_RENEWAL_NOT_APPLIED: {
    title: 'Chưa gia hạn được quyền',
    body: '"Yêu cầu gia hạn {{requestId}} đã được duyệt nhưng chưa áp dụng được: {{problem}}. Quyền giữ nguyên ngày hết hạn cũ."'
  },
  REQUEST_FINANCE_REVIEW_OPENED: {
    title: 'Yêu cầu chuyển sang Finance rà soát',
    body: '"Yêu cầu {{requestId}} đã được chuyển cho Finance rà soát ngân sách."'
  },
  REQUEST_RETURNED_BY_FINANCE: {
    title: 'Finance trả lại yêu cầu',
    body: '"Finance đã trả lại yêu cầu {{requestId}} cho bạn.[ Lý do: {{reason}}.]"'
  },
  REQUEST_AWAITING_BUDGET: {
    title: 'Yêu cầu chờ ngân sách',
    body: '"Yêu cầu {{requestId}} đang chờ ngân sách năm {{year}} của {{costCenterId}} được lập hoặc điều chỉnh."'
  },
  REQUEST_BUDGET_VERSION_ENDED: {
    title: 'Phiên bản ngân sách mà yêu cầu chờ đã kết thúc',
    body: '"Phiên bản ngân sách năm {{year}} của {{costCenterId}} mà yêu cầu {{requestId}} đang chờ đã kết thúc ({{decision}})."'
  },
  REQUEST_RESERVE_CONFIRMATION_NEEDED: {
    title: 'Cần xác nhận dùng quỹ dự phòng',
    body: '"Yêu cầu {{requestId}} vượt ngân sách gốc của phòng và sẽ dùng quỹ dự phòng. Vui lòng xác nhận trước khi trình duyệt chi."'
  },
  REQUEST_BUDGET_BLOCKED: {
    title: 'Yêu cầu bị chặn ở bước kiểm ngân sách',
    body: '"Yêu cầu {{requestId}} chưa đi tiếp được vì: {reasons:list}."'
  },
  REQUEST_RETURNED_AT_DECISION: {
    title: 'Yêu cầu được trả lại khi duyệt chi',
    body: '"Yêu cầu {{requestId}} được trả lại trước khi duyệt chi vì: {reasons:list}."'
  },
  REQUEST_CANCELLED_BENEFICIARY_GONE: {
    title: 'Yêu cầu đã được hệ thống đóng',
    body: 'DEPARTURE: "Yêu cầu {{requestId}} cho {{beneficiaryEmployeeId}} đã được hệ thống đóng vì người này đã nghỉ việc. Khoản ngân sách đã giữ (nếu có) được trả về." · TRANSFER: "Yêu cầu {{requestId}} cho {{beneficiaryEmployeeId}} đã được hệ thống đóng vì người này chuyển sang phòng khác. Nếu vẫn cần, vui lòng gửi yêu cầu mới ở phòng mới."'
  },
  REQUEST_BENEFICIARY_GONE_IT_CHECK: {
    title: 'Cần kiểm tra yêu cầu đang cấp quyền',
    body: 'DEPARTURE: "{{beneficiaryEmployeeId}} đã nghỉ việc nhưng yêu cầu {{requestId}} đang được cấp quyền nên hệ thống chưa tự đóng. Vui lòng kiểm tra với nhà cung cấp, thu hồi lời mời nếu có rồi đóng yêu cầu." · TRANSFER: "{{beneficiaryEmployeeId}} đã chuyển phòng nhưng yêu cầu {{requestId}} đang được cấp quyền nên hệ thống chưa tự đóng. Vui lòng kiểm tra với nhà cung cấp, thu hồi lời mời nếu có rồi đóng yêu cầu."'
  },
  IT_ADMIN_SELF_EXECUTED: {
    title: 'IT Admin tự xử lý quyền của chính mình',
    body: 'IT Admin {{employeeId}} đã tự xử lý tác vụ cấp hoặc thu hồi quyền của chính họ vì không còn IT Admin nào khác có thể làm thay. Vui lòng kiểm tra lại.'
  },
  REQUEST_WAITING_CONTROLLED: {
    title: 'Yêu cầu đang chờ người xử lý',
    body: '"Bước {{stepKind}} của yêu cầu {{requestId}} hiện chưa có người xử lý nên đang chờ. Quản trị viên đã được báo; bạn không cần làm thêm gì."'
  },
  REQUEST_WAITING_ENDED: {
    title: 'Yêu cầu đã có người xử lý',
    body: '"Bước {{stepKind}} của yêu cầu {{requestId}} đã có người phụ trách và được xử lý tiếp."'
  },
  STEP_SLA_REMINDER: {
    title: 'Bước xử lý đã quá hạn',
    body: 'Bước {{stepKind}} của yêu cầu {{requestId}} đã quá hạn[ {{overdueWorkingDays}} ngày làm việc]. Đây là lần nhắc thứ {{reminderNumber}}.'
  },
  STEP_SLA_ESCALATION: {
    title: 'Cấp dưới chưa xử lý một bước',
    body: '"Bước {{stepKind}} của yêu cầu {{requestId}} do {{holderEmployeeId}} phụ trách đã quá hạn[ {{overdueWorkingDays}} ngày làm việc] (nhắc lần {{reminderNumber}}). Bạn nhận thông báo này vì là cấp trên."'
  },
  STEP_SLA_NO_SUPERIOR: {
    title: 'Bước quá hạn cần Super Admin xử lý',
    body: '"Bước {{stepKind}} của yêu cầu {{requestId}} đã quá hạn[ {{overdueWorkingDays}} ngày làm việc] (nhắc lần {{reminderNumber}}): {{cause}}."'
  },
  SPEND_QUEUE_REMINDER: {
    title: 'Yêu cầu chờ trình duyệt chi quá lâu',
    body: 'cause = null: "Yêu cầu {{requestId}} đã chờ trong hàng đợi của bạn quá hạn[ {{overdueWorkingDays}} ngày làm việc] (nhắc lần {{reminderNumber}}). Vui lòng trình duyệt chi." · cause = NO_HOLDER: "Yêu cầu {{requestId}} chờ trình duyệt chi quá hạn[ {{overdueWorkingDays}} ngày làm việc] nhưng phòng chưa có trưởng phòng đang làm việc. Vui lòng bổ nhiệm trưởng phòng."'
  },
  FINANCE_QUESTION_REMINDER: {
    title: 'Câu hỏi gửi Finance chưa được trả lời',
    body: '"Câu hỏi về yêu cầu {{requestId}} gửi Finance đã quá hạn[ {{overdueWorkingDays}} ngày làm việc] (nhắc lần {{reminderNumber}})."'
  },
  STEP_BACKLOG_ALERT: {
    title: 'Có người đang tồn nhiều bước',
    body: '"{{holderEmployeeId}} đang có {{openCount}} bước chờ xử lý (ngưỡng {{threshold}}); bước cũ nhất đã chờ {{oldestAgeWorkingDays}} ngày làm việc."'
  },
  CONTROLLED_WAIT_ALERT: {
    title: 'Có việc đang chờ vì thiếu người phụ trách',
    body: '(1) "Bước {{stepKind}} của yêu cầu {{requestId}} đang chờ vì {{waitingReason}}. Cần: {{configurationHint}}." (2) "Phiên bản ngân sách {{year}} của {{costCenterId}} đang chờ vì {{waitingReason}}. Cần: {{configurationHint}}." (3) "Hồ sơ gia hạn thuê bao {{subscriptionId}} đang chờ vì {{waitingReason}}. Cần: {{configurationHint}}."'
  },
  ABRUPT_DEPARTURE_RECORDED: {
    title: 'Nhân viên nghỉ việc đột xuất',
    body: '{{employeeId}} nghỉ việc đột xuất, có hiệu lực từ {{effectiveOn}}. Truy cập của người này đã bị chặn; cần khóa tài khoản công ty và thu hồi quyền phần mềm.'
  },
  LEAVER_K1_ACCESS_RUNS_ON: {
    title: 'Người đã nghỉ việc vẫn còn truy cập đến hết kỳ thanh toán',
    body: 'Việc hủy gia hạn {{planId}} của {{employeeId}} đã được ghi nhận, nhưng người này vẫn dùng được phần mềm đến hết {{accessUntil}} (hết kỳ đã thanh toán).'
  },
  REVOCATION_OVERDUE: {
    title: 'Quá hạn thu hồi quyền của người nghỉ việc',
    body: '{{employeeId}} đã nghỉ việc nhưng còn {{rightCount}} quyền phần mềm chưa được thu hồi, đã quá hạn {{dueOn}}. Vui lòng xử lý ngay.'
  },
  DEPARTURE_ACCESS_BLOCKED: {
    title: 'Truy cập của người nghỉ việc đã bị chặn',
    body: 'SUPER_ADMIN: {{employeeId}} bị từ chối truy cập từ {{blockedOn}}. Vui lòng đánh dấu người này đã nghỉ việc. · IT_ADMIN: {{employeeId}} bị từ chối truy cập từ {{blockedOn}}. Vui lòng chặn tài khoản email công ty (đặt lại mật khẩu hộp thư, đăng xuất mọi phiên) và mở thu hồi quyền phần mềm trước {{revocationDueOn}}.'
  },
  ACCOUNT_LOCK_OVERDUE: {
    title: 'Chưa khóa tài khoản của người nghỉ việc',
    body: '{{employeeId}} bị chặn truy cập từ {{blockedOn}} nhưng việc khóa tài khoản công ty (đặt lại mật khẩu hộp thư, đăng xuất mọi phiên) vẫn chưa được ghi nhận. Vui lòng thực hiện và ghi nhận ngay.'
  },
  DEPARTURE_REVOCATION_IT_CLOSE: {
    title: 'Cần đóng thủ công các thu hồi đang xử lý',
    body: 'Việc nghỉ việc của {{employeeId}} đã bị hủy nhưng còn {{taskCount}} tác vụ thu hồi quyền đang xử lý. Vui lòng kiểm tra tại nhà cung cấp và đóng các tác vụ theo kết quả thực tế.'
  },
  TRANSFER_REVIEW_DUE: {
    title: 'Hạn rà soát công cụ của nhân viên chuyển đến',
    body: '{{employeeId}} đã chuyển đến phòng {{departmentId}}. Hạn rà soát công cụ là {{dueOn}}. (Thông báo cũ, tính năng này đã ngừng.)'
  },
  TRANSFER_GRACE_STARTED: {
    title: 'Điều chuyển phòng: thời gian giữ quyền cũ',
    body: 'MOVER: Bạn đã chuyển từ {{fromDepartmentId}} sang {{toDepartmentId}}. Bạn tạm giữ quyền phần mềm của phòng cũ đến hết {{graceEndsOn}}, sau đó các quyền này sẽ được thu hồi. · HEAD/IT_ADMIN: {{employeeId}} đã chuyển từ {{fromDepartmentId}} sang {{toDepartmentId}}. Quyền phần mềm của phòng cũ được giữ đến hết {{graceEndsOn}}, sau đó sẽ được thu hồi.'
  },
  TRANSFER_GRACE_ENDING: {
    title: 'Sắp hết thời gian giữ quyền của phòng cũ',
    body: 'Quyền phần mềm của phòng cũ sẽ được thu hồi sau {{graceEndsOn}}. Nếu cần tiếp tục dùng phần mềm nào, hãy gửi yêu cầu cấp quyền cho phòng mới trước ngày đó.'
  },
  TRANSFER_RIGHTS_REVOKING: {
    title: 'Đang thu hồi quyền của phòng cũ',
    body: 'Đang thu hồi {{rightCount}} quyền phần mềm[ của {{employeeId}}] ở phòng cũ vì đã hết thời gian giữ quyền.'
  },
  BUDGET_VERSION_AWAITING_DECISION: {
    title: 'Có ngân sách chờ bạn quyết định',
    body: 'Finance đã gửi phiên bản ngân sách năm {{year}} của {{costCenterId}} để bạn xem xét và quyết định.'
  },
  BUDGET_PROPOSAL_SUBMITTED: {
    title: 'Có đề xuất ngân sách mới',
    body: '{{costCenterId}} vừa gửi đề xuất ngân sách năm {{year}}. Vui lòng xem xét.'
  },
  BUDGET_PROPOSAL_RETURNED: {
    title: 'Đề xuất ngân sách bị trả về',
    body: 'Finance đã trả lại đề xuất ngân sách năm {{year}} của {{costCenterId}}. Lý do: {{reason}}. Vui lòng chỉnh sửa và gửi lại trước hạn nộp.'
  },
  BUDGET_VERSION_DECIDED: {
    title: 'Ngân sách đã có quyết định',
    body: 'Phiên bản ngân sách năm {{year}} của {{costCenterId}} đã được {{decision}}. Lý do: {{reason}}.'
  },
  BUDGET_VERSION_CLOSED_UNAPPROVED: {
    title: 'Phiên bản ngân sách đã bị đóng',
    body: 'Năm {{year}} đã kết thúc nhưng phiên bản ngân sách của {{costCenterId}} chưa được phê duyệt, nên đã được đóng lại.'
  },
  BUDGET_PROPOSAL_CLOSED_YEAR_END: {
    title: 'Đề xuất ngân sách đã bị đóng',
    body: 'Năm {{year}} đã kết thúc, đề xuất ngân sách của {{costCenterId}} chưa được sử dụng nên đã được đóng lại.'
  },
  BUDGET_PROPOSAL_TASK_ASSIGNED: {
    title: 'Bạn có đề xuất ngân sách cần xử lý',
    body: 'Đề xuất ngân sách năm {{year}} của {{costCenterId}} ({{departmentId}}) đã bị Finance trả về. Bạn là trưởng phòng hiện tại, vui lòng chỉnh sửa và gửi lại hoặc rút đề xuất.'
  },
  BUDGET_PROPOSAL_TASK_WAITING: {
    title: 'Đề xuất ngân sách đang chờ trưởng phòng',
    body: 'Đề xuất ngân sách năm {{year}} của {{costCenterId}} đã được trả về nhưng phòng chưa có trưởng phòng. Việc gửi lại sẽ chuyển cho trưởng phòng đầu tiên được bổ nhiệm.'
  },
  BUDGET_CYCLE_OPENED: {
    title: 'Kỳ ngân sách {{year}} đã mở',
    body: 'Vui lòng lập và gửi đề xuất ngân sách năm {{year}} của phòng bạn trước ngày {{submissionDeadline}}. Bạn có thể tải biểu mẫu đề xuất ngân sách.'
  },
  BUDGET_CYCLE_DEADLINE_MOVED: {
    title: 'Hạn nộp đề xuất ngân sách đã thay đổi',
    body: 'Hạn nộp đề xuất ngân sách năm {{year}} đã đổi từ {{previousSubmissionDeadline}} sang {{submissionDeadline}}.'
  },
  BUDGET_DEPARTMENT_CEILING_PUBLISHED: {
    title: 'Đã công bố trần ngân sách phòng',
    body: 'Trần ngân sách năm {{year}} của {{departmentId}} đã được công bố.'
  },
  BUDGET_PROPOSAL_DEADLINE_REMINDER: {
    title: 'Quá hạn nộp đề xuất ngân sách',
    body: '{{costCenterId}} chưa gửi đề xuất ngân sách năm {{year}}; hạn nộp là {{submissionDeadline}}. Vui lòng liên hệ Finance để được hướng dẫn.'
  },
  BUDGET_NO_HEAD_AT_DEADLINE: {
    title: 'Phòng chưa có trưởng phòng khi hết hạn nộp ngân sách',
    body: '{{departmentId}} chưa gửi đề xuất ngân sách năm {{year}} (hạn {{submissionDeadline}}) và hiện chưa có trưởng phòng. Finance sẽ lập ngân sách từ dữ liệu nền; Super Admin vui lòng bổ nhiệm trưởng phòng.'
  },
  BUDGET_SUBMISSION_DEADLINE_PASSED: {
    title: 'Đã hết hạn nộp đề xuất ngân sách',
    body: 'Hạn nộp đề xuất ngân sách năm {{year}} ({{submissionDeadline}}) đã qua; còn {{departmentCount}} phòng chưa gửi đề xuất.'
  },
  BUDGET_DECISION_DEADLINE_REMINDER: {
    title: 'Quá hạn quyết định ngân sách',
    body: 'Hạn quyết định ngân sách năm {{year}} ({{decisionDeadline}}) đã qua; còn {{versionCount}} phiên bản đang chờ quyết định.'
  },
  BUDGET_COST_CENTER_SETUP_DUE: {
    title: 'Phòng chưa có trung tâm chi phí',
    body: 'Phòng {{departmentId}} chưa có trung tâm chi phí cho kỳ {{year}}. Hãy thiết lập trước hạn nộp.'
  },
  BUDGET_BASELINE_VERSION_HEAD_ASSIGNED: {
    title: 'Đã có phiên bản ngân sách cho phòng bạn',
    body: 'Bộ phận tài chính đã lập ngân sách năm {{year}} của {{costCenterId}} từ số liệu nền trước khi bạn nhận chức. Hãy kiểm tra lại.'
  },
  BUDGET_NEXT_YEAR_MISSING: {
    title: 'Chưa có ngân sách năm {{year}}',
    body: 'Ngân sách năm {{year}}[ của {{costCenterCount}} trung tâm chi phí][ cho {{costCenterId}}] chưa được duyệt. Các đề nghị chi cần chờ ngân sách có hiệu lực.'
  },
  BUDGET_REVIEW_DUE: {
    title: 'Đến hạn chốt chi phí tháng {{month}}/{{year}}',
    body: 'Vui lòng chốt chi phí tháng {{month}}/{{year}} để có số liệu rà soát ngân sách.'
  },
  BUDGET_REVIEW_SUMMARY: {
    title: 'Tổng kết rà soát ngân sách {{month}}/{{year}}',
    body: 'Đã ký rà soát {{kind}} {{month}}/{{year}}. Có {{greenCount}} trung tâm ở mức xanh, {{yellowCount}} vàng, {{redCount}} đỏ và {{underCount}} dưới kế hoạch.'
  },
  BUDGET_SHARED_POOL_OVER_RESERVE: {
    title: 'Quỹ chung vượt mức dự phòng',
    body: 'Đến hết tháng {{month}}/{{year}}, phần chưa phân bổ của quỹ chung đã vượt mức dự phòng của kỳ ngân sách. Vui lòng xem xét.'
  },
  BUDGET_THRESHOLD_REACHED: {
    title: 'Ngân sách đạt {{threshold}}%',
    body: 'Mức sử dụng ngân sách năm {{year}} của {{costCenterId}} đã đạt {{threshold}}% ngân sách cơ sở.'
  },
  BUDGET_REVIEW_EXPLANATION_DUE: {
    title: 'Nhắc giải trình ngân sách',
    body: 'Vui lòng giải trình mức sử dụng ngân sách của {{costCenterId}} cho quý kết thúc tháng {{month}}/{{year}}. Hạn giải trình: {{dueOn}}.'
  },
  BUDGET_REVIEW_EXPLANATION_REQUESTED: {
    title: 'Yêu cầu giải trình ngân sách',
    body: 'Trung tâm chi phí {{costCenterId}} ở mức {{light}} trong quý kết thúc tháng {{month}}/{{year}}. Hãy giải trình trước ngày {{dueOn}}.'
  },
  BUDGET_ADJUSTMENT_REQUESTED: {
    title: 'Có điều chỉnh ngân sách chờ bạn duyệt',
    body: 'Finance đề nghị {{kind}} ngân sách năm {{year}}. Vui lòng xem xét và quyết định.'
  },
  BUDGET_ADJUSTMENT_DECIDED: {
    title: 'Điều chỉnh ngân sách đã có quyết định',
    body: 'Điều chỉnh {{kind}} năm {{year}}{{costCenterId}} đã được {{decision}}.'
  },
  GHOST_SEAT_G2_DETECTED: {
    title: 'Người đã nghỉ việc vẫn giữ suất phần mềm',
    body: '{{employeeId}} đã nghỉ việc và vẫn giữ một suất {{applicationId}}. Hãy kiểm tra để thu hồi.'
  },
  GHOST_SEAT_NEW: {
    title: 'Có suất phần mềm chờ bạn xem xét',
    body: 'Phòng {{departmentId}} có đề xuất thu hồi suất ít dùng. Hãy mở danh sách để xem chi tiết.'
  },
  GHOST_SEAT_ACTION_TIER: {
    title: 'Đề xuất thu hồi suất ở phòng bạn phụ trách',
    body: 'Đề xuất thu hồi suất tại phòng {{departmentId}} đang chờ trưởng phòng quyết định. Bạn có thể xem chi tiết.'
  },
  GHOST_SEAT_DECISION_OVERDUE: {
    title: 'Đã quá hạn xem xét thu hồi suất',
    body: 'Đề xuất thu hồi suất {{applicationId}}[ của {{employeeId}}] đã quá hạn ngày {{decisionDueOn}}.'
  },
  GHOST_SEAT_WAITING_FOR_HEAD: {
    title: 'Phòng chưa có trưởng phòng, việc đang chờ',
    body: 'Cần bổ nhiệm trưởng phòng {{departmentId}} để xử lý các đề xuất thu hồi suất đang chờ.'
  },
  GHOST_SEAT_RETURNED: {
    title: 'IT trả lại đề xuất thu hồi suất',
    body: 'IT chưa thể thu hồi suất {{applicationId}} của {{employeeId}}. Hãy xem lại và quyết định.'
  },
  GHOST_SEAT_EXEMPTION_ENDING: {
    title: 'Miễn trừ thu hồi sắp hết',
    body: 'Suất {{applicationId}} của {{employeeId}} được miễn thu hồi đến hết ngày {{exemptUntil}}. Sau đó hệ thống sẽ đánh giá lại.'
  },
  REVOCATION_UPCOMING: {
    title: 'Quyền phần mềm của bạn sắp bị thu hồi',
    body: 'Quyền dùng {{applicationId}} (gói {{planId}}) của bạn dự kiến sẽ được thu hồi sớm nhất vào ngày {{notBefore}} vì ít được sử dụng.'
  },
  REVOCATION_CANCELLED: {
    title: 'Việc thu hồi quyền đã được hủy',
    body: 'Việc thu hồi quyền dùng {{applicationId}} (gói {{planId}}) của bạn đã được hủy. Bạn tiếp tục dùng như bình thường.'
  },
  USAGE_TRACKING_NOTICE: {
    title: 'Việc sử dụng {{applicationId}} sẽ được theo dõi',
    body: 'Hoạt động được tính là: {{activityDefinition}}. Dữ liệu ghi nhận: {{dataKinds}} Mục đích: {{purpose}} Dữ liệu được lưu {{retentionMonths}} tháng.'
  },
  USAGE_SOURCE_STALE: {
    title: 'Báo cáo sử dụng đã cũ',
    body: 'Nguồn “{{source}}” của {{applicationId}} dừng ở ngày {{coverageTo}}, cách đây {{freshnessDays}} ngày. Hãy nhập báo cáo mới để tìm suất chưa dùng.'
  },
  LICENSE_EXPIRY_REMINDER: {
    title: 'Quyền phần mềm sắp hết hạn',
    body: 'EMPLOYEE: Quyền dùng {{planId}} của bạn sẽ hết hạn vào {{expectedEndDate}}. Hãy gửi yêu cầu gia hạn nếu bạn vẫn cần dùng. · HEAD: Quyền {{planId}} của {{holderEmployeeId}} sẽ hết hạn vào {{expectedEndDate}}. · IT_ADMIN: Quyền {{planId}} của {{holderEmployeeId}} sẽ hết hạn vào {{expectedEndDate}}; quyền sẽ được thu hồi nếu không gia hạn.'
  },
  RENEWAL_WINDOW_OPENED: {
    title: 'Có thể gia hạn quyền phần mềm',
    body: 'EMPLOYEE: Quyền dùng {{planId}} của bạn sẽ kết thúc vào {{expectedEndDate}}. Bạn có thể gửi yêu cầu gia hạn từ {{opensOn}}. · HEAD: Quyền {{planId}} của {{holderEmployeeId}} sẽ kết thúc vào {{expectedEndDate}}; cửa sổ gửi yêu cầu gia hạn mở từ {{opensOn}}.'
  },
  HANDOVER_CONFIRMATION_DUE: {
    title: 'Cần xác nhận bàn giao quyền',
    body: 'Việc bàn giao quyền phần mềm liên quan đến {{employeeId}} cần được xác nhận trước {{dueOn}}. (Thông báo cũ, tính năng này đã ngừng.)'
  },
  HANDOVER_CONFIRMATION_OVERDUE: {
    title: 'Quá hạn xác nhận bàn giao quyền',
    body: 'Việc xác nhận bàn giao quyền phần mềm liên quan đến {{employeeId}} đã quá hạn {{dueOn}}. (Thông báo cũ, tính năng này đã ngừng.)'
  },
  SERVICE_ACCOUNT_RESPONSIBLE_DUE: {
    title: 'Cần chuyển người phụ trách tài khoản dịch vụ',
    body: '{{employeeId}} đang phụ trách {{accountCount}} tài khoản dịch vụ và có thay đổi nhân sự hiệu lực từ {{dueOn}}. (Thông báo cũ, tính năng này đã ngừng.)'
  },
  SERVICE_ACCOUNT_RESPONSIBLE_OVERDUE: {
    title: 'Tài khoản dịch vụ chưa có người phụ trách mới',
    body: 'Đến ngày {{dueOn}}, tài khoản dịch vụ của {{employeeId}} vẫn chưa có người phụ trách mới. (Thông báo cũ, tính năng này đã ngừng.)'
  },
  ...renewalAndPolicyMessages
} as const
