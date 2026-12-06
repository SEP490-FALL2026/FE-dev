# IT invoice zero amounts and field errors

The user explicitly requested nonnegative money inputs and visible red field errors, and confirmed that the scope is IT Admin invoices only. Accept zero for unit price, VND net amount, taxes and original foreign net amount. Preserve required fields, currency precision, the existing exclusive trillion ceiling, positive quantities and exchange rates, and fee limits. Conversion of a zero original amount produces zero.

Use the existing invoice form, MoneyInput and ItField semantics. Display errors through aria-invalid and the linked description for client validation, native validation and BE validation responses. Clearing an edited field must show its required error; changing one field must preserve unrelated errors. Support BE money fields and structured validation issue paths without rendering raw server messages.

The current BE documentation still requires positive invoice amounts. FE permits zero as requested and displays any actual BE refusal on the correct field; do not change generated APIs or invent successful persistence. Verify the live preview using the previously authorized PDF and account, without submitting invalid or fabricated money. Keep all changes local to the purchases slice and its bilingual translations.
