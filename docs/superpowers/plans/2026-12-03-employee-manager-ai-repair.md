# Employee and Manager AI Integration Repair

> **For agentic workers** — Terra implements the steps in order using `superpowers:executing-plans` and `superpowers:test-driven-development`. Root runs every verification command and the live MCP Playwright checks. Checkboxes record the handoff points.

**Goal** — Repair the Manager decision-analysis queue and cards and verify the Employee device-usage flow against the current backend contract.

**Architecture** — Use the generated Orval operations through the shared Axios client and TanStack Query. Manager's manual NEED queue owns decision eligibility. The assessment list owns its own server pagination and filters. The Employee privacy screen uses the shared device entity for self-service telemetry.

**Tech stack** — React 19, React Router 7, TypeScript, TanStack Query 5, Orval, Axios, Vitest, MSW and MCP Playwright.

## Global constraints

- Work in `FE-dev-main/`. Preserve the existing money, finance and localization changes in the dirty worktree. Do not commit or change protected project guides, generated files, external API docs, credentials or local environment files.
- Keep dependencies flowing `routes -> features -> entities -> shared`. Use i18n for UI strings and update VI/EN together. Keep handwritten source files at 500 lines or fewer, views below 400 and components below 300. Use existing responsive workspace primitives and a single primary action per surface.
- Current API sources are `../docs/Figma UI-UX/API-Integration/flows/ai-assist.md` §§1–4, 8–9, `reference/ai-assist.md`, `flows/paid-access-request.md`, `flows/request-tickets.md`, `flows/ai-collector-device.md`, `reference/devices-and-ai-usage.md`, and the Wave 5 and Wave 8 change notes in that same API docs directory. The assessment contract is web-only for active NEED/SPEND holders. Employee uses self-service device telemetry. Manual decision permissions and policy checks always apply.
- All tests and the dev server belong to root. Terra prepares regression cases and sends root the commands for the failing and passing checks. Root runs checks sequentially. Live write cases use a disposable demo record in the authorized environment when one is available.

## Source map and history

- The source lives in `app/`. `root.tsx` and `providers/app-providers.tsx` set up React Router, auth, i18n, Query and toast. `routes.ts` connects public auth/home and six guarded role routes. Each dashboard route delegates via role entry → `dashboard-page.tsx` → role `*-screen.tsx`. Budget and Super Admin personnel also have dedicated subroutes.
- `features/dashboard/employee` owns overview, requests, software, privacy, issues, handovers and notifications. `manager` owns overview, team requests and personal requests, personnel, department software, access review, ghost seats and annual budget. Other role slices live under `approvals`, `finance`, `it-admin` and `super-admin`. Cross-role domains live under `entities`, including device, request, policy, notification, budget, personnel, license, software and user. `shared` owns API transport and generated contracts, localization, UI, formatting, config and theme.
- Manager starts at `/dashboard/manager?tab=team-requests`. `manager-screen.tsx` routes list access via `manager-live-request-lookup.tsx` into `ManagerNeedQueue`. `manager-live-request.tsx` dispatches eligible individual and group actions to `ManagerNeedForm` and `ManagerGroupDecisions`. `manager-ticket-detail.tsx` hands the ticket to `ManagerTicketNeedDecision`. `manager-need-selection-dialog.tsx` and `submit-manager-need-selection.ts` own multi-selection decisions and policy confirmations.
- Employee opens `/dashboard/employee?tab=privacy`. `employee-live-privacy.tsx` mounts `MyDevicePrivacy` from `app/entities/device`, also used by IT Admin. The legacy `data-usage` and `data-export` URLs resolve here. `employee-device-software.tsx` is a separate installed-software inventory. Employee request assessments (`live-request-assessment.tsx`) display the IT assessment, a different contract from AI decision analysis.
- Super Admin flags use the `reminders` operating-parameter slice and BE list/set/history, including `AI_ENABLED`, `AI_PROVIDER_MODE`, `AI_APPROVER_ASSIST_ENABLED`, `AI_INVOICE_READING_ENABLED` and `AI_FINANCE_RECONCILIATION_ENABLED`. Manager learns state from `modelStatus`. The audit detail currently has provisioning evidence and no AI invocation viewer. IT invoice reading, Finance reconciliation, and Spending Approver actions live under their owning slices and are reference paths for this work.
- FE history from 19 Nov through 3 Dec: `0f77684a`/`66ced6fa` restored source Nov 23. `2db54329`, `7f8b5983` and `11a8661e` updated request workflows and contracts Nov 29–30. `f8f538c9` and `9160d6fd` wired AI into approval flows Dec 1. `3ae2297f` changed Employee/Manager create and batch presentation Dec 2. `b259f865` wired Super Admin flag labels and policy restrictions. `d7d2a85f` added the unfinished Manager queue/card, feedback and decision wiring that reached HEAD through `ab2cc033`. `5d0014d5` reset seven generated files outside `ai-assist`. The generated AI models in HEAD already have `levelLabel`, `pairs` and `ticketRef`.

