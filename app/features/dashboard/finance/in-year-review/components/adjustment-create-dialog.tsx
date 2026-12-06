import { isAxiosError } from 'axios'
import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { TransferChallengeBodyDto } from '~/shared/api/generated/model/budget-adjustments'
import { budgetAdjustmentTransferChallengeCreate } from '~/shared/api/generated/operations/budget-adjustments/budget-adjustment-transfer-challenge-create'
import { useBudgetCycleGet } from '~/shared/api/generated/operations/budget-cycles'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { MoneyInput } from '~/shared/ui/money-input'
import { isValidMoneyAmount } from '~/shared/lib/money'
import { FinanceField, financeInputClass } from '../../shared/components/finance-ui'
import { FinanceConfirmation, useFinanceConfirmation } from '../../shared/components/finance-confirmation'
import { useAdjustmentActions } from '../hooks/use-in-year-actions'
import { CostCenterPicker } from './cost-center-picker'
import { getFinanceError } from '../../shared/finance-errors'

const MIN_YEAR = 2000
const MAX_YEAR = 2999

/** The submission deadline BE reports with 409 BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED, when it sends one. */
export function cycleNotLockedDeadline(error: unknown): string | null {
  if (!isAxiosError<{ error?: { code?: string; details?: { submissionDeadline?: unknown } } }>(error)) return null
  const body = error.response?.data
  if (body?.error?.code !== 'BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED') return null
  const deadline = body.error.details?.submissionDeadline
  return typeof deadline === 'string' ? deadline : null
}

export function AdjustmentCreateDialog({ onClose }: { onClose: () => void }) {
  const { t: translate } = useTranslation('financeReview')
  const submissionLocked = useRef(false)
  const [uncertain, setUncertain] = useState(false)
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [costChange, setCostChange] = useState(false)
  const [deadline, setDeadline] = useState<string | null>(null)
  const yearNumber = Number(year)
  const yearValid = Number.isInteger(yearNumber) && yearNumber >= MIN_YEAR && yearNumber <= MAX_YEAR
  const cycleQuery = useBudgetCycleGet(yearNumber, { query: { enabled: yearValid, retry: false } })
  const { create } = useAdjustmentActions(yearNumber, onClose)
  const confirmation = useFinanceConfirmation(
    (input: TransferChallengeBodyDto) => budgetAdjustmentTransferChallengeCreate(input),
    (error) => setDeadline(cycleNotLockedDeadline(error))
  )
  const pending = create.isPending || confirmation.pending
  const amountValid = isValidMoneyAmount(amount)
  const sameCostCenter = Boolean(fromId) && fromId === toId
  const cycle = cycleQuery.data?.data
  const cycleOpen = cycle?.status === 'DRAFT' || cycle?.status === 'OPEN'
  const valid = yearValid && !cycleOpen && amountValid && Boolean(reason.trim() && fromId && toId) && !sameCostCenter

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!valid || pending || submissionLocked.current || uncertain) return
    setDeadline(null)
    if (!confirmation.sent) {
      confirmation.send({
        year: yearNumber,
        kind: 'TRANSFER',
        fromCostCenterId: fromId,
        toCostCenterId: toId,
        amount: { amount },
        reason: reason.trim(),
        ...(costChange && { transferReason: 'COST_CENTER_CHANGE' })
      })
      return
    }
    if (!confirmation.proof) return

    submissionLocked.current = true
    create.mutate(
      { data: { ...confirmation.sent.subject, ...confirmation.proof } },
      {
        onError: (error) => {
          confirmation.verificationFailed(error)
          setDeadline(cycleNotLockedDeadline(error))
          setUncertain(getFinanceError(error).ambiguous === true)
        },
        onSettled: () => {
          submissionLocked.current = false
        }
      }
    )
  }

  function costCenterSelect(label: string, value: string, onChange: (next: string) => void, error = false) {
    return (
      <FinanceField label={label} required error={error ? translate('adjustments.sameCostCenter') : null}>
        <CostCenterPicker
          value={value}
          required
          invalid={error}
          placeholder={translate('ui.costCenterPlaceholder')}
          onChange={onChange}
        />
      </FinanceField>
    )
  }

  return (
    <AdminFormDialog
      title={translate('adjustments.createTitle')}
      pending={pending}
      submitLabel={translate(
        uncertain
          ? 'adjustments.verificationRequired'
          : confirmation.sent
            ? 'confirmation.executeTransfer'
            : 'confirmation.send'
      )}
      submitDisabled={!valid || uncertain || (confirmation.sent ? !confirmation.proof : confirmation.requestBlocked)}
      onClose={onClose}
      onSubmit={submit}
    >
      <fieldset disabled={pending || uncertain || Boolean(confirmation.sent)} className='grid min-w-0 gap-3'>
        <p className='text-sm text-muted-foreground'>{translate('adjustments.kindHints.TRANSFER')}</p>
        <div className='grid gap-3 sm:grid-cols-2'>
          <FinanceField
            label={translate('year')}
            required
            error={yearValid ? null : translate('confirmation.transferYearInvalid', { min: MIN_YEAR, max: MAX_YEAR })}
          >
            <input
              type='number'
              inputMode='numeric'
              min={MIN_YEAR}
              max={MAX_YEAR}
              aria-invalid={!yearValid || undefined}
              placeholder={translate('ui.yearPlaceholder', { year: new Date().getFullYear() })}
              className={`${financeInputClass} font-mono tabular-nums`}
              value={year}
              onChange={(event) => setYear(event.target.value)}
            />
          </FinanceField>
          <FinanceField
            label={translate('amount')}
            required
            error={amount && !amountValid ? translate('adjustments.amountInvalid') : null}
          >
            <MoneyInput
              maxLength={40}
              placeholder={translate('ui.amountPlaceholder')}
              aria-invalid={Boolean(amount) && !amountValid}
              className={`${financeInputClass} font-mono tabular-nums`}
              value={amount}
              onValueChange={setAmount}
            />
          </FinanceField>
          {costCenterSelect(translate('adjustments.from'), fromId, setFromId)}
          {costCenterSelect(translate('adjustments.to'), toId, setToId, sameCostCenter)}
        </div>
        <label className='soft-panel flex min-h-11 cursor-pointer items-center gap-2.5 px-3 text-sm'>
          <input
            type='checkbox'
            className='size-4 accent-[var(--theme-primary)]'
            checked={costChange}
            onChange={(event) => setCostChange(event.target.checked)}
          />
          {translate('adjustments.transferReason')}
        </label>
        <FinanceField label={translate('reason')} required>
          <textarea
            required
            rows={3}
            maxLength={1000}
            placeholder={translate('ui.reasonPlaceholder')}
            className={`${financeInputClass} max-h-48 min-h-24 resize-y`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </FinanceField>
      </fieldset>
      {(deadline || (cycleOpen && cycle)) && (
        <p role='status' className='text-sm text-warning-ink'>
          {translate('adjustments.cycleNotLockedOn', { date: deadline ?? cycle?.submissionDeadline })}
        </p>
      )}
      <FinanceConfirmation confirmation={confirmation} disabled={pending || uncertain} onEdit={confirmation.reset} />
    </AdminFormDialog>
  )
}
