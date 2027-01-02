import { useId, useRef, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type {
  SuperAdminDashboardResponseDtoDataCalendar,
  SuperAdminDashboardResponseDtoDataSections
} from '~/shared/api/generated/model/dashboards'
import { AnchoredPopover } from '~/shared/ui/anchored-popover'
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
  severity?: 'warning' | 'danger' | 'notice'
  sourceKey?: FlatMetricKey
}

function readCount(section?: CountSection) {
  const count = section?.count
  return section?.state === 'COUNTED' && typeof count === 'number' && Number.isSafeInteger(count) && count >= 0
    ? count
    : null
}

function MetricRow({ metric, onSelectTab }: { metric: Metric; onSelectTab: SuperAdminSelectTab }) {
  const { t: translate } = useTranslation('admin')
  const { formatNumber } = useDashboardFormat()
  const { section, name, sourceKey, severity } = metric
  if (!section) return null
  const count = readCount(section)
  const atSource = section.state === 'AT_SOURCE'
  const target =
    (atSource || (count ?? 0) > 0) && sourceKey ? sourceTarget(sourceKey, section.sourceOperationId) : undefined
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
  const tone =
    count && severity === 'danger'
      ? 'text-danger-ink'
      : count && severity === 'warning'
        ? 'text-warning-ink'
        : actionable
          ? 'text-primary-ink'
          : count === null
            ? 'text-muted-foreground'
            : ''
  const content = (
    <>
      <span className='min-w-0 flex-1 text-pretty first-letter:uppercase'>{name}</span>
      <span
        className={`max-w-[45%] text-right tabular-nums [overflow-wrap:anywhere] ${count === null ? 'text-sm' : 'text-base font-semibold'} ${tone}`}
      >
        {value}
      </span>
      <span className='w-4 shrink-0'>
        {actionable && <ChevronRight aria-hidden strokeWidth={1.5} className='size-4 text-muted-foreground' />}
      </span>
    </>
  )
  const row = 'flex min-h-12 w-full items-center gap-2 px-4 py-2 text-left text-sm @lg:px-5'
  return (
    <li>
      {actionable ? (
        <button
          type='button'
          className={`admin-overview-row hover:bg-surface-subtle ${row}`}
          aria-label={translate('overview.metrics.review', { name })}
          aria-description={value}
          onClick={() => (target ? onSelectTab(target.tab, target.parameters) : focusAccountHealth())}
        >
          {content}
        </button>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  )
}

function Shortcuts({ sections, onSelectTab }: { sections: Sections; onSelectTab: SuperAdminSelectTab }) {
  const { t: translate } = useTranslation('admin')
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const labelId = useId()
  const panelId = useId()
  const links = (['accountCandidates', 'congestion', 'approverConfiguration'] as const).flatMap((key) => {
    const section = sections[key]
    if (section?.state !== 'AT_SOURCE') return []
    const target = sourceTarget(key, section.sourceOperationId)
    return target ? [{ key, target }] : []
  })
  if (!links.length) return null
  return (
    <>
      <button
        type='button'
        ref={anchor}
        id={labelId}
        aria-haspopup='dialog'
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className='ml-auto flex min-h-11 shrink-0 items-center gap-1 text-sm font-medium text-primary-ink hover:underline underline-offset-4'
        onClick={() => setOpen(!open)}
      >
        {translate('overview.metrics.shortcuts')}
        <ChevronDown aria-hidden strokeWidth={1.5} className='size-4' />
      </button>
      {open && (
        <AnchoredPopover compact anchor={anchor} id={panelId} labelId={labelId} onClose={() => setOpen(false)}>
          <div className='p-1'>
            {links.map(({ key, target }) => (
              <button
                key={key}
                type='button'
                className='flex min-h-11 w-full cursor-pointer items-center rounded-md px-3 text-left text-sm hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-primary'
                onClick={() => {
                  setOpen(false)
                  onSelectTab(target.tab, target.parameters)
                }}
              >
                {translate(`overview.metrics.links.${key}`)}
              </button>
            ))}
          </div>
        </AnchoredPopover>
      )}
    </>
  )
}

export function DashboardMetrics({
  sections,
  calendar,
  onSelectTab
}: {
  sections: Sections
  calendar?: SuperAdminDashboardResponseDtoDataCalendar
  onSelectTab: SuperAdminSelectTab
}) {
  const { t: translate } = useTranslation('admin')
  const { formatDate } = useDashboardFormat()
  const [showAll, setShowAll] = useState(false)
  function metric(sourceKey: FlatMetricKey, severity?: Metric['severity']): Metric {
    return {
      name: translate(`overview.metrics.sections.${sourceKey}`),
      section: sections[sourceKey],
      sourceKey,
      severity
    }
  }

  const groups = [
    {
      key: 'departures',
      rows: (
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
        ...(key === 'revocationOverdue' && {
          severity: 'danger' as const
        })
      }))
    },
    {
      key: 'transfers',
      rows: (['revocationFailed', 'revoking'] as const).map((key) => ({
        name: translate(`overview.metrics.transfers.${key}`),
        section: sections.transfers?.[key],
        ...(key === 'revocationFailed' && {
          severity: 'danger' as const
        })
      }))
    },
    {
      key: 'organization',
      rows: [
        metric('departmentsWithoutHead', 'warning'),
        metric('departmentsWithoutItAdmin', 'warning'),
        metric('personnelNotices', 'notice'),
        metric('accountCandidates')
      ]
    },
    {
      key: 'platform',
      rows: [
        metric('workspacesBelowVendorAdminMinimum', 'warning'),
        metric('plansBelowVendorAdminMinimum', 'warning'),
        metric('backgroundJobs')
      ]
    },
    {
      key: 'access',
      rows: [metric('congestion', 'warning'), metric('approverConfiguration'), metric('superAdminRole')]
    },
    {
      key: 'seatsReturned',
      rows: (['thisMonth', 'reusedThisMonth'] as const).map((key) => ({
        name: translate(`overview.metrics.seatsReturned.${key}`),
        section: sections.seatsReturned?.[key]
      }))
    }
  ] as const
  const reported = (item: Metric) => (item.severity ? readCount(item.section) : null)
  const visibleGroups = groups
    .map(({ key, rows }) => ({
      key,
      rows: rows.filter((item) => item.section && (showAll || (reported(item) ?? 0) > 0))
    }))
    .filter((group) => group.rows.length)
  const hasCounts = groups.some((group) => group.rows.some((item) => reported(item) !== null))

  return (
    <section className='admin-overview-surface @container' aria-label={translate('overview.metrics.title')}>
      <div
        role='group'
        aria-label={translate('overview.metrics.display')}
        className='flex flex-wrap items-center gap-x-3 border-b border-border px-4 @lg:gap-x-6 @lg:px-5'
      >
        {(['priority', 'all'] as const).map((key) => (
          <button
            key={key}
            type='button'
            className='overview-mode min-h-14 py-3 text-left text-sm font-semibold text-muted-foreground hover:text-foreground'
            aria-pressed={showAll === (key === 'all')}
            onClick={() => setShowAll(key === 'all')}
          >
            {translate(`overview.metrics.${key}`)}
          </button>
        ))}
        <Shortcuts sections={sections} onSelectTab={onSelectTab} />
      </div>
      {visibleGroups.length ? (
        <div className='divide-y divide-border'>
          {visibleGroups.map(({ key, rows }) => {
            const title = translate(`overview.metrics.groups.${key}`)
            const content = (
              <>
                <ul className='divide-y divide-border/60'>
                  {rows.map((item) => (
                    <MetricRow key={item.name} metric={item} onSelectTab={onSelectTab} />
                  ))}
                </ul>
                {showAll && key === 'departures' && calendar && (
                  <p className='px-4 pb-4 text-xs text-muted-foreground @lg:px-5'>
                    {translate('overview.metrics.calendarRange', {
                      from: formatDate(calendar.from),
                      to: formatDate(calendar.to)
                    })}
                  </p>
                )}
              </>
            )
            return showAll ? (
              <details key={key} name='overview-groups' className='group'>
                <summary className='flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold hover:bg-surface-subtle @lg:px-5'>
                  {title}
                  <ChevronDown
                    aria-hidden
                    strokeWidth={1.5}
                    className='size-4 text-muted-foreground group-open:rotate-180 motion-safe:transition-transform'
                  />
                </summary>
                {content}
              </details>
            ) : (
              <section key={key} className='py-2 @lg:grid @lg:grid-cols-[30%_minmax(0,1fr)]'>
                <h2 className='px-4 pt-2 pb-1 text-sm font-semibold @lg:px-0 @lg:pt-3.5 @lg:pl-5'>{title}</h2>
                {content}
              </section>
            )
          })}
        </div>
      ) : (
        <p role='status' className='px-5 py-6 text-sm text-muted-foreground'>
          {translate(!showAll && hasCounts ? 'overview.metrics.noPriority' : 'overview.metrics.missing')}
        </p>
      )}
    </section>
  )
}
