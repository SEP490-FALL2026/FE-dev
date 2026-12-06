# Employee — tích hợp API và giới hạn contract

> Cập nhật theo yêu cầu giao diện 05/12/2026: form tạo yêu cầu cá nhân, nhóm và phần mềm bổ sung không hiển thị checkbox _Dùng lâu dài_; số tháng bắt buộc với gói có hỏi thời hạn. Phần mô tả lần triển khai bên dưới là lịch sử.

## Cập nhật 05/12/2026: docs `ef100e7`, BE `47b999637`

Nguồn: BRD 4.20, `QĐ-129f`, `QĐ-121d`, vai Employee và changelog API
`2026-12-05-main-47b99963-invoice-tasks-tool-vendor.md`. Phạm vi là Employee web và thành phần
chính sách dùng chung mà Employee đang sử dụng; không triển khai nghiệp vụ Manager hay native mobile.

- Swagger live khớp manifest docs: **505 operation**, 0 thêm/bỏ/đổi contract, 0 schema đổi,
  0 thay đổi chỉ mô tả. `api:validate` qua. Đã sao lưu generated có sẵn rồi chạy `api:generate`
  từ Swagger live: **6.080 file không đổi**, không sửa tay generated.
- K1 tháng đã dùng giới hạn **1–12 tháng** trong nguồn hiện tại. Kiểm thử lại đủ 12 tháng qua
  chọn phần mềm/gói, xem trước, gửi, lưu nháp và Request tiếp tục; 13 tháng bị chặn trước khi gọi preview.
  Giữ lựa chọn số tháng bắt buộc theo yêu cầu giao diện ở đầu trang; không khôi phục checkbox
  _Dùng lâu dài_ ở form cá nhân/nhóm/phần mềm bổ sung. Quyền K1 năm cũ vẫn theo dữ liệu và từ chối của BE.
- PDF chính sách tải bằng response nhị phân, MIME `application/pdf`, tên `<code>-v<n>.pdf`;
  không giải mã PDF thành văn bản hay lưu nhầm `.md`. HTML/Markdown giữ nội dung tiếng Việt.
  Bổ sung nhãn VI/EN, khóa mọi nút tải trong khi đang tải/đang chờ `Retry-After`, giữ tên phiên bản
  đang đọc và giải phóng object URL sau tải. Đọc envelope lỗi trả dưới dạng Blob để xử lý
  phiên bản không còn công bố, lỗi mạng và 429; không tải envelope lỗi thành tệp.
- K2 tiếp tục dùng số tiền, thời hạn và snapshot BE trả về. Bản BE mới giới hạn `cost.months`
  không vượt `termMonths`; FE không tự đếm tháng lịch hay tính lại chi phí ở client.
- Kiểm tra lại đổi gói GH-4 và tệp bằng chứng SaaS. Các test chọn phần mềm qua dropdown hiện tại,
  không khôi phục cơ chế tự chọn gói từ URL đã được bỏ ở commit `de0f6973`.
  Giữ giới hạn phiếu SaaS: tạo, gửi, chi tiết và đọc/tải bằng chứng; không thêm chat/mở lại.

**Khoảng trống BE–Docs còn lại:** `QĐ-121d` yêu cầu dùng phiếu SaaS và ghi mã máy khi báo lỗi
phần mềm gắn máy. Tuy nhiên, `saasIssueFormOptions` chỉ trả quyền cá nhân, `saasIssueSubmit`
bắt buộc `assignmentId`, còn `meDeviceSoftwareList` chỉ trả activation và mô tả rõ chưa hỗ trợ
báo lỗi trực tiếp. Chưa có contract để nối activation máy vào phiếu; không gửi `activationId`
thay `assignmentId` hoặc tạo route/payload giả. Cần BE đồng bộ contract trước khi mở thao tác này.
Các phần ghi rõ sau demo (`QĐ-121a`, `QĐ-121c`, `QĐ-121f`) chưa được mở rộng trong lần sửa này.

Kiểm chứng tập trung: **67/67 ca, 8 suite qua**, gồm PDF, nhánh lỗi/429, thời hạn K1,
gửi/lưu nháp/gia hạn, GH-4, bằng chứng SaaS và chi phí/dự phòng. Lint/format file sửa và
`git diff --check` qua. Chrome headless với API giả ở 1440px/390px, sáng/tối (EN/VI):
PDF giữ nguyên byte nhị phân và đúng tên phiên bản, nút tải hoạt động bằng bàn phím,
preview K1 gửi `termMonths: 12`, không lỗi console/runtime hay tràn ngang. Đã xem ảnh render.
Không gửi mutation tới BE thật; chưa chứng minh luồng ghi/xác thực thật.

Kiểm tra toàn repo chưa qua: `pnpm typecheck` còn **22 lỗi ngoài Employee/policy** ở
Approver, Finance, IT và Super Admin (đã có trước phần sửa); lỗi thiếu nhãn PDF ở policy đã hết.
`pnpm check` dừng ở **45 file format ngoài phạm vi**. `pnpm build` bị chặn bởi Super Admin
vẫn import model đã bỏ `onboardingChecklistResponseDtoDataStepsItemStatus`; bundle gate chưa chạy.
Không sửa các role đó hoặc ba tài liệu rules được bảo vệ trong task Employee này.

## Cập nhật 05/12/2026: đồng bộ form web với BRD 4.20 / QĐ-121 → QĐ-135

Đối chiếu docs `8612392`, nhất là `QĐ-129f`, `Requiments/giai-thich-thoi-gian-dung.md`,
`roles/employee.md` và các luồng xin quyền/đổi gói. Swagger live khớp manifest của API-Integration:
503 operation; 0 operation thêm/bỏ/đổi, 0 schema đổi, 0 thay đổi chỉ mô tả. `api:validate` qua.
Contract không đổi so với generated hiện có; lượt này không sinh lại client và không sửa tay generated.

