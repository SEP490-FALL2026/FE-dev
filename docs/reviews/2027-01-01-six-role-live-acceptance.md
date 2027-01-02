# Nghiệm thu giao diện sáu vai trên dev ngày 01/01/2027

> [Xem kết quả bổ sung của 5 luồng và kiểm tra tiếng Việt](2027-01-01-five-main-flows.md). Báo cáo dưới đây lưu kết quả đợt đầu. Sau đợt này, IT đã cấp Jira cho E1, thu hồi quyền trên hai ca khác và Finance đã mở kỳ QA 2029. Ma trận được cập nhật cộng dồn.

**Chưa đủ căn cứ nghiệm thu toàn bộ.** Đã đăng nhập bằng sáu vai và thử các màn trên dev. Luồng chi theo lô, ký hóa đơn, ban hành ngân sách, phản hồi sự cố và quyết định từng thành viên đã có kết quả thực tế. Các luồng cần nhà cung cấp, thời gian chuyển trạng thái hoặc thay đổi cấu hình chung vẫn còn nhánh chưa kiểm chứng.

- [Báo cáo gốc](2027-01-01-six-role-api-audit.md) lưu trạng thái trước khi đổi Finance, ký hóa đơn và ban hành ngân sách. Các kết quả dưới đây cập nhật những chỗ đã thay đổi.
- [Ma trận theo từng operation và vai](2027-01-01-six-role-live-matrix.md) tách kết quả đối chiếu mã nguồn, thao tác UI trực tiếp và E2E. Dấu — chỉ những trường hợp chưa có bằng chứng từ lần chạy này.
- [FE guide của BE](../../../docs/Figma%20UI-UX/API-Integration/) và manifest khớp 511/511 operation khi so với API dev. Có 511 operation sinh mã, 500 có import trực tiếp ngoài thư mục generated. Cả 180 cặp vai và operation trong mục “Màn và API” đều có tham chiếu. Có tham chiếu chưa đủ kết luận chức năng chạy đúng.

## Dữ liệu và cách kiểm tra

Dùng Edge qua Playwright với FE cục bộ, Vite trên cổng 5173 và bản build xem trước trên 4187. Cả hai dùng API dev qua proxy `/backend`. Kiểm tra trên giao diện, đối chiếu phản hồi mạng, tải lại trang hoặc đọc lại từ vai tiếp theo. Không thao tác SQL trực tiếp. Các thay đổi được ghi bằng API nghiệp vụ trên dev. Không mua phần mềm bên ngoài.

| Vai               | Thao tác và kết quả quan sát                                                                                                                                                                                             | Phần chưa xác nhận                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Employee          | Dùng tài khoản demo và E1. Tạo nháp Jira, gửi từ nháp, lập nhóm Figma, kiểm tra hai người, gửi và xem kết quả từng dòng. Tạo BM-11, trả lời câu hỏi IT, mở tệp, mở lại phiếu.                                            | Gia hạn và hoàn trả đến trạng thái cuối, đổi gói có quyền cũ, mọi nhánh rút và bổ sung.                                            |
| Manager           | Xem nhân sự, lịch sử kỳ ngân sách, cam kết, suất theo tháng và điều chỉnh. Duyệt nhu cầu Jira, duyệt khác nhau theo người, trình hai lô QA. Đã thử lọc, xem căn cứ và chạy đánh giá.                                     | Trình khoản vượt dự phòng, trả về và trình lại, mọi quyền thay thế, đề xuất thay đổi danh mục.                                     |
| IT Admin          | Nhận và xử lý BM-11, tải bằng chứng. Tạo và sửa hợp đồng. Xem quyền đã duyệt, nhận tác vụ sau khi thử lại và đóng thất bại. Mở màn nghỉ việc, điều chuyển, đối soát, thiết bị, usage, tối ưu và tra cứu tên miền.        | Hoàn tất cấp có bằng chứng nhà cung cấp, connector HAND_OFF, cờ tài khoản máy, gắn/gỡ thuê bao cùng vendor, quét ghế toàn tổ chức. |
| Finance           | Xem thuế nhà cung cấp, trung tâm chi phí, kỳ và phiên bản, đối chiếu chứng từ, xác nhận hóa đơn, ban hành ngân sách bằng OTP thật.                                                                                       | Trả hóa đơn, ký chốt kỳ, nhả cam kết và điều chỉnh khác. Các phòng hiện có đều đã gắn trung tâm chi phí.                           |
| Spending Approver | Xem yêu cầu một bước và lô, lọc, chạy phân tích, duyệt ngân sách, duyệt hai yêu cầu QA và từ chối chi một dòng nhóm.                                                                                                     | Ghi quyết định yêu cầu một bước, dùng dự phòng, trả lô và tiếp tục sau lỗi từng phần.                                              |
| Super Admin       | Kiểm tra hồ sơ, đổi email công việc, đăng nhập lại Finance, mở thông báo nhân sự, tham số và giám sát. Lọc audit, kiểm tra trước/sau BM-11, lịch sử phụ trách, KPI và xem trước tác động nghỉ việc, điều chuyển rồi hủy. | Khóa hoặc đổi vai tài khoản đang dùng, phát hành chính sách chung, thử tệp sau khi hết quyền và kiểm tra ảnh hết hạn.              |

