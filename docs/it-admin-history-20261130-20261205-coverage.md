# Đối chiếu FE IT Admin với API guide — 30/11 đến 05/12/2026

Phạm vi: các thay đổi BE đặc tả cho FE của **IT Admin**, kể cả luồng tự gửi yêu cầu của vai trò này. Loại K3, Shadow IT và các chức năng chỉ dành cho Super Admin, Finance hoặc người phê duyệt. Đánh giá yêu cầu FE bằng docs, đường chạy giao diện thực tế và kiểm thử tại ranh giới HTTP; không lấy việc ghi dữ liệu trên BE demo làm điều kiện hoàn tất.

Nguồn lịch sử: `../../docs/Figma UI-UX/API-Integration/changes/`. Khi yêu cầu cũ đã được thay thế, dùng flow/reference hiện hành tương ứng.

## Đối chiếu từng mốc

| Tài liệu trong `changes/`                     | Phần áp dụng cho IT Admin                                                                                                                 | Kết quả FE                                                                                                                                                     |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `2026-11-30-redesign-w5-ai.md`                | Đọc hóa đơn AI, trạng thái không khả dụng/đang đọc/thất bại, nhập tay; bỏ API AI cũ                                                       | Đã đáp ứng. Cách áp dụng dữ liệu dùng `reading.prefill.body` theo đặc tả mới thay thế quy tắc VERIFIED cũ.                                                     |
| `2026-11-30-redesign-w6-lite.md`              | Ngôn ngữ HTTP, thông báo lỗi/thành công, tải policy có xác thực                                                                           | Đã đáp ứng. Luồng gửi/gửi lại hóa đơn chuyển cả response cho xử lý `messageText`.                                                                              |
| `2026-12-02-wave8-openapi.md`                 | Phiên bản dòng thuê bao, retry/rate limit/context đọc hóa đơn, lỗi không khớp plan, quyền thiết bị theo người đang giữ, giới hạn nhập key | Đã đáp ứng. Các thao tác dòng gửi `line.updatedAt`; quyền thiết bị phân biệt cấp lần đầu với người đang giữ.                                                   |
| `2026-12-02-pr122-127-openapi.md`             | Lỗi ngày hóa đơn ở preview/gửi/gửi lại, PDF/PNG/JPEG và OCR, thông báo thu hồi                                                            | Đã đáp ứng. Lỗi ngày gắn vào trường tương ứng; thông báo dùng nội dung/destination của contract.                                                               |
| `2026-12-03-pr132-134-openapi.md`             | Hạn tác vụ, bộ lọc quá hạn và các trường response liên quan IT                                                                            | Đã đáp ứng. Không tạo yêu cầu sửa phần tài chính chỉ hiển thị trong màn Employee/Approver không được IT sử dụng.                                               |
| `2026-12-03-audit-description.md`             | Mô tả audit của Super Admin                                                                                                               | Không có chức năng FE IT mới cần bổ sung.                                                                                                                      |
| `2026-12-04-main-b658d81b-openapi.md`         | SLA, prefill hóa đơn/FX, stock review và idle task, lý do chặn Request do trần dự phòng                                                   | Đã đáp ứng. IT đọc được lý do chặn trong chi tiết Request; không hiển thị số dự phòng mà BE luôn trả `null` cho IT.                                            |
| `2026-12-04-dev-0b8cbe79-openapi.md`          | #157 chứng từ cho 24 route; #158 Finance                                                                                                  | Đã đáp ứng phần IT. Upload hoàn tất, purpose, điều kiện đính kèm, tùy chọn ghi chú, khôi phục lỗi và các màn đọc chứng từ. #158 chỉ Finance nằm ngoài phạm vi. |
| `2026-12-04-main-39be2d8d-openapi.md`         | #160 đổi gói cùng ứng dụng: nguồn quyền cũ, gửi/gửi lại, lỗi xung đột, thu hồi, cấp khác thuê bao, thông báo                              | Đã đáp ứng. Hộp cấp đọc chi tiết Request trước khi cho gửi; danh sách không tự suy diễn `planSwitch`.                                                          |
| `2026-12-04-main-86d07577-invoice-reading.md` | #164 tinh chỉnh đọc hóa đơn, CHECK/cảnh báo thuế                                                                                          | Đã đáp ứng theo flow hiện hành; không có endpoint mới cần thêm.                                                                                                |
| `2026-12-04-docs-handwritten-history.md`      | Lịch sử tài liệu viết tay được lưu trữ                                                                                                    | Đã đối chiếu với flow/reference hiện hành; không phải một bộ yêu cầu chức năng độc lập.                                                                        |

## Các phần thiếu được khép lại trong lần rà soát cuối