- Form cá nhân, nhóm và từng mục phần mềm bổ sung cho chọn _Dùng lâu dài_ đối với `K2`/`K5`.
  Khi chọn, ô số tháng bị vô hiệu hóa; preview, lưu nháp và gửi không kèm `termMonths`.
  Chuyển lại thời hạn cố định phải xem trước lại. `K1`/`K4` không có lựa chọn này.
  API vẫn quyết điều kiện nhân sự; preview từ chối `TERM_LONG_TERM_NOT_ALLOWED` thì không cho gửi,
  giữ nguyên lý do đã nhập. Không suy ra loại hợp đồng từ `/me` vì response không cung cấp trường đó.
- Chỉ các phần mềm còn trong form mới tham gia kiểm tra xác nhận nguồn đổi gói.
  Xóa hoặc đổi một mục có lựa chọn thay thế chưa xác nhận không còn khóa vĩnh viễn nút xem trước;
  giữ nguyên nội dung của các mục còn lại và vẫn xem trước lại trước khi gửi.
- Chuỗi duyệt có `waitingReason = NO_DEPARTMENT_HEAD` hiện rõ đang chờ bổ nhiệm trưởng phòng,
  thay vì thông báo chờ phân công chung; người phụ trách và trạng thái cuối vẫn theo backend.
- Giữ điều kiện Request tiếp tục theo ngày kết thúc dự kiến của quyền (`expectedEndDate`),
  phân biệt với mốc kết thúc hiệu lực (`validUntil`). Không tự đổi điều kiện hoặc cửa sổ gia hạn.
- Giữ giới hạn Employee báo lỗi SaaS: tạo/gửi/xem chi tiết và đọc bằng chứng; không thêm chat/mở lại.
  Phần K1 trong contract live vẫn mô tả gói tháng 1–9 tháng và gói năm cũ; chưa áp luật 1–12 tháng
  chỉ bằng validation frontend. Preview/submit backend tiếp tục quyết định điều kiện cụ thể.

Kiểm chứng: **102/102 ca tập trung, 14 suite qua**, gồm 10 regression mới cho thời hạn, phiếu và trạng thái chờ.
Lint/format các file sửa và build production/bundle budget qua (chunk lớn nhất 484,13 kB).
Chrome với API giả lập: form K2 dùng lâu dài gửi preview không có `termMonths`, ô tháng bị khóa,
trạng thái chờ trưởng phòng và nút gửi hiển thị được ở 1440px/390px, sáng/tối; không lỗi console hay tràn ngang.
Không gửi mutation tới backend thật. Lượt mở rộng có 16 ca UI cũ thất bại ở 4 suite; cả 16 tên lỗi đều
tái hiện trên checkout HEAD `5d0bebb6` trước task (baseline có thêm 1 ca thất bại). Typecheck toàn repo
vẫn có 13 lỗi ngoài Employee ở Approver, Finance và IT; `pnpm check` dừng ở 45 file chưa đúng format
ngoài phần sửa. Không coi các kiểm tra ngoài phạm vi này là đã qua.

## Cập nhật 04/12/2026: đổi gói và tệp bằng chứng theo docs `3d26bd1`

Đối chiếu đợt pull `123349d..3d26bd1`: `roles/employee.md`, `flows/paid-access-request.md#doi-goi`,
`flows/request-tickets.md`, `flows/renewal-request.md`, `flows/provisioning-evidence-files.md#xem-file`, catalog lỗi/thông báo.
Swagger live tại origin cấu hình trong `orval.config.ts` phản hồi 200, 503 operation. `api:validate` và `api:generate`
đã chạy thành công; generated sau sinh giống hệt bản có sẵn trước task. Không sửa tay generated.

- Form cá nhân đọc `preview.otherPlansHeld`, chọn gói cũ (một nguồn thì chọn sẵn, nhiều nguồn thì để người dùng chọn),
  yêu cầu xác nhận trước khi gửi `switchFromAssignmentId`. Đổi lựa chọn phải xác nhận và xem trước lại; không tự chọn giữ cả hai.
  Hiện hạn thu hồi 2 ngày làm việc sau cấp mới, ngày đã trả trước và trạng thái đang thu hồi từ API.
- Quyền nguồn đi qua xem trước, gửi, lưu nháp cá nhân và từng mục `items[]` của phiếu nhiều phần mềm.
  Request nhóm không nhận quyền nguồn. Không trừ chi phí gói cũ khỏi giá gói mới hoặc tự mở tác vụ thu hồi ở FE.
- Xử lý GH-4 theo operation: nguồn sai/bận trong xem trước vẫn là response 200 với `canSubmit=false`;
  gửi mới tải lại xem trước/chọn lại; gửi lại dùng nguồn đã lưu nên hướng dẫn rút rồi tạo Request mới;
  gửi nháp hướng dẫn tạo mới, chỉ xóa nháp sau khi gửi thành công. API đọc nháp không trả nội dung gốc để tự khôi phục form.
  Request mở/bận và gia hạn gặp `RENEWAL_REQUEST.SWITCH_PENDING` có lối mở Request liên quan; không tự gửi lại mutation.
  Phiếu hiện lý do theo `position` và lối mở `openRequestId`, gồm lỗi trùng ứng dụng trong cùng phiếu.
- Chi tiết Request đơn và từng mục phiếu hiện `request.planSwitch`; không thêm nhãn ở danh sách hoặc link tác vụ IT cho Employee.
  `PLAN_SWITCH_OLD_PLAN_REVOKING` với `target=null` mở Quyền sử dụng và lọc gói cũ. Vì API không có tham số lọc gói,
  FE đọc đủ các trang rồi lọc và có nút bỏ lọc; không chỉ lọc trang đầu.
- Chi tiết báo lỗi SaaS đọc/tải bằng chứng qua đúng hai route của phiếu. Có phân trang; mỗi lần tải xin link mới,
  không lưu URL ký; từ chối URL sai giao thức/hết hạn và ẩn phần tệp khi 404. Giữ phạm vi tạo/gửi/xem chi tiết,
  không khôi phục chat hoặc mở lại phiếu dù docs còn liệt kê các operation đó.
- Giữ VI/EN, toast, pending/khóa gửi lặp, invalidation và cấu trúc slice. Tách trường chi tiết biểu mẫu và xác nhận rút
  thành component nhỏ; giữ các thay đổi chưa commit trước task và ba tài liệu quy tắc được bảo vệ.