## Task 1 — Repair assessment queue filtering, pagination and navigation

**Files**

- Modify `app/features/dashboard/manager/team-requests/components/manager-analysis-queue.tsx` and `manager-need-queue.tsx` in the same directory.
- Modify `app/shared/i18n/locales/en/manager.ts` and `app/shared/i18n/locales/vi/manager.ts` for changed labels and accessibility strings.
- Extend `app/features/dashboard/manager/team-requests/manager-analysis-queue.test.tsx`.

The modal currently maps the manual queue's current `requests` and filters the current AI page per requested row. Pages and ordering are independent. The filter therefore only removes decorations and an assessment can disappear when its matching manual row is on another page. The manual table currently shows none of the available assessment annotations.

- [ ] Extend the MSW test to return one NEED row from outside the manual page, one SPEND row, and a NEED ticket row with nonzero `policyPassed`. Change the level and open page 2. Assert the list contains the actual returned NEED row, excludes mismatched and SPEND rows, renders the score and follows the returned ticket UUID. Assert `truncated` shows the bounded-filter note, and an empty result never hides the manual table. Preserve the test proving no detail requests fire until a row is opened.
- [ ] Root runs `pnpm exec vitest run app/features/dashboard/manager/team-requests/manager-analysis-queue.test.tsx`. Expect the out-of-page row and policy score assertions to fail before the fix.
- [ ] In the assessment list, render the server page directly using this shape. Use current manual-page data only to supply matching human-readable names and preserve standalone `onAnalysisId` propagation when a manual step ID is actually known. Use the request reference if metadata is absent. Show pagination from the assessment envelope even when a server page has only SPEND rows. The list endpoint has no step-kind filter, so filtering the page locally cannot change server page counts. Use generated enum values for the supported levels. Reset the assessment page on level changes and retain the API's `truncated` notice. The manual table remains independently navigable. Share assessment annotations from the current unfiltered list query with matching manual rows and leave unmatched rows readable, without assuming page indices align or crawling an unbounded queue. Keep assessment preview on-demand, show a link to its decision screen, and route a non-null `item.ticketRef` to the ticket detail. Display `levelLabel` with an i18n `level` fallback, provisional, `mainFinding.label`, and `passed/total` when total is positive.

```ts
const params = { page: analysisPage, pageSize: 20, ...(level ? { level } : {}) }
const assessmentItems = envelope.items.filter((item) => item.stepKind === ANALYSIS_STEP_KIND.NEED)
const assessmentKey = (item: (typeof assessmentItems)[number]) => `${item.requestId}:${item.employeeId ?? ''}`
```

- [ ] Root reruns the same suite. All cases should pass. Check the assessment list via both the existing modal and normal manual-queue navigation.

## Task 2 — Repair card polling and feedback lifecycle

**Files**

