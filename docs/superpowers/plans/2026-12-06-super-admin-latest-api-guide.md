# Super Admin latest BE guide alignment

**Goal:** Align Super Admin with the current local BE integration guide, prioritizing readable, localized audit records and correct GET behavior.

**Sources:** `../../../../docs/Figma UI-UX/API-Integration/README.md` identifies BE main `47b999637` dated 2026-12-05. Read `roles/super-admin.md`, current `changes/`, `flows/audit-trail.md`, `catalog/audit-actions.md`, `conventions.md`, relevant reference operations, and generated DTOs together. The audit catalog has newer entries than some prose counts; never hardcode a catalog size.

**Constraints:** Follow repository AGENTS/ARCHITECTURE/UI rules. Change only Super Admin behavior and the resources/compatible shared interfaces needed by it. Do not modify generated API, protected rules documents, other role implementations, credentials, or shared environment data. Do not deploy or push. Preserve current branch changes.

## Task 1: Audit data and presentation

- [x] Add behavioral tests for localized actor/resource/status presentation, before/after comparison, exact resource type, unsupported values, and null/zero distinctions.
- [x] Replace raw primary JSON with translated, typed field comparisons; preserve raw data in a collapsed technical section only.
- [x] Present action descriptions, employee/account names, translated roles and actor kinds; cache permitted identity lookups and keep failures local to the row.
- [x] Keep restricted resources within Audit Trail; link only to authorized Super Admin destinations; preserve provisioning evidence.
- [x] Split view/filter/query/table/presentation responsibilities into files below repository limits.
- [x] Use organization +07:00 date boundaries, mutually exclusive prefix/action filters, debounce, actor filter, page sizes 20/50/100, stable pagination snapshot, validation and retry without discarding loaded rows.
- [x] Validate filter request payloads and VI/EN rendered details with MSW integration tests.

## Task 2: Existing Super Admin contract gaps

- [x] Review overview, accounts, organization, personnel, transfers, settings and operating parameters against latest guides.
- [x] Fix confirmed edit-ownership and self-change guards; use current contract operations for supported placement corrections.
- [x] Connect documented company overview metrics using the existing presentation where currently disconnected.
- [x] Translate new operating parameter names/descriptions, keeping Finance-owned values read-only.
- [x] Verify focused tests and leave unrelated client-side joins/refactors out of scope.

## Task 3: Read-only oversight and policies

- [x] Add the documented Super Admin read-only invoice task, vendor discrepancy and out-of-process views using generated GET operations, server filters/paging and localized enums.
- [x] Keep all write controls unavailable in those oversight views.
- [x] Connect Super Admin notification destinations where the new read-only views exist, preserving other roles and explicit null targets.
- [x] Enable documented policy PDF download for Super Admin through a compatible shared interface, preserving existing defaults for other roles.
- [x] Test nullable fields, known/unknown states, GET filters, view navigation and policy download behavior.

## Verification and review

- [x] Review task diffs against their source references and user scope.
- [x] Run relevant Super Admin tests and scoped ESLint/Prettier checks.
- [x] Run full TypeScript check and production build.
- [x] Inspect browser behavior for audit loading/filter/detail/VI/EN where a local authenticated session is available.
- [x] Compare other role directories/generated API/protected documents against baseline `ec2a08ee` and report any pre-existing or remaining limitations accurately.

### Final verification

- Full TypeScript check and production build passed. Client bundle budget: 273 chunks, largest 433.24 kB.
- ESLint and Prettier passed for every changed/new application source file; `git diff --check` passed.
- Full Super Admin plus notification-target sweep covered 40 files / 190 tests. Its only failure was the new request-versus-step PENDING regression while the long-running worker still held the earlier formatter. The corrected formatter then passed its six tests independently; the final fresh audit sweep passed all six files / 17 tests. The other 34 files / 173 tests passed in the full sweep.
- Browser verification used isolated local mock API responses: English and Vietnamese names/statuses, collapsed original data, Escape/focus restoration, and a 390-by-844 mobile dialog passed. No shared backend data was changed.
- Compared against baseline `ec2a08ee`: generated API, protected rule files, and other role directories unchanged. Shared notification changes are confined to the Super Admin branch.
- Changes remain local on `phuDev_3_12`; no new commit, push, or deployment for this task.