- Không triển khai mở rộng native mobile trong repo web. Chưa đổi K1 thành 1–12 tháng/bỏ gói năm:
  `Requiments/giai-thich-thoi-gian-dung.md` ghi rõ quyết định này chưa vào code; contract live vẫn giữ luật hiện tại.

Kiểm chứng cuối: 81 ca tập trung ở 10 suite (đổi gói, rút/gửi lại, danh sách/nháp, tệp SaaS, quyền sử dụng, thông báo và i18n) đều qua;
lint/format 37 file source/test đã sửa và build production qua (bundle budget qua, chunk lớn nhất 484,13 kB).
Chrome headless chạy toàn bộ shell Employee với API giả lập: form đổi gói, chi tiết Request và tệp SaaS ở 1440px/390px,
sáng/tối; không lỗi runtime hoặc tràn ngang. Không gửi dữ liệu ghi lên BE thật, không chứng minh luồng xác thực/ghi thật.
Kiểm tra rộng 43 suite cuối: 275 ca qua, 36 ca lỗi ở 7 suite. Chạy lại 7 suite trên bản sao source trước task
cũng có đúng 36 ca lỗi (cùng tên), chủ yếu kỳ vọng UI/contract cũ; không coi đó là các ca đã pass.
Typecheck toàn repo còn 13 lỗi ngoài Employee ở Approver, Finance và IT; generated không đổi so với trước task.
`pnpm check` dừng ở 45 file chưa đúng format ngoài phạm vi sửa (không có file của task trong danh sách cảnh báo).

## Cập nhật 04/12/2026: giá ước tính và dự phòng theo docs `123349d`

Phạm vi: các màn Employee hiện có; giữ nguyên shell, payload gửi yêu cầu, phân quyền và thao tác của các role khác.
Đã chạy `api:validate` và `api:generate` từ Swagger live cấu hình trong `orval.config.ts`; không sửa tay generated.
Swagger ở thời điểm kiểm có **503 operation**, mới hơn baseline **491 operation** của API-Integration: thêm 12 operation,
79 operation đổi contract. Có thêm các thay đổi đổi gói và OTP ngân sách; lần sửa này không dựng các workflow đó.

- Xem trước và phần tài chính của thẩm định đọc `costEstimate.basis`: `NO_PRICE` hiện "Chưa có giá", `NOT_APPLICABLE`
  hiện "Không áp dụng"; không dùng các số 0 của hai trường hợp này làm giá thật hoặc fallback sang `pricing.amount`.
  `PROFILE`/`NO_PROFILE` vẫn hiện đúng số BE trả, kể cả giá 0 thật; `NO_PROFILE` có ghi chú thuế ước tính bằng 0.
  Basis chưa biết hiện nhãn an toàn thay vì số tiền.
- Request đơn và từng mục của phiếu nhiều phần mềm hiển thị `reserveDraw`/`reserveDrawCap` khi **cả hai** có số;
  một trường `null` thì ẩn cả khối. Không suy ra tổng dự phòng, ngân sách còn lại hoặc tính lại trần 20% ở FE.
  Việc BE cung cấp hai số cho người gửi vẫn được docs ghi là điểm cần Owner xác nhận; FE chỉ trình bày số đã được trả.
- Thêm VI/EN cho `RESERVE_DRAW_OVER_CAP` ở chi tiết và fallback thông báo; cảnh báo dùng token `warning-ink`.
- Form gia hạn `K2` giải thích việc không tính trùng tháng hết hạn; không tính lại tiền/ngày gia hạn ở FE.
  Fixture cập nhật theo các field bắt buộc mới; mã từ chối chưa biết ở preview dùng fallback dịch an toàn.

Kiểm chứng:

- **46/46 test tập trung pass**, gồm 13 test mới cho nhãn giá, giá 0 thật, precision, dự phòng bị ẩn và mục trong phiếu.
- Bộ test rộng Employee/request/notification/i18n: **269 pass, 36 fail**. Checkout đối chứng `e2dce118` dùng client cũ:
  **256 pass, cùng 36 fail**; danh sách header lỗi giống hệt, không có lỗi mới. Checkout đối chứng đã được dọn.
- Lint các file sửa và build production/bundle budget pass. Đã xem render thật bằng API giả lập:
  preview thiếu giá và Request bị chặn dự phòng ở 1440px/390px; kiểm sáng/tối cho Request, không tràn ngang.
  Không gửi mutation tới BE thật; chưa xác minh luồng xác thực và ghi dữ liệu trên môi trường triển khai.
- `typecheck` toàn repo còn **15 lỗi ngoài Employee** tại Approver, Finance, IT và fixture Manager sau khi sinh client live.
  `pnpm check` dừng ở Prettier của **46 file ngoài phần sửa**; không tự format hoặc migrate các role ngoài phạm vi.
  `AGENTS.md`, `ARCHITECTURE.md`, `UI_UX_DESIGN_GUIDELINES.md` không thay đổi.

## Cập nhật 28/11/2026: contract đợt 1–3 trên các màn hiện có

Client được sinh lại từ Swagger live `/api/docs-json` qua `orval.config.ts` (472 operation); không sửa tay generated.
Form xin quyền và Request tiếp tục nhận được K1 năm 12 tháng; danh mục requestable chưa trả kỳ cam kết nên preview/submit
quyết định điều kiện cuối cùng (K1 tháng 1–9, K1 năm đúng 12 và hợp đồng đủ dài). Bổ sung VI/EN cho hai mã từ chối K1 năm,
`ACCESS_REQUEST.PLAN_BOUND_TO_DEVICE` và `EMPLOYEE.NOT_STARTED`; giữ preview, chống gửi lặp, retry và unknown outcome.
Chi tiết Request hiển thị `vendorChargeUntilRenewal` khi BE trả, giữ tiền dạng chuỗi thập phân.
Máy có `NOT_REQUIRED`/`COLLECTOR_NOT_INSTALLED` hiện đúng nhãn và không mở xác nhận thu thập; phiếu SaaS mới chưa có IT hiện
trạng thái chờ phân công. Chỉ cập nhật chức năng đang có: không thêm màn workspace/lô khóa/phần mềm gắn máy hay phiếu nhiều mục đợt 4.