- Modify `app/features/dashboard/manager/team-requests/components/manager-decision-analysis.tsx`. Move query timing and error state into `app/features/dashboard/manager/team-requests/hooks/use-manager-decision-analysis.ts` if needed to keep the card below its component limit.
- Modify `manager-need-form.tsx`, `manager-group-decisions.tsx`, and `manager-ticket-need-decision.tsx` in that slice for card activation and identity, plus `/en/manager.ts` and `/vi/manager.ts` for copy.
- Create `app/features/dashboard/manager/team-requests/manager-decision-analysis.test.tsx` or extend `manager-analysis-queue.test.tsx` with lifecycle-specific tests.

`manager-decision-analysis.tsx` starts closed even in the decision screen. Polling stops on the first error and stale IDs can outlive a query identity change. Closing a card disables polling but an already started request still needs cancellation or unmount cleanup. Feedback currently has no contract handling for revoked access or obsolete data.

- [ ] Test MSW `PENDING → 503 → DONE`, `PENDING → 429 → DONE` with `Retry-After`, three transient failures, and 403 `DECISION_ANALYSIS.NOT_STEP_HOLDER`. Use fake time for 3 s/15 s, 15 minute timeout and explicit reload, and check cancellation on close and identity change. Verify that a new ID replaces the old one, the legal decision remains available on errors, and OFF/FAILED stay readable without polling. Test feedback with an exact finding/fact payload, a group `employeeId` query parameter, trimmed optional note, success disabling duplicates, 403 invalidating the queues and 404 recovering the current card without replaying the feedback write.
- [ ] Root runs the focused Manager analysis test. Expect first transient 503 to stop polling and feedback revocation to leave the card visible before repair.
- [ ] Activate cards by default when the eligible single/ticket decision screen opens. Preserve explicitly selected assessment preview on the queue. Group cards use the request ID plus the selected beneficiary ID and only run within the active holder's lines. Prefer generated card keys + AbortSignal and one polling lifecycle per open card identity. Include current locale in the card/list query cache identity or invalidate localized results when language changes. Use the existing shared Axios `Accept-Language` and retry-delay helper.

```ts
const elapsed = Date.now() - startedAt
const wait = elapsed < 120_000 ? 3_000 : 15_000
const interval = elapsed >= 900_000 ? false : Math.max(wait, retryAfterMs ?? 0)
```

- [ ] Run normal intervals only in `PENDING`. Treat network/429/5xx as bounded transient failures, retain the last rule snapshot, honor `Retry-After`, reset failure count after success and stop after three consecutive failures. Stop for terminal errors or when a card closes, unmounts or changes identity. Disable background polling. At timeout retain the rule snapshot and offer an explicit fresh cycle. A non-holder 403 clears the visible card and its audit ID, invalidates manual and assessment queues and does not retry. A not-found 404 clears the stale ID and exposes a read refresh without an automatic loop. Feedback 403/404 follow corresponding read recovery. Never retry a feedback write automatically. Keep a successfully recorded target disabled on the current card revision.
- [ ] Root reruns the focused suite and verifies that neither a standalone read-only view nor an Employee mount issues a Manager analysis request.

## Task 3 — Render decision context and preserve mutation semantics

**Files**

- Modify `manager-decision-analysis.tsx`, `manager-need-form.tsx`, `manager-group-decisions.tsx`, `manager-ticket-need-decision.tsx`, `manager-need-selection-dialog.tsx`, and `hooks/submit-manager-need-selection.ts` only where the card lifecycle affects their existing contracts.
- If rendering approaches the component limit, extract `components/manager-decision-analysis-evidence.tsx` within the same slice. Update VI/EN Manager translations for new static labels.
- Extend `app/features/dashboard/manager/team-requests/manager-cross-check.test.tsx` and `manager-bulk-need.test.tsx` within the same directory.

