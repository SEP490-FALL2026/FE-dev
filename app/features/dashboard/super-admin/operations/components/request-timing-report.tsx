import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AccessRequestTimingSummaryGetParams } from '~/shared/api/generated/model/access-requests'
import { useAccessRequestTimingSummaryGet } from '~/shared/api/generated/operations/access-requests/access-request-timing-summary-get'
import { useDashboardFormat } from '../../../dashboard-ui'
import { AdminField, adminInputClass, adminPrimaryClass } from '../../shared/components/admin-form'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { DepartmentLookup } from '../../shared/components/department-lookup'

const millisecondsPerDay = 24 * 60 * 60 * 1000
const maximumWindowDays = 366
const segmentKinds = ['NEED', 'QUEUE_WAIT', 'SPEND_DECISION', 'GRANT'] as const

export function RequestTimingReport() {
  const { t } = useTranslation('admin')
  const { formatNumber } = useDashboardFormat()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [filters, setFilters] = useState<AccessRequestTimingSummaryGetParams>()
  const dayRange = (Date.parse(to) - Date.parse(from)) / millisecondsPerDay
  const dateError = dayRange < 0 || dayRange > maximumWindowDays
  const query = useAccessRequestTimingSummaryGet(filters ?? { from: '', to: '' }, {
    query: { enabled: filters !== undefined }
  })
  const result = query.data?.data
  const duration = (seconds: number | null) =>
    seconds === null
      ? t('none')
      : seconds >= 86400
        ? t('oversight.timing.days', { value: formatNumber(seconds / 86400) })
        : t('oversight.timing.hours', { value: formatNumber(seconds / 3600) })

  return (
    <section className='space-y-4'>
      <form
        className='soft-panel grid items-end gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3'
        onSubmit={(event) => {
          event.preventDefault()
          if (!from || !to || dateError) return
          const departmentId = String(new FormData(event.currentTarget).get('departmentId') ?? '')
          setFilters({ from, to, departmentId: departmentId || undefined })
        }}
      >
        <AdminField label={t('oversight.from')} description=''>
          <input
            className={adminInputClass}
            type='date'
            required
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </AdminField>
        <AdminField
          label={t('oversight.to')}
          description=''
          error={dateError ? t('oversight.timing.dateError') : undefined}
        >
          <input className={adminInputClass} type='date' required value={to} onChange={(e) => setTo(e.target.value)} />
        </AdminField>
        <AdminField label={t('oversight.department')}>
          <DepartmentLookup name='departmentId' required={false} />
        </AdminField>
        <button
          className={`${adminPrimaryClass} justify-self-start`}
          type='submit'
          disabled={!from || !to || dateError}
        >
          {t('oversight.audit.apply')}
        </button>
      </form>
      {filters && (
        <AdminQueryState query={query}>
          {result && (
            <dl className='grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3'>
              {(
                [
                  ['counted', formatNumber(result.counted)],
                  ['medianTotal', duration(result.medianTotalSeconds)],
                  ['medianApproval', duration(result.medianApprovalSeconds)],
                  ['medianGrant', duration(result.medianGrantSeconds)],
                  ['headWait', duration(result.excludedHeadWaitSeconds)],
                  ['unclosed', formatNumber(result.unclosedWaits)],
                  ['becameHead', formatNumber(result.requesterBecameHeadSteps)],
                  [
                    'renewals',
                    t('oversight.timing.sample', {
                      count: result.renewals.count,
                      duration: duration(result.renewals.medianApprovalSeconds)
                    })
                  ],
                  ...segmentKinds.map(
                    (kind) =>
                      [
                        kind,
                        t('oversight.timing.sample', {
                          count: result.segments[kind].count,
                          duration: duration(result.segments[kind].medianSeconds)
                        })
                      ] as const
                  )
                ] as const
              ).map(([key, value]) => (
                <div key={key} className='rounded-md bg-surface-subtle p-3'>
                  <dt className='text-sm text-muted-foreground'>{t(`oversight.timing.${key}`)}</dt>
                  <dd className='mt-1 text-right font-mono tabular-nums'>{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </AdminQueryState>
      )}
    </section>
  )
}
