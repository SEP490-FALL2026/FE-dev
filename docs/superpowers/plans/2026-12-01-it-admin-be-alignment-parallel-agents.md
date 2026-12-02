# IT Admin BE Alignment — Plan phân công song song Task 5–9

> **For agentic workers:** Dùng `superpowers:executing-plans` để thực hiện phần được giao. Đọc cùng [plan gốc Task 0–9](./2026-12-01-it-admin-be-alignment.md). Người dùng đã yêu cầu chia Task 5–9 cho hai agent chạy song song; tài liệu này thay quy tắc thực hiện tuần tự giữa các nhóm đó bằng hai luồng bên dưới. Không tự tạo thêm subagent, commit, push hoặc deploy. Các checkbox trong tài liệu là tiêu chí thực hiện; mỗi agent ghi tiến độ vào báo cáo riêng, không cùng sửa hai file plan.

**Goal:** Hoàn thành Task 5–9 theo BE guide bằng hai agent có phạm vi ghi tách biệt, giữ kết quả Task 0–4 và kiểm chứng hành vi sau tích hợp.

**Architecture:** Agent A thực hiện Task 5 → 8 → 9 và điều phối các thay đổi dùng chung. Agent B thực hiện Task 6 → 7. Hai luồng dùng chung contract đã xác nhận; việc sửa file, thay interface và sử dụng công cụ có ghi đầu ra phải theo quyền sở hữu và các mốc đồng bộ trong tài liệu này.

**Tech Stack:** React 19, React Router 7, TypeScript, TanStack Query 5, Orval 8, Tailwind CSS 4, i18next, Vitest/Testing Library/MSW, Recharts.

## 1. Cách sử dụng và thứ tự ưu tiên

- Import cả **plan gốc** và **file này** vào mỗi phiên agent; giao rõ vai **A** hoặc **B** bằng hai prompt cuối tài liệu. Import file không có nghĩa tự bắt đầu cả hai vai.
- Plan gốc là nguồn yêu cầu nghiệp vụ, API guide, giới hạn và nghiệm thu từng nhóm. File này bổ sung lịch chạy, quyền sửa file, cách bàn giao và kiểm thử tích hợp; không lược bỏ checkbox chưa làm của plan gốc.
- Khi hai plan khác nhau về **lịch thực hiện/quyền sở hữu/vị trí cap dialog**, áp dụng file này. Các quy tắc về quyền, contract, bảo mật, i18n và chất lượng của plan gốc vẫn giữ.
- `AGENTS.md`, `ARCHITECTURE.md`, `UI_UX_DESIGN_GUIDELINES.md` chỉ đọc. Hai plan cũng chỉ đọc trong khi triển khai; ghi bằng chứng vào báo cáo của từng agent.
- Không làm lại Task 0–4. Được sửa các file đã dùng ở Task 0–4 khi cần cho Task 5–9, đúng quyền sở hữu và có regression giữ behavior đã có.
- Không coi việc tách file hoặc không có merge conflict là bằng chứng không có bug. Chỉ nghiệm thu sau các kiểm tra nghiệp vụ, quyền, cache và tích hợp ở mục 9–10.

## 2. Ràng buộc chung bắt buộc

- Source trong bảng bên dưới tính từ gốc FE, viết tắt `IT = app/features/dashboard/it-admin`, `LOCALE = app/shared/i18n/locales`.
- Đọc guide tại `../docs/Figma UI-UX/API-Integration/`: README, conventions, role IT, changelog liên quan; đọc bảng “Theo trường hợp” và “Gửi sai thì nhận” của reference đúng nhóm.
- Swagger trực tiếp và generated DTO là nguồn contract. Chỉ Agent A được chạy `pnpm api:generate` sau khi đã dừng cả hai luồng và xác nhận contract cần đổi; không sửa tay generated, không đổi Orval sang snapshot cục bộ.
- Kết quả Task 3–4 ghi 486 operation, thiếu `subscriptionGet.lines[].updatedAt`, giới hạn nhập lô 200 khóa/lần. Đây là bằng chứng lịch sử; xác nhận lại lúc triển khai, không suy rằng server vẫn giữ nguyên.
- Ba mutation G5 còn khóa vì thiếu phiên bản dòng vẫn giữ khóa nếu contract chưa bổ sung. Không lấy version kỳ thay version dòng; không vì vướng G5 mà dừng phần độc lập của Task 5–9.
- Giá trị tiền là chuỗi VND nguyên; ngày nghiệp vụ `YYYY-MM-DD`; `expectedUpdatedAt` lấy nguyên văn UTC từ đúng bản ghi.
- Quyền theo BE: phạm vi phòng/làm thay không thay quyền người phụ trách bản ghi; không tự đổi người phụ trách, không tạo quyền duyệt nhu cầu/chi cho IT.
- Mutation có pending, chặn gửi lặp, giữ draft khi lỗi, không tự retry ghi sau timeout/503. Outcome không rõ phải đọc lại tài nguyên trước khi cho gửi lại.
- Nội dung mới có VI/EN cùng lúc. Toast cho kết quả mutation; loading/error/empty/thiếu quyền là trạng thái trang. Không hiển thị message BE thô, token hoặc URL có chữ ký trong artifact.
- Không import nội bộ giữa các slice. Dùng `IT/shared` cho thành phần dùng chung trong role, `app/entities` cho domain dùng chung giữa role; không import ngược từ shared vào slice.
- View dưới 400 dòng, component mục tiêu dưới 300 dòng, TypeScript/TSX tối đa 500 dòng. Không thêm KPI cards, lịch việc, thẻ công việc hoặc lối tắt vào overview.
- Kiểm thử ghi bằng MSW tại biên HTTP; không ghi thử lên VPS dùng chung. Responsive desktop/mobile web vẫn phải kiểm; không tạo màn mobile IT riêng.
- Không tự sửa dependency, lockfile, cấu hình test/build/lint, mock server dùng chung hoặc dữ liệu kiểm thử global để làm test xanh.

