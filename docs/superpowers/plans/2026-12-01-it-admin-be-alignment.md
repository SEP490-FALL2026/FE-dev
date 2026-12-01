# IT Admin BE Alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Thực hiện tuần tự; không tự giao việc cho subagent, commit, push hoặc deploy.

**Goal:** Hoàn thiện FE IT Admin theo chín nhóm thay đổi BE từ 19/11 đến 01/12/2026; dashboard tổng quan chỉ giữ biểu đồ theo yêu cầu người dùng.

**Architecture:** Giữ React Router và các vertical slice IT Admin hiện tại. Dữ liệu và quyền lấy từ Orval/TanStack Query; tài nguyên dùng chung nhiều vai đặt tại entities. Mỗi nhóm có thay đổi, kiểm thử và bàn giao riêng; chức năng đã có được giữ và kiểm chứng, không viết lại mặc định.

**Tech Stack:** React 19, React Router 7, TypeScript, TanStack Query 5, Orval 8, Tailwind CSS 4, i18next, Vitest/Testing Library/MSW, Recharts.

## Global Constraints

- Đường dẫn source dưới đây tính từ gốc FE. Nguồn hướng dẫn API: `../docs/Figma UI-UX/API-Integration/` (gọi tắt API guide).
- Baseline docs: BE `75346093`, cùng cây với `main f61a686c`; manifest 479 operation, SHA-256 `c998a7a2bf0ef7b3156a30e459dd0548f8e652e9b622054c25c3ad715ff21327`. Đây là baseline tài liệu, không thay bằng chứng API đang chạy khi triển khai.
- Đọc bảng “Theo trường hợp” và “Gửi sai thì nhận” của reference tương ứng; changelog 30/11 làm rõ hành vi, không thêm contract.
- Không sửa tay `app/shared/api/generated/`; chỉ sinh từ Swagger trực tiếp bằng `pnpm api:validate`, `pnpm api:generate` khi cần đổi client. Không đổi nguồn Orval sang snapshot cục bộ.
- Không sửa `AGENTS.md`, `ARCHITECTURE.md`, `UI_UX_DESIGN_GUIDELINES.md` trong phạm vi này.
- Nội dung UI mới dịch VI/EN cùng lúc; dùng toast cho kết quả mutation, trạng thái trang cho loading/error/empty. Giữ draft khi lỗi, chặn gửi lặp, không tự retry ghi sau timeout/503.
- Trạng thái nghiệp vụ và quyền theo BE; IT không duyệt nhu cầu/chi, không tự đổi người phụ trách bản ghi. Người làm thay theo phòng không có quyền sửa bản ghi người khác phụ trách.
- Giá trị tiền là chuỗi VND nguyên; ngày nghiệp vụ giữ `YYYY-MM-DD`; `expectedUpdatedAt` lấy nguyên văn UTC từ đúng bản ghi.
- View dưới 400 dòng, component mục tiêu dưới 300 dòng, giới hạn cứng TypeScript/TSX 500 dòng. Không import nội bộ feature khác.
- Không thêm lại dãy thẻ “Công việc cần theo dõi”, lịch việc, KPI cards hoặc lối tắt vào dashboard. Các hàng việc/cảnh báo ở đúng màn nghiệp vụ.
- Kiểm thử ghi bằng MSW, không ghi dữ liệu lên VPS dùng chung. Chỉ đánh dấu hoàn tất nhóm khi có bằng chứng nghiệm thu nhóm đó.

## Phạm vi được giao và trạng thái

Đã hoàn tất Task 0 (dashboard), Task 1/G2 và Task 2/G1. Task 3/G5 đã triển khai workspace, kỳ nhiều dòng, đọc sổ, thêm dòng và mua seat; **chưa đóng G5** vì Swagger trực tiếp vẫn thiếu phiên bản dòng cho sửa giá/điều chỉnh/giảm seat. Task 4/G6 đã triển khai lô khóa, luồng REQUEST và KPI-4; bằng chứng kiểm thử và giới hạn ghi cuối file. Task 5–9 chưa thực hiện. Chín nhóm không đồng nghĩa chín lỗi hoặc chín màn hình; mỗi nhóm có thể có nhiều lát triển khai.

| Nhóm | Nội dung                             | Hiện trạng đã đọc trong source                                                                         | Phần cần thực hiện/kiểm chứng                                                                                     |
| ---- | ------------------------------------ | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| G1   | Email khi cấp quyền                  | Hàng cấp đang dùng điền sẵn `workEmail`, bỏ email mặc định khỏi payload; chi tiết tác vụ đã hiện email | Regression các kiểu gói/nhóm và xử lý null, email sửa, trường trống; kiểm tra component cấp cũ không còn được gọi |
| G2   | IT phụ trách/làm thay                | Có lọc phòng được giao, `actingItAdmins`, `awaitingItAdmin`, giới hạn thao tác tác vụ                  | Rà đồng nhất mọi màn ghi, chỉ định theo việc, phòng không IT, người chưa bắt đầu và read-only                     |
| G3   | Máy công ty và thu máy               | Có nhập máy/đổi người giữ/ngừng dùng, collector và quyền theo phòng                                    | Bổ sung vòng đời đầy đủ, hàng thu máy, kết quả thu máy, lọc trạng thái, collector enable                          |
| G4   | K4 gắn máy                           | Generated client đã có activation APIs; chưa tìm thấy chỗ gọi trong IT feature                         | Form keyBinding, kích hoạt/gỡ/chuyển, quyết định license khi thay/mất máy, trần lượt khóa                         |
| G5   | Workspace, nhiều dòng, sổ seat       | Có chọn workspace và tạo thuê bao một gói; workspace setup còn gọi route legacy                        | Màn workspace thực; nhiều dòng, sổ seat, mua thêm/điều chỉnh/giảm; đóng khoảng trống phiên bản dòng               |
| G6   | Lô K4, kho, gia hạn theo dòng        | Có danh sách/tạo lô, key vault và payload gia hạn theo dòng                                            | Chi tiết/sửa lô, flow lô REQUEST sau mở tác vụ, kiểm kho không K1/HOLDERS, KPI-4 và regression gia hạn            |
| G7   | Hóa đơn và người phụ trách           | Có link lần mua/dòng/lô, kiểm người phụ trách và test đợt 3                                            | Hoàn thiện liên kết từ màn mua, quyền nộp/nộp lại, nhãn/lỗi và điều hướng thông báo                               |
| G8   | File bằng chứng                      | Chưa tìm thấy `evidenceDocumentIds` hoặc evidence-file API trong IT feature                            | Upload 3 mục đích thao tác, xem/tải, quyền và lỗi file; không tái dùng purpose hóa đơn                            |
| G9   | Phiếu nhiều gói, trả lời khi gửi lại | Entities đã có ticket/reply; Employee/Manager/Approver đã dùng một phần                                | Nối ngữ cảnh phiếu/ghi chú vào thẩm định IT; làm đường tự phục vụ IT qua thành phần chung, cấp từng mục           |

