import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStockReviewList } from '~/shared/api/generated/operations/stock-reviews/stock-review-list'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'
import { WorkspaceDataTable } from '~/shared/ui/workspace-data-table'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { ItPagination } from '../../shared/components/it-pagination'
import { useItFormat } from '../../shared/hooks/use-it-format'
import { StockQueryFeedback } from './stock-query-feedback'
import { StockRatio } from './stock-ratio'
import { StockReviewDetail } from './stock-review-detail'
import { StockSubject } from './stock-subject'

export function StockMonthlyReview({
  month,
  page,
  monthOptions,
  onChangeMonth,
  onChangePage,
  onOpenTask
}: {
  month: string
  page: number
  monthOptions: readonly { value: string; label: string }[]
  onChangeMonth: (month: string) => void
  onChangePage: (page: number) => void
  onOpenTask: (id: string) => void
}) {
  const { t: translate, i18n } = useTranslation('itStock')
  const { formatNumber } = useItFormat()
  const [selected, setSelected] = useState<string>()
  const [yearNumber, monthNumber] = month.split('-').map(Number)
  const query = useStockReviewList({ year: yearNumber, month: monthNumber, page, pageSize: 20 })
  const data = query.data?.data
  const row = data?.items.find((item) => item.subject.id === selected)

  return (
    <>
      <div className='w-full max-w-xs'>
        <ItChoiceSelect
          label={translate('reviewMonth')}
          value={month}
          options={monthOptions}
          onChange={onChangeMonth}
        />
      </div>
      <StockQueryFeedback query={query} monthValidation>
        {data?.items.length ? (
          <div className='min-w-0 rounded-lg border border-border/70 bg-surface'>
            <WorkspaceDataTable
              items={data.items}
              rowKey={(item) => item.subject.id}
              label={translate('review')}
              actionLabel={translate('details')}
              onOpen={(item) => setSelected(item.subject.id)}
              columns={[
                {
                  key: 'subject',
                  label: translate('subject'),
                  render: ({ subject }) => <StockSubject subject={subject} />
                },
                {
                  key: 'vacant',
                  label: translate('vacant'),
                  align: 'right',
                  render: ({ vacantSeats }) => formatNumber(vacantSeats)
                },
                {
                  key: 'idleCost',
                  label: translate('idleCost'),
                  align: 'right',
                  render: ({ idleCost }) =>
                    (idleCost && formatDecimalMoney(idleCost, i18n.language)) ?? translate('unknown')
                },
                {
                  key: 'ratio',
                  label: translate('ratio'),
                  align: 'right',
                  render: ({ ratioPercent, exceedsIdleRatio }) => (
                    <>
                      <StockRatio ratio={ratioPercent} />
                      {exceedsIdleRatio && (
                        <p className='mt-1 font-sans text-xs font-medium text-warning-ink'>{translate('exceeded')}</p>
                      )}
                    </>
                  )
                }
              ]}
            />
          </div>
        ) : (
          <p role='status' className='rounded-lg border border-border/70 bg-surface p-6 text-sm text-muted-foreground'>
            {translate('emptyReview')}
          </p>
        )}
      </StockQueryFeedback>
      {data && !query.isError && (
        <ItPagination
          page={page}
          pageSize={data.pagination.pageSize}
          total={data.pagination.totalItems}
          disabled={query.isFetching}
          onChange={onChangePage}
        />
      )}
      {row && !query.isError && (
        <StockReviewDetail row={row} onClose={() => setSelected(undefined)} onOpenTask={onOpenTask} />
      )}
    </>
  )
}
