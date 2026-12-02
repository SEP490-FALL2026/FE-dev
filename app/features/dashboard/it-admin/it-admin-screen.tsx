import type { ItAdminTabKey } from './enums'
import { ItWorkspacesView } from './dept-catalog/views/it-workspaces-view'
import { WorkspaceListFlag } from '~/shared/api/generated/model/workspaces'
import './it-admin.css'
import { useSearchParams } from 'react-router'
import { ItRenewalsView } from './renewals/views/it-renewals-view'
import { ItPurchaseDocumentsView } from './purchases/views/it-purchase-documents-view'
import { ItTransfersView } from './transfers/views/it-transfers-view'
import { ItOverviewView } from './overview/views/it-overview-view'
import { ItProvisioningView } from './provisioning/views/it-provisioning-view'
import { ItDeptCatalogView } from './dept-catalog/views/it-dept-catalog-view'
import { ItOffboardingView } from './offboarding/views/it-offboarding-view'
import { ItSaasIssuesView } from './saas-issues/views/it-saas-issues-view'
import { ItShadowItView } from './shadow-it/views/it-shadow-it-view'
import { ItReconciliationView } from './reconciliation/views/it-reconciliation-view'
import { ItUnavailableView } from './shared/components/it-unavailable-view'
import { ItDevicesView } from './device-collectors/views/it-devices-view'
import { TaskScope } from './provisioning/enums/task-scope'
import { ItOptimizationView } from './optimization/it-optimization-view'
import { ItSharedStockView } from './shared-stock/it-shared-stock-view'
import { ItUsageView } from './usage/views/it-usage-view'
import { ItDepartmentSoftwareView } from './dept-catalog/views/it-department-software-view'
import { ItInvoicesView } from './purchases/views/it-invoices-view'
import { ItPersonalRequestsView } from './self-service/views/it-personal-requests-view'
import { ItPersonalSoftwareRequestView } from './self-service/views/it-personal-software-request-view'
import { TicketView } from '~/entities/request/tickets/ticket-view'
import { PolicyLibrary } from '~/entities/policy/components/policy-library'
import { ItRequestDetail } from './shared/components/it-request-detail'

export function ItAdminScreen({
  tab,
  itemId,
  onSelectTab
}: {
  tab: ItAdminTabKey
  itemId?: string
  onSelectTab: (tab: ItAdminTabKey, extraParams?: Record<string, string>) => void
}) {
  return (
    <div className='it-workspace'>
      <ItAdminContent tab={tab} itemId={itemId} onSelectTab={onSelectTab} />
    </div>
  )
}

function ItAdminContent({
  tab,
  itemId,
  onSelectTab
}: {
  tab: ItAdminTabKey
  itemId?: string
  onSelectTab: (tab: ItAdminTabKey, extraParams?: Record<string, string>) => void
}) {
  const [params, setParams] = useSearchParams()
  const ticketId = params.get('ticketId')
  const contextId = params.get('requestContextId')
  function updateContext(values: Record<string, string>) {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    })
  }
  if (!['personal-requests', 'personal-software-request'].includes(tab)) {
    if (ticketId)
      return (
        <TicketView
          key={ticketId}
          id={ticketId}
          onOpenRequest={(id) => updateContext({ ticketId: '', requestContextId: id })}
        />
      )
    if (contextId)
      return <ItRequestDetail key={contextId} id={contextId} onBack={() => updateContext({ requestContextId: '' })} />
  }
  switch (tab) {
    case 'personal-requests':
      return <ItPersonalRequestsView onSelectTab={onSelectTab} />
    case 'personal-software-request':
      return <ItPersonalSoftwareRequestView onSelectTab={onSelectTab} />
    case 'overview':
      return <ItOverviewView onSelectTab={onSelectTab} />
    case 'provisioning':
      return (
        <ItProvisioningView
          key={itemId ?? tab}
          initialTaskId={itemId}
          initialScope={params.get('scope') === 'ALL' ? TaskScope.ALL : TaskScope.MINE}
          initialQueue={
            params.get('queue') === 'tasks' ? 'tasks' : params.get('queue') === 'expiry' ? 'expiry' : 'grants'
          }
          onSelectTab={onSelectTab}
        />
      )
    case 'shared-stock':
      return <ItSharedStockView onOpenGrants={() => onSelectTab('provisioning', { queue: 'grants' })} />
    case 'dept-catalog':
      return (
        <ItDeptCatalogView
          onSelectTab={onSelectTab}
          initialView={params.get('view') === 'terms' ? 'terms' : 'applications'}
        />
      )
    case 'workspaces':
      return (
        <ItWorkspacesView
          key={itemId ?? tab}
          initialId={itemId}
          initialFlag={Object.values(WorkspaceListFlag).find((flag) => flag === params.get('flag'))}
          onOpen={(id) => onSelectTab('workspaces', id ? { id } : {})}
        />
      )
    case 'department-software':
      return <ItDepartmentSoftwareView />
    case 'offboarding':
      return (
        <ItOffboardingView
          key={itemId ?? tab}
          initialCaseId={itemId}
          initialState={params.get('state') === 'HANDING_OVER' ? 'HANDING_OVER' : undefined}
          onSelectTab={onSelectTab}
        />
      )
    case 'saas-issues':
      return (
        <ItSaasIssuesView
          key={itemId ?? tab}
          initialIssueId={itemId}
          initialScope={params.get('scope') === 'all' ? 'all' : 'assigned'}
        />
      )
    case 'renewals':
      return (
        <ItRenewalsView
          key={itemId ?? tab}
          initialId={itemId}
          initialView={params.get('view') === 'subscriptions' ? 'subscriptions' : 'cases'}
        />
      )
    case 'purchase-documents':
      return <ItPurchaseDocumentsView />
    case 'purchase-invoices':
      return <ItInvoicesView />
    case 'usage-import':
      return <ItUsageView />
    case 'transfers':
      return <ItTransfersView key={itemId ?? tab} initialId={itemId} />
    case 'shadow-it':
      return <ItShadowItView key={itemId ?? tab} initialRequestId={itemId} onSelectTab={onSelectTab} />
    case 'reconciliation':
      return <ItReconciliationView />
    case 'device-collectors':
      return <ItDevicesView key={itemId ?? tab} initialId={itemId} />
    case 'license-optimization':
      return <ItOptimizationView />
    case 'policies':
      return <PolicyLibrary />
    default:
      return <ItUnavailableView tab={tab} />
  }
}