## Cập nhật 06/11/2026: Quyền riêng tư và dữ liệu máy công ty

Tab `privacy` và các URL cũ `data-usage`/`data-export` mở `EmployeeLivePrivacy`. Màn này đọc dữ liệu thật thay cho thông báo rỗng cố định:

| Operation                       | Giao diện và hành vi                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `monitoringNoticeCurrentGet`    | Đọc thông báo hiện hành: loại dữ liệu thu thập/không thu thập, mục đích, thời gian lưu, quyền dừng và việc thu trạng thái công cụ.    |
| `myDeviceList`                  | Danh sách đăng ký máy của chính người dùng, phân trang BE; hiển thị thời gian giữ, trạng thái xác nhận và lý do chưa thể xác nhận.    |
| `myDeviceAcknowledgementCreate` | Người giữ đọc và tích xác nhận đúng phiên bản trước khi gửi `{ noticeVersionId }` tới ID đăng ký. Không tự bật thu thập khi mở trang. |
| `myDeviceUsageList`             | Dữ liệu AI theo máy/ngày, lọc từ–đến ngày và phân trang BE; `NOT_OBSERVABLE`/coverage lạ không được hiển thị thành 0.                 |
| `myDeviceToolStatusList`        | Trạng thái đăng nhập, tình trạng đọc hạn mức, chu kỳ, phần trăm đã dùng và thời điểm đặt lại; chỉ tải khi chọn phần này.              |

Luồng tự phục vụ nằm trong `entities/device`, dùng chung với mục **Máy của tôi** của IT Admin; không import chéo nội bộ hai role. DTO, enum, query/mutation và cache key lấy từ Orval hiện có. Không đổi contract, cấu hình Orval hoặc code generated. Đổi mật khẩu chỉ nằm ở Hồ sơ.

Xác nhận khóa gửi lặp, chỉ báo thành công khi có bản ghi xác nhận từ BE, làm mới danh sách/chính sách và cache thiết bị liên quan. Khi chính sách đổi, checkbox của phiên bản cũ không còn hiệu lực. 409 đọc lại thông tin; 403 đọc lại `/me`; 429 có đếm ngược; mất phản hồi/5xx không tự gửi lại, phải kiểm tra trạng thái và xác nhận lại. Màn có loading, empty thực từ API, error/retry, VI/EN và bảng responsive dùng `WorkspaceDataTable`.

**Giới hạn còn lại:** usage này chỉ là số câu trả lời/token của công cụ AI trên máy công ty, không phải usage SaaS tổng quát. Contract hiện chưa có tạo/theo dõi/tải yêu cầu xuất dữ liệu cá nhân (`FR-10.2`) hoặc yêu cầu dừng thu thập (`FR-10.5`); chỉ hiển thị tình trạng xuất dữ liệu chưa khả dụng và nội dung quyền dừng do BE cung cấp. Không dựng endpoint, tệp xuất hay đơn yêu cầu giả. Các ghi chú lịch sử bên dưới về privacy chưa có dữ liệu không còn mô tả phần máy/usage AI hiện hành.

Kiểm chứng contract: đã đối chiếu 5 operation với Swagger live `https://wdp.novaproj.site/api/docs-json` (341 operation) và snapshot. Kiểm thử HTTP/component dùng MSW; chưa xác minh luồng xác nhận bằng tài khoản BE thật. Công cụ kiểm tra trình duyệt dừng vì không xác định được URL Chrome, nên chưa xác minh trực quan desktop/mobile.

## Cập nhật 02/11/2026: Ba API Employee còn lại

| API (tiền tố `/api/v1`)                            | Giao diện và hành vi                                                                                                                                                  |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /requestable-plans/{id}`                      | Tạo yêu cầu cá nhân/nhóm/tài khoản dịch vụ: đọc gói đã chọn, hiển thị vendor, điều khoản chia sẻ và khả năng mất dữ liệu khi gỡ quyền.                                |
| `POST /return-requests/{id}/handover-confirmation` | Quyền sử dụng → Yêu cầu hoàn trả → Chi tiết: xác nhận bàn giao dữ liệu trước khi IT thu hồi. Không có request body.                                                   |
| `POST /access-requests/service-accounts`           | Tạo yêu cầu → Tài khoản dịch vụ: chọn phần mềm/gói từ catalog, nhập định danh dự kiến, mục đích tự động hóa, lý do, thời hạn và các trường tùy chọn; xem lại rồi gửi. |

Đã đối chiếu ba operation trên Swagger live `https://wdp.novaproj.site/api/docs-json` với snapshot hiện có; không đổi contract/Orval config và không sửa tay generated. Các ghi chú operation chi tiết gói chưa được gọi ở lịch sử 01/11 bên dưới đã hết hiệu lực.

Form tài khoản dịch vụ mở trong drawer bên phải, thành sheet trên mobile, có hộp xác nhận gửi riêng. Đóng xác nhận giữ nội dung form; Escape ở drawer trở về form tạo yêu cầu thông thường. Không hiển thị lời nhắc lưu nháp trong luồng tài khoản dịch vụ. Phản hồi Employee đồng bộ `/me` theo HTTP 403, kể cả khi lỗi đã được dịch bằng mã nghiệp vụ riêng như `RETURN_REQUEST.NOT_REQUESTER`.

Chi tiết gói phải khớp ID gói/phần mềm đã chọn; pending, lỗi hoặc empty không cho tiếp tục xem trước/lưu nháp/gửi. Gói thiếu giá vẫn được chọn; quyền gửi theo `canSubmit` của danh sách và chi tiết, cùng kết quả preview/check của luồng cấp cho người. Điều khoản vendor chỉ để tham khảo, không cho phép dùng chung tài khoản công ty. Không suy nullable vendor/sharing thành dữ liệu có sẵn; sharing lạ có fallback.

