export const itEvidence = {
  title: 'Tệp bằng chứng',
  hint: 'Đính kèm 1–{{maxFiles}} tệp PDF, PNG, JPEG hoặc WebP trong giới hạn dung lượng hiện hành của tổ chức. Ghi chú không bắt buộc.',
  purchaseHint:
    'Đính kèm chứng từ PDF, PNG hoặc JPEG trong giới hạn dung lượng hiện hành của tổ chức. Có thể thêm tối đa {{maxFiles}} tệp trong giới hạn 20 tệp của hồ sơ.',
  invalid: 'Chọn tối đa {{maxFiles}} tệp hợp lệ, không rỗng và đúng định dạng cho phép.',
  tooLarge: 'Tệp vượt giới hạn tải lên hiện hành là {{maxSizeMb}} MB. Hãy chọn tệp nhỏ hơn.',
  required: 'Đính kèm ít nhất một tệp bằng chứng đã tải xong.',
  rejected: 'Kiểm tra tệp bằng chứng trước khi thử lại.',
  clearSelection: 'Xóa lỗi chọn tệp',
  remove: 'Bỏ {{name}}',
  download: 'Mở tệp',
  empty: 'Chưa có tệp bằng chứng.',
  note: 'Ghi chú (không bắt buộc)',
  uploadFailed: 'Không tải được tệp. Bỏ và chọn lại tệp để thử lại.',
  problems: {
    TOO_MANY: 'Chỉ đính kèm tối đa {{maxFiles}} tệp.',
    DUPLICATE: 'Một tệp được chọn hai lần.',
    NOT_FOUND: 'Không thấy tệp hoặc tệp do người khác tải lên. Hãy tải lại.',
    PURPOSE_MISMATCH: 'Tệp không phải bằng chứng của bước này. Hãy tải lại.',
    ALREADY_ATTACHED: 'Tệp đã được dùng làm bằng chứng. Hãy tải tệp mới.',
    NOT_READY_TO_ATTACH: 'Tệp chưa sẵn sàng. Bỏ và tải lại tệp.',
    NOT_APPLICABLE: 'Bước này không cần tệp bằng chứng. Hãy tải lại dữ liệu hồ sơ.'
  },
  states: { uploading: 'Đang tải lên', ready: 'Sẵn sàng', error: 'Tải lên thất bại. Bỏ và chọn lại tệp.' }
}
