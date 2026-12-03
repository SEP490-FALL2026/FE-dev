import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Clock, Info, RefreshCw } from 'lucide-react'
import { useAccessRequestTimingSummaryGet } from '~/shared/api/generated/operations/access-requests/access-request-timing-summary-get'
import { useDepartmentList } from '~/shared/api/generated/operations/departments/department-list'
import { AdminField, adminInputClass } from '../../shared/components/admin-form'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminSelect } from '../../shared/components/admin-select'
import { AdminSectionTitle } from '../../shared/components/admin-page-header'
import { WorkspaceEmptyState } from '~/shared/ui/workspace-empty-state'
import { useDashboardFormat } from '../../../dashboard-ui'

const SEGMENT_KEYS = ['NEED', 'IT_ASSESSMENT', 'QUEUE_WAIT', 'SPEND_DECISION', 'GRANT'] as const

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function daysBetween(fromDate: string, toDate: string): number {
  const startMs = Date.parse(`${fromDate}T00:00:00Z`)
  const endMs = Date.parse(`${toDate}T00:00:00Z`)
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 0
  return Math.round((endMs - startMs) / 86_400_000)
}

type DurationLabels = {
  daysHours: (days: number, hours: number) => string
  hoursMinutes: (hours: number, minutes: number) => string
  minutesSeconds: (minutes: number, seconds: number) => string
  seconds: (seconds: number) => string
}

function formatDurationSeconds(
  seconds: number | null | undefined,
  emptyLabel: string,
  labels: DurationLabels
): string {
  if (seconds === null || seconds === undefined) return emptyLabel
  const rounded = Math.max(0, Math.round(seconds))
  const days = Math.floor(rounded / 86_400)
  const hours = Math.floor((rounded % 86_400) / 3600)
  const minutes = Math.floor((rounded % 3600) / 60)
  const remainingSeconds = rounded % 60
  if (days > 0) return labels.daysHours(days, hours)
  if (hours > 0) return labels.hoursMinutes(hours, minutes)
  if (minutes > 0) return labels.minutesSeconds(minutes, remainingSeconds)
  return labels.seconds(remainingSeconds)
}

