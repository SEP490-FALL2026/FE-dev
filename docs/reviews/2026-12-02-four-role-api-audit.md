# Audit FE bốn role và thay đổi API từ 19 tháng 11 năm 2026

Ngày kiểm tra: 02/12/2026. FE baseline `4b4fa2ae`, Docs baseline `f5d1e1d`.

Kết luận: FE đã nối phần lớn các nhóm API mới, nhưng **chưa đáp ứng đầy đủ** các luồng và nhánh lỗi. Audit xác nhận **16 vấn đề: 2 P1, 13 P2, 1 P3**. Hai P1 liên quan tới số license còn dùng được khi mất máy và ghi đè dữ liệu thiết bị; đã tái hiện bằng component test với API mock.

Phân bố: IT Admin 7 vấn đề, Spending Approver 3, Finance 2, Super Admin 4. P1 cần ưu tiên vì ảnh hưởng tính đúng của dữ liệu; P2 gây thiếu/chặn/sai luồng; P3 là giới hạn biên không khớp contract.

Đây là audit, chưa sửa hành vi production. Chỉ thêm báo cáo và ca tái hiện; không thay đổi generated client, cấu hình ứng dụng, dữ liệu BE hoặc tài liệu quy tắc.

## Phạm vi và nguồn đối chiếu

- Bốn role: IT Admin, Spending Approver, Finance, Super Admin; đọc cả entity dùng chung khi tham gia các luồng này.
- Đọc 7 changelog từ `2026-11-19-grant-account-email.md` đến hai bản ngày 30/11, guide theo role và các reference/flow liên quan tại `../../../docs/Figma UI-UX/API-Integration/`.
- Revision hiện hành của Docs là BE `7deb4c24`, **486 operation**. Đợt 5 phần 2 được triển khai sau đợt 6 rút gọn; không suy thứ tự hiệu lực chỉ từ tên đợt. Ghi chú “chưa deploy” trong changelog cũ không thay thế trạng thái tại README hiện hành.
- Áp dụng lưu ý của Owner: **K3 đã bỏ khỏi đầu vào**. Không tính việc thiếu luồng K3/Shadow IT cũ là thiếu chức năng. Dữ liệu K3 lịch sử vẫn được contract cho đọc; vấn đề F07 là FE còn cho sửa dữ liệu đã phải chỉ đọc. Các API đối soát ngoài quy trình còn được guide mô tả không tự động đồng nghĩa với luồng K3 đã bỏ.
- Findings được xác nhận bằng truy vết giao diện → query/mutation → payload → contract. F01, F02, F07 có thêm ca tái hiện chạy thật trên component với API mock. Không thực hiện mutation trên BE dùng chung và chưa chạy E2E đăng nhập theo bốn tài khoản.

## Ma trận thay đổi

| Mốc                                 | Nội dung đã có trong FE                                                                                                                                                     | Phần còn vấn đề được xác nhận                                   |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 19/11                               | Điền `beneficiary.workEmail`, không gửi lại email không đổi; cảnh báo thiếu email; chi tiết tác vụ có email và tài khoản                                                    | Chưa xác nhận lỗi riêng cho thay đổi này                        |
| 25/11, W1/W2                        | IT phụ trách/làm thay; bỏ GENERAL; máy kho/giao/thu/thay/ngừng dùng; việc thu máy; chỉ định việc chưa xếp phòng                                                             | F01, F02, F05, F12, F13                                         |
| 28/11, W3                           | Workspace, thuê bao nhiều dòng, sổ seat, lô K4; liên kết hóa đơn theo lần mua/dòng/lô; `runningUncommitted`, bốn dòng chi phí kho, baseline theo `(subscriptionId, planId)` | F03, F06, F11; một số thiếu sót đã có trước W3 vẫn tồn tại      |
| 29/11, bằng chứng                   | Upload ba bước, purpose riêng, đính kèm cấp/thu hồi/cắt truy cập; đọc/tải bằng chứng IT và Super Admin                                                                      | Chưa xác nhận lỗi riêng cho tính năng bằng chứng trong lượt này |
| 29/11, W4                           | Phiếu nhiều mục, `ticketRef`, `latestReply`, gửi lại có ghi chú, quyết từng mục và kết quả từng mục                                                                         | F08, F09                                                        |
| 30/11, W6 rút gọn                   | `reason` khi đặt tham số, lịch sử, Accept-Language, messageText, audit nhiều hành động/theo họ, tải chính sách, KPI-2; enum đầu vào không còn K3                            | F07, F14, F16                                                   |
| 30/11, W5 phần 2, revision mới nhất | Bỏ API tóm tắt cũ; phân tích quyết định, xác nhận đối chiếu, PDF hóa đơn, phiếu đối chiếu Finance, cờ cam kết                                                               | F04, F08, F09, F10; F15 là lỗi xử lý 429 còn tồn tại            |

