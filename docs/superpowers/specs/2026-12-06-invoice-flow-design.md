# IT Admin invoice flow aligned with BE 47b999637

The user approved implementing the gaps identified in the invoice audit: periodic invoice tasks, task notifications/dashboard, complete saved invoice details, and resubmission navigation. Work stays within the existing IT Purchase invoices page. Finance remains responsible for signing and closing invoice discrepancy cases. MF-5 and removed Shadow IT/out-of-process workflows are not reintroduced.

Use live Swagger as contract, including nested `link` on invoice submissions (one prose reference incorrectly calls it flat). Regenerate clients without hand-editing generated code, preserving a baseline backup of the existing workspace.

Add an Invoice tasks section with server pagination and OPEN/DONE, overdue, source filters. Detail reads directly by task ID, displays subject/payment/due/assignee/state/closed reason, and uses `submitHint.link` plus its month to open the existing invoice form. DONE cases are read-only. BE owns assignment and lifecycle: submitting marks covered periods DONE, Finance returning may reopen, and ended obligations close without invoices. No task mutation route is invented.

Connect IT notifications `invoiceTaskGet`/`invoiceTaskList` to this section and dashboard counts to the same filters. Invalidate task list/detail and dashboard caches after successful invoice writes and after uncertain outcomes so the read model follows BE.

Saved invoice details show original unit price/currency, taxes, label/period, allocation and pool amounts where present. Link to Request/workspace/lot and previous/next resubmissions, using existing authorized screens and preserving back navigation. Preview shows the available Cost Center/commitment identifiers rather than hiding them behind an allocated boolean; names require an authorized source and must not be fabricated.

Verification includes failing-first MSW integration tests, notification mapping, dashboard navigation, task filters/paging/direct links/error/permission states and submission from all three task sources, saved details/resubmission links, cache refresh, existing invoice AI/upload/money tests, i18n, typecheck, lint/format, build and scoped browser smoke checks where possible. Report checked FE behavior separately from unverified live Finance/OTP/payment transactions. Do not claim 100% correctness from unit tests alone. No commit/deploy or shared backend data writes are authorized.
