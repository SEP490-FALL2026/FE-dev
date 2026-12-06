import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { BUDGET_TRANSFER_KIND, isBudgetTransfer, type BudgetTransferKind } from '~/entities/budget/budget-transfer'
import type { AdjustmentRequestListResponseDtoDataItemsItem } from '~/shared/api/generated/model/budget-adjustment-requests'
import type { TransferChallengeBodyDto } from '~/shared/api/generated/model/budget-adjustments'
import {
  budgetAdjustmentCreate,
  budgetAdjustmentTransferChallengeCreate
} from '~/shared/api/generated/operations/budget-adjustments'
import { useBudgetCycleGet } from '~/shared/api/generated/operations/budget-cycles'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { MoneyInput } from '~/shared/ui/money-input'
import { FinanceEmailConfirmationDialog } from '../../shared/components/finance-email-confirmation-dialog'
import { FinanceButton, FinanceField, FinanceSelect, financeInputClass } from '../../shared/components/finance-ui'
import { formatMoney } from '../../shared/finance-money'
import { useTransferFeedback } from '../hooks/use-in-year-actions'
import { CostCenterPicker } from './cost-center-picker'
import { getFinanceError } from '../../shared/finance-errors'

type Center = { id: string; name: string }
const emptyCenter: Center = { id: '', name: '' }
const MIN_YEAR = 2000
const MAX_YEAR = 2999

