import { useTranslation } from 'react-i18next'
import { ManagerStatus } from '../../shared/components/manager-api-ui'
import { VERSION_STATE } from '../enums/version-state'

export function ManagerBudgetVersionStatus({ state }: { state: string }) {
  const { t: translate } = useTranslation('manager')
  if (state === VERSION_STATE.APPROVED_AWAITING_ISSUE || state === VERSION_STATE.APPROVED)
    return (
      <span
        className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${state === VERSION_STATE.APPROVED ? 'bg-success/10 text-success-ink' : 'bg-warning/10 text-warning-ink'}`}
      >
        {translate(state === VERSION_STATE.APPROVED ? 'budgetReviewV2.issued' : 'budgetReviewV2.awaitingIssue')}
      </span>
    )
  return <ManagerStatus value={state} />
}