Thứ tự thực hiện: **G2 → G1 → G5 → G6 → G7 → G3 → G4 → G8 → G9**. G2 đặt nền quyền; G5 cung cấp workspace/dòng; G6/G7 nối mua và hóa đơn; G3 đi trước activation G4. G8 và G9 dùng luồng cấp đã ổn định. Trong G5 làm workspace và đọc sổ trước; phần mutation cần phiên bản dòng bị khóa theo điều kiện dưới.

## Task 0 — Dashboard chỉ giữ biểu đồ

**Files:**

- Modify: `app/features/dashboard/it-admin/overview/components/it-operations-overview.tsx`.
- Modify: `app/features/dashboard/it-admin/it-admin-screen.tsx`.
- Modify: `app/features/dashboard/it-admin/overview/it-overview-view.test.tsx`.
- Test: `app/features/dashboard/it-admin/overview/it-department-work.test.tsx` render trực tiếp `ItDepartmentWork` để giữ kiểm thử phòng ban độc lập với overview; hai test cũ đã fail trước sửa vì tìm lối vào không còn tồn tại.

- [x] Bỏ tiêu đề/phạm vi của khối công việc và toàn bộ chín thẻ trong ảnh người dùng.
- [x] Bỏ query `itAdminDashboardGet`, metadata số phòng/ngày dữ liệu và nút refresh của query đã bỏ. Giữ tiêu đề trang và `ItUsageChart`, gồm truy vấn usage và trạng thái chart hiện có.
- [x] Bỏ prop điều hướng không còn cần ở overview và cập nhật consumer.
- [x] Cập nhật test hiện hữu; đã chạy đỏ trước implementation vì còn gọi dashboard API, sau sửa test pass.
- [x] Kiểm tra chất lượng source và TypeScript trực tiếp; ghi riêng giới hạn `pnpm typecheck` do môi trường/approval trong bằng chứng bên dưới.

**Nghiệm thu:** Không có khối công việc/thẻ số; chart vẫn gọi `usage-overview` và giữ loading/error/empty. Dashboard không gọi `/dashboards/it-admin` chỉ để tải số đã bỏ. Không thêm biểu đồ mới hoặc thay số liệu biểu đồ.

## Chuẩn bị trước nhóm nghiệp vụ đầu tiên

- [x] Ghi trạng thái Git, diff hiện có, chạy test nhóm liên quan và `pnpm typecheck` để phân biệt lỗi baseline.
- [x] Chạy `pnpm api:validate`; kiểm tra Swagger có operation/body/response của nhóm sắp làm. Nếu cần client mới thì `pnpm api:generate`, review diff generated.
- [x] Đối chiếu operation với API guide README, `roles/it-admin.md`, changelog và reference đúng nhóm; ghi sai khác có ảnh hưởng.
- [x] Tách G5 thành workspace → dòng/sổ → mua; G6 thành lô/nhập khóa → cấp REQUEST → gia hạn/KPI. Các nhóm máy và bằng chứng vẫn theo lát ở task tương ứng, chưa triển khai trong nhiệm vụ 3–4.

**Vướng mắc G5 đã xác nhận:** `app/shared/api/generated/model/subscriptions/subscriptionResponseDtoDataLinesItem.ts` không có `updatedAt`; sửa dòng và sổ cần phiên bản dòng. Không dùng timestamp thuê bao thay timestamp dòng, không ép kiểu tự thêm field. Kiểm Swagger trực tiếp khi bắt đầu G5; nếu vẫn thiếu, giữ đọc sổ/mua không cần phiên bản theo contract, chặn riêng các mutation cần timestamp và gửi BE yêu cầu cung cấp `lines[].updatedAt` hoặc API đọc dòng có phiên bản. Mở các mutation đó sau khi contract cập nhật và sinh lại client. Không coi thiếu field là lý do dừng các nhóm độc lập.

## Task 1 / G2 — Đồng nhất quyền IT phụ trách và làm thay

**Files hiện có:**

- `app/features/dashboard/it-admin/shared/hooks/use-it-managed-departments.ts`.
- `app/features/dashboard/it-admin/provisioning/task-actions.ts` và `components/provisioning-action-dialog.tsx`.
- `app/features/dashboard/it-admin/device-collectors/hooks/use-device-access.ts`.
- Các action trong `shadow-it/components/assessment-dialog.tsx`, `offboarding/components/offboarding-action-dialog.tsx`, `saas-issues/components/issue-transition-dialog.tsx`, `transfers/components/transfer-detail.tsx`, `optimization/` và `dept-catalog/components/department-software-editor.tsx`.
- Test: `shared/it-responsibility-contract.test.tsx`, `provisioning/task-actions.test.ts`, `device-collectors/` và test action bị ảnh hưởng.

**Interfaces:** Dùng `canOperateTask` hiện có cho tác vụ; nguồn ID là `/me.employee.id`, không suy từ tên hoặc chỉ `claimedBy`. Quyền theo bản ghi tiếp tục so `responsibleItAdminEmployeeId`, không gộp với quyền phòng.

- [x] Bổ sung ca test người phụ trách, người làm thay, người khác, `awaitingItAdmin`, chỉ định việc hết hiệu lực, người chưa bắt đầu; kiểm không gửi mutation bị cấm.
- [x] Rà từng action ghi và lựa chọn phòng; `MINE` chỉ phòng/việc được giao, `ALL` vẫn khóa ghi ngoài quyền. Read-only không làm mất quyền đọc hợp lệ.
- [x] Ẩn thao tác đổi người phụ trách/bàn giao IT chỉ Super Admin; thông báo chờ chỉ định ở đúng hàng việc. Không đưa về dashboard.
- [x] Mapping `*.NOT_IN_CHARGE`, `*.NOT_RESPONSIBLE`, `EMPLOYEE.NOT_STARTED`; giữ draft, không refresh token hoặc tự retry lỗi quyền.
- [x] Run `pnpm vitest run app/features/dashboard/it-admin/shared/it-responsibility-contract.test.tsx app/features/dashboard/it-admin/provisioning/task-actions.test.ts` và test action vừa sửa; `pnpm typecheck`.

