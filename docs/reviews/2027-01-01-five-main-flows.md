# Nghiệm thu 5 luồng nghiệp vụ trên dev

Cập nhật ngày 02/01/2027, giờ Việt Nam. **Đã chạy đủ 5 luồng chính từ bước đầu đến trạng thái cuối trên dev, với cả 6 vai trò.** Mỗi luồng có ít nhất một ca theo cùng hồ sơ xuyên suốt. Các chức năng ngoài năm luồng còn mục chưa đủ bằng chứng, được liệt kê bên dưới.

[Ma trận từng vai và API](2027-01-01-six-role-live-matrix.md) · [Kết quả đợt đầu](2027-01-01-six-role-live-acceptance.md) · [Báo cáo gốc](2027-01-01-six-role-api-audit.md) · [Hướng dẫn tích hợp](../../../docs/Figma%20UI-UX/API-Integration/flows/README.md) · [Đối chiếu mã hồ sơ và trạng thái đọc lại](2027-01-01-flow-evidence.json)

| Luồng                                                                                                     | Kết quả trên cùng hồ sơ                                                                                | Phạm vi đã kiểm tra                                                                                |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| [MF-1 · Xin và cấp quyền](../../../docs/Figma%20UI-UX/API-Integration/flows/paid-access-request.md)       | E1 nhận Jira, sau đó hoàn trả. Phiếu hai phần mềm khác đạt `DONE`.                                     | Đủ các bước xin, duyệt nhu cầu, trình lô, duyệt chi và cấp trên dev.                               |
| [MF-2 · Nghỉ việc](../../../docs/Figma%20UI-UX/API-Integration/flows/offboarding.md)                      | E2 đi từ ghi nghỉ ngay đến `closed=true`. NV-ENG6 cũng đã đóng, còn 0 quyền.                           | Đã thử cả hồ sơ không có quyền và hồ sơ có hai loại quyền.                                         |
| [MF-3 · Chuyển phòng](../../../docs/Figma%20UI-UX/API-Integration/flows/department-transfer.md)           | E5 chuyển ENG sang DES ngày 02/01. IT phòng mới nhận tác vụ tự động. Hồ sơ `CLOSED`, quyền cũ `ENDED`. | Đã chạy từ cấp K5 đến hết quyền sau chuyển phòng. Ca chuyển ngay NV-ENG5 cần IT tạo lại tác vụ.    |
| [MF-4 · Ngân sách năm](../../../docs/Figma%20UI-UX/API-Integration/flows/annual-budget.md)                | Kỳ QA 2029 từ lúc lập đến ban hành. Cả 4 phiên bản `APPROVED`, tổng 183.603.000 VND.                   | Đã kiểm tra ở cả ba vai. Trưởng phòng ENG thấy 42.033.000 VND có hiệu lực.                         |
| [MF-5 · Thu hồi suất không dùng](../../../docs/Figma%20UI-UX/API-Integration/flows/ghost-seat-reclaim.md) | GitHub của NV-ENGH đi từ báo cáo QA tới khuyến nghị mới `CLOSED / ACCEPTED`. Quyền K2 đã `ENDED`.      | Tạo dữ liệu, quét, gửi sớm, quyết định, thu hồi và đối chiếu lại. Đã thử giữ suất trên hồ sơ khác. |

## Cách đọc kết quả

- Dùng Edge qua Playwright, FE cục bộ trên cổng 5173 và API dev qua `/backend`. Khi đường truyền chập chờn, proxy kiểm thử dùng lại kết nối HTTPS. Không thay đổi cấu hình mạng của ứng dụng. Tất cả thao tác ghi bên dưới thay đổi dữ liệu dev. Các ảnh và ghi chú thao tác bên nhà cung cấp đều là mô phỏng QA. Không cấp, mua hay khóa tài khoản SaaS thật.
- Tệp JSON chỉ lưu kết quả đối chiếu và trạng thái. Các trường `sameTicket`, `sameRecord` và `taskMatches` so sánh mã gốc từ phản hồi mạng giữa các vai trước khi bỏ thông tin định danh. `inLastIssue` chỉ áp dụng cho kỳ 2027, khi ENG được ban hành riêng. Kỳ 2029 có đối chiếu riêng tại `checks.budget2029`.
- [Ma trận](2027-01-01-six-role-live-matrix.md) có 169/180 cặp vai và API trong bảng màn với ít nhất một phản hồi 2xx, còn 11 cặp chưa có 2xx trong các nhật ký được tổng hợp. Tính cả các API ngoài bảng màn và loại trùng có 351/511 operation. Truy vấn tự động khi mở màn cũng được tính. Không suy ra tỷ lệ nút đã bấm hoặc tỷ lệ hoàn thiện sản phẩm từ các số này.
- Đã đối chiếu thêm các nhật ký trình duyệt đợt gốc. Có một lần ghi nghỉ việc trả 201 cho E2 và hai lần tải dữ liệu sử dụng trả 201, xác nhận 200. Nhật ký HTTP của đợt đó không được cộng vào ma trận. Các API cấu hình chung, nhập số liệu ban đầu và những nhánh nghiệp vụ chưa có dữ liệu phù hợp vẫn cần kiểm tra riêng.

## 11 mục chưa ghi nhận 2xx qua giao diện đúng vai

Đã gọi riêng ba API chỉ đọc qua phiên kiểm thử trên dev. IT nhận 200 cho checklist khởi tạo. Super Admin nhận 200 cho tổng quan và 200 cho danh sách gồm hai cảnh báo phòng ban. Các phản hồi này nằm trong `checks.apiOnly`, tách khỏi số liệu thao tác giao diện.

| Vai         | API                                                                         | Tình trạng ngày 02/01                                                                                                                      |
| ----------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Nhân viên   | `authRedeemInvitation`                                                      | Người dùng kích hoạt E5 qua thư bên ngoài phiên đo. Đã xác nhận đăng nhập và trạng thái tài khoản.                                         |
| IT          | `subscriptionRenewalPropose`                                                | Các mốc điều chỉnh gần nhất trên dữ liệu đã mở là 04/01 và 20/01. Figma không đủ điều kiện.                                                |
| IT          | `seatBaselineImportUpload`, `onboardingChecklistGet`                        | Đã hoàn tất khởi tạo suất. Chưa ghi nhận tải tệp mới. Checklist do màn Super Admin gọi.                                                    |
| Super Admin | `superAdminDashboardGet`, `departmentWarningList`                           | Tổng quan dùng `superAdminWatchGet` và checklist. Danh sách cảnh báo có truy vấn ở IT. Cần thống nhất với bảng màn của BE.                 |
| Super Admin | `departmentHeadAssign`                                                      | ITO được thiết lập cố ý thiếu trưởng phòng. Đã thử phân công IT thay thế riêng. Chưa bổ nhiệm trưởng phòng.                                |
| Super Admin | `policyDraftPublish`, `monitoringNoticeVersionCreate`                       | Đã thử đến hộp ban hành chính sách, chưa phát hành phiên bản chung mới hoặc thông báo giám sát mới.                                        |
| Super Admin | `subscriptionResponsibleItAdminChange`, `applicationResponsibilityTransfer` | Màn bàn giao vô hiệu hóa hai lựa chọn do thiếu nguồn tra cứu phù hợp cho vai này. Đã thử chuyển và hoàn trả thành công ở hai loại còn lại. |

Manager có 20/20, Finance có 33/33 và Người duyệt chi có 17/17 cặp đã ghi nhận phản hồi thành công. Chưa thể suy ra mọi thao tác hay mọi nhánh đều đạt.

## MF-1 · Xin, duyệt, cấp và hoàn trả

