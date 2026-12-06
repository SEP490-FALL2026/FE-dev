import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { budgetReviewPeriodSignChallengeCreate } from '~/shared/api/generated/operations/budget-review-periods/budget-review-period-sign-challenge-create'
import { FinanceField, financeInputClass } from '../../shared/components/finance-ui'
import { FinanceConfirmation, useFinanceConfirmation } from '../../shared/components/finance-confirmation'
import { getFinanceError } from '../../shared/finance-errors'
import { useReviewPeriodActions } from '../hooks/use-in-year-actions'

/** Signing is allowed with unexplained lines: BE records them as not explained, so the dialog only warns. */
export function ReviewSignDialog({
  periodId,
  kind,
  unexplained,
  moreLines,
  onClose
}: {
  periodId: string
  kind: 'MONTH' | 'QUARTER'
  unexplained: number
  /** More lines than the page in view: the count of waiting lines is then a lower bound. */
  moreLines: boolean
  onClose: () => void
}) {
  const { t: translate } = useTranslation('financeReview')
  const [note, setNote] = useState('')
  const [uncertain, setUncertain] = useState(false)
  const submissionLocked = useRef(false)
  const { sign } = useReviewPeriodActions(periodId)
  const confirmation = useFinanceConfirmation((id: string) => budgetReviewPeriodSignChallengeCreate(id))
  const pending = sign.isPending || confirmation.pending

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending || uncertain || submissionLocked.current) return
    if (!confirmation.sent) {
      confirmation.send(periodId)
      return
    }
    if (!confirmation.proof || confirmation.sent.subject !== periodId) return
    submissionLocked.current = true
    sign.mutate(
      { id: periodId, data: { ...confirmation.proof, ...(note.trim() && { note: note.trim() }) } },
      {
        onSuccess: onClose,
        onError: (error) => {
          confirmation.verificationFailed(error)
          setUncertain(getFinanceError(error).ambiguous === true)
        },
        onSettled: () => {
          submissionLocked.current = false
        }
      }
    )
  }

  return (
    <AdminFormDialog
      title={translate('periods.signTitle')}
      pending={pending}
      submitLabel={translate(
        uncertain ? 'confirmation.checkStatus' : confirmation.sent ? 'periods.signSubmit' : 'confirmation.send'
      )}
      submitDisabled={uncertain || (confirmation.sent ? !confirmation.proof : confirmation.requestBlocked)}
      onClose={onClose}
      onSubmit={submit}
    >
      <p className='text-sm text-muted-foreground'>
        {translate(kind === 'QUARTER' ? 'periods.signHintQuarter' : 'periods.signHintMonth')}
      </p>
      {kind === 'QUARTER' && unexplained > 0 && (
        <p
          role='status'
          className='rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning-ink'
        >
          {translate(moreLines ? 'periods.unexplainedWarningMore' : 'periods.unexplainedWarning', {
            count: unexplained
          })}
        </p>
      )}
      <FinanceField label={translate('note')}>
        <textarea
          rows={3}
          maxLength={2000}
          placeholder={translate('ui.signNotePlaceholder')}
          className={`${financeInputClass} max-h-48 min-h-24 resize-y`}
          value={note}
          disabled={pending || uncertain}
          onChange={(event) => setNote(event.target.value)}
        />
      </FinanceField>
      <FinanceConfirmation confirmation={confirmation} disabled={pending || uncertain} />
    </AdminFormDialog>
  )
}