**Nghiệm thu:** Người thấy tài nguyên nhưng không được làm không gửi được lệnh; thay IT làm mới quyền; giao máy giữa hai phòng yêu cầu phạm vi cả hai; việc chưa xếp phòng theo đúng `workKind/workId` được chỉ định.

## Task 2 / G1 — Khóa hồi quy email cấp quyền

**Files:** `provisioning/components/provisioning-grant-queue.tsx`, `provisioning/views/it-provisioning-view.tsx`, `provisioning/grant-email.test.tsx`, `provisioning/grant-queue-contract.test.tsx` dưới IT Admin. Đã kiểm consumer và xóa file legacy `provisioning/components/grant-dialog.tsx` không được import; hàng cấp dùng `provisioning-grant-queue.tsx`.

**Interfaces:** Dùng `GrantBodyDto` và `GrantQueueResponseDtoDataItemsItem` được sinh. Payload mặc định `{ requestId }`; nhóm thêm `beneficiaryEmployeeId`; email sửa khác mặc định thêm `accountIdentifier`.

- [x] Chạy các test email hiện có trước sửa; bổ sung xóa ô thành rỗng/toàn khoảng trắng, nhóm nhiều người, K1/K2/K4/K5 và người thiếu workEmail.
- [x] Giữ email điền sẵn theo đúng từng người; không lấy email người xin thay người thụ hưởng. Trường trống bỏ khỏi payload, cho BE fallback; null khóa cấp với hướng dẫn bổ sung hồ sơ.
- [x] Kiểm chi tiết tác vụ hiện cả email công việc và tài khoản thực cấp; không gọi API hồ sơ nhân viên của Super Admin.
- [x] Run `pnpm vitest run app/features/dashboard/it-admin/provisioning/grant-email.test.tsx app/features/dashboard/it-admin/provisioning/grant-queue-contract.test.tsx`; `pnpm typecheck`.

**Nghiệm thu:** G1 có thể kết thúc chỉ bằng kiểm chứng nếu behavior đang đúng; không viết lại dialog chỉ vì có changelog mới.

## Task 3 / G5 — Workspace, thuê bao nhiều dòng và sổ seat

**Files hiện có:** `dept-catalog/subscription-create.ts`, `subscription-update.ts`, `components/catalog-purchase-form.tsx`, `catalog-subscription-editor.tsx`, `catalog-workspace-setup.tsx`, `catalog-plan-subscriptions.tsx`, `subscription-extra-fields.tsx`, `hooks/use-purchase-workspaces.ts`.

**Create trong slice `dept-catalog`:** `views/it-workspaces-view.tsx`, `components/workspace-detail.tsx`, `workspace-editor.tsx`, `workspace-admins-editor.tsx`, `subscription-lines.tsx`, `subscription-line-editor.tsx`, `seat-ledger.tsx`, `seat-purchase-dialog.tsx`, `seat-correction-dialog.tsx`, `seat-reduction-dialog.tsx`; `hooks/use-workspace-feedback.ts`, `use-subscription-line-feedback.ts`; test tương ứng cạnh thành phần. Nối qua `it-admin-screen.tsx`, `it-admin-nav.ts`, `enums.ts` khi thêm mục Workspace. Không import giữa các slice.

**Interfaces:** Các operation `workspace*`, `subscriptionLine*` có sẵn trong generated. DTO form dùng `Parameters<typeof subscriptionLineUpdate>[1]`, `Parameters<typeof workspaceAdminsSet>[1]`. `subscriptionCreate` gửi đúng một nhánh `planId` hoặc `lines[]`.

- [x] Workspace list/detail/create/update/admins: kiểm nhiều workspace cùng vendor, người phụ trách, tối thiểu hai IT khác nhau, owner hợp lệ và lỗi stale/giữ draft; luồng mới không gọi `planWorkspaceProfileSet`. Đọc `workspaceGet.updatedAt` cho ghi workspace.
- [x] Khi tăng hạn mức admin: cập nhật hạn mức trước rồi đặt danh sách; khi hạ hạn mức: bớt người trước rồi hạ hạn mức. Cập nhật nguồn cache và phiên bản từ response sau từng bước; giữ form nếu bước sau lỗi.
- [x] Tạo thuê bao nhiều dòng 1–20 gói K2 cùng vendor, giá tháng VND nguyên > 0; không gửi giá/số seat ở gốc khi chọn nhánh lines. Nhánh nhiều dòng thiếu dữ liệu bị chặn, không quảng bá lưu nháp.
- [x] Chi tiết hiển thị dòng/giá/số seat hôm nay/tối thiểu/trạng thái; sổ seat có phân trang, dấu delta, căn cứ, lần mua và nhãn ngoài quy trình. Bỏ K1/PERPETUAL/primary/sửa số seat trực tiếp.
- [ ] Thêm dòng dùng phiên bản thuê bao; sửa giá/điều chỉnh/giảm dùng đúng phiên bản dòng sau khi giải quyết vướng mắc đã ghi. Không mở nút ghi khi thiếu phiên bản hoặc không phụ trách.
- [x] Mua thêm seat cho các tác vụ cấp đang mở, chọn đúng request/người và kiểm acting IT từ thẻ tác vụ, ngày mua, tùy chọn theo bậc hoặc đổi loại seat loại trừ nhau; kho còn trống xử lý `STOCK_AVAILABLE`. Giữ kết quả `seatPurchase.id/code` từ BE và đọc lại sổ cho G7.
- [ ] Test `SEAT_COUNT_VIA_LEDGER`, `PRICE_ON_LINES`, `BELOW_OCCUPANCY`, tháng đóng, `STALE`, read-only, double submit, lỗi một người làm cả lần mua bị từ chối. Mutation thành công invalidate subscription, ledger, stock, grant queue, invoice picker qua query key generated.
- [x] Chạy test toàn `dept-catalog`, `shared-stock`, `renewals`, cấp K4 và hồi quy email/hàng cấp; 104/104 pass. `pnpm typecheck` đầy đủ pass. Chi tiết cuối file.

**Phần G5 còn mở:** thêm dòng đã dùng phiên bản thuê bao; ba nút sửa giá/ghi theo nhà cung cấp/giảm seat bị khóa vì `subscriptionGet.lines[]` không có `updatedAt`. Không ép kiểu thêm field, không dùng phiên bản thuê bao thay thế, không mở các dialog ghi khi chưa có contract. Các ca ghi sổ cần phiên bản (bao gồm tháng đóng/giảm dưới occupancy của correction/reduction) chưa nghiệm thu; ca `BELOW_OCCUPANCY` của mua đổi loại seat đã có kiểm thử lỗi.

