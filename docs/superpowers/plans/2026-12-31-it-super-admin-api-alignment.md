# Kế hoạch cập nhật API và giao diện IT Admin, Super Admin

**Mục tiêu.** Đồng bộ hai role với hợp đồng BE đang phục vụ FE và hoàn thiện các màn bị ảnh hưởng theo thứ tự có thể triển khai, kiểm thử và nghiệm thu từng nhóm.

**Kiến trúc.** Giữ dashboard và các vertical slice hiện có. Orval cung cấp DTO và operation, TanStack Query quản lý dữ liệu máy chủ, và component quản lý bản nháp form. Dùng chung phần biểu diễn dữ liệu giữa hai role khi thật sự có hai nơi sử dụng.

**Công nghệ.** React Router, TypeScript, TanStack Query, Axios, Orval, i18next, Vitest/MSW và Playwright.

## Phiên bản và phạm vi

| Nguồn                        | Kết quả đối chiếu ngày 31/12/2026                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FE                           | Nhánh `merge_31_12`, HEAD `5a218016` lúc khảo sát. Workspace FE sạch trước khi lập plan.                                                                                                                                                                                                                                                                                      |
| API Guide                    | Manifest `dc9dfe1213dba436df972b6d0e2783467cf10ee8`, 511 operation.                                                                                                                                                                                                                                                                                                           |
| Swagger đang cấu hình cho FE | `pnpm api:validate` đã qua. So fingerprint theo quy tắc của bộ sinh guide cho kết quả 511 operation khớp, 0 thêm, 0 bỏ, 0 sửa contract, 0 sửa mô tả và 0 schema khác. SHA-256 theo byte của Swagger là `cd7a053adda9d8e7f64e3753a760603aa6bb09807080676680f081b8ee797f6c`. Kết quả xác nhận hợp đồng công bố, còn commit thực thi và hành vi cần kiểm tra qua môi trường thử. |
| Client sinh hiện có          | Đã có DTO cho ghế khẩn cấp, `emergencySeats`, `EMERGENCY_ACCOUNT_HOLDER`, `includesAccountIdentity`, `accounts[]` và `otherAccountDays`.                                                                                                                                                                                                                                      |
| TypeScript baseline          | `pnpm exec tsc --noEmit --incremental false` trả exit 1. Các lỗi đã thấy gồm import Assessment bị bỏ, `grace`/`regranted`, `dataLossOnRemoval`, `debt` của hàng quyền hết hạn và khóa dịch mới của workspace/ghost seat. Đây là việc ưu tiên trước khi nghiệm thu giao diện.                                                                                                  |

Áp dụng các delta từ Guide 28/12 và rà các luồng còn lệch ở mốc 24/12. Quyết định Đợt 6 về thu hồi trong ngày làm việc cuối, đọc phiếu SaaS sau điều chuyển, xóa số liệu collector và KPI-1 cần hợp đồng cùng ca nghiệm thu riêng trước khi kích hoạt. Với môi trường khác, kiểm tra lại Swagger trước khi sinh client hoặc mở màn phụ thuộc contract mới.

Nguồn [API Guide](../../../../docs/Figma%20UI-UX/API-Integration/README.md), [CHANGELOG](../../../../docs/Figma%20UI-UX/API-Integration/changes/CHANGELOG.md), [sổ quyết định](../../../../docs/Decisions/project-decisions.md), [FE AGENTS](../../../AGENTS.md) và [UI/UX](../../../UI_UX_DESIGN_GUIDELINES.md).

Các đường dẫn file dưới đây tính từ gốc repo FE. P0 xử lý tương thích hợp đồng, phân quyền và đường ghi nghiệp vụ. P1 bổ sung giao diện và dữ liệu mới. Mỗi nhóm hoàn tất khi request/response, lỗi, cache và giao diện đều đạt ca nghiệm thu của nhóm.

### Mốc hoàn thành