“Đã có” xác nhận đường nối code; không khẳng định mọi trường hợp đã vượt qua kiểm thử tích hợp với BE thật.

## P1 cần ưu tiên

### F01 IT Admin có thể trả license của máy bị mất về kho khi tải kích hoạt lỗi

- **Code:** `app/features/dashboard/it-admin/device-collectors/components/device-forms.tsx:184`, `:191`, `:216`.
- **Cách tái hiện:** mở Ngừng dùng máy, chọn `LOST`; GET kích hoạt đang mở trả lỗi hoặc còn đang tải; nhập lý do rồi gửi.
- **Nguyên nhân:** lỗi/chưa tải được bị quy thành `keyedActivations = []`; điều kiện khóa form không kiểm tra trạng thái query kích hoạt. Payload vì vậy không có `activationDecisions`.
- **Tác động:** BE mặc định các dòng DEVICE_KEY không được chỉ định thành `RETURN_TO_LOT`. License có thể được tính là trống dù thực tế mất cùng máy, không qua lựa chọn của IT.
- **Nguồn:** `reference/devices-and-ai-usage.md:2583`, mục `deviceRetire`: `RETURN_TO_LOT` là mặc định, `LOST_WITH_DEVICE` vẫn chiếm license.
- **Kiểm chứng:** ca tái hiện xác nhận POST `{ reason, retirementKind: 'LOST' }` vẫn được gửi sau GET 503.
- **Hướng sửa:** chỉ mở gửi sau khi tải đủ kích hoạt thành công; lỗi cần retry và không được suy là không có license. Kiểm tra cả phân trang danh sách kích hoạt.

### F02 IT Admin gửi dữ liệu thiết bị cũ cùng token phiên bản mới

- **Code:** `app/features/dashboard/it-admin/device-collectors/components/device-lifecycle-dialog.tsx:40`, `:43`, `:83`.
- **Cách tái hiện:** IT khác sửa hostname/serial sau khi trang chi tiết được tải; mở Sửa hoặc để query refetch trong lúc form mở; chỉ sửa OS rồi lưu.
- **Nguyên nhân:** các ô nhập lấy giá trị từ `device` ban đầu, còn `expectedUpdatedAt` lấy từ `current` mới tải. Form không đồng bộ và không yêu cầu người dùng xử lý thay đổi từ xa.
- **Tác động:** bản sửa gửi hostname/serial cũ cùng phiên bản mới, có thể được BE chấp nhận thay vì trả `DEVICE.STALE`, ghi đè thay đổi của người khác.
- **Nguồn:** `reference/devices-and-ai-usage.md:1024`, `:1099`, mục `deviceUpdate` và cách phản ứng `DEVICE.STALE`.
- **Kiểm chứng:** component test xác nhận `hostname = original-host`, `serialNumber = ORIGINAL-SERIAL` được gửi kèm `expectedUpdatedAt` của bản mới.
- **Hướng sửa:** giữ version cùng snapshot của form; khi dữ liệu đổi phải reload hoặc đối chiếu trước khi dùng version mới.

## IT Admin các lỗi và thiếu chức năng khác

### F03 P2 Không chọn được lần mua cũ để giảm seat giữa kỳ

