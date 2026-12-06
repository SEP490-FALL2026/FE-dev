# Manager — tích hợp API và giới hạn contract

## Cập nhật 05/12/2026: docs `ef100e7`, BE `47b999637`

Nguồn: BRD 4.20, `QĐ-123b`–`QĐ-123d`, `QĐ-126e`, `QĐ-131d`, vai Manager,
luồng `ghost-seat-reclaim.md` và `spendReserveConfirm` trong reference API.
Phạm vi là các màn Manager web hiện có. Các mục ngày trước bên dưới là lịch sử.

- Swagger live khớp manifest docs **505 operation**: không thêm/bỏ/đổi contract, schema hay
  mô tả. `api:validate` qua. Dùng generated đã sinh và đối chiếu không đổi ở lượt Employee
  trong cùng phiên; không sửa tay generated hoặc lấy snapshot khác làm nguồn thay Swagger.
- Khuyến nghị `PAUSED` giải thích cả nghỉ dài và ân hạn điều chuyển, không có form quyết định.
  Bổ sung **Tải lại khuyến nghị**: đọc lại chính khuyến nghị từ BE; chỉ trạng thái chờ quyết
  mới mở form và tải checklist. Khuyến nghị đã đóng không được mở lại bằng state cục bộ.
  Khi BE trả `GHOST_SEAT.PAUSED` trong lúc quyết, giữ nhánh đọc lại dữ liệu và chặn quyết tiếp.
- Bằng chứng Manager chỉ dùng các field được phép đọc. Tiết kiệm tiềm năng giữ số tiền tháng
  từ `monthlyAmountMinor` theo đúng tiền tệ, không làm mất độ chính xác; không có số tiền/tiền tệ
  thì ẩn dòng, số 0 thật vẫn hiển thị. Chỉ hiện ngày BE trả khi có `amountAtPointMinor` và
  điểm thực hiện xác định (`RENEWAL`, `ADJUSTMENT_POINT`, `NEXT_BILLING`); `UNKNOWN`/`NEVER`
  không hiện ngày. Ghi rõ đây là ước tính, thu hồi không tự ghi tiết kiệm thực tế.
- Xác nhận dự phòng riêng gặp `ACCESS_REQUEST.REPLY_NOTE_REQUIRED` hoặc
  `SPEND.RESERVE_NOT_PENDING`: sau khi cơ chế mutation chung đọc lại hàng đợi, đóng hộp xác nhận
  đã hết hiệu lực. Request bị trả về đi qua trình lô với `replyNotes` và `reserveConfirmations`
  khi cần; không tiếp tục thử route xác nhận riêng. Lỗi mạng/kết quả ghi chưa rõ vẫn giữ lý do
  và khóa gửi lặp. Không đổi payload, tính lại trần 20 % hoặc tự điều chỉnh tiền phía FE.
- Giữ K1 1–12 tháng, K2 dùng số tháng/chi phí BE trả, trạng thái phiên bản
  `APPROVED_AWAITING_ISSUE` khác ngân sách đã ban hành, và các form ASK/GIVE hiện có.
  GIVE ở commit `4165271c` nhận UUID Cost Center chính thức do Finance cung cấp; không khôi phục
  ghi chú cũ “chưa mở GIVE”, không gọi API danh sách Cost Center đặc quyền của Finance để dựng picker.
  Không mở rộng native mobile, thao tác IT/Finance hoặc các phần được ghi sau demo.

Kiểm chứng cho thay đổi ngày 05/12/2026:

- Trước sửa: **224/224 test Manager** qua. Sau sửa: **17/17 test** tập trung và lượt cuối toàn bộ
  Manager **239/239 test trong 46 file** qua với một worker. Lượt chạy rộng trước đó cùng các kiểm tra
  nặng đạt 236/239; ba ca chờ dữ liệu ở file không sửa đã qua trong lượt cuối, không đổi assertion.
- `api:validate`, ESLint/Prettier các file thuộc phạm vi và `git diff --check` qua. Source dưới 500 dòng,
  view dưới 400 dòng; giữ nguyên các tài liệu rules, generated và thay đổi Employee có sẵn.
- Chrome với shell thật và API mô phỏng: **1440px/390px, sáng/tối, EN/VI**; đã xem ảnh, không tràn ngang
  hoặc lỗi JavaScript trên các trang kiểm tra. Khuyến nghị chỉ mở quyết định sau khi đọc trạng thái BE;
  xác nhận dự phòng hết hiệu lực đóng và hiện hướng dẫn trình lại qua lô. Không ghi nghiệp vụ lên BE thật.
- `typecheck` toàn repo còn **22 lỗi ngoài phạm vi**, không có lỗi Manager vừa sửa. `pnpm check` dừng ở
  **45 file sai format có sẵn**. Build bị chặn bởi import model
  `onboardingChecklistResponseDtoDataStepsItemStatus` còn thiếu tại Super Admin
  `overview/enums/setup-status.ts`; chưa chạy được kiểm tra bundle budget.

Các số liệu ở những mục ngày trước bên dưới là lịch sử, không phải kết quả cho revision này.

## Cập nhật 04/12/2026: docs mới `3d26bd1` — budget-review-v2 và GH-4