- **Có thể triển khai từng nhóm ngay** khi đã đọc diff hiện có và kiểm lại Swagger ở môi trường được chọn. Bàn giao P0 khi các luồng ghi trong phạm vi và typecheck đã đạt.
- **Hoàn tất đồng bộ theo Guide 28/12** khi các nhóm P0/P1 có kết quả kiểm tự động, smoke browser theo vai và kiểm API trên môi trường demo cô lập. Kết quả test bị skip vì thiếu tài khoản hoặc dữ liệu được ghi là chưa xác minh.
- **Bàn giao toàn bộ khi nghỉ việc/điều chuyển** dùng API theo hồ sơ, với `toItAdminEmployeeId` lấy từ `itAdminList`. Việc này triển khai được theo contract hiện tại. **Tra cứu tự do từng ứng dụng hoặc thuê bao để bàn giao** cần nguồn đọc dành cho Super Admin. Nếu chưa có, ghi đây là phần phụ thuộc BE, giữ picker ở trạng thái không khả dụng và nghiệm thu riêng các nguồn workspace/lô khóa đã có quyền đọc.
- Nếu còn phần phụ thuộc BE, lần bàn giao ghi rõ nhóm đã đạt, operation còn thiếu, cách tái kiểm và ảnh hưởng tới người dùng. Các hành vi Đợt 6 được ghi riêng theo phiên bản máy chủ có hỗ trợ.

## 0. Chốt baseline và truy vết màn đang chạy · P0

- [ ] Đọc entry point trong `app/features/dashboard/dashboard-page.tsx`, `it-admin/it-admin-screen.tsx`, `it-admin/it-admin-nav.ts`, `super-admin/super-admin-screen.tsx` và `super-admin/super-admin-nav.ts`. Rà cả tab, query URL và liên kết từ dashboard/thông báo trước khi chọn component cần sửa.
- [ ] Khi tiếp tục từ worktree đang sửa dở, chạy `git status --short` và đọc diff trước khi edit. Tại lượt rà soát, đã có thay đổi ở form gói IT Admin, điều chuyển, bộ xử lý lỗi và một test tạm. Rà phần đã làm bằng test của nhóm tương ứng trước khi viết thêm.
- [ ] Ghi lại nhánh, HEAD, Swagger đích và kết quả so manifest. Chạy `pnpm api:validate`. Chỉ chạy `pnpm api:generate` khi hợp đồng của đích triển khai thay đổi hoặc client hiện có thiếu kiểu/operation. Review diff generated trước khi sửa consumer.
- [ ] Chạy `pnpm typecheck` và ghi lỗi baseline theo file. Đối chiếu từng lỗi đã thấy với nhóm xử lý bên dưới. Kiểm tra quyền đọc và quyền ghi bằng bảng API theo vai. Nếu hai quyền khác nhau, thiết kế nguồn chọn dữ liệu theo đúng quyền đọc.
- [ ] Dùng fixture có kiểu và MSW cho các ca mutation trước khi thử BE. Dùng tài khoản IT Admin của hai phạm vi khác nhau và một Super Admin trên môi trường demo cô lập cho các ca ghi. Dùng test tạm dưới `app/` theo quy định FE, ghi kết quả rồi dọn trước bàn giao.

**Đạt khi** xác định được đường vào thật của tất cả màn cần sửa, các lỗi nền được ghi nhận và backend đích được xác nhận theo manifest.

## 1. Nghỉ việc, điều chuyển và người kế nhiệm · P0

**File chính**

- IT Admin: `it-admin/offboarding/views/it-offboarding-view.tsx`, `it-admin/offboarding/components/offboarding-details.tsx`, `it-admin/transfers/views/it-transfers-view.tsx`, `it-admin/transfers/components/transfer-filters.tsx` và `transfer-detail.tsx`.
- Super Admin: `super-admin/personnel/components/offboarding-panel.tsx`, `offboarding-detail.tsx`, `employee-event-form.tsx`, `event-impact-preview.tsx`; `super-admin/transfer/components/transfer-detail.tsx`; `super-admin/departments/components/department-action-form.tsx` và `department-head-picker.tsx`.
- Dịch vụ dùng chung: `super-admin/shared/hooks/use-personnel-mutation-feedback.ts` và bản dịch nhân sự VI/EN.