- **Code:** `app/features/dashboard/it-admin/dept-catalog/components/seat-reduction-dialog.tsx:35`, `:39`, `:51`, `:96`.
- Chỉ tải trang 1 gồm 100 dòng sổ seat, dùng chính trang đó để lập danh sách và kiểm tra lần mua được chọn; không có tải thêm/phân trang.
- Khi dòng thuê bao có hơn 100 biến động, lần tăng `INITIAL`, `TOP_UP`, `RENEWAL` cũ hợp lệ không còn chọn được.
- **Nguồn:** `reference/catalog-plans-subscriptions.md:3068` quy định sổ mới trước; `:3350` cho giảm dựa vào lần tăng trước đó.
- **Hướng sửa:** bộ chọn lần mua có tìm kiếm/phân trang hoặc tải đầy đủ các lần tăng đủ điều kiện.

### F04 P2 Đọc PDF hóa đơn luôn chọn tệp PDF đầu tiên

- **Code:** `app/features/dashboard/it-admin/purchases/components/invoice-ai-reading.tsx:70`; `purchases/components/invoice-entry.tsx:203`, `:217`.
- IT tải PDF đầu tiên bị `FAILED`, `NOT_READABLE` hoặc quá 5 MiB rồi tải bản sửa; nút đọc tiếp tục gửi `documentId` của PDF đầu tiên do `documents.find(...)`.
- Danh sách tệp chỉ thêm nối tiếp và hiển thị tên, không có chọn PDF đang đọc hoặc thay/xóa tệp đầu. Bản sửa không thể đọc nếu không bỏ cả form.
- **Nguồn:** `changes/2026-11-30-redesign-w5-ai.md:145`, `:146`; `flows/purchase-invoice.md:77`: tải lại tệp là cách khắc phục bản đọc thất bại ở revision này.
- **Hướng sửa:** cho chọn rõ PDF để đọc; hỗ trợ thay/xóa tệp và reset trạng thái đọc theo documentId.

### F05 P2 Trưởng phòng gửi được đề xuất danh mục nhưng IT không có luồng quyết

- **Code:** `app/features/dashboard/it-admin/dept-catalog/components/department-software.tsx:1`; `dept-catalog/views/it-department-software-view.tsx:1`.
- Luồng Manager đã gọi `departmentSoftwareProposalCreate/List`; phía IT chỉ xem/sửa danh sách phần mềm của phòng, không gọi list đề xuất cho IT, `departmentSoftwareProposalAccept` hoặc `departmentSoftwareProposalReject`.
- Đề xuất do Manager gửi có thể ở `PENDING` mà không có thao tác chấp nhận/từ chối trên FE của IT. Thêm phần mềm trực tiếp vào danh sách không thay thế quyết định đề xuất và thông báo kết quả.
- **Nguồn:** `roles/it-admin.md`, mục Luồng phụ; `reference/licensing-seats.md:1656`, `:1765`; W1/W2 đổi quyền hai route quyết theo người làm của phòng.
- **Hướng sửa:** hàng đề xuất theo phòng được giao/làm thay, quyết một lần, lý do từ chối, chặn tự quyết, refresh cả đề xuất và danh sách.

### F06 P2 Kho khóa chưa có thao tác rút khóa lộ hoặc không còn dùng được

- **Code:** `app/features/dashboard/it-admin/shared/components/catalog-key-vault.tsx:1`, `:190`.
- Kho có nhập, xem khóa và tăng trần kích hoạt, nhưng không có caller production của `licenseKeyWithdraw`.
- IT không thể loại khóa trống đã lộ hoặc bị nhà cung cấp thu hồi khỏi vòng cấp qua giao diện; khóa vẫn có thể nằm trong số dùng được của kho.
- **Nguồn:** `reference/licensing-seats.md:2313`; W1/W2 và W3 tiếp tục mô tả route này, không phải chức năng K3 đã bỏ.
- **Hướng sửa:** thao tác rút có lý do 1–500 ký tự và xác nhận không hoàn tác; refresh khóa, lô và số kho sau khi BE xác nhận.