- [ ] Test a ticket card with `pairs` and two item-scoped findings/facts, a rule finding with a relationship/quote, fact source and timestamp, and a suggested return question. Expect quotes, evidence and request-scoped feedback to stay associated with their source items. Exercise decisions on a standalone record, a one-beneficiary group submission and a ticket. Assert the latest viewed ID is optional, OFF omits it entirely, and a policy cross-check resubmission preserves the actual first body and adds only the confirmed pairs. Include one missing `heldPlans` case to retain the `heldPlanName` fallback.
- [ ] Root runs `pnpm exec vitest run app/features/dashboard/manager/team-requests/manager-analysis-queue.test.tsx app/features/dashboard/manager/team-requests/manager-cross-check.test.tsx app/features/dashboard/manager/team-requests/manager-bulk-need.test.tsx`. Expect the new evidence and ticket-pair cases to fail before repair.
- [ ] Render server-localized copy and `levelLabel`, show simulation and provisional labels when applicable, render `sourcesChecked`, `policyChecks`, findings, confidence, `facts[].sourceKind`/`computedAt`, model quotations, `questions[].byModel`, and ticket `pairs` with their two item references. Reuse existing item names where available. Add a copy or explicit fill action for suggested return questions. Do not turn AI output into a verdict or a new policy gate.
- [ ] At submission include one audit ID only when it matches the reviewed route identity. A group DTO has one top-level ID, so include it only when exactly one submitted beneficiary matches the viewed beneficiary card. A ticket uses the ticket-card ID. Capture the submitted body once for the `422 POLICY.CROSS_CHECK_UNCONFIRMED` single/group retry or `200` ticket results `SKIPPED/CROSS_CHECK_UNCONFIRMED`; preserve it when submitting confirmations. Invalidate `decisionAnalysisList` as well as existing NEED/record query keys after a successful decision and invalidate only the list when a card transitions to `DONE`.

```ts
const body = { ...decisionBody, ...(currentAnalysisId ? { analysisId: currentAnalysisId } : {}) }
const confirmedBody = { ...firstSubmittedBody, confirmations: approvedPairs }
```

- [ ] Root reruns the focused suite and checks that cross-check still works with AI OFF. For a ticket/selection with mixed results, a successful item must never be sent twice on one retry.

## Task 4 — Verify Employee privacy and live role behavior

**Files**

- Verify `app/features/dashboard/employee/employee-screen.tsx`, `profile-privacy/views/employee-live-privacy.tsx`, `app/entities/device/components/my-device-privacy.tsx`, `my-device-usage.tsx`, `my-device-tool-status.tsx`, `my-device-stop-request.tsx` and `app/entities/device/hooks/use-device-acknowledgement.ts`. Change only a proven contract regression in its owning file.
- Use existing `app/entities/device/device-stop-request.test.tsx` and `app/features/dashboard/employee/employee-support-api.test.tsx` for targeted regression testing. Shared device components also serve IT Admin.

- [ ] Verify Employee privacy loads self-service devices and current notice. Detail usage and quota endpoints use device IDs. Acknowledgement and stop requests use registration IDs. Stop request `{}` returns 201 for either `OPEN` or `INVALID` and the UI branches on `state`; pending follows `stopRequestPending`. Usage displays counts, coverage and quota fields with the contract null fallbacks. Record any specific reproduced gap before changing code. Existing permissions and self-service behavior stay in place.
- [ ] Root runs `pnpm exec vitest run app/entities/device/device-stop-request.test.tsx app/features/dashboard/employee/employee-support-api.test.tsx`, `pnpm typecheck`, and `pnpm check` from FE root. Record any existing unrelated failure separately with the command and baseline evidence.
- [ ] Root uses real MCP Playwright to sign in as Manager, load the normal queue, apply an assessment level, open an eligible request, inspect level/copy/evidence and confirm the manual flow remains available. Where suitable demo records exist, verify one group beneficiary query, a ticket detail, and OFF or PENDING/DONE from actual network responses. Check no requests go to removed `/ai/access-request-summaries*` routes. Repeat as Employee on privacy usage and quota and verify the role never calls decision-analysis APIs. Check the Super Admin AI parameter grouping without modifying flags solely for a smoke test. Capture only sanitized endpoint paths, status codes and visible results.

## Review gate

Review `git status --short` and the scoped FE diff against the recorded baseline. Every source change should belong to the three Manager tasks or a reproduced Employee telemetry defect. Report verification commands actually run and any live cases that lacked an eligible demo record or an AI mode needed to observe them.
