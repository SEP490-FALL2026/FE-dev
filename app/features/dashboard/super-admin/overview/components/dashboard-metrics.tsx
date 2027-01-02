import {
  Building2,
  CalendarDays,
  ChevronRight,
  CircleAlert,
  Layers,
  ShieldCheck,
  TriangleAlert,
  UserMinus,
  ArrowLeftRight,
  type LucideIcon
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type {
  SuperAdminDashboardResponseDtoDataCalendar,
  SuperAdminDashboardResponseDtoDataSections
} from '~/shared/api/generated/model/dashboards'
import { useDashboardFormat } from '../../../dashboard-ui'
import type { SuperAdminSelectTab, SuperAdminTabKey } from '../../super-admin-nav'

type Sections = SuperAdminDashboardResponseDtoDataSections
type CountSection = Sections['departmentsWithoutHead']
type FlatMetricKey = Exclude<keyof Sections, 'departures' | 'transfers' | 'seatsReturned'>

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
      return { tab: 'departments', parameters: { view: 'warnings' } }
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

function focusAccountHealth() {
  const health = document.getElementById('admin-role-health')
  health?.scrollIntoView?.({
    block: 'center',
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  })
  health?.focus({ preventScroll: true })
}

type Metric = {
  name: string
  section?: CountSection
  severity?: 'warning' | 'danger'
  sourceKey?: FlatMetricKey
}

function MetricGroup({
  title,
  icon: Icon,
  rows,
  onSelectTab
}: {
  title: string
  icon: LucideIcon
  rows: Metric[]
  onSelectTab: SuperAdminSelectTab
}) {
  const { t: translate } = useTranslation('admin')
  const { formatNumber } = useDashboardFormat()
  if (!rows.some((row) => row.section)) return null

  return (
    <section className='min-w-0'>
      <h2 className='flex min-h-10 items-center gap-2 bg-surface-subtle/70 px-4 py-2 text-sm font-semibold text-balance'>
        <Icon aria-hidden strokeWidth={1.5} className='size-4 shrink-0 text-primary-ink' />
        {title}
      </h2>
      <ul className='divide-y divide-border/60'>
        {rows.map(({ section, name, severity, sourceKey }) => {
          if (!section) return null
          const count =
            section.state === 'COUNTED' &&
            typeof section.count === 'number' &&
            Number.isSafeInteger(section.count) &&
            section.count >= 0
              ? section.count
              : null
          const atSource = section.state === 'AT_SOURCE'
          const alert = (count ?? 0) > 0 && severity
          const canReview = atSource || (count ?? 0) > 0
          const target = canReview && sourceKey ? sourceTarget(sourceKey, section.sourceOperationId) : undefined
          const watch = (atSource || count !== null) && section.sourceOperationId === 'superAdminWatchGet'
          const actionable = !!target || watch
          const value =
            count !== null
              ? formatNumber(count)
              : atSource
                ? translate(actionable ? 'details' : 'overview.metrics.atSource')
                : translate(`overview.metrics.reasons.${section.reason}`, {
                    defaultValue: translate('overview.metrics.noSource')
                  })
          const content = (
            <>
              <span className='min-w-0 text-left text-pretty first-letter:uppercase'>{name}</span>
              <span
                className={`ml-auto flex shrink-0 items-center gap-1.5 text-right ${count === null ? 'max-w-[42%] text-xs' : 'font-mono text-base font-semibold tabular-nums'} ${alert === 'danger' ? 'text-danger-ink' : alert === 'warning' ? 'text-warning-ink' : actionable ? 'text-primary-ink' : count === null ? 'text-muted-foreground' : ''}`}
              >
                {alert === 'danger' && <CircleAlert aria-hidden strokeWidth={1.5} className='size-4' />}
                {alert === 'warning' && <TriangleAlert aria-hidden strokeWidth={1.5} className='size-4' />}
                <span>{value}</span>
              </span>
              {actionable && (
                <ChevronRight aria-hidden strokeWidth={1.5} className='size-4 shrink-0 text-primary-ink' />
              )}
            </>
          )
          return (
            <li key={name}>
              {actionable ? (
                <button
                  type='button'
                  className='admin-overview-row flex min-h-11 w-full items-center gap-2 px-4 py-2 text-sm hover:bg-primary-soft/60 md:min-h-10'
                  aria-label={translate('overview.metrics.review', { name })}
                  aria-description={value}
                  onClick={() => (target ? onSelectTab(target.tab, target.parameters) : focusAccountHealth())}
                >
                  {content}
                </button>
              ) : (
                <div className='flex min-h-10 items-center gap-2 py-2 pr-10 pl-4 text-sm'>{content}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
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

  const { formatDate } = useDashboardFormat()
  function metric(sourceKey: FlatMetricKey, severity?: Metric['severity']): Metric {
    return {
      name: translate(`overview.metrics.sections.${sourceKey}`),
      section: sections[sourceKey],
      sourceKey,
      severity
    }
  }
  return (
    <section aria-label={translate('overview.metrics.title')} className='admin-overview-surface rounded-lg'>
      <div className='grid grid-cols-1 gap-px overflow-hidden rounded-[inherit] bg-border/70 @2xl:grid-cols-2 @min-[59rem]:grid-cols-[1.12fr_1fr_1fr]'>
        <div className='min-w-0 bg-surface'>
          <MetricGroup
            title={translate('overview.metrics.groups.organization')}
            icon={Building2}
            rows={[
              metric('departmentsWithoutHead', 'warning'),
              metric('departmentsWithoutItAdmin', 'warning'),
              metric('personnelNotices'),
              metric('accountCandidates')
            ]}
            onSelectTab={onSelectTab}
          />
          <MetricGroup
            title={translate('overview.metrics.groups.access')}
            icon={ShieldCheck}
            rows={[metric('congestion', 'warning'), metric('approverConfiguration'), metric('superAdminRole')]}
            onSelectTab={onSelectTab}
          />
        </div>
        <div className='min-w-0 bg-surface'>
          <MetricGroup
            title={translate('overview.metrics.groups.platform')}
            icon={Layers}
            rows={[
              metric('workspacesBelowVendorAdminMinimum', 'warning'),
              metric('plansBelowVendorAdminMinimum', 'warning'),
              metric('backgroundJobs')
            ]}
            onSelectTab={onSelectTab}
          />
          <MetricGroup
            title={translate('overview.metrics.groups.transfers')}
            icon={ArrowLeftRight}
            rows={(['revocationFailed', 'revoking'] as const).map((key) => ({
              name: translate(`overview.metrics.transfers.${key}`),
              section: sections.transfers?.[key],
              severity: key === 'revocationFailed' ? 'danger' : undefined
            }))}
            onSelectTab={onSelectTab}
          />
          <MetricGroup
            title={translate('overview.metrics.groups.seatsReturned')}
            icon={Layers}
            rows={(['thisMonth', 'reusedThisMonth'] as const).map((key) => ({
              name: translate(`overview.metrics.seatsReturned.${key}`),
              section: sections.seatsReturned?.[key]
            }))}
            onSelectTab={onSelectTab}
          />
        </div>
        <div className='min-w-0 bg-surface @2xl:col-span-2 @min-[59rem]:col-span-1'>
          <MetricGroup
            title={translate('overview.metrics.groups.departures')}
            icon={UserMinus}
            rows={(
              [
                'revocationOverdue',
                'awaitingRevocation',
                'itHandoverPending',
                'mailboxLockPending',
                'closedThisMonth',
                'upcoming'
              ] as const
            ).map((key) => ({
              name: translate(`overview.metrics.departures.${key}`),
              section: sections.departures?.[key],
              severity: key === 'revocationOverdue' ? 'danger' : undefined
            }))}
            onSelectTab={onSelectTab}
          />
          {calendar && (
            <p className='flex items-start gap-2 border-t border-border/60 px-4 py-3 text-xs text-pretty text-muted-foreground'>
              <CalendarDays aria-hidden strokeWidth={1.5} className='size-4 shrink-0' />
              {translate('overview.metrics.calendarRange', {
                from: formatDate(calendar.from),
                to: formatDate(calendar.to)
              })}
            </p>
          )}
          <p className='px-4 py-2 text-right text-xs text-muted-foreground @2xl:hidden'>
            {translate('overview.metrics.asOf', { date: formatDate(asOf) })}
          </p>
        </div>
      </div>
    </section>
  )
}
