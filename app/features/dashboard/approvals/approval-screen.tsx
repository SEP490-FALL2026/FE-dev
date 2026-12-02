import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { PolicyLibrary } from '~/entities/policy/components/policy-library'
import { TicketView } from '~/entities/request/tickets/ticket-view'
import type { ApprovalTabKey } from './enums'
import { ApprovalAnnualBudgetView } from './annual-budget/views/approval-annual-budget-view'
import { ApprovalMonitorView } from './monitor/views/approval-monitor-view'
import { ApprovalInYearView } from './in-year/views/approval-in-year-view'
import { ApprovalVersionHistoryView } from './annual-budget/views/approval-version-history-view'
import { ApprovalBatchView } from './queue/views/spend-batch-view'
import { ApprovalQueueView } from './queue/views/spend-queue-view'
import { ApprovalRequestView } from './queue/views/spend-request-view'
import { SpendDecisionAnalysis } from './queue/components/spend-decision-analysis'
import { usePendingSpendItems } from './queue/hooks/use-pending-spend-items'
import { ApprovalsOverviewView } from './overview/views/approvals-overview-view'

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
  if (ticketId) return <ApprovalTicketView key={ticketId} ticketId={ticketId} onSelectTab={onSelectTab} />
  switch (tab) {
    case 'overview':
      return <ApprovalsOverviewView onSelectTab={onSelectTab} />
    case 'queue':
      return <ApprovalQueueView onSelectTab={onSelectTab} />
    case 'request':
      return <ApprovalRequestView itemId={itemId} onSelectTab={onSelectTab} />
    case 'batch':
      return <ApprovalBatchView itemId={itemId} onSelectTab={onSelectTab} />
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

function ApprovalTicketView({
  ticketId,
  onSelectTab
}: {
  ticketId: string
  onSelectTab: ApprovalScreenProps['onSelectTab']
}) {
  const [analysisId, setAnalysisId] = useState<string | null>(null)
  const pending = usePendingSpendItems()
  const names = Object.fromEntries(
    (pending.data ?? [])
      .filter((item) => item.ticketRef?.id === ticketId)
      .map((item) => [item.requestId, item.plan?.applicationName ?? item.softwareName ?? item.requestId])
  )
  return (
    <TicketView
      id={ticketId}
      decisionKind='spend'
      analysisId={analysisId}
      beforeDecision={
        <SpendDecisionAnalysis id={ticketId} ticket names={names} onAnalysisIdChange={setAnalysisId} />
      }
      onOpenRequest={(requestId) => onSelectTab('request', { id: requestId })}
      onOpenBatch={(requestId) => {
        const batchId = pending.data?.find((item) => item.requestId === requestId)?.batchId
        onSelectTab('batch', batchId ? { id: batchId } : undefined)
      }}
    />
  )
}
