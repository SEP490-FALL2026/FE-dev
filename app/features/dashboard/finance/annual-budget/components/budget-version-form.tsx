import { useState } from 'react'
import { MoneyInput, formatMoneyInput, parseMoneyInput } from '~/shared/ui/money-input'
import { useTranslation } from 'react-i18next'
import { useBudgetCyclePackage } from '~/shared/api/generated/operations/budget-cycles/budget-cycle-package'
import type { VersionBodyDto } from '~/shared/api/generated/model/budget-versions/versionBodyDto'
import { isValidMoneyAmount } from '~/shared/lib/money'
import { AdminFormDialog as FinanceFormDialog } from '~/shared/ui/form-dialog'
import { FinanceField, financeInputClass } from '../../shared/components/finance-ui'
import { amountsEqual } from '../../shared/finance-validation'
import { formatMoney } from '../../shared/finance-money'

const amountClass = `${financeInputClass} text-right font-mono tabular-nums`
type ProposalVersionBody = Extract<VersionBodyDto, { proposalId: string }>
export type BudgetFiguresChange = Pick<ProposalVersionBody, 'base' | 'reserve'> & {
  baseReason?: string
  reserveReason?: string | null
}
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
  budgetYear,
  disabled = false,
  askBaseReason = false
}: {
  initial: InitialFigures
  onSubmit: (figures: BudgetFiguresChange) => void
  onClose: () => void
  pending: boolean
  currency: string
  budgetYear?: number
  disabled?: boolean
  askBaseReason?: boolean
}) {
  const { t: translate, i18n } = useTranslation('financeBudget')
  const [base, setBase] = useState(initial.base?.amount ?? '')
  const initialReserve = initial.reserve?.amount ?? '0'
  const [reserve, setReserve] = useState(initial.reserve?.amount ?? '')
  const [reason, setReason] = useState(initial.reserveReason ?? '')
  const [baseReason, setBaseReason] = useState('')
  const [invalid, setInvalid] = useState(false)
  const baseOk = (!base && !askBaseReason) || isValidMoneyAmount(base)
  const baseChanged = askBaseReason && baseOk && !amountsEqual(base, initial.base?.amount ?? '')
  const reserveAmount = reserve || '0'
  const writeReserve = askBaseReason ? !amountsEqual(reserveAmount, initialReserve) : Boolean(reserve)
  const legacyReserveUnchanged = currency !== 'VND' && reserveAmount === initialReserve
  const reserveOk = !writeReserve || legacyReserveUnchanged || /^\d{1,16}$/.test(reserveAmount)
  const reserveNeedsBase = Boolean(reserve) && reserveOk && Number(reserveAmount) > 0 && !base
  const reserveOverLimit =
    Boolean(reserve) && reserveOk && baseOk && Boolean(base) && Number(reserveAmount) > Number(base) / 4
  const reserveError = !reserveOk
    ? translate('reserveAmountInvalid')
    : reserveNeedsBase
      ? translate('reserveNeedsBase')
      : reserveOverLimit
        ? translate('reserveOverLimit')
        : null
  const reserveReason = reason.trim()
  const writeReserveReason = askBaseReason
    ? reserveReason !== (initial.reserveReason?.trim() ?? '')
    : Boolean(reserveReason)
  const valid = baseOk && !reserveError && (!baseChanged || Boolean(baseReason.trim()))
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
        onSubmit({
          ...(base ? { base: { amount: base } } : {}),
          ...(baseChanged ? { baseReason: baseReason.trim() } : {}),
          ...(writeReserve ? { reserve: { amount: reserveAmount } } : {}),
          ...(writeReserveReason ? { reserveReason: reserveReason || null } : {})
        })
      }}
    >
      <p className='inline-flex w-fit items-center gap-2 rounded-md bg-surface-subtle px-2.5 py-1 text-xs text-muted-foreground'>
        {translate('fields.currency')}
        <span className='font-mono font-semibold text-foreground'>{currency}</span>
      </p>
      {budgetYear != null && <UnallocatedBudget year={budgetYear} />}
      <h3 className='section-accent text-sm font-semibold tracking-tight text-foreground'>
        {translate('sections.figures')}
      </h3>
      <div className='grid gap-4 sm:grid-cols-2'>
        <FinanceField
          required={askBaseReason}
          label={translate('fields.base')}
          hint={translate('decimalHint')}
          error={invalid && !baseOk ? translate('fieldInvalid') : null}
        >
          <MoneyInput
            required={askBaseReason}
            maxLength={40}
            aria-invalid={invalid && !baseOk}
            className={amountClass}
            placeholder={translate('placeholders.amount')}
            value={base}
            onValueChange={setBase}
          />
        </FinanceField>
        <FinanceField label={translate('fields.reserve')} hint={translate('reserveAmountHint')} error={reserveError}>
          <input
            inputMode='numeric'
            maxLength={40}
            aria-invalid={Boolean(reserveError)}
            className={amountClass}
            placeholder={translate('placeholders.reserve')}
            value={formatMoneyInput(reserve, i18n.language)}
            onChange={(event) => {
              const inputType = (event.nativeEvent as InputEvent).inputType
              const group = new Intl.NumberFormat(i18n.language)
                .formatToParts(1000)
                .find((part) => part.type === 'group')?.value
              const value =
                inputType && inputType !== 'insertFromPaste' && group
                  ? event.target.value.split(group).join('')
                  : event.target.value
              setReserve(parseMoneyInput(value, i18n.language))
            }}
          />
        </FinanceField>
      </div>
      {askBaseReason && (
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
      <FinanceField label={translate('fields.reserveReason')}>
        <textarea
          rows={3}
          maxLength={1000}
          className={financeInputClass}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={translate('placeholders.versionReason')}
        />
      </FinanceField>
      {invalid && (
        <p className='text-sm text-danger' role='alert'>
          {translate('invalid')}
        </p>
      )}
    </FinanceFormDialog>
  )
}

function UnallocatedBudget({ year }: { year: number }) {
  const { t: translate, i18n } = useTranslation('financeBudget')
  const query = useBudgetCyclePackage(year)
  const amount = query.data?.data?.unallocated
  const proposals = query.data?.data?.proposalsTotal
  const displayAmount = (value: typeof amount) =>
    query.isError
      ? translate('budgetCycle.unallocatedUnavailable')
      : value
        ? formatMoney(value, i18n.language)
        : translate('budgetCycle.unallocatedLoading')

  return (
    <div className='space-y-3 rounded-lg border border-border/70 bg-surface-subtle/50 p-4' role='status'>
      <div className='grid gap-4 sm:grid-cols-2'>
        <div className='space-y-1'>
          <p className='text-sm font-medium'>{translate('budgetCycle.proposalsTotal')}</p>
          <p className='text-lg font-semibold tabular-nums'>{displayAmount(proposals)}</p>
          <p className='text-xs text-muted-foreground'>{translate('budgetCycle.proposalsEntryHint')}</p>
        </div>
        <div className='space-y-1'>
          <p className='text-sm font-medium'>{translate('budgetCycle.unallocatedForEntry')}</p>
          <p className='text-lg font-semibold tabular-nums'>{displayAmount(amount)}</p>
          <p className='text-xs text-muted-foreground'>{translate('budgetCycle.unallocatedEntryHint')}</p>
        </div>
      </div>
      {query.isError && (
        <button
          type='button'
          className='text-sm font-medium text-primary underline'
          onClick={() => void query.refetch()}
        >
          {translate('budgetCycle.unallocatedRetry')}
        </button>
      )}
    </div>
  )
}