Đối chiếu thay đổi docs `123349d..3d26bd1`, vai Manager, luồng rà soát ngân sách trong năm, luồng đổi gói và Swagger live (503 operation). `api:validate` thành công; các DTO/operation generated hiện tại đã khớp nên không sinh lại hoặc sửa tay client.

- **Ngân sách năm → Đề nghị chuyển ngân sách:** tạo ASK bằng số tiền và lý do; không gửi Cost Center nguồn/đích. Phòng chưa có ngân sách hiệu lực vẫn được xin. Chỉ mở tạo cho trưởng phòng hiện tại khi kỳ đã khóa và không có đề nghị SUBMITTED; BE quyết quyền và điều kiện cuối. Danh sách có phân trang, lọc trạng thái và câu trả lời Finance; đọc cả lịch sử GIVE. Pending/nhấn lặp, lỗi nghiệp vụ, 403/đọc lại phạm vi, 429 và kết quả ghi chưa xác định dùng cơ chế mutation Manager hiện có.
- **GIVE chờ BE theo lựa chọn của người dùng:** chưa mở tạo GIVE. Swagger không cho Manager gọi danh sách Cost Center (Finance/Super Admin) hoặc danh sách phòng (IT/Super Admin), chưa có nguồn hợp lệ để chọn phòng nhận. Không dùng API của vai khác hoặc bắt nhập UUID.
- **Rà soát ngân sách:** thêm đèn hiện tại, ngày/tháng tính, số cơ sở, dự phòng, thực chi, cam kết, chờ duyệt chi, còn lại, dự kiến cuối năm và tốc độ chi do BE trả. Phân trang tới dòng Cost Center đang chọn, không tự tính lại ngân sách. Nội dung phân biệt quý 3/6/9 với lịch sử MONTH.
- **Phiên bản ngân sách:** APPROVED_AWAITING_ISSUE hiển thị Chờ ban hành, khác APPROVED/Đã ban hành. Người duyệt chi duyệt xong vẫn cần Finance ban hành để có hiệu lực. Điều chỉnh là lịch sử chỉ xem; chuyển ngân sách do Finance thực hiện, không đưa quyết định điều chỉnh sang Manager.
- **Đổi gói:** yêu cầu cá nhân Manager và phiếu nhiều mục có chọn/xác nhận quyền nguồn, xem trước lại và gửi `switchFromAssignmentId` đúng vị trí. Khi đang kiểm tra hoặc thay quyền nguồn, chặn gửi trước xác nhận. Chi tiết Request/phiếu hiển thị `planSwitch`; link yêu cầu đang mở và phục hồi lỗi ở workspace Manager. Nhóm không đổi gói; hướng dẫn người thụ hưởng tự gửi cá nhân. Selector dùng chung ở entities, không import nội bộ Employee sang Manager.
- **Thông báo VI/EN:** bổ sung ban hành phiên bản, nhắc quý, chuyển ngân sách và trả lời đề nghị; server target dẫn tới tab đề nghị hoặc rà soát, giữ năm/phạm vi hợp lệ.

Các thay đổi có sẵn trước lượt Manager được giữ nguyên. Không sửa AGENTS.md, ARCHITECTURE.md, UI_UX_DESIGN_GUIDELINES.md, package.json, lockfile hoặc generated. Các kết quả bên dưới là lịch sử; kiểm chứng cho revision mới được ghi riêng ở mục này.

Kiểm chứng revision mới:

- Hồi quy đầu: **318/318 test** Manager, Request, thông báo, đổi gói Employee và i18n qua. Sau bổ sung tốc độ chi và chặn gửi trong khi kiểm tra phiếu: **30/30 test** liên quan qua. Lượt hồi quy rộng cuối có **311/319 qua** khi chạy cùng các kiểm tra khác; bốn file có tám lỗi được chạy lại riêng một worker, **27/27 qua**. Không coi lượt rộng 311/319 là một lần chạy toàn xanh.
- `api:validate`, ESLint/Prettier toàn bộ file thuộc phạm vi, `git diff --check`, build production và kiểm tra bundle budget qua. Không có file source trong phạm vi vượt 500 dòng hoặc view vượt 400 dòng.
- `pnpm typecheck` còn **13 lỗi có sẵn ngoài phạm vi** tại Approver, Finance và IT; không có lỗi trong Manager/Request vừa sửa. `pnpm check` dừng ở **45 file định dạng có sẵn ngoài phạm vi**; không sửa lan sang các file đó.
- Đã xem ảnh ASK, đèn hiện tại, phiên bản chờ ban hành, đổi gói và chi tiết thay gói ở **1440px/390px, sáng/tối**, dùng shell thật với API giả lập; không tràn ngang hoặc lỗi JavaScript trên các trang kiểm tra. Đèn hiện tại được chụp lại sau khi thêm tốc độ chi. VI/EN được kiểm tra qua bộ i18n. Chưa xác minh ghi nghiệp vụ bằng tài khoản BE thật; không gửi nghiệp vụ lên VPS dùng chung.

## Cập nhật 04/12/2026: đồng bộ các màn Manager với docs `123349d`

