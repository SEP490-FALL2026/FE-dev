export const adminImportImpact = {
  importImpact: {
    title: 'Dự kiến ảnh hưởng của đợt nhập',
    unplaced: 'Nhân viên mới chưa xếp phòng',
    unplacedHelp: 'Bạn có thể xếp phòng cho các nhân sự này sau khi hoàn tất nhập.',
    byDepartment: 'Nhân viên mới theo phòng ban',
    missingHeads: 'Phòng ban chưa có trưởng phòng',
    missingHeadsHelp: 'Các yêu cầu từ những phòng ban này sẽ tạm chờ cho đến khi có trưởng phòng.',
    reviewTitle: 'Nhân viên cần rà soát: {{count}}',
    reviewHelp:
      'Các nhân viên này hiện đang được cấp bản quyền nhưng không có trong tệp. Việc nhập sẽ không tự đánh dấu họ nghỉ việc.',
    reviewShown: 'Đang hiển thị {{shown}} / {{total}} nhân viên.',
    seats: '{{count}} suất bản quyền đang cấp'
  }
} as const