- [ ] Thêm bộ lọc server `roleFlag` cho hai màn danh sách, reset trang khi đổi bộ lọc. Hiển thị cờ `EMERGENCY_ACCOUNT_HOLDER` ở danh sách/chi tiết khi cờ là `true`. Giữ nhánh xử lý khóa lạ và dữ liệu lịch sử.
- [ ] Gỡ API param `graceEndsFrom`, `graceEndsBefore`, cột và khối chi tiết `grace` tại các màn nhân sự đã đổi contract. URL cũ vẫn mở được, query gửi BE chỉ lấy field còn hiệu lực. Gỡ cột `regranted` đã bị bỏ và phần `dataLossOnRemoval` ở chi tiết quyền nghỉ việc của hai role. Tổng quan Super Admin dùng hai chỉ số điều chuyển `revoking`, `revocationFailed`. Đồng bộ fixture `test/audits/mf23-contract-fixtures.ts` và kỳ vọng MF2/MF3 với schema hiện hành.
- [ ] Dựng trạng thái theo `state`, `closed`, `accessBlocked`, `blockers` do BE trả. Với `WITH_LAST_DAY` kiểm trước, trong và sau ngày làm việc cuối. Với `BLOCK_NOW` kiểm `LEFT` và trạng thái khóa ngay. Rà nút Ghi đã nghỉ trong cả danh sách và chi tiết: nếu giữ thao tác dự phòng, chỉ hiện khi hồ sơ còn `HANDING_OVER`, đã qua ngày cuối theo múi giờ nghiệp vụ, và hướng dẫn rõ hệ thống có xử lý tự động.
- [ ] IT Admin mở/khép việc thu hồi theo phạm vi phòng, người làm thay hoặc chỉ định riêng và theo mốc `accessBlocked` của bản đích. Khi BE trả 403/404, cập nhật đúng trạng thái quyền. Super Admin đọc lịch sử, xử lý bàn giao hoặc chỉ định người làm theo operation dành cho vai.
- [ ] Nối picker kế nhiệm với `departmentSuccessorCandidatesList(departmentId, { leavingEmployeeId, on })`. Đọc lại ứng viên khi đổi ngày hoặc đối tượng. Chỉ giữ người chọn còn hợp lệ. Dùng `departmentSuccessorDesignate` và `departmentSuccessorClear`, rồi invalidate phòng, ứng viên, hồ sơ và tổng quan có liên quan.

**Đạt khi** hai role lọc được hồ sơ có người giữ tài khoản khẩn cấp, link cũ còn mở được, ca bàn giao và tự chuyển `LEFT` đúng, hồ sơ đã đóng chỉ đọc, và IT Admin ngoài phạm vi gặp đúng 403/404.

## 2. Đề xuất phần mềm mới, cấp quyền và hóa đơn · P0

**File chính.** `it-admin/dept-catalog/components/department-software-proposals.tsx`, `catalog-plan-editor.tsx`, `catalog-plan-rules.tsx`; `it-admin/shadow-it/` và nhánh `shadow-it` ở `it-admin-screen.tsx`; `it-admin/provisioning/components/provisioning-expiry-queue.tsx`; `it-admin/purchases/hooks/use-invoice-entry.ts`, `use-invoice-responsibility.ts` và `it-admin/purchases/components/invoice-subscription-link.tsx`.