### F07 P2 Gói K3 lịch sử vẫn mở form sửa và cho gửi

- **Code:** `app/features/dashboard/it-admin/dept-catalog/components/catalog-application-detail.tsx:113`; `dept-catalog/components/catalog-plan-editor.tsx:73`, `:82`.
- Enum tạo gói đã bỏ K3 đúng yêu cầu. Tuy nhiên, click tên bất kỳ gói nào vẫn mở editor; editor chỉ khóa theo loading/stale, không khóa gói K3 lịch sử.
- **Cách tái hiện:** API trả gói cũ `provisioningType = K3`; mở gói, sửa tên, bấm Save. FE gửi PATCH mặc dù contract quy định gói này chỉ đọc; BE sẽ trả `PLAN.PROVISIONING_TYPE_NOT_SUPPORTED`.
- **Nguồn:** `changes/2026-11-30-redesign-w6-lite.md:35` và mục `planUpdate` trong cùng changelog.
- **Kiểm chứng:** ca component tái hiện xác nhận form K3 vẫn cho gửi PATCH đổi tên.
- **Hướng sửa:** hiển thị K3 lịch sử ở chế độ chỉ đọc và ẩn các thao tác ghi không còn hợp lệ. Không khôi phục K3 vào enum đầu vào.

## Spending Approver

### F08 P2 Tự đặt thêm điều kiện phải có câu Không mới được từ chối hoặc trả về

- **Code:** `app/features/dashboard/approvals/queue/components/spend-decision-form.tsx:127`; `queue/components/spend-batch-decision.tsx:40`; `annual-budget/components/approval-annual-budget-decision.tsx:74`.
- Với mọi câu PERSON trả lời YES, FE khóa nút Reject/Return và không cho mở hộp nhập lý do. API cho phép từ chối/trả về với lý do nhập tay dù không có câu NO.
- Điều này còn cản lựa chọn trả về/từ chối khi người duyệt không muốn xác nhận ngoại lệ đối chiếu ở W5; người dùng buộc phải sửa câu trả lời checklist để mở nút.
- **Nguồn:** `reference/spend-and-finance-review.md:2359`, `:2360`; `reference/budgets.md:2187`; `reference/group-requests.md:1128`.
- **Hướng sửa:** checklist hoàn tất + lý do hợp lệ cho Reject/Return; `hasNo` chỉ chặn APPROVE. Câu NO có thể cung cấp lý do mặc định, không phải điều kiện duy nhất.

### F09 P2 Xác nhận lại một mục phiếu làm mất retry của mục khác

- **Code:** `app/entities/request/tickets/ticket-decision.tsx:93`, `:101`, `:102`.
- **Cách tái hiện:** trong một lượt quyết/xác nhận, A ra `RETRYABLE`, B ra `SKIPPED/CROSS_CHECK_UNCONFIRMED`; xác nhận B, B thành APPROVED. Response lần sau chỉ chứa B.
- UI gộp kết quả A/B để hiển thị nhưng tính `retryBody` chỉ từ response B rồi xóa retry của A. A vẫn hiện RETRYABLE nhưng không còn thao tác retry giữ nguyên ý định; đồng thời có thể báo thành công cho lượt B.
- **Nguồn:** `reference/request-tickets.md:660`, `:785`: xử lý từng mục, giữ kết quả trước đó, có thể xuất hiện lệch mới dưới khóa khi gửi lần hai.
- **Hướng sửa:** lưu retry chưa giải quyết theo từng mục, giữ body/checklist/confirmations phù hợp qua các lần gửi subset.

### F15 P2 Form quyết định không chờ Retry After dù đã ghi nhận 429

- **Code:** `app/features/dashboard/approvals/shared/hooks/use-approvals-feedback.ts:28`; `queue/components/spend-decision-form.tsx:81`; `queue/views/spend-batch-view.tsx:180`; `annual-budget/components/approval-annual-budget-decision.tsx:69`.
- Shared feedback ghi thời gian chờ, nhưng các form trên không đọc `useApprovalsRetry`. Hết pending sau 429, người dùng có thể bấm gửi lại ngay trong cửa sổ BE yêu cầu chờ. Bao gồm đơn lẻ/nhóm/lô, retry lô và phiên bản ngân sách.
- **Nguồn:** `conventions.md:113`, `:331`; `catalog/errors.md:98`.
- **Hướng sửa:** đưa countdown vào điều kiện mở nút và guard handler; hiện thời gian còn lại thay vì tiếp tục gửi POST bị giới hạn.