**Nghiệm thu:** Có luồng Workspace → kỳ thuê bao → dòng → sổ/mua, không phải form nhập ID rời rạc; các mutation thiếu contract phiên bản phải được ghi là chưa hoàn tất.

## Task 4 / G6 — Lô khóa, kho và gia hạn theo dòng

**Modify:** `dept-catalog/components/catalog-license-lots.tsx`, `catalog-key-vault.tsx`, `catalog-purchase-form.tsx`, `shared-stock/stock-subscriptions.tsx`, `stock-metrics.tsx`, `provisioning/components/provisioning-key-picker.tsx`, `provisioning-action-dialog.tsx`, `renewals/components/renewal-line-fields.tsx`, `renewal-proposal-dialog.tsx`, `renewal-outcome-dialog.tsx`, `renewal-detail.tsx`.

**Create:** `dept-catalog/components/license-lot-detail.tsx`, `license-lot-editor.tsx`; `renewals/components/renewal-missed-adjustment.tsx` và test cạnh component.

**Interfaces:** Dùng `licenseLotGet/Update/Create/KeyImport`; lô mới nhập khóa bằng `licenseLotKeyImport`, lookup bằng `licenseLotId`. Giữ đọc ID khoản mua cũ theo contract, không đổi ID phía client. Gia hạn dùng `subscriptionRenewalPropose`; outcome legacy chỉ cho ca cũ tương ứng.

- [x] Test trước và sửa luồng K4 kho hết: tác vụ cấp đã mở → tạo lô `REQUEST` → nhập khóa → hoàn tất; xử lý task có `subscriptionId=null` bằng chọn đúng lô của Request, đọc khóa qua `licenseLotId`.
- [x] Tạo lô `REQUEST/STOCK/REPLACEMENT` theo keyBinding; không gửi `requestId` ngoài REQUEST, không tạo OPENING hoặc lô DEVICE_BUNDLED.
- [x] Chi tiết/sửa lô có hợp đồng, giá/khóa giá, sức chứa/free/keys/grantable, phụ trách và phiên bản. Đổi/gỡ hợp đồng cũ cần lý do.
- [x] Kho giữ bộ lọc K2/K4, không liệt kê K1/HOLDERS; giữ KEYS/LICENSES đúng nghĩa; hiển thị `grantable` từ BE và giải thích reservation, không tự suy từ `free`. Picker của task chưa có lô chỉ nhận lô REQUEST khớp `requestId`, không dùng lô REQUEST của người khác.
- [x] Giữ regression gia hạn ≥2 dòng gửi `lines[]` và `nextPeriod.lines[]`, snapshot mới, quyền phụ trách, minimum/shortfall; bổ sung giá VND nguyên, mapping lỗi liên quan và thông tin auto-renew. Outcome legacy vẫn chỉ mở cho bản ghi DECIDED tương ứng.
- [x] Bổ sung KPI-4 từ từng kỳ ở màn gia hạn, chọn 1–24 tháng ngày đầu tháng. Không thêm KPI cards về overview. Nối lại đọc thứ tự rà soát seat ở chi tiết gia hạn qua drawer.
- [x] Test nhóm cùng hồi quy K4/email/hàng cấp: 104/104 pass; `pnpm typecheck` đầy đủ pass; `pnpm build` pass.

**Nghiệm thu:** Mua lô cấp khóa và gia hạn nhiều dòng có đường đi UI hoàn chỉnh; đọc key theo đúng lô, không lộ secret trong log/query cache hoặc evidence.

## Task 5 / G7 — Hóa đơn và trách nhiệm hiện tại

**Modify:** `purchases/components/invoice-entry.tsx`, `invoice-subscription-link.tsx`, `invoice-detail.tsx`, `invoice-fields.tsx`, `purchases/views/it-invoices-view.tsx`, `provisioning/components/provisioning-invoice-action.tsx`; test `purchases/invoice-w3-contract.test.tsx`, `invoice-money.test.tsx`, `provisioning/invoice-action.test.tsx`.

**Interfaces:** `PurchaseInvoiceSubmitBodyDtoLink` từ generated: Request hoặc subscription (seatPurchaseId hoặc subscriptionLineIds) hoặc licenseLotId. Không gửi hai lựa chọn phụ của subscription cùng lúc.

- [ ] Giữ test đợt 3; thêm chuyển người phụ trách trước nộp/nộp lại, IT mua seat khác IT phụ trách thuê bao và lô REQUEST so với lô trữ kho.
- [ ] Từ kết quả mua G5/G6 điền sẵn liên kết và người nộp có quyền; người mua không được nộp thì hiện người phụ trách và hướng dẫn đúng màn, không cấp quyền nộp từ việc đã mua.
- [ ] Preview → nộp cùng link, số lượng/giá/tháng/nguồn tiền và file hợp lệ; nộp lại tạo bản mới theo contract. Giữ số VND nguyên và file hóa đơn riêng purpose PURCHASE_DOCUMENT.
- [ ] Xử lý `NOT_RESPONSIBLE`, `SEAT_PURCHASE_REQUIRED`, `LINE_ALREADY_INVOICED`, `LOT_ALREADY_INVOICED`, `NUMBER_TAKEN`; giữ draft khi lỗi, đọc danh sách sau outcome không rõ.
- [ ] Điều hướng thông báo theo hóa đơn/subject hiện tại; nhãn `SEAT_PURCHASE`, `LICENSE_LOT`, `NO_EXPECTED_AMOUNT`, nghĩa vụ/hạn hóa đơn từ BE. Không thêm bước chờ Finance để hoàn tất cấp.
- [ ] Run `pnpm vitest run app/features/dashboard/it-admin/purchases app/features/dashboard/it-admin/provisioning/invoice-action.test.tsx`; `pnpm typecheck`.

**Nghiệm thu:** Đúng người nộp/nộp lại dù đã đổi phụ trách; đúng lần mua/lô/dòng, không tính lại số tiền BE bằng float.

## Task 6 / G3 — Vòng đời máy và việc thu máy

**Modify:** `device-collectors/components/device-page.tsx`, `device-detail.tsx`, `device-forms.tsx`, `hooks/use-device-access.ts`, `use-device-feedback.ts`, `views/it-devices-view.tsx`.

**Create trong `device-collectors/components`:** `device-lifecycle-dialog.tsx`, `device-initial-record-dialog.tsx`, `device-return-queue.tsx`, `device-return-completion.tsx`; enum custody/condition/outcome theo generated; test cạnh thành phần.