export function TimingSummaryReport() {
  const { t: translate } = useTranslation('admin')
  const { formatNumber } = useDashboardFormat()
  const durationLabels: DurationLabels = {
    daysHours: (days, hours) => translate('kpi2.duration.daysHours', { days, hours }),
    hoursMinutes: (hours, minutes) => translate('kpi2.duration.hoursMinutes', { hours, minutes }),
    minutesSeconds: (minutes, seconds) => translate('kpi2.duration.minutesSeconds', { minutes, seconds }),
    seconds: (seconds) => translate('kpi2.duration.seconds', { seconds })
  }
  const defaultRange = useMemo(() => {
    const today = new Date()
    const thirtyDaysAgo = new Date(today.getTime() - 30 * 86_400_000)
    return { from: toIsoDate(thirtyDaysAgo), to: toIsoDate(today) }
  }, [])
  const [from, setFrom] = useState(defaultRange.from)
  const [to, setTo] = useState(defaultRange.to)
  const [departmentId, setDepartmentId] = useState('')

  const rangeDays = daysBetween(from, to)
  const rangeValid = Boolean(from && to && rangeDays >= 0 && rangeDays <= 365)

  const departmentsQuery = useDepartmentList({ page: 1, pageSize: 100 })
  const summaryQuery = useAccessRequestTimingSummaryGet(
    { from, to, ...(departmentId ? { departmentId } : {}) },
    { query: { enabled: rangeValid } }
  )

  const summary = summaryQuery.data?.data
  const departmentOptions = (departmentsQuery.data?.data?.items ?? []).map((department) => ({
    value: department.id,
    label: `${department.code} · ${department.name}`
  }))

  const maxSegmentMedian = summary
    ? Math.max(1, ...SEGMENT_KEYS.map((key) => summary.segments[key].medianSeconds ?? 0))
    : 1

  return (
    <section className='space-y-6'>
      <AdminSectionTitle title={translate('kpi2.title')} hint={translate('kpi2.subtitle')} />
      <div className='soft-panel grid gap-4 p-4 sm:grid-cols-3'>
        <AdminField
          label={translate('oversight.from')}
          error={!rangeValid && rangeDays > 365 ? translate('kpi2.rangeTooLong') : undefined}
        >
          <input
            type='date'
            className={adminInputClass}
            value={from}
            max={to || undefined}
            onChange={(event) => setFrom(event.target.value)}
          />
        </AdminField>
        <AdminField label={translate('oversight.to')}>
          <input
            type='date'
            className={adminInputClass}
            value={to}
            min={from || undefined}
            onChange={(event) => setTo(event.target.value)}
          />
        </AdminField>
        <AdminField label={translate('kpi2.department')}>
          <AdminSelect
            value={departmentId}
            clearable
            onChange={setDepartmentId}
            options={departmentOptions}
            placeholder={translate('kpi2.allDepartments')}
          />
        </AdminField>
      </div>

      {rangeValid && (
        <AdminQueryState query={summaryQuery}>
          {summary && (
            <div className='space-y-6'>
              {(summary.unclosedWaits > 0 || summary.requesterBecameHeadSteps > 0) && (
                <div
                  role='note'
                  className='flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm text-warning-ink'
                >
                  <Info aria-hidden strokeWidth={1.5} className='mt-0.5 size-4 shrink-0' />
                  <p>
                    {translate('kpi2.unclosedCaveat', {
                      unclosed: formatNumber(summary.unclosedWaits),
                      becameHead: formatNumber(summary.requesterBecameHeadSteps)
                    })}
                  </p>
                </div>
              )}

              <dl className='kpi-tone-grid grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
                <div className='rounded-xl border border-border/80 bg-surface p-4 shadow-[0_1px_2px_rgb(0_0_0/4%)]'>
                  <dt className='text-xs font-medium text-muted-foreground'>{translate('kpi2.counted')}</dt>
                  <dd className='mt-2 font-mono text-2xl font-semibold tabular-nums'>
                    {formatNumber(summary.counted)}
                  </dd>
                  <dd className='mt-1 font-mono text-xs tabular-nums text-muted-foreground'>
                    {translate('kpi2.excludedHeadWait')}:{' '}
                    {formatDurationSeconds(
                      summary.excludedHeadWaitSeconds,
                      translate('kpi2.duration.zero'),
                      durationLabels
                    )}
                  </dd>
                </div>
                <div className='rounded-xl border border-border/80 bg-surface p-4 shadow-[0_1px_2px_rgb(0_0_0/4%)]'>
                  <dt className='text-xs font-medium text-muted-foreground'>{translate('kpi2.medianTotal')}</dt>
                  <dd className='mt-2 font-mono text-2xl font-semibold tabular-nums'>
                    {formatDurationSeconds(summary.medianTotalSeconds, translate('none'), durationLabels)}
                  </dd>
                </div>
                <div className='rounded-xl border border-border/80 bg-surface p-4 shadow-[0_1px_2px_rgb(0_0_0/4%)]'>
                  <dt className='text-xs font-medium text-muted-foreground'>{translate('kpi2.medianApproval')}</dt>
                  <dd className='mt-2 font-mono text-2xl font-semibold tabular-nums'>
                    {formatDurationSeconds(summary.medianApprovalSeconds, translate('none'), durationLabels)}
                  </dd>
                </div>
                <div className='rounded-xl border border-border/80 bg-surface p-4 shadow-[0_1px_2px_rgb(0_0_0/4%)]'>
                  <dt className='text-xs font-medium text-muted-foreground'>{translate('kpi2.medianGrant')}</dt>
                  <dd className='mt-2 font-mono text-2xl font-semibold tabular-nums'>
                    {formatDurationSeconds(summary.medianGrantSeconds, translate('none'), durationLabels)}
                  </dd>
                </div>
              </dl>

              {summary.counted === 0 && summary.renewals.count === 0 ? (
                <WorkspaceEmptyState icon={Clock} title={translate('kpi2.noData')} />
              ) : (
                <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]'>
                  <section className='space-y-4 rounded-xl border border-border/80 bg-surface p-5 shadow-[0_1px_2px_rgb(0_0_0/4%)]'>
                    <h3 className='text-sm font-semibold'>{translate('kpi2.segmentsTitle')}</h3>
                    <div className='space-y-3'>
                      {SEGMENT_KEYS.map((segmentKey) => {
                        const segment = summary.segments[segmentKey]
                        const ratio = segment.medianSeconds
                          ? Math.min(100, Math.round((segment.medianSeconds / maxSegmentMedian) * 100))
                          : 0
                        return (
                          <div key={segmentKey} className='space-y-1.5'>
                            <div className='flex items-center justify-between gap-4 text-sm'>
                              <span className='font-medium text-foreground'>
                                {translate(`kpi2.segments.${segmentKey}`)}
                              </span>
                              <span className='font-mono text-xs tabular-nums text-muted-foreground'>
                                {translate('kpi2.sampleCount')}: {formatNumber(segment.count)} ·{' '}
                                <strong className='text-foreground'>
                                  {formatDurationSeconds(segment.medianSeconds, translate('none'), durationLabels)}
                                </strong>
                              </span>
                            </div>
                            <div className='h-2 w-full overflow-hidden rounded-full bg-surface-subtle'>
                              <div
                                className='h-full rounded-full bg-primary transition-all duration-200'
                                style={{ width: `${ratio}%` }}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </section>

                  <section className='space-y-3 rounded-xl border border-border/80 bg-surface p-5 shadow-[0_1px_2px_rgb(0_0_0/4%)]'>
                    <div className='flex items-center gap-2'>
                      <RefreshCw aria-hidden strokeWidth={1.5} className='size-4 text-muted-foreground' />
                      <h3 className='text-sm font-semibold'>{translate('kpi2.renewalsTitle')}</h3>
                    </div>
                    <dl className='space-y-3 pt-2'>
                      <div className='flex items-center justify-between gap-3 border-b border-border/50 pb-2 text-sm'>
                        <dt className='text-muted-foreground'>{translate('kpi2.renewalCount')}</dt>
                        <dd className='font-mono font-semibold tabular-nums'>{formatNumber(summary.renewals.count)}</dd>
                      </div>
                      <div className='flex items-center justify-between gap-3 text-sm'>
                        <dt className='text-muted-foreground'>{translate('kpi2.medianApproval')}</dt>
                        <dd className='font-mono font-semibold tabular-nums'>
                          {formatDurationSeconds(
                            summary.renewals.medianApprovalSeconds,
                            translate('none'),
                            durationLabels
                          )}
                        </dd>
                      </div>
                    </dl>
                  </section>
                </div>
              )}
            </div>
          )}
        </AdminQueryState>
      )}
    </section>
  )
}