## Các kịch bản ghi và trạng thái còn lại trên dev

### Hóa đơn và ngân sách

- Finance mở đối chiếu và liên kết chứng từ `W9-INV-12`. Khi chưa xác nhận cam kết, UI chặn ký. Tạo thử thách OTP trả 201, ký trả 201. Đọc lại thấy `CONFIRMED`, chênh lệch 0, ghi thực chi **800.000 VND** tháng 12/2026. Thao tác không thể hoàn tác.
- Super Admin đã gỡ email công việc trên hồ sơ QA `QA-270101-V1-E4` chưa có tài khoản. Finance `NV-FIN1` giữ Gmail được chỉ định theo yêu cầu mới nhất. Đã kiểm tra đăng nhập bằng email mới. Khi chạy lại E2E cần đặt `E2E_FINANCE_EMAIL` trong môi trường riêng. Không đưa thông tin xác thực vào báo cáo.
- Spending Approver xem BM-12 và duyệt `CC-ENG 2027 v1`. Finance chọn đúng một phiên bản, nhận OTP 201, ban hành 200, kết quả `APPROVED`, không cảnh báo. Cơ sở **91.041.000 VND**, dự phòng **6.372.870 VND**, tổng **97.413.870 VND**. Không mở hay khóa lại kỳ chung.
- MF-4 đã đi qua bước duyệt và ban hành phiên bản có sẵn. Chưa thử tạo, đóng gói và phát hành một kỳ mới cho toàn công ty.

### MF-1 và yêu cầu nhóm

1. E1 lưu nháp và gửi Jira Standard một tháng (201 và 201), Manager duyệt nhu cầu (200). Trước ban hành, hai dòng QA bị chặn với `NO_APPROVED_BUDGET`. Sau ban hành, cả hai về `WITHIN_BASE`.
2. Chỉ chọn hai yêu cầu E1 gồm Usage checks 10.000 VND và Jira 212.000 VND. Trình lô trả 201 với hai kết quả `SENT_TO_APPROVER`. Đối chiếu hai ID với lô, mở chi tiết từng yêu cầu rồi duyệt. `spendBatchDecide` trả 200 với hai kết quả `APPROVED`. IT nhìn thấy cả hai ở trạng thái sẵn sàng cấp. Đây là phê duyệt chi **222.000 VND**. Jira vẫn chờ cấp.
3. Với ứng dụng QA giả lập, IT tạo tác vụ cấp 201. Màn hoàn tất yêu cầu tệp và kiểm tra các bước bên nhà cung cấp. Thử báo thất bại, thử lại, nhận tác vụ, báo thất bại lần hai và đóng thất bại, mỗi lần trả 200. Kết quả cuối “Đã đóng thất bại” đúng kịch bản. Chưa có quyền sử dụng thực tế để kiểm thử chu kỳ thu hồi.
4. Nhóm Figma Professional (Dev seat) một tháng. Lần đầu, người đã giữ gói khác khiến UI khóa gửi. Đổi thành viên, cả hai dòng hợp lệ, dự tính 750.000 VND, gửi 201. Manager từ chối thành viên demo và duyệt E1, trả 200. Số tiền trình còn 375.000 VND. Trình lô riêng 201, Spending Approver chỉ thấy E1 để quyết định và từ chối chi 200. Employee tải lại thấy `NEED_REJECTED` và `SPEND_REJECTED` ở đúng người.