- **Cấp quyền đổi gói:** đọc mới `accessRequestGet`, hiển thị nguồn đổi gói và đường đến thu hồi; khóa xác nhận khi chi tiết chưa tải được/không hợp lệ, cho thử lại. Giữ xử lý `PROVISIONING.SWITCH_SAME_SUBSCRIPTION`.
- **Chứng từ bị từ chối:** đọc lại từng document, giữ tệp tốt, chỉ đánh lỗi tệp đã xác định không dùng được. Hoàn tất lại tệp chưa sẵn sàng theo contract; lỗi đọc tạm thời giữ tệp và chặn gửi đến khi kiểm tra lại được. Phân biệt `details.reason` của lỗi hồ sơ ngoài quy trình và `details.problem` của lỗi chứng từ chung. `NOT_APPLICABLE` không được bỏ qua bằng nút xóa cảnh báo.
- **Chứng từ SaaS:** dùng route list/link riêng của SaaS để đúng quyền IT xem issue; giữ cơ chế vô hiệu hóa cache sau thay đổi.
- **Hồ sơ ngoài quy trình:** tối đa 20 `PURCHASE_DOCUMENT`, tính cả tệp Finance đã đính kèm; không áp giới hạn ba tệp của bằng chứng tác nghiệp lên hồ sơ này.
- **Kích thước tệp:** để document declaration kiểm tra giới hạn đang cấu hình; hiển thị `DOCUMENT.TOO_LARGE` ngay tại trường upload theo `details.maxBytes`, không chặn cứng ở mặc định 10 MB.
- **Chi tiết Request:** hiển thị `spend.blockedReasons`, gồm lý do vượt trần dự phòng, không lộ số tài chính bị giới hạn theo role.
- **Thông báo thành công hóa đơn:** giữ `messageText` của response khi gửi/gửi lại.

## Luồng hóa đơn và tiền

Đã sửa luồng nhập → upload → xem trước đúng dữ liệu vừa nhập → gửi Finance. Chỉnh sửa dữ liệu sau preview làm mất hiệu lực preview và khóa gửi cho đến lần xem trước tiếp theo. Preview thể hiện cả dữ liệu nhập và tệp đã tải.

Quy tắc tiền chung theo yêu cầu mới: **từ 0 đến dưới 1.000 tỷ**. Lỗi có viền đỏ, mô tả dưới trường và focus trường sai khi xem trước. Hai khoản đơn giá/tiền hàng của hóa đơn vẫn tuân thủ điều kiện dương riêng của API; thuế chấp nhận 0. Các kiểm tra số tiền dùng decimal chính xác.

Đã kiểm tra trực tiếp bằng MCP Playwright ở phiên IT, VI/EN, sáng/tối và màn hình 375 px trong đợt sửa hóa đơn. Preview với PDF và thuế 0 trả 200; không gửi hóa đơn tài chính thật vào demo.

## Bằng chứng mã nguồn và kiểm tra

- [Grant queue](../app/features/dashboard/it-admin/provisioning/components/provisioning-grant-queue.tsx), [chi tiết Request](../app/features/dashboard/it-admin/shared/components/it-request-detail.tsx).
- [Upload và phục hồi chứng từ](../app/features/dashboard/it-admin/shared/hooks/use-it-evidence-upload.ts), [đọc chứng từ theo owner](../app/features/dashboard/it-admin/shared/components/it-evidence-files.tsx), [đóng hồ sơ ngoài quy trình](../app/features/dashboard/it-admin/reconciliation/components/reconciliation-action-dialog.tsx).
- [Luồng hóa đơn](../app/features/dashboard/it-admin/purchases/hooks/use-invoice-entry.ts), [prefill](../app/features/dashboard/it-admin/purchases/invoice-prefill.ts), [stock review](../app/features/dashboard/it-admin/stock-review/views/it-stock-review-view.tsx).
- Lần kiểm tra tổng hợp cuối: **57/57 ca qua trong 11 file**, gồm các phần bổ sung và form phụ thuộc. Ca lỗi OOP `details.reason` đã xác nhận thất bại trước sửa và qua sau sửa. Kỳ vọng được đối chiếu docs hiện hành; không dùng kết quả test cũ thay cho rà soát yêu cầu.
- `pnpm typecheck` cuối qua; build qua với 262 chunk, chunk lớn nhất 436,12 kB. ESLint/Prettier trong phạm vi sửa và `git diff --check` qua. `pnpm check` toàn repo trước đó dừng ở lỗi định dạng ngoài phạm vi, không được tính là đã qua. Chi tiết ở [sổ triển khai](it-admin-api-update-20261205.md).
- Theo yêu cầu kiểm tra từng nút/sự kiện, đã bổ sung lượt [xác minh UI và request](it-admin-button-api-verification-20261205.md): **218/218 ca FE trong 25 file qua**, TypeScript cuối qua; báo cáo phân biệt thao tác trình duyệt, request giả lập và nhánh chưa kiểm chứng. Độ bao phủ đặc tả không đồng nghĩa mọi nút của mọi chức năng cũ đã được bấm.

Các báo cáo chi tiết: [chứng từ](it-admin-evidence-20261205-report.md), [thiết bị/gia hạn](it-admin-devices-renewals-20261205-report.md), [hóa đơn](it-admin-invoices-20261205-report.md), [lỗi preview](it-admin-invoice-preview-20261205-report.md), [stock](it-admin-stock-20261205-report.md).

Đây là kết luận về độ bao phủ đặc tả FE trong phạm vi trên. Không khẳng định đã kiểm thử BE, mọi tình huống vận hành thực tế hoặc mọi chức năng của vai trò khác. Ba tài liệu quy tắc được bảo vệ không bị sửa; không commit, deploy hoặc reset dữ liệu demo.