Xác nhận hoàn trả chỉ hiện cho `requestedBy.employeeId` đúng phiên, state `AWAITING_REVOCATION`, `handover.required=true` và chưa confirmed. Có bước xác nhận, chặn nhấn lặp; success/conflict invalidate chi tiết/danh sách để đọc trạng thái thật. Không đánh đồng bàn giao với thu hồi xong, và không gọi `handoverDutyConfirm` của nghỉ việc.

Form tài khoản dịch vụ dành cho bot/CI/chủ thể phi con người, người gửi chịu trách nhiệm và IT kiểm tra trước khi cấp. Chỉ cho các provisioning type đã biết được contract hỗ trợ (K1/K2/K3/K5); K4 hoặc mã chưa biết không mở thao tác. Payload chỉ gồm `planId`, `purpose`, `expectedIdentifier`, `businessReason`, `termMonths`, cùng `projectLabel`/`expectedSpendOn` khi được nhập; phần mềm không tốn tiền không hiện/gửi ngày chi. Không gán employee beneficiary, giá, loại request hay cờ admin; không dùng API preview/draft của yêu cầu cấp cho người. Kiểm tra độ dài/thời hạn, trim văn bản theo contract, map lỗi baseline/unsupported/validation, giữ input khi lỗi, countdown 429 và khóa gửi lại khi kết quả ghi chưa xác định. Chỉ điều hướng sang request sau response có ID; invalidate danh sách đã gửi/dashboard. `selfServiceOnly` không mount các form nghiệp vụ này.

Kiểm chứng bản cuối: 194/194 test hồi quy Employee/Manager/dashboard/bản dịch/thông báo qua, gồm 28 test mới cho chi tiết gói, xác nhận hoàn trả và tài khoản dịch vụ. Bao phủ payload strict, xác nhận/chặn nhấn lặp, lỗi/empty/retry, 403 đồng bộ phiên, 409 đọc lại trạng thái, 422 giữ input, 429 countdown, kết quả ghi chưa rõ, fallback enum và guard `selfServiceOnly`. OpenAPI validation, TypeScript, ESLint/Prettier phạm vi sửa và build production qua. Build còn cảnh báo kích thước chunk dashboard và thời gian plugin. `pnpm check` toàn repo dừng ở 48 file định dạng có sẵn ngoài phạm vi; không sửa hàng loạt module khác. Chưa xác minh trực quan desktop/mobile hoặc thực hiện nghiệp vụ ghi với tài khoản BE thật; MSW không thay thế kiểm tra dữ liệu/quyền trên môi trường triển khai.

## Cập nhật 01/11/2026: Tổng quan và thẩm định IT

- `GET /dashboards/employee` (`employeeDashboardGet`) cung cấp bốn thẻ ở Tổng quan: quyền phần mềm, sắp hết hạn trong 7 ngày, yêu cầu và sự cố đang mở. Giữ `asOf`, chỉ hiện count hợp lệ ở `COUNTED`; `AT_SOURCE` hiện lối mở danh sách, `NOT_AVAILABLE` ghi chưa có số liệu. Không biến số liệu chưa được BE cung cấp thành 0; chưa có count yêu cầu không ngăn mở danh sách `/me/access-requests` đã tích hợp. Thẻ hết hạn mở đúng bộ lọc nhắc hết hạn. Giữ khối bản nháp/bàn giao; phiên `selfServiceOnly` không tải dashboard nghiệp vụ.
- `GET /access-requests/{id}/assessment` (`accessRequestAssessmentGet`) nằm dưới thông tin/timeline của chi tiết yêu cầu có `proposal`. Không tải cho yêu cầu gói thông thường hoặc khi chi tiết lỗi. Hiển thị trạng thái/người thẩm định, phân loại/kiểm soát, nội dung IT, báo giá/ước tính và lý do từ chối/phương án thay thế nếu có. Chỉ đọc; thẩm định hoàn tất không phải duyệt chi. Null khác false, tiền giữ độ chính xác chuỗi thập phân, trạng thái lạ có fallback, lỗi có thử lại.
- Đối chiếu Swagger live: hai operation và schema `EmployeeDashboardResponseDto`, `AssessmentResponseDto` khớp snapshot. Orval bổ sung tag `dashboards`; không sửa tay generated và không nối các dashboard role khác.

Kiểm chứng: 103/103 test Employee/dashboard Employee/i18n qua, gồm 11 test mới cho chỉ số, điều hướng, giới hạn self-service, thẩm định, báo giá giữ độ chính xác, từ chối/thay thế, lỗi/empty/retry và chỉ tải theo proposal. TypeScript, ESLint/Prettier phạm vi sửa và build production qua. Lượt hồi quy đầu có một test dropdown cũ quá thời gian khi chạy cùng kiểm tra biên dịch; chạy riêng file đó 4/4 qua, sau đó chạy lại toàn bộ 103/103 qua. `pnpm check` toàn repo dừng ở 48 file định dạng có sẵn ngoài phạm vi sửa. Chưa kiểm tra trực quan desktop/mobile hoặc với tài khoản BE thật; MSW không thay thế xác minh quyền/dữ liệu triển khai.

## Danh mục phần mềm/gói — 01/11/2026

Đã nối ba API `GET /requestable-applications`, `GET /requestable-applications/{id}`, `GET /requestable-plans` (tiền tố `/api/v1`) vào form cá nhân và nhóm. Phần mềm có tìm theo tên/vendor, lọc loại, paging BE; gói có tìm kiếm, paging và lọc theo phần mềm được chọn. Chi tiết hiển thị vendor, nhóm chức năng, độ nhạy cảm. Không dùng `/applications` hoặc `/plans` đặc quyền, không còn chọn gói từ metadata URL hoặc nhập UUID gói. Đổi phần mềm xóa gói/preview; tìm kiếm/chuyển trang giữ lựa chọn và preview. Gói thiếu giá vẫn được xem trước; bị chặn gửi do tài chính vẫn lưu nháp được. Payload chỉ dùng plan ID lấy từ lựa chọn API và vẫn qua preview/check trước khi gửi. Client/types/enum do Orval sinh sau khi thêm tag `requestable-software`; operation thứ tư đọc chi tiết gói được sinh theo tag nhưng không gọi từ UI. Snapshot khớp live ở cả ba operation và toàn bộ schema Requestable, không cần đổi snapshot.