- [ ] Chuyển liên kết/tuyến `shadow-it` cũ về danh sách đề xuất phần mềm phòng. Dọn imports và component chỉ gọi các operation `accessRequestAssessment*`, `assessmentQueue*`, `assessmentDecisionList` đã bỏ. Rà link cũ từ thông báo, sidebar và bookmark. Giữ luồng soát thành viên workspace công ty đi theo phần nghiệp vụ riêng.
- [ ] Tách hai nhánh chấp nhận. `CATALOG` giữ luồng hiện có theo contract. `NEW_APPLICATION` mở form chọn ứng dụng và gói đã có trong danh mục, gửi `applicationId`, `planId` và `review`. Cho tạo ứng dụng/gói qua đường hiện có rồi quay lại đề xuất. Với `SENSITIVE`, yêu cầu `securityOpinion` trước khi gửi. Giữ form khi gặp lỗi sai ứng dụng/gói hoặc BE yêu cầu ý kiến bảo mật. Thành công thì cập nhật đề xuất và danh sách phần mềm phòng.
- [ ] Soát luồng cấp khi đã có ghế và thiếu ghế. Khi thiếu ghế cho Request đang chờ cấp, dùng `provisioningTaskGrant` kèm `purchase` theo từng Request. Giữ thao tác nhập kho độc lập qua API mua ghế tương ứng. Dựng tiến trình đến khi BE trả trạng thái hoàn tất. Mất phản hồi sau ghi thì đọc lại Request/tác vụ trước khi cho gửi lại.
- [ ] Đồng bộ hàng quyền sắp/hết hạn với `AssignmentExpiryQueueListParams`. Bỏ lọc/cột `debt` đã mất, dựng hành động theo `status`, `handover` và `revocation` từ BE. Bỏ checkbox, payload và cảnh báo `dataLossOnRemoval` cũ trong form gói và hàng hết hạn; giữ ghi chú/checklist thu hồi đang có trong contract. Đồng bộ `test/it-catalog-fixtures.ts`.
- [ ] Soát hóa đơn theo loại hồ sơ. Với nhánh mua thêm ghế `K2` cho Request, dùng cặp `subscriptionId` + `seatPurchaseId` xuyên suốt từ đường dẫn, form, preview và submit. Giữ luồng hóa đơn định kỳ và luồng `K1`/`K4` theo contract riêng. Dùng test để kiểm scope của thay đổi payload.
- [ ] Kiểm hiển thị và payload `tier` của gói theo generated type. Rà luồng đổi gói cùng thuê bao với `outcome = IN_PLACE`.
- [ ] Rà các màn tự phục vụ mà IT Admin đi vào qua dashboard. Request cần thời hạn tháng dùng giới hạn 1–12, bỏ `termMonths` khi chọn đến cuối năm, và giữ cách gửi của bản nháp đúng DTO riêng. Khi người xin rút sau khi IT đã bấm Cấp, hiện `ACCESS_REQUEST.WITHDRAWAL_AFTER_DECISION`, tải lại chi tiết và cập nhật nút theo trạng thái BE. Rà thêm form hồ sơ bổ sung gói cá nhân nếu luồng này mở từ dashboard IT Admin.

**Đạt khi** đề xuất `CATALOG` vẫn nhận được, đề xuất nhạy cảm yêu cầu ý kiến bảo mật, mua thêm ghế đi qua đúng Request, hóa đơn K2 tới đúng nguồn mua và ca đổi gói tại chỗ giữ vùng trạng thái đúng.

## 3. Workspace và ghế quản trị khẩn cấp · P0

**File chính.** `it-admin/dept-catalog/views/it-workspaces-view.tsx`, `it-admin/dept-catalog/components/workspace-editor.tsx`, `workspace-detail.tsx`, `it-admin/dept-catalog/hooks/use-workspace-feedback.ts`, `super-admin/operations/components/read-only-monitoring-panels.tsx` và `super-admin/accounts/components/responsibility-transfer.tsx`.

- [ ] IT Admin dùng danh sách thuê bao `ACTIVE` của workspace và `subscriptionGet().data.lines[]` để chọn dòng K2. Dùng `itAdminList` cho picker người giữ và giữ lựa chọn khi đổi trang. Giữ một mục rõ nghĩa để bỏ chọn dòng khi người dùng chủ động thực hiện.
- [ ] Dựng payload kiểu `UpdateWorkspaceBodyDto`. Bản nháp tài khoản chưa đổi thì bỏ cả `emergencyAccount`. Khi cập nhật khối, gửi đủ `identity`, `occupiesSeat`, `holderEmployeeId`, `lastReviewedOn`. Trong khối gửi lên, bỏ `subscriptionLineId` để giữ dòng, gửi `null` để bỏ dòng, gửi ID để đặt/đổi dòng. Xóa tài khoản là `emergencyAccount: null` và cần thao tác riêng. Dùng `expectedUpdatedAt` của bản đã mở.
- [ ] Dùng kiểu generated cho bộ lọc hai role. Gắn nhãn VI/EN của hai flag đã có trong `role-contract-updates.ts` vào namespace workspace của IT Admin và Super Admin, đồng thời giữ các flag hiện có. Detail hiện đúng ba trạng thái. Khi gặp `WORKSPACE.STALE` hoặc `EMERGENCY_LINE_FULL`, giữ nội dung đã nhập, tải lại dữ liệu cần thiết và để người dùng quyết định lần gửi tiếp. Xử lý `EMERGENCY_LINE_WITHOUT_SEAT`, `EMERGENCY_LINE_NOT_FOUND`, `EMERGENCY_LINE_NOT_SERVING` tại trường liên quan.
- [ ] Sau mutation thành công, invalidate danh sách/chi tiết workspace, thuê bao, sổ ghế/kho và số đếm thông báo nếu liên quan. Điều hướng `WORKSPACE_EMERGENCY_SEAT_ENDED` về chi tiết workspace từ đường dẫn được phép.
- [ ] Super Admin xem seat/dòng ở panel workspace hiện có trong Vận hành. Từ đó sang chức năng dùng `workspaceResponsibleItAdminChange` và chuyển sẵn workspace đang xem. Hiện tại hai picker kế bên gọi `applicationList` và `subscriptionList`, nhưng manifest cấp hai API đọc này cho IT Admin và Finance. Xác nhận nguồn tra cứu được phép cho Super Admin trước khi sửa picker. Khi đã có định danh từ hồ sơ bàn giao có quyền, dùng định danh đó cho operation ghi tương ứng. Với môi trường thiếu nguồn tra cứu, hiển thị giới hạn và tắt picker phụ thuộc GET 403.