## 3. Hai luồng và các mốc đồng bộ

| Mốc                            | Agent A                                                                      | Agent B                                                             | Điều kiện qua mốc                                                                 |
| ------------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| P0 — chuẩn bị                  | Ghi baseline, kiểm contract, công bố quyền file và tài nguyên chạy lệnh      | Đọc hai plan/guide, rà Task 6–7, gửi danh sách phụ thuộc dùng chung | Cùng baseline và nguồn Swagger; không có file được cả hai nhận quyền ghi          |
| P1 — chạy song song            | Task 5/G7; xử lý yêu cầu mapping lỗi/bản dịch chung của B                    | Task 6/G3; chuẩn bị DTO/quyết định license cần cho G4               | Mỗi nhóm có test/báo cáo riêng; chưa tuyên bố G3 tích hợp G4 hoàn tất             |
| P2 — chạy song song            | Task 8/G8 → Task 9/G9                                                        | Task 7/G4, nối lại các form lifecycle G3                            | A giữ provisioning xuyên suốt; B giữ device xuyên suốt                            |
| P3 — đóng giao diện dùng chung | Hoàn tất mapping lỗi, i18n, nav và test liên quan; kiểm tra yêu cầu B còn mở | Hoàn tất kiểm thử G3/G4, gửi manifest và tạm ngừng ghi              | Không còn yêu cầu dùng chung chưa xử lý; B xác nhận bàn giao                      |
| P4 — tích hợp                  | Ghép thay đổi nếu khác checkout, chạy kiểm chứng chung, lập báo cáo cuối     | Review regression máy/K4; sửa lỗi trong phạm vi B khi A trả quyền   | Các mục nghiệm thu đạt hoặc phần bị chặn được nêu rõ; không có lỗi mới chưa xử lý |

Không có phụ thuộc bắt buộc Task 5 phải xong mới bắt đầu Task 6. Task 6 và 7 giữ cùng người vì cùng sửa lifecycle/activation; Task 8 và 9 giữ cùng người vì cùng sửa provisioning. Sau P1, hai luồng không cần chờ nhau nếu không vướng interface dùng chung.

## 4. P0 — baseline, workspace và quy tắc chạy công cụ

### 4.1 Baseline trước khi ghi code

- [ ] A ghi `git status --short`, `git diff --stat`, danh sách file untracked, revision hiện tại và SHA-256 của hai plan, ba tài liệu quy tắc, generated client. Không ghi giá trị env/token.
- [ ] A và B đối chiếu **nội dung đang có trên đĩa**, không chỉ commit. Lúc soạn tài liệu, nhiều kết quả Task 0–4 còn modified/untracked; worktree chỉ tạo từ `HEAD` có thể thiếu chúng.
- [ ] Chọn workspace và ghi vào báo cáo P0: mặc định hai agent dùng **cùng checkout**, tuân thủ quyền file ở mục 5. Nếu môi trường đã tách checkout, phải đưa đầy đủ baseline modified/untracked vào cả hai trước khi bắt đầu; không tự commit để tạo baseline.
- [ ] Nếu khác checkout, lưu manifest hash source baseline, giữ đúng trạng thái file đã xóa, kiểm hai bản giống nhau; chuẩn bị dependency/env riêng qua cơ chế hiện có, không đưa secret vào patch hoặc báo cáo. Không copy đè cả thư mục lúc tích hợp.
- [ ] A xác nhận contract live của cả năm nhóm bằng `pnpm api:validate` và đối chiếu operation/body/response/error/quyền. B kiểm kỹ phần G3/G4, gửi sai khác về A. Nếu Swagger đổi giữa phiên, tạm dừng phần bị ảnh hưởng để thống nhất lại; không tự regenerate bên B.
- [ ] Mỗi agent chạy baseline test phạm vi của mình và lưu tên suite/test lỗi. A chạy baseline typecheck theo lượt. Kết quả lịch sử cuối plan gốc chỉ dùng tham khảo, không thay baseline mới.
- [ ] A công bố P0 sẵn sàng trong báo cáo A và thông điệp bàn giao; B xác nhận đã đọc. Chưa qua P0 thì chỉ điều tra/đọc, không bắt đầu sửa source.

### 4.2 Báo cáo và trao đổi giữa hai phiên

- A chỉ ghi `scratch/it-admin-parallel-20261201/agent-a.md`; B chỉ ghi `scratch/it-admin-parallel-20261201/agent-b.md`. A ghi báo cáo tích hợp vào `scratch/it-admin-parallel-20261201/integration.md`.
- Mỗi báo cáo ghi mã phiên và thời điểm bắt đầu. Lượt chạy lại phải dùng thư mục con phiên mới, ghi đường dẫn cho bên kia; không sử dụng tín hiệu sẵn sàng của phiên cũ.
- Báo cáo gồm trạng thái P0–P4, task đang làm, file sở hữu thực tế, lệnh đang chạy, yêu cầu dùng chung, bằng chứng test, phần bị chặn và mốc đã bàn giao.
- Dùng kênh trao đổi agent hiện có nếu có. Nếu hai phiên không có kênh trực tiếp, trao đổi qua hai báo cáo riêng; xác nhận phải bằng văn bản, hết thời gian chờ không được coi là đã đồng ý.
- Chỉ A phân xử quyền file/tài nguyên. Đây là phối hợp giữa hai agent đã được giao, không cần hỏi lại người dùng cho thay đổi thường lệ trong scope.

### 4.3 Lệnh có đầu ra dùng chung

