import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { CycleResponseDtoData } from '~/shared/api/generated/model/budget-cycles'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { MoneyInput } from '~/shared/ui/money-input'
import { isValidMoneyAmount } from '~/shared/lib/money'
import { FinanceField, financeInputClass } from '../../shared/components/finance-ui'
import { CYCLE_STATUS } from '../enums/cycle-status'
import { useBudgetCycleActions } from '../hooks/use-budget-cycle-actions'
import { cycleReserveIssue } from '../budget-cycle-reserve'

/** 1000.50 and 1000.5 are the same amount; compare them without the zeros after the point. */
const sameAmount = (left: string, right: string) =>
  left.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') === right.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')

export function CycleEditDialog({
  cycle,
  raiseCeiling = false,
  onClose
}: {
  cycle: NonNullable<CycleResponseDtoData>
  raiseCeiling?: boolean
  onClose: () => void
}) {
  const { t: translate } = useTranslation('financeBudget')
  const initialCeiling = cycle.annualCeiling.amount
  const initialReserve = cycle.sharedPoolReserve?.amount ?? ''
  const [submissionDeadline, setSubmissionDeadline] = useState(cycle.submissionDeadline)
  const [decisionDeadline, setDecisionDeadline] = useState(cycle.decisionDeadline)
  const [ceiling, setCeiling] = useState(initialCeiling)
  const [reserve, setReserve] = useState(initialReserve)
  const [priorities, setPriorities] = useState(cycle.priorities ?? '')
  const [reason, setReason] = useState('')
  const { update } = useBudgetCycleActions(cycle.year)
  const locked = cycle.status === CYCLE_STATUS.LOCKED
  const reserveOnly = locked && !raiseCeiling

  const ceilingValid = isValidMoneyAmount(ceiling)
  const ceilingChanged = ceilingValid && !sameAmount(ceiling, cycle.annualCeiling.amount)
  const ceilingRaised =
    /^\d+$/.test(ceiling) && /^\d+$/.test(initialCeiling) && BigInt(ceiling) > BigInt(initialCeiling)
  const reserveIssue = cycleReserveIssue(reserve, ceiling, cycle.reserveShareWarning === undefined)
  const reserveError = reserveIssue ? translate(reserveIssue) : null
  const reserveChanged = Boolean(reserve) && !reserveIssue && !sameAmount(reserve, initialReserve)
  const deadlinesOrdered = !submissionDeadline || !decisionDeadline || submissionDeadline <= decisionDeadline
  const isOpen = cycle.status === CYCLE_STATUS.OPEN
  const deadlineMoved = submissionDeadline !== cycle.submissionDeadline
  // A draft is edited freely; once the cycle is open, moving the deadline or changing either amount needs a reason.
  const reasonNeeded = locked || (isOpen && (ceilingChanged || reserveChanged || deadlineMoved))
  const today = new Date().toLocaleDateString('en-CA')
  const deadlineInPast = Boolean(submissionDeadline) && submissionDeadline < today
  const decisionInPast = Boolean(decisionDeadline) && decisionDeadline < today
  const prioritiesChanged = priorities.trim() !== (cycle.priorities ?? '')
  const changed =
    ceilingChanged ||
    reserveChanged ||
    prioritiesChanged ||
    submissionDeadline !== cycle.submissionDeadline ||
    decisionDeadline !== cycle.decisionDeadline
  const valid =
    ceilingValid &&
    !reserveIssue &&
    (!reasonNeeded || Boolean(reason.trim())) &&
    (raiseCeiling
      ? locked && ceilingRaised
      : reserveOnly
        ? cycle.reserveEditable === true && reserveChanged
        : Boolean(
            submissionDeadline && decisionDeadline && deadlinesOrdered && !deadlineInPast && !decisionInPast && changed
          ))

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!valid || update.isPending) return
    update.mutate(
      {
        year: cycle.year,
        data: raiseCeiling
          ? { annualCeiling: { amount: ceiling }, reason: reason.trim() }
          : reserveOnly
            ? { sharedPoolReserve: { amount: reserve }, reason: reason.trim() }
            : {
                ...(submissionDeadline !== cycle.submissionDeadline ? { submissionDeadline } : {}),
                ...(decisionDeadline !== cycle.decisionDeadline ? { decisionDeadline } : {}),
                ...(prioritiesChanged ? { priorities: priorities.trim() || null } : {}),
                ...(ceilingChanged ? { annualCeiling: { amount: ceiling } } : {}),
                ...(reserveChanged ? { sharedPoolReserve: { amount: reserve } } : {}),
                ...(reasonNeeded ? { reason: reason.trim() } : {})
              }
      },
      { onSuccess: onClose }
    )
  }

  return (
    <AdminFormDialog
      title={translate(
        raiseCeiling ? 'budgetCycle.raiseCeiling' : reserveOnly ? 'budgetCycle.editReserve' : 'budgetCycle.editTitle',
        { year: cycle.year }
      )}
      pending={update.isPending}
      submitLabel={translate('budgetCycle.editSubmit')}
      submitDisabled={!valid}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className='sm:w-[calc(50%-0.375rem)]'>
        <FinanceField label={translate('fields.year')}>
          <input readOnly className={`${financeInputClass} font-mono tabular-nums`} value={cycle.year} />
        </FinanceField>
      </div>
      <div className='grid gap-3 sm:grid-cols-2'>
        {!reserveOnly && (
          <FinanceField
            label={translate('budgetCycle.annualCeiling')}
            required
            hint={raiseCeiling ? translate('budgetCycle.raiseCeilingHint') : undefined}
            error={ceiling && !ceilingValid ? translate('fieldInvalid') : null}
          >
            <MoneyInput
              maxLength={40}
              aria-invalid={Boolean(ceiling) && !ceilingValid}
              className={`${financeInputClass} font-mono tabular-nums`}
              placeholder={translate('placeholders.amount')}
              value={ceiling}
              onValueChange={setCeiling}
            />
          </FinanceField>
        )}
        {!raiseCeiling && (
          <FinanceField
            label={translate('budgetCycle.sharedPoolReserve')}
            hint={
              cycle.reserveShareWarning && sameAmount(ceiling, initialCeiling) && sameAmount(reserve, initialReserve)
                ? translate('budgetCycle.reserveWarning')
                : undefined
            }
            required
          >
            <MoneyInput
              maxLength={40}
              validationError={reserveError}
              className={`${financeInputClass} font-mono tabular-nums`}
              placeholder={translate('placeholders.amount')}
              value={reserve}
              onValueChange={setReserve}
            />
          </FinanceField>
        )}
        {!locked && (
          <>
            <p className='text-xs text-muted-foreground [text-wrap:pretty] sm:col-span-2'>
              {translate('budgetCycle.ceilingHint')} {translate('budgetCycle.sharedPoolHint')}
            </p>
            <FinanceField
              label={translate('budgetCycle.submissionDeadline')}
              hint={translate('budgetCycle.submissionDeadlineHint')}
              required
              error={deadlineInPast ? translate('budgetCycle.datePast') : null}
            >
              <input
                type='date'
                min={today}
                aria-invalid={deadlineInPast}
                className={financeInputClass}
                value={submissionDeadline}
                onChange={(event) => setSubmissionDeadline(event.target.value)}
              />
            </FinanceField>
            <FinanceField
              label={translate('budgetCycle.decisionDeadline')}
              required
              error={
                decisionInPast
                  ? translate('budgetCycle.datePast')
                  : deadlinesOrdered
                    ? null
                    : translate('budgetCycle.deadlineOrder')
              }
            >
              <input
                type='date'
                min={today}
                aria-invalid={decisionInPast || !deadlinesOrdered}
                className={financeInputClass}
                value={decisionDeadline}
                onChange={(event) => setDecisionDeadline(event.target.value)}
              />
            </FinanceField>
          </>
        )}
      </div>
      {reasonNeeded && (
        <FinanceField
          required
          label={translate('budgetCycle.ceilingReason')}
          hint={translate('budgetCycle.ceilingReasonHint')}
        >
          <textarea
            required
            rows={2}
            maxLength={1000}
            className={`${financeInputClass} max-h-40 min-h-20 resize-y`}
            placeholder={translate('screen.ceilingReasonPlaceholder')}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </FinanceField>
      )}
      {!locked && (
        <FinanceField label={translate('budgetCycle.priorities')} hint={translate('optionalHint')}>
          <textarea
            rows={3}
            maxLength={2000}
            className={`${financeInputClass} max-h-48 min-h-24 resize-y`}
            placeholder={translate('screen.prioritiesPlaceholder')}
            value={priorities}
            onChange={(event) => setPriorities(event.target.value)}
          />
        </FinanceField>
      )}
    </AdminFormDialog>
  )
}
