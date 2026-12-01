import { Clock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ApprovalTabKey } from '../../enums'
import { ApprovalsPage, ApprovalsSection } from '../../shared/components/approvals-ui'
import { SpendApprovalList } from '../components/spend-approval-list'
import { SpendAnalysisQueue } from '../components/spend-analysis-queue'

export function ApprovalQueueView({
  onSelectTab
}: {
  onSelectTab: (tab: ApprovalTabKey, params?: Record<string, string>) => void
}) {
  const { t: translate } = useTranslation('approvalsSpend')
  return (
    <ApprovalsPage icon={Clock} title={translate('queue')} description={translate('layout.queueDescription')}>
      <ApprovalsSection title={translate('layout.requestsTitle')} description={translate('pageScope')}>
        <SpendAnalysisQueue />
        <SpendApprovalList onOpen={(requestId) => onSelectTab('request', { id: requestId })} />
      </ApprovalsSection>
    </ApprovalsPage>
  )
}