- Cùng checkout: `api:generate`, `typecheck` (ghi route types), `build`, `check`, cài dependency, test có coverage/report hoặc browser fixture dùng chung chỉ chạy **một lượt tại một thời điểm**, A điều phối.
- Test Vitest độc lập chỉ chạy song song khi không sửa fixture/config dùng chung và đủ tài nguyên; dùng đường dẫn báo cáo riêng `agent-a-*`/`agent-b-*`. Không dùng chung port/server/browser context; nếu không tách được thì chạy theo lượt.
- ESLint/Prettier chỉ chạy trên file mình sở hữu. Cấm `pnpm lint:fix` và `pnpm prettier:fix` toàn repo trong giai đoạn song song.
- A ghi người đang giữ lượt, lệnh, thời điểm bắt đầu/kết thúc vào báo cáo A. B chỉ chạy lệnh dùng chung sau khi được cấp lượt; nhả lượt sau cả thành công lẫn thất bại. Không tự phá lượt vì timeout.
- Khác checkout: typecheck/build/test có thể chạy độc lập nếu đầu ra, server và port riêng. Generated contract vẫn thống nhất theo A; kiểm chứng cuối chạy trên bản tích hợp.

## 5. Quyền sở hữu file — mỗi file chỉ có một người ghi

**Nguyên tắc:** hàng file cụ thể ưu tiên hơn hàng thư mục. File mới được tạo trong vùng được giao và đúng chức năng. File ngoài bảng mặc định chỉ đọc; gửi yêu cầu cho A xác định chủ sở hữu trước khi sửa. Rename/delete cũng tính là ghi cả đường dẫn cũ và mới.

### 5.1 Agent A sở hữu

| Phạm vi                                                                                                                                                                                          | Nội dung và giới hạn                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `IT/purchases/**`                                                                                                                                                                                | Form, danh sách, chi tiết hóa đơn, liên kết lần mua/dòng/lô, upload hóa đơn và test                                                           |
| `IT/provisioning/**`                                                                                                                                                                             | Invoice action, evidence, task view/dialog, key picker, grant queue và test; giữ regression G1/G2/G6                                          |
| `IT/shadow-it/**`, `IT/self-service/**`                                                                                                                                                          | Ngữ cảnh ticket/reply, wrapper tự phục vụ IT và test                                                                                          |
| `app/entities/request/**`                                                                                                                                                                        | Reuse/sửa đúng nhu cầu Task 9; giữ consumers Employee/Manager/Approver                                                                        |
| `app/entities/notification/**`                                                                                                                                                                   | Target/server target và test cần cho hóa đơn; không đổi hành vi role khác ngoài yêu cầu                                                       |
| `IT/dept-catalog/components/seat-purchase-dialog.tsx`, `seat-ledger.tsx`, `subscription-detail.tsx`, `subscription-lines.tsx`                                                                    | Điểm vào hóa đơn từ lần mua/dòng; giữ giới hạn G5 đang khóa                                                                                   |
| `IT/dept-catalog/components/catalog-purchase-form.tsx`, `catalog-plan-subscriptions.tsx`                                                                                                         | Chỉ nối điều hướng mua → hóa đơn khi cần; không sửa form keyBinding                                                                           |
| `IT/dept-catalog/seat-purchase.test.tsx`, `subscription-lines.test.tsx`, `license-lot-editor.test.tsx`                                                                                           | Regression lần mua/liên kết/lô; test mới cho hóa đơn đặt riêng, không thêm vào test B                                                         |
| `IT/shared/**` trừ các ngoại lệ B bên dưới                                                                                                                                                       | Lỗi, feedback, quyền, lot create/detail/editor/list, proof upload, notification bell và test; sửa đúng nhu cầu, không refactor toàn bộ shared |
| `IT/index.ts`, `enums.ts`, `it-admin-nav.ts`, `it-admin-screen.tsx`, `it-admin-screen-entry.tsx`                                                                                                 | Shell/nav/export; bảo toàn tab Workspace và dashboard chỉ chart                                                                               |
| `IT/it-admin-navigation.test.ts`, `it-admin-english-audit.test.tsx`                                                                                                                              | Kiểm nav/tất cả tab và bản dịch sau ghép                                                                                                      |
| `LOCALE/{vi,en}/it-admin.ts`, `it-inventory.ts`, `it-invoices.ts`, `it-purchases.ts`, `it-provisioning.ts`, `it-new-software.ts`, `it-admin-shadowIt-extra.ts`, `it-admin-provisioning-extra.ts` | Nội dung A và phần dùng chung B gửi; tên file thực tế phải kiểm trước khi tạo                                                                 |
| `LOCALE/{vi,en}/request-*.ts`, `notification-messages*.ts`, `it-placeholders.ts`                                                                                                                 | Chỉ key cần cho nhiệm vụ; không đổi text/behavior ngoài scope                                                                                 |
| `app/shared/i18n/resources.ts`, `namespace-loaders.ts`                                                                                                                                           | Đăng ký namespace và test liên quan; B không tự đăng ký                                                                                       |

### 5.2 Agent B sở hữu