Nguồn: [vai Manager](../../docs/Figma%20UI-UX/API-Integration/roles/manager.md), luật giá và dự phòng của MF-1,
contract Orval hiện có. `api:validate` đọc Swagger live thành công; không sửa tay hoặc sinh lại generated trong lượt này.
Docs mô tả 491 operation; Swagger vừa đối chiếu trong phiên có 503 operation. Các workflow ngoài baseline docs
(đổi gói, đề nghị điều chỉnh ngân sách của trưởng phòng và OTP ngân sách) không được dựng thêm ở Manager.

- Xem trước Request cá nhân dùng component chi phí chung, rẽ nhánh theo `costEstimate.basis`:
  `NO_PRICE` / `NOT_APPLICABLE` hiện nhãn, không hiển thị số 0 như giá thật; `PROFILE` / `NO_PROFILE` giữ nguyên số BE trả.
- Hàng trình lô, Request đơn, từng mục của phiếu, hộp xác nhận dự phòng và xác nhận trình lô hiển thị
  `reserveDraw` / `reserveDrawCap` khi BE trả đủ hai trường. Không tính lại trần 20 %, cộng các mục của phiếu
  hoặc suy ra tổng dự phòng. Phiếu có trạng thái khác nhau giữ lý do chặn và số dự phòng cạnh đúng phần mềm.
- Nhóm K2 có lựa chọn _Dùng lâu dài_: bỏ `termMonths` trong cả kiểm tra và gửi; BE quyết định điều kiện từng thành viên.
  Thành viên không đủ điều kiện khiến nút xác nhận bị khóa, giữ lựa chọn và lý do khi quay lại form.
- Bộ chọn thành viên có lỗi tải và nút thử lại; lựa chọn đã có được giữ. Fixture và test Manager dùng checklist,
  `replyNotes`, BM-10 tổng tiền VND + tệp, trường dự phòng và `adjustmentRequestId` theo generated hiện tại.
- Giữ hành vi đã chốt: không hiện lại bảng kết quả từng mục sau trình lô; không gửi thay một người;
  chỉ một gói cho Request nhóm. Trần nhóm Manager vẫn là 100 theo API, đồng thời ghi nhận mâu thuẫn với BRD ≤ 10;
  không tự thay đổi giới hạn nghiệp vụ hoặc tài liệu rules để giải quyết mâu thuẫn này.

Kiểm chứng hiện tại: **222/222 test trong 43 file** (toàn bộ Manager, ca giá/dự phòng Employee và Request dùng chung) pass;
lint và Prettier phạm vi sửa pass; build production và kiểm tra bundle budget pass.
Đã xem giao diện thật với API giả lập ở 1440px/390px: hàng trình lô, chi tiết Request,
form nhóm và xem trước thiếu giá; có VI/EN và sáng/tối, không tràn ngang, không có lỗi console trên trang kiểm tra cuối.
Không gửi nghiệp vụ tới BE thật. `pnpm typecheck` còn **13 lỗi ngoài Manager** tại Approver, Finance, IT;
hai fixture Manager đã hết lỗi. `pnpm check` dừng ở **46 file định dạng có sẵn ngoài phạm vi sửa**.
Các kết quả lịch sử bên dưới không thay thế kiểm tra hiện tại.

## Cập nhật 28/11/2026: contract đợt 1–3 trên các màn hiện có

Client được sinh lại từ Swagger live `/api/docs-json` qua `orval.config.ts` (472 operation); không sửa tay generated.
Tổng quan/ngân sách hiện hành dùng `runningUncommitted` và số còn lại do BE trả; biểu đồ tính tỷ lệ bằng số thập phân chính xác,
không mặc định dữ liệu thiếu thành 0. Baseline dùng khóa `(subscriptionId, planId)`, hiện số hàng đã tải trên `softwareTotal`.
Chi tiết rà soát có `priorYearReleased`. Request cá nhân dùng K1 năm 12 tháng và mã lỗi mới như Employee; hồ sơ Request đọc thêm
`vendorChargeUntilRenewal`. Menu gia hạn thuê bao đã bỏ vì Manager không được đọc hồ sơ này; bookmark cũ chuyển về công cụ phòng
và không gọi `subscriptionRenewal*`. Dọn component dòng BM-10/ZBB không còn consumer và DTO, giữ form tổng tiền + tệp hiện có.
Không thêm chức năng workspace/lô khóa, thao tác IT/Finance hay Request nhiều mục đợt 4.
Docs API nhắc `noPriceRightCount` nhưng schema `budgetMine` live chưa trả field này; không tự suy số đếm thay BE.

## Cập nhật 02/11/2026 — Gộp nội dung trùng

