import type { ItAdminTabKey } from './enums'
import { lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { LoadingIndicator } from '~/shared/ui/page-loading'
import { ItWorkspacesView } from './dept-catalog/views/it-workspaces-view'
import { WorkspaceListFlag } from '~/shared/api/generated/model/workspaces'
import './it-admin.css'
import { Navigate, useSearchParams } from 'react-router'
import { ItRenewalsView } from './renewals/views/it-renewals-view'
import { ItPurchaseDocumentsView } from './purchases/views/it-purchase-documents-view'
import { ItTransfersView } from './transfers/views/it-transfers-view'
import { ItOverviewView } from './overview/views/it-overview-view'
import { ItDepartmentWork } from './overview/components/it-department-work'
import { ItProvisioningView } from './provisioning/views/it-provisioning-view'
import { ItOffboardingView } from './offboarding/views/it-offboarding-view'
import { ItSaasIssuesView } from './saas-issues/views/it-saas-issues-view'
import { ItUnavailableView } from './shared/components/it-unavailable-view'
import { ItDevicesView } from './device-collectors/views/it-devices-view'
import { TaskScope } from './provisioning/enums/task-scope'
import { ItOptimizationView } from './optimization/it-optimization-view'
import { ItSharedStockView } from './shared-stock/it-shared-stock-view'
import { ItUsageView } from './usage/views/it-usage-view'
import { ItDepartmentSoftwareView } from './dept-catalog/views/it-department-software-view'
import { ItPersonalRequestsView } from './self-service/views/it-personal-requests-view'
import { ItPersonalSoftwareRequestView } from './self-service/views/it-personal-software-request-view'
import { TicketView } from '~/entities/request/tickets/ticket-view'
import { ItRequestDetail } from './shared/components/it-request-detail'
import { ItVendorDiscrepancies } from './reconciliation/views/it-vendor-discrepancies'
import { UsageWithoutSeat } from './reconciliation/views/usage-without-seat'

const ItDeptCatalogView = lazy(() =>
  import('./dept-catalog/views/it-dept-catalog-view').then((module) => ({ default: module.ItDeptCatalogView }))
)
const ItInvoicesView = lazy(() =>
  import('./purchases/views/it-invoices-view').then((module) => ({ default: module.ItInvoicesView }))
)
const ItStockReviewView = lazy(() =>
  import('./stock-review/views/it-stock-review-view').then((module) => ({ default: module.ItStockReviewView }))
)

export function ItAdminScreen({
  tab,
  itemId,
  onSelectTab
}: {
  tab: ItAdminTabKey
  itemId?: string
  onSelectTab: (tab: ItAdminTabKey, extraParams?: Record<string, string>) => void
}) {
  const { t: translate } = useTranslation('errors')
  return (
    <div className='it-workspace'>
      <Suspense fallback={<LoadingIndicator message={translate('loading')} />}>
        <ItAdminContent tab={tab} itemId={itemId} onSelectTab={onSelectTab} />
      </Suspense>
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
  const returnParams = new URLSearchParams(params.get('returnTo') ?? '')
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
  if (tab === 'dept-catalog' && params.get('subscriptionId')) {
    const next = new URLSearchParams(params)
    next.set('tab', 'workspaces')
    next.delete('id')
    return <Navigate replace to={{ search: `?${next}` }} />
  }
  switch (tab) {
    case 'personal-requests':
      return <ItPersonalRequestsView onSelectTab={onSelectTab} />
    case 'personal-software-request':
      return <ItPersonalSoftwareRequestView onSelectTab={onSelectTab} />
    case 'overview':
      return params.get('view') === 'departments' ? (
        <ItDepartmentWork onBack={() => onSelectTab('overview')} />
      ) : (
        <ItOverviewView onSelectTab={onSelectTab} />
      )
    case 'provisioning':
      return (
        <ItProvisioningView
          key={itemId ?? tab}
          initialTaskId={itemId}
          initialScope={params.get('scope') === 'ALL' ? TaskScope.ALL : TaskScope.MINE}
          initialQueue={
            params.get('queue') === 'tasks' ? 'tasks' : params.get('queue') === 'expiry' ? 'expiry' : 'grants'
          }
        />
      )
    case 'shared-stock':
      return <ItSharedStockView onOpenGrants={() => onSelectTab('provisioning', { queue: 'grants' })} />
    case 'stock-review':
      return <ItStockReviewView />
    case 'reconciliation':
      return params.get('source') === 'NO_ASSIGNMENT' ? (
        <UsageWithoutSeat />
      ) : (
        <ItVendorDiscrepancies initialSource={params.get('source') ?? undefined} />
      )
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
          initialId={itemId}
          initialFlag={Object.values(WorkspaceListFlag).find((flag) => flag === params.get('flag'))}
          subscriptionId={params.get('subscriptionId') ?? undefined}
          onBackFromSubscription={
            returnParams.get('tab') === 'stock-review' ? () => setParams(returnParams) : undefined
          }
          onOpen={(id, subscriptionId) =>
            onSelectTab('workspaces', {
              ...(params.get('flag') ? { flag: params.get('flag')! } : {}),
              ...(id ? { id } : {}),
              ...(subscriptionId ? { subscriptionId } : {})
            })
          }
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
      return <Navigate replace to='?tab=department-software&softwareView=proposals' />
    case 'device-collectors':
      return <ItDevicesView key={itemId ?? tab} initialId={itemId} />
    case 'license-optimization':
      return <ItOptimizationView />
    default:
      return <ItUnavailableView tab={tab} />
  }
}