## Finance

### F10 P2 Bộ lọc cờ đối chiếu chỉ lọc trên trang cam kết hiện tại

- **Code:** `app/features/dashboard/finance/commitments/views/finance-commitments-view.tsx:40`, `:48`, `:119`, `:225`.
- `budgetCommitmentList` vẫn tải 20 mục của trang hiện tại; chọn “chỉ duyệt dù lệch đối chiếu” dùng `.filter(...)` trên 20 mục đó, giữ nguyên pagination toàn bộ danh sách và không reset trang.
- **Cách tái hiện:** trang 1 không có cờ, trang 2 có một khoản mang `APPROVED_DESPITE_CROSS_CHECK`; bật bộ lọc ở trang 1. Bảng rỗng dù có kết quả phù hợp ở các trang khác; tổng và số trang không còn mô tả tập đang hiển thị.
- **Nguồn:** W5 thêm cờ Finance trong `budgetCommitmentList`; `roles/finance.md`, mục Khoản cam kết. Contract hiện không có query lọc cờ, nên không thể coi lọc cục bộ một trang là lọc toàn danh sách.
- **Hướng sửa:** nếu lọc trên client, đọc đủ dữ liệu và phân trang lại tập đã lọc; hoặc bổ sung filter BE. Nếu chủ ý chỉ lọc một trang, phải ghi rõ phạm vi trên UI.

### F11 P2 Một số bộ chọn Finance chỉ đọc 100 bản ghi đầu

- **Code:** `app/features/dashboard/finance/in-year-review/views/finance-seat-charges-view.tsx:33`; `commitments/views/finance-commitments-view.tsx:36`; `shared/hooks/use-finance-departments.ts:14`.
- Những nơi này gọi list `pageSize = 100` nhưng không đọc trang tiếp theo hoặc cho tìm kiếm phía server. Bộ chọn thuê bao của báo cáo seat-tháng và Cost Center của cam kết không chọn được mục nằm từ trang 2; helper phòng cũng bỏ các phòng tương ứng.
- Báo cáo seat-tháng còn ánh xạ tên thuê bao chỉ từ 100 dòng đầu, làm dòng hợp lệ ngoài trang đó hiện “không xác định”.
- **Nguồn:** `reference/catalog-plans-subscriptions.md`, `subscriptionList`; `reference/organization.md`, `costCenterList`: đều có phân trang. W3 đưa nhiều dòng thuê bao vào báo cáo seat-tháng nhưng không biến trang đầu danh mục thành toàn bộ danh mục.
- **Hướng sửa:** bộ chọn tìm kiếm/phân trang BE; lookup tên theo bản ghi thực tế. Có thể dùng pattern đọc đủ trang đã có ở các màn danh mục khác.

## Super Admin

### F12 P2 Chỉ định IT cho việc chưa xếp phòng cho phép nhập workId tùy ý

- **Code:** `app/features/dashboard/super-admin/operations/components/unplaced-work-designations-panel.tsx:304`, `:359`, `:455`.
- Form nhận `manualWorkId`, đưa vào `selectedWorks` chỉ sau kiểm tra không rỗng/trùng, rồi gửi cùng employee đã chọn. Không xác minh việc tồn tại hoặc thuộc nhân viên đó.
- BE guide ghi rõ không kiểm `workId` tồn tại và yêu cầu FE chỉ cho chọn việc từ màn đang mở. Form hiện có thể tạo chỉ định cho việc không tồn tại/sai đối tượng nhưng vẫn báo thành công, trong khi việc cần xử lý không được giao đúng.
- Hai lookup có sẵn cũng chỉ tải 50 hồ sơ nghỉ việc và 50 việc thu máy đầu tiên trên toàn hệ thống rồi lọc theo nhân viên; nhân viên có việc ngoài trang đầu không thấy để chọn. Chưa có nguồn chọn bản ghi thật tương đương cho DEVICE/PROVISIONING_TASK trong form này.
- **Nguồn:** `changes/2026-11-25-redesign-w1-w2.md`, mục Người chưa xếp phòng, route `unplacedWorkDesignationAppoint`.
- **Hướng sửa:** khởi tạo chỉ định từ ngữ cảnh bản ghi thật hoặc picker xác minh được loại việc, người sở hữu và ID; phân trang lookup, bỏ nhập ID tùy ý.

