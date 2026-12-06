# IT Admin devices and subscription renewals — 2026-12-05

Implemented the current PR #157 contract from `../docs/Figma UI-UX/API-Integration/changes/2026-12-04-dev-0b8cbe79-openapi.md`, the shared evidence route/purpose table, company-device flow, and subscription-renewal reference.

## Behavior

- Device return, return-task completion (`RECEIVED` and `NOT_RECOVERED`), replacement, retirement, holder change, condition change, and void require completed `DEVICE_EVIDENCE` uploads. The shared uploader enforces 1–3 files and returns completed document IDs. Replacement attaches the IDs through the old device's operation.
- Device reason and condition/removal notes are optional, including `NOT_REMOVABLE`, `NOT_RECOVERED`, retirement, and void. Empty optional fields are omitted. Holder selection and required activation decisions remain validated.
- Device creation, attribute editing, existing-device registration, collector enablement/stop, software activation, and signed notice uploads retain their respective contracts; no additional evidence requirement was added.
- Subscription proposals require `RENEWAL_EVIDENCE` for vendor minimum excess through the adjustment deadline or outcomes `VENDOR_REFUSED`/`DIFFERENT`. A late annual result after the deadline does not require minimum proof. Legacy outcome recording requires proof only for those two outcomes. One completed proof set covers both conditions; text notes are optional.
- Device and renewal detail screens list evidence with `MANAGED_DEVICE` and `SUBSCRIPTION_RENEWAL` owners. Device mutations invalidate that device's evidence key; legacy renewal outcome invalidates that case's key; proposal creation invalidates evidence lists because the new case ID is assigned by the server.
- Added matching VI/EN optional-note labels. Shared uploader, reader, field rejection handling and i18n namespace are maintained by the evidence-core/root workstream.

## Verification

- Passed scoped `pnpm exec eslint` over the 11 changed/new feature files and four VI/EN locale files.
- Passed scoped `pnpm exec prettier --check` over those same files after formatting.
- Passed `git diff --check -- app/features/dashboard/it-admin/device-collectors app/features/dashboard/it-admin/renewals app/shared/i18n/locales/en/it-devices.ts app/shared/i18n/locales/vi/it-devices.ts app/shared/i18n/locales/en/it-renewals.ts app/shared/i18n/locales/vi/it-renewals.ts`.
- Passed seven Node assertions against the transpiled production `renewalProposalNeedsEvidence` helper: annual deadline boundary, annual late exemption, both exceptional outcomes, ordinary renewal, cancellation, and monthly vendor minimum.
- Added `renewals/renewal-evidence.test.ts` (six Vitest cases, seven assertions) and `device-collectors/components/device-return-evidence.test.tsx` (three integration cases: missing completed proof blocks; `NOT_REMOVABLE` without text succeeds with proof; `NOT_RECOVERED` without reason succeeds with proof).
- Attempted `pnpm vitest run app/features/dashboard/it-admin/renewals/renewal-evidence.test.ts`: blocked before test collection by Vite `externalize-deps` `spawn EPERM`. Reported to root without requesting sandbox escalation. Component scenarios consequently remain unexecuted in this worker.
- Passed scoped TypeScript semantic/syntax diagnostics: zero diagnostics using the existing tsconfig compiler options and only the 11 changed/new feature entry files; no full typecheck or full check was run, as directed.

## Remaining

- Root should run both new Vitest files in an environment permitting Vite child processes and complete the shared evidence uploader/reader verification.
- Browser verification is owned by root; this worker did not use MCP browser.
- `RENEWAL_REQUEST.SWITCH_PENDING` belongs to access-request renewal, which these subscription-vendor adjustment screens do not call; no access-request route was changed.
- Protected documentation, navigation, generated API client, environment files, K3, and Shadow IT were not edited by this worker.
