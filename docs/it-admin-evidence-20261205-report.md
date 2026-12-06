# IT Admin evidence integration — 2026-12-05

## Shared upload and reading

- Shared `useItEvidenceUpload(purpose)` and `ItEvidenceUpload` now require at least one completed file. The upload sequence uses generated document declaration/completion clients and a direct object-storage PUT without backend credentials.
- Accepts 1–3 PDF/PNG/JPEG/WebP evidence files; MIME, extension, filename, empty-file and count checks run before declaration. The document declaration enforces the organization's current file size limit, with `DOCUMENT.TOO_LARGE` displayed at the upload field using the returned `maxBytes`. A learned limit also blocks oversized subsequent selections. PURCHASE_DOCUMENT accepts PDF/PNG/JPEG with up to 20 files; out-of-process closure reduces the selectable count by existing Finance attachments.
- Each selected file has uploading/ready/error state. Completion retries DOCUMENT.UPLOAD_PENDING and reconciles DOCUMENT.NOT_AWAITING_UPLOAD through documentGet. Failed files do not contribute IDs. Unmount aborts pending upload work.
- Evidence rejections appear at the upload field using bilingual local messages. Rejections now inspect each selected pending document, retaining good proofs and isolating only files confirmed unusable. `NOT_READY_TO_ATTACH` can recover through completion; unavailable status reads retain the files and block submission until a new status read succeeds. Attached/unreadable files cannot be replayed as valid proof. Other mutation failures preserve uploaded evidence.
- `ItEvidenceFiles` reads immutable attachments by owner through generated evidence-file APIs, supports pagination, and requests a fresh short-lived link on each open without persisting URLs. SaaS issues use the dedicated SaaS list/link routes, which allow IT viewers without generic owner authorization. The shared evidence query-key prefix remains unchanged for mutation invalidation. Existing task-specific provisioning evidence reading remains in place.
- Added bilingual `it-evidence.ts` resources; namespace registration is integrated by the coordinating agent.

## Core workflows covered

- Provisioning grant/revocation completion (including ALREADY_GONE and K1 checklist) and standalone access cut: correct purpose and completed-file gating; notes/evidence/access evidence optional. Claim/retry/failure and other task actions remain usable without evidence files. Required failure and key-withdrawal reasons remain required.
- Departure account lock and manual mailbox lock: completed files with the matching purpose, optional notes.
- Opening departure revocations after an existing account lock sends no proof field or accountLock block, as required for that path.
- Departure cancellation/line closure: scans all pages of the case's employee-scoped open grant tasks. Only a matching IN_PROGRESS grant requires CANCELLATION_EVIDENCE; otherwise evidenceDocumentIds is omitted. Applicability is refreshed immediately before submission. The case endpoint is explicitly scoped to the departing person in `reference/personnel-offboarding-notices.md`, offboardingCaseOpenGrantTaskList.
- SaaS issue RESOLVED and duplicate: SAAS_ISSUE_EVIDENCE required; resolution/reason optional. Other transitions omit the evidence field. WAITING_REPORTER still requires its message.
- Seat purchase/correction/reduction: SEAT_CHANGE_EVIDENCE required; correction/reduction notes optional. Purchase keeps vendor-order evidence separate from the invoice workflow.
- License activation-cap increase: LICENSE_KEY_EVIDENCE required; note optional.
- Transfer cancellation/line closure: added a queue of open GRANT/GROUP_GRANT requests from the employee's previous department. It filters exact beneficiary identity, scans every group-line page, and uses the selected request/line's EXECUTING state for evidence applicability (open grant tasks remain EXECUTING through queued retries/failures). A pre-submit refresh blocks stale decisions. BENEFICIARY_TRANSFERRED always includes its required decision note; files are omitted when no grant task exists.
- Out-of-process REVOKED: immediate shared PURCHASE_DOCUMENT uploads support the reference contract's total 20-file limit including Finance attachments, matching documentIds and inline evidence errors. The closure note and renewalCancelled confirmation remain required. Other outcomes do not include files.
- Reader entry points added for departure cases, SaaS issues, subscription line ledger details and license keys. Mutation invalidation includes corresponding evidence lists.

## Verification

- Shared upload tests cover all ten evidence purposes, completed upload lifecycle, no-files gating, excessive file selection, failed uploads and rejected attached files.
- Follow-up tests cover keeping good proofs when another is attached, completing a recoverable not-ready proof, retaining files during a 503 status read, and the dedicated SaaS reader/link with existing cache invalidation.
- Final independent review found the OOP-specific `details.reason` shape differs from generic evidence `details.problem`. The shared hook now handles both documented shapes; the new recovery scenario failed before the fix and passed afterward. Root's final hook/reconciliation run passed all 28 tests.
- SaaS scenario tests cover conditional payloads and optional notes.
- Departure applicability tests cover a matching grant on a later page, queued grants and unrelated requests.
- Transfer scenario tests cover request/line payloads, absent/completed proof, required transfer reason, approved lines without a task, stale state rejection, and exact employee selection on later group-line pages. Reconciliation tests cover REVOKED proof gating, multiple completed document IDs and the case-wide attachment limit.
- This worker's Vitest invocation could not start because Vite config loading hit Windows `spawn EPERM`; the coordinating agent runs these tests under its approved command. No escalation was attempted by this worker.
- Prettier completed on touched implementation/test/resource files; `git diff --check` passed. Targeted ESLint passed across all core files (the final test-label fix was checked separately after the broader pass).
- No full TypeScript check, pnpm check, Playwright, generated-file edits, environment edits or protected documentation edits were performed by this worker.

## Coverage limits and handoff

- Device and renewal evidence workflows and their scenario tests are implemented by the other assigned worker; their verification belongs to the coordinating agent's final report.
- Request-detail evidence entry points, standalone completed-task evidence navigation, namespace registration and existing plan-switch behavior are coordinated separately.
- The current departure screen uses the existing-account-lock revocation path. Combined accountLock creation inside openRevocations has no UI path added here.
- The 24-route #157 table was checked against implemented form families: three provisioning, two cancellation, one out-of-process closure, three departure locking/revocation routes, two renewal, seven device, two SaaS, one key-cap and three seat routes. Combined accountLock in openRevocations is optional and omitted by the UI because it records account lock separately first.
- Upload size uses authoritative document declaration rather than an assumed 10 MB cap. The parameter-list route permits only Super Admin and Finance; no IT request to it is added. Tests cover declaration accepting a file above the default and rejecting a file with a localized field error and the server's configured limit while preserving other proofs. Before-attachment preview is available as a backend capability but is not an explicit item in the evidence UI checklist; no preview control is added. Direct object-storage CORS and live attachment/link behavior were not exercised; lack of a live write test is not a missing implementation.
- Follow-up static audit confirmed the out-of-process closure reference allows up to 20 document IDs including existing attachments. The earlier three-file selection restriction is removed for PURCHASE_DOCUMENT only; focused tests cover four-file upload/submission, the global 20-file cap, and remaining capacity after Finance attachments.
- K3 and Shadow IT remain outside scope.
