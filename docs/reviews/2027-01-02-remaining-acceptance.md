# Nghiệm thu bổ sung ngày 02/01/2027

Đã ghi nhận thêm **5 trong 11 cặp vai và API** còn thiếu trên Edge, môi trường dev. Tổng cộng **174/180 cặp (96,7%)** đã trả 2xx qua giao diện đúng vai. Còn 6 cặp cần xác minh trực tiếp. Tỷ lệ này chỉ đo số cặp có phản hồi thành công.

Phạm vi dựa trên [năm luồng chính](2027-01-01-five-main-flows.md), [dữ liệu kiểm tra](2027-01-01-flow-evidence.json), [ma trận sáu vai](2027-01-01-six-role-live-matrix.md) và [đối chiếu API](2027-01-01-six-role-api-audit.md). Giữ nguyên kết quả đã đạt. Không chạy lại trọn năm luồng. [Dữ liệu bổ sung](2027-01-02-remaining-evidence.json) tách các lần thao tác trực tiếp khỏi kiểm thử mô phỏng.

| Vai              | Trước | Thêm |   Sau |
| ---------------- | ----: | ---: | ----: |
| Nhân viên        | 31/32 |    0 | 31/32 |
| Quản lý          | 20/20 |    0 | 20/20 |
| IT Admin         | 40/43 |    1 | 41/43 |
| Tài chính        | 33/33 |    0 | 33/33 |
| Người duyệt chi  | 17/17 |    0 | 17/17 |
| Quản trị cấp cao | 28/35 |    4 | 32/35 |

## Năm mục đã xác minh trên dev

| Vai và thao tác                                           | Bằng chứng qua giao diện                                                                                                                                                                              |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IT · `onboardingChecklistGet`                             | Mở phần nhập số suất của gói QA. Bảng kiểm và `seatBaselineGet` cùng trả 200. Toàn công ty đã ghi nhận 37 quyền và đã chốt. Không còn nút tải mẫu hay nhập tệp khi đã chốt.                           |
| Quản trị cấp cao · `superAdminDashboardGet`               | Tổng quan trả 200. Có một phòng thiếu trưởng phòng và một phòng thiếu IT có thể nhận việc. Không cộng hai con số thành hai phòng.                                                                     |
| Quản trị cấp cao · `departmentWarningList`                | Từ thẻ trên tổng quan, mở đúng hai cảnh báo của cùng phòng ITO, trả 200. Nút xem chi tiết mở đúng ID phòng và tải thành công.                                                                         |
| Quản trị cấp cao · `applicationResponsibilityTransfer`    | Tra cứu theo phòng ENG trả 200 với 7 dòng. Dùng ID do IT đối chiếu cho ứng dụng QA Nội bộ 270101 E5. Chuyển từ NV-ITA1 sang NV-ITA2 rồi chuyển lại. Cả hai lần trả 200, đúng đối tượng và người nhận. |
| Quản trị cấp cao · `subscriptionResponsibleItAdminChange` | Chọn lại người phụ trách ChatGPT Business trả 200 với `changed=false`. Chuyển sang NV-ITA2 rồi trả về NV-ITA1, cả hai lần trả 200 với `changed=true`.                                                 |

IT đã tải lại và xác nhận cả ứng dụng lẫn thuê bao đều do NV-ITA1 phụ trách. Dữ liệu hiện tại đã khôi phục. Lịch sử thao tác thử vẫn có thể xuất hiện trong nhật ký dev.

Ở chiều rộng 375 px, các màn đã thử gồm tổng quan, cảnh báo và chi tiết phòng ban, chọn ứng dụng, thông báo giám sát, nhập số suất, điều chỉnh thuê bao và lọc quyền cá nhân đều không tràn ngang trang.

## Sáu mục chưa có 2xx trực tiếp

| API                             | Kiểm tra đã làm                                                                                                                                                                          | Điều kiện hoàn tất trên dev                                                                                          |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `authRedeemInvitation`          | Kiểm thử liên kết thiếu mã và liên kết hợp lệ bằng mã giả lập. Gửi một lần và hiện lối về đăng nhập.                                                                                     | Cần liên kết mời chưa dùng từ hộp thư thử. E5 đã kích hoạt trước phiên đo.                                           |
| `subscriptionRenewalPropose`    | Đọc nhu cầu ChatGPT và Canva trả 200. Trước hạn hoặc sai người phụ trách chỉ cho xem. Kiểm thử mô phỏng xác nhận FE đọc lại nhu cầu trước khi ghi.                                       | Người phụ trách kiểm tra lại ChatGPT từ 04/01/2027 hoặc Canva từ 20/01/2027 khi có kết quả thực tế với nhà cung cấp. |
| `seatBaselineImportUpload`      | Dữ liệu dev đã chốt. Mô phỏng tải, xem trước, xác nhận K1/K5 theo gói và K2 theo thuê bao. Chặn bản xem trước hết hạn.                                                                   | Dùng tổ chức thử chưa chốt số suất, với CSV hợp lệ.                                                                  |
| `departmentHeadAssign`          | ITO không có quản lý đủ điều kiện tại ngày chọn. Đã kiểm thử gửi đúng mã nhân viên và ngày hiệu lực bằng dữ liệu riêng.                                                                  | Cần phòng thử có quản lý đủ điều kiện. ITO được chủ động để trống cho kịch bản cảnh báo.                             |
| `policyDraftPublish`            | Mô phỏng gửi đúng mã chính sách và vai nhận.                                                                                                                                             | Phát hành bản thử trong tổ chức riêng hoặc dùng bản đã được duyệt để phát hành chung.                                |
| `monitoringNoticeVersionCreate` | Trên dev đã mở trình soạn, kiểm tra nút phát hành bị khóa khi chưa thay đổi và hủy nháp. Mô phỏng thay phiên bản trong lúc soạn và yêu cầu xác nhận lại khi bổ sung nhận diện tài khoản. | Cần môi trường riêng hoặc nội dung được phép gửi tới toàn tổ chức.                                                   |

