# Hóa đơn mua IT Admin · 05/12/2026

- Sau khi tải chứng từ PDF, PNG hoặc JPEG, luồng đọc gửi đúng ID theo loại liên kết. Form nhận gợi ý từ `reading.prefill.body`, giữ các ô người dùng đã sửa và giữ tháng đã chọn khi mở form từ một kỳ cụ thể. Phần đối chiếu hiển thị ô cần kiểm tra, lý do, ô cần nhập tay, dạng hóa đơn, loại dòng và thuế mặc định không khấu trừ. OCR có cảnh báo rà soát riêng. Lỗi `FAILED` cho phép đọc lại theo thao tác người dùng và giới hạn 429 dùng `Retry-After`. Nộp hóa đơn luôn cần thao tác riêng sau khi xem trước. [Luồng hóa đơn](<../../docs/Figma UI-UX/API-Integration/flows/purchase-invoice.md#doc-pdf-hoa-don>), [AI prefill và hậu kiểm #164](<../../docs/Figma UI-UX/API-Integration/flows/ai-assist.md#bang-o-doc>).
- Form ngoại tệ đọc tỷ giá trong cửa sổ bảy ngày đến ngày hóa đơn, cho dùng dòng gần nhất hoặc nhập tỷ giá tay. Số tiền quy đổi tham khảo dùng số nguyên `BigInt` và làm tròn nửa lên. Số VND thực bị trừ vẫn sửa được, và việc sửa tỷ giá giữ số VND đã nhập tay. Body xem trước, nộp và nộp lại giữ đủ metadata tỷ giá. Ba lỗi 422 tỷ giá đi vào ô tương ứng. Bản xem trước mất hiệu lực khi nội dung gửi, chứng từ hoặc liên kết thay đổi. [Hợp đồng tỷ giá và chữ ký](<../../docs/Figma UI-UX/API-Integration/changes/2026-12-04-main-b658d81b-openapi.md#139--hóa-đơn-một-chạm-ai-điền-sẵn-tỷ-giá-vcb-finance-ký-có-otp-nhắc-ký-quá-hạn>).
- Danh sách lọc quá hạn/còn hạn ký. Chi tiết đọc hạn ký, người quyết định, thời điểm, lý do trả lại và bản ghi xác nhận do API trả. Hóa đơn nộp lại lấy dữ liệu cũ làm điểm xuất phát, giữ liên kết theo hợp đồng và yêu cầu chứng từ mới. Luồng IT chỉ đọc dữ liệu ký xác nhận. [Hạn ký](<../../docs/Figma UI-UX/API-Integration/flows/purchase-invoice.md#han-ky>), [Quyền nộp lại](<../../docs/Figma UI-UX/API-Integration/reference/purchases-reconciliation.md#purchaseinvoiceresubmit>).

## File thay đổi

| Khu vực                    | File                                                                                                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ánh xạ dữ liệu và kiểm thử | `app/features/dashboard/it-admin/purchases/invoice-draft.ts`, `invoice-exchange.ts`, `invoice-prefill.ts`, `invoice-contract.test.ts`                                                |
| Điều phối form             | `app/features/dashboard/it-admin/purchases/hooks/use-invoice-entry.ts`                                                                                                               |
| Đọc và rà soát hóa đơn     | `app/features/dashboard/it-admin/purchases/components/invoice-ai-reading.tsx`, `invoice-prefill-review.tsx`                                                                          |
| Form và xem trước          | `app/features/dashboard/it-admin/purchases/components/invoice-entry.tsx`, `invoice-fields.tsx`, `invoice-exchange-fields.tsx`, `invoice-exchange-details.tsx`, `invoice-preview.tsx` |
| Theo dõi hóa đơn           | `app/features/dashboard/it-admin/purchases/components/invoice-detail.tsx`, `invoice-decision-details.tsx`, `app/features/dashboard/it-admin/purchases/views/it-invoices-view.tsx`    |
| Bản dịch                   | `app/shared/i18n/locales/vi/it-invoices.ts`, `app/shared/i18n/locales/en/it-invoices.ts`                                                                                             |
| Báo cáo                    | `docs/it-admin-invoices-20261205-report.md`                                                                                                                                          |

## Kiểm chứng

- `pnpm vitest run app/features/dashboard/it-admin/purchases/invoice-contract.test.ts` → `Test Files 1 passed (1)`, `Tests 7 passed (7)`, 16,36 giây. Bảy ca bám hợp đồng hiện tại gồm ID theo loại liên kết, giá trị `CHECK` và ô thiếu, payload ngoại tệ và cách bỏ `link` khi nộp lại, mất hiệu lực xem trước, chọn tỷ giá và làm tròn chính xác, lỗi ngày tỷ giá tại ô, giữ số VND khi bản đọc dùng tỷ giá khác số đã nhập.
- `pnpm exec eslint app/features/dashboard/it-admin/purchases app/shared/i18n/locales/en/it-invoices.ts app/shared/i18n/locales/vi/it-invoices.ts` → mã thoát 0. Kiểm tra `git diff --check` trên phạm vi hóa đơn và hai file ngôn ngữ → mã thoát 0. Component dài nhất trong phần sửa là 237 dòng và view là 281 dòng.
- `pnpm exec tsc --noEmit --pretty false` ở lượt tích hợp giữa chừng → mã thoát 1, với lỗi ở Spending Approver/Finance và phần đăng ký namespace stock đang được xử lý cùng đợt. Đầu ra của lượt đó không có lỗi trong phạm vi hóa đơn IT Admin. Lượt kiểm tra toàn repo thuộc phần tích hợp chung.

## Điểm cần đối chiếu khi chạy live

- Các test trên xác nhận ánh xạ và quy tắc payload theo contract. Trình duyệt, tốc độ đọc OCR và dữ liệu tỷ giá thực tế phụ thuộc dữ liệu và cấu hình backend. Khi chi tiết hóa đơn chia theo dòng không trả `subscriptionLineIds`, phần nộp lại vẫn dùng liên kết đã lưu trên backend vì body nộp lại không có `link`.