5. Kiểm tra lại gói QA K1 qua cùng đường dẫn chọn trước. Form nhóm bỏ chọn, form cá nhân vẫn chọn đúng gói. Xem trước 200 cho một tháng 10.000 VND, gửi trực tiếp 201, rút trước duyệt 200, đọc lại “Đã rút”. Manager thử form nhóm, Jira Standard K2 có phí xuất hiện và HR Portal Internal K5 miễn phí bị loại.

### BM-09, BM-11 và hợp đồng

- Manager gửi thông báo nghỉ dài hạn dự kiến cho E4, mở chi tiết mã `BM09-2027-000001` và rút khi còn chờ. Gửi 201, chi tiết 200, rút 200. Đọc lại thấy “Đã rút”. Không ghi nhận kỳ nghỉ trên hồ sơ.

- Phiếu Jira `BM11-2027-000001` được tạo 201. IT nhận, hỏi thêm, Employee trả lời 201, về `IN_PROGRESS`. IT xử lý, Employee mở bằng chứng và mở lại, IT xử lý lần hai. Cuối phiên `RESOLVED`, hạn mở lại 08/01/2027, có hai PNG QA. Mỗi lần tải thành công qua 5173 có `documentCreate` 201 và `documentComplete` 200. Super Admin xem được sự kiện thay đổi và định danh tệp.
- IT tạo hợp đồng QA với nhà cung cấp V1 (201), cập nhật số thành `QA-270101-V2-C1` và ngày kết thúc 31/12/2027 (200). Không có thuê bao phù hợp trong danh sách để kiểm tra gắn và gỡ.
- MF-2, MF-3 kế thừa hồ sơ E2 đã nghỉ và E3 có lịch chuyển ngày 02/01/2027 từ báo cáo gốc. Lượt này chỉ xem trước và hủy trên hồ sơ demo. Chưa xác minh sau ngày hiệu lực. MF-5 kế thừa hai lần nhập usage từ báo cáo gốc. Lượt này mở nguồn dữ liệu, đối soát và màn tối ưu, chưa chạy lại quy trình quét toàn tổ chức.

## Lỗi FE đã xử lý

