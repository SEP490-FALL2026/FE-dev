# IT Admin, Finance và Spending Approver — contract ngày 28/11/2026

Phạm vi: chuyển các chức năng đang có sang docs W1/W2/W3. Giữ navigation và shell hiện tại, không mở thêm màn hình cho các API chỉ xuất hiện trong docs.

## Nguồn contract

- Docs HEAD `3809428`; Swagger tại `https://wdp.novaproj.site/api/docs-json` trả HTTP 200, 472 operation.
- Fingerprint Swagger khớp manifest docs: `65f3641e9ca8496dd997df3d349889badb986e67a06828aed3329278d3d04160`.
- Dùng client Orval đã sinh từ Swagger hiện hành; không sửa tay generated, không đổi cấu hình nguồn API.
- `pnpm api:validate` pass. Nội dung lịch sử về nguồn YAML trong các handover cũ không mô tả cấu hình Orval hiện tại.

## Các luồng đã chuyển

| Role              | Chức năng đang có                    | Điều chỉnh                                                                                                                                                          |
| ----------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IT Admin          | Danh sách phòng ban                  | Chỉ phòng được phân công hoặc được chỉ định thay thế; không nhận phòng trống vào hàng đợi chung.                                                                    |
| IT Admin          | Tạo subscription                     | Giá tháng và workspace; người tạo phụ trách; không cho chọn lại người phụ trách hoặc primary. K1 không tạo subscription.                                            |
| IT Admin          | Kho và mua K4                        | Đọc/tạo lô license, nhập key vào lô, tối đa 200 key/lần; K1 đọc quyền theo plan.                                                                                    |
| IT Admin          | Sửa subscription                     | Không gửi `purchasedQuantity`, primary hoặc người phụ trách qua PATCH; khóa ghi nếu không phải IT phụ trách.                                                        |
| IT Admin          | Ghi nhận gia hạn                     | Payload theo từng dòng; kiểm quyền phụ trách, thời điểm điều chỉnh và dữ liệu mới nhất trước khi gửi.                                                               |
| IT Admin          | Tạo/bàn giao thiết bị                | Backend sinh asset code; gửi loại thiết bị, tình trạng cài collector và kết quả gỡ phần mềm khi đổi người giữ. Cho phép tạo thiết bị chưa bàn giao.                 |
| IT Admin          | Hóa đơn                              | Liên kết đợt mua seat, dòng subscription hoặc lô license trong luồng hiện có. Subscription nộp lại theo người phụ trách hiện tại; hóa đơn Request giữ người đã nộp. |
| Finance           | Tổng hợp ngân sách                   | Thay DTO/API viết tay bằng Orval; hiển thị running uncommitted, quyền chưa có giá và phân loại shared pool. Baseline dùng khóa subscription + plan.                 |
| Finance           | Hóa đơn và đối soát                  | Nhãn SEAT_PURCHASE/LICENSE_LOT, NO_EXPECTED_AMOUNT và kết cục rà soát tỷ giá; cộng tiền bằng decimal chính xác.                                                     |
| Finance           | Điều chỉnh ngân sách/kỳ subscription | Nối mutation tạo điều chỉnh còn thiếu; đọc kỳ điều chỉnh bằng Orval và không che lỗi 404/409 ngoài các trạng thái đã được mô tả.                                    |
| Spending Approver | Chi tiết duyệt chi                   | Hiển thị khoản trả nhà cung cấp đến kỳ gia hạn và số seat theo bậc mua khi có.                                                                                      |
| Spending Approver | Duyệt hàng loạt                      | RETRYABLE được báo kết quả một phần, giữ lựa chọn để thử lại, không báo thành công toàn bộ. Giữ checklist và lý do từ chối.                                         |
| Spending Approver | Ngân sách                            | Running uncommitted/shared pool, commitment năm trước đã giải phóng và lỗi giữ commitment theo mã ổn định.                                                          |

Mã cũ không còn được màn hình nào sử dụng (duyệt nhu cầu của Spending Approver, các dòng ZBB/import/ceiling và màn hình Finance renewal chưa gắn navigation) đã được loại bỏ. Không xóa hoặc thêm chức năng đang dùng để thay đổi phạm vi sản phẩm.

Trong luồng danh mục Finance, chọn gói K4 sẽ đọc danh sách/chi tiết lô license thay cho subscription cũ. Form gia hạn IT gửi dòng nhận phần thiếu và bằng chứng mức seat tối thiểu của workspace khi `shortfall > 0`.

## Giới hạn contract cần backend bổ sung

`subscriptionGet` khai báo `lines[]` không có `updatedAt`, trong khi `subscriptionLineUpdate` và các thao tác điều chỉnh sổ seat bắt buộc `expectedUpdatedAt` của dòng. DTO trả sau mutation có phiên bản, nhưng chưa có API đọc độc lập cung cấp nó. Vì vậy form không gửi phiên bản subscription thay cho phiên bản dòng; phần sửa giá dòng chưa được mở. Docs diễn giải có phiên bản dòng, nhưng Swagger hiện hành chưa khai báo trong response đọc này.

## Phạm vi kiểm chứng

Các test contract tập trung kiểm payload, quyền phụ trách, phân trang đợt mua seat, liên kết hóa đơn, RETRYABLE, dữ liệu gia hạn thay đổi trước khi lưu và decimal vượt safe integer. Kết quả lệnh rộng hơn được lưu trong `../.it-finance-approvals-validation/` của workspace gốc. Chưa kiểm chứng luồng có đăng nhập trên backend hoặc giao diện desktop/mobile bằng trình duyệt.

- 52 test trọng tâm pass, gộp lượt chạy cuối và lượt chạy lại 5 file sau khi sửa selector form trong portal.
- Build production và client bundle budget pass: 221 chunk, chunk lớn nhất 345,50 kB.
- ESLint phạm vi chỉnh sửa pass, không có warning. `git diff --check` pass.
- Typecheck toàn repo giảm từ 231 xuống 96 lỗi; không còn lỗi trong IT Admin, Finance, Approvals và entity budget mới. 96 lỗi còn lại thuộc Super Admin, e2e/Playwright và fixture ngoài phạm vi.
- `pnpm check` dừng tại 10 file format tồn tại trước nhiệm vụ. Bộ test rộng của ba role chưa pass: vẫn có các case kiểm API/UI cũ và fixture không theo contract hiện hành. Không coi lượt test tập trung là bằng chứng toàn repo đã xanh.
- Đối chiếu hash xác nhận 484 file ngoài phạm vi (Employee, Manager, Super Admin, entity device/request và shell) giữ nguyên; các file rule được bảo vệ, cấu hình Orval và dependency không bị sửa.
