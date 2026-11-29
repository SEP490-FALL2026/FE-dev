# Super Admin — tích hợp API theo docs 28/11/2026

## Contract và phạm vi

- Docs API-Integration revision `3809428` mô tả BE `e5d23930` (đợt 1–3 thiết kế lại).
- Đã đọc rules, kiến trúc, UI guidelines, CODEX và Orval config trước khi sửa.
- Swagger `https://wdp.novaproj.site/api/docs-json` trả HTTP 200, có 472 operation. Fingerprint operation/schema khớp docs; JSON khớp nguồn đã sinh Orval ở lượt IT/Finance/duyệt chi. Lượt này không sinh lại hoặc sửa tay generated client.
- Phạm vi là các chức năng đang được mount: tổng quan, phòng ban, tài khoản/trách nhiệm ứng dụng, nhân sự/import/BM-09, chính sách, tham số, vận hành.

## Thay đổi trên giao diện hiện có

| Luồng                         | Điều chỉnh                                                                                                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tạo/sửa nhân viên             | Employment type lấy từ enum generated, bao gồm INTERN khi tạo. Validate lựa chọn trước khi gửi; giữ logic STAFF không có hạn hợp đồng và PATCH chỉ gửi field thay đổi.                            |
| Chi tiết phòng                | Hiện coverage IN_CHARGE/SUBSTITUTE/NONE, IT làm thay và tình trạng IT phụ trách không dùng được trong mục trách nhiệm hiện có.                                                                    |
| Sửa phòng                     | Nhận itAdminLoad từ departmentUpdate. overLimit không chặn lưu; sau readback/invalidation thì cảnh báo số phòng phụ trách/làm thay. Giữ xử lý partial save và unknown outcome.                    |
| Bàn giao trách nhiệm ứng dụng | Giữ applicationResponsibilityTransfer, body toItAdminEmployeeId. Chặn gửi khi nguồn đang lỗi/tải; refresh thêm application list/detail sau thành công.                                            |
| Preview nghỉ việc/điều chuyển | Dùng union DTO generated của hai response; đọc ngày thu hồi/grace theo DTO. Giữ preview rồi xác nhận cùng payload.                                                                                |
| Chính sách                    | Vai áp dụng lấy từ enum publish generated; không thêm Super Admin vào đối tượng phải xác nhận.                                                                                                    |
| Tham số                       | Bổ sung VI/EN cho hạn hóa đơn mua seat, cửa sổ điều chỉnh thuê bao và AI_PROVIDER_MODE; SIMULATED nêu rõ giả lập, không phải AI. Metadata BE là fallback cho nhãn/đơn vị/option chưa có bản dịch. |
| Tham số Finance               | BUDGET_* tiếp tục chỉ đọc với Super Admin; constraints và giá trị PUT theo response BE.                                                                                                           |
| Lỗi nghiệp vụ                 | Bổ sung mapping lỗi quyền bàn giao ứng dụng và định dạng tệp import; dùng thông báo VI/EN chung.                                                                                                  |

Đã bỏ file settings/audit cũ không còn import hoặc được mount, còn tham chiếu operation/DTO đã bỏ và gây lỗi typecheck. Không thêm tab/settings/audit mới.

## Phạm vi chưa có giao diện

Không thêm workspace, lô khóa, sổ seat, đổi IT phụ trách thuê bao/workspace/lô, chỉ định IT làm thay, chỉ định việc cho người chưa xếp phòng, thu máy, sửa lần xếp phòng đầu hay bàn giao IT trong sự kiện nhân sự. Docs có API nhưng UI Super Admin hiện tại chưa có thao tác tương ứng.

Không tự tạo workState NOT_STARTED/UNPLACED: enum Swagger là WORKING/ON_LONG_LEAVE/HANDING_OVER/LEFT. contractEndDate có trong write DTO nhưng chưa có trong read DTO; giữ helper kiểm tra ngày tại boundary. Preview chưa khai báo số workspace/lô/máy trong DTO nên không tự suy ra số 0.

## Kiểm chứng

- api:validate: pass với Swagger live.
- 19 test trọng tâm pass: coverage/cảnh báo tải IT, INTERN, tham số/AI/Finance readonly, trách nhiệm ứng dụng và preview sự kiện nhân sự.
- Scoped Prettier/ESLint: pass, không lỗi ở các file thay đổi.
- Typecheck: còn 66 lỗi có sẵn ngoài Super Admin (E2E thiếu Playwright, fixture notification/audit); không phát sinh diagnostic mới. Baseline có 96 lỗi, gồm 30 lỗi Super Admin; sau sửa không còn diagnostic Super Admin.
- Bộ test toàn role lần cuối: 38 fail / 61 pass (24 file, 99 test), so với lần đầu 43 fail / 50 pass. Các lỗi còn lại chủ yếu thiếu Router hoặc selector native cũ. Không coi toàn role đã pass.
- Chưa kiểm chứng bằng tài khoản thật hoặc render desktop/mobile; không ghi dữ liệu demo trên VPS dùng chung.

Bằng chứng ở thư mục workspace `../.super-admin-validation/`. Build tạo client/server bundle và qua bundle budget. `pnpm check` toàn repo còn dừng ở Prettier của các file ngoài phạm vi; không format hàng loạt chúng. Hash xác nhận 839 file của các role trước và 7 file rules/config/dependency được giữ nguyên.
