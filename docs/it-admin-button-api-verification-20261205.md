# Kiểm tra từng tương tác FE IT Admin — 05/12/2026

Phạm vi: nút và sự kiện liên quan các thay đổi từ 30/11 đến 05/12; K3 và Shadow IT được loại. Tương tác đọc kiểm tra trên giao diện MCP Playwright. Thao tác ghi kiểm tra bằng component/UI và phản hồi giả lập đúng contract hiện hành; không ghi nghiệp vụ vào BE demo.

Đây là lượt kiểm tra riêng sau rà soát độ bao phủ yêu cầu. Không suy diễn rằng một API đã chạy thành công chỉ vì có generated client, đã mở form, hoặc có test helper.

## Kế hoạch kiểm tra

- [x] Đi qua các mục điều hướng IT Admin thực tế; phân biệt dữ liệu đang tải với kết quả đã kiểm chứng.
- [x] Ghi từng sự kiện thuộc các nhóm thay đổi, điều kiện kích hoạt, operation/method, payload hoặc query và kết quả UI.
- [x] Kiểm tra nút ghi ở các trạng thái hợp lệ, thiếu dữ liệu, đang gửi và lỗi API bằng kiểm thử FE.
- [x] Đối chiếu các nhánh chứng từ, đổi gói, SLA, hóa đơn và stock với docs hiện hành.
- [x] Chạy kiểm tra liên quan, sửa các oracle/fixture sai và ghi rõ phần chưa kiểm chứng; không có lỗi sản phẩm mới được xác nhận.

## Kết quả

Không thể dùng kết luận “đã đủ chức năng theo docs” để suy ra “đã chạy thành công mọi API của mọi nút và mọi biến thể”. Đợt này bổ sung kiểm tra có thao tác trên component thực, dùng generated HTTP và xác nhận endpoint/payload; các báo cáo dưới đây ghi rõ từng nút. Những nhánh chưa kiểm tra được liệt kê, không đánh dấu đã qua chỉ vì có code.

### Kiểm tra từng nhóm trên FE

| Nhóm                             | Tương tác được kiểm tra                                                                                                                                | Kết quả riêng đã chạy                                                 | Bằng chứng chi tiết                                                                                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Cấp và thu hồi                   | Claim, complete, failure, retry, handoff, close failed, cancel, revocation, access cut; cấp từ hàng đợi và từ chối cùng thuê bao                       | 43 ca qua                                                             | [Từng nút cấp/thu hồi](it-admin-buttons-provisioning-20261205.md)                                                |
| Seat và trần khóa                | Mua STANDARD/TIER/REPLACE, correction/reduction, nâng trần; upload/remove/cancel; phiên bản dòng                                                       | 18 ca qua                                                             | [Từng nút seat/khóa](it-admin-buttons-catalog-20261205.md)                                                       |
| Thiết bị và gia hạn              | Bảy thao tác chứng từ thiết bị; tạo/gỡ/chuyển activation; đề xuất và ghi kết quả gia hạn                                                               | 35 ca qua; fixture DTO đã sửa và TypeScript cuối qua                  | [Từng nút thiết bị/gia hạn](it-admin-buttons-devices-renewals-20261205.md)                                       |
| Nghỉ việc                        | Khóa tài khoản, khóa hộp thư, mở thu hồi cho tài khoản đã khóa; không gửi bằng chứng sai nhánh                                                         | 14 ca qua                                                             | [Từng nút nghỉ việc](it-admin-buttons-offboarding-20261205.md)                                                   |
| Đọc hóa đơn AI                   | Tự đọc một lần, đọc lại FAILED, chọn tệp, tắt AI, retry 429/503, đổi ngữ cảnh, CHECK/OCR/cảnh báo thuế                                                 | 15 ca qua                                                             | [Từng nút đọc AI](it-admin-buttons-invoice-ai-20261205.md)                                                       |
| Danh sách hóa đơn                | Bộ lọc trạng thái/hạn xác nhận, phân trang, mở kỳ thiếu, tạo mới theo thuê bao/lô, chi tiết và gửi lại                                                 | 14 ca qua                                                             | [Từng nút danh sách hóa đơn](it-admin-buttons-invoice-list-20261205.md)                                          |
| Đổi gói                          | Chọn nguồn, xác nhận thay thế, preview và gửi form cá nhân/phiếu, xung đột và yêu cầu trả lại                                                          | 16 ca qua, giữ nguyên timeout khi chạy tuần tự                        | [Từng nút đổi gói](it-admin-buttons-plan-switch-20261205.md)                                                     |
| Upload/readers và form liên quan | Giữ tệp tốt, phục hồi complete, giới hạn theo purpose, reader SaaS, hủy yêu cầu nghỉ việc/điều chuyển, đóng hồ sơ ngoài quy trình, hóa đơn preview/gửi | Có ca FE từ lượt đối chiếu contract; được chọn vào lượt tổng hợp cuối | [Chứng từ](it-admin-evidence-20261205-report.md), [preview hóa đơn](it-admin-invoice-preview-20261205-report.md) |
| Stock và SLA                     | Bộ lọc, phân trang, trạng thái việc kho, ghi kết quả, quyền người phụ trách và lỗi; hạn tác vụ và overdue                                              | Được chọn vào lượt tổng hợp cuối                                      | [Stock](it-admin-stock-20261205-report.md), file `provisioning-sla.test.tsx`                                     |