## Phần còn thiếu ngoài ma trận

- Trên dev, `licenseAssignmentList` có 45 quyền cá nhân, lọc từng IT Admin được 6 và 4 quyền. Với tài khoản máy Jira đã được đánh dấu, `licenseAssignmentSetMachineAccount` sửa lý do và khôi phục trả 200 cả hai lần. Đọc lại đúng lý do gốc, trạng thái đánh dấu giữ nguyên.
- So với danh sách chưa ghi nhận của manifest cũ, có thêm 5 API khác nhau, nâng mức đã biết từ 351 lên **ít nhất 356/511**. Bảng kiểm và cảnh báo phòng ban từng có 2xx ở vai khác. Hai API quyền cá nhân ở trên nằm ngoài bảng màn. Không cộng hai lần.
- Kiểm thử mô phỏng đã kiểm tra quyền hiện thao tác `HAND_OFF`, sửa hợp đồng, gắn và gỡ thuê bao, giữ nội dung đang nhập khi sửa hợp đồng hoặc nhóm nhà cung cấp gặp 409, mở tệp tác vụ còn hạn, chặn liên kết hết hạn hoặc bị từ chối, ẩn ảnh hỏng và hiển thị ảnh có liên kết mới. Vẫn cần dữ liệu dev riêng cho tác vụ connector lỗi, hợp đồng và nhóm thử, quyền tải tệp thay đổi và vòng đời liên kết ảnh thực.
- Chưa ghi thêm quyết định miễn trừ thật cho MF-5, chưa thay đổi cấu hình thu thập và chưa gửi thư mời mới. Các nhánh miễn trừ, lỗi khai thuế và trả yêu cầu sau kiểm tra ngân sách được thử bằng dữ liệu mô phỏng.

## Tiếng Việt và thao tác

- Nút xác nhận ghi rõ giữ suất, thu hồi hay miễn trừ. Tách người nhận khi trả yêu cầu về trưởng phòng hoặc người gửi. Cho phép nhập thuế suất dạng `5,5` khi dùng tiếng Việt và giữ giá trị đã nhập nếu bị từ chối.
- Bàn giao yêu cầu xác nhận lại khi đổi đối tượng. Hiển thị thông báo riêng nếu chọn lại người đang phụ trách. IT có thể sao chép ID, hoặc chọn thủ công khi trình duyệt chặn sao chép.
- Không cho lưu bổ nhiệm khi chưa chọn được người. Đổi ngày hiệu lực phải chọn lại. Phòng đang trống không hiện lựa chọn miễn nhiệm.
- Hiển thị ngày có thể điều chỉnh thuê bao và lý do chỉ được xem. Tên cột CSV dùng tiếng Việt. Nút sửa lý do tài khoản máy chỉ bật sau khi thay đổi nội dung.

## Ghi chú cho BE và vận hành

**Chưa có bằng chứng xác nhận lỗi BE mới trong lượt này.** Cần ưu tiên hỗ trợ tra cứu đúng đối tượng trước khi bàn giao. Với Quản trị cấp cao chưa thuộc phòng, danh sách ứng dụng có thể yêu cầu trả 409 `REQUESTABLE_SOFTWARE.NO_DEPARTMENT` đúng điều kiện. FE đã chuyển sang danh mục theo phòng. Đối với thuê bao hoặc ứng dụng ngoài danh mục, FE chỉ kiểm tra định dạng ID nhập tay. Đề nghị BE cung cấp tra cứu tối thiểu theo vai để đối chiếu tên, kỳ thuê bao và người phụ trách trước khi ghi.

Các điểm từ [báo cáo luồng](2027-01-01-five-main-flows.md#điểm-gửi-be-và-vận-hành) vẫn cần BE đối chiếu nhật ký thu hồi sau điều chuyển, ngày kết thúc quyền trong thông báo Jira, nội dung chính sách MF-5, thời gian bước không tồn tại ở luồng một bước và việc dọn tệp tải dở. [Báo cáo API](2027-01-01-six-role-api-audit.md#điểm-phía-be-hoặc-hợp-đồng) còn nêu quyền đọc và ghi BM-11, thời hạn mở lại và cách tính KPI-5. Chưa có kết quả mới để đóng những điểm này.

## Kiểm tra mã

Chạy riêng `pnpm exec vitest run --config test/remaining-audit.config.ts` để kiểm tra 32 tình huống bổ sung trong [nhóm giao diện](../../test/audits/remaining-audit.test.tsx) và [nhóm API](../../test/audits/remaining-api.test.tsx). Phản hồi mô phỏng không được tính vào cột 2xx trên dev.

Kết quả cuối cùng đạt 32/32 ca bổ sung. `pnpm check` lần đầu dừng ở lint do nhãn viết trực tiếp trong mã kiểm thử. Đã sửa nhãn và bổ sung mốc thời gian còn thiếu trong dữ liệu thử nhóm nhà cung cấp. Các bước được kiểm tra lại riêng. Prettier đạt trên các tệp đã sửa, `pnpm lint`, `pnpm typecheck`, `pnpm test` và `pnpm build` đều đạt. Lệnh test mặc định chỉ chạy 5 bài Node vì không tìm thấy bài Vitest trong app. Bản dựng có 277 phần, lớn nhất 430,70 kB, đạt giới hạn dung lượng.
