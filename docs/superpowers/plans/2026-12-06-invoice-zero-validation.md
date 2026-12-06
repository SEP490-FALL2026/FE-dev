# IT invoice zero amounts implementation plan

**Goal:** Accept nonnegative invoice amounts and consistently show invalid fields with red borders and error descriptions.

**Architecture:** Existing invoice draft validators, form fields and mutation hook; isolate BE error mapping in the purchases slice. Shared money components and other workflows retain their behavior.

**Approved scope:** IT Admin invoices only, explicitly confirmed by the user. No generated API, protected rule document or backend changes.

- [x] Back up the current dirty invoice slice and translations before editing.
- [x] Add failing behavioral tests for zero amounts, foreign zero conversion, negative/required field errors, BE field/issue paths and unrelated-error preservation. Six failures reproduced before the fix.
- [x] Accept zero in invoice amounts/conversion and update VI/EN descriptions; preserve existing quantity/rate/precision/upper bounds.
- [x] Connect native blur errors, edited blank fields and BE validation to the correct controls without clearing unrelated errors.
- [x] Run invoice tests, typecheck, lint/format and check; verify the real UI and real BE preview using the authorized PDF/account; report any BE rejection honestly. Final scoped tests: 124 passed in 13 files, including first-blur required errors. Scoped lint/format and final typecheck passed. pnpm check stops on 37 unrelated formatting warnings. Real preview accepts the FE request but BE returns 422 MONEY_OUT_OF_RANGE at netAmount=0; UI shows the error on that field. Report: docs/it-admin-invoice-zero-validation-20261206-report.txt.