Các ca chạy qua component dùng phản hồi HTTP giả lập theo contract hiện hành. Đây là kiểm tra FE đã phát đúng request và xử lý UI; không phải xác nhận BE đã ghi giao dịch.

### MCP Playwright: nút và API đã quan sát trực tiếp

| Thao tác                                     | Request / kết quả                                                                                                                                                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hóa đơn: ba nút trạng thái                   | GET `purchase-invoices`, lần lượt `state=SUBMITTED/CONFIRMED/RETURNED`; 200 và dữ liệu đúng trạng thái. Nút Tất cả dùng cache sẵn có, không tính thêm một request mới.                                             |
| Hóa đơn: quá hạn/còn hạn ký                  | GET `purchase-invoices?…&state=SUBMITTED&confirmOverdue=true/false`; cả hai 200.                                                                                                                                   |
| Kỳ chưa có hóa đơn                           | GET `purchase-invoices/missing-periods`, 200; hiển thị trạng thái rỗng đúng dữ liệu demo.                                                                                                                          |
| Hàng đợi tác vụ và chỉ quá hạn               | GET `provisioning-tasks?…&scope=MINE`, rồi thêm `overdue=true`; 200, ba tác vụ quá hạn đều có `dueOn=2026-12-03`.                                                                                                  |
| Mở chi tiết tác vụ                           | GET `provisioning-tasks/{id}` và reader bằng chứng, 200; UI hiện hạn và hành động Nhận tác vụ.                                                                                                                     |
| Nhận tác vụ → Xác nhận                       | POST `provisioning-tasks/{id}/claim`, body rỗng; phản hồi thành công được giả lập tại browser, UI chuyển sang Hoàn tất thu hồi/Báo thất bại. Không ghi BE.                                                         |
| Rà soát kho → Chi tiết → Mở việc kho         | Điều hướng đúng `stockTask`, đọc danh sách việc kho 200; việc của IT khác không có nút Ghi kết quả.                                                                                                                |
| Việc kho → Ghi kết quả → Lưu                 | POST `stock-idle-tasks/{id}/outcome` với `outcome=REASSIGN` và note đã trim. Giả lập 422: field note đỏ, mô tả bên dưới, giữ nội dung. Giả lập 200: dòng hiện DONE, kết quả, người làm và thời điểm. Không ghi BE. |
| Kho dùng chung → Slack → Xem người thụ hưởng | Đọc đúng thuê bao và danh sách quyền; UI hiện bảy người giữ/sắp nhận quyền.                                                                                                                                        |
| Workspace → Slack → kỳ Pro → ba nút seat     | Mở đúng form mua/correction/reduction của dòng. Form chứng từ bắt buộc, nút lưu khóa khi thiếu dữ liệu; mua mới không có người chờ trong demo nên kiểm tra submit hợp lệ bằng component fixture.                   |
| Chính sách → Mở POL-GEN → Tải Markdown/HTML  | GET `policies/POL-GEN/document?version=1&format=markdown/html`; 200, tải được `POL-GEN-v1.md` và `.html`.                                                                                                          |

[Nhật ký browser đã lược bỏ token/headers](it-admin-button-browser-evidence-20261205.json) chứa query, mã HTTP và mẫu giao diện. Các capture ban đầu còn dòng loading chỉ là bước khám phá, không phải bằng chứng một nút đã qua. Có lỗi selector/wait trong script kiểm tra đã được đối chiếu lại snapshot và endpoint thật; không tính chúng thành lỗi sản phẩm. Phiên được đăng nhập lại sau khi token hết hiệu lực.

### Phần chưa thể khẳng định

- Chưa có bằng chứng đã bấm toàn bộ nút của mọi chức năng cũ trên cả 20 tab. Các CRUD danh mục/workspace/hợp đồng, nhập usage, mọi hành động tối ưu và mọi biến thể onboarding không được bao phủ đầy đủ bởi đợt thay đổi 30/11–05/12 này.
- Không kiểm thử hết tổ hợp trạng thái, phân quyền, biến động dữ liệu đồng thời và mọi mã lỗi BE của từng nút. Mỗi báo cáo nhóm có danh sách nhánh chưa chạy cụ thể.
- Không dùng các lần mở form, kiểm tra helper hoặc truy vết mã nguồn để thay cho một ca submit đã chạy. Không gọi “API đã chạy thành công trên BE” đối với request được MSW/browser giả lập.

### Kiểm tra cuối

`pnpm typecheck` cuối đã qua sau khi sửa fixture gia hạn đầy đủ DTO, không dùng ép kiểu qua `unknown`. Lượt tổng hợp `pnpm exec vitest run --maxWorkers=1 <25 file được chọn>` đã qua **218/218 ca, 25/25 file, exit 0** (335,30 giây). ESLint trong phạm vi 27 file test/fixture và `git diff --check` qua. Các lỗi ban đầu do test oracle (`/backend` prefix, tên route revocation, nhãn Saving) đã sửa theo contract/thao tác thực tế. Hai ca đổi gói timeout khi chạy đồng thời đã qua khi chạy tuần tự, không tăng timeout.

Không có lỗi sản phẩm mới được xác nhận trong lượt kiểm tra nút này; thay đổi là test, fixture và báo cáo. Không sửa generated client, tài liệu quy tắc, cấu hình môi trường, không commit/deploy/reset dữ liệu và không ghi nghiệp vụ vào BE demo.
