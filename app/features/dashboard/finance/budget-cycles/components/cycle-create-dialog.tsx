import { useState, type FormEvent } from 'react'
import { MoneyInput } from '~/shared/ui/money-input'
import { useTranslation } from 'react-i18next'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { isValidMoneyAmount } from '~/shared/lib/money'
import { FinanceField, financeInputClass } from '../../shared/components/finance-ui'
import { useBudgetCycleActions } from '../hooks/use-budget-cycle-actions'
import { cycleReserveIssue } from '../budget-cycle-reserve'

const MIN_YEAR = 2000
const MAX_YEAR = 2999

export function CycleCreateDialog({
  onClose,
  onCreated,
  legacyReserveLimit = false
}: {
  onClose: () => void
  onCreated: (year: number) => void
  legacyReserveLimit?: boolean
}) {
  const { t: translate } = useTranslation('financeBudget')
  const [year, setYear] = useState(String(new Date().getFullYear() + 1))
  const [submissionDeadline, setSubmissionDeadline] = useState('')
  const [decisionDeadline, setDecisionDeadline] = useState('')
  const [ceiling, setCeiling] = useState('')
  const [reserve, setReserve] = useState('')
  const [priorities, setPriorities] = useState('')
  const { create } = useBudgetCycleActions(undefined, (createdYear) => {
    onCreated(createdYear)
    onClose()
  })

  const yearNumber = Number(year)
  // The API opens the current year and the years to come, not a year that has passed.
  const yearValid =
    Number.isInteger(yearNumber) && yearNumber >= Math.max(MIN_YEAR, new Date().getFullYear()) && yearNumber <= MAX_YEAR
  const ceilingValid = isValidMoneyAmount(ceiling)
  const reserveIssue = cycleReserveIssue(reserve, ceiling, legacyReserveLimit)
  const reserveError = reserveIssue ? translate(reserveIssue) : null
  const today = new Date().toLocaleDateString('en-CA')
  const submissionInPast = Boolean(submissionDeadline) && submissionDeadline < today
  const decisionInPast = Boolean(decisionDeadline) && decisionDeadline < today
  const deadlinesOrdered = !submissionDeadline || !decisionDeadline || submissionDeadline <= decisionDeadline
  const valid =
    yearValid &&
    ceilingValid &&
    Boolean(reserve) &&
    !reserveIssue &&
    Boolean(submissionDeadline) &&
    Boolean(decisionDeadline) &&
    !submissionInPast &&
    !decisionInPast &&
    deadlinesOrdered

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!valid || create.isPending) return
    create.mutate({
      data: {
        year: yearNumber,
        submissionDeadline,
        decisionDeadline,
        annualCeiling: { amount: ceiling },
        sharedPoolReserve: { amount: reserve },
        ...(priorities.trim() ? { priorities: priorities.trim() } : {})
      }
    })
  }

  return (
    <AdminFormDialog
      title={translate('budgetCycle.createTitle')}
      pending={create.isPending}
      submitLabel={translate('budgetCycle.createSubmit')}
      submitDisabled={!valid}
      onClose={onClose}
      onSubmit={submit}
    >
      <div>
        <FinanceField
          label={translate('fields.year')}
          required
          error={yearValid ? null : translate('budgetCycle.yearPast')}
        >
          <input
            type='number'
            inputMode='numeric'
            min={Math.max(MIN_YEAR, new Date().getFullYear())}
            max={MAX_YEAR}
            aria-invalid={!yearValid}
            className={`${financeInputClass} font-mono tabular-nums`}
            placeholder={translate('screen.yearPlaceholder')}
            value={year}
            onChange={(event) => setYear(event.target.value)}
          />
        </FinanceField>
      </div>
      <div className='grid gap-3 sm:grid-cols-2'>
        <FinanceField
          label={translate('budgetCycle.annualCeiling')}
          hint={translate('budgetCycle.ceilingHint')}
          required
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
        <FinanceField
          label={translate('budgetCycle.sharedPoolReserve')}
          hint={translate('budgetCycle.sharedPoolHint')}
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
      </div>
      <div className='grid gap-3 sm:grid-cols-2'>
        <FinanceField
          label={translate('budgetCycle.submissionDeadline')}
          hint={translate('budgetCycle.submissionDeadlineHint')}
          error={submissionInPast ? translate('budgetCycle.datePast') : null}
          required
        >
          <input
            type='date'
            min={today}
            aria-invalid={submissionInPast}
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
      </div>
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
    </AdminFormDialog>
  )
}
