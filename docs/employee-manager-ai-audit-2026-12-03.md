# Rà soát tích hợp AI Employee và Manager ngày 03/12/2026

## Phạm vi

Phần sửa mã thuộc Employee và Manager, gồm bản dịch VI/EN và kiểm thử của hai vai trò. Super Admin được dùng để kiểm tra trạng thái tham số vận hành. Các màn Spending Approver, IT Admin và Finance được đối chiếu để xác định ranh giới API.

Ngày 30/11, Wave 5 bỏ ba operation tóm tắt hàng chờ và tham số `AI_ACCESS_REQUEST_SUMMARY_ENABLED`. Hợp đồng hiện hành dùng `decisionAnalysisList`, `accessRequestDecisionAnalysisGet`, `requestTicketDecisionAnalysisGet` và `accessRequestDecisionAnalysisFeedback`. Chỉ người đang giữ bước NEED hoặc SPEND đọc thẻ của hồ sơ đó. Employee xem dữ liệu sử dụng và hạn mức của máy mình đang giữ qua nhóm API thiết bị. [Thay đổi Wave 5](../../docs/Figma%20UI-UX/API-Integration/changes/2026-11-30-redesign-w5-ai.md), [luồng AI hỗ trợ](../../docs/Figma%20UI-UX/API-Integration/flows/ai-assist.md), [luồng thu thập trên thiết bị](../../docs/Figma%20UI-UX/API-Integration/flows/ai-collector-device.md).

Wave 8 bổ sung `levelLabel` theo `Accept-Language` và mô tả AI chưa cấu hình ở chế độ `MODEL` trả `OFF`. Phần luật vẫn hiển thị khi `OFF` hoặc `FAILED`. Thẻ `PENDING` dùng mốc 3 giây trong hai phút đầu, sau đó 15 giây, giới hạn 15 phút. `provisional` hoặc mức đánh giá không thay đổi quyền duyệt. [Thay đổi Wave 8](../../docs/Figma%20UI-UX/API-Integration/changes/2026-12-02-wave8-openapi.md), [hợp đồng API thẻ đánh giá](../../docs/Figma%20UI-UX/API-Integration/reference/ai-assist.md).

## Kiểm kê mã nguồn

Tại `HEAD` `5d0014d5`, `git ls-tree -r --name-only HEAD -- app` liệt kê 7.290 file. Trong đó có 5.741 file Orval dưới `app/shared/api/generated/` và 1.549 file mã viết tay hoặc tài nguyên. Có 195 file `*.test.ts` hoặc `*.test.tsx` trong danh sách này. Số liệu dựa trên commit để có thể tái kiểm tra trong khi cây làm việc còn các thay đổi khác.