**Interfaces:** Operations `deviceUpdate/InitialRecordCreate/Return/Replace/ConditionChange/Void`, `deviceReturnTaskList/Complete`, `deviceHolderSoftwareList`, `deviceRegistrationCollectorEnable`. Form props giữ ID và callback đóng, query/mutation ở slice sở hữu.

- [ ] Test và bổ sung bộ lọc custody/condition/type/signature, serial, mã server sinh và mã legacy chỉ giai đoạn khởi tạo; sửa stale dùng version máy.
- [ ] Thu kho/thay máy/đổi tình trạng/ngừng dùng/hủy bản ghi phân biệt rõ; gỡ phần mềm cá nhân và note khi không gỡ được. Không hủy máy có lịch sử để thay chức năng ngừng dùng.
- [ ] Hàng thu máy `MINE/ALL`, state/overdue, waiting/actingIT, nguồn offboarding; RECEIVED cần condition/softwareRemoval, NOT_RECOVERED cần reason và chọn xử lý license.
- [ ] Không giao/thay/ngừng/kích hoạt máy AWAITING_RETURN ngoài các lệnh thu hợp lệ; không cho chính người nghỉ hoàn tất việc thu máy của mình.
- [ ] Collector enable trước mã đăng ký; NO_COLLECTOR/NOT_REQUIRED không hiện xác nhận không hợp lệ. Cập nhật cache máy, đăng ký, việc thu và phần mềm liên quan.
- [ ] Run `pnpm vitest run app/features/dashboard/it-admin/device-collectors`; `pnpm typecheck`.

**Nghiệm thu:** Thu được máy về kho hoặc ghi mất theo đúng outcome, ghi nhận kết quả BE; không coi việc thu máy là điều kiện đóng hồ sơ nghỉ việc.

## Task 7 / G4 — Phần mềm gắn máy và lượt kích hoạt khóa

**Modify:** `dept-catalog/components/catalog-plan-rules.tsx`, `catalog-plan-editor.tsx`, `catalog-license-keys.tsx`, `device-collectors/components/device-detail.tsx`, các form lifecycle G3.

**Create:** `device-collectors/components/device-activations.tsx`, `device-activation-dialog.tsx`, `device-activation-move.tsx`; `dept-catalog/components/license-key-cap-dialog.tsx`; test cạnh thành phần.

**Interfaces:** K4 `keyBinding` từ generated. Các lệnh `deviceActivationCreate/List/Deactivate/Move`, `licenseKeyUpdate`. Data qua lô và key ID; không import key vault nội bộ sang device slice, thành phần thực sự dùng chung chuyển `it-admin/shared`.

- [ ] Test form plan: ACCOUNT/DEVICE_KEY/DEVICE_BUNDLED, keyBinding chỉ K4; referenceCommitmentMonths chỉ K1/K2; không đổi keyBinding trái ràng buộc đang sử dụng.
- [ ] Tab phần mềm trên máy đọc kích hoạt; DEVICE_KEY chọn lô/khóa; DEVICE_BUNDLED không gửi khóa; không đưa gói gắn máy vào flow cấp theo người.
- [ ] Gỡ chọn RETURN_TO_LOT/LOST_WITH_DEVICE theo loại; chỉ DEVICE_KEY chuyển máy, đích USABLE và quyền hợp lệ. Thay/mất máy nối quyết định activation G3.
- [ ] Nâng cap chỉ tăng với note và version khóa; overActivationCap=true hiển thị cảnh báo thành công, không giả thành thao tác thất bại.
- [ ] Test LOT_FULL, WITHDRAWN, NOT_USABLE, AWAITING_RETURN, STALE, NOT_MOVABLE, sai keyBinding, double submit; invalidate activation, stock, lot và device.
- [ ] Run `pnpm vitest run app/features/dashboard/it-admin/device-collectors app/features/dashboard/it-admin/dept-catalog`; `pnpm typecheck`.

**Nghiệm thu:** Quản lý phần mềm gắn máy qua activation, giữ phần mềm khi thu máy nếu BE giữ kích hoạt, không tự chuyển thành seat cá nhân.

## Task 8 / G8 — Bằng chứng cấp/thu hồi/cắt truy cập

**Modify:** `provisioning/components/provisioning-action-dialog.tsx`, `provisioning/views/it-provisioning-view.tsx`, `shared/hooks/it-errors.ts`.

**Create:** `provisioning/components/provisioning-evidence-upload.tsx`, `provisioning-evidence-files.tsx`, `provisioning/hooks/use-provisioning-evidence-upload.ts`, `provisioning/enums/evidence-stage.ts`; test upload/files/submit cạnh thành phần.

**Interfaces:** Suy body từ `Parameters<typeof provisioningTaskComplete>[1]`, `Parameters<typeof provisioningTaskCompleteRevocation>[1]`, `Parameters<typeof provisioningTaskRecordAccessCut>[1]`. Hook upload nhận purpose `PROVISIONING_EVIDENCE | ACCESS_CUT_EVIDENCE`, trả danh sách ID đã PENDING_ATTACH và trạng thái từng tệp. Không sửa ItProofUpload để hóa đơn vô tình nhận WebP hoặc purpose bằng chứng.

- [ ] Test upload PNG/JPEG/WebP/PDF tối đa 3 file; `documentCreate → PUT → documentComplete`, PUT không có bearer token, link upload 120 giây, complete UPLOAD_PENDING được chờ gọi lại.
- [ ] Form hoàn tất cấp/extend/thu hồi dùng PROVISIONING_EVIDENCE; cắt truy cập dùng ACCESS_CUT_EVIDENCE; gửi IDs cùng payload cũ, không documentAttach. File là tùy chọn, không bỏ điều kiện evidence/checklist/note cũ.
- [ ] Xử lý sáu `details.problem`: TOO_MANY, DUPLICATE, NOT_FOUND, PURPOSE_MISMATCH, ALREADY_ATTACHED, NOT_READY_TO_ATTACH; giữ trạng thái từng file, không giả có documentId lỗi khi BE không trả.
- [ ] Thẻ tác vụ gọi evidenceFileList và evidenceFileLink khi click; URL tải 300 giây, không lưu lâu. IT mất phạm vi nhận 404 thì ẩn mục có giải thích; không thử route documentLink chung.
- [ ] Không cung cấp xóa/thay file READY. Outcome hoàn tất không rõ thì đọc lại task/file list trước, không gửi lại mù. Test liên kết một giao dịch và failed submission không hiện completed.
- [ ] Run `pnpm vitest run app/features/dashboard/it-admin/provisioning`; `pnpm typecheck`.

