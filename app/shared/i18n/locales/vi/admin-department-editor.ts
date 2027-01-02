export const adminDepartmentEditor = {
  editor: {
    itAdminOverLimit:
      'Đã lưu. IT Admin này hiện phụ trách {{inCharge}} phòng ban và làm thay {{substitute}} phòng ban (vượt ngưỡng khuyến nghị).',
    codePlaceholder: 'Ví dụ: ENG hoặc PEOPLE-OPS',
    namePlaceholder: 'Nhập tên phòng ban',
    functionPlaceholder: 'Mô tả chức năng, nhiệm vụ của phòng ban',
    headChoice: 'Thay đổi trưởng phòng',
    keepHead: 'Giữ nguyên trưởng phòng hiện tại',
    assignHead: 'Chọn trưởng phòng mới',
    vacateHead: 'Để trống vị trí trưởng phòng',
    chooseHead: 'Chọn trưởng phòng mới',
    chooseHeadPlaceholder: 'Chọn thành viên có vai trò Quản lý trong phòng',
    managerHelp:
      'Chỉ hiển thị thành viên của phòng có tài khoản vai trò Quản lý đã kích hoạt. Nếu chưa có, hãy cấp vai trò Quản lý ở mục Tài khoản trước.',
    vacateHelp:
      'Từ ngày hiệu lực, các yêu cầu của phòng sẽ tạm chờ đến khi có trưởng phòng mới. Trưởng phòng cũ vẫn giữ vai trò Quản lý cho tới khi được thay đổi.',
    partialSave:
      'Đã lưu thông tin phòng ban, nhưng chưa đổi được trưởng phòng. Vui lòng sửa mục được đánh dấu rồi lưu lại.',
    unknownOutcome:
      'Chưa xác định được trạng thái lưu. Vui lòng đối chiếu thông tin đã nhập với dữ liệu phòng ban mới nhất trước khi thử lại. Trưởng phòng có lịch hiệu lực trong tương lai có thể chưa hiển thị ngay.',
    latestTitle: 'Dữ liệu phòng ban mới nhất',
    review: 'Tôi đã đối chiếu với dữ liệu phòng ban mới nhất',
    readLatest: 'Tải lại dữ liệu phòng ban',
    readFailed: 'Không thể tải dữ liệu phòng ban. Vui lòng thử lại trước khi lưu tiếp.',
    errors: {
      name: 'Tên phòng ban từ 1–200 ký tự; mô tả chức năng tối đa 1.000 ký tự.',
      itAdmin: 'Vui lòng chọn IT Admin đang làm việc có tài khoản đang hoạt động.',
      headMembership: 'Vui lòng chọn nhân sự là thành viên của phòng vào ngày hiệu lực.',
      managerRequired: 'Vui lòng gán vai trò Quản lý cho nhân sự này tại mục Tài khoản trước.',
      headRole: 'Quản trị cấp cao và Người duyệt chi không thể làm trưởng phòng.',
      anotherDepartment: 'Nhân sự này đang làm trưởng phòng khác trong cùng thời gian.',
      employeeInactive: 'Nhân sự không tồn tại hoặc đã nghỉ việc.',
      date: 'Vui lòng chọn từ hôm nay trở về sau.',
      inactive: 'Phòng ban đã ngừng hoạt động. Vui lòng đóng biểu mẫu và tải lại.',
      validation: 'Vui lòng kiểm tra lại thông tin phòng ban, trưởng phòng và ngày hiệu lực.'
    }
  }
}
