import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  FileClock,
  Users,
  Activity,
  ShieldCheck,
  UserCheck,
  Server,
  Layers,
  AlertTriangle
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type {
  SuperAdminDashboardResponseDtoDataCalendar,
  SuperAdminDashboardResponseDtoDataSections
} from '~/shared/api/generated/model/dashboards'
import { useDashboardFormat } from '../../../dashboard-ui'
import type { SuperAdminSelectTab, SuperAdminTabKey } from '../../super-admin-nav'

const metrics = [
  { key: 'departmentsWithoutHead', icon: Building2 },
  { key: 'departmentsWithoutItAdmin', icon: ShieldCheck },
  { key: 'personnelNotices', icon: FileClock },
  { key: 'accountCandidates', icon: UserCheck },
  { key: 'congestion', icon: Activity },
  { key: 'approverConfiguration', icon: Users },
  { key: 'superAdminRole', icon: ShieldCheck },
  { key: 'backgroundJobs', icon: Server },
  { key: 'workspacesBelowVendorAdminMinimum', icon: AlertTriangle },
  { key: 'plansBelowVendorAdminMinimum', icon: Layers }
] as const

type FlatMetricKey = (typeof metrics)[number]['key']
type CountSection = { state: string; count: number | null; sourceOperationId: string | null; reason?: string | null }

function sourceTarget(
  key: FlatMetricKey,
  operation: string | null
): { tab: SuperAdminTabKey; parameters?: Record<string, string> } | undefined {
  if (key === 'workspacesBelowVendorAdminMinimum') {
    return { tab: 'operations', parameters: { view: 'workspaces', flag: 'ADMINS_BELOW_MINIMUM' } }
  }
  switch (operation) {
    case 'departmentList':
    case 'departmentWarningList':
      return { tab: 'departments' }
    case 'personnelNoticeList':
      return { tab: 'personnel', parameters: { section: 'notices' } }
    case 'accountCandidatesList':
      return { tab: 'personnel', parameters: { action: 'invite' } }
    case 'appUserList':
      return { tab: 'personnel', parameters: { role: 'SPENDING_APPROVER' } }
    case 'stepCongestionList':
      return { tab: 'operations' }
    case 'workspaceList':
      return { tab: 'operations', parameters: { view: 'workspaces', flag: 'ADMINS_BELOW_MINIMUM' } }
    default:
      return undefined
  }
}

function formatMetricCell(
  section: CountSection | undefined,
  formatNumber: (value: number) => string,
  atSourceLabel: string,
  noSourceLabel: string,
  reasonLabels: Record<string, string>
) {
  if (!section) return null
  const count = section.count
  const counted = section.state === 'COUNTED' && typeof count === 'number' && Number.isSafeInteger(count) && count >= 0
  return {
    counted,
    count: counted ? count : null,
    text:
      counted && typeof count === 'number'
        ? formatNumber(count)
        : section.state === 'AT_SOURCE'
          ? atSourceLabel
          : (section.reason && reasonLabels[section.reason]) || noSourceLabel
  }
}