| Điểm vào                                                                          | Trách nhiệm                                                                                                                                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/root.tsx`, `app/providers/app-providers.tsx`, `app/routes.ts`, `app/routes/` | Khởi tạo Query, i18n, phiên, route và `RoleGuard`. `DashboardEntry` tải dashboard sau khi guard xác nhận vai trò.                                                               |
| `app/features/dashboard/manager/`                                                 | Danh sách chờ NEED, thẻ hồ sơ cá nhân, thẻ theo người thụ hưởng của yêu cầu nhóm, thẻ gộp của phiếu, quyết định và xác nhận đối chiếu chính sách.                               |
| `app/features/dashboard/employee/`                                                | `EmployeeScreen` mở `EmployeeLivePrivacy` qua tab Quyền riêng tư. Màn danh mục phần mềm cài trên máy và thẩm định IT của đề xuất phần mềm dùng API riêng.                       |
| `app/entities/device/`                                                            | `MyDevicePrivacy` nối danh sách máy, thông báo theo dõi, xác nhận và yêu cầu dừng. Lịch sử sử dụng và hạn mức dùng `deviceId`. Xác nhận và dừng thu thập dùng `registrationId`. |
| `app/features/dashboard/super-admin/reminders/`                                   | Đọc, cập nhật với lý do và xem lịch sử tham số AI từ backend. Manager dựa vào `modelStatus` của thẻ.                                                                            |
| `app/features/dashboard/approvals/`, `finance/`, `it-admin/`                      | Duyệt chi, phiếu đối chiếu hóa đơn và đọc hóa đơn.                                                                                                                              |
| `app/entities/`, `app/shared/`                                                    | Mô hình nghiệp vụ dùng chung, Axios và Orval, bản dịch VI/EN, thành phần giao diện và định dạng dữ liệu.                                                                        |

## Lịch sử Git từ 19/11 đến 03/12

Đối chiếu 55 commit từ các ref local và 15 commit trên first-parent của `HEAD`. Lệnh kiểm đếm là `git rev-list --count --all --since=2026-11-19 --until="2026-12-03 23:59:59 +0700"`. Dùng `--first-parent` với `HEAD` để kiểm đếm tuyến chính. Các ref hiện có không ghi nhận commit ngày 19–22/11.

| Mốc      | Số commit | Thay đổi liên quan                                                                                                                                                                                                                                                                                                                              |
| -------- | --------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 23–24/11 |         6 | `0f77684a`, `66ced6fa` khôi phục source. `4d51e32c` thêm hồ sơ và thông báo theo vai trò. `29279f43`, `a22fca80` và `3c5c1d7e` xử lý merge.                                                                                                                                                                                                     |
| 25–28/11 |         4 | `3820cfde` sửa nhập tiền và progress. `5a5f204f`, `24b54051` chỉnh UI. `eda0a8de` cập nhật theo tài liệu API.                                                                                                                                                                                                                                   |
| 29–30/11 |        12 | `2db54329`, `7f8b5983`, `11a8661e` cập nhật luồng yêu cầu và điều chỉnh Employee, Manager, Finance và Spending Approver. `01534859`, `377d6b3b` sinh client. `595aec45` cập nhật thiết bị IT Admin.                                                                                                                                             |
| 01/12    |        10 | `f8f538c9`, `9160d6fd` nối AI duyệt. `b306dda7` sửa luồng Manager và Spending Approver. `d52ede7f`, `c1099335` cập nhật API. PR 55–57 hợp nhất các nhánh vai trò.                                                                                                                                                                               |
| 02/12    |        19 | `d7d2a85f` đưa vào phần Manager AI còn dang dở. `3ae2297f` sửa giao diện tạo yêu cầu và trình lô. `b259f865` cập nhật tham số AI Super Admin. `fd3e4baa`, `1ed40acc` sửa AI và xác nhận ở Spending Approver. `b9985937` sửa khởi tạo phiên, policy gate và thông báo. Các commit còn lại gồm hợp nhất và sửa lỗi trong đợt rà soát bốn vai trò. |
| 03/12    |         4 | `c9713231` sửa AI IT Admin. `ab2cc033`, `6150e066` hợp nhất các nhánh. `5d0014d5` đổi bảy file sinh ngoài nhóm `ai-assist`.                                                                                                                                                                                                                     |

## Nguyên nhân và phạm vi khắc phục

1. **Hàng chờ đánh giá bị lệ thuộc trang duyệt tay.** Modal trước đây lặp qua trang NEED hiện tại rồi tìm điểm đánh giá trên một trang khác. Hai API có bộ lọc và phân trang riêng. Việc ghép này giữ các dòng không khớp mức trong modal và làm rơi hồ sơ đánh giá ngoài trang NEED đang xem. Thay đổi Manager lấy các dòng modal trực tiếp từ `decisionAnalysisList`, dùng `ticketRef` để mở phiếu và giữ danh sách duyệt tay làm nguồn kiểm tra quyền quyết định. Chú thích trên bảng tay lấy từ dữ liệu đánh giá khớp yêu cầu, với khóa `requestId` và `employeeId` cho từng người trong yêu cầu nhóm. Bảng tay hiển thị chú thích từ trang đánh giá đã tải, còn modal cho phép duyệt qua các trang đánh giá khác.
2. **Thẻ thiếu dữ liệu đã có trong hợp đồng.** Client sinh tại `HEAD` có `levelLabel`, `pairs` và nguồn/thời điểm của căn cứ. Thẻ trước đây thiếu phần so lý do giữa các mục trong phiếu và metadata của căn cứ. Thẻ có thêm các mục này, vẫn dùng GET đúng loại hồ sơ và truyền `employeeId` cho yêu cầu nhóm. `analysisId` là dữ liệu kiểm toán tùy chọn. Lần gửi xác nhận chính sách tiếp theo giữ ID trong payload ban đầu.
3. **Dữ liệu có thể cũ sau thay đổi trạng thái.** Việc giữ bản sao đánh giá trong local state có thể làm bảng tay giữ nhãn cũ khi Query tải lại. Bảng tay dùng dữ liệu Query hiện hành để dẫn xuất chú thích. Thẻ `DONE` làm mới danh sách đánh giá. Sau quyết định, dữ liệu hàng chờ và chú thích cần được làm mới theo cùng kết quả backend. Khi mất quyền giữ bước, giao diện bỏ dữ liệu thẻ và làm mới hàng chờ.
4. **Employee dùng hợp đồng telemetry.** Dấu vết mã nguồn của luồng này là `EmployeeLivePrivacy` → `MyDevicePrivacy` → usage hoặc tool status. API sử dụng và hạn mức được kiểm chứng qua đúng màn đã nối backend. `EmployeeDataUsageView` là thành phần preview cũ nằm ngoài điểm vào đang chạy.

Mã và ca hồi quy được mô tả trong [kế hoạch thực hiện](superpowers/plans/2026-12-03-employee-manager-ai-repair.md).

## Bằng chứng trình duyệt thật

| Vai trò     | Kiểm tra                                   | Kết quả quan sát                                                                                                                               |
| ----------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Super Admin | Tham số vận hành                           | `AI_ENABLED` và `AI_APPROVER_ASSIST_ENABLED` bật. `AI_PROVIDER_MODE` là `MODEL`.                                                               |
| Employee    | Quyền riêng tư → Máy công ty → Mức sử dụng | `GET /me/devices/{id}/usage` trả 200. Máy thử nghiệm hiển thị 70 lượt phản hồi và 84.000 token sử dụng.                                        |
| Employee    | Máy công ty → Trạng thái công cụ           | `GET /me/devices/{id}/tool-status` trả 200. Hai mục chính và phụ hiển thị 70%.                                                                 |
| Manager     | Hàng chờ đánh giá                          | Bộ lọc `NO_ISSUE_FOUND` trả danh sách rỗng đúng với dữ liệu thử. Bộ lọc `CONSIDER` chỉ hiện Figma. Nút xem hồ sơ mở đúng chi tiết phiếu.       |
| Manager     | Thẻ đánh giá tại chi tiết phiếu            | `GET /request-tickets/{id}/decision-analysis` trả 200, `modelStatus = DONE`, `simulated = false`. Thẻ hiển thị nguồn và thời điểm tính căn cứ. |
| Manager     | Thẻ yêu cầu đơn                            | `GET /access-requests/{id}/decision-analysis` trả 200. Thẻ tự mở, hiển thị điểm vướng và câu hỏi gợi ý bằng tiếng Việt.                        |
| Manager     | Phản hồi điểm `STOCK_AVAILABLE`            | POST trả 201. Nút phản hồi bị khóa; đóng rồi mở lại thẻ vẫn giữ trạng thái đã ghi nhận.                                                        |
| Manager     | VI/EN và màn hình hẹp                      | Đổi ngôn ngữ tải lại kết quả theo ngôn ngữ mới. Ở chiều rộng 390px, trang rộng 390px và modal rộng 358px, không tràn ngang.                    |

## Lượt AI mới được kiểm chứng qua MCP Playwright

Kiểm tra bổ sung ngày 03/12/2026, giờ Bangkok (UTC+7). Theo yêu cầu tiếp theo của người dùng, tạm bỏ nút xem lịch sử AI; không thêm lưu trữ lịch sử và không sửa mã ứng dụng trong lượt kiểm tra này.

Swagger thật trả 200, có 422 path và 486 operation. Manager dùng GET để đọc hoặc để BE xếp việc phân tích; POST của thẻ là phản hồi. `GET /decision-analyses` chỉ liệt kê bước đang mở, không phải lịch sử. Các API nhật ký gọi model yêu cầu Super Admin.

Tạo một hồ sơ demo Visio Standard 2024 có lý do ghi rõ kiểm thử, sau đó mở màn Manager bằng giao diện để kiểm tra một lượt mới. Request ID: `d0aa71a6-ad55-47f6-aa55-335db3e290a4`. Analysis ID: `56de0807-4815-4c32-a3ed-f8964b0d9f6f`.

| Thao tác / thời điểm                       | Kết quả thật                                                                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Employee nhấn gửi yêu cầu                  | `POST /access-requests` trả 201; bước NEED được giao cho Manager của phòng.                                                                   |
| 18:36:13.649 — đọc thẻ lần đầu             | HTTP 200, `modelStatus=PENDING`, `simulated=false`, `provisional=true`. Phần luật có hai điểm vướng, chưa có câu hỏi từ lần đọc model.        |
| 18:36:16.963 — FE tự poll                  | HTTP 200, vẫn `PENDING`, cùng analysis ID.                                                                                                    |
| 18:36:20.350 — FE tự poll                  | HTTP 200, `DONE`, `simulated=false`, `provisional=false`, cùng analysis ID. FE hiển thị hai điểm vướng và câu hỏi gợi ý trả về từ BE.         |
| Nhấn Phân tích → Chạy đánh giá trong popup | HTTP 200, `DONE`, cùng analysis ID. Nội dung popup khớp các trường findings và questions trong response. Đây là đọc lại kết quả vừa hoàn tất. |
| Employee rút hồ sơ thử nghiệm              | `POST /access-requests/{id}/withdraw` trả 200; state `WITHDRAWN`, bước NEED `CLOSED`. Không duyệt, mua sắm hoặc cấp phát.                     |
| Đọc lại AI sau khi hồ sơ đã rút            | HTTP 403, `DECISION_ANALYSIS.NOT_STEP_HOLDER`. FE làm mới hàng chờ và loại hồ sơ khỏi popup.                                                  |

Thời gian FE quan sát từ response `PENDING` đầu đến `DONE` là khoảng 6,7 giây. Đây là bằng chứng một lượt mới hoàn tất qua BE ở chế độ model, không phải chỉ đọc một kết quả DONE có sẵn. UI đọc và hiển thị đúng response; việc này không khẳng định mọi nhận định của model đều đúng về nghiệp vụ.

## Trạng thái xác minh

- Đã rà soát tĩnh hợp đồng, đường đi của dữ liệu, ranh giới vai trò và lịch sử Git. Bằng chứng trình duyệt trong bảng do root thu thập qua MCP Playwright.
- Các kiểm thử AI gồm bộ lọc/phân trang, dữ liệu ngoài trang duyệt tay, điều hướng phiếu, cập nhật căn cứ, so sánh lý do, chuyển người thụ hưởng, phản hồi 403/404, polling và hủy request. Ca xác nhận chính sách kiểm tra giữ nguyên `analysisId` của lần gửi đầu.
- Khi chạy mở rộng cả thư mục team-requests, bốn test trong `manager-request-pickers.test.tsx` thất bại. Đã tái hiện cả bốn trên bản HEAD riêng chưa áp bản sửa tại `C:/fe_capstone/scratch/employee-manager-ai-baseline-20261203`; log ở `C:/fe_capstone/scratch/employee-manager-ai-baseline-pickers.log`. Bộ chọn nhân sự nằm ngoài phần sửa AI và được giữ nguyên.
- `pnpm api:validate`: đạt với Swagger trên server đang cấu hình. Không cần tái sinh client vì hợp đồng AI đã có đủ các trường được sử dụng.
- `pnpm exec vitest run app/features/dashboard/manager/team-requests --exclude '**/manager-request-pickers.test.tsx' --maxWorkers=1 --no-file-parallelism --reporter=dot`: **12 file, 57/57 ca đạt**. Log tại `C:/fe_capstone/scratch/employee-manager-ai-final-tests.log`. Chạy lần lượt bằng một worker.
- ESLint và Prettier cho tất cả file TypeScript thay đổi trong phạm vi AI Manager: đạt. Không có file thay đổi vượt giới hạn 500 dòng; component thẻ AI dài 289 dòng sau khi tách phần phản hồi, cặp so sánh và thời gian chờ.
- `pnpm typecheck`: đạt, mã thoát 0 sau khi sửa giá trị dự phòng cho ngày không hợp lệ.
- `pnpm prettier` toàn repo phát hiện 47 file chưa đúng định dạng, gồm báo cáo này; báo cáo đã được định dạng lại riêng. Các file còn lại được giữ nguyên theo phạm vi người dùng yêu cầu. Chưa thể coi `pnpm check` toàn repo là đạt; không chạy chuỗi đó để tránh Vitest mặc định chạy nhiều worker. Các bước xác minh liên quan được chạy riêng với một worker.
- `pnpm build`: đạt, mã thoát 0. Kiểm tra ngân sách bundle đạt với 227 chunk, chunk lớn nhất 484,13 kB. Log tại `C:/fe_capstone/scratch/employee-manager-ai-build.log`.
- Nhánh `PENDING → DONE` và lỗi mất quyền giữ bước đã được kiểm thêm bằng API thật như bảng trên. Nhánh `OFF` và gửi quyết định có xác nhận chính sách được kiểm bằng MSW. Không đổi cấu hình AI hay duyệt/từ chối hồ sơ demo. Phần sửa không thay đổi tài liệu quy tắc được bảo vệ, client sinh tự động, xác thực, entity thiết bị hay mã vai trò khác.