| Hiện tượng                                                    | Nguyên nhân và thay đổi                                                                                                                                                                                      | Kiểm tra                                                                                                                                                                                           |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Không thể hỏi lại người báo lỗi                               | Dialog chuyển trạng thái loại mất `WAITING_REPORTER`. Đã bổ sung ô câu hỏi, kiểm tra khoảng trắng, chỉ gửi mã ticket vendor khi phù hợp, cập nhật VI/EN.                                                     | IT gửi câu hỏi 200, Employee trả lời 201.                                                                                                                                                          |
| Lặp tiêu đề bằng chứng BM-11 sau cập nhật                     | Các phần tử cùng cấp trùng React key. Đã tách tiền tố key cho từng loại nội dung.                                                                                                                            | Kiểm tra lại sau cập nhật và thêm điều kiện chỉ có một tiêu đề vào E2E.                                                                                                                            |
| Tick chọn ban hành lại mở chi tiết                            | Sự kiện từ điều khiển con bị xử lý thêm như bấm hàng. Bảng Finance bỏ qua sự kiện từ điều khiển tương tác.                                                                                                   | Tick, bỏ tick vẫn ở hàng đợi. Ban hành một phiên bản thành công.                                                                                                                                   |
| Trợ giúp email nhân viên sai                                  | Nội dung cũ nói email đăng nhập giữ nguyên. Đã cập nhật VI/EN và cho phép cấu hình email Finance ở E2E.                                                                                                      | Đã kiểm tra đăng nhập sau thay đổi.                                                                                                                                                                |
| Lần bấm đầu vào “Tạo đánh giá” không gửi yêu cầu              | Dialog tự focus combobox khiến danh sách mở, sau đó co lại khi nhấn chuột. Nút dịch 160 px giữa lúc nhấn và nhả. Dialog chuyển focus ban đầu sang khung khi ô đầu tiên là combobox.                          | E2E bấm một lần và nhận 200 cho phân tích ở cả hai vai duyệt.                                                                                                                                      |
| Cho chọn gói cá nhân khi xin theo nhóm và báo sai nguyên nhân | BE trả `KIND_NOT_MULTI_SEAT` dù mọi dòng thành viên đều hợp lệ. Dùng chung điều kiện K2 có phí cho Employee, Manager và tự phục vụ, kể cả chọn trước. Thông báo lỗi người chỉ hiện khi có dòng không hợp lệ. | Liên kết K1 không tự chọn gói ở form nhóm Employee. Thử cả hai trường hợp Figma nêu trên.                                                                                                          |
| Manager nhận hai lỗi 403 ngay sau khi duyệt nhóm              | FE tự tải lại phân tích từng người sau khi quyền đã chuyển bước. Loại endpoint phân tích khỏi đợt tải lại chung, giữ tải lại yêu cầu, hàng đợi, chi phí và lấy phân tích mới khi mở.                         | Sáu kiểm tra khóa truy vấn đạt. Luồng Spending Approver mở phân tích rồi quyết định trả 200 và không còn gọi lại phân tích sau khi chuyển bước. Chưa lặp lại lần ghi tương tự của Manager sau sửa. |
| Super Admin hiển thị bước 6 chưa xác định                     | Thiếu nhãn, lý do và số liệu của `DEVICE_INITIAL_RECORDS`. Bổ sung VI/EN cho trường hợp chưa có máy và thiếu chữ ký.                                                                                         | Mở bước 6 trên Vite dev và chuyển VI/EN, cả hai hiển thị đúng chín máy, một biên bản thiếu chữ ký.                                                                                                 |

## Ghi chú gửi BE và vận hành

- **Tài liệu email chưa thống nhất.** [Hồ sơ nhân viên](../../../docs/Figma%20UI-UX/API-Integration/reference/organization.md) và [quy tắc tài khoản](../../../docs/Figma%20UI-UX/API-Integration/reference/accounts-and-roles.md) cần mô tả thống nhất tác động lên đăng nhập. Khi E4 còn giữ địa chỉ, đổi Finance trả 422 `EMPLOYEE.ROW_INVALID` với chi tiết `WORK_EMAIL_TAKEN`. Gỡ trùng rồi cập nhật trả 200. Đây là ràng buộc dữ liệu.
- **Cần đối chiếu năm ngân sách cho hồ sơ cũ.** Trước khi phát hành, hai yêu cầu demo cũ ở ENG hiển thị năm 2026. Sau khi phát hành năm 2027, màn trình chi hiển thị trong ngân sách cơ sở. Đề nghị xác nhận quy tắc tính lại năm tại thời điểm trình. Chưa ghi quyết định trên các hồ sơ này và chưa kết luận lỗi tính tiền.
- **CORS của lưu trữ.** Hai lần thử trên origin 4187 tạo bản ghi tài liệu trước khi preflight tải tệp bị chặn, có thể còn hai bản ghi chưa hoàn tất. Cùng thao tác trên origin dev 5173 thành công. Cần kiểm tra vòng đời dọn tài liệu chưa hoàn tất và danh sách origin nếu dùng cổng xem trước.
- `INVALID_ACCESS_TOKEN` khi polling sau khi token hết hạn đi kèm refresh thành công. `DECISION_ANALYSIS.NOT_STEP_HOLDER` sau quyết định phù hợp quy tắc phân quyền. Chưa có bằng chứng để quy các phản hồi này thành lỗi BE. Phân tích trên dev hiển thị kết quả giả lập, chưa đánh giá chất lượng mô hình thật.

