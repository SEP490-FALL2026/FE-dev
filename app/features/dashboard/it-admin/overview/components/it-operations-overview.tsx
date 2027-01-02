import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Building2, ChevronRight, RefreshCw, TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ItAdminDashboardResponseDtoDataSections } from '~/shared/api/generated/model/dashboards'
import { WorkspaceListFlag } from '~/shared/api/generated/model/workspaces'
import { useItAdminDashboardGet } from '~/shared/api/generated/operations/dashboards/it-admin-dashboard-get'
import type { ItAdminTabKey } from '../../enums'
import { itButtonClass } from '../../shared/components/it-form'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { useItFormat } from '../../shared/hooks/use-it-format'
import { departmentUsageQuery, ItUsageChart } from './it-usage-chart'
import '~/shared/ui/workspace.css'

type SelectTab = (tab: ItAdminTabKey, extraParams?: Record<string, string>) => void
type Operation = {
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
    | 'discrepancies'
  section: Pick<ItAdminDashboardResponseDtoDataSections['grantTasks'], 'state' | 'count'>
  tab: ItAdminTabKey
  params?: Record<string, string>
}

function hasAlert({ section }: Operation) {
  return section.state === 'COUNTED' && (section.count ?? 0) > 0
}

function getOperations(sections: ItAdminDashboardResponseDtoDataSections) {
  const exceptions: Operation[] = [
    {
      key: 'deviceReturnTasksOverdue',
      section: sections.deviceReturnTasksOverdue,
      tab: 'device-collectors',
      params: { deviceView: 'returns', returnOverdue: 'true' }
    },
    {
      key: 'invoiceTasksOverdue',
      section: sections.invoiceTasksOverdue ?? { state: 'NOT_AVAILABLE', count: null },
      tab: 'purchase-invoices',
      params: { view: 'tasks', taskState: 'OPEN', taskOverdue: 'true' }
    },
    {
      key: 'transferRevocationFailed',
      section: sections.transfers.revocationFailed,
      tab: 'transfers'
    },
    {
      key: 'missingInvoicePeriods',
      section: sections.missingInvoicePeriods,
      tab: 'purchase-invoices',
      params: { view: 'missing' }
    },
    {
      key: 'workspacesBelowVendorAdminMinimum',
      section: sections.workspacesBelowVendorAdminMinimum,
      tab: 'workspaces',
      params: { flag: WorkspaceListFlag.ADMINS_BELOW_MINIMUM }
    },
    {
      key: 'plansBelowVendorAdminMinimum',
      section: sections.plansBelowVendorAdminMinimum,
      tab: 'dept-catalog'
    }
  ]
  const queues: Operation[] = [
    {
      key: 'deviceReturnTasksOpen',
      section: sections.deviceReturnTasksOpen,
      tab: 'device-collectors',
      params: { deviceView: 'returns' }
    },
    {
      key: 'invoiceTasksOpen',
      section: sections.invoiceTasksOpen ?? { state: 'NOT_AVAILABLE', count: null },
      tab: 'purchase-invoices',
      params: { view: 'tasks', taskState: 'OPEN' }
    },
    {
      key: 'grantTasks',
      section: sections.grantTasks,
      tab: 'provisioning',
      params: { queue: 'tasks' }
    },
    {
      key: 'revocationTasks',
      section: sections.revocationTasks,
      tab: 'provisioning',
      params: { queue: 'tasks' }
    },
    {
      key: 'saasIssues',
      section: sections.saasIssues,
      tab: 'saas-issues'
    },
    {
      key: 'discrepancies',
      section: sections.discrepancies,
      tab: 'reconciliation',
      params: { source: 'NO_ASSIGNMENT' }
    }
  ]
  return { exceptions, queues }
}

export function ItOperationsOverview({ onSelectTab }: { onSelectTab?: SelectTab } = {}) {
  const { t: translate } = useTranslation('itAdmin')
  const { formatDate } = useItFormat()
  const pageRef = useRef<HTMLElement>(null)
  const dashboard = useItAdminDashboardGet({ query: { retry: false } })
  const usage = useQuery(departmentUsageQuery)
  const operations = dashboard.data?.data
  const refreshing = dashboard.isFetching || usage.isFetching

  useEffect(() => {
    pageRef.current?.focus()
  }, [])

  return (
    <section ref={pageRef} tabIndex={-1} className='min-w-0 space-y-5 outline-none'>
      <header className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h1 className='text-xl font-semibold tracking-tight text-balance sm:text-2xl'>{translate('title')}</h1>
          {operations?.asOf && (
            <p className='mt-1 text-sm text-muted-foreground tabular-nums'>
              {translate('overview.asOf', { date: formatDate(operations.asOf) })}
            </p>
          )}
        </div>
        <div className='flex flex-wrap gap-2'>
          {onSelectTab && (
            <button
              type='button'
              className={itButtonClass}
              onClick={() => onSelectTab('overview', { view: 'departments' })}
            >
              <Building2 aria-hidden className='size-4' strokeWidth={1.5} />
              {translate('overview.departments')}
            </button>
          )}
          <button
            type='button'
            className={itButtonClass}
            disabled={refreshing}
            aria-busy={refreshing}
            onClick={() => void Promise.all([dashboard.refetch(), usage.refetch()])}
          >
            <RefreshCw
              aria-hidden
              className={refreshing ? 'size-4 motion-safe:animate-spin' : 'size-4'}
              strokeWidth={1.5}
            />
            {translate('overview.refresh')}
          </button>
        </div>
      </header>
      <ItQueryState query={dashboard}>
        {operations ? <Workload sections={operations.sections} onSelectTab={onSelectTab} /> : <ItEmpty />}
      </ItQueryState>
      <ItUsageChart query={usage} />
    </section>
  )
}

