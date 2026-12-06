# Luồng chạy từng màn — Finance và Spending Approver

Cập nhật ngày 02/12/2026 theo điều hướng web và API của hai vai. URL dùng `?tab=<màn>&id=<id>` dưới `/dashboard/finance` hoặc `/dashboard/spending-approver`. Danh sách màn nằm trong [finance-nav.ts](../app/features/dashboard/finance/finance-nav.ts) và [approvals-nav.ts](../app/features/dashboard/approvals/approvals-nav.ts).

Cả hai vai mở thư viện chính sách qua `tab=policies`.

## A. Spending Approver

| Màn                              | Luồng                                                                                                                                                                                                                                                                       |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tổng quan (`overview`)           | Xem lượng việc chờ duyệt chi và ngân sách chờ quyết.                                                                                                                                                                                                                        |
| Hàng đợi (`queue`)               | Xem Request, lô trình chi và thẻ đánh giá hồ sơ theo mức. Thẻ dùng `decisionAnalysisList` và API đánh giá của Request hoặc phiếu.                                                                                                                                           |
| Chi tiết Request (`request`)     | Xem kết quả kiểm tra ngân sách, checklist và thẻ đánh giá. Quyết theo Request bằng `spendApprovalDecide`, hoặc theo người trong Request nhóm bằng `spendApprovalLineDecide`. Khi đối chiếu chính sách yêu cầu xác nhận lần hai, người duyệt xử lý trước khi gửi quyết định. |
| Chi tiết lô (`batch`)            | Trưởng phòng trình lô. Người duyệt chi có thể quyết từng yêu cầu hoặc dùng một checklist để quyết các mục đã chọn qua `spendBatchDecide`. Hệ thống trả kết quả theo từng mục.                                                                                               |
| Chi tiết phiếu (`ticketId=<id>`) | Các mục `ONE_STEP` của cùng phiếu dùng một checklist và có thể quyết cùng lúc qua `requestTicketSpendDecide`. Mục `VIA_HEAD` do trưởng phòng trình lô và có thể được quyết từ chi tiết yêu cầu hoặc từ đợt đề nghị chi.                                                     |
| Ngân sách năm (`annual-budget`)  | Chọn phiên bản, xem đề xuất và số tiền rồi chọn Duyệt hoặc Trả về sửa qua `budgetVersionDecide`. Lịch sử mở ở `version-history`.                                                                                                                                            |
| Ngân sách trong năm (`in-year`)  | **Điều chỉnh** mở chi tiết `id=adjustment:<id>` để duyệt hoặc từ chối qua `budgetAdjustmentDecide`. **Kỳ rà soát** mở `id=period:<id>` để đọc kỳ Finance đã chốt. Mục sự kiện hạn thuê bao dùng để xem sự cố.                                                               |
| Theo dõi chi (`monitor`)         | Xem Request và lịch sử quyết định.                                                                                                                                                                                                                                          |

## B. Finance

| Màn                                                                                | Luồng                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tổng quan (`overview`)                                                             | Xem số liệu chi, ngân sách và các việc cần xử lý.                                                                                                                                              |
| Trung tâm chi phí (`cost-centers`)                                                 | Tạo, đổi tên, ngừng Cost Center và xem ngân sách hiệu lực, phiên bản, cam kết của phòng.                                                                                                       |
| Kỳ lập ngân sách (`budget-cycles`)                                                 | Tạo kỳ với **Trần năm**, **Dự phòng kho dùng chung** và hạn nộp. Xem số liệu nền qua `budgetCycleBaseline` và số tổng hợp qua `budgetCyclePackage`. Kỳ khóa sau hạn nộp.                       |
| Đề xuất năm (`annual-proposals`)                                                   | Đọc đề xuất BM-10, giải trình và tệp đính kèm. Trả lại kèm lý do hoặc sang bước lập phiên bản.                                                                                                 |
| Phiên bản ngân sách (`budget-negotiation`)                                         | Lập số cơ sở và dự phòng cho phòng, đính kèm chứng từ, rồi gửi Người duyệt chi qua `budgetVersionSend` khi kỳ đã khóa. Lịch sử mở ở `version-history`.                                         |
| Lô trình chi (`spend-batches`), Theo dõi yêu cầu (`request-monitor`)               | Finance theo dõi Request và lô ở chế độ chỉ đọc. Nhãn `SENT_TO_FINANCE` dành cho dữ liệu lịch sử.                                                                                              |
| Cam kết (`commitments`)                                                            | Xem khoản giữ và hóa đơn đã xác nhận liên kết qua `budgetCommitmentInvoiceList`. Mở `commitment-release` để giải phóng phần dư kèm lý do khi đủ điều kiện.                                     |
| Hóa đơn mua (`purchase-invoices`)                                                  | Xem hóa đơn IT nộp hoặc kỳ còn thiếu hóa đơn. Mở chi tiết để đối chiếu, ký hoặc trả lại kèm lý do. Với hóa đơn đã ký, phiếu hiển thị **Tại thời điểm xác nhận** khi API trả `AT_CONFIRMATION`. |
| Sai lệch hóa đơn (`invoice-discrepancies`), Chi ngoài quy trình (`out-of-process`) | Mở và xử lý hồ sơ theo quyền Finance.                                                                                                                                                          |
| Rà soát ngân sách (`period-close`)                                                 | Chốt số tháng, mở chi tiết kỳ để đọc số liệu và giải trình, rồi ký. Spending Approver nhận thông báo tóm tắt và xem kỳ trong `in-year`.                                                        |
| Điều chỉnh ngân sách (`budget-adjustments`)                                        | Finance lập Bổ sung, Chuyển, Trả lại hoặc Giảm Trần năm, kèm lý do. Kỳ lập ngân sách phải đã khóa. Người duyệt chi quyết ở mục **Điều chỉnh** của `in-year`.                                   |
| Chi phí theo suất (`seat-charges`), Tham số (`budget-parameters`)                  | Xem dòng chi phí seat-tháng và quản lý tỷ lệ dự phòng mặc định.                                                                                                                                |
| Danh mục (`saas-cost`)                                                             | Đọc ứng dụng, gói, thuê bao và hợp đồng. Chi tiết thuê bao hiển thị ước tính thuế khi có dữ liệu.                                                                                              |

Trong Danh mục, chọn một thuê bao để mở trang chi tiết với ba mục **Tổng quan**, **Suất** và **Gia hạn và điều chỉnh**. Link trực tiếp dùng `?tab=saas-cost&id=subscription:<id>`. Khi mở từ một ứng dụng, nút quay lại giữ bộ lọc gói.

## C. Demo ngân sách v5b

Kỳ 2027 đã khóa và có ba đề xuất đã nộp. Finance mở một đề xuất, lập và gửi phiên bản. Spending Approver vào **Ngân sách năm** để quyết phiên bản vừa nhận.