| Phạm vi                                                                                                                                                                                  | Nội dung và giới hạn                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `IT/device-collectors/**`                                                                                                                                                                | Toàn bộ Task 6–7: page/detail/forms, queue/completion, lifecycle/activation, hook/enum/test; giữ collector stop và quyền đã làm |
| `IT/dept-catalog/components/catalog-plan-rules.tsx`, `catalog-plan-editor.tsx`, `catalog-plan-setup.tsx`, `catalog-license-keys.tsx`                                                     | keyBinding, ràng buộc plan và nối cap; không nhận toàn bộ slice catalog                                                         |
| `IT/dept-catalog/hooks/use-catalog-editor-snapshot.ts`, `IT/dept-catalog/enums/provisioning-type.ts`                                                                                     | Chỉ khi form plan thật sự cần; không thay interface consumer A chưa thống nhất                                                  |
| `IT/dept-catalog/catalog-editors.test.tsx`, `catalog-license-keys.test.tsx`, `catalog-terms.test.tsx`, `components/catalog-plan-rules.test.ts`, `components/catalog-plan-setup.test.tsx` | Regression keyBinding/cap; test mới B đặt riêng cạnh chức năng                                                                  |
| `IT/shared/components/catalog-key-vault.tsx`                                                                                                                                             | Bổ sung cap tại nơi render từng khóa, giữ import/reveal/masking và giới hạn nhập lô                                             |
| `IT/shared/components/license-key-cap-dialog.tsx` và test mới cạnh file                                                                                                                  | Dialog cap dùng chung, thay vị trí `dept-catalog/components/license-key-cap-dialog.tsx` trong plan gốc                          |
| `IT/shared/hooks/use-license-key-cap-feedback.ts` và test mới cạnh file                                                                                                                  | Chỉ tạo nếu cần điều phối version/cache cap; không nhân bản hook feedback tổng                                                  |
| `LOCALE/{vi,en}/it-devices.ts`, `it-admin-deviceCollectors-extra.ts`, `it-catalog.ts`, `it-catalog-terms.ts`, `it-catalog-help.ts`, `it-admin-deptCatalog-extra.ts`                      | Key lifecycle/activation/keyBinding/cap; file không tồn tại thì kiểm namespace hiện có trước khi tạo                            |

**Tại sao chuyển cap dialog sang shared:** `CatalogKeyVault` hiện nằm trong `IT/shared/components` và được lot detail dùng. Nếu vault mở dialog trong `dept-catalog/components` sẽ tạo import ngược tầng. B đặt dialog trong shared; device activation chọn lot/key qua query/generated, không import key vault hoặc dialog nội bộ catalog.

### 5.3 Không tự nhận thêm quyền

- `IT/shared/components/license-lot-create.tsx`, `license-lot-detail.tsx`, `catalog-license-lots.tsx`, `shared/hooks/use-license-lot-feedback.ts` là **A**. B dùng interface hiện tại; yêu cầu thay đổi keyBinding/picker/cache ở đây gửi A.
- `IT/shared/components/catalog-key-vault.tsx` là **B**. A nối hóa đơn ở lot detail/create, không chỉnh vault. Nếu phải thay props, thực hiện quy trình mục 6.
- `it-inventory.ts` và `it-admin.ts` là A; B không sửa trực tiếp dù form mình đang dùng hai namespace đó. B gửi key/mapping cần thêm; key cap có thể ở namespace `itCatalog` do B sở hữu.
- Test có sẵn nằm ngoài bảng nhưng cần sửa phải được phân quyền trước, kể cả test bị đỏ vì thay đổi hợp lệ. Không cùng “sửa fixture nhanh” trong một file.
- Cả hai không sửa production nội bộ Employee/Manager/Approver. Chạy regression các role đó; nếu cần thay ngoài entities, gửi A đánh giá phạm vi trước.
- `app/shared/api/generated/**`, config API/build/test, `package.json`, `pnpm-lock.yaml`, fixture global và hai plan không thuộc quyền ghi song song của agent nào.

## 6. Giao diện dùng chung và xử lý phụ thuộc

### 6.1 Yêu cầu thay đổi có nội dung cụ thể

Agent cần thay file người kia sở hữu ghi vào báo cáo của mình:

1. Task/ca người dùng và đường dẫn cần sửa; không chỉ ghi “cần hỗ trợ shared”.
2. Interface trước/sau, props nào thêm/bớt, nullable/optional, callback nào thay; type phải suy từ generated hiện có.
3. Mã lỗi/enum và bằng chứng guide/Swagger; key i18n cùng **nội dung VI và EN**; cache key generated cần invalidate.
4. Patch đề xuất hoặc đoạn thay đổi chính xác, test mong đợi và phần nào đang bị chặn.
5. Chủ file phản hồi đã nhận, áp dụng hay phương án tương thích khác, test thực chạy và mốc có thể dùng.

Chỉ chủ file áp dụng patch. Không thấy trả lời thì tiếp tục phần độc lập; không sửa lấn file, không tạo mapping/DTO trùng trong production để lách phụ thuộc.

### 6.2 Giữ interface tương thích khi hai luồng đang chạy

- Props đang dùng của `CatalogKeyVault`, `LicenseLotCreate`, `LicenseLotDetail`, hook quyền/feedback và callback điều hướng phải được giữ; ưu tiên thêm prop optional với behavior cũ làm mặc định.
- Không rename export, đổi vị trí shared component hoặc đổi query-key wrapper khi consumer bên kia còn đang sửa. Nếu phải đổi breaking interface, A dừng cả hai tại checkpoint, phân thay đổi cho đúng chủ file và chạy consumer tests trước khi mở lại.
- Với lỗi G3/G4, B gửi A danh sách code → key cùng VI/EN để A cập nhật `it-errors.ts`, `it-errors.test.ts`, `it-admin.ts`. B chỉ đóng nghiệm thu toast/error sau khi phần dùng chung đã có; không coi pending dependency là test pass.
- Quyền record, quyền phòng và `workKind/workId` dùng nguồn hiện tại; không đổi chữ ký guard cho riêng một luồng nếu chưa rà consumers.
- Cache invalidation thêm vào hook của domain sở hữu; nếu cần thay `useItMutationFeedback`, A thực hiện và chạy regression cả hai phía. Dùng query key generated, không hardcode một họ URL mới để bỏ sót consumer.
- Tách upload bằng chứng khỏi `ItProofUpload`/purpose hóa đơn. Không mở rộng accept WebP cho hóa đơn do reuse nhầm hook.

