import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { StockReviewListResponseDtoDataItemsItem as Review } from '~/shared/api/generated/model/stock-reviews'
import { useStockReviewList } from '~/shared/api/generated/operations/stock-reviews/stock-review-list'
import {
  FinanceButton,
  FinanceEmpty,
  FinanceField,
  FinancePagination,
  FinanceQueryState,
  FinanceSection,
  FinanceStat,
  FinanceStatGrid,
  FinanceStatus,
  FinanceToolbar,
  financeInputClass
} from '../shared/components/finance-ui'
import { FinanceTable } from '../shared/components/finance-table'
import { formatDay } from '../shared/finance-date'
import { formatMoney } from '../shared/finance-money'
import { stockMinimumMonth, stockMonthLabel, stockPercent, stockPersonName, stockSubjectName } from './stock-format'

type OpenSubject = (subject: Review['subject']) => void
const reviewKey = ({ subject }: Review) => `${subject.kind}:${subject.id}`

export function StockReviewPanel({
  month,
  latestMonth,
  onMonthChange,
  onOpenTask,
  onOpenSubject
}: {
  month: string
  latestMonth: string
  onMonthChange: (month: string) => void
  onOpenTask: (id: string) => void
  onOpenSubject: OpenSubject
}) {
  const { t, i18n } = useTranslation('financeReview')
  const [page, setPage] = useState(1)
  const [selectedKey, setSelectedKey] = useState<string>()
  const lastMonth = latestMonth > '2100-12' ? '2100-12' : latestMonth
  const validMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && month >= stockMinimumMonth && month <= lastMonth
  const [year, monthNumber] = month.split('-').map(Number)
  const query = useStockReviewList({ year, month: monthNumber, page, pageSize: 20 }, { query: { enabled: validMonth } })
  const result = query.data?.data
  const selected = result?.items.find((row) => reviewKey(row) === selectedKey)
  const money = (value: Review['idleCost']) => formatMoney(value, i18n.language)
  if (selected && validMonth) {
    return (
      <StockReviewDetail
        row={selected}
        month={month}
        onBack={() => setSelectedKey(undefined)}
        onOpenTask={onOpenTask}
        onOpenSubject={onOpenSubject}
      />
    )
  }

  return (
    <>
      <FinanceToolbar>
        <div className='w-full sm:w-56'>
          <FinanceField label={t('stock.reviewMonth')} error={validMonth ? null : t('stock.closedMonthRequired')}>
            <input
              type='month'
              min={stockMinimumMonth}
              max={lastMonth}
              className={financeInputClass}
              value={month}
              aria-invalid={!validMonth || undefined}
              onChange={(event) => {
                onMonthChange(event.target.value)
                setSelectedKey(undefined)
                setPage(1)
              }}
            />
          </FinanceField>
        </div>
      </FinanceToolbar>
      {validMonth && (
        <FinanceSection title={t('stock.reviewPeriod', { month: stockMonthLabel(month, i18n.language) })}>
          <FinanceQueryState query={query}>
            {result?.items.length === 0 ? (
              <FinanceEmpty message={t('stock.noReviews')} />
            ) : (
              <FinanceTable
                items={result?.items ?? []}
                rowKey={reviewKey}
                onOpen={(row) => setSelectedKey(reviewKey(row))}
                columns={[
                  {
                    key: 'subject',
                    label: t('stock.subject'),
                    render: ({ subject }) => (
                      <div>
                        <div className='font-medium'>{stockSubjectName(subject) || t('stock.unknownSubject')}</div>
                        <div className='text-xs text-muted-foreground'>{t(`stock.kinds.${subject.kind}`)}</div>
                      </div>
                    )
                  },
                  { key: 'vacant', label: t('stock.vacant'), numeric: true, render: (row) => row.vacantSeats },
                  { key: 'idleCost', label: t('stock.idleCost'), numeric: true, render: (row) => money(row.idleCost) },
                  {
                    key: 'ratio',
                    label: t('stock.ratio'),
                    numeric: true,
                    render: (row) => (
                      <div className='space-y-1'>
                        <div>{stockPercent(row.ratioPercent, i18n.language)}</div>
                        {row.exceedsIdleRatio && <FinanceStatus value='PENDING' label={t('stock.aboveThreshold')} />}
                      </div>
                    )
                  },
                  {
                    key: 'responsible',
                    label: t('stock.responsible'),
                    render: (row) => stockPersonName(row.responsibleItAdmin)
                  },
                  {
                    key: 'task',
                    label: t('stock.tasksTab'),
                    render: ({ task }) =>
                      task ? (
                        <FinanceStatus
                          value={task.state === 'DONE' ? 'COMPLETED' : 'PENDING'}
                          label={t(`stock.states.${task.state}`)}
                        />
                      ) : (
                        t('stock.noTask')
                      )
                  }
                ]}
              />
            )}
            <FinancePagination pagination={result?.pagination} onPageChange={setPage} />
          </FinanceQueryState>
        </FinanceSection>
      )}
    </>
  )
}