1. E1 gửi Jira Standard từ bản nháp lúc 13:13, Manager duyệt nhu cầu 13:15, trình lô 201, Spending Approver duyệt 13:29. Giá Jira 212.000 VND. Lô có thêm một dòng QA 10.000 VND. IT cấp từ kho lúc 14:04, tải bằng chứng và hoàn tất 14:05. Đọc lại lịch sử có đủ năm sự kiện, yêu cầu `COMPLETED`.
2. Employee thấy quyền, xin gia hạn một tháng 201, rút 200. Lúc 17:50 gửi hoàn trả 201. IT nhận đúng tác vụ trả Jira của E1, ghi bằng chứng và hoàn tất 200. Employee mở thông báo, đánh dấu đã đọc 200, theo liên kết tới yêu cầu `COMPLETED`. Mã quyền trên yêu cầu hoàn trả trùng với quyền trong danh sách. Quyền cấp và trả cùng ngày có `validUntil=2027-01-02` theo [quy tắc thu hồi](../../../docs/Figma%20UI-UX/API-Integration/flows/revocation.md). Không tự tính ngày ở FE.
3. Manager đề xuất gói QA cho ENG 201. IT đối chiếu cùng mã và chấp nhận 200. Manager và IT đều thấy gói trong danh sách của phòng. Sau đó E1 chọn gói này và GitHub Team trên [một phiếu nhiều phần mềm](../../../docs/Figma%20UI-UX/API-Integration/flows/request-tickets.md). Hai lần xem trước 200, gửi phiếu 201. BE phát hiện GitHub và Jira cùng nhóm chức năng. Manager xác nhận riêng lý do tiếp tục, cả hai mục được duyệt 200. Lô 110.000 VND gồm đúng hai mã yêu cầu.
4. Người duyệt từ chối dòng QA 10.000 VND, giao diện chuyển đến dòng GitHub 100.000 VND. Lần duyệt đầu bị chặn 422 `POLICY.CROSS_CHECK_UNCONFIRMED`. Sau khi xem, ghi lý do và xác nhận, BE trả 200. IT cấp GitHub từ kho 201, hoàn tất 200. Employee tải lại đúng mã phiếu thấy `DONE` với hai kết quả `REJECTED` và `COMPLETED`. GitHub hiện trong danh sách quyền, dự kiến hết ngày 31/01. Không có giao dịch mua ngoài hệ thống.
5. Manager thử nhóm Jira. Một người đã có quyền khiến nút xác nhận bị khóa. Thay bằng người hợp lệ, kiểm tra 200, gửi 201, trình đúng một yêu cầu 424.000 VND trong lô riêng 201. Người duyệt từ chối từng thành viên 200. Manager mở lại đúng mã thấy `REJECTED` và hai dòng `SPEND_REJECTED`.

### Bổ sung và gửi lại

- Trưởng phòng ENG tự xin hai gói QA và Canva, tổng 635.000 VND. GitHub đã có quyền nên không gửi được, thay bằng Canva thì cả hai dòng qua kiểm tra. Gửi 201. Cả hai dòng `ONE_STEP` vào thẳng hàng duyệt chi. Người duyệt chi chọn riêng dòng QA và trả về 200. Trưởng phòng bổ sung ghi chú rồi gửi lại 200. Người duyệt thấy đúng ghi chú, chọn cả hai và từ chối 200. Cùng mã phiếu và hai mã yêu cầu trên màn hai vai. Trạng thái cuối `DONE`, cả hai dòng `REJECTED`. Không cấp quyền hay ghi thực chi.
- E1 gửi yêu cầu riêng 10.000 VND 201. Manager trả về 200. E1 bổ sung ghi chú và gửi lại 200, Manager đọc thấy đúng nội dung. E1 rút 200. Cùng mã yêu cầu, trạng thái cuối `WITHDRAWN`. Ca này đi qua duyệt nhu cầu. Trong ma trận, `accessRequestResubmit` của Employee chỉ được tính sau khi chính E1 gửi lại.
- Trên một phiếu E1 khác, đã chọn duyệt, xem lại rồi hủy. Chọn trả về, nhập lý do rồi hủy. Cuối cùng chọn từ chối và xác nhận 200. E1 đọc lại đúng mã yêu cầu `REJECTED`.

- Manager chọn quyền GitHub Team của E1 từ trang 2, kiểm tra đúng mã quyền rồi gửi yêu cầu hoàn trả 201. IT nhận đúng tác vụ, tải bằng chứng và hoàn tất 200. Manager tải lại cùng mã thấy `HEAD_CONFIRMATION / COMPLETED`. Lúc 22:49 E1 thấy cả GitHub và Jira còn hiệu lực tới 02/01. Đây là nhánh do trưởng phòng thực hiện, riêng với nhánh E1 tự trả Jira.

### Thêm phần mềm nội bộ và cấp cho E5