- **Tổng quan:** chỉ giữ một cụm thẻ chỉ số từ dashboard; bỏ hai thẻ đếm chờ đề nghị chi/điều chuyển ở khối công việc cũ. Bảng chờ trình vẫn có tổng số từ BE và lối xem đầy đủ. Thẻ bàn giao mở đặt cạnh bảng trên desktop, xuống hàng trên màn nhỏ; vẫn lấy `mine`/`OPEN`, giữ loading/error/retry và không biến lỗi thành 0. Không còn gọi danh sách điều chuyển chỉ để dựng lại thẻ đếm. Nút gửi yêu cầu thay chỉ nằm ở hero; tên phòng chỉ nằm tại một vùng nhận diện phòng.
- **Chi tiết yêu cầu nhóm:** chỉ dựng một danh sách người. Khi còn ở bước nhu cầu vẫn quyết định đúng các dòng được giao; khi đến giai đoạn trưởng phòng được rút thì nút rút nằm ngay tại từng dòng. Giữ người/trạng thái không cho rút, lý do bắt buộc, xác nhận, invalidate và các giới hạn gửi lặp.
- **Quyền tương tự đang có:** bảng hiển thị ứng dụng/gói, định danh tài khoản, mã cấp phát và ngày bắt đầu giữ quyền; vẫn phân trang. API này trả quyền của người thụ hưởng ở công cụ cùng nhóm chức năng, không có tên người giữ trong từng dòng; không tự lấy directory hoặc suy diễn tên nhân viên.
- **Xác nhận nhóm:** gom các lỗi dòng cùng reason thành một thông báo, bên dưới có tên/email từng người bị ảnh hưởng; không làm mất lỗi của người trùng tên. UUID là fallback khi không đối chiếu được lựa chọn. Điều kiện cho gửi vẫn theo kết quả check của BE.
- **Nhãn giao diện:** bỏ tiêu đề khối lặp “Thành viên phòng ban”, “Yêu cầu hoàn trả”; tab công cụ đổi thành “Đang được cấp”. Giữ tiêu đề trang, tổng số, filter, phân trang và nhãn bảng dùng cho accessibility. Các key thêm mới có VI/EN.

Các thay đổi chỉ gộp cách trình bày, dùng các field/operation hiện có; không đổi snapshot, Orval hoặc mã generated.

Kiểm chứng: 206/206 test hồi quy Manager/Employee/dashboard/thông báo/i18n qua, gồm 12 test bổ sung cho nội dung không lặp, giai đoạn duyệt/rút nhóm, phân trang quyền tương tự, người trùng tên và nhãn điều hướng. TypeScript, ESLint/Prettier phạm vi sửa, whitespace và build production qua. `pnpm check` dừng ở 48 file định dạng có sẵn; đã đối chiếu không có file nào thuộc phạm vi sửa. Build vẫn có cảnh báo kích thước chunk và thời gian plugin. Đã kiểm tra trực quan Tổng quan (cả phần dưới khi cuộn) và trạng thái Công cụ chưa liên kết phòng trên phiên Manager sẵn có tại Edge desktop; header/sidebar giữ cố định, nội dung đã gộp hiển thị đúng. Browser access host chưa khả dụng nhưng native Edge quan sát được sau khi đưa đúng cửa sổ lên trước; không dùng ảnh của cửa sổ khác để bấm. Chưa kiểm trực tiếp mobile hoặc mọi trạng thái dữ liệu thực tế; các thao tác duyệt/rút/gửi chỉ kiểm thử bằng MSW, không ghi dữ liệu nghiệp vụ trên BE.

## Cập nhật 02/11/2026 — 15 API bổ sung

Đã đối chiếu trực tiếp `https://wdp.novaproj.site/api/docs-json`: 15 operation dưới đây và toàn bộ schema đều khớp snapshot hiện có (306 operation). Không suy revision triển khai chỉ từ Swagger; chưa kiểm quyền bằng tài khoản BE thật. Orval bổ sung tag `need-decisions`, validate và tái sinh từ snapshot. Các ghi chú thiếu hàng đợi/danh mục bên dưới là lịch sử 31/10, không còn mô tả UI hiện tại.

| Operation                      | Vị trí / hành vi                                                                                                                                                 |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `managerDashboardGet`          | Tổng quan, trạng thái số liệu và `asOf`; thẻ mở đúng phòng từ dữ liệu BE. Không giả usage/chi phí/ghost seat.                                                    |
| `needDecisionList`             | Duyệt nhu cầu: loại yêu cầu, trang BE, tìm UUID riêng; mở dòng không tự quyết. Cờ term/plan của đúng step trong cache dựng form.                                 |
| `requestableApplicationList`   | Picker phần mềm tìm kiếm/debounce/lọc loại/trang BE.                                                                                                             |
| `requestableApplicationGet`    | Nhà cung cấp, nhóm chức năng, độ nhạy cảm và khả năng gửi.                                                                                                       |
| `requestablePlanList`          | Gói theo ứng dụng, tìm/trang BE; không lấy công cụ đang cấp thay danh mục.                                                                                       |
| `requestablePlanGet`           | Đọc lại gói chọn hoặc link IT, chính sách chia sẻ/mất dữ liệu; bỏ tên gói URL.                                                                                   |
| `accessRequestPreview`         | Gửi hộ: ước tính trong xác nhận; body chỉ plan/tháng/project/ngày chi, không gửi người/lý do hay field của delegated. Không dùng chain preview cho luồng gửi hộ. |
| `accessRequestAssessmentGet`   | Chi tiết request có proposal, nội dung IT/báo giá/từ chối/phương án thay thế chỉ đọc.                                                                            |
| `accessRequestTimingsGet`      | Tiến độ các bước tại chi tiết request.                                                                                                                           |
| `accessRequestWithdraw`        | Rút request ở giai đoạn trưởng phòng xử lý và đúng phòng, lý do bắt buộc; BE quyết cuối.                                                                         |
| `accessRequestLineWithdraw`    | Rút người chọn khỏi request nhóm ở giai đoạn phù hợp; không tác động người khác.                                                                                 |
| `returnRequestSubmit`          | Mở công cụ đang cấp, nhập lý do và xác nhận; quyền vẫn còn đến khi IT thu hồi xong.                                                                              |
| `returnRequestList`            | Công cụ đang cấp → Yêu cầu hoàn trả: lọc trạng thái, phân trang BE.                                                                                              |
| `returnRequestGet`             | Chi tiết hoàn trả, ghi chú, hạn/xác nhận bàn giao và kết quả thu hồi.                                                                                            |
| `returnRequestHandoverConfirm` | Người gửi return xác nhận sau hộp thoại; không body, chặn lặp, chỉ khi chờ thu hồi/cần bàn giao/chưa xác nhận.                                                   |

