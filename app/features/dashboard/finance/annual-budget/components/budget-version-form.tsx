import { useState } from 'react'
import { MoneyInput } from '~/shared/ui/money-input'
import { useTranslation } from 'react-i18next'
import type { VersionPatchDto } from '~/shared/api/generated/model/budget-versions/versionPatchDto'
import { isOptionalMoneyAmount, isValidMoneyAmount } from '~/shared/lib/money'
import { AdminFormDialog as FinanceFormDialog } from '~/shared/ui/form-dialog'
import { FinanceField, financeInputClass } from '../../shared/components/finance-ui'
import { amountsEqual } from '../../shared/finance-validation'

const sectionTitleClass = 'section-accent text-sm font-semibold tracking-tight text-foreground'
const amountClass = `${financeInputClass} text-right font-mono tabular-nums`

type InitialFigures = {
  base?: { amount: string }
  reserve?: { amount: string } | null
  reserveReason?: string
}

export function BudgetVersionForm({
  initial,
  onSubmit,
  onClose,
  pending,
  currency,
  disabled = false,
  editing = false
}: {
  initial: InitialFigures
  onSubmit: (figures: VersionPatchDto) => void
  onClose: () => void
  pending: boolean
  currency: string
  disabled?: boolean
  editing?: boolean
}) {
  const { t: translate } = useTranslation('financeBudget')
  const [base, setBase] = useState(initial.base?.amount ?? '')
  const [reserve, setReserve] = useState(initial.reserve?.amount ?? '')
  const [reason, setReason] = useState(initial.reserveReason ?? '')
  const [baseReason, setBaseReason] = useState('')
  const [invalid, setInvalid] = useState(false)
  const baseOk = isValidMoneyAmount(base)
  const reserveOk = isOptionalMoneyAmount(reserve, 0)
  // The API wants a reason when the base of an existing version changes.
  const baseChanged = editing && baseOk && !amountsEqual(base, initial.base?.amount ?? '')
  const valid = baseOk && reserveOk && (!baseChanged || Boolean(baseReason.trim()))
  return (
    <FinanceFormDialog
      page
      title={translate('actions.save')}
      pending={pending}
      submitDisabled={disabled}
      onClose={onClose}
      submitLabel={translate('actions.save')}
      onSubmit={(event) => {
        event.preventDefault()
        if (disabled) return
        if (!valid) {
          setInvalid(true)
          return
        }
        const figures: VersionPatchDto = { base: { amount: base } }
        const reserveAmount = reserve || '0'
        const note = reason.trim()
        if (baseChanged) figures.baseReason = baseReason.trim()
        if (editing ? !amountsEqual(reserveAmount, initial.reserve?.amount ?? '0') : reserve !== '')
          figures.reserve = { amount: reserveAmount }
        if (editing ? note !== (initial.reserveReason ?? '') : note !== '') figures.reserveReason = note || null
        onSubmit(figures)
      }}
    >
      <p className='inline-flex w-fit items-center gap-2 rounded-md bg-surface-subtle px-2.5 py-1 text-xs text-muted-foreground'>
        {translate('fields.currency')}
        <span className='font-mono font-semibold text-foreground'>{currency}</span>
      </p>
      <h3 className={sectionTitleClass}>{translate('sections.figures')}</h3>
      <div className='grid gap-4 sm:grid-cols-2'>
        <FinanceField
          required
          label={translate('fields.base')}
          hint={translate('decimalHint')}
          error={invalid && !isValidMoneyAmount(base) ? translate('fieldInvalid') : null}
        >
          <MoneyInput
            required
            maxLength={40}
            aria-invalid={invalid && !isValidMoneyAmount(base)}
            className={amountClass}
            placeholder={translate('placeholders.amount')}
            value={base}
            onValueChange={setBase}
          />
        </FinanceField>
        <FinanceField
          label={translate('fields.reserve')}
          hint={translate('reserveAmountHint')}
          error={invalid && !reserveOk ? translate('fieldInvalid') : null}
        >
          <MoneyInput
            allowZero
            maxLength={40}
            aria-invalid={invalid && !reserveOk}
            className={amountClass}
            placeholder={translate('placeholders.reserve')}
            value={reserve}
            onValueChange={setReserve}
          />
        </FinanceField>
      </div>
      {editing && (
        <FinanceField
          required={baseChanged}
          label={translate('fields.baseReason')}
          hint={translate('baseReasonHint')}
          error={invalid && baseChanged && !baseReason.trim() ? translate('fieldInvalid') : null}
        >
          <textarea
            rows={2}
            maxLength={1000}
            className={financeInputClass}
            placeholder={translate('screen.baseReasonPlaceholder')}
            value={baseReason}
            onChange={(event) => setBaseReason(event.target.value)}
          />
        </FinanceField>
      )}
      <FinanceField label={translate('fields.reserveReason')} hint={translate('optionalHint')}>
        <textarea
          rows={3}
          maxLength={1000}
          className={financeInputClass}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={translate('placeholders.reserveNote')}
        />
      </FinanceField>
      <p className='min-h-5 text-sm text-danger' role={invalid ? 'alert' : undefined}>
        {invalid ? translate('invalid') : null}
      </p>
    </FinanceFormDialog>
  )
}
