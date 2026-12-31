import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useBudgetCycleCarriedOverList } from '~/shared/api/generated/operations/budget-cycles/budget-cycle-carried-over-list'
import { formatMoney } from '~/shared/lib/money'
import { adminButtonClass } from '~/shared/ui/form-dialog'

export function BudgetCarriedOver({ year, costCenterId }: { year: number; costCenterId: string }) {
  const { t, i18n } = useTranslation('financeBudget')
  const [page, setPage] = useState(1)
  const query = useBudgetCycleCarriedOverList(year, { costCenterId, page, pageSize: 20 })
  const result = query.data?.data
  return (
    <section className='space-y-3'>
      <h2 className='text-sm font-semibold'>{t('carriedOver.title')}</h2>
      {query.isPending && (
        <p role='status' className='text-sm'>
          {t('carriedOver.loading')}
        </p>
      )}
      {query.isError && (
        <div className='flex flex-wrap items-center gap-2 text-sm'>
          <p role='alert'>{t('carriedOver.failed')}</p>
          <button type='button' className={adminButtonClass} onClick={() => void query.refetch()}>
            {t('carriedOver.retry')}
          </button>
        </div>
      )}
      {!query.isError && result && (
        <>
          <dl className='grid gap-3 text-sm sm:grid-cols-2'>
            {(['approved', 'pendingSpend'] as const).map((total) => (
              <div key={total} className='flex items-center justify-between gap-3 rounded-lg border border-border p-3'>
                <dt>{t(`carriedOver.totals.${total}`)}</dt>
                <dd className='font-mono tabular-nums'>{formatMoney(result.totals[total], i18n.language)}</dd>
              </div>
            ))}
          </dl>
          {result.items.length > 0 ? (
            <ul className='divide-y divide-border rounded-lg border border-border'>
              {result.items.map((item) => (
                <li key={item.requestId} className='flex flex-wrap justify-between gap-2 p-3 text-sm'>
                  <div className='min-w-0'>
                    <p className='truncate' title={item.applicationName}>
                      {item.applicationName}
                    </p>
                    <p className='text-xs text-muted-foreground'>
                      {item.planName} · {t(`carriedOver.group.${item.group}`)}
                    </p>
                  </div>
                  <span className='font-mono tabular-nums'>{formatMoney(item.amount, i18n.language)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className='text-sm text-muted-foreground'>{t('carriedOver.empty')}</p>
          )}
          {result.pagination.totalPages > 1 && (
            <div className='flex justify-end gap-2'>
              <button
                type='button'
                className={adminButtonClass}
                disabled={page <= 1 || query.isFetching}
                onClick={() => setPage(page - 1)}
              >
                {t('carriedOver.previous')}
              </button>
              <button
                type='button'
                className={adminButtonClass}
                disabled={page >= result.pagination.totalPages || query.isFetching}
                onClick={() => setPage(page + 1)}
              >
                {t('carriedOver.next')}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
