import type { ApprovalTabKey } from './enums'
import { PolicyLibrary } from '~/entities/policy/components/policy-library'
import { useSearchParams } from 'react-router'
import { ApprovalAnnualBudgetView } from './annual-budget/views/approval-annual-budget-view'
import { ApprovalMonitorView } from './monitor/views/approval-monitor-view'
import { ApprovalInYearView } from './in-year/views/approval-in-year-view'
import { ApprovalVersionHistoryView } from './annual-budget/views/approval-version-history-view'
import { ApprovalQueueView } from './queue/views/spend-queue-view'
import { ApprovalRequestView } from './queue/views/spend-request-view'
import { ApprovalsOverviewView } from './overview/views/approvals-overview-view'
import { usePendingSpendItems } from './queue/hooks/use-pending-spend-items'
import { ApprovalsQueryState } from './shared/components/approvals-query-state'

interface ApprovalScreenProps {
  displayName: string
  formatCurrency: (value: number) => string
  itemId?: string
  onSelectTab: (tab: ApprovalTabKey, params?: Record<string, string>) => void
  tab: ApprovalTabKey
}

export function ApprovalScreen({ itemId, onSelectTab, tab }: ApprovalScreenProps) {
  const [params] = useSearchParams()
  const ticketId = params.get('ticketId')
  if (ticketId) return <ApprovalTicketSequence ticketId={ticketId} onSelectTab={onSelectTab} />
  switch (tab) {
    case 'overview':
      return <ApprovalsOverviewView onSelectTab={onSelectTab} />
    case 'queue':
      return <ApprovalQueueView onSelectTab={onSelectTab} />
    case 'request':
      return <ApprovalRequestView itemId={itemId} onSelectTab={onSelectTab} />
    case 'batch':
      return <ApprovalQueueView onSelectTab={onSelectTab} />
    case 'annual-budget':
      return <ApprovalAnnualBudgetView itemId={itemId} onSelectTab={onSelectTab} />
    case 'in-year':
      return <ApprovalInYearView itemId={itemId} onSelectTab={onSelectTab} />
    case 'monitor':
      return <ApprovalMonitorView itemId={itemId} onSelectTab={onSelectTab} />
    case 'version-history':
      return <ApprovalVersionHistoryView itemId={itemId} onSelectTab={onSelectTab} />
    case 'policies':
      return <PolicyLibrary />
  }
}

function ApprovalTicketSequence({
  ticketId,
  onSelectTab
}: {
  ticketId: string
  onSelectTab: ApprovalScreenProps['onSelectTab']
}) {
  const query = usePendingSpendItems()
  const first = query.data
    ?.filter((item) => item.ticketRef?.id === ticketId)
    .sort((a, b) => (a.ticketRef?.position ?? 0) - (b.ticketRef?.position ?? 0))[0]
  return (
    <ApprovalsQueryState query={query}>
      {first ? (
        <ApprovalRequestView itemId={first.requestId} onSelectTab={onSelectTab} />
      ) : (
        <ApprovalQueueView onSelectTab={onSelectTab} />
      )}
    </ApprovalsQueryState>
  )
}