## 7. Agent A — Task 5 → 8 → 9

### A1. Task 5/G7 — hóa đơn và người phụ trách

**Đọc:** Task 5, kết quả G5/G6 trong plan gốc; flows `purchase-invoice.md`, `workspace-subscription-lines.md`, `license-lots.md`; reference purchase invoice và mã lỗi tương ứng.

**Consume:** `PurchaseInvoiceSubmitBodyDtoLink`, kết quả seat purchase và ID lô BE trả về. **Produce:** đường đi mua → nộp/xem hóa đơn, quyền theo người phụ trách hiện tại; không thay interface device/activation.

- [ ] Chạy baseline nhóm, viết regression đỏ cho đổi phụ trách trước nộp/nộp lại, người mua khác người phụ trách thuê bao, REQUEST lot so với STOCK/REPLACEMENT.
- [ ] Bổ sung prefill từ seat purchase/ledger và tạo/chi tiết lô, không chỉ sửa invoice form. Màn hóa đơn hiện đọc URL khởi tạo chủ yếu theo `subscriptionId`/`requestId`; bổ sung đọc đúng ngữ cảnh `seatPurchaseId`, `licenseLotId`, dòng theo contract và kiểm mở trực tiếp/đổi ngữ cảnh.
- [ ] Link có đúng một nhánh request/subscription/lot; subscription không đồng thời có seat purchase và line IDs. Preview và submit dùng cùng link và draft. Người mua không có quyền nộp được hướng dẫn tới người phụ trách, không mở quyền từ việc đã mua.
- [ ] Giữ VND nguyên, purpose `PURCHASE_DOCUMENT`, nộp lại theo contract; cover `NOT_RESPONSIBLE`, `SEAT_PURCHASE_REQUIRED`, `LINE_ALREADY_INVOICED`, `LOT_ALREADY_INVOICED`, `NUMBER_TAKEN`, pending và outcome không rõ.
- [ ] Kiểm cả `app/entities/notification/notification-target.ts` và `server-notification-target.ts`: target hợp lệ mở đúng tab hóa đơn/`invoiceId`, không nhầm thành task ID. Giữ các target cũ và role khác.
- [ ] Giữ G6 REQUEST lot: tạo lô sau mở tác vụ, nhập khóa rồi hoàn tất; bước nộp Finance không trở thành điều kiện cấp.
- [ ] Chạy test A1; xin lượt typecheck; ghi bằng chứng G7 vào báo cáo A trước A2. Tiếp nhận yêu cầu shared của B ở các checkpoint, không đợi hết A3.

```powershell
pnpm vitest run app/features/dashboard/it-admin/purchases app/features/dashboard/it-admin/provisioning/invoice-action.test.tsx app/features/dashboard/it-admin/dept-catalog/seat-purchase.test.tsx app/features/dashboard/it-admin/dept-catalog/license-lot-editor.test.tsx app/features/dashboard/it-admin/provisioning/provisioning-lot-flow.test.tsx app/entities/notification
```

### A2. Task 8/G8 — bằng chứng

**Files mới:** theo Task 8: `provisioning-evidence-upload.tsx`, `provisioning-evidence-files.tsx`, `use-provisioning-evidence-upload.ts`, `enums/evidence-stage.ts`, test cạnh chức năng. Đều thuộc A.

**Consume:** body suy từ ba operation hoàn tất/cắt truy cập trong plan gốc. **Produce:** upload state từng file và IDs PENDING_ATTACH; payload cũ cộng `evidenceDocumentIds`, danh sách/link file theo task.

- [ ] Chạy baseline provisioning và test đỏ cho PNG/JPEG/WebP/PDF, tối đa 3 file, create → PUT → complete; PUT không bearer; upload URL 120 giây, UPLOAD_PENDING chờ complete lại.
- [ ] Thêm file tùy chọn cho cấp/extend/thu hồi bằng `PROVISIONING_EVIDENCE`, cắt truy cập bằng `ACCESS_CUT_EVIDENCE`; giữ evidence/checklist/note và quyền cũ.
- [ ] Cover đủ TOO_MANY, DUPLICATE, NOT_FOUND, PURPOSE_MISMATCH, ALREADY_ATTACHED, NOT_READY_TO_ATTACH; không tự gán documentId lỗi khi BE không trả.
- [ ] List/link qua evidence-file API, tải khi click, URL 300 giây; 404 mất phạm vi ẩn kèm giải thích, không fallback documentLink chung. Không xóa/thay READY.
- [ ] Timeout hoàn tất: đọc lại task/file list; rejected submission không hiện completed/attached; không gọi documentAttach riêng.
- [ ] Chạy test A2, xin lượt typecheck, ghi bằng chứng G8 rồi A3; giữ regression upload hóa đơn không nhận WebP/purpose evidence.

```powershell
pnpm vitest run app/features/dashboard/it-admin/provisioning app/features/dashboard/it-admin/purchases
```

### A3. Task 9/G9 — phiếu nhiều gói và trả lời

**Files:** theo Task 9; wrapper `IT/self-service/views/it-personal-requests-view.tsx`, `it-personal-software-request-view.tsx`; shell/nav/export của A. Reuse entities thay vì import Employee.

**Consume:** `ticketRef`, `latestReply` từ accessRequest; generated ticket/resubmit APIs. **Produce:** ngữ cảnh ticket/reply trong thẩm định/task khi có, route tự phục vụ IT, cấp từng Request như cũ.

