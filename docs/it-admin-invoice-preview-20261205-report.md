# IT Admin invoice preview — 2026-12-05

## Investigation

- The currently rendered `InvoiceEntry` uses the actual `AdminFormDialog` form. `ItProofUpload` contains no nested form and unmounts once upload succeeds, so the completed upload does not leave a required file input in that form.
- Preview has two gates: `form.reportValidity()` and `useInvoiceEntry.requestPreview()` checking `validInvoiceAmounts`. The latter previously returned silently when invalid.
- Both optional tax inputs use the shared `MoneyInput` default minimum of 1; the raw validator also requires 1. The current purchase-invoice API reference explicitly permits tax amounts of zero (and omitted tax means zero). A completed invoice with `0` tax is therefore blocked before the preview API request.
- The old preview renders only the backend financial assessment. It omits invoice number, invoice date, quantity, original unit price, actual net amount, tax amounts, payment source and uploaded filenames.

## Regression scenario

`app/features/dashboard/it-admin/purchases/components/invoice-entry.test.tsx` mounts the real form, fields, upload component and invoice hooks. MSW intercepts HTTP at the boundary: document declaration, storage PUT, completion, document status, invoice reading, preview and submission. The scenario fills the form first, uploads last, previews the entered invoice, and submits only through the explicit Finance action. A second scenario checks actionable invalid-field feedback, correction and invalidation of an earlier preview after editing.

## Verification

- Local focused Vitest command initially blocked at Vite config startup by Windows sandbox `spawn EPERM`; no tests executed in that attempt. Root agent is running the focused test with its authorized execution context.
- The user's instruction is to check expectations against current documentation, rather than treating old tests as the specification. TypeScript and build checks remain required.

## Implementation and final evidence

- The original regression was observed in both the real browser and the new form integration test: completed PDF upload plus tax `0` made preview return without an API call. Clearing only the two tax fields allowed preview to return HTTP 200. The initial two test cases failed on the missing preview request and missing inline validation.
- The user subsequently changed the shared input rule to `0 <= amount < 1,000,000,000,000`. `MoneyInput` and exact decimal validators now implement that rule. Negative amounts and the exclusive upper boundary are invalid; error descriptions are visible beneath their inputs, associated through `aria-describedby`, and invalid inputs receive a red border. Required blanks receive a description when validation is attempted. Business-specific invoice validation remains explicit: the current BE requires positive invoice unit price and goods amount, while tax may be zero.
- Invoice entry places the document upload after the entered details. The preview displays the submitted snapshot: invoice number/date/month, quantity, original unit price/currency, net amount, taxes, payment source, files and the server assessment. Sending to Finance requires a current valid preview. Editing the payload or documents invalidates it.
- Invalid preview attempts show a localized description at the relevant field and focus that input. Server money range, precision and currency refusals are mapped from `details.path` to fields. No raw BE messages are used.
- Final focused verification: five files, 58 passing tests. These cover shared money boundaries and visible errors, the real upload/preview/submit form, corrected invalid data, stale preview invalidation, BE field errors, invoice prefill/FX contracts including the original foreign-amount ceiling, and the updated budget-form expectations affected by the shared money rule. Scoped ESLint and Prettier pass.
- MCP Playwright verification used the authorized IT Admin demo account against the real BE. Both taxes `0` previewed successfully with HTTP 200. Negative tax and exactly one trillion showed a red border and an associated description. An invalid goods amount focused its field and disabled Finance submission. Correction plus preview re-enabled submission. VI/EN, light/dark and 375px were checked; document width remained 375px with no horizontal overflow.
- Document upload and preview were exercised live; no financial invoice was submitted to the shared demo dataset. Explicit submission is exercised through the MSW integration test.
- Final `pnpm typecheck` and `pnpm build` both passed. The bundle budget passed with the largest client chunk 435.47 kB. The repository-wide `pnpm check` previously stopped on formatting outside the final focused validation; it is not reported as passing.