Giữ `groupRequestCheck` cho yêu cầu nhóm; chỉ dùng preview cho gửi hộ hiện có một người/một gói. Tất cả thao tác mới dùng `useManagerAction`, không tự thử lại ghi; lỗi 409/403/429 và kết quả không rõ giữ nguyên cơ chế an toàn. Query chỉ mount khi đúng màn; self-service/không có vai Manager bị chặn trước khi mount nội dung.

Nội dung thẩm định dùng chung với Employee ở `entities/request/components`, dùng bộ dịch Employee hiện có; định dạng và debounce catalog ở shared. Không import nội bộ Employee sang Manager. Ngân sách vẫn chưa có upload file, không gọi import dành Finance.

Kiểm chứng: 165/165 test hồi quy Manager/Employee/dashboard/thông báo/i18n qua. Sau bổ sung giữ bộ lọc/trang khi mở và quay lại chi tiết hoàn trả, file kiểm thử tích hợp mới chạy lại 17/17 qua (gồm các test có trong hồi quy trước). TypeScript, ESLint/Prettier phạm vi sửa, build production và kiểm tra whitespace qua; không có file source sửa/thêm nào vượt 500 dòng. `pnpm check` vẫn dừng ở 48 file định dạng có sẵn ngoài phạm vi. Computer Use đã dừng vì không xác định URL Chrome đủ chắc chắn để áp dụng chính sách; không tiếp tục input sau đó. Chưa xác minh trực quan desktop/mobile hoặc quyền/dữ liệu với tài khoản BE thật; các thao tác ghi chỉ kiểm thử bằng MSW, không ghi dữ liệu nghiệp vụ lên VPS.

## Nguồn

Đã đọc các tài liệu bắt buộc của FE và hướng dẫn BE tại `../docs/Figma UI-UX/API-Integration/`: `roles/manager.md`, `conventions.md`, `ai-integration-guide.md`, flow ngân sách/đơn trả phí, reference tương ứng và enum theo field. Swagger đọc trực tiếp từ `https://wdp.novaproj.site/api/docs-json`: 287 operation. Snapshot lưu tại `openapi/openapi.yaml`; SHA256 tệp JSON compact: `e3838d6fb5dde0f6d3e8b14a15dec7f705f40a999732194e00e1451d6e34647b`. Không suy ra revision triển khai chỉ từ Swagger.

Orval bổ sung tag `delegated-requests`, `spend-submission`, `budget-proposals`, `budgets`, `transfer-reviews`, giữ các tag sẵn có. Tái sinh offline bằng `ORVAL_OPENAPI_SOURCE=./openapi/openapi.yaml` và `pnpm api:generate`. Khi cập nhật BE, thay snapshot trước để validate đúng nguồn sinh. Không sửa tay generated.

## Ma trận operation đang dùng

