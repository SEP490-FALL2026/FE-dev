# Offboarding submit buttons: frontend contract verification, 2026-12-05

Added `app/features/dashboard/it-admin/offboarding/offboarding-button-contract.test.tsx` with 14 cases for the real `OffboardingActionDialog` submit buttons. Production files, shared files, generated client, localization, protected documentation and existing dirty changes were preserved. No backend writes, browser tools, sandbox escalation or TypeScript compiler run were performed in this workstream.

## Sources and method

Compared the current `../docs/Figma UI-UX/API-Integration/flows/provisioning-evidence-files.md` route/purpose table and optional-note rules with `reference/personnel-offboarding-notices.md` sections `offboardingCaseRecordAccountLock`, `offboardingCaseOpenRevocations` and `offboardingCaseRecordMailboxLock`.

The tests retain the real form, generated write hooks/functions, TanStack mutations and shared Axios mutator. An isolated Axios adapter records method, URL and JSON body and returns an in-memory success response; no request leaves the process. Only translations and evidence upload state/UI are mocked. A real `QueryClient` is provided. The cancellation evidence query stays disabled because these three actions have no cancellation request ID. `canAct` is passed explicitly by the test, so it verifies the child gate, not the correctness of the parent's access lookup.

All direct-submit negative assertions run inside asynchronous `act` to flush mutation work before asserting no request. Submit buttons are selected by `type=submit`, which remains stable when pending text changes to `saving`.

## Button, event, API and payload ledger

Every endpoint below uses `POST /api/v1/offboarding-cases/{caseId}` plus the suffix shown. Fixture evidence IDs stand for already completed uploads; the suites do not test real document upload or backend UUID validation.

| Button / event                                                      | Operation and suffix                                | Payload / expected gate                                                                                                                     | Tests / result                                                                                                                            |
| ------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Confirm account lock (`action.kind = lock`)                         | `offboardingCaseRecordAccountLock`, `/account-lock` | `evidenceDocumentIds`; uploader requested with `ACCOUNT_LOCK_EVIDENCE`; blank optional `note` omitted                                       | `lock submits completed proof with the documented purpose and no optional note` — PASS (root scoped Vitest run)                           |
| Confirm manual mailbox lock (`action.kind = mailbox`)               | `offboardingCaseRecordMailboxLock`, `/mailbox-lock` | `evidenceDocumentIds`; uploader requested with `MAILBOX_LOCK_EVIDENCE`; blank optional `note` omitted                                       | Corresponding `mailbox submits...` — PASS (root scoped Vitest run)                                                                        |
| Account/mailbox note entry and confirm                              | Corresponding lock endpoint                         | Trimmed optional note accompanies proof; empty field is not required                                                                        | Two `trims and preserves an optional note alongside proof` cases — PASS (root scoped Vitest run)                                          |
| Account/mailbox confirm with missing proof                          | Corresponding lock endpoint                         | Button disabled despite nonempty note; direct form submission makes no request                                                              | Two `blocks missing proof despite a text note, including direct form submit` cases — PASS (root scoped Vitest run)                        |
| Account/mailbox confirm while upload pending                        | Corresponding lock endpoint                         | Button disabled; direct form submission makes no request                                                                                    | Two `blocks pending proof including direct form submit` cases — PASS (root scoped Vitest run)                                             |
| Account/mailbox confirm without access                              | Corresponding lock endpoint                         | Completed proof cannot bypass `canAct = false`                                                                                              | Two `cannot act despite completed proof when access is denied` cases — PASS (root scoped Vitest run)                                      |
| Confirm opening selected revocations after account lock is recorded | `offboardingCaseOpenRevocations`, `/revocations`    | `assignmentIds` only; no `accountLock`, top-level `evidenceDocumentIds`, or note; uploader absent and `upload.ready = false` does not block | `open revocations after account lock submits selected assignments without accountLock or evidence fields` — PASS (root scoped Vitest run) |
| Confirm opening all revocations                                     | Same revocations endpoint                           | `{}`; absent assignment selection, account lock, evidence and whitespace-only note are omitted                                              | `open all revocations omits optional assignments, account lock, evidence and blank note` — PASS (root scoped Vitest run)                  |
| Revocations note entry and confirm                                  | Same revocations endpoint                           | Selected assignments and trimmed optional task note; no evidence                                                                            | `open revocations preserves a trimmed optional task note without evidence` — PASS (root scoped Vitest run)                                |
| Confirm revocations without access                                  | Same revocations endpoint                           | `canAct = false` disables button and blocks direct submit                                                                                   | `open revocations cannot submit when its parent access decision is denied` — PASS (root scoped Vitest run)                                |

## Parent opener tracing and contract distinctions

The tests mount the dialog directly and click its actual confirm button. Parent opener buttons are source-traced, not clicked in this suite:

- `offboarding-case-status.tsx` exposes the account-lock opener only when the case is open and `accountLock` is absent; disables it when inactive.
- The mailbox-lock opener is available only when the case is open and `mailboxLock` is absent; disabled when inactive, account lock is absent or personal account revocation work blocks it.
- `offboarding-details.tsx` computes active access from authorization, different employee, loaded detail, `accessBlocked = true`, open case and noncancelled state. Its selected-revocations button additionally requires an existing account lock, eligible selected rights and a settled rights query before opening the dialog.

The documented API also supports **combined** account lock and opening revocations via `accountLock: { evidenceDocumentIds, note? }`. That block requires `ACCOUNT_LOCK_EVIDENCE` only when present. This UI uses separate account-lock recording first; it does not offer the combined path. Its normal existing-lock revocation body correctly omits `accountLock`. Although the child initializes an unused upload hook with `CANCELLATION_EVIDENCE` for `revoke`, it renders no uploader and transmits no evidence field. These tests do not claim a cancellation-purpose upload occurs during revocation.

## Verification and explicit limits

- Scoped Prettier formatting and ESLint passed for the new test file. Root executed the suite in its authorized test environment: all 14 cases passed.
- The new test file is below the repository's 500-line limit.
- No production mismatch was established by these checks and no production fix was made.
- Not covered here: document declaration/storage upload/completion and purpose validation by backend, file limits, persistence, backend authorization, case closure, mailbox system recording or repeat-call idempotency, network error feedback, retries, cache invalidation correctness, browser layout/locales, real parent opener clicks and lifecycle/access queries, simultaneous account-lock-plus-revocations submission, or cancellation forms. Existing cancellation tests are separate; they are not counted as these 14 cases.
- K3 and Shadow IT remain excluded.