**Đạt khi** chọn/giữ/bỏ dòng gửi ba payload khác nhau, ghế xuất hiện đúng ở kho, đổi người phụ trách tải lại dữ liệu, và request của Super Admin sử dụng đúng operation được phép.

## 4. Gia hạn thuê bao · P1, sau workspace

**File chính.** `it-admin/renewals/components/renewal-proposal-dialog.tsx`, `renewal-detail.tsx`, `renewal-outcome-dialog.tsx`, `it-admin/renewals/renewal-evidence.ts` và `it-admin/renewals/views/it-renewals-view.tsx`.

- [ ] Hiển thị `seatsNeeded.emergencySeats` trong xem trước và `lines[].emergencySeats` theo dòng ở xem trước/chi tiết. Cho phép hiển thị số 0 khi BE trả 0, và hiện trạng thái thiếu dữ liệu nếu chạy ở hợp đồng cũ. Lấy `target`, `total`, `canCancel`, `callerIsResponsible` từ BE. Tải lại adjustment trước submit, yêu cầu xem lại nếu mục tiêu hoặc quyền đổi.
- [ ] Dùng quy tắc bằng chứng hiện có cho `VENDOR_REFUSED`, `DIFFERENT` và mức tối thiểu nhà cung cấp khi áp dụng. Bảo toàn xử lý kỳ nhiều dòng, trường hợp tự gia hạn `UNCONFIRMED` và dữ liệu gia hạn cũ. Dùng `error.code` cho 409; chỉ đọc `details.emergencySeats` nếu có giá trị hợp lệ vì Changelog và Reference gắn field này vào hai mã khác nhau.
- [ ] Kiểm ca chỉ còn ghế khẩn cấp khi có dữ liệu demo phù hợp: kế hoạch dòng về 0 hợp lệ theo cờ từ BE, và ghế kết thúc hoặc chuyển đúng dòng ở kỳ tiếp theo. Cập nhật danh sách/chi tiết, adjustment, workspace và kho sau khi xác nhận.

**Đạt khi** ghế khẩn cấp xuất hiện đúng từng dòng, tổng khớp BE, hồ sơ ghi thành công với đủ minh chứng và IT Admin ngoài người phụ trách không thể ghi.

## 5. Thông báo theo dõi, thiết bị và ghế không dùng · P1

**File chính.** `super-admin/operations/views/super-admin-operations-view.tsx`, bổ sung `super-admin/operations/components/monitoring-notice-panel.tsx`; `it-admin/device-collectors/components/device-results.tsx`, `signature-dialog.tsx`, `it-admin/optimization/it-optimization-view.tsx` và tài nguyên dịch tương ứng.