Các ghi chú `API-GAP-02`, catalog chờ BE và URL gói ở các phần lịch sử phía dưới không còn áp dụng cho Employee. Manager chưa được thay đổi trong tác vụ này.

Kiểm chứng danh mục: 92/92 test Employee/dashboard Employee/i18n qua, gồm 7 test mới cho ba API, filter/paging/search, preview, đổi phần mềm xóa gói, draft bị chặn gửi và lỗi/empty/retry. TypeScript, lint/Prettier phạm vi sửa và build production qua. `pnpm check` toàn repo vẫn dừng tại 48 file định dạng có sẵn ngoài phạm vi sửa. Chưa xác minh trực quan desktop/mobile hoặc thao tác gửi bằng tài khoản BE thật; không ghi dữ liệu vào BE để kiểm thử.

## Cập nhật 01/11/2026: Yêu cầu của tôi

Bổ sung cùng ngày — **Quyền sử dụng** đã nối `GET /api/v1/me/software-rights` qua `useMeSoftwareRightList`. Bộ lọc `accessList` chuyển giữa các phần mềm, nhắc hết hạn, yêu cầu hoàn trả; chỉ query danh sách đang hiển thị. Phần mềm có `rightsView=current|ended`, phân trang BE 20 mục/trang, tổng số từ server và ngày đối chiếu `asOf`; đổi filter về trang 1. Enum lấy từ generated, mã lạ fallback an toàn. Danh sách có tên phần mềm/gói, trạng thái, ngày cấp, ngày hết hạn/kết thúc và dấu sắp hết hạn. `current` có cả quyền sắp có hiệu lực; `ended` là quyền không còn giữ. Nhắc hết hạn là API reminder sắp hết hạn, không phải lịch sử hết hạn đầy đủ. Không có license key, tài khoản, chi phí hoặc usage trong API này. Snapshot và generated không đổi trong lượt nối UI này.

Kiểm chứng: 85/85 test Employee/dashboard Employee/i18n qua (8 test mới dành cho quyền sử dụng), TypeScript và lint/Prettier phạm vi sửa qua. `pnpm check` vẫn dừng ở 48 file định dạng có sẵn ngoài phạm vi sửa; kiểm chứng bằng tài khoản BE thật và trực quan desktop/mobile chưa thực hiện.

Swagger hiện có **306 operation**; snapshot SHA-256 `b809607f81b9b96b00c27d2e21b067b1239cb8d24c087bd01b3a96edd7f83082`. Đã validate/tái sinh Orval từ snapshot mới. API `GET /me/access-requests` trả đơn **do người dùng gửi**, có filter và paging thật; ghi chú `API-GAP-01` bên dưới thuộc đợt đối chiếu cũ, không còn áp dụng cho danh sách người gửi.

Bố cục dọc: tra cứu mã ở đầu, danh sách đã gửi có filter view/state/type và phân trang server bên dưới, bản nháp riêng cuối trang. URL lưu filter/page, `draftsPage` độc lập; đổi bộ lọc về trang 1. Chi tiết contract và các API mới ngoài phạm vi: [Employee request list audit](employee-request-list-api-audit.md).

Các phần ghi ngày 31/10 phía dưới giữ làm lịch sử tích hợp; giới hạn catalog/quyền sử dụng/dashboard cần đối chiếu lại Swagger mới, phân biệt API đã có và UI chưa nối.

Ngày đối chiếu: 31/10/2026. Nguồn: `../docs/Figma UI-UX/API-Integration/roles/employee.md`, quy ước, reference và enum do BE cung cấp; OpenAPI đang chạy tại `https://wdp.novaproj.site/api/docs-json`.

Snapshot `openapi/openapi.yaml` hiện có SHA-256 `e3838d6fb5dde0f6d3e8b14a15dec7f705f40a999732194e00e1451d6e34647b`, đã được cập nhật trong đợt tích hợp Manager. Đợt chỉnh UI Employee không đổi contract/generated và không đối chiếu Swagger trực tiếp lại.
Tài liệu hướng dẫn BE ghi revision `25d524477406`, hash contract `926f0b757c8989cc...`; đây là revision tài liệu, không phải bằng chứng image VPS hiện tại. Khi có khác biệt, DTO và đường dẫn lấy từ Swagger hiện tại; không sửa tay generated client.

## Luồng được nối

| Màn hình          | Operation được sử dụng                                                                                                                     | Giới hạn hiển thị                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Tổng quan         | `meGet`, `accessRequestDraftList`, `handoverDutyList`                                                                                      | Chỉ đếm bản nháp và nhiệm vụ bàn giao mở; không dựng số liệu usage                                                                              |
| Tạo đơn cá nhân   | `accessRequestPreview`, `accessRequestSubmit`, `accessRequestDraftSave`                                                                    | Cần mã gói chính thức từ IT; đổi form bắt buộc xem trước lại                                                                                    |
| Đơn nhóm          | `groupRequestCandidateList`, `groupRequestCheck`, `groupRequestSubmit`, `accessRequestDraftSave`                                           | Picker cùng phòng có phân trang, tối đa 10 người theo BRD; ngày kết thúc theo từng người; mỗi người có seat riêng                               |
| Đề xuất mới       | `accessRequestPropose`                                                                                                                     | Tên, URL, mục đích, dữ liệu xử lý, số người và thời hạn theo DTO                                                                                |
| Gia hạn           | `accessRequestRenewalSubmit`                                                                                                               | Mã assignment, ngày kết thúc mới và lý do; không sửa trực tiếp assignment                                                                       |
| Hoàn trả          | `returnRequestSubmit`, `returnRequestList`, `returnRequestGet`                                                                             | Gửi hoàn trả chưa phải thu hồi thành công; bàn giao đi qua nhiệm vụ BE                                                                          |
| Bản nháp          | `accessRequestDraftList`, `accessRequestDraftSubmit`, `accessRequestDraftDelete`                                                           | Gửi với body `{}`; xác nhận trước gửi/xóa; không dựng nội dung draft mà BE không trả                                                            |
| Theo dõi đơn      | `accessRequestGet`, `accessRequestTimingsGet`, `accessRequestLineList`, `accessRequestWithdraw`, `accessRequestLineWithdraw`               | Mở theo ID trả về khi gửi hoặc từ thông báo; rút đơn/dòng chỉ là khả năng UI, BE kiểm quyền và trạng thái cuối cùng                             |
| Quyền sắp hết hạn | `assignmentExpiryReminderList`                                                                                                             | Chỉ là danh sách nhắc, không phải danh sách toàn bộ assignment                                                                                  |
| Báo lỗi SaaS      | `saasIssueFormOptions`, `saasIssueSubmit`, `saasIssueList`, `saasIssueGet`, `saasIssueEntryList`, `saasIssueAddMessage`, `saasIssueReopen` | Chỉ quyền của chính người báo; dữ liệu nhạy cảm không được nhập vào mô tả; không upload tệp                                                     |
| Chuông thông báo  | `notificationList`, `notificationUnreadCount`, `notificationMarkRead`                                                                      | Nhấn chuông lấy một thông báo chưa đọc, ghi nhận đã đọc và hiện một toast; VI/EN theo code, mã lạ có fallback; số chưa đọc cập nhật mỗi 60 giây |
| Bàn giao          | `handoverDutyList`, `handoverDutyGet`, `handoverDutyConfirm`                                                                               | Chỉ xác nhận khi `canConfirm`, status/source đã biết; giá trị theo nguồn nhiệm vụ                                                               |
| Hồ sơ             | `meGet`                                                                                                                                    | Không có sửa hồ sơ hay upload avatar; đổi mật khẩu dùng route auth hiện có                                                                      |

