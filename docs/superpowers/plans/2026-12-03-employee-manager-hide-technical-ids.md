# Hide Technical IDs in Employee and Manager

> **For agentic workers** — Terra uses `superpowers:executing-plans` and `superpowers:test-driven-development` for the implementation. Root runs tests sequentially and verifies the real screens through MCP Playwright. Sol reviews the final diff.

**Goal** — Remove technical record identifiers from user-facing content in Employee and Manager while retaining the identifiers needed to operate on the correct records.

**Architecture** — Resolve display labels in the role feature from typed data already available to the screen. Use a translated fallback when a matching label is unavailable. Retain technical identifiers in route parameters, query keys, React keys, selections, and request bodies.

**Tech stack** — React, TypeScript, i18next, Orval, Vitest, MSW and MCP Playwright.

## Global constraints

- Code scope is limited to Employee, Manager, and their tests and VI/EN translations. Preserve pre-existing changes. Shared entities, generated files, other roles and protected project guides are read-only.
- Preserve operator-facing codes such as employee codes (`NV-…`), issue codes (`BM11-…`), business request references (`REQ-…`) and asset tags. An internal database ID stays internal even when its full value would fit in a pill, tooltip or text field.
- Remove display fallbacks that use typed internal identifiers. Preserve free-form business reasons, quotations, messages and notes. Avoid global transformations of arbitrary backend text.
- Shared `TicketDecision` is outside scope and has no Employee or Manager caller. `TicketReference` already renders a position and count and retains its UUID in navigation only.

## Task 1 — Use readable labels in Manager

**Files**

- `app/features/dashboard/manager/team-requests/components/manager-analysis-queue.tsx`, `manager-need-queue.tsx`, `manager-decision-analysis.tsx`, `manager-analysis-pairs.tsx`, `manager-ticket-need-decision.tsx`, and `manager-cross-check.tsx` in the same component directory.
- `app/features/dashboard/manager/team-requests/views/manager-ticket-detail.tsx` for the ticket label map and `app/features/dashboard/manager/team-requests/hooks/submit-manager-need-selection.ts` for mismatch display data.
- `app/shared/i18n/locales/vi/manager-analysis.ts` and `app/shared/i18n/locales/en/manager-analysis.ts`. Use existing role keys where appropriate.

- [x] Reproduce the leak. Root observed the same technical request UUID twice in findings on a live Manager ticket. The red run across three relevant test files produced four failures and 22 passing tests. A live Employee request detail showed no UUID.
- [ ] In the assessment list and manual annotation, use matched application metadata. For group beneficiaries, use a human label only when its identity matches the `requestId` and `employeeId` represented by that annotation. If metadata is missing, render a localized generic label and retain the assessment level and finding.
- [ ] For ticket findings, questions, policy checks, evidence and pair comparisons, pass a `ReadonlyMap<string, string>` keyed by the ticket item's `requestId`; resolve each entry from its matching application/plan and documented item position. Use a translated ordinal when a matching known position is available and a generic item fallback otherwise. Preserve different item identities even when application names match.

```tsx
const label = itemLabels.get(requestId) ?? translate('analysis.unknownItem')
return <span>{label}</span>
```

- [ ] In the ticket decision selector and cross-check dialog, use matching item/person names, position or translated fallback. Stop populating `requestName` from a request UUID in the submit helper. Keep `requestId`, `employeeId` and `questionCode` in the decision/confirmation payload as required by the backend.
- [ ] Review title, tooltip, visible text, copy actions and accessible names. Keep routing identity in callbacks and use location/selection by ID. Manager's live request lookup already routes through the request table. Employee's live detail and privacy are checked for regression; old preview-only `REQ-…` and live `BM11-…` codes are business references.

## Task 2 — Verify the display and workflow

- [ ] Root runs the four focused suites below. Test with UUID-like data and assert readable labels in visible text and accessible names. Assert ticket navigation still receives the original UUID and that a confirmation still sends the correct UUID even when the label uses a fallback.

```powershell
$slice = 'app/features/dashboard/manager/team-requests'
pnpm exec vitest run "$slice/manager-analysis-queue.test.tsx" "$slice/manager-need-queue.test.tsx" "$slice/manager-decision-analysis.test.tsx" "$slice/manager-cross-check.test.tsx"
```

- [ ] Sol reviews the final scoped diff for display/API separation, request-to-label matching, translated fallbacks and preservation of existing Employee and Manager work. Root runs `pnpm typecheck` and the appropriate repository checks.
- [ ] Root reopens the live Manager ticket and its analysis popup. Check findings, evidence, comparisons and navigation for readable labels and original request behavior. Reopen Employee request detail and an issue/list surface when demo data permits. Verify a business code remains visible and there is no raw technical ID in rendered text or relevant accessible labels. Record actual outcomes and cases without live data.
