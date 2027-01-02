import { dashboardManager } from './dashboard-manager'
import { dashboardEmployee } from './dashboard-employee'
import { dashboardItAdmin } from './dashboard-it-admin'
import { spendDashboard } from './dashboard-spend'
import { teamRequests } from './team-requests'

export const dashboard = {
  workAlerts: {
    title: 'Việc cần xử lý',
    countLabel: 'Việc cần xử lý ({{count}})',
    countOverflow: '99+',
    close: 'Đóng danh sách việc',
    empty: 'Bạn không có việc nào đang chờ xử lý.',
    failed: 'Không tải được nhóm công việc này.',
    retry: 'Thử lại',
    loading: 'Đang tải công việc…',
    previous: 'Trang trước',
    next: 'Trang sau',
    dueOn: 'Hạn {{date}}',
    overdue: 'Quá hạn',
    dueToday: 'Đến hạn hôm nay',
    invoice: 'Hóa đơn {{number}}',
    version: 'Năm {{year}} · Phiên bản {{number}}',
    request: 'Yêu cầu duyệt chi',
    groups: {
      overdueInvoices: 'Hóa đơn quá hạn ký',
      invoices: 'Hóa đơn chờ ký',
      discrepancies: 'Sai lệch hóa đơn đang mở',
      proposals: 'Đề xuất ngân sách chờ xử lý',
      issueVersions: 'Ngân sách chờ ban hành',
      reviseVersions: 'Ngân sách bị trả về cần sửa',
      transfers: 'Đề nghị chuyển ngân sách chờ xử lý',
      spendRequests: 'Yêu cầu chờ duyệt chi',
      reviewVersions: 'Ngân sách chờ duyệt'
    }
  },
  teamRequests,
  alerts: {
    expiring: {
      description: 'Trong vòng 30 ngày tới',
      title: 'License sắp hết hạn'
    },
    inactive: {
      description: 'Không hoạt động trong 30 ngày',
      title: 'Phần mềm chưa được sử dụng gần đây'
    },
    overLimit: {
      description: 'Vượt quá 80% số lượng đã mua',
      title: 'License sắp vượt hạn mức'
    },
    title: 'Cảnh báo cần chú ý',
    unclassified: {
      description: 'Cần kiểm tra và phân loại',
      title: 'Phần mềm chưa được phân loại'
    },
    viewAll: 'Xem tất cả'
  },
  charts: {
    actual: 'Chi phí thực tế',
    categoryTitle: 'Chi phí theo danh mục',
    costTitle: 'Chi phí phần mềm theo tháng',
    forecast: 'Chi phí dự kiến',
    totalCost: 'Tổng chi phí'
  },
  categories: {
    design: 'Thiết kế',
    infrastructure: 'Hạ tầng & máy chủ',
    other: 'Khác',
    productivity: 'Năng suất văn phòng',
    security: 'Bảo mật'
  },
  demoNotice: 'Dữ liệu minh họa dùng để duyệt giao diện',
  documentTitle: 'Tổng quan | SaaS-Sentry',
  header: {
    greeting: 'Xin chào, {{name}}!',
    notifications: 'Thông báo',
    searchLabel: 'Tìm kiếm',
    searchPlaceholder: 'Tìm phần mềm, license, nhân sự…',
    subtitle: 'Tổng quan tình hình bản quyền và chi phí công nghệ của doanh nghiệp',
    title: 'Tổng quan'
  },
  lists: {
    licenseCount: '{{count}} license',
    recentSoftware: 'Phần mềm mới được thêm',
    topSoftware: 'Top phần mềm tốn chi phí nhất'
  },
  logout: 'Đăng xuất',
  metrics: {
    cost: {
      title: 'Tổng chi phí phần mềm',
      trend: 'Giảm 8,2% so với tháng trước'
    },
    licenses: {
      title: 'Tổng số license',
      trend: 'Tăng 120 license so với tháng trước'
    },
    regionLabel: 'Chỉ số tổng quan',
    savings: {
      title: 'Tiết kiệm tiềm năng',
      trend: 'Có thể tối ưu 18,4%'
    },
    software: {
      title: 'Tổng số phần mềm',
      trend: 'Tăng 8 phần mềm so với tháng trước'
    }
  },
  mobile: {
    closeMenu: 'Đóng menu',
    openMenu: 'Mở menu'
  },
  shell: {
    personalWorkspace: 'Không gian cá nhân',
    greetingAfternoon: 'Chào buổi chiều',
    greetingEvening: 'Chào buổi tối',
    greetingMorning: 'Chào buổi sáng',
    greetingNamed: '{{greeting}}, {{name}}',
    menu: 'Menu chính',
    mascot: {
      label: 'Sentry, chim canh bản quyền. Nhấn để nghe gợi ý',
      hello: 'Mình là Sentry, chú chim canh chừng bản quyền phần mềm cùng bạn.',
      goodbye: 'Chúc bạn một ngày làm việc suôn sẻ.',
      tips: {
        employee: {
          first: 'Cần phần mềm mới? Mở Tạo yêu cầu để gửi đề xuất.',
          second: 'Hạn dùng của từng phần mềm nằm trong mục Quyền sử dụng.'
        },
        manager: {
          first: 'Nhu cầu của nhân viên đang chờ bạn ở mục Duyệt nhu cầu.',
          second: 'Rà soát suất không sử dụng giúp phòng tiết kiệm chi phí.'
        },
        'it-admin': {
          first: 'Việc cấp phát và thu hồi đang chờ nằm ở mục Tác vụ cấp phát / thu hồi.',
          second: 'Nhập dữ liệu sử dụng định kỳ để phát hiện suất bỏ trống.'
        },
        finance: {
          first: 'Kiểm tra cam kết và hóa đơn mua trước khi rà soát ngân sách.',
          second: 'Sai lệch hóa đơn nên được xử lý sớm để số liệu khớp.'
        },
        'spending-approver': {
          first: 'Các khoản chi cần quyết định nằm ở Hàng chờ duyệt.',
          second: 'Đề xuất ngân sách năm của các phòng nằm ở mục Duyệt ngân sách năm.'
        },
        'super-admin': {
          first: 'Kiểm tra Phòng ban và Nhân sự trước khi mời tài khoản mới.',
          second: 'Giám sát quy trình cho biết bước nào đang bị tắc.'
        }
      }
    },
    workspace: 'Vai trò'
  },
  navigation: {
    alerts: 'Cảnh báo',
    costs: 'Chi phí',
    label: 'Điều hướng dashboard',
    licenses: 'Giấy phép',
    optimize: 'Tối ưu chi phí',
    overview: 'Tổng quan',
    people: 'Nhân sự',
    reports: 'Báo cáo',
    settings: 'Cài đặt',
    software: 'Phần mềm',
    usageSources: 'Dữ liệu sử dụng',
    vendors: 'Nhà cung cấp',
    deptCatalog: 'Danh mục theo phòng'
  },
  optimization: {
    action: 'Xem chi tiết',
    description: 'Bạn có 18 bản quyền chưa dùng và 15 suất chưa cấp.',
    savings: 'Ước tính tiết kiệm được: {{amount}}',
    title: 'Gợi ý tối ưu chi phí'
  },
  savings: {
    action: 'Xem chi tiết',
    period: 'trong 30 ngày qua',
    title: 'Tiết kiệm được phát hiện'
  },
  itAdmin: dashboardItAdmin,
  employee: dashboardEmployee,
  ...spendDashboard,
  manager: dashboardManager
} as const