| Màn hình            | Operation                                                                                                                                       | Hành vi                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Tổng quan           | `meGet`, `departmentGet`, `spendQueueList`, `transferReviewList`, `handoverDutyList`                                                            | Danh tính, số thành viên và tổng số công việc từ BE; không dựng số liệu minh họa                            |
| Thành viên/công cụ  | `departmentMemberList`, `departmentToolsInUse`                                                                                                  | Phân trang BE; không suy ra usage hoặc tiền                                                                 |
| Chuông/thông báo    | `notificationUnreadCount`, `notificationList`, `notificationMarkRead`                                                                           | Số đếm thật; mở request bằng `params.requestId` đã kiểm UUID                                                |
| Duyệt nhu cầu       | `accessRequestGet`, `accessRequestSimilarSeatList`, `accessRequestNeedDecide`                                                                   | Bước chờ, đúng người được giao, không tự duyệt; chọn dòng kế hoạch/ngoài kế hoạch; từ chối có lý do         |
| Đơn nhóm            | `accessRequestLineList`, `accessRequestLineNeedDecide`                                                                                          | Quyết tất cả người của bước được giao; chặn dữ liệu thiếu trang                                             |
| Kế hoạch/bổ sung    | `accessRequestPlanLineSuggestionList`, `accessRequestPlanLineSet`, `accessRequestSupplementList`, `accessRequestSupplementAdd`                  | Gợi ý có paging; sửa dòng kế hoạch, ngày chi/loại người và lý do                                            |
| Trình lô            | `spendQueueList`, `spendBatchSubmit`, `spendBatchGet`, `spendBatchItemList`                                                                     | Chỉ chọn đơn `readyToSubmit`; hiển thị kết quả từng đơn                                                     |
| Gửi hộ              | `delegatedRequestSend`                                                                                                                          | Chọn một người trong màn gửi hộ cá nhân và một gói; lưu ID đơn BE trả                                       |
| Tạo nhóm            | `groupRequestCandidateList`, `groupRequestCheck`, `groupRequestSubmit`                                                                          | Picker có paging; BE kiểm điều kiện/giá trước xác nhận                                                      |
| Ngân sách hiện hành | `budgetMine`, `budgetMineLineList`                                                                                                              | Theo năm; không đọc số còn lại                                                                              |
| Đề xuất ngân sách   | `budgetProposalList`, `budgetProposalGet`, `budgetProposalLineList`, `budgetProposalSubmit`, `budgetProposalWithdraw`, `budgetProposalResubmit` | Form trang riêng tối đa 200 dòng; mua/kỳ dịch vụ/chu kỳ lặp bắt buộc theo luật BE; resubmit tạo đề xuất mới |
| Điều chuyển         | `transferReviewList`, `transferReviewGet`, `transferReviewItemList`, `transferReviewDecide`                                                     | Chỉ khi `canDecide` và `OPEN`; giải thích `needsNewRequest`                                                 |
| BM-09               | `personnelNoticeList`, `personnelNoticeGet`, `personnelNoticeSend`, `personnelNoticeWithdraw`                                                   | Enum gửi lên riêng; `JOB_TITLE_CHANGE` chỉ đọc lịch sử; drawer; thông báo chưa phải sự kiện có hiệu lực     |
| Bàn giao            | `handoverDutyList`, `handoverDutyGet`, `handoverDutyConfirm`                                                                                    | Phạm vi `mine`; kiểm quyền, status/nguồn/vai đã biết; không coi xác nhận là thu hồi                         |

## Kiến trúc và UI

Màn trình lô được đặt tên **Gửi đề nghị chi** (EN: **Submit spending requests**) trên sidebar/header. Tổng quan, nhãn trạng thái chờ gửi và timeline Employee đồng bộ thuật ngữ. Chỉ đổi nội dung hiển thị, giữ tab `weekly-batch`, enum và API; đây là gửi yêu cầu phần mềm lên xét chi, khác đề xuất ngân sách năm chuyển Finance.

`ManagerScreen` thay nhánh preview trong dashboard. Public barrel chỉ export bộ điều phối, chuông và điều hướng; không export fixture. Shell không giữ mảng đã đánh dấu/đã gửi. Preview cũ cô lập khỏi runtime để giữ lịch sử thiết kế/test.

Cập nhật 01/11: chuông Manager/Employee dùng chung popover trong `entities/notification`, thay drawer Manager và toast một mục Employee. Manager vẫn giữ `notifications=open`, tab và page khi đóng; mở request bằng mã đã kiểm UUID như trước. Orval cung cấp list/count/mark-read/mark-all-read; infinite query trang 10 mục nối bằng Tải thêm, giữ các trang đã tải nếu trang sau lỗi. Không tự ghi đã đọc khi mở bảng; đọc từng mục/đọc tất cả invalidate list/count sau BE, chặn nhấn lặp và xử lý lỗi/429 an toàn. Các mô tả drawer/lọc/phân trang cũ dưới đây chỉ ghi lịch sử UI trước thay đổi này.

Kiểm chứng popover: 18 test thông báo của hai role và 8 test shell Manager qua; các test hồi quy bị timeout khi chạy cùng build đã qua khi chạy riêng một worker. Typecheck, build production và lint/format phạm vi sửa qua. `pnpm check` vẫn dừng tại 48 file định dạng có sẵn ngoài phạm vi sửa. Chưa xác minh trực quan hoặc tài khoản BE thật: Computer Use dừng vì không xác định chắc chắn URL Chrome để áp dụng chính sách; không tiếp tục thao tác trình duyệt sau đó.

View live nằm đúng slice; shared của Manager sở hữu controls, query state, paging URL, kiểm UUID, picker và mutation feedback. Generated operations dùng Axios/auth adapter chung. `useManagerAction` chỉ điều phối pending, chống click lặp, invalidation, toast, lỗi field, 429/countdown, 403/đọc lại `/me` và khóa gửi lại khi kết quả không xác định; không tự retry mutation. Không điều hướng từ response nếu người dùng đã rời màn hình.

Status từ generated qua `enums/` của slice; Request state dùng `entities/request/enums`. Mã lạ có fallback và không cấp quyền thao tác. Không gửi object GET, optional rỗng hoặc `null` không hợp lệ. Tiền giữ chuỗi thập phân và định dạng qua helper BigInt.

Ngân sách có route `/dashboard/manager/annual-budget/new` và `/dashboard/manager/annual-budget/:proposalId/revise`, cùng `RoleGuard` và shell hiện có. Sidebar trở về đúng tab, giữ `departmentId`. URL sở hữu paging/ID; form/drawer sở hữu draft. Giữ khung/màu hiện tại; bỏ các số liệu không có nguồn thật. Dialog hỗ trợ bottom sheet/mobile và drawer bên phải cho form trung bình. Các danh sách dùng hàng co giãn thành card trên mobile.