- [ ] Đặt mục Thông báo theo dõi trong khu vực Vận hành của Super Admin. Đọc `monitoringNoticeCurrentGet`. Form phát hành dùng `monitoringNoticeVersionCreate` với nội dung thu, dữ liệu ngoài phạm vi thu, mục đích, lưu giữ và quyền dừng. Nhận biết bản đầu tiên qua phản hồi của BE. Với bản kế tiếp, so hai cờ `includesToolStatus` và `includesAccountIdentity`: cờ nào được bật thêm thì bật và khóa `requiresReacknowledgement`. Khi lưu, ưu tiên thông tin bản mới nhất. Nếu BE từ chối vì yêu cầu xác nhận lại, tải bản đang hiệu lực và giữ bản nháp để sửa.
- [ ] Check form trình bày rõ email tài khoản AI được gửi khi bật thu danh tính. Sau phát hành, invalidate notice đang hiệu lực và cache liên quan tới việc xác nhận. BM-06 tiếp tục dùng `SIGNATURE_RECORD`, kèm `noticeVersionId` của bản hiệu lực. Kiểm lại màn xác nhận của người giữ máy như một điểm nghiệm thu liên vai.
- [ ] Trên `deviceUsageList`, giữ tổng lượt và token từ BE, thêm chi tiết `accounts[]` theo nhóm và `unattributedResponses`. Dùng nhãn VI/EN riêng cho 4 nhóm, email null và danh sách rỗng. Giữ quyền đọc theo IT Admin phụ trách. Nếu đi qua chế độ chính mình thì dùng `myDeviceUsageList`. Các API ghi lô của collector thuộc ứng dụng Tool.
- [ ] Rà `deviceHolderChange` từ màn máy công ty. Xét quyền theo phòng của người đang giữ máy. Kiểm ca IT Admin của phòng hiện tại bàn giao sang phòng khác và ca IT Admin chỉ phụ trách phòng nhận bị từ chối. Sau khi đổi người giữ, tải lại đăng ký, bản ký, trạng thái thu thập và dữ liệu hiển thị theo bản đăng ký.
- [ ] Ghế không dùng hiển thị `OTHER_ACCOUNT` ở list/chi tiết và `otherAccountDays` ở detail/reclaim khi giá trị có mặt. Khi null, ẩn dòng. Giữ phân biệt thiếu bằng chứng với 0 ngày. Thêm bản dịch cho lý do `TRANSFER_REVOKING` ở `optimization-escalation.tsx`. Xử lý ca khuyến nghị bị thay thế sau khi tải lại, cập nhật nút và danh sách theo trạng thái mới. Rà mặc định ân hạn 0 ngày, quyền theo phòng đối với đẩy sớm/trả về/mở thu hồi G2, và người nhận thông báo usage cũ theo vai trong Guide.
- [ ] Rà phiếu SaaS bằng test trước khi thay đổi. Giữ đánh dấu Trùng qua API riêng cho phiếu còn mở theo contract đích, kèm 1–3 tệp bằng chứng, và hiển thị cửa sổ mở lại theo 5 ngày làm việc mặc định. Kiểm ca IT ngoài phạm vi và phiếu đã đóng. Quyền đọc sau khi chuyển phòng của Đợt 6 cần kiểm thử riêng khi đích xác nhận hỗ trợ.

**Đạt khi** Super Admin phát hành được thông báo đúng quy tắc, máy đang thu quay về chờ xác nhận khi phù hợp, bảng IT Admin hiện số liệu theo tài khoản mà vẫn giữ tổng BE, và khuyến nghị cũ với `null` vẫn xem được.

## 6. Rà tổng quan, giao diện và điều hướng · P1

**File chính.** `it-admin/overview/`, `super-admin/overview/components/dashboard-metrics.tsx`, `super-admin/operations/components/operations-reports.tsx`, hai file navigation và `app/shared/i18n/`.