**Nghiệm thu:** Ba thao tác có upload đúng purpose, file đọc lại theo quyền hiện tại, không lộ URL/token vào log. Điểm vào bằng chứng riêng của Super Admin là ngoài scope triển khai role IT trong plan này.

## Task 9 / G9 — Phiếu nhiều gói và ghi chú trả lời

**Modify:** `shadow-it/components/assessment-dialog.tsx`, `assessment-queue.tsx`, `shadow-it/views/it-shadow-it-view.tsx`; `provisioning/views/it-provisioning-view.tsx` cho ngữ cảnh Request khi có.

**Reuse:** `app/entities/request/tickets/request-reply.tsx`, `request-ticket-context.tsx`, `ticket-form.tsx`, `ticket-view.tsx`, `ticket-withdraw.tsx`, `app/entities/request/components/request-revision.tsx`. Các wrapper tự phục vụ IT đặt `it-admin/self-service/views/it-personal-requests-view.tsx` và `it-personal-software-request-view.tsx`, nối shell/nav qua barrel role; không import nội bộ Employee.

**Interfaces:** Dùng `ticketRef`, `latestReply` từ response accessRequest, không ép thêm vào grantQueue nếu contract không trả. `requestTicketSubmit/Get/Withdraw` cho tự phục vụ; `accessRequestResubmit { replyNote }` từng Request; cấp vẫn `provisioningTaskGrant/Complete` từng mục.

- [ ] Test và hiển thị phiếu/vị trí/ghi chú ở thẩm định IT khi có; Request đơn null vẫn hoạt động; IT trả về thì lần gửi lại có ghi chú được đọc rõ.
- [ ] Nối đường tự phục vụ IT: xin/xem/rút phiếu cho chính mình, 1–6 gói trả phí; giữ eligibility và policy gate. Gói K5/đề xuất mới/nhóm dùng flow riêng, không nhét vào ticket.
- [ ] ITEMS_REFUSED tô lỗi theo position và không gửi lại các mục còn lại tự động; submit timeout đọc lại danh sách trước. Rút phiếu hiển thị kết quả từng mục, không báo tất cả đã rút nếu có SKIPPED.
- [ ] RETURN bởi người cần replyNote 1–1000 ký tự; chỉ hệ thống chặn không ép ghi chú. Giữ dữ liệu khi lỗi REPLY_NOTE_REQUIRED; không tạo quyền duyệt nhu cầu/chi cho IT.
- [ ] Test IT route tự phục vụ không gọi API của vai khác và không thêm màn mobile IT; các phần chung không phá luồng Employee/Manager đã có.
- [ ] Run `pnpm vitest run app/features/dashboard/it-admin/shadow-it app/entities/request/tickets app/features/dashboard/it-admin/provisioning`; `pnpm typecheck`.

**Nghiệm thu:** IT hiểu ngữ cảnh phiếu và lời trả lời, tự phục vụ qua đúng quyền, vẫn cấp từng Request. Không xây luồng IT cấp cả phiếu như một giao dịch.

## Kiểm chứng và bàn giao mỗi nhóm

- [ ] Kiểm payload/quyền/cache qua HTTP mock, các trạng thái pending/loading/error/empty và phản hồi thành công đúng BE. Chạy test mới đỏ trước thay đổi, xanh sau thay đổi.
- [ ] Chạy test của nhóm theo lệnh ghi trên; file mới phải nằm trong test glob tương ứng, không bỏ test đỏ để đạt số pass.
- [ ] `pnpm typecheck`; ESLint/Prettier phạm vi file sửa; `git diff --check`; kiểm giới hạn dòng, i18n VI/EN và diff ba tài liệu được bảo vệ không thay đổi.
- [ ] Khi bàn giao chức năng tích hợp hoàn chỉnh: `pnpm check`; ghi lỗi baseline tách lỗi mới, không tuyên bố repo xanh khi lệnh chưa pass.
- [ ] Kiểm giao diện desktop/mobile web, sáng/tối, focus/keyboard và dữ liệu dài; nêu rõ fixture MSW hay BE thật. Không sử dụng tài khoản hay token thật trong artifact.
- [ ] Bàn giao nhóm với file thay đổi, kết quả lệnh thực chạy, ca đã nghiệm thu, phần phụ thuộc BE còn mở; rồi mới chuyển nhóm kế tiếp. Không tự commit/push/deploy.

## Bằng chứng baseline ngày 01/12/2026

- Trước sửa, `pnpm vitest run app/features/dashboard/it-admin/overview`: 1 test pass, 2 test fail tại `it-department-work.test.tsx` vì tìm nút Department operations không còn render. Không dùng kết quả này để kết luận lỗi do Task 0.
- Test Task 0 đã chạy đỏ vì dashboard API vẫn được gọi; sau sửa chạy riêng `it-overview-view.test.tsx`: 1/1 pass.
- Sau khi chuyển test phòng ban sang component sở hữu, `pnpm vitest run app/features/dashboard/it-admin/overview`: 2 file, 3/3 test pass; không khôi phục lối vào phòng ban trên overview.
- ESLint và Prettier toàn bộ file đã sửa/plan pass; `git diff --check` pass. Ba tài liệu quy tắc được bảo vệ không có diff.
- `pnpm typecheck` trong sandbox lỗi khởi động Vite/child process EPERM. Yêu cầu chạy quyền mở rộng chưa thực thi được vì automatic approval review không refresh được token đã revoked; không kết luận code sai từ lỗi môi trường này.
- `pnpm exec tsc --noEmit` chạy trong sandbox: exit 0, không lỗi TypeScript. Lệnh này không thay thế bước sinh route types của `pnpm typecheck`.
- Chưa chạy API validate/generate hoặc thử ghi BE trong nhiệm vụ lập plan. G1–G9 chỉ mới đối chiếu source; test hiện có được liệt kê là nơi kiểm chứng, không tự coi tên test là bằng chứng đã pass.

## Nguồn đọc cùng plan

- API guide: `README.md`, `conventions.md`, `ai-integration-guide.md`, `roles/it-admin.md`, `changes/CHANGELOG.md` và năm changelog 19/11, 25/11, 28/11, hai bản 29/11.
- API guide flows: `it-coverage-substitute.md`, `company-devices-return.md`, `workspace-subscription-lines.md`, `license-lots.md`, `provisioning-evidence-files.md`, `request-tickets.md`, `purchase-invoice.md`, `api-cases-catalog-licensing.md`, `api-cases-requests-org.md`.
- FE: `docs/reviews/2026-11-28-it-finance-spending-contract.md` là lịch sử phần đã triển khai và khoảng trống lines.updatedAt; phải đối chiếu code/Swagger mới trước thực hiện.

