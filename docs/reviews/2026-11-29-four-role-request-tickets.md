# Đồng bộ request tickets cho bốn role — 29/11/2026

## Mốc hợp đồng và phạm vi

- Docs: commit `cf7b5c9`, sau baseline 28/11 `3809428`.
- Coverage manifest: 479 operations, BE `75346093a1680106bfb6b9d3d7748f9827569285`; docs xác nhận triển khai VPS main `f61a686c`.
- Đã đối chiếu hợp đồng Swagger triển khai với manifest và chạy API validation trước khi sinh lại client bằng Orval từ nguồn cấu hình. Không sửa tay generated code.
- Nguồn nghiệp vụ: `../../../docs/Figma UI-UX/API-Integration/flows/request-tickets.md`, changelog `2026-11-29-redesign-w4-request-tickets.md` và tài liệu role tương ứng. Khi đọc toàn bộ yêu cầu, vẫn áp dụng thứ tự QĐ → BRD → Scope/domain guardrails → User Stories → diagrams.
- Chỉ mở rộng giao diện Employee, Manager, Finance, Spending Approver và entity/i18n dùng chung. Hai endpoint minh chứng mới chỉ xuất hiện do sinh client toàn hợp đồng; không xây UI IT/Super Admin.

## Thay đổi đã thực hiện

| Role              | Hành vi                                                                                                                                                                                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Employee          | Tạo ticket 1–6 gói trả phí, lý do và thời hạn riêng từng mục; sao chép lý do, kiểm tra từng mục, giữ nháp khi lỗi; mở ticket từ yêu cầu; xem phản hồi; rút các mục đủ điều kiện.                                                                                |
| Manager           | Có luồng tạo ticket cá nhân, xác nhận trước khi bỏ nháp; duyệt nhu cầu theo các mục thực sự được giao; checklist 1.2; xử lý từng mục độc lập; xem ticket/phản hồi trong hàng đợi; gửi lại batch với replyNotes, xác nhận reserve và checklist 1.6 cùng payload. |
| Finance           | Xem ticket và phản hồi gắn đúng yêu cầu trong monitor; ticket của người khác chỉ đọc.                                                                                                                                                                           |
| Spending Approver | Xem ticket/phản hồi; quyết định các mục ONE_STEP được giao với checklist 1.7; không tự duyệt yêu cầu của mình.                                                                                                                                                  |

Các luồng yêu cầu đơn/nhóm hiện có vẫn được giữ. Ticket gom các hàng đang hiển thị theo vị trí, không suy diễn rằng một trang hàng đợi chứa toàn bộ ticket. Khi quyết định ticket, client đọc đủ các trang hàng đợi để xác định tập mục được giao.

Phản hồi gửi lại được trim và dùng field do Orval sinh. Request detail không có `replyNoteRequired`, nên giao diện không suy diễn từ enum khác: khi API trả `ACCESS_REQUEST.REPLY_NOTE_REQUIRED`, ô phản hồi chuyển sang bắt buộc và giữ nội dung đang nhập. Batch dùng flag `replyNoteRequired` có trong queue DTO.

Kết quả xử lý hiển thị riêng từng mục, cảnh báo khi chỉ thành công một phần, kiểm tra ID/kết quả response trước khi công bố thành công. Thử lại chỉ gửi các mục RETRYABLE và giữ kết quả đã hoàn tất. Trường hợp kết quả không xác định không tự gửi lại một quyết định khác; thao tác retry dùng lại payload tương ứng. Batch lưu nhãn application/plan, vị trí thực trong ticket và mã ticket/request lúc gửi, kể cả sau khi hàng thành công biến mất khỏi queue.

UI kế thừa shell, token, searchable select, policy checklist và component hiện tại; bổ sung đủ VI/EN. Phần dùng chung đặt trong `app/entities/request/tickets`, không tạo phụ thuộc chéo giữa các role.

## Bằng chứng kiểm tra

- Bộ hồi quy tập trung: **14 file, 75/75 test đạt**. Bao gồm tạo ticket, giới hạn 6 mục, payload, giữ nháp, chống gửi lặp, phân trang phân quyền, tự duyệt, checklist nhu cầu/chi tiêu, retry giữ kết quả, reply-required recovery, withdrawal một phần, batch reply + reserve và nhãn sau khi queue cập nhật.
- ESLint: **46 file, 0 lỗi, 0 cảnh báo**. Prettier trên cùng phạm vi đạt; `git diff --check` đạt. Không file source thay đổi nào vượt 500 dòng; view batch đã tách component và còn dưới 400 dòng.
- Build production và kiểm tra bundle đạt: **223 chunks; lớn nhất 348.13 kB**.
- Trình duyệt Chrome với mock API: 32 kịch bản ticket/composer/retry và 4 kịch bản kết quả batch, VI/EN, sáng/tối, desktop 1440 và mobile 375; không overflow cấp document, không console/page error. Đã xem ảnh render và sửa theo rà soát Impeccable; kết luận cuối `ship` chỉ áp dụng phần UI nâng cấp được kiểm tra.
- Đối chiếu SHA-256 với **6.973 file baseline**: không mất file; source IT/Super Admin và sáu file rules/config/dependency đã chụp baseline không thay đổi. Các thay đổi có sẵn của người dùng được giữ.

Logs, JSON và ảnh kiểm chứng cục bộ nằm tại `../../../_role-review/w4-upgrade/`.

## Các giới hạn còn lại

1. **Typecheck toàn project chưa đạt**: còn lỗi `TS2345` tại `app/features/dashboard/it-admin/purchases/components/document-upload-dialog.tsx:62`. Enum upload purpose mới thêm `PROVISIONING_EVIDENCE` và `ACCESS_CUT_EVIDENCE`, trong khi màn hợp đồng IT chưa có key dịch tương ứng. Người dùng đã yêu cầu giữ nguyên IT và chỉ báo lỗi ngoài phạm vi; không áp dụng bản vá tương thích IT.
2. Bộ test rộng của bốn role: **403/511 đạt, 108 thất bại** trong 106 file. Nhiều assertion còn kỳ vọng control/payload cũ (native select, checklist, annual budget, cycle/description và queue), nhưng chưa tái hiện toàn bộ trên baseline sạch để kết luận tất cả là lỗi có trước. Không coi kết quả tập trung 75/75 là chứng minh toàn bộ suite đã xanh.
3. `pnpm check` đã chạy và dừng tại Prettier. Tám cảnh báo thuộc phần nâng cấp đã được sửa và kiểm tra lại; kiểm tra riêng xác nhận còn **10 file không sửa trong lượt này** có cảnh báo, gồm test ngoài phạm vi thay đổi, source Super Admin, tài liệu/e2e, lockfile và script. Không định dạng lại các file đó để làm xanh cổng kiểm tra.
4. Kiểm chứng UI dùng tài khoản/token và API giả lập; chưa chạy quy trình ghi dữ liệu với tài khoản thật trên backend. Đồng nhất hợp đồng không chứng minh mọi hành vi runtime của backend.

Báo cáo này xác nhận phần nâng cấp theo hợp đồng 29/11 trong phạm vi bốn role; không tuyên bố toàn bộ project hoặc mọi tầng tài liệu đã hết sai lệch.