## Bố cục Manager sau rà soát UI

- Bỏ mục sidebar “Thông báo nhân sự”. BM-09 được gọi là “Biến động nhân sự”, nằm trong Nhân sự phòng ban, có lịch sử và drawer báo biến động. URL cũ chuyển về đúng ngữ cảnh, giữ ID phòng/bản ghi.
- Chuông mở drawer thông báo ngay trên workspace. Lọc tất cả/chưa đọc, phân trang và đánh dấu đã đọc dùng API hiện có; mở yêu cầu từ thông báo không đồng nghĩa duyệt yêu cầu. Đóng drawer giữ nguyên tab, bộ lọc, phân trang và trả focus về nút đã mở.
- Tổng quan có khối nhận diện phòng, ba tổng số công việc từ API và danh sách yêu cầu chờ trình chi. Các tổng số dùng `pagination.totalItems`, lọc review/handover `OPEN`, handover scope `mine`; không thay lỗi bằng 0, không gắn nhãn hàng đợi NEED cho spend queue.
- Header, section, trạng thái rỗng và bảng có chung quy chuẩn. Bảng nhân sự/công cụ/biến động/điều chuyển/bàn giao/ngân sách có cột rõ ràng, tiền/ngày căn phải; cùng dữ liệu chuyển thành thẻ có nhãn trên mobile. Không lặp tiêu đề trang trong khung rỗng.
- Đề xuất ngân sách mở chi tiết trong drawer; form lập/gửi lại vẫn có route riêng. Dialog nhận biết xác nhận lồng bên trong để Escape không đóng cả drawer cha.

## Giới hạn contract

- Chưa có hàng đợi NEED hoặc lịch sử đầy đủ request: Owner chọn giữ bảng có thông báo cần API BE, khóa phân trang hàng đợi; tra cứu UUID trả một hàng thật, chọn hàng mới mở chi tiết. Bỏ khối quy trình duyệt. Không dùng thông báo/spend queue làm hàng đợi NEED.
- `/me` chỉ có mã/tên phòng. Danh sách phòng chỉ cho Super Admin/IT; tổng quan/thành viên/công cụ nhận ID phòng chính thức, giữ trên URL và để BE kiểm phạm vi.
- Roster không có `employeeId`. Picker nhóm trả ID người hợp lệ; gửi hộ ngoài picker/BM-09 cần ID chính thức do quản trị viên cấp. Không chuyển mã nhân viên thành UUID giả.
- `reportingCurrencyGet` chỉ cho Super Admin. Form dùng mã báo cáo do Finance cung cấp, BE kiểm currency/scale; không hardcode VND.
- Chưa có API usage, ghost seats, rà soát định kỳ, AI, export sử dụng hoặc upload chứng từ đề xuất ngân sách. URL cũ hiện trạng thái chưa hỗ trợ; điều chuyển có API riêng.
- Chính Manager trong yêu cầu gửi hộ vẫn được BE định tuyến nhu cầu cho người khác; FE không tự duyệt.

## Danh sách và rà soát upload ngân sách

Nhân sự và công cụ có ô tìm kiếm gọn trên danh sách, mặc định vẫn phân trang BE. Hai API chỉ nhận `page`, `pageSize`: khi tìm thì đọc đủ các trang (100 bản ghi/lần), lọc toàn bộ tên/mã không phân biệt dấu/hoa thường, rồi phân trang kết quả 20 bản ghi. Công cụ tìm thêm ứng dụng/gói/ID cấp phát. Một trang tải lỗi thì có retry và không hiển thị kết quả thiếu. Thay tìm kiếm/xóa tìm kiếm đưa về trang đầu, giữ ngữ cảnh phòng. Ngữ cảnh UUID thu gọn; thiếu ID thì bảng có hướng dẫn và khóa tìm kiếm.

Swagger live vẫn trùng snapshot 287 operation. Upload ngân sách hiện có tại `POST /budget-versions/{id}/imports` thuộc Finance, không dùng cho Manager. Manager proposal chưa nhận file/ngày bắt đầu chu kỳ; cửa sổ mua không thay cho ngày này. Bằng chứng, giới hạn tải và danh sách yêu cầu BE: [Manager list/budget API audit](manager-list-budget-api-audit.md).

## Chọn nhân viên và gói khi tạo yêu cầu

