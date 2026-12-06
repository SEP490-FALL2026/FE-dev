# Remove the standalone IT reconciliation page

Approved scope: the user approved removing the IT Admin reconciliation function, keeping invoice discrepancies under Purchase invoices, leaving the MF-5 usage redesign for another task, and removing the obsolete Shadow IT/out-of-process branches of this page.

The Purchase invoices page gains a read-only Invoice discrepancies section using the existing generated list/detail operations. It preserves server pagination, OPEN/CLOSED filters, invoice-versus-expected values, closure information, and navigation to the original invoice. Finance remains the only role that closes invoice discrepancy cases.

Remove the standalone navigation key, screen, vendor/out-of-process dialogs, associated unused translation namespace, and overview card pointing to it. Other roles and generated API code are unchanged. Workspace account review will be addressed with MF-5; this task does not build its replacement or change backend data.

Verification: invoice list/detail/filter/pagination/original-invoice navigation, absence of the standalone navigation entry, existing purchase and finance reconciliation tests, TypeScript, and scoped lint/format checks. Preserve existing workspace edits; retain a local backup of deleted modified reconciliation files outside the repository. No commit or deployment is authorized.