- [ ] Chạy baseline entities/IT shadow; test đỏ cho ticket context, Request đơn null, reply của lần gửi lại và đổi task/Request không hiện ngữ cảnh cũ.
- [ ] Mở đọc accessRequest khi thực sự cần ngữ cảnh; không chỉ dựa query hiện dành cho GRANT FAILED; không ép `ticketRef` vào grantQueue khi contract không trả.
- [ ] Nối xin/xem/rút phiếu cho chính IT, 1–6 gói trả phí, giữ eligibility/policy; K5/đề xuất mới/nhóm vẫn flow riêng. Không tạo quyền duyệt nhu cầu/chi.
- [ ] ITEMS_REFUSED gắn lỗi theo position; timeout đọc lại danh sách; không tự gửi lại các mục khác. Withdraw có SKIPPED báo đúng từng mục.
- [ ] RETURN bởi người yêu cầu replyNote 1–1000; hệ thống chặn không ép ghi chú; REPLY_NOTE_REQUIRED giữ draft. Provisioning vẫn grant/complete từng mục.
- [ ] Test route IT gọi đúng quyền, entities không phá Employee/Manager; chạy A3 và xin lượt typecheck. Không tự sửa production role khác để lách regression.

```powershell
pnpm vitest run app/features/dashboard/it-admin/shadow-it app/features/dashboard/it-admin/self-service app/features/dashboard/it-admin/provisioning app/entities/request app/features/dashboard/employee/my-requests app/features/dashboard/employee/software-request app/features/dashboard/manager/personal-requests app/features/dashboard/manager/team-requests
```

Lệnh có `self-service` chỉ chạy sau khi thư mục/test đã tạo; baseline dùng các đường dẫn còn lại. Test mới phải được Vitest thu nhận, không dùng pass-with-no-tests.

## 8. Agent B — Task 6 → 7

### B1. Task 6/G3 — vòng đời và thu máy

**Files:** toàn bộ `IT/device-collectors` theo Task 6, gồm lifecycle/initial record/return queue/completion, hook quyền/feedback và enum. **Consume:** generated device/return/collector operations. **Produce:** máy/việc thu có version/quyền đúng và điểm nối quyết định license cho B2.

- [ ] Chạy baseline nhóm; viết test đỏ cho custody/condition/type/signature/serial, server code và legacy code chỉ lúc khởi tạo, stale dùng version máy.
- [ ] Phân biệt thu kho/thay máy/đổi tình trạng/ngừng dùng/void; không void bản ghi có lịch sử để thay retire; ghi softwareRemoval/note theo contract.
- [ ] Queue MINE/ALL, state/overdue/waiting/actingIT/offboarding. RECEIVED cần condition/softwareRemoval; NOT_RECOVERED cần reason và quyết định license theo generated.
- [ ] Chặn giao/thay/ngừng/kích hoạt máy AWAITING_RETURN ngoài lệnh thu hợp lệ; chính người nghỉ không hoàn tất thu máy của mình. Không biến thu máy thành điều kiện đóng offboarding.
- [ ] Collector enable trước mã đăng ký; NO_COLLECTOR/NOT_REQUIRED không hiện xác nhận sai; cache device/registration/return/software được refresh.
- [ ] Đọc contract quyết định license của replace/lost/return ngay B1. Nếu lifecycle cần G4 để an toàn, giữ entry liên quan chưa mở cho đến B2; không gửi payload lược bỏ quyết định bắt buộc rồi coi G3 hoàn tất.
- [ ] Gửi mapping lỗi/bản dịch shared/cache cần A sửa; chạy test B1 và xin lượt typecheck. Ghi rõ phần lifecycle chờ B2, rồi triển khai B2 trong cùng luồng.

```powershell
pnpm vitest run app/features/dashboard/it-admin/device-collectors
```

### B2. Task 7/G4 — activation và cap

**Files mới:** `device-activations.tsx`, `device-activation-dialog.tsx`, `device-activation-move.tsx` trong device slice; cap dialog trong `IT/shared/components` như mục 5.2; test cạnh chức năng.

**Consume:** `keyBinding`, device version, lot/key ID, generated activation/list/deactivate/move và licenseKeyUpdate. **Produce:** lifecycle G3 nối quyết định activation, cap cảnh báo đúng và cache nhất quán; không đổi invoice/evidence interfaces.

- [ ] Test đỏ form ACCOUNT/DEVICE_KEY/DEVICE_BUNDLED, keyBinding chỉ K4, referenceCommitmentMonths chỉ K1/K2, không đổi binding trái ràng buộc đang sử dụng.
- [ ] Tab software đọc activation; DEVICE_KEY chọn lot/key, DEVICE_BUNDLED không gửi key; không cho gói gắn máy đi vào grant cá nhân. Kiểm guard hiện tại của A qua regression, cần sửa provisioning thì gửi A.
- [ ] Gỡ RETURN_TO_LOT/LOST_WITH_DEVICE theo binding; move chỉ DEVICE_KEY, đích USABLE và quyền hợp lệ. Replace/lost/return từ B1 dùng đúng quyết định activation, giữ kích hoạt khi BE giữ.
- [ ] Cap chỉ tăng, note và version khóa đúng; `overActivationCap=true` là thành công kèm cảnh báo. Không reveal khóa để thao tác; giữ masking/secret cleanup/import limit của vault.
- [ ] Cover LOT_FULL, WITHDRAWN, NOT_USABLE, AWAITING_RETURN, STALE, NOT_MOVABLE, sai binding, pending/double submit. Không giả mã lỗi ngoài Swagger/guide.
- [ ] Invalidate activation/device/source + destination/stock/lot/key đúng kết quả mutation; cap có thể thay đổi sức chứa lot mà không thay giá/hóa đơn. Không tự điều chỉnh trạng thái invoice trên client.
- [ ] Chạy B2 cùng B1, gửi manifest; xác nhận A đã áp dụng lỗi/i18n dùng chung và chạy lại test ảnh hưởng. Chưa có phụ thuộc shared thì chưa đóng G3/G4 hoàn chỉnh.
- [ ] Nhả mọi lượt công cụ, xác nhận P3 và ngừng ghi source B để A tích hợp. Nếu phát hiện lỗi sau bàn giao, nhận lại quyền theo mục 10 trước khi sửa.