## Kết quả triển khai Task 1–2 — 01/12/2026

- **Contract thực tế:** `pnpm api:validate` pass trên Swagger trực tiếp. Swagger hiện có **486 operation**; FE cũng đã có **486 file operation generated** từ trước nhiệm vụ, khác baseline docs 479. Đã kiểm các operation của bước 1–2 và field `beneficiary.workEmail`, `actingItAdmins`; không cần sinh lại hoặc sửa tay client cho hai bước này. Bảy operation ngoài baseline guide không được tự đưa vào phạm vi.
- **G2:** Thêm `shared/hooks/use-it-work-access.ts` để kiểm phòng phụ trách/làm thay và chỉ định còn hiệu lực theo đúng nhân viên, workKind/workId. Chặn ghi khi quyền đang tải, đọc lỗi, hết chỉ định, thay người phụ trách hoặc mất vai IT; refresh dữ liệu phạm vi khi BE từ chối quyền. Áp dụng vào thẩm định/nội bộ, nghỉ việc (loại chính người nghỉ), phần mềm phòng, chuyển trạng thái/đánh dấu trùng SaaS và dừng collector. Ghost seat kiểm người giữ qua danh bạ kỹ thuật của các phòng được giao, phân trang đầy đủ, cùng `canReclaim`/trạng thái từ BE; không suy quyền từ phòng sở hữu thuê bao.
- **G2:** Màn bàn giao trách nhiệm IT ở nghỉ việc/điều chuyển chỉ đọc tiến độ; xóa dialog và lời gọi mutation chỉ dành Super Admin khỏi component IT. Mapping đủ mã NOT_IN_CHARGE và EMPLOYEE.NOT_STARTED; không làm mới token vì lỗi phạm vi. Gửi biểu mẫu trực tiếp cũng phải qua guard; draft giữ khi mất quyền.
- **G1:** Giữ flow email đúng đã có, khóa `retry: false` cho mutation cấp; xóa dialog legacy không còn consumer. Thêm regression K1/K2/K4/K5, email trống/khoảng trắng/không đổi/email sửa, thiếu workEmail và chọn đúng người trong Request nhóm hai người. Chi tiết tác vụ giữ cả workEmail và accountIdentifier.
- **Regression tập trung:** 52/52 test trong 10 file quyền/email/form; 9/9 test trong ba file hàng cấp, IT làm thay và main dialog thẩm định; 1/1 test dừng collector hợp lệ (testNamePattern, 7 test khác không chạy ở lượt này). Tổng **62 test phân biệt pass**. Lượt tích hợp tập trung trước đó 32/32 pass, có phần trùng với các lượt này.
- **Typecheck và chất lượng source:** Lượt cuối `pnpm typecheck` đầy đủ (route typegen và tsc) pass, exit 0; log `scratch/it-step12-final-typecheck.log`. ESLint, Prettier trên toàn bộ file sửa/thêm và `git diff --check` pass. Không sửa generated hoặc ba tài liệu quy tắc được bảo vệ.
- **Test rộng:** Lượt cuối toàn IT: **246 pass / 46 fail / 292 test**. Đối chiếu tên suite/test với lượt chạy source và test HEAD qua Vite loader chỉ đọc: cả **46 lỗi đều có sẵn**, không có lỗi mới. Lượt trước là 244 pass / 47 fail / 291 test; đã sửa fixture collector thiếu actor/phân công/đăng ký và bổ sung kiểm thử. Config baseline tạm đã xóa; không thay source workspace để đối chiếu.
- **Kiểm tra toàn repo:** Đã chạy `pnpm check`, dừng ở Prettier với 10 file ngoài phạm vi, chưa chạy các bước tiếp theo của chuỗi. Chạy riêng `pnpm prettier` xác nhận lại cùng 10 file: `dashboard-manager.test.tsx`, `employee-request-bundle.test.tsx`, `finance-validation.test.ts`, `manager-budget-versions.test.tsx`, `notice-action-form.tsx`, `personnel-form.tsx`, `docs/finance-spending-screen-flows.md`, `e2e/mf2-mf3.spec.ts`, `pnpm-lock.yaml`, `scripts/patch-react-router.mjs`. Không định dạng lại file ngoài nhiệm vụ. Log đầy đủ `scratch/it-step12-repo-format.log`; chưa tuyên bố toàn repo xanh hoặc build pass.
- **Giới hạn:** Chưa kiểm thử qua UI có đăng nhập với BE thật; mutation dùng fixture/mock tại biên HTTP. Chưa xác nhận thao tác nhân sự/nhà cung cấp trên VPS. BE vẫn là bên kiểm quyền cuối cùng; FE cập nhật guard khi query quyền thay đổi hoặc được refetch, không có kênh push thay đổi quyền tức thời.
- Báo cáo máy tại workspace `scratch/it-step12-final-full-it.json`, `scratch/it-step12-all-failures-baseline.json` và các báo cáo focused. Không chứa token hay dữ liệu nhân sự thật.

## Kết quả triển khai Task 3–4 — 01/12/2026

