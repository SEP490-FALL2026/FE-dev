import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DepartmentItSubstituteListState } from '~/shared/api/generated/model/departments'
import { useDepartmentItSubstituteList } from '~/shared/api/generated/operations/departments/department-it-substitute-list'
import { useItFormat as useDashboardFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { itButtonClass } from '../../shared/components/it-form'

export function ItSubstituteAssignments() {
  const { t: translate } = useTranslation('itAdmin')
  const { formatDateTime } = useDashboardFormat()
  const [state, setState] = useState<DepartmentItSubstituteListState>(DepartmentItSubstituteListState.ALL)
  const [page, setPage] = useState(1)
  const query = useDepartmentItSubstituteList({ state, page, pageSize: 10 }, { query: { retry: false } })
  const data = query.data?.data

  return (
    <section className='space-y-4 rounded-lg border border-border bg-surface p-5'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <h2 className='text-lg font-semibold tracking-tight'>{translate('overview.substitutes.title')}</h2>
          <p className='mt-1 text-sm text-muted-foreground'>{translate('overview.substitutes.hint')}</p>
        </div>
        <div className='flex flex-wrap gap-2' role='group' aria-label={translate('overview.substitutes.title')}>
          {(
            [
              [DepartmentItSubstituteListState.ALL, 'overview.substitutes.all'],
              [DepartmentItSubstituteListState.ACTIVE, 'overview.substitutes.activeOnly'],
              [DepartmentItSubstituteListState.ENDED, 'overview.substitutes.endedOnly']
            ] as const
          ).map(([value, labelKey]) => (
            <button
              key={value}
              type='button'
              className={itButtonClass}
              aria-pressed={state === value}
              onClick={() => {
                setState(value)
                setPage(1)
              }}
            >
              {translate(labelKey)}
            </button>
          ))}
        </div>
      </div>
      <ItQueryState query={query}>
        {data?.items.length ? (
          <ul className='divide-y divide-border/60'>
            {data.items.map((item) => (
              <li key={item.id} className='flex flex-wrap items-start justify-between gap-3 py-3 text-sm'>
                <div className='min-w-0 flex-1 space-y-1'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <span className='font-medium'>{item.department.name}</span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                        item.endedAt
                          ? 'border border-border bg-surface-subtle text-muted-foreground'
                          : 'border border-success/40 bg-success/10 text-success-ink'
                      }`}
                    >
                      {translate(item.endedAt ? 'overview.substitutes.ended' : 'overview.substitutes.active')}
                    </span>
                  </div>
                  <p className='text-muted-foreground'>
                    {translate('overview.substitutes.substitute')}: {item.substitute.fullName}
                    {item.replaced && (
                      <>
                        {' '}
                        · {translate('overview.substitutes.replaced')}: {item.replaced.fullName}
                      </>
                    )}
                  </p>
                  {item.reason && (
                    <p className='break-words text-xs text-muted-foreground'>
                      {translate('overview.substitutes.reason')}: {item.reason}
                    </p>
                  )}
                </div>
                <div className='text-right font-mono text-xs tabular-nums text-muted-foreground'>
                  <p>
                    {translate('overview.substitutes.appointedAt')}: {formatDateTime(item.appointedAt)}
                  </p>
                  {item.endedAt && (
                    <p>
                      {translate('overview.substitutes.endedAt')}: {formatDateTime(item.endedAt)}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className='text-sm text-muted-foreground'>{translate('overview.substitutes.empty')}</p>
        )}
      </ItQueryState>
      {data && data.pagination.totalItems > 10 && (
        <ItPagination page={page} total={data.pagination.totalItems} pageSize={10} onChange={setPage} />
      )}
    </section>
  )
}
