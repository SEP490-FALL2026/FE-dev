import { adminDepartmentEditor } from './admin-department-editor'

export const adminOrganization = {
  itCoverage: 'Phân công xử lý IT hiện tại',
  itSubstitute: 'IT được chỉ định làm thay',
  itAdminUnavailable: 'IT phụ trách hiện không dùng được.',
  coverageStates: { IN_CHARGE: 'IT phụ trách xử lý', SUBSTITUTE: 'IT làm thay xử lý', NONE: 'Chưa có IT xử lý' },
  itSubstitutes: {
    title: 'IT Admin làm thay',
    hint: 'Chỉ định IT Admin làm thay tạm thời khi IT Admin phụ trách phòng ban hiện không khả dụng.',
    appoint: 'Chỉ định IT làm thay',
    appointTitle: 'Chỉ định IT Admin làm thay cho phòng ban',
    appointSubmit: 'Chỉ định làm thay',
    end: 'Kết thúc làm thay',
    endTitle: 'Kết thúc chỉ định IT Admin làm thay',
    endConfirm: 'Kết thúc phân công IT làm thay tạm thời của {{name}} cho phòng ban này?',
    endSubmit: 'Kết thúc làm thay',
    stateFilter: 'Trạng thái phân công',
    states: {
      ALL: 'Tất cả',
      ACTIVE: 'Đang hiệu lực',
      ENDED: 'Đã kết thúc'
    },
    substituteLabel: 'IT Admin làm thay',
    substitutePlaceholder: 'Chọn IT Admin đang làm việc',
    reasonLabel: 'Lý do',
    reasonPlaceholder: 'Nêu rõ lý do cần chỉ định IT Admin làm thay (1–500 ký tự)',
    replacedLabel: 'Làm thay cho',
    appointedAt: 'Thời điểm chỉ định',
    endedAt: 'Thời điểm kết thúc',
    endCause: 'Lý do kết thúc',
    endCauses: {
      MANUAL: 'Kết thúc thủ công',
      IN_CHARGE_RECOVERED: 'IT phụ trách đã hoạt động lại',
      IN_CHARGE_CHANGED: 'Đã đổi IT phụ trách',
      SUBSTITUTE_UNUSABLE: 'IT làm thay không còn khả dụng',
      DEPARTMENT_DEACTIVATED: 'Phòng ban đã ngừng hoạt động'
    },
    emptyTitle: 'Chưa có phân công IT làm thay',
    emptyHint: 'Lịch sử chỉ định IT Admin làm thay cho phòng ban này sẽ hiển thị tại đây.'
  },
  ...adminDepartmentEditor,
  title: 'Cơ cấu tổ chức',
  subtitle: 'Quản lý phòng ban và trưởng phòng.',
  departments: 'Phòng ban',
  createDepartment: 'Tạo phòng ban',
  editDepartment: 'Sửa phòng ban',
  departmentDetails: 'Thông tin phòng ban',
  code: 'Mã phòng ban',
  name: 'Tên',
  function: 'Chức năng',
  description: 'Mô tả',
  status: 'Trạng thái',
  search: 'Tìm phòng ban',
  searchPlaceholder: 'Nhập tên hoặc mã phòng ban',
  allStatuses: 'Tất cả trạng thái',
  head: 'Trưởng phòng',
  successor: 'Người kế nhiệm',
  itAdmin: 'Quản trị viên công nghệ thông tin phụ trách',
  itAdminId: 'Quản trị viên công nghệ thông tin phụ trách',
  employeeId: 'Nhân viên',
  candidateIdPlaceholder: 'Chọn nhân viên bên dưới',
  costCenter: 'Trung tâm chi phí',
  members: 'Thành viên',
  addEmployee: 'Thêm nhân viên',
  addEmployeeHelp: 'Chọn nhân viên chưa xếp phòng. Nhân viên đã có phòng cần được điều chuyển theo quy trình.',
  chooseEmployee: 'Chọn nhân viên',
  unassigned: 'Chưa chỉ định',
  unknown: 'Trạng thái chưa xác định',
  back: 'Về danh sách phòng ban',
  viewDepartment: 'Xem {{name}}',
  viewDetails: 'Chi tiết',
  responsibilities: 'Người phụ trách',
  needsAttention: 'Cần bổ sung',
  noFunction: 'Chưa có mô tả chức năng.',
  memberSince: 'Tham gia từ',
  actionsLabel: 'Thao tác',
  effectiveFrom: 'Có hiệu lực từ',
  hrBasis: 'Căn cứ nhân sự',
  basis: { type: 'Loại văn bản', reference: 'Số tham chiếu', issuer: 'Người ban hành', issuedOn: 'Ngày ban hành' },
  departmentStatus: { ACTIVE: 'Đang hoạt động', INACTIVE: 'Đã ngừng dùng' },
  memberStatus: { ACTIVE: 'Đang làm việc', TERMINATED: 'Đã chấm dứt' },
  workState: {
    WORKING: 'Đang làm việc',
    ON_LONG_LEAVE: 'Nghỉ dài hạn',
    HANDING_OVER: 'Đang bàn giao',
    LEFT: 'Đã nghỉ việc'
  },
  warnings: {
    MISSING_HEAD: 'Chưa có trưởng phòng',
    MISSING_IT_ADMIN: 'Chưa có quản trị viên công nghệ thông tin có thể đảm nhiệm',
    MISSING_COST_CENTER: 'Chưa có trung tâm chi phí'
  },
  actions: {
    deactivate: 'Ngừng dùng phòng ban',
    assignHead: 'Chỉ định trưởng phòng',
    vacateHead: 'Để trống trưởng phòng',
    designateSuccessor: 'Chỉ định người kế nhiệm',
    clearSuccessor: 'Rút người kế nhiệm'
  },
  actionHelp: {
    deactivate:
      'Phòng ngừng dùng không nhận thành viên hoặc trưởng phòng mới. Hệ thống kiểm tra nhân sự, việc đang mở và nghĩa vụ thanh toán.',
    assignHead:
      'Chọn người là thành viên vào ngày hiệu lực, từ hôm nay trở đi. Trưởng phòng cũ kết thúc vào ngày trước đó. Hệ thống kiểm tra điều kiện khi lưu.',
    vacateHead:
      'Phòng không có trưởng phòng từ ngày đã chọn, từ hôm nay trở đi. Yêu cầu của phòng chờ có kiểm soát tới khi có trưởng phòng mới.',
    designateSuccessor:
      'Người kế nhiệm phải bắt đầu sau hôm nay và là thành viên vào ngày đó. Phòng phải có trưởng phòng hiện tại.',
    clearSuccessor:
      'Rút người kế nhiệm trong tương lai. Trưởng phòng hiện tại tiếp tục mà không có ngày kết thúc dự kiến.'
  },
  candidateHelp:
    'Duyệt tài khoản hoạt động hoặc tìm nhân viên chưa có tài khoản theo tên hay mã. Không chọn quản trị viên hệ thống. Hệ thống kiểm tra thành viên vào ngày hiệu lực khi lưu.',
  itAdminHelp:
    'Danh sách gồm các tài khoản quản trị viên công nghệ thông tin đang hoạt động và đã kích hoạt. Hệ thống kiểm tra điều kiện khi lưu. Chọn Chưa chỉ định để bỏ chỉ định.',
  headHistory: 'Lịch sử trưởng phòng',
  viewHeadHistory: 'Xem lịch sử trưởng phòng',
  openingHeadHistory: 'Đang mở lịch sử…',
  noHistory: 'Chưa có lịch sử trưởng phòng',
  historyLimited: 'Chỉ có thể xem lịch sử trưởng phòng gần đây tại đây.',
  ongoing: 'Đang hiệu lực',
  membersHelp: 'Thành viên được đọc từ hồ sơ nhân sự. Ghi nhận sự kiện nhân sự để thay đổi phòng ban.',
  hasEmail: 'Đã có email công việc',
  noEmail: 'Chưa có email công việc',
  ui: {
    eyebrow: 'Cơ cấu tổ chức',
    listCount: '{{count}} phòng ban',
    noMatchTitle: 'Không có phòng ban phù hợp',
    noMatchHint: 'Thử đổi từ khóa hoặc bộ lọc để xem thêm phòng ban.',
    emptyTitle: 'Chưa có phòng ban nào',
    emptyHint: 'Phòng ban được tạo sẽ xuất hiện tại đây.',
    pickUnplacedEmployee: 'Chọn nhân viên chưa có phòng, gõ tên hoặc mã để tìm',
    noUnplacedEmployees: 'Không còn nhân viên nào chưa có phòng ban',
    pickHeadChange: 'Chọn trưởng phòng mới, gõ để tìm',
    pickHead: 'Chọn trưởng phòng, gõ tên hoặc mã để tìm',
    noHeadCandidates: 'Không có nhân viên phù hợp làm trưởng phòng',
    pickItAdmin: 'Chọn quản trị viên công nghệ thông tin, gõ để tìm',
    noItAdminMatch: 'Không tìm thấy quản trị viên phù hợp',
    noMembersTitle: 'Phòng chưa có thành viên',
    noMembersHint: 'Thêm nhân viên vào phòng để họ xuất hiện trong danh sách này.'
  }
}