### F13 P2 Không chuyển được trách nhiệm ứng dụng ngoài danh sách gợi ý của phòng

- **Code:** `app/features/dashboard/super-admin/accounts/components/responsibility-transfer.tsx:68`, `:126`, `:248`.
- Bộ chọn ứng dụng lấy hoàn toàn từ `departmentSoftwareList`, sau khi bắt chọn phòng. Ứng dụng có trong danh mục nhưng không nằm trong danh sách gợi ý của bất kỳ phòng nào không thể chọn để bàn giao.
- **Tác động:** Super Admin không thể đổi IT phụ trách cho một ứng dụng hợp lệ, kể cả ứng dụng đang cần người thay; endpoint bàn giao không yêu cầu ứng dụng nằm trong danh sách phòng.
- **Nguồn:** `reference/licensing-seats.md:1094` phân biệt danh sách gợi ý với danh mục; `reference/catalog-vendors-applications.md:2541`, `applicationResponsibilityTransfer`.
- **Hướng sửa:** dùng `applicationList` có search/phân trang và trạng thái cần người phụ trách; phòng chỉ nên là filter tùy chọn nếu contract hỗ trợ.

### F14 P2 Bộ lọc ngày Audit Trail lệch với ngày hiển thị tại Bangkok

- **Code:** `app/features/dashboard/super-admin/audit/views/super-admin-audit-view.tsx:86`, `:87`; `app/shared/hooks/use-workspace-format.ts:11`.
- Date-only input được chuyển bằng `new Date('YYYY-MM-DD')`, tức nửa đêm UTC; thời điểm trên bảng lại hiển thị theo múi giờ trình duyệt và form không ghi đang lọc ngày UTC.
- **Cách tái hiện với UTC+7:** chọn 02/12/2026. Sự kiện hiển thị 02/12 lúc 02:00 có timestamp 01/12 19:00Z và bị bỏ; sự kiện hiển thị 03/12 lúc 02:00 lại có thể được nhận vào ngày 02/12.
- **Nguồn:** `reference/accounts-and-roles.md:76`, `:77`, `:177`: bộ lọc timestamp theo cửa sổ nửa mở.
- **Hướng sửa:** lấy đầu ngày/ngày kế tiếp theo cùng timezone hiển thị rồi đổi sang ISO instant; nếu sản phẩm muốn ngày UTC phải ghi rõ và hiển thị nhất quán.

### F16 P3 KPI 2 chặn khoảng thời gian 366 ngày được API hỗ trợ

- **Code:** `app/features/dashboard/super-admin/operations/components/timing-summary-report.tsx:52`, `:76`.
- FE yêu cầu `rangeDays <= 365`; contract cho `to - from <= 366`. Khoảng 01/01/2024 → 01/01/2025 có chênh 366 ngày bị FE từ chối và không gọi API.
- **Nguồn:** `reference/access-requests.md:6385`, `:6427`; W6, bảng nghĩa `window` của KPI-2.
- **Hướng sửa:** thống nhất giới hạn 366 theo contract và thêm kiểm thử biên 365/366/367.

## Kiểm chứng và giới hạn