- Thay textarea ID nhân viên và input ID gói trong cả yêu cầu nhóm/gửi hộ bằng dropdown. Nhân viên đọc từ `GET /group-request-candidates` qua generated hook: tìm tên/email có debounce, paging BE 20 người/trang, loading/lỗi/retry/rỗng và giữ lựa chọn qua các trang. Không đổi mã nhân viên thành UUID.
- Nhóm chọn tối đa 10 người; màn gửi hộ cá nhân chọn một người (API delegated vẫn hỗ trợ nhiều người nhưng UI cá nhân gửi một người). Tên/email phân biệt người trùng tên; nhóm có nhãn người đã chọn và nút bỏ chọn. Bàn phím mũi tên điều hướng lựa chọn, Escape đóng và trả focus. Search/page picker không ghi vào paging URL của workspace.
- Dialog xác nhận hiển thị tên người, email, tên gói/ứng dụng. Payload group/delegated giữ đúng contract và chỉ lấy ID từ lựa chọn; group vẫn phải qua `groupRequestCheck` và chỉ gửi khi BE xác nhận eligible. Không gửi tự động khi chọn.
- Swagger kiểm tra lại: `/plans`, `/plans/{id}` vẫn chỉ cho IT Admin/Finance. **Owner chọn giữ dropdown gói ghi rõ chờ API danh mục**, không dùng công cụ đang cấp làm danh mục tạm. Chưa có lựa chọn gói thì khóa nút gửi. Không gọi endpoint đặc quyền, không dựng gói demo.
- Để giữ khả năng nhận gói chính thức từ IT như luồng trước, form hỗ trợ liên kết có `planId=<UUID>&planName=<tên gói>&applicationName=<tên ứng dụng>` (URL-encode nhãn). Gói hiện thành một lựa chọn, không yêu cầu gõ ID. Nhãn URL chỉ phục vụ hiển thị, không chứng minh gói hợp lệ/quyền gửi; BE kiểm lúc check/gửi. Không có liên kết thì dropdown rỗng và thông báo thiếu API.
- Yêu cầu BE (`API-GAP-02`): danh mục rút gọn cho người gửi/Manager, có tìm kiếm và phân trang; trả UUID/tên ứng dụng/tên gói, nhánh/kiểu cấp và thông tin cần cho eligibility, không lộ số ngân sách. Khi có contract, cập nhật snapshot/tái sinh Orval rồi nối vào dropdown hiện có. Dropdown nhân viên hiện chỉ có người có email công việc; nếu gửi hộ onboarding cần người chưa có email, BE phải bổ sung nguồn picker đúng phạm vi.

## Kiểm chứng

Test MSW kiểm payload, tiền lớn, quyền, status lạ, pending/double submit, cache invalidation, phân trang, eligibility, BM-09 và điều chuyển. Các lệnh bắt buộc: validate/generate từ snapshot, typecheck, test liên quan và `pnpm check`; kết quả thực chạy được ghi trong bàn giao.

Kết quả: validate/generate offline, TypeScript và build production thành công; 29 test Manager/locale, 4 test Manager trong shell và 3 kiểm tra Node đều qua. Lint và Prettier các file thuộc task qua. `pnpm check` toàn repo dừng ở 48 file có lỗi định dạng sẵn có; lint toàn repo báo 283 lỗi ngoài phạm vi Manager. Lượt chạy full suite chưa qua, còn lỗi ở các test Finance/Approvals/IT/Super Admin; các kỳ vọng preview Manager đã được cập nhật và chạy lại riêng. Không mô tả full suite là đã qua.

Browser QA chưa thực hiện: công cụ báo `browser access host is unavailable` và native pipe không khả dụng. Chưa xác minh ảnh desktop/mobile hoặc luồng có tài khoản BE thật. Không ghi dữ liệu vào VPS dùng chung để kiểm thử.

Sau rà soát UI: 34 test Manager/điều hướng/locale/dialog và 4 test Manager trong shell đều qua (38 tổng); bao gồm chuyển URL BM-09 cũ, giữ context khi đóng chuông, lọc/phân trang thông báo độc lập, mở yêu cầu không duyệt ngầm, tổng số từ server và không hiển thị lỗi thành 0. Typecheck, build production và kiểm tra scoped được chạy lại. Browser QA vẫn bị chặn bởi cùng lỗi host; chưa khẳng định đã xác minh trực quan trên thiết bị.

Sau thay đổi danh sách/tìm kiếm: **99/99 test** Manager, Employee, dashboard và locale qua, gồm tra cứu ID không tự mở/duyệt, tìm nhân sự qua nhiều trang và bỏ dấu, phân trang kết quả/công cụ, xóa tìm kiếm giữ context và tải lỗi không hiển thị kết quả thiếu. Typecheck, ESLint/Prettier phạm vi sửa và build production qua. `pnpm check` toàn repo vẫn dừng ở cùng 48 file lỗi định dạng ngoài phạm vi này. Kiểm tra lại công cụ browser vẫn báo host/native pipe không khả dụng; chưa xác minh trực quan hoặc luồng tài khoản BE thật.

Sau đổi dropdown: 20 test tạo yêu cầu/API/picker qua. Lượt hồi quy Manager/Employee/dashboard/locale có 102/103 test qua; một test shell còn kỳ vọng input ID cũ. Đã cập nhật kỳ vọng dropdown và chạy lại toàn bộ file shell: 14/14 qua, hoàn tất kiểm tra các 103 test liên quan. Typecheck, build production, ESLint/Prettier phạm vi sửa qua. `pnpm check` vẫn dừng ở cùng 48 file lỗi định dạng ngoài task. Browser host/native pipe tiếp tục không khả dụng, chưa có xác minh ảnh desktop/mobile hoặc gửi yêu cầu bằng tài khoản BE thật. Không sửa snapshot/Orval vì contract danh mục chưa được BE bổ sung.