- **Contract trực tiếp:** `pnpm api:validate` pass. Kiểm Swagger lần cuối: **486 operation**; `SubscriptionResponseDto.data.lines.items.properties.updatedAt` vẫn không có. `SubscriptionLineResponseDto` có `updatedAt` nhưng không có operation GET dòng để đọc field đó. Không gọi mutation để đoán phiên bản, không lấy timestamp kỳ thay dòng và không sửa/sinh giả generated. Yêu cầu BE còn mở: bổ sung `subscriptionGet.lines[].updatedAt` hoặc API GET dòng có phiên bản, rồi sinh lại client trước khi mở ba mutation còn khóa.
- **Sai khác tài liệu:** Swagger đang chạy quy định `ImportIntoLotBodyDto.keys.maxItems = 200`, trong khi guide nói 1.000. UI nhập lô giữ tối đa **200 khóa/lần** theo contract thực; có thể nhập nhiều lần. Không tự tăng giới hạn client theo ví dụ tài liệu.
- **G5:** Thêm tab Workspace vào menu/screen, danh sách theo cờ và ngữ cảnh vendor, chi tiết, tạo/sửa hồ sơ và admin. Ghi admin theo thứ tự tăng giới hạn → danh sách → giảm giới hạn, dùng version BE trả về sau từng bước. Có test hai chiều đổi hạn mức, chủ sở hữu/ít nhất hai IT, read-only và giữ form khi bước sau trả lỗi stale. Nút tải bản mới nhất nạp lại cả dữ liệu và phiên bản sau khi người dùng chủ động chọn; có regression giữ draft trước đó và hiển thị dữ liệu mới sau tải lại. Route legacy đã được loại khỏi luồng workspace mới.
- **G5:** Luồng từ workspace mở danh sách kỳ → tạo kỳ 1–20 dòng K2 cùng vendor → chi tiết dòng → sổ seat/mua seat. Picker đọc đủ trang ứng dụng/gói trước khi lọc vendor; không nhập UUID gói rời rạc. Payload `lines[]` không có giá/số lượng/plan ở gốc, tiền VND giữ chuỗi nguyên. Thêm dòng dùng version kỳ và không gửi quantity mặc định; form sửa kỳ giữ ngày, báo trước, auto-renew, minimum tổng và invoicedLater. Ba thao tác cần version dòng vẫn khóa, không tính là đã hoàn tất G5.
- **G5:** Mua seat chọn đúng từng người trong tác vụ mở, kiểm acting IT qua thẻ tác vụ và đọc lại trước khi gửi; hỗ trợ mua thường/theo bậc/đổi loại loại trừ nhau. Giữ draft khi toàn bộ lần mua bị từ chối, chặn gửi lặp và `retry: false`. Giữ ID/code/hạn hóa đơn của lần mua BE trả về; invalidate kỳ, sổ, stock, grant queue và nguồn picker hóa đơn qua query key generated. Luồng nộp hóa đơn điền sẵn vẫn là Task 5/G7, chưa mở rộng trong nhiệm vụ này.
- **G6:** `CatalogKeyVault` và `CatalogLicenseLots` chuyển từ `dept-catalog/components` sang `it-admin/shared/components`; thành phần tạo/chi tiết/sửa lô dùng chung đặt tại đây để catalog/kho/provisioning không import chéo slice. Thêm tạo STOCK/REPLACEMENT và REQUEST theo ngữ cảnh tác vụ; chặn DEVICE_BUNDLED/OPENING, giữ đọc ID cũ. Chi tiết hiển thị sức chứa/free/keys/grantable từ BE, hợp đồng, giá, phụ trách và phiên bản; sửa hợp đồng cũ cần lý do, giá khóa sau assignment hoặc invoice actual.
- **G6:** Test HTTP chứng minh tác vụ K4 `subscriptionId = null` → tạo REQUEST lot sau khi tác vụ đã tồn tại → nhập khóa bằng `licenseLotKeyImport` → quay lại giữ nguyên evidence → hoàn tất bằng key thuộc đúng `licenseLotId`. Không chọn lô REQUEST của yêu cầu khác. Giữ các regression K4 cũ và không reveal khóa để cấp.
- **G6:** Giữ payload gia hạn nhiều dòng/next period, snapshot quyền và số mục tiêu mới, minimum/shortfall và đường outcome legacy DECIDED. Giá nhập VND nguyên; chi tiết có thông tin auto-renew và drawer đọc thứ tự rà soát seat. KPI-4 mở từ từng kỳ ở màn gia hạn, chọn 1–24 tháng, gửi `YYYY-MM-01`; không đưa KPI/thẻ việc về overview.
- **Kiểm thử tập trung:** **104/104 test pass, 27 file** trong `dept-catalog`, `shared-stock`, `renewals`, `provisioning-k4`, `provisioning-lot-flow`, `grant-email`, `grant-queue-contract`. Báo cáo `scratch/it-step34-final-focused-serial.json`. Các regression mới của workspace/dòng/lô/KPI có lượt đỏ trước implementation; phần behavior đã có được giữ và kiểm chứng. Fixture test cũ được cập nhật theo Router, quyền và form mới; không khôi phục input seat/primary hoặc quyền Finance vào màn IT để làm test xanh.
- **Audit tiếng Anh:** Khi thêm tab, test cũ gom mọi màn vào một test vượt timeout 5 giây ở lượt full IT. Đã chia thành từng tab, giữ toàn bộ coverage và bổ sung bắt key `itInventory` chưa dịch. Chạy riêng **17/17 pass**, báo cáo `scratch/it-step34-english-audit.json`; không tăng timeout hoặc bỏ màn để né lỗi.
- **Hồi quy toàn IT lần cuối:** chạy `pnpm vitest run app/features/dashboard/it-admin --maxWorkers=1 --reporter=json --outputFile=../scratch/it-step34-full-it-serial.json`: **291 pass / 33 fail / 324 test, 84 file**. Đối chiếu tên suite/test với `scratch/it-step12-final-full-it.json`: **cả 33 lỗi đều thuộc baseline, không có lỗi mới**. Báo cáo so sánh `scratch/it-step34-final-baseline-comparison.json`. Các lượt chạy đồng thời build/typecheck trước đó có thêm timeout chờ UI 1 giây ở hai test; cả hai pass trong lượt tập trung 104/104 và lượt toàn IT tuần tự cuối. Giữ đầy đủ test, không tăng timeout để làm xanh.
- **Chất lượng:** `pnpm typecheck` đầy đủ pass (route typegen + tsc), ESLint và Prettier phạm vi thay đổi pass, `git diff --check` pass. `pnpm build` pass và kiểm bundle budget pass: 228 client chunks, lớn nhất 388,70 kB. Không có diff generated hoặc ba tài liệu quy tắc được bảo vệ; giữ các thay đổi Task 0–2 đã có, không commit/push/deploy.
- **Kiểm tra toàn repo:** Đã chạy `pnpm check`, dừng ở Prettier. Sau khi định dạng file thuộc nhiệm vụ, chạy lại `pnpm prettier` xác nhận còn đúng **10 file baseline ngoài phạm vi**, cùng danh sách ghi ở kết quả Task 1–2. Không tuyên bố chuỗi `pnpm check` đã xanh; build được chạy riêng và đã pass.
- **Playwright MCP:** Dùng toàn bộ API fixture tại biên HTTP, tài khoản giả `.test`, không ghi VPS. Kiểm workspace/detail/form, lines/ledger, lot/khóa giá/kho không K1 và KPI-4. Viewport desktop 1440×1000 và mobile 375×812, sáng/tối, dữ liệu tên dài, không tràn ngang; Enter mở form/Tab ở trong dialog/Escape đóng và trả focus về nút mở. Các lượt cuối không có console error. Ảnh tại `scratch/it-step34-workspace-lines-desktop.png`, `scratch/it-step34-workspace-lines-mobile-dark.png`, `scratch/it-step34-lot-mobile-dark.png`; không chứa khóa/token thật.
