import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useBudgetReviewFiguresGet } from '~/shared/api/generated/operations/budget-review-figures'
import { FinanceEmpty, FinancePagination, FinanceQueryState, FinanceSection } from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { formatMoney } from '../../shared/finance-money'
import { LightDot } from './review-line-card'

export function LiveReviewFigures({ year }: { year: number }) {
  const { t: translate, i18n } = useTranslation('financeReview')
  const [page, setPage] = useState(1)
  const query = useBudgetReviewFiguresGet({ year, page, pageSize: 20 })
  const result = query.data?.data
  const money = (value: { amount: string; currency: string }) => formatMoney(value, i18n.language)
  const percentage = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2, style: 'percent' })

  return (
    <FinanceSection title={translate('periods.live.title')}>
      <FinanceQueryState query={query}>
        {result && (
          <>
            <p className='text-sm text-muted-foreground'>
              {translate('periods.live.asOf', {
                month: result.asOfMonth,
                year: result.year,
                date: new Intl.DateTimeFormat(i18n.language, { dateStyle: 'short', timeZone: 'UTC' }).format(
                  new Date(result.asOf)
                )
              })}
            </p>
            {result.items.length === 0 ? (
              <FinanceEmpty message={translate('periods.live.empty')} />
            ) : (
              <FinanceTable
                items={result.items}
                rowKey={(item) => item.costCenter?.id ?? 'unassigned'}
                columns={[
                  {
                    key: 'costCenter',
                    label: translate('costCenter'),
                    render: (item) =>
                      item.costCenter ? `${item.costCenter.code} · ${item.costCenter.name}` : translate('noCostCenter')
                  },
                  {
                    key: 'light',
                    label: translate('periods.live.light'),
                    render: (item) => (
                      <span className='inline-flex items-center gap-2'>
                        <LightDot light={item.light} />
                        <span>{translate(`periods.lightStatuses.${item.light}`)}</span>
                      </span>
                    )
                  },
                  {
                    key: 'budget',
                    label: translate('periods.live.budget'),
                    numeric: true,
                    render: (item) => (
                      <Figures
                        values={[
                          [translate('periods.base'), money(item.base)],
                          [translate('periods.reserve'), money(item.reserve)]
                        ]}
                      />
                    )
                  },
                  {
                    key: 'spending',
                    label: translate('periods.live.spending'),
                    numeric: true,
                    render: (item) => (
                      <Figures
                        values={[
                          [translate('periods.spentCol'), money(item.spent)],
                          [translate('periods.committed'), money(item.committed)],
                          [translate('periods.pendingSpend'), money(item.pendingSpend)]
                        ]}
                      />
                    )
                  },
                  {
                    key: 'remaining',
                    label: translate('periods.live.balance'),
                    numeric: true,
                    render: (item) => (
                      <Figures
                        values={[
                          [translate('periods.remaining'), money(item.remaining)],
                          [translate('periods.live.forecast'), money(item.forecast)]
                        ]}
                      />
                    )
                  },
                  {
                    key: 'pace',
                    label: translate('periods.pace'),
                    numeric: true,
                    render: (item) =>
                      item.pacePercent === null ? '—' : percentage.format(Number(item.pacePercent) / 100)
                  }
                ]}
              />
            )}
            <FinancePagination pagination={result.pagination} onPageChange={setPage} />
          </>
        )}
      </FinanceQueryState>
    </FinanceSection>
  )
}

function Figures({ values }: { values: [string, string][] }) {
  return (
    <dl className='space-y-1.5'>
      {values.map(([label, value]) => (
        <div key={label}>
          <dt className='font-sans text-xs text-muted-foreground'>{label}</dt>
          <dd className='font-medium'>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
