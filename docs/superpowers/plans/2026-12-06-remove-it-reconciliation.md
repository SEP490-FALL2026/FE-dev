# Remove standalone IT reconciliation — implementation plan

**Goal:** Remove the standalone IT Admin reconciliation page and keep invoice discrepancy inspection inside Purchase invoices.

**Architecture:** Keep existing generated invoice-discrepancy queries. Put invoice-only UI in the purchases slice, remove the former vendor/out-of-process slice and its navigation. Execute inline in the current checkout to preserve the user's existing changes.

**Constraints:** Scope is IT Admin; leave MF-5 implementation, Finance, backend, generated code, and protected repository documentation unchanged. Use VI/EN translations and existing query/pagination components. No commit or deployment.

## Tasks

- [x] Preserve deleted modified reconciliation files in `C:/fe_capstone/scratch/remove-it-reconciliation-20261206`.
- [x] Add invoice integration coverage in `purchases/views/it-invoice-discrepancies.test.tsx`: open the discrepancies section, query OPEN/CLOSED with server pagination, inspect both values and Finance's closure, open the original invoice, and return to invoice history. All three new tests failed before implementation because the invoice section was missing, then passed after implementation (corrected one exact-text assertion for the combined mismatch label).
- [x] Implement `purchases/components/invoice-page-header.tsx`, `invoice-discrepancies.tsx`, and `invoice-discrepancy-detail.tsx`; connect through `ItInvoicesView` using `view=discrepancies` and `discrepancyId` URL parameters. Add invoice-only enums and VI/EN labels.
- [x] Remove the reconciliation navigation key/menu/screen, overview out-of-process card, old slice, and unused `itReconciliation` namespace. Preserve other role screens and shared generated API clients.
- [x] Run purchase and Finance reconciliation tests, typecheck, scoped ESLint and Prettier checks; inspect the final diff and remaining runtime references.

## Verification evidence

- Existing IT invoice button tests and Finance invoice reconciliation tests: 19 passed.
- New invoice discrepancy integration tests and i18n resource/loading tests: 9 passed.
- Scoped ESLint, Prettier, and `git diff --check`: passed.
- `pnpm build`: passed, including client bundle budget (262 chunks; largest 432.52 kB).
- Independent read-only code review: no actionable findings.
- `pnpm typecheck`: passed (exit code 0).