export function DashboardMetrics({
  sections,
  asOf,
  calendar,
  onSelectTab
}: {
  sections: SuperAdminDashboardResponseDtoDataSections
  asOf: string
  calendar?: SuperAdminDashboardResponseDtoDataCalendar
  onSelectTab: SuperAdminSelectTab
}) {
  const { t: translate } = useTranslation('admin')
  const { formatNumber, formatDate } = useDashboardFormat()
  const atSourceLabel = translate('overview.metrics.atSource')
  const noSourceLabel = translate('overview.metrics.noSource')
  const reasonLabels = {
    FINANCE_FIGURES_NOT_DELIVERED: translate('overview.metrics.reasons.FINANCE_FIGURES_NOT_DELIVERED'),
    USAGE_DATA_NOT_DELIVERED: translate('overview.metrics.reasons.USAGE_DATA_NOT_DELIVERED'),
    NO_DATA_SOURCE: translate('overview.metrics.reasons.NO_DATA_SOURCE')
  }
  const departures = sections.departures
  const transfers = sections.transfers
  const seatsReturned = sections.seatsReturned
  return (
    <section aria-label={translate('overview.metrics.title')} className='space-y-4'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='text-base font-semibold'>{translate('overview.metrics.title')}</h2>
        <div className='flex flex-wrap items-center gap-3 text-xs text-muted-foreground'>
          {calendar && (
            <span className='inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-surface px-2.5 py-1 font-medium text-foreground'>
              <CalendarDays aria-hidden strokeWidth={1.5} className='size-3.5 text-primary-ink' />
              {translate('overview.metrics.calendarRange', {
                from: formatDate(calendar.from),
                to: formatDate(calendar.to)
              })}
            </span>
          )}
          <p>{translate('overview.metrics.asOf', { date: formatDate(asOf) })}</p>
        </div>
      </div>
      <div className='kpi-tone-grid grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        {metrics.map(({ key, icon: Icon }) => {
          const section = sections[key] as CountSection | undefined
          if (!section) return null
          const cell = formatMetricCell(section, formatNumber, atSourceLabel, noSourceLabel, reasonLabels)
          if (!cell) return null
          const available = section.state === 'AT_SOURCE' || cell.counted
          const target = available ? sourceTarget(key, section.sourceOperationId) : undefined
          const watchSource = available && section.sourceOperationId === 'superAdminWatchGet'
          const name = translate(`overview.metrics.sections.${key}`)
          return (
            <article key={key} className='admin-overview-surface flex min-w-0 flex-col rounded-lg p-4'>
              <div className='flex items-start justify-between gap-3'>
                <h3 className='text-sm font-medium leading-relaxed text-muted-foreground first-letter:uppercase'>
                  {name}
                </h3>
                <span className='shrink-0 text-primary-ink'>
                  <Icon aria-hidden strokeWidth={1.5} className='size-4' />
                </span>
              </div>
              <p
                className={`mt-3 ${cell.counted ? 'text-right font-mono text-2xl font-semibold tabular-nums' : 'text-sm font-medium text-muted-foreground'}`}
              >
                {cell.text}
              </p>
              {(target || watchSource) && (
                <button
                  type='button'
                  onClick={() => {
                    if (target) onSelectTab(target.tab, target.parameters)
                    else {
                      const health = document.getElementById('admin-role-health')
                      health?.scrollIntoView?.({
                        block: 'center',
                        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
                      })
                      health?.focus({ preventScroll: true })
                    }
                  }}
                  aria-label={translate('overview.metrics.review', { name })}
                  className='mt-4 inline-flex min-h-11 items-center justify-between gap-2 rounded-md text-left text-xs font-medium text-primary-ink transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary md:min-h-8'
                >
                  {translate('details')}
                  <ArrowUpRight aria-hidden strokeWidth={1.5} className='size-4' />
                </button>
              )}
            </article>
          )
        })}
      </div>
      {(departures || transfers || seatsReturned) && (
        <div className='grid gap-3 lg:grid-cols-3'>
          {departures && (
            <article className='admin-overview-surface space-y-3 rounded-lg p-4'>
              <h3 className='text-sm font-semibold'>{translate('overview.metrics.groups.departures')}</h3>
              <dl className='grid gap-2 text-sm'>
                {(
                  [
                    'upcoming',
                    'awaitingRevocation',
                    'revocationOverdue',
                    'closedThisMonth',
                    'itHandoverPending',
                    'mailboxLockPending'
                  ] as const
                ).map((subKey) => {
                  const cell = formatMetricCell(
                    departures[subKey],
                    formatNumber,
                    atSourceLabel,
                    noSourceLabel,
                    reasonLabels
                  )
                  if (!cell) return null
                  const alert = subKey === 'revocationOverdue' && (cell.count ?? 0) > 0
                  return (
                    <div
                      key={subKey}
                      className={`flex items-center justify-between gap-3 rounded-md px-2.5 py-1.5 ${alert ? 'bg-danger/10 text-danger' : 'bg-surface-subtle/60'}`}
                    >
                      <dt className={alert ? 'font-medium' : 'text-muted-foreground'}>
                        {translate(`overview.metrics.departures.${subKey}`)}
                      </dt>
                      <dd className='font-mono font-semibold tabular-nums'>{cell.text}</dd>
                    </div>
                  )
                })}
              </dl>
            </article>
          )}
          {transfers && (
            <article className='admin-overview-surface space-y-3 rounded-lg p-4'>
              <h3 className='text-sm font-semibold'>{translate('overview.metrics.groups.transfers')}</h3>
              <dl className='grid gap-2 text-sm'>
                {(['revoking', 'revocationFailed'] as const).map((subKey) => {
                  const cell = formatMetricCell(
                    transfers[subKey],
                    formatNumber,
                    atSourceLabel,
                    noSourceLabel,
                    reasonLabels
                  )
                  if (!cell) return null
                  const alert = subKey === 'revocationFailed' && (cell.count ?? 0) > 0
                  return (
                    <div
                      key={subKey}
                      className={`flex items-center justify-between gap-3 rounded-md px-2.5 py-1.5 ${alert ? 'bg-danger/10 text-danger' : 'bg-surface-subtle/60'}`}
                    >
                      <dt className={alert ? 'font-medium' : 'text-muted-foreground'}>
                        {translate(`overview.metrics.transfers.${subKey}`)}
                      </dt>
                      <dd className='font-mono font-semibold tabular-nums'>{cell.text}</dd>
                    </div>
                  )
                })}
              </dl>
            </article>
          )}
          {seatsReturned && (
            <article className='admin-overview-surface space-y-3 rounded-lg p-4'>
              <h3 className='text-sm font-semibold'>{translate('overview.metrics.groups.seatsReturned')}</h3>
              <dl className='grid gap-2 text-sm'>
                {(['thisMonth', 'reusedThisMonth'] as const).map((subKey) => {
                  const cell = formatMetricCell(
                    seatsReturned[subKey],
                    formatNumber,
                    atSourceLabel,
                    noSourceLabel,
                    reasonLabels
                  )
                  if (!cell) return null
                  return (
                    <div
                      key={subKey}
                      className='flex items-center justify-between gap-3 rounded-md bg-surface-subtle/60 px-2.5 py-1.5'
                    >
                      <dt className='text-muted-foreground'>{translate(`overview.metrics.seatsReturned.${subKey}`)}</dt>
                      <dd className='font-mono font-semibold tabular-nums'>{cell.text}</dd>
                    </div>
                  )
                })}
              </dl>
            </article>
          )}
        </div>
      )}
    </section>
  )
}