- [ ] Kiểm các tile bị tác động theo `COUNTED`, `AT_SOURCE`, `NOT_AVAILABLE` và nguồn điều hướng. Với trạng thái thiếu dữ liệu, hiển thị lý do. KPI-1 thuộc quyết định Đợt 6 và cần hợp đồng riêng trước khi đưa vào tổng quan.
- [ ] Nối danh sách quyền theo vai bằng `roleRightList` cho hai vai. Với IT Admin phụ trách nguồn, đặt lối vào cấp quyền ở kho, dùng `roleRightGrant` với người thụ hưởng Người duyệt chi, nguồn dòng thuê bao hoặc lô khóa hợp lệ, định danh tài khoản và 1–3 tệp bằng chứng. Dùng nguồn chọn người được phép hoặc định danh chính thức từ hồ sơ được giao, xác thực bằng BE. Super Admin dùng danh sách ở Vận hành để theo dõi. Kiểm 403 ngoài phạm vi nguồn và 422 khi người thụ hưởng sai vai.
- [ ] Kiểm liên kết từ thông báo và dashboard về đúng tab/chi tiết. Với ghi, đổi hoặc hủy sự kiện nghỉ việc/điều chuyển, route theo `PERSONNEL_EVENT_RECORDED` và `params.eventKind`. Kiểm cả `WORKSPACE_EMERGENCY_SEAT_ENDED` và các thông báo phiếu SaaS trong catalogue. Giữ bộ lọc khi quay lại danh sách. Bổ sung ca mở trực tiếp URL, đổi role, quyền hết hiệu lực và reload.
- [ ] Mỗi màn có loading, empty, lỗi có cách thử lại, thiếu quyền và trạng thái gửi đang xử lý. Kiểm nút chính, escape/focus dialog, đọc được bằng bàn phím, định dạng số/ngày, bảng ở viewport hẹp và text dài. Kiểm VI/EN và mã enum chưa biết. Labels do BE cung cấp cho thông báo dùng theo quy ước hiện hành.

**Đạt khi** các lối vào chính đi được từ dashboard, sidebar và link trực tiếp ở cả hai role, không có nhãn thiếu bản dịch hoặc thao tác ghi lặp.

## 7. Nghiệm thu, thứ tự tích hợp và xử lý sự cố

- [ ] **Thứ tự.** Nhóm 0 → nhóm 1 → nhóm 2 → nhóm 3 → nhóm 4 → nhóm 5 → nhóm 6. Nhóm 4 cần dữ liệu workspace của nhóm 3. Nhóm 5 kiểm cả đường phát hành, xác nhận và hiển thị. Có thể nghiệm thu độc lập từng nhóm P0 trước khi đưa P1 lên.
- [ ] **Kiểm tự động.** Chạy kiểm tra theo file trong mỗi nhóm bằng `pnpm exec vitest run <đường-dẫn-test>` khi test tạm còn tồn tại. Cuối đợt, chạy `pnpm api:validate`, `pnpm typecheck`, `pnpm check`. Chạy bộ audit MF2/MF3 bằng `pnpm exec vitest run --config test/mf23-audit.config.ts` nếu fixture và ca nhân sự được sửa. Ghi riêng lỗi đã có ở baseline, lỗi phát sinh và bằng chứng pass từng nhóm. Review diff generated nếu đã sinh lại và kiểm chứng riêng vai khác nếu adapter dùng chung thay đổi.
- [ ] **Kiểm browser.** Thử hai tài khoản IT ở hai phạm vi và một Super Admin. Kịch bản tối thiểu gồm workspace thêm/chuyển/bỏ ghế, gia hạn và trường hợp thiếu bằng chứng, nghỉ việc đã có cờ và ngoài phạm vi, kế nhiệm, đề xuất nhạy cảm, mua ghế/hóa đơn K2, phát hành thông báo và người giữ xác nhận lại, đọc usage nhiều nhóm và ghost seat lịch sử. Với từng nhóm, ghi kết quả ca chuẩn, ca thiếu quyền hoặc trạng thái cũ, và kiểm request/response tương ứng.
- [ ] **Bằng chứng nghiệm thu.** Ghi môi trường và phiên bản hợp đồng, vai, đường vào, operation, kết quả mong đợi/thực tế và trạng thái đạt, lỗi hoặc chưa xác minh. Giữ credential trong `.env.e2e` hoặc cấu hình môi trường. Dùng `pnpm exec playwright test e2e/mf2-mf3.spec.ts` để kiểm tra lại bộ E2E nhân sự sau khi đồng bộ kỳ vọng. Với các luồng làm đổi cấu hình dùng chung, dùng bản demo cô lập hoặc MSW trước khi kiểm API thật. Vai IT Admin thứ hai có thể chạy ở một phiên riêng theo thiết lập trong [hướng dẫn E2E](../../../e2e/README.md).
- [ ] **Điều kiện phát hành.** P0 qua nghiệm thu. P1 có bằng chứng từ Swagger của môi trường đích và browser smoke. Nếu phát hiện 422 do field chưa được hỗ trợ, lùi phần UI/payload phụ thuộc bằng cách phát hành lại bản FE đã kiểm chứng cho môi trường đó. Nếu ghi bị mất phản hồi, đọc lại trạng thái BE trước khi thử lại. Việc điều chỉnh dữ liệu demo và rollout dùng quy trình của môi trường đích.

