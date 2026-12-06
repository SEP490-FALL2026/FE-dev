# Kịch bản demo MF-5 — IT Admin

## Chuẩn bị

- Mở `http://localhost:5173` và đăng nhập IT Admin `quan.ly@saoviet.example` (NV-ITA1). Mật khẩu do người vận hành cấp riêng.
- Dữ liệu mẫu dựa trên [kịch bản seed v6](../../docs/Figma%20UI-UX/API-Integration/demo/scenarios.md#mf-5). Xác minh trạng thái trước khi trình bày vì dữ liệu có thể đã được xử lý hoặc thay đổi bởi job nền.
- Không reset hay seed lại cơ sở dữ liệu trong lúc demo. Tài liệu BE ghi chỉ Owner thực hiện reset VPS.

## Kịch bản chính: phát hiện ghế Jira chưa dùng

1. Vào **Tối ưu và thẩm định → Tối ưu bản quyền**. Tìm Jira Standard của `NV-ENG5`.
2. Mở **Chi tiết**. Trình bày khuyến nghị G3 “Chưa từng hoạt động”, trạng thái “Chờ phòng ban quyết định”, nguồn bằng chứng Jira, khoảng báo cáo và định nghĩa hoạt động. Đây là khuyến nghị, chưa phải thao tác tự thu hồi.
3. Trưởng phòng ENG `cuong.le@saoviet.example` xem và quyết định trên hàng đợi của trưởng phòng. Trạng thái thực tế có thể đã đổi nếu ca này từng được demo; chỉ quyết định khi dữ liệu vẫn chờ xử lý.
4. IT Admin phụ trách xem tác vụ thu hồi sau quyết định. Nếu có ân hạn, chờ đến thời điểm được nhận tác vụ. Sau khi thực sự gỡ quyền bên nhà cung cấp, nhận và hoàn tất tác vụ, đính kèm bằng chứng theo yêu cầu trên màn hình.

## Đường đi thu hồi trên FE

- Màn **Tối ưu bản quyền** không còn nút mở thu hồi. Khuyến nghị đã có tác vụ hiển thị **Xem tác vụ thu hồi**, dẫn trực tiếp đến đúng tác vụ.
- G2 chưa có tác vụ hiển thị **Mở hồ sơ nghỉ việc** của đúng người giữ quyền. IT thực hiện các điều kiện khóa tài khoản và chọn quyền cần thu hồi tại hồ sơ. Nếu không có hồ sơ trong phạm vi được xem, màn thông báo cần Super Admin kiểm tra.
- Tác vụ `FAILED` dùng **Thử lại tác vụ** theo `availableDecisions` BE trả về.
- Tác vụ đã `CLOSED_FAILED` hoặc `CANCELLED`: nếu khuyến nghị G3/G4 còn cho phép mở lại, chi tiết tác vụ hiển thị **Mở lại thu hồi**. Sau xác nhận, FE mở tác vụ BE trả về và giữ quyết định/ân hạn cũ. Nếu nguồn là nghỉ việc, chi tiết tác vụ có đường về hồ sơ để mở lại từ danh sách quyền.
- FE đối chiếu mã quyền, tác vụ cũ và cờ `canReclaim` trước khi mở lại, kiểm tra lại từ BE ngay trước khi gửi. Không tự chọn một khuyến nghị khác của cùng ứng dụng.

Đã kiểm tra điều hướng bằng dữ liệu BE ngày 06/12/2026: Jira `NV-ENG5` → tác vụ chờ từ 13/12; Google Workspace `NV-ENG6` → hồ sơ nghỉ việc của Đặng Minh Hải. Đường mở lại được kiểm thử bằng API mô phỏng, không đóng thất bại tác vụ demo đang hoạt động để tạo ca thử.

Không khẳng định đã thu hồi chỉ vì đã có quyết định. Ghi nhận kết quả sau khi tác vụ hoàn tất và kiểm tra lại trạng thái trên BE.

## Kịch bản xem dữ liệu đã seed

MF-5 có hai kênh: collector riêng trên máy gửi số liệu công cụ AI lên BE; báo cáo SaaS do IT nhập từ file nhà cung cấp/workspace. FE xem dữ liệu từ BE. Trong dữ liệu seed, Jira có ngày hoạt động cuối, còn GitHub chỉ có danh sách thành viên nên không tự kết luận được không sử dụng. ChatGPT Leaderboard cho biết hoạt động theo khoảng, không xác định ngày cụ thể.

1. Vào **Dữ liệu sử dụng → Theo dõi sử dụng → ENG → NV-ENG5 → Jira** để xem dữ liệu từ BE. Ngày 06/12/2026, khoảng mặc định 07/11–06/12 trả về 0 ngày hoạt động, 29 ngày có dữ liệu và trạng thái dữ liệu chưa đầy đủ. Số liệu phụ thuộc ngày xem và dữ liệu BE; không diễn giải việc thiếu dữ liệu là không sử dụng.
2. Mở **Lịch sử nhập dữ liệu** để xem các báo cáo đã nhập và trạng thái. Nguồn đã seed không cần khai lại.
3. Nếu báo cáo chỉ ghi nhận hoạt động trong một khoảng, giải thích đây là khoảng có dùng, không phải ngày hoạt động chính xác. Thiếu dữ liệu không đồng nghĩa không sử dụng.

## Ca bổ sung và giới hạn

- Tài liệu seed mô tả `NV-FINH · Figma` đã có quyết định thu hồi, do IT `rang.mai@saoviet.example` phụ trách. Kiểm tra thời điểm nhận tác vụ và dữ liệu thực tế trước khi thực hiện.
- Tại thời điểm kiểm tra 06/12/2026, tài khoản `quan.ly` nhìn thấy `NV-ENG5 · Jira` đang chờ quyết định; API chi tiết trả nguồn Jira, khoảng 08/08–05/12/2026 và định nghĩa hoạt động. Các ngày là trạng thái quan sát tại thời điểm đó, không phải dữ liệu cố định.
- FE chưa có đủ thao tác xử lý danh tính chưa khớp, cấu hình nguồn, chọn roster cho mọi báo cáo và chạy luật ngay. Các bước đó không thuộc kịch bản thao tác FE hiện đã kiểm chứng.
- Không nhập lại cùng một file seed để minh họa nếu chưa kiểm tra lịch sử import; BE có cơ chế phát hiện file trùng.
