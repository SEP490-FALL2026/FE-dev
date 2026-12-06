# IT Admin API update — implementation and verification

Scope: implement the accepted 30 November–5 December API audit for IT Admin. K3 and Shadow IT are excluded. Preserve protected architecture/rule documents and existing edits. No commits, deployment, or shared dataset reset.

Architecture: generated HTTP operations and TanStack Query remain authoritative. Shared evidence UI lives in `it-admin/shared`; request plan switching lives in `entities/request`; invoice and stock workflows remain vertical slices. All new copy is VI/EN, all money uses existing decimal helpers, and permissions remain server checked.

## Execution ledger

- [x] Read AGENTS.md, ARCHITECTURE.md, UI_UX_DESIGN_GUIDELINES.md and current API changes.
- [x] Validate live Swagger and regenerate Orval client (sandbox spawn limitation resolved by approved escalation).
- [x] Evidence: shared completed-file uploads and readers, correct purposes, optional external-work notes and conditional proof for provisioning, departure/transfer cancellation, SaaS, seats/key caps, devices, renewals and out-of-process revocation. Focused payload/upload/applicability scenarios pass; see area reports.
- [x] Invoices: current prefill/missing cells, destination context, exact FX metadata/rate table, confirmation/deadline display and filters. The reported silent preview failure was reproduced and corrected; see the dedicated invoice-preview report.
- [x] Stock: monthly review, assigned idle tasks/outcomes, filters/paging/permissions and uncertain-write recovery. The new stock suite has nine passing scenarios; live monthly review/task lists were checked.
- [x] Requests: same-application source picker in personal requests/ticket items, sole-source preselection plus explicit replacement confirmation, selectable informational revocation warnings, specific conflict/revision recovery, detail summary and same-subscription grant rejection handling.
- [x] Provisioning SLA: overdue filter and due dates, stock-task and manual-revocation notification destinations.
- [x] MCP Playwright: real IT account, desktop/375px, VI/EN and light/dark. Verified live invoice upload/preview and input errors without submitting a financial invoice; stock monthly/task screens were also inspected. State-changing evidence operations use focused HTTP-boundary tests.
- [x] Verification performed: focused tests, scoped lint/format, final TypeScript and build pass. Repository-wide pnpm check stopped on formatting and is not claimed as passing.

## Final integration evidence

- History-by-history FE coverage is recorded in [the 30/11–05/12 IT Admin matrix](it-admin-history-20261130-20261205-coverage.md). All applicable requirements in these histories have an implementation; Finance/Super Admin-only changes, K3 and Shadow IT are excluded.
- The final audit closed additional gaps: fresh request detail before grant, visible blocked reasons in IT request detail, invoice success `messageText`, preserving/recovering good proofs, dedicated SaaS readers, the total 20-file out-of-process case limit, and server-configured document size validation. Out-of-process document errors use `details.reason`; general evidence errors use `details.problem`.
- Latest audit verification: the final combined run passed **57 tests in 11 files** against the current contract. It covers grant detail, request blocked reasons, invoice flow, shared evidence recovery/readers and dependent SaaS/departure/transfer/device/renewal/reconciliation forms. The final OOP error-shape regression was reproduced failing and corrected; the two affected files also passed 28 tests independently. Scoped ESLint, Prettier and `git diff --check` passed. The latest build passed with 262 chunks and largest client chunk 436.12 kB. The earlier results below describe previous verification stages.
- Final full `pnpm typecheck` after the OOP error-shape fix passed with exit 0. The final combined test run and build above are also after that fix.
- Follow-up per-button/event verification: [button/API ledger](it-admin-button-api-verification-20261205.md), **218/218 tests in 25 selected files passed**, final full TypeScript passed after completing the renewal fixture DTO, scoped ESLint/format passed. This adds runtime FE evidence; it does not claim every legacy role button or every backend transaction was exercised.
- New focused tests use the current 04/12 API documentation and the user's latest money rule, not historical expectations. The latest money/invoice run passed 58 tests in five files. Separate runs passed current upload, device/SaaS/renewal/departure/transfer/reconciliation, stock and returned-request recovery scenarios; their exact coverage is in the area reports.
- The shared money rule is now zero inclusive and one trillion exclusive. Invoice unit price and goods amount retain their documented positive-only business checks, with visible field errors. Tax accepts zero.
- Independent read-only review found and prompted fixes for stale AI-prefilled values, incorrect revocation-source blocking, missing replacement confirmation, and returned-request withdrawal recovery. Withdrawal now confirms server state before navigating.
- Live browser: invoice preview returned HTTP 200 with uploaded PDF and zero taxes. The preview showed actual entered fields and the file. Editing invalidated it and disabled Finance submission. Invalid values were red, described and focused. A token-expiry 401 during document declaration was recovered by the existing refresh flow; uploads and previews subsequently succeeded.
- The earlier build exceeded the 500 kB client-chunk budget. Invoice/stock views now load lazily; the final build passed with 262 chunks and the largest client chunk 435.47 kB.
- Final `pnpm typecheck` passed (exit 0) after all code changes, including foreign-amount validation and corrected test role-query options. Final scoped ESLint, Prettier and git diff checks also passed.
- Protected AGENTS.md, ARCHITECTURE.md and UI_UX_DESIGN_GUIDELINES.md have no task changes. No commits, deployment, environment edits or demo financial submissions were performed.

## Integration boundaries

Evidence worker owns IT evidence uploads/readers plus applicable action forms and its new `itEvidence` translations. Invoice worker owns `it-admin/purchases` and `itInvoices` translations. Stock worker owns a new `stock-review` slice and its new `itStock` translations. Main agent owns namespace registration, navigation/screen wiring, request plan switching, SLA view, generated compatibility, notifications, browser validation and integration checks.

Each worker records exact files and tests in `docs/it-admin-<area>-20261205-report.md`. No worker edits generated output, protected docs, `.env`, another worker's files or namespace registration. Test high-impact payload/permission paths before implementation; use the existing design system and query invalidation patterns.