export function AdjustmentCreateDialog({
  initialYear,
  request,
  onClose
}: {
  initialYear: number
  request?: AdjustmentRequestListResponseDtoDataItemsItem
  onClose: () => void
}) {
  const { t: translate, i18n } = useTranslation('financeReview')
  const [year, setYear] = useState(String(request?.year ?? initialYear))
  const [from, setFrom] = useState(request?.direction === 'GIVE' ? request.costCenter : emptyCenter)
  const [to, setTo] = useState(
    request?.direction === 'ASK' ? request.costCenter : (request?.counterpartCostCenter ?? emptyCenter)
  )
  const [amount, setAmount] = useState(request?.amount.amount ?? '')
  const [reason, setReason] = useState('')
  const [transfer, setTransfer] = useState<TransferChallengeBodyDto | null>(null)
  const [direction, setDirection] = useState<BudgetTransferKind>(BUDGET_TRANSFER_KIND.TRANSFER)
  const [uncertain, setUncertain] = useState(false)
  const yearNumber = Number(year)
  const yearValid = /^\d{4}$/.test(year) && yearNumber >= MIN_YEAR && yearNumber <= MAX_YEAR
  const amountValid = /^\d{1,16}$/.test(amount) && /[1-9]/.test(amount)
  const amountError = amount && !amountValid ? translate('adjustments.transferAmountInvalid') : null
  const cycleQuery = useBudgetCycleGet(yearNumber, { query: { enabled: yearValid, retry: false } })
  const cycle = cycleQuery.data?.data
  const poolSupported = !request && cycle?.sharedPoolReserveEffective !== undefined
  const kind = poolSupported ? direction : BUDGET_TRANSFER_KIND.TRANSFER
  const fromPool = kind === BUDGET_TRANSFER_KIND.FROM_SHARED_POOL
  const toPool = kind === BUDGET_TRANSFER_KIND.TO_SHARED_POOL
  const poolName = translate('adjustments.sharedPool')
  const cycleOpen = cycle?.status === 'OPEN' || cycle?.status === 'DRAFT'
  const feedback = useTransferFeedback(yearNumber, onClose)
  const sameCostCenter = kind === BUDGET_TRANSFER_KIND.TRANSFER && Boolean(from.id) && from.id === to.id
  const valid =
    yearValid &&
    !cycleOpen &&
    amountValid &&
    Boolean(reason.trim()) &&
    Boolean(fromPool || from.id) &&
    Boolean(toPool || to.id) &&
    !sameCostCenter

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!valid) return
    const fields = {
      year: yearNumber,
      amount: { amount },
      reason: reason.trim()
    }
    if (fromPool) setTransfer({ ...fields, kind, toCostCenterId: to.id })
    else if (toPool) setTransfer({ ...fields, kind, fromCostCenterId: from.id })
    else
      setTransfer({
        ...fields,
        kind,
        fromCostCenterId: from.id,
        toCostCenterId: to.id,
        ...(request && { adjustmentRequestId: request.id })
      })
  }

  if (transfer) {
    return (
      <FinanceEmailConfirmationDialog
        title={translate('adjustments.confirmTitle')}
        submitLabel={translate(uncertain ? 'adjustments.verificationRequired' : 'adjustments.createSubmit')}
        requestCode={() => budgetAdjustmentTransferChallengeCreate(transfer)}
        confirm={(data) => budgetAdjustmentCreate({ ...transfer, ...data })}
        onSuccess={feedback.onSuccess}
        onError={(error, stage) => {
          if (stage === 'confirm' && getFinanceError(error).ambiguous) setUncertain(true)
          return feedback.onError(error)
        }}
        blocked={uncertain}
        onClose={onClose}
      >
        <dl className='grid gap-3 text-sm sm:grid-cols-2'>
          <div>
            <dt className='text-muted-foreground'>{translate('adjustments.from')}</dt>
            <dd>{transfer.kind === BUDGET_TRANSFER_KIND.FROM_SHARED_POOL ? poolName : from.name || from.id}</dd>
          </div>
          <div>
            <dt className='text-muted-foreground'>{translate('adjustments.to')}</dt>
            <dd>{transfer.kind === BUDGET_TRANSFER_KIND.TO_SHARED_POOL ? poolName : to.name || to.id}</dd>
          </div>
          <div>
            <dt className='text-muted-foreground'>{translate('year')}</dt>
            <dd>{transfer.year}</dd>
          </div>
          <div>
            <dt className='text-muted-foreground'>{translate('amount')}</dt>
            <dd>{formatMoney({ ...transfer.amount, currency: 'VND' }, i18n.language)}</dd>
          </div>
          <div className='sm:col-span-2'>
            <dt className='text-muted-foreground'>{translate('reason')}</dt>
            <dd className='whitespace-pre-wrap break-words'>{transfer.reason}</dd>
          </div>
        </dl>
        {uncertain ? (
          <p role='status' className='text-sm text-warning-ink'>
            {translate('adjustments.uncertainHint')}
          </p>
        ) : (
          <FinanceButton className='justify-self-start' variant='ghost' onClick={() => setTransfer(null)}>
            {translate('adjustments.editTransfer')}
          </FinanceButton>
        )}
      </FinanceEmailConfirmationDialog>
    )
  }

  return (
    <AdminFormDialog
      title={translate('adjustments.createTitle')}
      pending={false}
      submitLabel={translate('adjustments.reviewTransfer')}
      submitDisabled={!valid}
      onClose={onClose}
      onSubmit={submit}
    >
      {cycleOpen && (
        <p role='status' className='text-sm text-warning-ink'>
          {translate('adjustments.cycleNotLockedOn', { date: cycle.submissionDeadline })}
        </p>
      )}
      {request && (
        <div className='soft-panel space-y-1 p-3 text-sm'>
          <p className='font-medium'>
            {translate(`adjustments.requests.directions.${request.direction}`)} · {request.costCenter.name}
          </p>
          <p className='whitespace-pre-wrap break-words text-muted-foreground'>{request.reason}</p>
        </div>
      )}
      <FinanceField
        label={translate('year')}
        required
        error={yearValid ? null : translate('adjustments.transferYearInvalid')}
      >
        <input
          type='number'
          min={MIN_YEAR}
          max={MAX_YEAR}
          className={financeInputClass}
          value={year}
          readOnly={Boolean(request)}
          onChange={(event) => {
            setYear(event.target.value)
            setDirection(BUDGET_TRANSFER_KIND.TRANSFER)
          }}
        />
      </FinanceField>
      {poolSupported && (
        <FinanceField label={translate('adjustments.direction')}>
          <FinanceSelect
            value={kind}
            onChange={(event) => {
              if (isBudgetTransfer(event.target.value)) setDirection(event.target.value)
            }}
          >
            {Object.values(BUDGET_TRANSFER_KIND).map((value) => (
              <option key={value} value={value}>
                {translate(`adjustments.directions.${value}`)}
              </option>
            ))}
          </FinanceSelect>
        </FinanceField>
      )}
      <div className='grid min-w-0 gap-4'>
        <FinanceField label={translate('adjustments.from')} required={!fromPool}>
          {fromPool ? (
            <p className='rounded-md bg-surface-subtle p-2.5'>{poolName}</p>
          ) : request?.direction === 'GIVE' ? (
            <p className='rounded-md bg-surface-subtle p-2.5'>{from.name}</p>
          ) : (
            <CostCenterPicker
              value={from.id}
              selectedLabel={from.name}
              required
              placeholder={translate('ui.costCenterPlaceholder')}
              onChange={(id, name) => setFrom({ id, name: name ?? '' })}
            />
          )}
        </FinanceField>
        <FinanceField
          label={translate('adjustments.to')}
          required={!toPool}
          error={sameCostCenter ? translate('adjustments.sameCostCenter') : null}
        >
          {toPool ? (
            <p className='rounded-md bg-surface-subtle p-2.5'>{poolName}</p>
          ) : request?.direction === 'ASK' ? (
            <p className='rounded-md bg-surface-subtle p-2.5'>{to.name}</p>
          ) : (
            <CostCenterPicker
              value={to.id}
              selectedLabel={to.name}
              required
              activeOnly
              invalid={sameCostCenter}
              placeholder={translate('ui.costCenterPlaceholder')}
              onChange={(id, name) => setTo({ id, name: name ?? '' })}
            />
          )}
        </FinanceField>
      </div>
      <FinanceField label={translate('amount')} required error={amountError}>
        <MoneyInput
          inputMode='numeric'
          value={amount}
          validationError={amountError}
          className={financeInputClass}
          onValueChange={setAmount}
        />
      </FinanceField>
      <FinanceField label={translate('reason')} required>
        <textarea
          rows={3}
          maxLength={1000}
          required
          value={reason}
          className={financeInputClass}
          onChange={(event) => setReason(event.target.value)}
        />
      </FinanceField>
    </AdminFormDialog>
  )
}
