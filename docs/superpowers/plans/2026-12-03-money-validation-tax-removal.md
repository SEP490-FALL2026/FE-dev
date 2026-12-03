# Hiển thị tiền VND, giới hạn nhập và gỡ khai báo thuế

Yêu cầu cuối cùng: nhập tiền từ 1 đến 1.000.000.000.000; hiển thị số đầy đủ và hậu tố VND trong ô nhập, bảng, thẻ, biểu đồ và tooltip. Không dùng ₫/VNĐ hoặc rút gọn N, Tr, K, M, B. VND là thay đổi hiển thị; giữ nguyên currency, nội dung request và cách điền dữ liệu hiện có. Gỡ khai báo thuế nhà cung cấp ở Finance.

- [x] Giới hạn chính xác dùng chung; không cắt chuỗi dán thành số tiền khác; giữ phân tách hàng nghìn và con trỏ.
- [x] Validate các ô tiền và handler gửi form của Finance, IT Admin, Manager; giữ trường tùy chọn được để trống.
- [x] Format VND đầy đủ trong VI/EN và nới nhãn biểu đồ. Giữ dữ liệu/nghiệp vụ tiền tệ hiện có.
- [x] Gỡ màn hình, menu, khóa điều hướng, liên kết thông báo và bản dịch riêng của khai báo thuế. Không sửa generated API.
- [x] Terra điều phối Luna triển khai và review; kiểm thử chạy tuần tự với một worker.
- [x] Hoàn tất typecheck, lint, định dạng và build bản cuối.

## MCP Playwright trên giao diện thực

Đã đăng nhập tài khoản thực đủ 6 role và đọc dữ liệu backend đang cấu hình. Chỉ mở form và nhập thử; không tạo, lưu, gửi hay phê duyệt bản ghi nghiệp vụ thử. Không lưu mật khẩu/token vào tài liệu hoặc source.

| Role            | Màn hình đã kiểm tra                                                                                                                           |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Finance         | Tổng quan, tạo kỳ, chỉnh phiên bản 2027, dự phòng theo số tiền, điều chỉnh ngân sách, sai lệch hóa đơn, chi ngoài quy trình, đường dẫn thuế cũ |
| IT Admin        | Danh mục/thêm gói, kho seat/lô license, form hóa đơn thực, kỳ gia hạn; hai tài khoản theo phạm vi dữ liệu hiện tại                             |
| Manager         | Tổng quan, ngân sách năm, form đề xuất, danh sách rà soát                                                                                      |
| Người duyệt chi | Tổng quan, biểu đồ, bảng ngân sách năm                                                                                                         |
| Employee        | Chọn phần mềm/gói, danh sách và chi tiết yêu cầu; giá 400.000 VND và 400,000 VND khi đổi ngôn ngữ                                              |
| Super Admin     | Tổng quan, tham số vận hành; đơn vị số là ngày, số lượng hoặc %, không có ô nhập tiền                                                          |

Đã thao tác 13 ô tiền truy cập được: trần năm, dự phòng kho chung, số cơ sở, dự phòng phiên bản, tiền điều chỉnh, chênh lệch hóa đơn, giá tham chiếu, bốn ô tiền hóa đơn, giá tháng gia hạn và tiền đề xuất Manager. Mỗi ô thử 0, 1, 1.000.000.000.000, 1.000.000.000.001 và đối chiếu native validity Chromium. Ngoài ra thử gõ từng phím, xóa, clipboard có phân tách, số âm, số mũ, số dưới 1 và chuỗi quá dài. Nút tạo kỳ bị khóa khi tiền không hợp lệ.

Chữ SVG biểu đồ đã hiển thị 400.000 VND, 625.000 VND, 99.000.000 VND, 100.000.000 VND; không còn ký hiệu ₫ hoặc viết tắt. Viewport 390px không tràn ngang; nhãn tiền nằm trong viewport. Ảnh bằng chứng tại C:/fe_capstone/.playwright-mcp/: money-approver-full-amounts.png, money-approver-full-mobile.png, money-finance-full-amounts.png, money-finance-full-mobile.png và ảnh các form.

Giới hạn UI: kỳ ngân sách thực đang khóa nên không sửa kỳ qua nút thông thường; Manager chưa có kỳ rà soát; chi ngoài quy trình không có hồ sơ mở. Một số thao tác IT phụ thuộc người phụ trách/ngày mở điều chỉnh. Không tạo dữ liệu giả hoặc bỏ qua ràng buộc để đánh dấu đã kiểm tra; các trường hợp này được kiểm tra thêm bằng code/test liên quan.

Đường dẫn ?tab=vendor-tax về tổng quan Finance; không còn menu khai báo thuế.

## Kiểm tra tự động

Bản định dạng cuối đã chạy 16 file / 91 test: 89 đạt ở lượt đầu; hai test có dự phòng 0 cũ được chỉnh setup sang giá trị hợp lệ, vẫn giữ ngoại tệ và kiểm tra giữ nháp khi lưu lỗi. Chạy lại hai file đạt 9/9. Trước đó đã kiểm tra rộng các tính năng tiền Finance/IT/Manager và thành phần dùng chung.

Kiểm tra bổ sung Employee đạt 7/7, tổng cộng 98 test liên quan đã được xác minh qua các lượt chạy cuối. Typecheck toàn dự án đạt; lint và định dạng toàn bộ file sửa đạt. Build production đạt; kiểm soát bundle đạt với 227 chunk, chunk lớn nhất 484,13 kB. Console của màn Finance kiểm tra cuối không có lỗi.

Kiểm tra toàn repo ở lượt trước còn lỗi có sẵn: snapshot HEAD tái hiện 14 lỗi test thông báo Employee; Prettier toàn repo báo 46 file không thuộc phần sửa. Không chỉnh tài liệu quy tắc được bảo vệ hoặc hợp đồng API tự sinh.
