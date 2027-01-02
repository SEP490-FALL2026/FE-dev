# Super Admin: ghi chú tích hợp API

## Phụ thuộc backend

- Tra cứu tự do ứng dụng và thuê bao để chuyển người phụ trách: API Guide hiện cấp `applicationList` và `subscriptionList` cho IT Admin và Finance, không cấp quyền đọc cho Super Admin. Hai lựa chọn này được khóa trong giao diện. Cần BE cung cấp hoặc xác nhận operation tra cứu dành cho Super Admin; sau đó nối picker, kiểm quyền và nghiệm thu chuyển người phụ trách. Bàn giao toàn bộ theo hồ sơ nghỉ việc/điều chuyển và lựa chọn workspace/lô bản quyền có nguồn đọc riêng.
- Các quyết định Đợt 6, bao gồm KPI-1, cần xác nhận hợp đồng máy chủ và nghiệm thu riêng như kế hoạch gốc; không tự bật chỉ từ giả định FE.

## Kiểm tra trên demo

- Đã phát hành phiên bản thông báo theo dõi số 2 với nội dung và các loại dữ liệu thu thập giữ nguyên; không yêu cầu xác nhận lại. Đây là thay đổi có lưu vào môi trường demo.
- Workspace Anthropic đã được đổi IT Admin phụ trách từ Kim Văn Tú sang Lý Minh Quân; đọc lại chi tiết xác nhận dữ liệu mới. Người phụ trách trước không xuất hiện trong danh sách IT Admin đang hoạt động, vì vậy chưa thể hoàn nguyên bằng picker hiện tại. Đây là thay đổi có lưu vào môi trường demo.
- API ứng viên kế nhiệm trả 200 cho phòng Kỹ thuật ở ngày thử nhưng danh sách ứng viên rỗng. Cần dữ liệu ứng viên hợp lệ để kiểm chọn, ghi và đổi ngày với người được chọn; danh sách rỗng không chứng minh lỗi BE.
- Đã kiểm tra trên Playwright form nghỉ việc: `WITH_LAST_DAY` ngày 04/01/2027 gọi danh sách ứng viên cho ngày 05/01/2027; `BLOCK_NOW` ngày 31/12/2026 gọi cho ngày 01/01/2027. Nút xem trước bị khóa khi bắt buộc có người kế nhiệm nhưng danh sách rỗng.
- Sau khi người dùng xác nhận cho phép test tạm, tám file test mới chạy cùng nhau đạt 19/19 ca: điều hướng thông báo; phát hành thông báo, bản nháp cũ và xác nhận lại; ứng viên kế nhiệm, ngày và điều kiện khóa gửi; trạng thái tổng quan; danh sách quyền; lọc và hành động nghỉ việc; payload chuyển người phụ trách workspace. Đã xóa tám file tạm sau khi chạy, không sử dụng test cũ. Các ca này tập trung vào phần thay đổi theo kế hoạch, không đại diện toàn bộ nghiệp vụ Super Admin.
- Smoke Playwright mở được 20 đường dẫn/trang và tab chính Super Admin. Tab quyền theo vai tải chậm trong lượt chạy hàng loạt nhưng mở thành công khi thử riêng. Smoke chỉ xác nhận trang hiển thị, không thay thế kiểm thử mọi thao tác ghi và phân quyền.