| Kiểm tra                                                 | Kết quả                                                                                             |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`                                         | Pass, exit 0                                                                                        |
| `pnpm lint`                                              | Pass, exit 0                                                                                        |
| `pnpm build`                                             | Pass, exit 0; kiểm tra bundle pass, 227 chunk, lớn nhất 468,29 kB                                   |
| `pnpm api:validate`                                      | Pass; Swagger đang truy cập được                                                                    |
| So fingerprint contract Swagger với manifest Docs        | 486/486 operation, không thêm/bỏ route; **20 operation có fingerprint khác**, security schemes khớp |
| Ca tái hiện audit                                        | **3/3 pass**, xác nhận hành vi lỗi F01/F02/F07 bằng component và API mock                           |
| `pnpm test` toàn repo                                    | **84 fail, 1.283 pass**, 26 file fail/266 file pass; thêm 1 unhandled error; exit 1                 |
| `node --test scripts/*.test.mjs eslint-rules/*.test.cjs` | **5/5 pass**, chạy riêng vì nhánh này bị `&&` bỏ qua sau Vitest fail                                |
| E2E BE thật theo 4 role                                  | Chưa chạy; không ghi dữ liệu BE dùng chung                                                          |

Fingerprint khác không tự chứng minh lỗi FE. Đối chiếu field cho thấy API đang chạy có bổ sung ngoài manifest Docs, ví dụ `subscription.lines[].updatedAt`, `analysis.levelLabel`, `reading.textSource`, `reconciliation.basis`, `mismatches[].heldPlans`. FE generated hiện đã có nhiều trường mới đó. Báo cáo tách drift của tài liệu khỏi các lỗi hành vi đã truy vết ở trên; API validation pass cũng không có nghĩa toàn bộ guide và runtime giống nhau.

Phân loại các ca thất bại tiêu biểu trong phạm vi audit:

- `it-admin-navigation.test.ts`: vẫn kỳ vọng tab `reconciliation` không tồn tại, trong khi guide hiện hành có luồng đối soát. Đây là expectation cũ, không phải bằng chứng nên bỏ tab.
- `spend-analysis.test.tsx`: kỳ vọng feedback không có `factCode`; code gửi thêm `factCode: STOCK_FREE` đúng mục người dùng đang phản hồi. Cần cập nhật test theo contract, không xóa field production để làm test xanh.
- `app/routes/dashboard.test.tsx`: fixture dashboard IT thiếu `sections.transfers`, làm `ItOperationsOverview` phát sinh lỗi đọc `revocationFailed`. Chưa coi fixture không đúng contract là bằng chứng BE hiện hành trả thiếu field.
- `provisioning-lot-flow.test.tsx`, ca tạo lô REQUEST: thất bại trong full suite ở bước chờ nút Save mở; chạy riêng bằng `pnpm exec vitest run app/features/dashboard/it-admin/provisioning/provisioning-lot-flow.test.tsx -t 'creates a REQUEST lot'` đạt **1 pass, 1 skip** trong 15,86 giây. Ghi nhận lỗi test phụ thuộc lượt chạy/timing cần điều tra; chưa có bằng chứng lỗi production bổ sung.
- Không quy toàn bộ 84 test fail thành 84 lỗi production của bốn role; phần lớn ca còn lại thuộc Employee/Manager hoặc shell dùng chung và chưa audit nguyên nhân từng ca.

Log, kiểm kê caller và JSON so contract được lưu tại `C:/fe_capstone/scratch/audit-roles-20261202-*`. Chạy ca tái hiện từ gốc FE bằng `pnpm exec vitest run --config docs/reviews/2026-12-02-four-role-audit.config.mjs`. Assertions trong `docs/reviews/2026-12-02-four-role-audit.repro.test.tsx` mô tả **hành vi lỗi hiện tại**, không phải tiêu chí hành vi đúng và không nằm trong glob test production của ứng dụng.

Thứ tự xử lý đề nghị: F01/F02 trước; sau đó F07/F08/F09 và các luồng bị thiếu F05/F06/F12/F13; tiếp theo xử lý phân trang/bộ lọc/PDF/429; cuối cùng thống nhất timezone và biên KPI-2. Mỗi bản sửa cần có regression test xác nhận hành vi mong muốn, không đổi assertion audit thành pass rồi coi lỗi đã được sửa.
