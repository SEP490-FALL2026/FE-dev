# Sửa kho IT Admin ngày 02 tháng 12 năm 2026

Phạm vi được yêu cầu: sửa nhanh các lỗi liên quan kho trong audit bốn role. Ưu tiên F01 (license khi mất máy), F03 (giảm seat từ lần mua cũ), F06 (rút khóa khỏi vòng cấp). Giữ nguyên các luồng khác và việc bỏ K3.

## Hướng thực hiện

- [x] Viết test hồi quy cho form ngừng dùng máy: chờ tải, lỗi và retry, license ở trang sau; xác nhận test thất bại trước khi sửa.
- [x] Tải đủ trang kích hoạt qua generated API và TanStack Query; khóa gửi khi chưa đủ dữ liệu hoặc lỗi. Dùng cùng logic khi báo không thu hồi được máy; gửi quyết định license theo đúng từng kích hoạt. Không âm thầm bỏ kích hoạt vượt giới hạn 50 quyết định của contract.
- [x] Viết test trước khi sửa bộ chọn lần mua seat; tải đủ trang, giữ lựa chọn và bản nháp qua refetch/lỗi, chặn ghi khi query chưa sẵn sàng.
- [x] Viết test trước khi bổ sung rút khóa trống: lý do 1–500 ký tự, xác nhận không hoàn tác, chặn gửi lặp, giữ form khi lỗi và cập nhật lại kho sau thành công. Nhãn đủ VI/EN.
- [x] Chạy kiểm tra hồi quy các slice bị ảnh hưởng, typecheck, lint, build; rà diff độc lập trước khi bàn giao.

## Kết quả kiểm chứng

- Hồi quy kho, giảm seat, khóa bản quyền và toàn bộ slice thiết bị: **22 file, 76 test pass** với `--maxWorkers=1`. Lượt trước chạy nhiều worker có một test chờ tải hàng thu máy bị timeout; lượt cuối không thay đổi assertion và tất cả đều pass.
- `pnpm typecheck`: pass. ESLint các file thay đổi và lint toàn repo đã chạy pass. Prettier trên 16 file bàn giao và `git diff --check`: pass.
- `pnpm build`: pass; giới hạn bundle pass, 227 chunk, lớn nhất 472,06 kB.
- `pnpm check`: dừng ở Prettier do các file có lỗi định dạng ngoài phạm vi bản sửa. Không sửa hàng loạt các file đó. Không coi bộ test tập trung là bằng chứng toàn repo đã xanh; lượt audit trước đã ghi nhận test lỗi ngoài phạm vi.

## Giới hạn

API quyết định quyền và trạng thái cuối cùng. Kiểm thử dùng API mock, không rút khóa hay ghi mất máy trên BE dùng chung. Không sửa generated client, dependency hoặc tài liệu quy tắc. Người dùng đã yêu cầu commit sau khi kiểm chứng; không push hoặc deploy.

Rà soát độc lập đã hoàn tất: không phát hiện lỗi nghiêm trọng mới. Bổ sung làm mới cache kích hoạt thiết bị sau khi rút khóa, vì trạng thái khóa có thể làm thay đổi nhu cầu thay khóa trên máy.
