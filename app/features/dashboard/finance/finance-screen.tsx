import type { FinanceTabKey } from './enums'
import { PolicyLibrary } from '~/entities/policy/components/policy-library'
import { useSearchParams } from 'react-router'
import { TicketView } from '~/entities/request/tickets/ticket-view'
import { FinanceAnnualProposalsView } from './annual-budget/views/finance-annual-proposals-view'
import { FinanceBudgetNegotiationView } from './annual-budget/views/finance-budget-negotiation-view'
import { FinanceVersionHistoryView } from './annual-budget/views/finance-version-history-view'
import { FinanceBudgetCyclesView } from './budget-cycles/views/finance-budget-cycles-view'
import { FinanceCostCentersView } from './cost-centers/views/finance-cost-centers-view'
import { FinanceSpendBatchesView } from './spend-batches/views/finance-spend-batches-view'
import { FinanceCommitmentsView } from './commitments/views/finance-commitments-view'
import { FinanceRequestMonitorView } from './request-monitor/views/finance-request-monitor-view'
import { FinancePurchaseInvoicesView } from './purchase-invoices/views/finance-purchase-invoices-view'
import { FinanceDiscrepanciesView } from './reconciliation/views/finance-discrepancies-view'
import { FinanceCommitmentReleaseView } from './commitments/views/finance-commitment-release-view'
import { FinanceCommitmentDetailView } from './commitments/views/finance-commitment-detail-view'
import { FinanceCatalogView } from './catalog/views/finance-catalog-view'
import { FinanceOverviewView } from './overview/views/finance-overview-view'
import { FinanceReviewPeriodsView } from './in-year-review/views/finance-review-periods-view'
import { FinanceUnavailable } from './shared/components/finance-unavailable'
import { FinanceAdjustmentsView } from './in-year-review/views/finance-adjustments-view'
import { FinanceSeatChargesView } from './in-year-review/views/finance-seat-charges-view'
import { FinanceOutOfProcessView } from './reconciliation/views/finance-out-of-process-view'
import { FinanceStockView } from './stock/finance-stock-view'

interface FinanceScreenProps {
  formatCurrency?: (value: number) => string
  itemId?: string
  onSelectTab: (tab: FinanceTabKey, extraParams?: Record<string, string>) => void
  tab: FinanceTabKey
}

export function FinanceScreen({ itemId, onSelectTab, tab }: FinanceScreenProps) {
  const [params, setParams] = useSearchParams()
  const ticketId = params.get('ticketId')
  if (ticketId) return <TicketView id={ticketId} onOpenRequest={(id) => onSelectTab('request-monitor', { id })} />
  const details = { itemId, onSelectTab }
  switch (tab) {
    case 'overview':
      return <FinanceOverviewView onSelectTab={onSelectTab} />
    case 'budget-cycles':
      return <FinanceBudgetCyclesView {...details} />
    case 'annual-proposals':
      return <FinanceAnnualProposalsView {...details} />
    case 'budget-negotiation':
      return <FinanceBudgetNegotiationView {...details} />
    case 'version-history':
      return <FinanceVersionHistoryView {...details} />
    case 'department-summary':
      return <FinanceAnnualProposalsView {...details} />
    case 'decision-history':
      return <FinanceBudgetNegotiationView onSelectTab={onSelectTab} />
    // Current budgets live on the cost center screen; the old budget tabs keep working as links.
    case 'cost-centers':
    case 'budgets':
    case 'department-budget':
    case 'budget-allocation':
      return <FinanceCostCentersView onSelectTab={onSelectTab} />
    case 'spend-batches':
      return <FinanceSpendBatchesView {...details} />
    case 'request-monitor':
      return <FinanceRequestMonitorView {...details} />
    case 'purchase-invoices':
      return <FinancePurchaseInvoicesView {...details} />
    case 'invoice-discrepancies':
      return <FinanceDiscrepanciesView {...details} />
    case 'commitments':
      return <FinanceCommitmentsView onSelectTab={onSelectTab} />
    case 'commitment-detail':
      return <FinanceCommitmentDetailView itemId={itemId} onSelectTab={onSelectTab} />
    case 'commitment-release':
      return <FinanceCommitmentReleaseView itemId={itemId} onSelectTab={onSelectTab} />
    case 'period-close':
      return <FinanceReviewPeriodsView {...details} />
    case 'budget-adjustments':
      return <FinanceAdjustmentsView {...details} />
    case 'seat-charges':
      return <FinanceSeatChargesView />
    case 'stock-review':
      return <FinanceStockView {...details} />
    case 'out-of-process':
      return <FinanceOutOfProcessView />
    case 'policies':
      return <PolicyLibrary />
    case 'saas-cost': {
      const sourceInvoiceId = params
        .get('sourceInvoiceId')
        ?.match(/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i)?.[0]
      return (
        <FinanceCatalogView
          itemId={itemId}
          fromInvoice={Boolean(sourceInvoiceId)}
          onClose={() => {
            if (sourceInvoiceId) {
              onSelectTab('purchase-invoices', { id: sourceInvoiceId })
              return
            }
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.delete('id')
              return next
            })
          }}
          onOpenSubscription={(id) =>
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.set('id', `subscription:${id}`)
              return next
            })
          }
          view={(['applications', 'contracts', 'workspaces', 'renewals'] as const).find(
            (value) => params.get('catalogView') === value
          )}
          onViewChange={(view) =>
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.set('catalogView', view)
              next.delete('id')
              return next
            })
          }
        />
      )
    }
    default:
      return <FinanceUnavailable onSelectTab={onSelectTab} />
  }
}