```powershell
pnpm vitest run app/features/dashboard/it-admin/device-collectors app/features/dashboard/it-admin/dept-catalog app/features/dashboard/it-admin/shared/components/license-key-cap-dialog.test.tsx
```

Nếu tên test cap thực tế khác, ghi tên chính xác trong báo cáo và chạy file đó; không bỏ test mới khỏi lệnh nghiệm thu. Không sửa fixture A trong `seat-purchase.test.tsx`/`license-lot-editor.test.tsx` khi chạy toàn catalog thấy lỗi; gửi A.

## 9. Bộ ca tích hợp bắt buộc sau khi có cả hai luồng

| Ca                              | Kiểm chứng bằng MSW/UI                                                                                                                                                                   | Người sửa khi lỗi                                                        |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| C1 — phân nhánh K4              | ACCOUNT tạo REQUEST lot → nhập key → hoàn tất cấp cá nhân; DEVICE_KEY/BUNDLED chỉ vào device activation; không cấp nhầm qua hàng cấp cá nhân                                             | A giữ grant/picker; B giữ plan/device; thay đổi hai phía theo checkpoint |
| C2 — mua và hóa đơn             | Seat purchase → đúng seatPurchaseId; lô → đúng licenseLotId; đổi phụ trách trước preview/submit/resubmit bị chặn đúng; cap/activation không làm sai link hay giá invoice                 | A hóa đơn/lô; B cap/activation                                           |
| C3 — thay/mất/thu máy           | Quyết định license đúng binding/outcome, AWAITING_RETURN bị chặn đúng; activations/lot/stock/device refetch đồng bộ, không tạo seat cá nhân                                              | B; A hỗ trợ hook shared nếu cần                                          |
| C4 — file tách purpose          | Hóa đơn PURCHASE_DOCUMENT không nhận WebP; hoàn tất/cắt truy cập đúng purpose; cả hai giữ draft/pending, signed PUT không bearer                                                         | A                                                                        |
| C5 — quyền bị thay              | Đổi responsible/acting assignment sau khi mở form; mutation bị từ chối đúng; draft còn; không refresh token hoặc retry ghi mù; toast VI/EN có bản dịch                                   | Chủ domain; A lỗi/quyền shared                                           |
| C6 — ticket và bằng chứng       | AccessRequest có ticketRef/latestReply → cấp từng mục → evidence files đọc lại theo task; Request đơn/null vẫn hoạt động; không sửa/grant cả ticket                                      | A                                                                        |
| C7 — cache và version           | Dùng version đúng device/key/lot/line; stale không mất draft; move refetch cả hai máy; hoàn tất/refetch không dùng nhầm evidence/task/request cũ                                         | Chủ domain; A phần shared                                                |
| C8 — nav/thông báo và giao diện | Deep link invoice/seat purchase/lot/task, back/refresh/đổi tab; self-service IT có guard; desktop 1440×1000/mobile web 375×812, sáng/tối, focus/keyboard/tên dài; overview vẫn chỉ chart | A shell/nav, B device UI                                                 |

- [ ] Test mỗi ca ở biên HTTP, kiểm payload, endpoint, quyền và invalidation; không chỉ mock hook trả thành công.
- [ ] Khi cùng dữ liệu query xuất hiện ở hai domain, assert refetch/hiển thị dữ liệu mới sau mutation; không chỉ assert đã gọi invalidate.
- [ ] Test mới đặt ở slice sở hữu behavior; ca cần hai phía A điều phối, B xác nhận fixture activation. Không tạo một file tích hợp để hai người cùng sửa.
- [ ] Không snapshot chứa secret/key reveal/upload-download URL. Mọi ảnh/log dùng account giả `.test` và dữ liệu fixture.

## 10. P3–P4 — bàn giao, ghép và nghiệm thu cuối

### 10.1 Nội dung bàn giao từng agent

- [ ] Danh sách đầy đủ file sửa/thêm/xóa so với **baseline P0**; hash file, lý do, chủ sở hữu. `git diff` riêng sẽ bỏ sót file untracked nên phải thống kê cả chúng.
- [ ] Task/checkbox nào đã đạt, phần nào chờ BE/phụ thuộc; không đánh dấu G5 còn khóa là đã xong.
- [ ] Lệnh thực chạy, thời điểm, exit code, số test pass/fail/skip và tên failure. Phân biệt baseline với lỗi mới bằng ca và bằng chứng, không chỉ so số lượng.
- [ ] Contract live đã kiểm, thay interface/namespace/cache nào, yêu cầu dùng chung đã được xác nhận áp dụng, artifact UI và giới hạn kiểm thử.
- [ ] Không còn tiến trình ghi đầu ra dùng chung; B xác nhận ngừng ghi trước khi A nhận quyền tích hợp.

### 10.2 Ghép thay đổi

- Cùng checkout: A kiểm manifest và diff thực tế, không copy/checkout lại file B đã có trên đĩa. Không dùng reset/clean/restore để “làm sạch” baseline.
- Khác checkout: A áp dụng thay đổi B theo manifest so với P0, gồm file mới/xóa; kiểm hash đích còn bằng baseline trước khi áp dụng. Nếu khác, so sánh ba phía baseline/A/B, không chép đè cả thư mục hay áp patch mù.
- Agent A chỉ chuyển sang sửa file thuộc B **sau khi B bàn giao rõ ràng**. Nếu cần B sửa tiếp, A trả quyền nhóm file đó và tạm ngừng sửa cùng vùng; B bàn giao lại sau test.
- Không tích hợp generated, config/dependency hoặc thay đổi ngoài scope chưa được thống nhất. Bàn giao chưa đủ thì tiếp tục phần độc lập, không tuyên bố tích hợp hoàn tất.

