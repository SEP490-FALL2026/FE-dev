# Rà soát kho và việc kho của IT Admin

## Phạm vi

- `app/features/dashboard/it-admin/stock-review/` triển khai hai màn trong một hàng điều hướng với bản dịch `it-stock.ts` ở VI và EN.
- `stockReviewList` mặc định tháng đã kết thúc gần nhất theo `Asia/Ho_Chi_Minh`, cùng múi giờ màn điều chỉnh thuê bao đang dùng. Bộ lọc gửi `year`, `month` và trang hợp lệ. Bảng giữ thứ tự từ máy chủ. Chi tiết có chi phí theo cửa sổ điều chỉnh, phòng ban có chỗ vừa trống và ngày kết thúc quyền. Số liệu chi phí, tỷ lệ và cờ vượt ngưỡng lấy từ API.
- `stockIdleTaskList` mặc định `mine=true` và `state=OPEN`. Tháng, trạng thái, phạm vi phân công và trang lưu trong URL. Liên kết đến một việc cụ thể dùng danh sách phân trang do hợp đồng hiện tại chưa có endpoint đọc theo ID. Khi có tháng của việc, URL có thể dùng `taskMonth` để giảm phạm vi truy vấn.
- `stockIdleTaskOutcome` chỉ khả dụng khi `/me` xác nhận vai IT Admin và ID hồ sơ người đăng nhập khớp người được giao việc đang mở. Form chỉ gửi `outcome` và `note` đã cắt khoảng trắng. Khi lỗi, nội dung nhập được giữ để sửa hoặc kiểm tra trạng thái. Phản hồi không xác định khóa nút lưu cho đến khi có kết quả đọc lại. Ghi thành công làm mới danh sách việc và kết quả rà soát.

## Kiểm chứng

- Suite Vitest/MSW đi qua API client thật với dữ liệu phản hồi kiểm soát. Các ca kiểm tra tập trung vào tháng đã qua, bộ lọc và phân trang, số liệu và phòng ban do API trả, quyền ghi theo người được giao, liên kết việc qua nhiều trang, giữ bản nháp khi lỗi, xác minh trạng thái khi mất phản hồi và cập nhật bộ nhớ đệm sau khi lưu.
- Lệnh `pnpm exec vitest run app/features/dashboard/it-admin/stock-review/views/it-stock-review-view.test.tsx` ở bước RED báo thiếu view trước khi triển khai. Lần kiểm chứng cuối chạy thành công cả chín ca.
- ESLint và Prettier chạy riêng cho slice kho và hai tệp bản dịch đều thành công.
- Lần `pnpm typecheck` trong lúc hợp nhất không báo lỗi ở slice kho. Lệnh dừng tại chỗ hợp đồng ngân sách đã sinh lại và mục đăng ký trình tải namespace đang được cập nhật trong lượt hợp nhất. Kết quả typecheck cuối thuộc đợt kiểm tra tích hợp chung.