function Workload({
  sections,
  onSelectTab
}: {
  sections: ItAdminDashboardResponseDtoDataSections
  onSelectTab?: SelectTab
}) {
  const { t: translate } = useTranslation('itAdmin')
  const [attentionOnly, setAttentionOnly] = useState(false)
  const { exceptions, queues } = getOperations(sections)
  const alerts = exceptions.filter(hasAlert)
  const checks = attentionOnly ? alerts : [...alerts, ...exceptions.filter((operation) => !hasAlert(operation))]

  return (
    <section
      aria-label={translate('overview.workload')}
      className='overflow-hidden rounded-lg border border-border/80 bg-surface'
    >
      <header className='flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5'>
        <h2 className='text-base font-semibold tracking-tight text-balance'>{translate('overview.workload')}</h2>
        <div
          role='group'
          aria-label={translate('overview.workload')}
          className='inline-flex rounded-md bg-surface-subtle p-0.5'
        >
          {(['all', 'attention'] as const).map((filter) => (
            <button
              type='button'
              key={filter}
              aria-pressed={attentionOnly === (filter === 'attention')}
              onClick={() => setAttentionOnly(filter === 'attention')}
              className='min-h-11 min-w-14 rounded-sm px-3 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary aria-pressed:bg-surface aria-pressed:text-primary-ink aria-pressed:shadow-sm md:min-h-8'
            >
              {translate(`overview.${filter}`)}
              {filter === 'attention' && alerts.length > 0 && (
                <span aria-hidden className='ml-2 font-mono tabular-nums text-warning-ink'>
                  {alerts.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>
      <div className={attentionOnly ? '' : 'grid gap-px bg-border/70 lg:grid-cols-2'}>
        <OperationGroup title={translate('overview.exceptions')} rows={checks} exceptions onSelectTab={onSelectTab} />
        {!attentionOnly && (
          <OperationGroup title={translate('overview.queues')} rows={queues} onSelectTab={onSelectTab} />
        )}
      </div>
    </section>
  )
}

function OperationGroup({
  title,
  rows,
  exceptions,
  onSelectTab
}: {
  title: string
  rows: Operation[]
  exceptions?: boolean
  onSelectTab?: SelectTab
}) {
  const { t: translate } = useTranslation('itAdmin')
  const { formatNumber } = useItFormat()
  return (
    <section className='min-w-0 bg-surface'>
      <h3 className='bg-surface-subtle px-4 py-2 text-sm font-semibold text-balance sm:px-5'>{title}</h3>
      {!rows.length && (
        <p role='status' className='p-5 text-sm text-muted-foreground'>
          {translate('overview.noAlerts')}
        </p>
      )}
      <div className='divide-y divide-border/60'>
        {rows.map((operation) => {
          const { section, key, tab, params } = operation
          const flagged = exceptions && hasAlert(operation)
          const count = section.state === 'COUNTED' ? section.count : null
          return (
            <button
              key={key}
              type='button'
              disabled={!onSelectTab}
              onClick={() => onSelectTab?.(tab, params)}
              className='group flex min-h-11 w-full items-center gap-2 px-4 py-2 text-left text-sm transition-colors duration-150 enabled:hover:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2! focus-visible:outline-primary sm:px-5'
            >
              <span className='min-w-0 flex-1 text-pretty'>{translate(`overview.metrics.${key}`)}</span>
              {flagged && (
                <>
                  <TriangleAlert aria-hidden className='size-4 shrink-0 text-warning-ink' strokeWidth={1.5} />
                  <span className='sr-only'>{translate('overview.attention')}</span>
                </>
              )}
              {typeof count === 'number' ? (
                <span
                  className={`text-right font-mono text-base font-semibold tabular-nums ${flagged ? 'text-warning-ink' : ''}`}
                >
                  {formatNumber(count)}
                </span>
              ) : (
                <span className='max-w-28 text-right text-xs text-muted-foreground'>
                  {translate(section.state === 'AT_SOURCE' ? 'overview.atSource' : 'overview.notAvailable')}
                </span>
              )}
              {onSelectTab && (
                <ChevronRight
                  aria-hidden
                  className='size-4 shrink-0 text-muted-foreground group-hover:text-primary-ink'
                  strokeWidth={1.5}
                />
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