## Phần BE chưa cung cấp cho Employee

Thông báo chỉ mở qua chuông trên header, không có trang riêng, mục sidebar hoặc lối tắt tổng quan. Cập nhật 01/11: chuông mở bảng xổ xuống dùng chung với Manager (`entities/notification`), hiển thị cả mục đã đọc/chưa đọc, ngày giờ, đánh dấu từng mục, đọc tất cả (`notificationMarkAllRead`) và Tải thêm theo trang BE. Không tự đánh dấu đã đọc khi mở; thao tác ghi cập nhật danh sách và badge sau phản hồi. Có loading/rỗng/lỗi/thử lại, fallback code lạ, Escape/đóng ngoài và giới hạn viewport. URL cũ `tab=notifications` vẫn hiển thị tổng quan. Mô tả toast một mục trong bảng và kết quả kiểm thử 31/10 bên dưới chỉ là lịch sử.

Kiểm chứng popover 01/11: 18 test thông báo Employee/Manager qua, gồm không tự đọc, chống nhấn lặp, đọc tất cả khi badge chưa kịp poll, tải thêm/thử lại giữ dữ liệu, fallback an toàn, đóng bảng và điều hướng đúng role. Typecheck, build production và lint/format phạm vi sửa qua. Hồi quy bị timeout khi chạy cùng build đã qua khi chạy riêng một worker. `pnpm check` vẫn bị chặn ở 48 file định dạng ngoài phạm vi sửa. Computer Use dừng vì không xác định chắc chắn URL Chrome; chưa xác minh trực quan hoặc tài khoản BE thật.

- Danh mục ứng dụng/gói: không gọi `planList`/`applicationList` bằng tài khoản employee (`API-GAP-02`).
- Lịch sử đầy đủ các đơn đã gửi/thụ hưởng: không gọi hàng đợi của role khác và không coi thông báo là toàn bộ lịch sử (`API-GAP-01`).
- Danh sách toàn bộ assignment, quyền xem khóa bản quyền: `licenseAssignmentList` chỉ cho IT Admin. Không dùng form options của báo lỗi để giả danh sách này.
- Số liệu usage, lịch sử collector, xuất dữ liệu cá nhân: trạng thái chưa khả dụng, không fixture hay tải tệp giả.

## Ranh giới và kiểm thử

`EmployeeScreen` là bộ điều phối duy nhất trong dashboard. Public barrel chỉ xuất screen, bell và navigation; các view preview cũ không còn được export vào luồng chạy. Các slice không import nội bộ của nhau; dữ liệu dùng chung trong `employee/shared`, enum request dùng chung ở `entities/request/enums`.

Orval giữ cơ chế `tags-operations`, shared Axios và TanStack Query. Query phân trang có tham số trong key, state trang nằm trong URL. Mutation không tự retry; toast sau response, giữ form khi lỗi, countdown theo `Retry-After`, 403 đọc lại `/me`. Lỗi ghi không rõ kết quả khóa gửi lại trên form hiện tại và yêu cầu kiểm tra dữ liệu/thông báo. POST xem trước chỉ đọc nên lỗi mạng không bị hiểu thành kết quả ghi chưa biết.

Money dùng chuỗi thập phân và BigInt khi định dạng; không chuyển tiền sang Number. Status lạ hiển thị fallback và không mở thao tác phụ thuộc status. `selfServiceOnly` chỉ cho tổng quan hạn chế, thông báo, bàn giao và hồ sơ.

Kiểm thử MSW và component nằm tại `employee-api.test.tsx`, `employee-support-api.test.tsx`, `dashboard-employee.test.tsx`; fixture có type nằm trong `test/fixtures/employee-api.ts`. Chúng chứng minh request, payload, pending, phân trang, lỗi và cache trong môi trường kiểm thử. Chúng không thay thế kiểm tra đăng nhập và nghiệp vụ trên BE đang chạy.

Điều chỉnh chuông thông báo: 28 test trong 5 file liên quan đạt, gồm test riêng tại `notifications/employee-notification-bell.test.tsx`. Bao phủ một toast cho mỗi lần nhấn, chặn nhấn lặp, cập nhật số chưa đọc, fallback mã lạ, trạng thái rỗng, lỗi API và giữ trang hiện tại. `pnpm typecheck` và ESLint các file sửa đạt.

## Rà soát giao diện Employee

### Dropdown tạo yêu cầu nhóm — 01/11/2026

