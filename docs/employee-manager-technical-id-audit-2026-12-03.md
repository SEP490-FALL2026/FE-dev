# Rà soát ID kỹ thuật trên giao diện Employee và Manager

Phạm vi: mã của Employee/Manager, bản dịch và kiểm thử thuộc hai vai trò. Giữ nguyên các thay đổi đã có trước nhiệm vụ. Không sửa client tự sinh, entity dùng chung, vai trò khác hoặc tài liệu quy tắc được bảo vệ.

## Quy tắc áp dụng

- Không đưa UUID/ID bản ghi nội bộ vào văn bản, nhãn, tooltip, thông tin hỗ trợ tiếp cận hoặc giá trị nhập hiển thị cho người dùng.
- Tên phần mềm, tên người và vị trí mục được lấy từ metadata đúng bản ghi. Khi thiếu metadata, dùng nhãn dịch có nghĩa thay cho ID.
- ID vẫn là định danh trong API, URL điều hướng, query key, React key và lựa chọn nội bộ. Không đổi payload hoặc quyền truy cập để che ID.
- Mã nghiệp vụ dành cho người dùng như mã nhân viên, mã tài sản và mã phiếu BM11 được giữ. Không tự cắt ngắn UUID để tạo mã hiển thị mới; không thay thế hàng loạt nội dung lý do hoặc trích dẫn tự do do người dùng nhập.

## Điểm đã sửa

| Vị trí Manager                           | Trước                                                                  | Sau                                                                                              |
| ---------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Hàng chờ đánh giá                        | Khi thiếu metadata, tên yêu cầu là UUID; người thụ hưởng là employeeId | Tên phần mềm hoặc nhãn yêu cầu chờ duyệt; chỉ hiện tên người khi employeeId khớp                 |
| Chú thích đánh giá trong bảng duyệt nhóm | UUID người thụ hưởng                                                   | Nhãn Người thụ hưởng cùng mức đánh giá                                                           |
| Thẻ AI của phiếu                         | requestId trên findings, questions, policyChecks và facts              | Tên gói và vị trí mục từ phiếu; cùng một bộ tra nhãn cho tất cả phần của thẻ                     |
| So sánh lý do giữa hai mục               | requestIdA và requestIdB                                               | Nhãn mục tương ứng; giữ nguyên nội dung trích dẫn                                                |
| Danh sách chọn mục để duyệt              | UUID dự phòng khi thiếu tên                                            | Nhãn yêu cầu chờ duyệt                                                                           |
| Xác nhận đối chiếu chính sách            | UUID dự phòng trong JSX hoặc được gán vào requestName                  | Tên bản ghi/người hoặc nhãn Mục theo vị trí; giữ requestId/employeeId trong confirmations gửi BE |

Employee: rà các màn đang được EmployeeScreen sử dụng và các renderer được gọi từ đó. Không tìm thấy UUID được render trực tiếp trong phạm vi đã rà. Các dòng item.id trong preview cũ là mã REQ, personal.employeeId trong preview là mã EMP; hồ sơ đang chạy dùng employeeCode. Các chuỗi dịch cũ hướng dẫn nhập assignment ID/plan ID không có consumer đang chạy, nên không sửa các key chưa sử dụng.

## Bằng chứng hồi quy

- Trước sửa: ba file test thẻ/hàng chờ/xác nhận có 4 ca thất bại vì UUID xuất hiện; 22 ca còn lại đạt.
- Bổ sung ca bảng duyệt nhóm: trước sửa thất bại vì chú thích hiển thị employeeId đầy đủ.
- Sau sửa: `pnpm exec vitest run app/features/dashboard/manager/team-requests --exclude '**/manager-request-pickers.test.tsx' --maxWorkers=1 --no-file-parallelism --reporter=dot` đạt **61/61 ca trong 12 file**, chạy lần lượt một worker. Bao gồm các test điều hướng, payload quyết định và xác nhận lại để đảm bảo vẫn dùng đúng định danh nội bộ.
- Log: `C:/fe_capstone/scratch/employee-manager-hide-ids-final-tests.log`.
- Bộ picker bị loại là bốn ca đã được tái hiện lỗi trên HEAD ở nhiệm vụ trước, không phải phần sửa ID lần này.
- ESLint và Prettier trên tất cả file TypeScript thay đổi thuộc Manager: đạt. `git diff --check`: đạt.
- `pnpm typecheck`: đạt, mã thoát 0.
- `pnpm build`: đạt, mã thoát 0; kiểm tra ngân sách bundle đạt (227 chunk, lớn nhất 484,13 kB). Log tại `C:/fe_capstone/scratch/employee-manager-hide-ids-build.log`.

## Kiểm tra API thật bằng MCP Playwright

Quét nội dung hiển thị, title, aria-label và giá trị input/textarea; không tính ID trong URL, thuộc tính DOM nội bộ hoặc hidden input.

| Nhóm                                                                                                   | Kết quả                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Employee: tổng quan, quyền sử dụng, yêu cầu, quyền riêng tư, tạo yêu cầu, chính sách, báo lỗi và hồ sơ | Không tìm thấy UUID trong các lần quét nội dung và thuộc tính hiển thị                                                                                 |
| Employee: popup thông báo, chi tiết yêu cầu và chi tiết báo lỗi                                        | Không thấy UUID; chi tiết báo lỗi vẫn giữ mã nghiệp vụ BM11-2026-000003                                                                                |
| Manager: tổng quan, nhân sự, công cụ được cấp và hàng chờ duyệt                                        | Không tìm thấy UUID trong nội dung hoặc thuộc tính hiển thị                                                                                            |
| Manager: trình đề nghị chi, ngân sách năm, rà soát suất không sử dụng và hồ sơ                         | Không tìm thấy UUID trong nội dung hoặc thuộc tính hiển thị                                                                                            |
| Manager: chi tiết phiếu AI và mở căn cứ                                                                | Trước sửa có request UUID xuất hiện hai lần ở findings; sau sửa không còn UUID, phần đó hiển thị Professional · Mục 1 và nhãn tương ứng ở checks/facts |
| Manager: popup Phân tích và chạy đánh giá                                                              | Không thấy UUID trong nội dung, tooltip hoặc thông tin hỗ trợ tiếp cận                                                                                 |

Đã mở thêm chi tiết nhân sự và công cụ Manager qua nút trên bảng; cả hai không có UUID trong nội dung hiển thị.

Quét trình duyệt dựa trên tài khoản và dữ liệu demo hiện có. Nhánh thiếu metadata, phiếu so sánh nhiều mục và chú thích nhóm được kiểm thêm bằng MSW vì không phải tất cả nhánh đều có dữ liệu demo. Đây không phải bộ lọc mọi chuỗi người dùng tự nhập hoặc văn bản tự do bất kỳ do BE trả về.
