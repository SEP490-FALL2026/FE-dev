# IT Admin invoice flow implementation plan

**Goal:** Complete the existing IT invoice UI against the deployed BE 47b999637 contract.

**Architecture:** Generated REST query hooks, typed enums in purchases, URL-backed section/filter/detail navigation, existing invoice form, shared notification mapping and dashboard. Preserve existing workspace changes.

**Approved scope:** Invoice task list/detail/submit hints, task notifications/dashboard, invoice details and resubmission links, preview allocation, tests and report. No Finance business-rule changes, MF-5, removed reconciliation page, or backend writes.

## Tasks

- [x] Backup existing generated files and scoped sources under workspace scratch, validate live Swagger, regenerate the API client, and inspect the generated delta. Retain live generated invoice-tasks/dashboards/purchase-invoices/purchase-invoice-readings/exchange-rates; preserve backed-up unrelated tags to avoid changing other workstreams.
- [x] Implement saved invoice fields and resubmission/source navigation with failing-first integration coverage.
- [x] Implement invoice task enums, list/detail UI and URL navigation with failing-first integration tests for filters, pagination, direct links, OPEN/DONE/overdue/error, and submit hints for REQUEST/SUBSCRIPTION/LICENSE_LOT.
- [x] Connect task notifications and dashboard cards with behavioral tests.
- [x] Refresh invoice task/dashboard caches after invoice submit/resubmit; complete preview allocation display and tests for write failures/uncertain outcomes where necessary. Independent review found the nullable success-response branch skipped refresh; a failing MSW test reproduced it, and the branch now refreshes without showing a success toast or retrying the write.
- [x] Run relevant/full checks, production build, independent review and browser verification; produce an honest completion report listing remaining issues and unverified scenarios. Scoped verification: 13 files/117 tests passed; full typecheck, lint, build and 5 Node checks passed. Full-suite run: 212 files/1,254 tests passed, 26 files/85 tests failed outside invoice test files. Repository check stops at 39 out-of-scope formatting warnings. Browser smoke uses intercepted API, without real BE transactions. Report: docs/it-admin-invoice-flow-20261206-report.txt.

Parallel work is limited to disjoint source files: saved invoice details, notification/dashboard integration, and the main invoice task work. No agent regenerates APIs or edits another workstream's files.