## Xác minh kỹ thuật

- Playwright chạy cuối trên Edge với hai worker, **33/33 đạt trong 5 phút 6 giây**, gồm đăng nhập, phân quyền, cô lập phiên, tác vụ theo vai và quét 60 mục thanh bên. Trong đó Super Admin có 6, Finance 16, IT Admin 19, Manager 8, Spending Approver 5, Employee 6. Bộ E2E chạy trên bản build sau sửa cache. Kiểm tra riêng bước 6 trên dev sau khi bổ sung bản dịch.
- Các bài cũ có selector và đường dẫn phân tích lỗi thời. Đã sửa theo giao diện và hợp đồng hiện tại. Ca Finance kiểm tra đúng hai khả năng của `data.reconciliation.rows`, có số liệu tệp hoặc thông báo thiếu số liệu. Không bỏ qua các ca không đạt.
- Ma trận dùng phiên trực tiếp và một lượt E2E có ghi nhận mạng. Bộ ghi tạm chỉ lưu vai, operation, HTTP và mã lỗi. Đã gỡ trước khi chạy lại toàn bộ E2E. Có **86/180** cặp vai và operation trong bảng màn đã quan sát 2xx, còn **94** cặp chưa xác minh bằng 2xx. Tổng hợp mọi API, kể cả dùng chung và ngoài bảng, có **175/511** operation khác nhau đã quan sát 2xx.
- `pnpm api:validate` đạt. Kiểm thử tạm cho checkbox Finance đạt. Sáu kiểm tra phạm vi làm mới truy vấn đạt. Đã gỡ các tệp kiểm thử tạm trong app theo quy định dự án.
- `pnpm typecheck`, `pnpm lint`, `pnpm test` và `pnpm build` đều đạt khi chạy riêng. Vitest không còn tệp kiểm thử trong app, Node đạt 5/5. Bản build cuối có 278 chunk, lớn nhất 414,54 kB. `git diff --check` không báo lỗi ở phạm vi các tệp FE được kiểm tra.
- `pnpm check` dừng ở Prettier với 12 tệp có từ báo cáo gốc. Hai tệp đã được định dạng trong lúc sửa là `e2e/mf2-mf3.spec.ts` và `spend-decision-analysis.tsx`. Giữ nguyên 12 tệp còn lại để tránh thay đổi ngoài phạm vi.
  - `app/entities/request/tickets/ticket-view.tsx`
  - `app/features/dashboard/approvals/approval-screen.tsx`
  - `app/features/dashboard/approvals/queue/components/spend-batch-results.tsx`
  - `app/features/dashboard/it-admin/dept-catalog/components/subscription-period-fields.tsx`
  - `app/features/dashboard/it-admin/transfers/components/transfer-detail.tsx`
  - `app/features/dashboard/super-admin/personnel/components/notice-action-form.tsx`
  - `app/shared/i18n/locales/vi/admin-department-editor.ts`
  - `app/shared/i18n/locales/vi/admin-import-impact.ts`
  - `app/shared/i18n/locales/vi/admin-organization.ts`
  - `app/shared/i18n/locales/vi/admin-policy-library.ts`
  - `pnpm-lock.yaml`
  - `scripts/patch-react-router.mjs`
