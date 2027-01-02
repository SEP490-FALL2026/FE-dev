import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { getBudgetSummaryQueryKey } from '~/shared/api/generated/operations/budgets/budget-summary'
import { getBudgetCommitmentListQueryKey } from '~/shared/api/generated/operations/budget-commitments/budget-commitment-list'
import { getBudgetCyclePackageQueryKey } from '~/shared/api/generated/operations/budget-cycles/budget-cycle-package'
import {
  budgetVersionIssue,
  budgetVersionIssueChallengeCreate,
  getBudgetVersionGetQueryKey,
  getBudgetVersionHistoryListQueryKey
} from '~/shared/api/generated/operations/budget-versions'
import { FinanceEmailConfirmationDialog } from '../../shared/components/finance-email-confirmation-dialog'
import { getFinanceError } from '../../shared/finance-errors'
import { formatMoney } from '../../shared/finance-money'
import { useFinanceFeedback } from '../../shared/hooks/use-finance-feedback'
import { budgetQueryKeys } from '../budget-query-keys'

export const budgetIssueLimit = 50

export type BudgetIssueVersion = {
  id: string
  year: number
  number: number
  costCenter: { name: string }
}

export function BudgetVersionIssueDialog({
  versions,
  onClose,
  onIssued,
  onStale
}: {
  versions: BudgetIssueVersion[]
  onClose: () => void
  onIssued: () => void
  onStale: () => void
}) {
  const { t: translate, i18n } = useTranslation('financeBudget')
  const [selection] = useState(() => versions.slice())
  const [uncertain, setUncertain] = useState(false)
  const versionIds = selection.map((version) => version.id)
  const feedback = useFinanceFeedback(
    [
      ...budgetQueryKeys(),
      ...selection.flatMap(({ id }) => [getBudgetVersionGetQueryKey(id), getBudgetVersionHistoryListQueryKey(id)]),
      getBudgetSummaryQueryKey(),
      getBudgetCommitmentListQueryKey(),
      ...[...new Set(selection.map((version) => version.year))].map(getBudgetCyclePackageQueryKey)
    ],
    onIssued
  )

  return (
    <FinanceEmailConfirmationDialog
      title={translate('issue.title')}
      submitLabel={translate('issue.confirm')}
      requestCode={() => budgetVersionIssueChallengeCreate({ versionIds })}
      confirm={async (data) => {
        const result = await budgetVersionIssue({ versionIds, ...data })
        const warnings = result.data?.warnings ?? []
        if (warnings.length) {
          toast.warning(translate('carriedOver.title'), {
            id: 'budget-issue-shortfall',
            duration: 10_000,
            description: (
              <ul className='max-h-40 list-inside list-disc overflow-auto'>
                {warnings.map(({ versionId, shortfallMinor }) => (
                  <li key={versionId}>
                    {translate('issue.carriedOverWarning', {
                      department: selection.find((version) => version.id === versionId)?.costCenter.name ?? versionId,
                      amount: formatMoney({ amount: shortfallMinor, currency: 'VND' }, i18n.language)
                    })}
                  </li>
                ))}
              </ul>
            )
          })
        }
        return result
      }}
      onSuccess={feedback.onSuccess}
      onError={async (error, stage) => {
        const stale = error.response?.data?.error?.code === 'BUDGET_VERSION.NOT_AWAITING_ISSUE'
        if (stage === 'confirm' && getFinanceError(error).ambiguous) setUncertain(true)
        await feedback.onError(error)
        if (stale) onStale()
      }}
      blocked={uncertain || versionIds.length === 0 || versionIds.length > budgetIssueLimit}
      onClose={onClose}
    >
      <p className='text-sm text-muted-foreground'>{translate('issue.effect')}</p>
      <ul className='max-h-60 list-disc space-y-1 overflow-y-auto ps-5 text-sm'>
        {selection.map((version) => (
          <li key={version.id}>
            {translate('issue.version', { name: version.costCenter.name, year: version.year, number: version.number })}
          </li>
        ))}
      </ul>
      {uncertain && (
        <p role='status' className='text-sm text-warning-ink'>
          {translate('issue.uncertain')}
        </p>
      )}
    </FinanceEmailConfirmationDialog>
  )
}