- Người thụ hưởng đặt trước nhãn dự án. Thay danh sách checkbox mở sẵn/nút “Theo dõi theo mã” bằng dropdown tên/email có tìm kiếm và phân trang; giữ lựa chọn, cho bỏ chọn và giới hạn 10 người. `groupRequestCandidateList` qua Orval vẫn là nguồn theo phạm vi phòng, không dùng directory đặc quyền.
- Ngày kết thúc quyền từng người nằm ngay dưới picker, giữ khi thêm/bỏ người khác, tìm kiếm hoặc chuyển trang. Payload/draft chỉ gửi employeeId và ngày, không gửi tên/email. Thay lựa chọn/ngày phải kiểm tra lại; tìm kiếm chỉ để lọc lựa chọn không hủy preview hợp lệ.
- Gói trong mode nhóm thành dropdown, bỏ ô nhập ID. Swagger kiểm tra lại vẫn chỉ cho IT/Finance đọc `/plans`; Owner đã chọn giữ dropdown ghi rõ chờ API danh mục. Có thể chọn gói từ link IT (`planId`, `planName`, `applicationName`) như Manager; nhãn URL không chứng minh quyền/eligibility, BE vẫn kiểm ở preview/gửi. Thiếu gói hoặc người thì khóa preview/lưu nháp/gửi. Mode cá nhân/đề xuất/gia hạn/hoàn trả giữ flow hiện có.
- `WorkspaceChoiceSelect` ở `app/shared/ui` dùng chung với Manager; wrapper của mỗi role chỉ cung cấp bản dịch. Primitive không import API/feature; không import nội bộ Manager sang Employee. Bộ kiểm thử Manager cần chạy lại khi đổi primitive chung.

Kiểm chứng: 4 test mới của dropdown qua; 6 test form/bản dịch chạy lại sau đồng bộ hướng dẫn nhóm qua. Lượt hồi quy Employee/Manager/dashboard/locale có 106/107 test qua, một test Manager còn kỳ vọng nhãn “Awaiting batch submission” từ trước lần đổi tên. Đã cập nhật nhãn và chạy lại cả file Manager API: 8/8 qua, hoàn tất kiểm tra 107 test liên quan. Typecheck cuối, build production và ESLint/Prettier phạm vi sửa qua. `pnpm check` vẫn dừng ở cùng 48 file lỗi định dạng ngoài task. Browser host không khả dụng, native inventory bị timeout; chưa xác minh ảnh desktop/mobile hoặc gửi dữ liệu bằng tài khoản BE thật. Không sửa generated/Orval hoặc ghi dữ liệu vào BE.

- Dùng chung header, section, empty state và bảng responsive tại `app/shared/ui/workspace-*`; Employee và Manager chỉ dùng wrapper bản dịch của mình. Không import chéo role hoặc nối thêm endpoint đặc quyền.
- Tổng quan có khối nhận diện nhân viên, tổng số bản nháp và việc bàn giao từ BE, danh sách tối đa bốn bàn giao đang mở và các thao tác nhanh. Không đếm một trang làm tổng, không biến lỗi thành 0, không thêm số liệu usage hay toàn bộ assignment.
- Quyền sử dụng phân biệt nhắc hết hạn với lịch sử hoàn trả; giữ hai bộ phân trang độc lập, nút gia hạn dùng đúng `assignmentId`. Bản nháp có bảng, menu thao tác và vùng tra cứu yêu cầu riêng; không gọi đó là lịch sử toàn bộ đơn.
- Biểu mẫu giữ payload, draft và quy tắc kiểm tra lại trước khi gửi. Chi tiết yêu cầu có vùng timeline riêng; chi tiết sự cố có tóm tắt và khu vực trao đổi. Hồ sơ/bảo mật có phân cấp rõ; privacy hiển thị đúng dữ liệu chưa có.
- Chuông Employee giữ nguyên cơ chế một thông báo/toast mỗi lần nhấn; không tạo trang hoặc lối tắt thông báo mới. Giữ giới hạn `selfServiceOnly`, xác nhận mobile dùng sheet và vùng thao tác form dài ghim cuối form.

Kiểm chứng sau chỉnh UI: 78 test Employee/locale và các luồng Manager dùng chung UI đều qua. Ba test mới xác nhận tổng số do BE báo, phục hồi số đếm sau lỗi, phân trang độc lập và gia hạn đúng assignment. TypeScript, build production, ESLint và Prettier phạm vi sửa đều qua. Build còn cảnh báo kích thước chunk dashboard. Không sửa generated/Orval hoặc ghi dữ liệu vào BE thật trong đợt này.

Chưa kiểm tra hình ảnh desktop/mobile: công cụ báo browser access host và native pipe không khả dụng. Các test MSW không thay thế kiểm tra giao diện hay nghiệp vụ có tài khoản trên BE thật.

## Kết quả xác minh trước rà soát UI

- `api:validate` và Orval generation từ snapshot đã đối chiếu: đạt.
- ESLint trên toàn bộ file thay đổi do tác vụ này: đạt. Các file TS/TSX viết tay được sửa/tạo đều không vượt 500 dòng.
- `pnpm typecheck` và `pnpm build`: đạt. Build còn cảnh báo kích thước chunk dashboard của kiến trúc hiện có.
- `pnpm exec vitest run --maxWorkers=1 --testTimeout=15000`: 70 file, 238 test đạt. Dùng một worker và timeout 15 giây vì lượt chạy song song hoặc ngưỡng mặc định 5 giây có timeout khi máy tải cao; không sửa cấu hình test trong repo.
- `node --test scripts/*.test.mjs eslint-rules/*.test.cjs`: 3 test đạt.
- `pnpm check` chưa đạt: Prettier phát hiện 48 file có định dạng cũ; ESLint toàn dự án còn lỗi ở các module ngoài phần Employee. Không sửa hàng loạt Finance/IT trong tác vụ này.
- Chưa xác minh giao diện trực quan trong trình duyệt và các thao tác với tài khoản Employee trên BE thật. MSW không chứng minh CORS, dữ liệu triển khai, quyền theo dữ liệu hay kết quả xử lý nghiệp vụ trên VPS.