- IT tạo ứng dụng QA nội bộ cùng gói Cơ bản, rồi thêm gói Nâng cao. Cả hai trả 201, cùng mã ứng dụng. IT thêm gợi ý gói Cơ bản cho ENG 200. E5 thấy đúng mã gói qua danh sách của phòng. Sau khi E5 gửi, IT bỏ gợi ý 200 và đối chiếu đủ bảy mã mục ban đầu. Ứng dụng và hai gói QA còn trên dev.
- E5 xem trước 200, gửi 201 lúc 22:04. Manager mở đúng mã và duyệt nhu cầu 200. Gói K5 không qua duyệt chi. Gmail trên hồ sơ bị từ chối 422 `PROVISIONING.PERSONAL_ACCOUNT` đúng [quy định email cấp quyền](../../../docs/Figma%20UI-UX/API-Integration/reference/provisioning-and-saas-issues.md#provisioningtaskgrant). IT nhập địa chỉ thử nghiệm thuộc tên miền công ty demo, cấp 201 và hoàn tất kèm tệp 200. E5 thấy một quyền `ACTIVE`, cùng mã với tác vụ, yêu cầu `COMPLETED`. Không tạo giao dịch mua. Email đăng nhập không đổi.

- Kiểm tra lại ngày 02/01 trên tài khoản E1. Danh sách quyền đang sử dụng trả về 0 quyền sau khi hai yêu cầu hoàn trả có hiệu lực.

## MF-2 · Nghỉ việc

- [Đợt gốc](2027-01-01-six-role-api-audit.md) đã xem trước 200 và ghi nghỉ ngay 201 cho QA-270101-V1-E2. IT mở lại E2, không còn quyền cần thu hồi. Ghi khóa tài khoản 200, ghi khóa hộp thư 200, tải lại xác nhận `LEFT`, `closed=true`, có cả hai bằng chứng và còn 0 quyền.
- NV-ENG6 là ca đã nghỉ có sẵn hai quyền. IT ghi khóa tài khoản 200 và mở hai tác vụ 200. Google Workspace Business Standard thuộc K2, đã nhận và hoàn tất xóa tài khoản mô phỏng. Đọc lại còn một quyền. ChatGPT Plus thuộc K1, đã ghi hủy gia hạn, mốc trả trước giả lập 31/01, cắt truy cập 01/01 và điền sáu bước theo thời gian. BE tự ghi khóa hộp thư, còn 0 quyền, hồ sơ đóng 17:50. Tải lại bản FE mới không còn nút mở thu hồi trên cả hai hồ sơ.
- Đã mở hàng đợi thu hồi máy. Chưa ghi trả một máy vật lý. Quy trình này độc lập với điều kiện đóng hồ sơ nghỉ việc.

### Nhập hồ sơ chưa xếp phòng và ghi nghỉ ngay

- Super Admin nhập CSV gồm E6 và một dòng sai mã, nhận đúng một dòng hợp lệ và một lỗi. Làm mới bản xem trước 200, phiên bản 2, hủy 200. Tải lại CSV chỉ chứa E6, xem trước 201, xác nhận 200. Đọc lại danh bạ có một E6, chưa xếp phòng, chưa có tài khoản.
- Xem trước nghỉ ngay 200, ghi 201. Hồ sơ E6 chuyển `LEFT`, còn hai điều kiện khóa tài khoản và hộp thư. Trước khi sửa, IT xem được hồ sơ nhưng chưa được phân công, API bằng chứng trả 404. Super Admin không thấy việc để chỉ định do FE chỉ truy vấn `HANDING_OVER`. Đã đổi sang lọc theo mã nhân viên, loại hồ sơ đã đóng hoặc hủy. Nút tải lại cập nhật cả quyền xử lý. FE chỉ gọi API bằng chứng sau khi kiểm tra quyền.

- Sau khi sửa, trước phân công không có lần gọi bằng chứng vượt quyền. Super Admin chọn đúng mã hồ sơ E6 và phân công IT 201. IT bấm “Tải lại”, thấy nút ghi nhận được bật và bằng chứng trả 200. Khóa tài khoản 200, còn một điều kiện. Ghi khóa hộp thư 200, còn 0 điều kiện, 0 quyền, bốn mục đều `DONE`. Lúc 22:24, `closed=false` đúng với [quy tắc đợi lượt quét mốc chặn mỗi giờ](../../../docs/Figma%20UI-UX/API-Integration/reference/personnel-offboarding-notices.md).
- Tải lại tệp thử có lỗi, chọn “Xác nhận nhập” rồi “Quay lại”, sau đó chọn “Hủy lần nhập”. Tệp bị hủy 200. Không tạo trùng E6. Mở lại cả hai bản đã hủy và đã hoàn tất. Tiêu đề không còn hiện biến đếm, thống kê bản hoàn tất là một nhân viên, không lỗi.

- Đọc lại ngày 02/01, E6 đã tự đóng lúc 23:06:20 ngày 01/01 theo giờ Việt Nam, `closedBySystem=true`, không còn quyền nào.

## MF-3 · Chuyển phòng

- Super Admin xem trước và chuyển NV-ENG5 từ ENG sang DES có hiệu lực 01/01. Một quyền cũ GitHub Team, không có yêu cầu đang chờ. Xem trước 200, ghi 201 `EFFECTIVE / REVOKING`. IT hai phòng mở đúng mã thấy quyền `HELD` nhưng chưa có tác vụ. IT phòng cũ không có quyền tạo lại. IT phòng mới tạo lại 200, mở liên kết, nhận và hoàn tất 200 với tệp QA. Super Admin xem lịch sử, IT hai phòng đọc lại cùng mã `CLOSED`, quyền cũ `ENDED`, mã quyền khớp tác vụ đã hoàn tất. Tài khoản NV-ENG5 bị khóa theo bộ demo nên bước xem ở Employee được kiểm riêng trên NV-ITO1.
- NV-ITO1 từ ITO sang ENG có một quyền cũ Canva. IT nhận, thu hồi 200, hồ sơ đóng và Employee tải lại còn 0 quyền cũ. Chưa thử xin lại phần mềm ở phòng mới trên chính NV-ENG5.
- E4 chuyển ngay ngày bắt đầu kỳ bị chặn 422. Đặt ngày 03/01 được 201, đổi sang 04/01 được 200, hủy 200. E4 vẫn ở ENG. Tạo E5 201 với ngày vào làm 20/12/2026, nhưng ngày bắt đầu xếp phòng là 01/01 nên yêu cầu chuyển ngay bị chặn đúng điều kiện. E5 vẫn ở ENG. Giữ lịch E3 ngày 02/01.

- Đã lên lịch E5 từ ENG sang DES ngày 02/01 sau khi cấp K5. Xem trước 200 có một quyền phải thu hồi, ghi 201 lúc 22:08, trạng thái `PENDING`. FE từng hiện ngày bắt đầu ở tương lai kèm “Hiện tại”. Đã sửa theo ngày của tổ chức.

- Ngày 02/01, IT phòng mới đã có tác vụ thu hồi tự động cho E5. Mã quyền trong tác vụ trùng quyền K5 cần thu hồi. IT nhận việc 200, tải bằng chứng 201/200 và hoàn tất 200. IT phòng cũ và Super Admin đọc lại cùng hồ sơ `CLOSED`, quyền cũ `ENDED`. Nhân viên thấy đúng mã điều chuyển, tải lại danh sách còn 0 quyền. E3 cũng đã `CLOSED`. Kết quả này tách riêng với nhánh chuyển ngay NV-ENG5.

## MF-4 · Ngân sách năm

### Kỳ 2027 có sẵn

| Trung tâm |     Cơ sở (VND) | Dự phòng (VND) | Đã ban hành (VND) |
| --------- | --------------: | -------------: | ----------------: |
| ENG       |      91.041.000 |      6.372.870 |        97.413.870 |
| DES       |      54.464.000 |      5.446.400 |        59.910.400 |
| FIN       |      48.788.000 |      4.878.800 |        53.666.800 |
| ITO       |      60.100.000 |      6.010.000 |        66.110.000 |
| **Tổng**  | **254.393.000** | **22.708.070** |   **277.101.070** |

- ENG đã ban hành riêng bằng OTP ở đợt đầu. DES có BM-12 chờ duyệt. FIN dùng bản nháp có sẵn, tải BM-12, đính kèm, kiểm tra 200 khớp số tiền và gửi 200. ITO bị trả về vì thiếu dự phòng. Finance sửa dự phòng theo yêu cầu 10%, ghi giải trình, cập nhật BM-12 và gửi lại 200. Cảnh báo dòng Finance thêm phù hợp hồ sơ lập từ số nền.
- Người duyệt chi duyệt từng phòng DES, FIN, ITO 200. Finance chọn đúng ba phiên bản 1 trị giá **179.687.200 VND**. Mã cũ bị từ chối 422, mã mới được chấp nhận 200, không có cảnh báo ban hành. Tải lại gói ngân sách năm 2027 xác nhận đủ 4/4 phiên bản `APPROVED`. Trần 342.000.000 VND, dự phòng kho 27.000.000 VND, còn chưa phân bổ 37.898.930 VND, vượt trần 0. Manager ENG đọc lại 97.413.870 VND.
- Hóa đơn W9-INV-12 đã ghi thực chi 800.000 VND tháng 12/2026. Giữ email mới của Finance và E4 không có email công việc theo yêu cầu. Không lưu mật khẩu hoặc OTP.

### Trả lại hóa đơn cần đối chiếu

IT mở tác vụ GitHub Team tháng 10/2026, tải ảnh ghi rõ mô phỏng, kiểm tra tám suất trị giá 800.000 VND. BE đánh dấu `PRICE_QUANTITY_EXCEPTION`. Nộp hóa đơn QA-270101-V3-GH-10 trả 201. Finance mở cùng mã, đối chiếu và trả lại 201. IT tải lại thấy `RETURNED`, đúng lý do và nút nộp lại. Không ký, không ghi thực chi. Hóa đơn QA được giữ ở trạng thái trả lại để phân biệt với hóa đơn W9-INV-12 đã ký.

### Đề nghị điều chỉnh trong năm

Trưởng phòng ENG đề nghị chuyển phần dư 10.000 VND cho DES, trả 201. Finance thấy đúng mã và từ chối 200. Trưởng phòng đọc lại lý do. Trạng thái `DECLINED`, không có mã giao dịch. Đọc lại gói 2027 cho thấy cả bốn số đã ban hành không đổi. Ca từ chối này độc lập với giao dịch thử dưới đây.

Ngày 02/01, Finance tạo giao dịch mới, chuyển trực tiếp 10.000 VND từ ENG sang DES năm 2027. Gửi mã 201, xác nhận 201. Finance và Người duyệt chi đọc cùng mã `APPROVED`. Trưởng phòng ENG thấy ngân sách hiệu lực từ 97.413.870 xuống 97.403.870 VND. Bảng hiện tại của Người duyệt chi cho thấy DES từ 59.910.400 lên 59.920.400 VND. FIN và ITO không đổi. Tổng 277.101.070 VND. Giao dịch còn hiệu lực trên dev.

### Rà soát quý III/2026

Finance chốt quý III/2026 trả 201. Bốn dòng đều dưới mức dự kiến. Trưởng phòng ENG, DES và FIN đăng nhập bằng ba tài khoản riêng, từng người chỉ thấy dòng của phòng mình trong kỳ. Cả ba gửi giải trình QA, khai không có nhu cầu bổ sung, mỗi lần trả 200. Finance đọc lại ba dòng `EXPLAINED` và một dòng ITO `NO_HEAD`. Sau khi gửi mã 201 và ký biên bản 200, cả bốn tài khoản cùng thấy `SIGNED`, cùng mã kỳ, số cơ sở và dự kiến cuối năm của bốn phòng không đổi. Ba màn trưởng phòng không còn nút cập nhật giải trình. Đây là biên bản rà soát, không ghi thực chi.

### Kỳ 2028 và vòng đời trung tâm chi phí

- Khi bản nháp 2028 chưa mở, Super Admin tạo phòng bị từ chối 409 `DEPARTMENT.OUTSIDE_BUDGET_PERIOD` đúng [điều kiện tạo phòng](../../../docs/Figma%20UI-UX/API-Integration/reference/organization.md#departmentcreate). Hai hạn cũ đều là 30/12/2026. Đã cập nhật hạn nộp thành 30/11/2027 và hạn duyệt thành 20/12/2027. Giữ trần 1.000.000.000 VND và dự phòng kho 90.000.000 VND.
- Tải bản BM-13 cũ về trước khi gỡ. Cả hai số tiền trên mẫu cũ lớn hơn số trong kỳ 1 VND. Thử đính thêm nhận 409 `BUDGET_ATTACHMENT.LIMIT_REACHED`. Gỡ đúng BM-13 lệch số, đính mẫu đã điền lại, kiểm tra 200 không còn cảnh báo. Không thay BM-12. Mở kỳ 201. **Kỳ 2028 còn mở trên dev và không quay lại bản nháp.**
- Super Admin lưu lại cùng phòng QA270102 được 201, hiệu lực từ 01/01/2028. Màn Finance chọn năm 2028 nhưng hộp thêm vẫn báo năm 2027 đã đủ trung tâm. Bảng số liệu nền 2028 trả đúng phòng mới với `costCenterId=null`. Nguyên nhân là hook chọn phòng lấy năm của máy thay vì bộ lọc trên màn.
- Đã truyền năm đang chọn cho cả cảnh báo và hộp thêm. Sau sửa, năm 2027 không có phòng QA, nhập năm dở thì nút thêm bị khóa. Năm 2028 có đúng một phòng cần thêm. Tạo CC-QA270102 trả 201, số liệu nền trả đúng mã liên kết. Đổi tên 200, ngừng sử dụng trung tâm 200. Phòng xuất hiện lại trong cảnh báo thiếu trung tâm. Super Admin ngừng đúng phòng trống 200. Phòng và trung tâm thử đều `INACTIVE`, lịch sử vẫn còn. Tải lại số liệu nền 2028 chỉ còn ENG, DES, FIN và ITO.

### Kỳ QA 2029 tạo từ đầu

- Finance tạo 201 với trần 500.000.000 VND, dự phòng kho 20.000.000 VND. Tải BM-13, điền và đính kèm, kiểm tra 200, mở kỳ 201.
- Manager ENG nộp BM-10 gồm Figma 27.000.000 VND và Jira 12.720.000 VND. Finance trả lại yêu cầu giải trình 200. Manager bổ sung lý do, kiểm tra tệp 200 và nộp lại 201.
- Finance tạo phiên bản 1 từ đề xuất 201. BM-12 có thêm ba cam kết chuyển năm 2.313.000 VND. Đã ghi lý do, cập nhật cơ sở thành 42.033.000 VND 200 và tải BM-12 lên 201/200. Bản nháp chưa làm phát sinh ngân sách hiệu lực.
- Kiểm tra lúc 20:27, 21:15 và 21:17 ngày 01/01. Kỳ còn `OPEN`, cả bốn phòng nhận `BEFORE_DEADLINE` khi xét lập từ số nền. FE chưa cho gửi duyệt. Theo [hợp đồng gửi BM-12](../../../docs/Figma%20UI-UX/API-Integration/reference/budgets.md#budgetversionsend), sau ngày 01/01/2027 mới có thể gửi. Hạn quyết định 15/01/2027.

- Ngày 02/01, kỳ đã khóa (`LOCKED`). Finance kiểm tra BM-12 và gửi ENG thành công. Ba phòng chưa nộp được phép lập từ số liệu nền. Cả ba bản tạo bằng `BASELINE` trả 201, khởi tạo ở 0 VND. Finance nhập chi phí 12 tháng theo bảng suất hiện có và chọn dự phòng 10% cho kịch bản QA.
- Thử với DES, mẫu không có dòng chi phí. Nhập riêng ô tổng vẫn trả `BASE_MISMATCH` vì hệ thống cộng từng dòng. FE chặn đúng, hai tệp sai đã được gỡ. Đã bổ sung các dòng phần mềm theo số suất, đơn giá tháng, số tháng và lý do. BE cảnh báo `FINANCE_ADDED_LINE` nhưng cho gửi. Cả bốn phiên bản đều qua kiểm tra và gửi 200.

- Người duyệt chi mở từng phiên bản, đối chiếu mã và số tiền, xác nhận bảng kiểm và duyệt 200 cả bốn. Finance đọc lại đủ bốn bản `APPROVED_AWAITING_ISSUE`, gửi một yêu cầu OTP 201 và ban hành 200 lúc 13:23 ngày 02/01. Không có cảnh báo. Mã của từng bản khớp từ khi gửi đến sau ban hành. Cả bốn đã `APPROVED`. Trưởng phòng ENG chọn năm 2029 và đọc lại `ACTIVE`, ngân sách hiệu lực 42.033.000 VND.

| Phòng    | Nguồn lập bản 1               |     Cơ sở (VND) | Dự phòng (VND) | Đã ban hành (VND) |
| -------- | ----------------------------- | --------------: | -------------: | ----------------: |
| ENG      | Đề xuất và cam kết chuyển năm |      42.033.000 |              0 |        42.033.000 |
| DES      | 6 dòng số liệu nền            |      40.968.000 |      4.096.800 |        45.064.800 |
| FIN      | 5 dòng số liệu nền            |      44.352.000 |      4.435.200 |        48.787.200 |
| ITO      | 6 dòng số liệu nền            |      43.380.000 |      4.338.000 |        47.718.000 |
| **Tổng** |                               | **170.733.000** | **12.870.000** |   **183.603.000** |

Trừ thêm 20.000.000 VND dự phòng kho, còn 296.397.000 VND chưa phân bổ. Không vượt trần.

## MF-5 · Thu hồi suất không sử dụng

- NV-ENG5 có khuyến nghị G3 Jira, 112 ngày chưa ghi nhận sử dụng. Trên ca đầu Manager chọn “Có cho tất cả” và thu hồi. IT nhận đúng mã tác vụ và hoàn tất. Đã xác nhận `CLOSED / ACCEPTED`. Cần phân biệt ca mô phỏng này với ca chọn “Không” bên dưới.
- IT bấm chạy quét, BE trả 201. Cả hai lượt `G1_G2` và `G3_G4` hoàn tất, không lỗi. Lượt đầu cập nhật 2 và bỏ qua 6, lượt sau bỏ qua 48. Không tạo mới khuyến nghị. Đã mở lịch sử quét.
- Theo [kịch bản A và B của BE](../../../docs/Figma%20UI-UX/API-Integration/demo/mf5-guide.md), IT chọn đúng hai khuyến nghị MONITOR có sẵn cho NV-ENGH, Jira 35 ngày và Microsoft 365 46 ngày. Trả lời bảng kiểm 5.3 và gửi 201. Manager thấy đúng hai mã `AWAITING_DECISION`. Trên Jira, trả lời “Không” ở bước 5.4, chỉ còn lựa chọn thu hồi. Quyết định trả 201. IT nhận đúng mã tác vụ, tải bằng chứng và hoàn tất 200. Đọc lại `CLOSED / ACCEPTED`. Trên Microsoft 365, chọn giữ 201, đọc lại `CLOSED / KEPT`, không tạo tác vụ. Hàng chờ Manager trống.
- Các câu trả lời và lý do trong bảng kiểm là kịch bản mô phỏng. Không có xác minh độc lập ở nhà cung cấp. 212.000 VND/tháng cho Jira là ước tính. Chưa xác nhận mức giảm hóa đơn, biến động kho chỉ do ca này hoặc nhánh miễn trừ.

- Đọc lại hai khuyến nghị G2 của NV-ENG6 cho Google Workspace và ChatGPT sau MF-2. Cả hai đều `CLOSED / SEAT_ENDED`. Việc đóng khuyến nghị đi kèm thu hồi khi nghỉ việc.

### Kiểm tra đầu vào và ngưỡng quét

- Super Admin đặt hai mốc trùng nhau, FE khóa nút lưu. Ứng dụng nội bộ bị từ chối 422 `GHOST_SEAT.APPLICATION_INTERNAL`. Đặt ngưỡng 29/60/90 cho ứng dụng sử dụng QA trả 200, đổi mốc đầu về 28 trả 200. Chọn dùng ngưỡng chung 200, danh sách trở lại trống. Không thay đổi tham số toàn tổ chức.
- IT nhập báo cáo danh sách tài khoản cho ứng dụng QA ngày 01/01, một dòng chưa khớp. Tải lên 201, xác nhận 200. Liên kết chính dòng đó với E5 200, trạng thái `RESOLVED`, đã kiểm tra mã nhân viên và gỡ liên kết 200. Nhập lại dòng gốc E1 của cùng ngày, cùng nguồn 201/200, `COMPLETED`, khớp 1/1. Dữ liệu ngày được thay thế, lịch sử còn cả hai lần nhập. Nguồn này chỉ xác nhận sự hiện diện, không đủ kết luận không hoạt động.
- Đã mở từng thuê bao trong danh sách điều chỉnh. ChatGPT, Claude, Google Workspace, Jira và Microsoft 365 có mốc 04/01, Canva và GitHub có mốc 20/01. Figma trả 409 `SUBSCRIPTION_RENEWAL.NOT_RENEWABLE`. Chưa thể ghi kết quả gia hạn ngày 01/01.

### Kiểm tra lại bằng nguồn mới ngày 02/01

- Lượt quét đầu ngày bỏ qua 17 suất do báo cáo quá cũ. IT kiểm tra GitHub của NV-ENGH, có quyền sử dụng và chỉ có dữ liệu 9/30 ngày. Nguồn danh sách thành viên không cho biết ngày hoạt động cuối.
- Tạo nguồn GitHub QA với cột email và ngày hoạt động gần nhất 201. Nhập một dòng mô phỏng từ 12/11/2026 đến 02/01/2027, tải 201, xác nhận 200. Khớp 1/1, không ghi đè ngày cũ. Lượt quét không sinh khuyến nghị, hai suất GitHub chuyển từ `STALE_SOURCE` sang `COVERAGE`.
- Nhập báo cáo QA dài hơn từ 10/07/2026 đến 02/01/2027, khớp 1/1. Quét lúc 13:27, cả hai bộ quy tắc đều `COMPLETED`, 0 lỗi. Nhóm G3/G4 tạo hai khuyến nghị mới. NV-ENGH có 124 ngày được theo dõi, lần cuối hoạt động ngày 14/11, 49 ngày không hoạt động. IT mở bằng chứng, trả lời bảng kiểm 5.3 và gửi sớm 201. Trưởng phòng nhận đúng mã ở `AWAITING_DECISION`, hạn 08/01.
- Khuyến nghị mới còn lại cho NV-ITA1 đang `WAITING_FOR_HEAD`. Tệp thử chỉ có NV-ENGH, không có dòng NV-ITA1. Hệ thống đã tính 124 ngày không dùng cho NV-ITA1. Cần đối chiếu cách xét người vắng mặt trong báo cáo `LAST_ACTIVITY` khai báo có bằng chứng cả hai chiều. Không dùng dữ liệu giả lập để kết luận về người thật.

- Trưởng phòng trả lời “Không” ở bước 5.4. FE chỉ cho thu hồi. Ghi quyết định 201, hàng chờ còn 0. IT mở đúng tác vụ ở trang 2, nhận 200, đính PDF mô phỏng 201/200 và xác nhận thu hồi 200. Đọc lại cùng mã khuyến nghị `CLOSED / ACCEPTED` và tác vụ `COMPLETED`. Trưởng phòng mở “Phần mềm của tôi”, GitHub không còn trong quyền hiện tại. Ở “Quyền đã kết thúc”, cùng mã quyền K2 có trạng thái `ENDED` ngày 02/01/2027.
- Đã thử nhánh miễn trừ đến bước kiểm tra ngày, chưa ghi quyết định miễn trừ. Cùng một khuyến nghị không thể vừa miễn trừ vừa thu hồi.

## Điểm gửi BE và vận hành

1. **Điều chuyển NV-ENG5.** Sau khi ghi hiệu lực, hai vai IT đều thấy `oldRights[0].revocation=null`. Tạo lại thủ công thành công. Đề nghị đối chiếu nhật ký tác vụ tự động trước khi kết luận do lỗi hay độ trễ. Một lần tải tệp bị gián đoạn trước khi hoàn tất, đã thử lại thành công. Cần kiểm tra dọn tệp dở.
2. **Thông báo hoàn trả Jira.** Nội dung báo quyền không còn hiệu lực ngay, trong khi danh sách trả `ACTIVE` đến ngày hôm sau đúng quy tắc. Cần đồng bộ lời thông báo với ngày kết thúc thực.
3. **Bảng kiểm MF-5.** Chính sách 5.3 nhắc ghi chú cho trưởng phòng đọc, giao diện và hướng dẫn lại mô tả ghi chú nội bộ. Một số câu do BE cung cấp dùng từ “seat”, mã kỹ thuật hoặc dấu định dạng. Cần thống nhất phạm vi xem và cách diễn đạt. FE giữ nguyên nội dung chính sách đã ban hành.
4. **Kết nối.** Đã gặp lỗi chờ kết nối trước HTTPS và lỗi tải tệp. Phiên sau phục hồi bằng cách dùng lại kết nối. Không xác định được lỗi hạ tầng chỉ từ dấu hiệu này. Các điểm cần đối chiếu khác nằm trong [ghi chú đợt đầu](2027-01-01-six-role-live-acceptance.md#ghi-chú-gửi-be-và-vận-hành).

5. **Thời gian xét duyệt một bước.** Ngay khi gửi phiếu QA và Canva, `routingMode=ONE_STEP` và cả hai dòng chờ duyệt chi. [API thời gian](../../../docs/Figma%20UI-UX/API-Integration/reference/access-requests.md#accessrequesttimingsget) trả `segments.NEED.startedAt` trùng `SPEND_DECISION.startedAt`, cả hai chưa kết thúc. Theo hướng dẫn, bước không có trên luồng phải là `null`. Đề nghị BE kiểm tra cả phép tính KPI. FE dùng luồng thực để hiển thị, không sửa số thời gian BE trả.

6. **Rà soát GitHub.** Đề nghị kiểm tra phạm vi xét các tài khoản vắng mặt trong tệp ngày hoạt động gần nhất. Dữ liệu thử có một dòng nhưng tạo hai khuyến nghị như mô tả ở MF-5.
7. **Bàn giao ứng dụng và thuê bao.** FE đang tắt truy vấn tra cứu cho Super Admin. Cần thống nhất API tra cứu có phân quyền giữa hai phía để mở hai thao tác này.
8. **Cấp theo vai.** Ngày kết thúc dự kiến đã nhập ở FE. Kết quả danh sách không trả trường ngày dự kiến, `validUntil` còn trống. Chưa xác nhận có tạo việc hết hạn vào ngày dự kiến. Hai trường có ý nghĩa khác nhau.

## Kiểm tra bổ sung trên sáu vai

| Vai               | Đã kiểm tra trên dev                                                                                                                                                                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Employee          | Đổi số điện thoại và xóa, tải ảnh QA và gỡ, cả bốn lần trả 200. Đọc lại số điện thoại và ảnh đều trống như ban đầu.                                                                                                                                                                                    |
| Manager           | Đã thử cả vai trò quản lý và không gian cá nhân, trả về, gửi lại, đề nghị điều chỉnh và nhận phản hồi.                                                                                                                                                                                                 |
| IT Admin          | Mở “Công việc theo phòng ban”, xem hai cảnh báo, danh sách 10 nhân viên ENG và hàng chờ phân công trống. Mở yêu cầu dừng thu thập, 0 dòng. Mở danh sách công cụ AI được phép, 3 dòng. Không phát hành thay đổi cấu hình thu thập.                                                                      |
| Finance           | Thử thêm trung tâm chi phí khi cả bốn phòng đã có trung tâm. Không cho thêm. Kiểm tra danh sách quý trống. Thử sao chép ID thật của DES với clipboard giả lập trên Edge, cả thành công và bị từ chối. Khi bị từ chối có thể chọn ID thủ công. Biểu mẫu Manager nhận ID này, đã hủy thử nghiệm thứ hai. |
| Spending Approver | Cả 17 mục trong bảng hướng dẫn đều có ít nhất một 2xx. Chưa chứng minh mọi tổ hợp lựa chọn, dữ liệu và lỗi.                                                                                                                                                                                            |
| Super Admin       | Thay mô tả phòng ITO bằng cách thêm dấu QA, lưu 200 rồi khôi phục 200. Đọc lại mô tả ban đầu, cùng IT phụ trách và vẫn chưa có trưởng phòng. Menu ở đây có cả chỉnh sửa và ngừng hoạt động.                                                                                                            |

- Finance khai báo thuế cho nhà cung cấp QA. Đọc lại đúng mã nhà cung cấp, trạng thái `DECLARED`, nhóm T2, thuế suất 0%. Đây là dữ liệu thử còn trên dev.

### Kết quả bổ sung ngày 02/01

| Vai trò                         | Thao tác và kết quả đọc lại                                                                                                                                                                                                                                                                                                         |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IT phòng DES                    | Ghi kết quả `REASSIGN` cho việc kho Canva tháng 11/2026, trả 200. Sau khi tải lại, lọc “Đã hoàn tất” có đúng mã việc `DONE`. Đây là quyết định phân bổ lại, chưa cấp suất cho người khác.                                                                                                                                           |
| IT phòng ENG và Người duyệt chi | IT cấp quyền GitHub Team theo vai cho NV-CEO từ kho 201. Danh sách trả đúng mã quyền. Ngày kết thúc dự kiến nhập 03/01/2027, `validUntil` trong phản hồi còn trống. Quyền vẫn tồn tại trên dev.                                                                                                                                     |
| Super Admin và IT               | ITO thiếu IT khả dụng. Chỉ định NV-ITA1 làm thay 201, trạng thái `SUBSTITUTE`. Màn cấp quyền của IT có thêm ITO. Kết thúc chỉ định 201, lịch sử cùng mã `REMOVED`, phòng trở về `NONE`. Tải lại ở IT chỉ còn ENG.                                                                                                                   |
| IT quản lý lô                   | Mở lô Visio tồn kho ngày 12/11/2026, 3 bản quyền, 0 khóa. Nạp một khóa giả 201. Danh sách che khóa, chỉ hiện bốn ký tự cuối. Xác nhận xem 200 đúng khóa thử, bấm ẩn. FE chặn nhập trần bằng mức cũ. Đính bằng chứng và tăng từ 1 lên 2 thành công. Rút vĩnh viễn đúng khóa giả 200. Kho trở lại 0 khóa có thể cấp, nút xem bị khóa. |
| Super Admin                     | Bàn giao không gian làm việc Anthropic và lô Visio nêu trên từ NV-ITA1 sang NV-ITA2. Kiểm tra người nhận, chuyển cả hai về NV-ITA1 và đọc lại đúng mã. Cả bốn lượt trả 200.                                                                                                                                                         |
| Finance                         | Đóng sai lệch W10-HIST-GITHUB-202611 trả 201. Cùng thuê bao có đơn giá gốc 4 USD và đơn giá tháng 100.000 VND. 8 suất khớp 800.000 VND. Đọc lại `CLOSED / EXPLAINED`, chênh 0 VND, không có nút đóng lần hai. Không ghi thêm thực chi.                                                                                              |
| Finance                         | Yêu cầu GitHub của E1 đã kết thúc. Hệ thống trả 96.774 VND sau khi thu hồi. Trong kịch bản thử, không còn hóa đơn riêng cho suất từ kho. Finance giải phóng 3.226 VND còn giữ, trả 200. Đọc lại `RELEASED`, đã giải phóng 100.000 VND, còn giữ 0 VND. Lịch sử có đủ hai dòng.                                                       |
| Manager DES                     | Đúng ca W8-R18, lần trình trước cần dự phòng 100.000 VND, trần 112.536 VND. Bảng kiểm 1.6, lý do và xác nhận 200. Kết quả kiểm lại `WITHIN_BASE`, `confirmationKept=false`, `SPEND_STEP_OPENED`. Yêu cầu rời hàng chờ của trưởng phòng và vào đúng hàng duyệt chi. Không kết luận đã chi dự phòng.                                  |
| Finance                         | Chặn mức phí giao dịch thẻ 501 điểm cơ bản. Đổi từ 0 sang 1 và khôi phục về 0 đều trả 200. Mở lịch sử và đọc lại `isDefault=true`.                                                                                                                                                                                                  |
| Super Admin                     | POL-MF5 ban đầu chưa có nháp. Sao từ bản hiện hành, sửa tiêu đề thử và lưu 200. Nút xác nhận ban hành bị khóa khi chưa đủ dữ liệu. Hủy hộp ban hành rồi xóa đúng bản nháp QA 200. Đọc lại `hasDraft=false`, bản 1 còn nguyên.                                                                                                       |

### Vòng đời tài khoản QA E5

- Super Admin ghi nghỉ dài hạn từ 31/12 đến 07/01, đổi mốc dự kiến thành 06/01, xác nhận trở lại sớm 01/01. Mã hồ sơ khớp, trạng thái chuyển từ `ON_LONG_LEAVE` sang `ENDED` và nhân viên về `WORKING`.
- E4 không có email, FE báo thiếu và liên kết đúng hồ sơ. E5 được cập nhật email thử nghiệm thứ hai, mời vai trò Nhân viên 201, gửi thư `SENT`. Người dùng tự kích hoạt. Super Admin đọc lại `ACTIVATED`. Không tính lần kích hoạt ngoài trình duyệt kiểm thử vào ma trận.
- E5 đăng nhập 200, tải chính sách POL-GEN v1 ở dạng Markdown, HTML và PDF, xác nhận 201, không còn chính sách chờ. Đổi mật khẩu hai lần đều trả 200 và kết thúc phiên. Đã khôi phục mật khẩu chung. Khóa 200, phiên cũ mất hiệu lực, đăng nhập mới trả 401. Mở khóa 200 và đăng nhập lại thành công.
- Chuyển E5 sang Quản lý 200, kiểm tra chặn đường dẫn Nhân viên, trả về vai trò Nhân viên 200. Đã mở thử trang Tài chính, màn 403 có tên vai trò tiếng Việt và không có thanh điều hướng. Hai liên kết về đúng trang tổng quan Nhân viên và đăng xuất 204 về đăng nhập. Gửi yêu cầu quên mật khẩu 202, chưa dùng liên kết trong thư. Đăng nhập lại thành công bằng mật khẩu đã khôi phục.

### Phạm vi xem tác vụ quá hạn

- [Danh sách quá hạn](../../../docs/Figma%20UI-UX/API-Integration/reference/licensing-seats.md#assignmentexpiryqueuelist) trả quyền toàn công ty. [Tác vụ](../../../docs/Figma%20UI-UX/API-Integration/reference/provisioning-and-saas-issues.md#provisioningtasklist) có phạm vi riêng. Trước khi sửa, mở cùng tác vụ của DES trả 404 với IT ENG, 200 với IT DES. Đây là hành vi đúng của BE.
- Sau khi sửa, hai tài khoản đều thấy 12 quyền. IT ENG thấy 7 nút. IT DES thấy 5 nút, trong đó 2 người chưa xếp phòng. Đã lần lượt mở cả 12 nút, mỗi lần đối chiếu mã tác vụ với quyền vừa chọn. Cả 12 đều khớp và trả 200. Không có dòng sẵn sàng tạo thu hồi mới để thử nút ghi ở hàng này.

## Giao diện và tiếng Việt

| Khu vực                 | Nguyên nhân và thay đổi                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IT Admin                | Bộ lọc sử dụng từng lấy mốc cố định 366 ngày. [Guide sử dụng](../../../docs/Figma%20UI-UX/API-Integration/reference/usage-ghost-seats.md) giới hạn một năm theo lịch, tính cả hai đầu. Cho chọn trọn năm 2027 hoặc 2028, chặn 01/01/2027–01/01/2028. Khi thiếu ngày kết thúc dùng ngày hiện tại ở Việt Nam.                                                               |
| Super Admin             | Thẻ nhân sự luôn bọc nút trong “Thao tác”. Nay hiện thẳng “Xem chi tiết” hoặc “Xem thông báo” khi chỉ có một lựa chọn. Với tham số chỉ đọc, hiện “Lịch sử”. Báo cáo KPI-2 có [giới hạn riêng](../../../docs/Figma%20UI-UX/API-Integration/reference/access-requests.md) là chênh lệch hai ngày tối đa 366 ngày nên giữ quy tắc này.                                       |
| Employee                | Chỉ còn hoàn trả thì mở thẳng biểu mẫu hoàn trả. Với nháp chỉ có thể xóa, hiện nút xóa. Hộp xác nhận và nút cuối ghi đúng hành động gửi hoặc xóa. Bỏ hướng dẫn trùng ở danh mục và biểu mẫu.                                                                                                                                                                              |
| Manager                 | Rút gọn câu ở danh mục, phân tích nhu cầu, trình lô, ngân sách và rà soát suất chưa sử dụng.                                                                                                                                                                                                                                                                              |
| IT Admin và Super Admin | Mẫu dự phòng nhắc gia hạn trước đây chứa điều kiện lập trình. Tách câu theo người nhận, ngày và số suất. Không thay thông báo đã có nội dung từ BE. Hộp thoại IT chỉ nhắc hoàn tất ở bước phù hợp.                                                                                                                                                                        |
| Finance                 | Tiêu đề cột tệp dùng chung ghi cứng BM-12 ngay cả khi tải BM-13. Đổi thành “Tên tệp”, rút gọn phần mô tả ngân sách và tổng quan.                                                                                                                                                                                                                                          |
| Spending Approver       | Bỏ mô tả trùng trên tổng quan, rút gọn hướng dẫn xem lô chi.                                                                                                                                                                                                                                                                                                              |
| Dùng chung              | Thống nhất cách gọi “suất” trong bản dịch tiếng Việt. Quét tự động khóa nội suy và lỗi mã hóa, sau đó rà theo ngữ cảnh các nhóm đã sửa. Chưa đọc và bấm từng trạng thái trên mọi màn.                                                                                                                                                                                     |
| Sau kiểm tra dev        | Ưu tiên ngày kết thúc quyền BE trả về, chỉ ghi “Dự kiến” khi dùng ngày dự kiến. Phiếu đã hoàn thành không còn báo đang xử lý. Ẩn nút mở thu hồi khi hồ sơ đã đóng hoặc không có quyền phù hợp. Sửa lời nhắc khi thiếu tác vụ, bỏ chỉ dẫn thừa ở lịch sử điều chuyển và ô người kế nhiệm. Chỉ hiện nút gửi khi chọn khuyến nghị. Sau khi gửi không hiện “Hủy” cạnh “Đóng”. |

- Bổ sung lối vào cho bốn chức năng IT đã có thành phần xử lý. “Quyền quá hạn” tách khỏi “Hạn thuê bao”. Nút xem tác vụ theo quyền đọc, nút tạo thu hồi theo phòng IT phụ trách. Tìm phòng theo tên hoặc mã, bỏ gợi ý nhập email nhân viên. Ẩn các tiêu đề lặp ngay dưới nút chọn.
- Phiếu một bước bỏ dòng chờ người duyệt nhu cầu và bỏ bước chờ trình lô. Đã xác minh trước và sau khi từ chối. Tám hộp thoại Manager bỏ câu hỏi chung chung. Nút chốt quyết định ghi đúng hành động, không viết hoa toàn câu.
- Finance sửa hướng dẫn chốt tháng thành chốt quý. [API danh sách trung tâm](../../../docs/Figma%20UI-UX/API-Integration/reference/organization.md#costcenterlist) chỉ dành cho Finance và Super Admin. Thêm nút “Sao chép ID trung tâm” ở chi tiết trung tâm đang hoạt động để Finance cung cấp đúng ID cho Manager khi đề nghị chuyển ngân sách.

- Hộp mời tạo tài khoản hiển thị email sẽ nhận thư. Hộp đổi vai trò trước đây chọn sẵn IT Admin. Nay phải chủ động chọn vai trò, không lưu được khi chưa chọn. Tên vai trò ở trang 403 chuyển sang tiếng Việt.
- Bỏ lời nhắc về thuê bao và chọn cách cấp trong hộp thêm gói chỉ có một lựa chọn K5. Bỏ nhắc giữ suất ở gói không dùng kho, ẩn phần nhà cung cấp và chia sẻ tài khoản của phần mềm nội bộ. Lý do chung chỉ hiện khi xin nhiều phần mềm. Ở màn nhập nhân sự, thay “Hủy / Lưu” bằng “Quay lại” cùng hành động cụ thể, phân biệt bản xem trước và kết quả cuối.

- Bỏ đoạn mô tả tự động dưới ô nhập Super Admin, trước đây ô bắt buộc vẫn hiện câu cho phép để trống. Kiểm tra form ngưỡng trên dev, ba ô ngày chỉ còn một hướng dẫn chung. Giữ thông báo lỗi và các quy định riêng.
- IT đổi “Ánh xạ” thành “Liên kết”, tên hành động ở nút xác nhận khớp với hộp thoại. Bỏ hướng dẫn lặp ở hóa đơn, rút gọn thông tin liên kết mua. Danh sách quyền Manager dùng “Loại quyền”. Chi tiết hoàn trả bỏ tiêu đề trùng và lời nhắc đang chờ IT sau khi đã hoàn tất. Hàng đợi IT hiển thị thời gian dễ đọc và phân biệt tác vụ đang làm với tác vụ đã kết thúc.
- Tab cũ sau khi build có thể gặp 404 tệp ngôn ngữ và hiện khóa dịch. Đã thử chặn một tệp JS ngôn ngữ riêng của IT để tái hiện. Hiện đúng một thông báo nhắc lưu nội dung, bấm “Tải lại trang” thì nhãn tiếng Việt hiển thị đúng. Không tự tải lại khiến mất bản đang nhập. Trong lúc tệp chưa tải được vẫn có thể thấy khóa dịch. Nên giữ tệp tĩnh của phiên bản cũ trong thời gian chuyển bản.

### Lỗi giao diện phát hiện ngày 02/01

| Màn hình               | Nguyên nhân và cách sửa                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Manager, miễn trừ      | Trước đây chỉ kiểm tra có nhập ngày. Dùng chung ngày của tổ chức theo giờ Việt Nam, chặn ngày không tồn tại, hôm nay và quá 12 tháng ở ô ngày, nút gửi và bước gọi API. Ngày 29/02 được tính đến 28/02 năm sau.                                                                                                                                                                                            |
| Manager, trình chi     | `stage` và phần lấy dự phòng phản ánh lần trình trước. `budgetOutcome` là kết quả hiện tại, còn `readyToSubmit` chỉ cho biết đã có giá. Đã ghi rõ lần trình gần nhất, bỏ nhãn “Sẵn sàng trình” khi còn chờ xác nhận dự phòng. Nếu từng bị chặn và nay đã đủ điều kiện, hiện “Có thể trình lại”.                                                                                                            |
| Super Admin, phòng ban | Hai trường trạng thái cùng dịch thành “Đang làm việc”. Ưu tiên tình trạng làm việc, dùng trạng thái nhân sự khi thiếu giá trị hợp lệ. Mở lại ITO có hai người và mỗi người chỉ hiện một trạng thái. Lỗi `DEPARTMENT.OUTSIDE_BUDGET_PERIOD` từng hiện thông báo xung đột chung. Đã bổ sung thời điểm có thể tạo phòng bằng cả hai ngôn ngữ.                                                                 |
| Kho IT                 | Bỏ hai dòng mô tả lặp. Phân biệt ID hồ sơ Người duyệt chi với mã nhân viên và ID tài khoản. Trên dev vẫn phải lấy UUID của hồ sơ từ dữ liệu Người duyệt chi. Nên có danh sách chọn theo tên dành cho IT.                                                                                                                                                                                                   |
| Finance                | Theo [hợp đồng lịch sử](../../../docs/Figma%20UI-UX/API-Integration/reference/budgets.md#budgetcommitmentreleases), lý do tự động có thể chứa mã tác vụ. Hai màn từng in nguyên trường này. Đã dịch theo loại lý do, chỉ hiển thị ghi chú nhập tay cho phần dư. Kiểm tra GitHub và Jira đều thấy “Quyền bị thu hồi”, ghi chú QA được giữ nguyên. Rút gọn lời nhắc khi điền BM-12 và đóng sai lệch hóa đơn. |

## Kiểm tra bản sửa

- Lần chạy cuối ngày 02/01, Edge đạt 33/33 ca trong 3,7 phút. Cả 5 kiểm thử của dự án, TypeScript và bản dựng đều đạt. Bản dựng có 277 phần, phần lớn nhất 430,33 kB. ESLint đạt trên các tệp đã kiểm tra trong phạm vi sửa. `git diff --check -- app e2e` không báo lỗi.
- Sau nghiệm thu, đã định dạng lại 10 tệp còn lại trong commit `e64ce847`. Đã so sánh dữ liệu trong `pnpm-lock.yaml` trước và sau khi định dạng, cả 655 gói đều giữ nguyên. Ngày 02/01, `pnpm check` trên bản mã nguồn `51ffe0e3` hoàn tất với mã thoát 0. Prettier, ESLint, TypeScript, kiểm thử dự án và bản dựng đều đạt.
- Ngày 02/01, bộ kiểm thử giới hạn miễn trừ có 6/10 ca lỗi trước sửa, 10/10 đạt sau sửa. Đã gỡ tệp thử tạm. Edge kiểm tra lại biểu mẫu ngày 02/01/2027. Ngày 02/01/2027 và 03/01/2028 bị chặn. Ngày 03/01/2027 và 02/01/2028 được chấp nhận.
- Bản sửa trạng thái trình chi đã được kiểm tra trên ba dòng thật của DES từng bị chặn. Màn hình hiện “Có thể trình lại” và ghi rõ khoản dự phòng ở lần trình gần nhất. Kiểm tra lại lỗi tạo phòng 409 đã thấy hướng dẫn về kỳ ngân sách. Hai lượt Edge sau khi sửa kho và lịch sử Finance đạt 33/33 mỗi lượt.

- Bảy thông báo nhân sự Super Admin đều mở trực tiếp, không còn menu một lựa chọn. Đã bấm mở. IT mở lại hai ca nghỉ việc đã đóng, không còn nút tạo thu hồi. Đối chiếu ngày Jira 02/01 và ngày GitHub dự kiến 31/01 trên giao diện thật.
- 17 ca ngày và nút thẻ nhân sự, 15 ca bổ sung cho bản nháp, hoàn trả, tham số, thông báo VI/EN đều đạt. Tệp kiểm thử tạm đã gỡ theo quy định dự án.
- Lượt Edge đầu 31/33. Hai ca dùng nhãn cũ “ghế”. Đã cập nhật bốn bộ chọn nhãn và chạy lại đủ 33/33 trong 3 phút 24 giây. Sau đó bỏ câu báo đang xử lý khi phiếu đã hoàn tất. Mở lại chính phiếu thật trên bản build cuối xác nhận `DONE` và không còn lời nhắc sai.
- Thêm 5 ca thứ tự duyệt, gửi lại và từ chối, cùng 7 ca cho thông báo và ẩn mã kỹ thuật. Cả 44 ca kiểm thử tạm ở các đợt đều đạt. Đã gỡ tệp tạm. Trên bản sau khi sửa lịch chuyển phòng, Edge đạt 33/33 ca trong 3,5 phút, TypeScript và 5 kiểm thử dự án đạt. ESLint đạt trên các tệp mã trong phạm vi sửa. Lượt sau khi sửa thời gian xử lý đạt 33/33 trong 3,6 phút, 5/5 kiểm thử dự án, TypeScript và build đều đạt. Bản build có 277 chunk, lớn nhất 430,51 kB. Đã mở lại màn nộp lại hóa đơn, kiểm tra tiêu đề yêu cầu hoàn trả và cột loại quyền. Hai dòng trong hàng đợi IT hiển thị lần lượt “Tổng thời gian xử lý: 1 giây” và “Thời gian từ lúc tạo đến nay: 10 ngày 3 giờ”.
- Đã rà các đoạn dài và từ kỹ thuật được bộ lọc đánh dấu. Kiểm tra tự động 111 tệp tiếng Việt, 12.474 chuỗi, không phát hiện lỗi mã hóa hoặc biến lệch trên các khóa đối chiếu được. Không còn mô tả dài trên 125 ký tự trong nhóm được kiểm. Có 14 chuỗi chứa thuật ngữ kỹ thuật hoặc tên riêng. Chưa đọc thủ công mọi chuỗi.
