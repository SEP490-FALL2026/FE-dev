export const parameterPresentation = {
  usingDefault: 'Đang dùng mặc định',
  customized: 'Đã tùy chỉnh',
  notChanged: 'Chưa có thay đổi',
  unknownName: 'Tham số khác',
  unknownDescription: 'Tham số này chưa có mô tả hiển thị.',
  unknownUnit: 'Đơn vị chưa xác định',
  currentlyApplied: 'Đang áp dụng',
  noLongerApplied: 'Đã ngừng áp dụng',
  historyTitle: 'Lịch sử · {{name}}',
  validFrom: 'Áp dụng từ',
  validUntil: 'Áp dụng đến',
  units: {
    workingDays: 'Ngày làm việc',
    steps: 'Bước xử lý',
    minutesPerDay: 'Phút mỗi ngày',
    monthOfYear: 'Tháng trong năm',
    days: 'Ngày',
    minutes: 'Phút',
    hours: 'Giờ',
    months: 'Tháng',
    percent: 'Phần trăm',
    basisPoints: 'Điểm cơ bản'
  },
  definitions: {
    approvalSla: {
      name: 'Thời hạn xử lý phê duyệt',
      description: 'Thời hạn tính theo ngày làm việc cho mỗi bước phê duyệt.'
    },
    backlogAlert: {
      name: 'Ngưỡng cảnh báo tồn đọng',
      description: 'Số bước xử lý tối đa trước khi hệ thống cảnh báo tồn đọng.'
    },
    activityWindow: {
      name: 'Ngưỡng hoạt động mỗi ngày',
      description: 'Số phút sử dụng mỗi ngày để tính là có hoạt động trên phần mềm.'
    },
    fiscalYearStart: {
      name: 'Tháng bắt đầu năm tài chính',
      description: 'Tháng được chọn làm mốc bắt đầu năm tài chính.'
    },
    spendSubmissionWait: {
      name: 'Thời hạn chờ trình duyệt chi',
      description: 'Thời hạn tính theo ngày làm việc để trình yêu cầu duyệt chi.'
    },
    transferReview: {
      name: 'Thời hạn rà soát sau điều chuyển',
      description: 'Thời hạn rà soát lại quyền phần mềm sau khi nhân viên chuyển phòng ban.'
    }
  }
} as const