function StockReviewDetail({
  row,
  month,
  onBack,
  onOpenTask,
  onOpenSubject
}: {
  row: Review
  month: string
  onBack: () => void
  onOpenTask: (id: string) => void
  onOpenSubject: OpenSubject
}) {
  const { t, i18n } = useTranslation('financeReview')
  const { subject, task } = row
  const money = (value: Review['idleCost']) => formatMoney(value, i18n.language)
  const subscription = subject.kind === 'SUBSCRIPTION'

  return (
    <div className='space-y-6'>
      <FinanceSection
        title={stockSubjectName(subject) || t('stock.unknownSubject')}
        actions={
          <>
            <FinanceButton variant='ghost' onClick={onBack}>
              {t('stock.backToReview')}
            </FinanceButton>
            <FinanceButton onClick={() => onOpenSubject(subject)}>
              {t(subscription ? 'stock.openSubscription' : 'stock.openLot')}
            </FinanceButton>
          </>
        }
      >
        <p className='text-sm text-muted-foreground'>{stockMonthLabel(month, i18n.language)}</p>
        <FinanceStatGrid columns={4}>
          <FinanceStat label={t(subscription ? 'stock.vacantSeats' : 'stock.vacantKeys')} value={row.vacantSeats} />
          <FinanceStat label={t('stock.idleCost')} value={money(row.idleCost)} />
          <FinanceStat label={t('stock.ratio')} value={stockPercent(row.ratioPercent, i18n.language)} />
          <FinanceStat label={t('stock.responsible')} value={stockPersonName(row.responsibleItAdmin)} />
          {subscription && (
            <>
              <FinanceStat label={t('stock.vendorMinimum')} value={row.vendorMinimumSeats ?? '—'} />
              <FinanceStat label={t('stock.vacantDays')} value={row.vacantDays ?? '—'} />
              <FinanceStat label={t('stock.paid')} value={money(row.paid)} />
              <FinanceStat label={t('stock.nextAdjustment')} value={formatDay(row.nextAdjustmentOn, i18n.language)} />
            </>
          )}
        </FinanceStatGrid>
        {row.exceedsIdleRatio && <FinanceStatus value='PENDING' label={t('stock.aboveThreshold')} />}
      </FinanceSection>
      {row.labels && (
        <FinanceSection title={t('stock.adjustmentCosts')}>
          <FinanceStatGrid>
            <FinanceStat label={t('stock.missedAdjustment')} value={money(row.labels.missedAdjustment)} />
            <FinanceStat label={t('stock.reducible')} value={money(row.labels.reducible)} />
            {Object.entries(row.labels.lockedUntil)
              .sort(([left], [right]) => left.localeCompare(right))
              .map(([date, amount]) => (
                <FinanceStat
                  key={date}
                  label={t('stock.lockedUntil', { date: formatDay(date, i18n.language) })}
                  value={money(amount)}
                />
              ))}
          </FinanceStatGrid>
        </FinanceSection>
      )}
      {row.vacatedFrom.length > 0 && (
        <FinanceSection title={t('stock.vacatedFrom')}>
          <FinanceTable
            items={row.vacatedFrom}
            rowKey={(item) => item.assignmentId}
            columns={[
              { key: 'department', label: t('stock.department'), render: (item) => item.departmentName ?? '—' },
              {
                key: 'endedOn',
                label: t('stock.vacatedOn'),
                numeric: true,
                render: (item) => formatDay(item.endedOn, i18n.language)
              }
            ]}
          />
        </FinanceSection>
      )}
      {task && (
        <FinanceSection
          title={t('stock.tasksTab')}
          actions={<FinanceButton onClick={() => onOpenTask(task.id)}>{t('stock.openTask')}</FinanceButton>}
        >
          <div className='flex flex-wrap items-center gap-3'>
            <FinanceStatus
              value={task.state === 'DONE' ? 'COMPLETED' : 'PENDING'}
              label={t(`stock.states.${task.state}`)}
            />
            <span className='text-sm text-muted-foreground'>
              {t('stock.taskDue', { date: formatDay(task.dueOn, i18n.language) })}
            </span>
          </div>
        </FinanceSection>
      )}
    </div>
  )
}
