import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useBudgetReviewFiguresGet } from '~/shared/api/generated/operations/budget-review-figures/budget-review-figures-get'
import { useDashboardFormat } from '../../../dashboard-ui'
import { ApprovalsPagination, ApprovalsSection, ApprovalsSelect } from '../../shared/components/approvals-ui'
import { ApprovalsQueryState } from '../../shared/components/approvals-query-state'
import { ApprovalsTable } from '../../shared/components/approvals-table'
import { formatMoney } from '../../shared/approvals-money'
import { useBudgetYearOptions } from '../../shared/hooks/use-budget-year-options'

export function ApprovalBudgetFigures() {
  const { t, i18n } = useTranslation('approvalsBudget')
  const { t: review } = useTranslation('financeReview')
  const { formatDate } = useDashboardFormat()
  const [year, setYear] = useState(() => new Date().getFullYear())
  const [page, setPage] = useState(1)
  const years = useBudgetYearOptions()
  const query = useBudgetReviewFiguresGet({ year, page, pageSize: 20 })
  const figures = query.data?.data
  const money = (value: { amount: string; currency: string }) => formatMoney(value, i18n.language)

  return (
    <ApprovalsSection title={t('inYear.figures')}>
      <div className='w-full sm:w-48'>
        <ApprovalsSelect
          label={t('year')}
          options={years.options}
          value={String(year)}
          onChange={(value) => {
            setYear(Number(value))
            setPage(1)
          }}
        />
      </div>
      <ApprovalsQueryState query={query}>
        {figures && (
          <>
            <p className='text-sm text-muted-foreground'>
              {review('periods.live.asOf', {
                month: figures.asOfMonth,
                year: figures.year,
                date: formatDate(figures.asOf)
              })}
            </p>
            <ApprovalsTable
              items={figures.items}
              rowKey={(item) => item.costCenter?.id ?? 'unassigned'}
              columns={[
                {
                  key: 'costCenter',
                  label: review('costCenter'),
                  render: (item) =>
                    item.costCenter ? `${item.costCenter.code} · ${item.costCenter.name}` : t('inYear.none')
                },
                {
                  key: 'light',
                  label: review('periods.live.light'),
                  render: (item) => review(`periods.lightStatuses.${item.light}`)
                },
                { key: 'base', label: t('inYear.base'), numeric: true, render: (item) => money(item.base) },
                { key: 'reserve', label: t('inYear.reserve'), numeric: true, render: (item) => money(item.reserve) },
                { key: 'spent', label: t('inYear.spent'), numeric: true, render: (item) => money(item.spent) },
                {
                  key: 'remaining',
                  label: t('inYear.remaining'),
                  numeric: true,
                  render: (item) => money(item.remaining)
                },
                { key: 'forecast', label: t('inYear.forecast'), numeric: true, render: (item) => money(item.forecast) }
              ]}
            />
            <ApprovalsPagination pagination={figures.pagination} onPageChange={setPage} />
          </>
        )}
      </ApprovalsQueryState>
    </ApprovalsSection>
  )
}