### 10.3 Lệnh kiểm chứng cuối trên bản tích hợp

Chạy theo lượt, từ gốc FE. Mỗi lệnh ghi kết quả thật vào `integration.md`; lệnh sau không biến lệnh trước thất bại thành pass.

```powershell
pnpm vitest run app/features/dashboard/it-admin app/entities/request app/entities/notification
pnpm vitest run app/features/dashboard/employee/my-requests app/features/dashboard/employee/software-request app/features/dashboard/manager/personal-requests app/features/dashboard/manager/team-requests
pnpm typecheck
git diff --check
pnpm check
```

- [ ] ESLint và Prettier phạm vi **toàn bộ file thực sự sửa/thêm** chạy bằng `pnpm exec eslint` và `pnpm exec prettier --check` với danh sách file cụ thể; file Markdown chỉ đưa vào Prettier. Không format ngoài phạm vi.
- [ ] Kiểm giới hạn dòng, VI/EN, import boundaries, generated diff và hash ba tài liệu bảo vệ/hai plan so với P0. So baseline hiện tại, không yêu cầu xóa các diff hợp lệ Task 0–4.
- [ ] Kiểm UI các ca C1–C8 và phần nghiệp vụ từng task; chụp/log bằng fixture, ghi rõ chưa dùng BE thật nếu đúng thực tế.
- [ ] Nếu `pnpm check` dừng ở format baseline, ghi rõ chuỗi dừng ở đâu; chạy riêng lint/test/typecheck/build cần thiết để có bằng chứng các bước sau. Không tuyên bố repo xanh. Danh sách 10 file format trong plan gốc cần xác nhận lại, không mặc định còn y nguyên.
- [ ] Fail mới được giao đúng chủ file, sửa và chạy lại nhóm ảnh hưởng cùng ca tích hợp liên quan. Không lặp full suite khi chưa có thay đổi/rủi ro mới cần kiểm.

**Điều kiện kết thúc:** Task 5–9 có bằng chứng nghiệm thu, không có lỗi mới chưa xử lý, phụ thuộc shared đã đóng, quyền/contract không bị đoán, kết quả Task 0–4 được giữ. Nếu BE chặn một phần, ghi operation/field thiếu và UI bị khóa; bàn giao phần đạt, không gọi cả Task 5–9 hoàn tất.

## 11. Prompt giao Agent A

```text
Bạn là Agent A, phụ trách Task 5 → 8 → 9 và tích hợp phần dùng chung.

Đọc cả hai file:
1. docs/superpowers/plans/2026-12-01-it-admin-be-alignment.md
2. docs/superpowers/plans/2026-12-01-it-admin-be-alignment-parallel-agents.md

Thực hiện P0 trước, ghi baseline gồm thay đổi modified/untracked Task 0–4,
xác nhận với Agent B cùng baseline và công bố quyền file/lượt công cụ.
Sau đó triển khai A1 → A2 → A3 theo plan mới; xử lý yêu cầu shared của B
ở checkpoint, không đợi hết A3. Chỉ sửa file A sở hữu; không sửa vault,
device hoặc form keyBinding của B khi B chưa bàn giao.

Giữ hai plan và ba tài liệu quy tắc chỉ đọc; tiến độ/bằng chứng ghi vào
scratch/it-admin-parallel-20261201/agent-a.md, hoặc thư mục phiên mới
đã thông báo nếu chạy lại. Không tự commit/push/deploy/tạo thêm agent.

Sau B bàn giao, tích hợp theo manifest P0, chạy mục 9–10 và báo cáo
scratch/it-admin-parallel-20261201/integration.md. Không tự coi baseline
fail là lỗi mới hoặc gọi repo xanh khi lệnh chưa pass.
```

## 12. Prompt giao Agent B

```text
Bạn là Agent B, phụ trách Task 6 → 7 về máy, activation, keyBinding và cap.

Đọc cả hai file:
1. docs/superpowers/plans/2026-12-01-it-admin-be-alignment.md
2. docs/superpowers/plans/2026-12-01-it-admin-be-alignment-parallel-agents.md

Đọc/điều tra trước; chỉ ghi source sau khi P0 của A đã sẵn sàng và bạn
xác nhận cùng baseline. Thực hiện B1 → B2, giữ lifecycle và activation
trong cùng luồng. Chỉ sửa file B ở mục 5.2; không sửa provisioning,
invoice/lot detail/create, it-errors, it-admin/it-inventory i18n hoặc nav.

Cap dialog đặt IT/shared/components vì key vault đang ở shared.
Gửi patch/key VI+EN/mã lỗi/cache/props cần A sửa theo mục 6; không tự
nhân bản mapping hoặc sửa lấn file. Xin lượt trước lệnh có output chung.

Giữ hai plan và ba tài liệu quy tắc chỉ đọc; ghi tiến độ/manifest/test vào
scratch/it-admin-parallel-20261201/agent-b.md, hoặc thư mục phiên mới
đã thống nhất với A. Không tự commit/push/deploy/tạo thêm agent.

Khi xong B2 và shared dependencies, bàn giao manifest, nhả lượt, xác nhận
ngừng ghi để A tích hợp. Lỗi sau bàn giao phải nhận lại quyền file trước
khi sửa; chưa nối G4 đầy đủ thì không đóng nghiệm thu G3/G4 hoàn chỉnh.
```
