import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  budgetReviewPeriodSign,
  budgetReviewPeriodSignChallengeCreate,
  getBudgetReviewPeriodGetQueryKey,
  getBudgetReviewPeriodListQueryKey
} from '~/shared/api/generated/operations/budget-review-periods'
import { FinanceEmailConfirmationDialog } from '../../shared/components/finance-email-confirmation-dialog'
import { FinanceField, financeInputClass } from '../../shared/components/finance-ui'
import { useFinanceFeedback } from '../../shared/hooks/use-finance-feedback'
import { getFinanceError } from '../../shared/finance-errors'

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
  const feedback = useFinanceFeedback(
    [getBudgetReviewPeriodListQueryKey(), getBudgetReviewPeriodGetQueryKey(periodId)],
    onClose
  )
  return (
    <FinanceEmailConfirmationDialog
      title={translate('periods.signTitle')}
      submitLabel={translate(uncertain ? 'confirmation.checkStatus' : 'periods.signSubmit')}
      blocked={uncertain}
      requestCode={() => budgetReviewPeriodSignChallengeCreate(periodId)}
      confirm={(data) => budgetReviewPeriodSign(periodId, { ...data, ...(note.trim() ? { note: note.trim() } : {}) })}
      onSuccess={feedback.onSuccess}
      onError={(error, stage) => {
        if (stage === 'confirm' && getFinanceError(error).ambiguous) setUncertain(true)
        return feedback.onError(error)
      }}
      onClose={onClose}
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
          disabled={uncertain}
          onChange={(event) => setNote(event.target.value)}
        />
      </FinanceField>
    </FinanceEmailConfirmationDialog>
  )
}
