import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarDays, RefreshCw } from 'lucide-react'
import { WorkspaceListFlag } from '~/shared/api/generated/model/workspaces'
import { useItAdminDashboardGet } from '~/shared/api/generated/operations/dashboards/it-admin-dashboard-get'
import { useItFormat as useDashboardFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import type { ItAdminTabKey } from '../../enums'
import { ItQueryState } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'
import { ItUsageChart } from './it-usage-chart'
import { ItSubstituteAssignments } from './it-substitute-assignments'
import '~/shared/ui/workspace.css'

type DashboardSection = {
  state: 'COUNTED' | 'AT_SOURCE' | 'NOT_AVAILABLE'
  count: number | null
}

type KpiCardConfig = {
  key:
    | 'deviceReturnTasksOpen'
    | 'deviceReturnTasksOverdue'
    | 'transferRevocationFailed'
    | 'workspacesBelowVendorAdminMinimum'
    | 'plansBelowVendorAdminMinimum'
    | 'missingInvoicePeriods'
    | 'invoiceTasksOpen'
    | 'invoiceTasksOverdue'
    | 'grantTasks'
    | 'revocationTasks'
    | 'saasIssues'
  section: DashboardSection
  tab: ItAdminTabKey
  params?: Record<string, string>
  alert?: boolean
}

export function ItOperationsOverview({
  onSelectTab
}: {
  onSelectTab?: (tab: ItAdminTabKey, extraParams?: Record<string, string>) => void
} = {}) {
  const { t: translate } = useTranslation('itAdmin')
  const { formatDate } = useDashboardFormat()
  const pageRef = useRef<HTMLElement>(null)
  const dashboard = useItAdminDashboardGet({ query: { retry: false } })
  const data = dashboard.data?.data

  useEffect(() => {
    pageRef.current?.focus()
  }, [])

  const cards: KpiCardConfig[] = data
    ? [
        {
          key: 'deviceReturnTasksOpen',
          section: data.sections.deviceReturnTasksOpen,
          tab: 'device-collectors',
          params: { deviceView: 'returns' }
        },
        {
          key: 'deviceReturnTasksOverdue',
          section: data.sections.deviceReturnTasksOverdue,
          tab: 'device-collectors',
          params: { deviceView: 'returns' },
          alert: true
        },
        {
          key: 'transferRevocationFailed',
          section: data.sections.transfers.revocationFailed,
          tab: 'transfers',
          alert: true
        },
        {
          key: 'workspacesBelowVendorAdminMinimum',
          section: data.sections.workspacesBelowVendorAdminMinimum,
          tab: 'workspaces',
          params: { flag: WorkspaceListFlag.ADMINS_BELOW_MINIMUM },
          alert: true
        },
        {
          key: 'plansBelowVendorAdminMinimum',
          section: data.sections.plansBelowVendorAdminMinimum,
          tab: 'dept-catalog',
          alert: true
        },
        {
          key: 'invoiceTasksOpen',
          section: data.sections.invoiceTasksOpen ?? { state: 'NOT_AVAILABLE', count: null },
          tab: 'purchase-invoices',
          params: { view: 'tasks', taskState: 'OPEN' }
        },
        {
          key: 'invoiceTasksOverdue',
          section: data.sections.invoiceTasksOverdue ?? { state: 'NOT_AVAILABLE', count: null },
          tab: 'purchase-invoices',
          params: { view: 'tasks', taskState: 'OPEN', taskOverdue: 'true' },
          alert: true
        },
        {
          key: 'missingInvoicePeriods',
          section: data.sections.missingInvoicePeriods,
          tab: 'purchase-invoices',
          params: { view: 'missing' },
          alert: true
        },
        {
          key: 'grantTasks',
          section: data.sections.grantTasks,
          tab: 'provisioning',
          params: { queue: 'tasks' }
        },
        {
          key: 'revocationTasks',
          section: data.sections.revocationTasks,
          tab: 'provisioning',
          params: { queue: 'tasks' }
        },
        {
          key: 'saasIssues',
          section: data.sections.saasIssues,
          tab: 'saas-issues'
        }
      ]
    : []

  function renderSectionValue(section: DashboardSection) {
    if (section.state === 'COUNTED' && typeof section.count === 'number') {
      return String(section.count)
    }
    if (section.state === 'AT_SOURCE') return translate('overview.atSource')
    return translate('overview.notAvailable')
  }

  return (
    <section ref={pageRef} tabIndex={-1} className='space-y-6 outline-none'>
      <header className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <h1 className='text-xl font-semibold tracking-tight [text-wrap:balance] sm:text-2xl'>{translate('title')}</h1>
          {data?.asOf && (
            <p className='mt-1 text-sm text-muted-foreground'>
              {translate('overview.asOf', { date: formatDate(data.asOf) })}
            </p>
          )}
        </div>
        <button
          type='button'
          className={itButtonClass}
          disabled={dashboard.isFetching}
          onClick={() => void dashboard.refetch()}
        >
          <RefreshCw aria-hidden className='mr-1.5 inline size-4' strokeWidth={1.5} />
          {translate('overview.refresh')}
        </button>
      </header>

      {data?.calendar && (
        <section className='flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface p-5'>
          <div className='flex items-start gap-3'>
            <CalendarDays aria-hidden className='mt-0.5 size-5 shrink-0 text-primary' strokeWidth={1.5} />
            <div>
              <h2 className='font-semibold tracking-tight'>{translate('overview.calendarTitle')}</h2>
              <p className='mt-1 font-mono text-sm tabular-nums text-muted-foreground'>
                {translate('overview.calendarRange', {
                  from: formatDate(data.calendar.from),
                  to: formatDate(data.calendar.to)
                })}
              </p>
            </div>
          </div>
          <div className='flex flex-wrap gap-2'>
            <button
              type='button'
              className={itButtonClass}
              onClick={() => onSelectTab?.('offboarding', { state: 'HANDING_OVER' })}
            >
              {translate('overview.calendarOffboarding')}
            </button>
            <button type='button' className={itButtonClass} onClick={() => onSelectTab?.('transfers')}>
              {translate('overview.calendarTransfers')}
            </button>
          </div>
        </section>
      )}

      <ItUsageChart />

      <ItSubstituteAssignments />

      <ItQueryState query={dashboard}>
        {data && (
          <section aria-label={translate('overview.workload')} className='space-y-3'>
            <h2 className='text-lg font-semibold tracking-tight'>{translate('overview.workload')}</h2>
            <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5'>
              {cards.map((card) => {
                const hasAlert = card.alert && card.section.state === 'COUNTED' && (card.section.count ?? 0) > 0
                return (
                  <button
                    key={card.key}
                    type='button'
                    onClick={() => onSelectTab?.(card.tab, card.params)}
                    className={`flex min-h-24 flex-col justify-between rounded-lg border p-4 text-left transition-colors hover:bg-surface-subtle ${
                      hasAlert ? 'border-warning/60 bg-warning/5' : 'border-border bg-surface'
                    }`}
                  >
                    <span className='text-xs font-medium text-muted-foreground'>
                      {translate(`overview.metrics.${card.key}`)}
                    </span>
                    <span
                      className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                        hasAlert ? 'text-warning-ink' : 'text-foreground'
                      }`}
                    >
                      {renderSectionValue(card.section)}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        )}
      </ItQueryState>
    </section>
  )
}