### Dữ liệu khởi đầu và kết quả cần quan sát

| Luồng                 | Dữ liệu và kiểm chứng                                                                                                                                                                                                                                                                                                              |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nghỉ việc và bàn giao | Demo Super Admin mở hồ sơ NV-ITA3 đang bàn giao. Trong môi trường cô lập, bàn giao cho NV-ITA1 rồi kiểm `itHandover.state = DONE` và số bản ghi đã bàn giao. IT Admin phòng ENG có thể mở NV-ENG6. Tài khoản IT Admin phòng khác kiểm trường hợp 403/404 theo operation.                                                           |
| Đề xuất phần mềm mới  | Tìm đề xuất Miro cho ENG. Kiểm request có `applicationId`, `planId`, `review` và danh sách tải lại sau khi chấp nhận. Dùng fixture `SENSITIVE` để kiểm thiếu `securityOpinion` và giữ nháp khi BE trả 422.                                                                                                                         |
| Workspace và gia hạn  | Tạo fixture một dòng K2 còn ghế và một dòng hết ghế. Kiểm ba cách giữ, bỏ và đổi dòng bằng request body thực gửi. Kiểm hai bộ lọc flag, 409 hết ghế, và `emergencySeats` đã nằm trong tổng BE.                                                                                                                                     |
| Mua ghế và hóa đơn K2 | Chọn Request đã duyệt đang chờ cấp và thiếu ghế trong demo. Kiểm lần mua sinh từ thao tác cấp. Form hóa đơn nhận đúng cặp `subscriptionId` + `seatPurchaseId` khi mở bằng đường dẫn phát sinh từ lần mua.                                                                                                                          |
| Máy và thông báo      | Đối chiếu máy SV-LT-001 đang thu và SV-LT-003 đang chờ xác nhận theo [Guide collector](../../../../docs/Figma%20UI-UX/API-Integration/flows/ai-collector-device.md). Dùng fixture tổng BE nhỏ hơn tổng các thành phần để kiểm cách hiển thị, và môi trường cô lập để xác nhận trạng thái máy sau khi phát hành bản thu thêm email. |
| Ghế không dùng        | Dùng ca NV-FIN1 trong [Guide ghế không dùng](../../../../docs/Figma%20UI-UX/API-Integration/flows/ghost-seat-reclaim.md) nếu seed có dữ liệu. Regression gồm `OTHER_ACCOUNT`, `otherAccountDays = 5` và một bản ghi cũ có `otherAccountDays = null`.                                                                               |

### Ma trận lỗi tối thiểu

| Ca                                                    | Tiêu chí                                                                                                          |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 403/404                                               | Quyền và phạm vi do BE quyết định. FE điều hướng hoặc hiển thị trạng thái phù hợp mà giữ dữ liệu hợp lệ đang xem. |
| 409 stale, đầy ghế, đã ghi hoặc policy/notice vừa đổi | Tải lại dữ liệu nguồn, chỉ ra thay đổi, giữ draft và để người dùng quyết định lại.                                |
| 422, thiếu tệp hoặc ý kiến bảo mật                    | Gắn lỗi đúng trường và giữ dữ liệu, bản nháp và tệp còn hợp lệ.                                                   |
| Mất phản hồi / nhấn lặp                               | Một yêu cầu ghi trong mỗi thao tác. Trạng thái mới chỉ hiển thị khi đã đọc lại hoặc server xác nhận.              |
| Contract cũ hoặc bản ghi lịch sử                      | Kiểm field thiếu, `null`, số 0, mã enum chưa biết và quyền thao tác tương ứng.                                    |
