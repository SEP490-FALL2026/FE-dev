import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GhostSeatSeatStateListStatus } from '~/shared/api/generated/model/ghost-seats'
import {
  useGhostSeatOptimizationSummaryGet,
  useGhostSeatSeatStateList
} from '~/shared/api/generated/operations/ghost-seats'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { useItFormat } from '../../shared/hooks/use-it-format'

export function OptimizationUsageStatus() {
  const { t } = useTranslation('itOptimization')
  const summary = useGhostSeatOptimizationSummaryGet()
  const result = summary.data?.data
  const [expanded, setExpanded] = useState(false)
  return (
    <section className='space-y-3 rounded-lg border border-border bg-surface p-4'>
      <h2 className='font-semibold'>{t('scanData.summary')}</h2>
      <ItQueryState query={summary}>
        {result ? (
          <>
            <dl className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
              {(['G1', 'G2', 'G3', 'G4'] as const).map((group) => (
                <div key={group} className='rounded-md border border-border p-3'>
                  <dt className='font-medium'>{t(`optimization.groups.${group}`)}</dt>
                  <dd className='text-sm text-muted-foreground'>{t('scanData.counts', result.groups[group])}</dd>
                </div>
              ))}
            </dl>
            <p className='text-sm text-muted-foreground'>{t('scanData.limitation')}</p>
          </>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
      <details onToggle={(event) => setExpanded(event.currentTarget.open)}>
        <summary className='cursor-pointer py-2 font-medium'>{t('scanData.seats')}</summary>
        {expanded && <SeatStates />}
      </details>
    </section>
  )
}

function SeatStates() {
  const { t } = useTranslation('itOptimization')
  const { t: common } = useTranslation('common')
  const { formatDate } = useItFormat()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<GhostSeatSeatStateListStatus>()
  const query = useGhostSeatSeatStateList({ status, page, pageSize: 20 })
  const result = query.data?.data
  return (
    <div className='space-y-3'>
      <ItChoiceSelect
        label={t('status')}
        value={status ?? ''}
        onChange={(value) => {
          setStatus(Object.values(GhostSeatSeatStateListStatus).find((item) => item === value))
          setPage(1)
        }}
        options={[
          { value: '', label: t('all') },
          ...Object.values(GhostSeatSeatStateListStatus).map((item) => ({
            value: item,
            label: t(`scanData.status.${item}`)
          }))
        ]}
      />
      <ItQueryState query={query}>
        {result?.items.length ? (
          <ul className='divide-y divide-border rounded-md border border-border'>
            {result.items.map((item) => (
              <li key={item.assignmentId} className='space-y-1 p-3 text-sm'>
                <p className='font-medium'>
                  {item.application.applicationName} · {item.holder?.employeeCode ?? t('holderUnavailable')}
                </p>
                <p>
                  {t(`scanData.status.${item.status}`)}
                  {item.reason && <> · {common(`ghostRuns.gates.${item.reason}`)}</>}
                </p>
                {item.lastActiveDate && <p>{t('scanData.lastActive', { date: formatDate(item.lastActiveDate) })}</p>}
                {item.status === 'INACTIVE' && item.inactiveDays != null && (
                  <p>{t('scanData.inactiveDays', { count: item.inactiveDays })}</p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
      <ItPagination page={page} pageSize={20} total={result?.pagination.totalItems ?? 0} onChange={setPage} />
    </div>
  )
}
