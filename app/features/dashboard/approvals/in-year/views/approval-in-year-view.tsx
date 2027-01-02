import { CalendarClock } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useBudgetReviewPeriodList } from '~/shared/api/generated/operations/budget-review-periods/budget-review-period-list'
import { useDashboardFormat } from '../../../dashboard-ui'
import {
  ApprovalsPage,
  ApprovalsPagination,
  ApprovalsSection,
  ApprovalsSelect,
  ApprovalsToolbar
} from '../../shared/components/approvals-ui'
import { useBudgetYearOptions } from '../../shared/hooks/use-budget-year-options'
import { ApprovalsQueryState } from '../../shared/components/approvals-query-state'
import { ApprovalsTable } from '../../shared/components/approvals-table'
import { formatMoney } from '../../shared/approvals-money'
import type { ApprovalBudgetViewProps } from '../../annual-budget/budget-view-props'
import { ReviewPeriodDetail } from '../components/review-period-detail'
import { AdjustmentList } from '../components/adjustment-list'
import { AdjustmentById, ADJUSTMENT_ID_PREFIX } from '../components/adjustment-by-id'
import { DeadlineEvents } from '../components/deadline-events'
import { ApprovalBudgetFigures } from '../components/approval-budget-figures'
import { IN_YEAR_SECTIONS } from '../enums/in-year'

/** The API takes a four-digit year; anything else in the box means "every year". */
const parseYear = (value: string): number | undefined => {
  const year = Number(value)
  return /^\d{4}$/.test(value) && year >= 2000 && year <= 2999 ? year : undefined
}

/** The URL identifies the section or detail, so notifications and browser back retain their destination. */
export function ApprovalInYearView(props: ApprovalBudgetViewProps) {
  const { t: translate } = useTranslation('approvalsBudget')
  if (props.itemId?.startsWith('period:'))
    return <ReviewPeriodDetail {...props} key={props.itemId} itemId={props.itemId.slice('period:'.length)} />
  if (props.itemId?.startsWith(ADJUSTMENT_ID_PREFIX))
    return (
      <AdjustmentById
        key={props.itemId}
        id={props.itemId.slice(ADJUSTMENT_ID_PREFIX.length)}
        onBack={() => props.onSelectTab('in-year', { id: 'section:adjustments' })}
      />
    )
  const section = IN_YEAR_SECTIONS.find((value) => props.itemId === `section:${value}`) ?? 'adjustments'
  return (
    <ApprovalsPage icon={CalendarClock} title={translate('inYear.title')}>
      <nav aria-label={translate('inYear.title')} className='flex gap-2 overflow-x-auto border-b border-border/60 pb-3'>
        {IN_YEAR_SECTIONS.map((value) => (
          <button
            key={value}
            type='button'
            aria-pressed={section === value}
            className='min-h-11 shrink-0 rounded-md px-4 text-sm font-medium whitespace-nowrap transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-primary aria-pressed:bg-primary-soft aria-pressed:text-primary-ink'
            onClick={() => props.onSelectTab('in-year', { id: `section:${value}` })}
          >
            {translate(`inYear.${value}`)}
          </button>
        ))}
      </nav>
      {section === 'periods' ? (
        <PeriodList onOpen={(id) => props.onSelectTab('in-year', { id: `period:${id}` })} />
      ) : section === 'figures' ? (
        <ApprovalBudgetFigures />
      ) : section === 'deadlines' ? (
        <DeadlineEvents />
      ) : (
        <AdjustmentList onOpen={(id) => props.onSelectTab('in-year', { id: `${ADJUSTMENT_ID_PREFIX}${id}` })} />
      )}
    </ApprovalsPage>
  )
}

function YearFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t: translate } = useTranslation('approvalsBudget')
  const years = useBudgetYearOptions()
  return (
    <div className='w-full sm:w-48'>
      <ApprovalsSelect
        label={translate('year')}
        value={value}
        placeholder={translate('layout.yearPlaceholder')}
        options={[{ value: '', label: translate('inYear.allYears') }, ...years.options]}
        onChange={onChange}
      />
    </div>
  )
}

function PeriodList({ onOpen }: { onOpen: (id: string) => void }) {
  const { t: translate, i18n } = useTranslation('approvalsBudget')
  const { formatDate, formatDateTime } = useDashboardFormat()
  const [page, setPage] = useState(1)
  const [yearText, setYearText] = useState('')
  const year = parseYear(yearText)
  const query = useBudgetReviewPeriodList({ ...(year ? { year } : {}), page, pageSize: 20 })
  const person = (who: { fullName: string } | null) => who?.fullName ?? translate('inYear.none')
  return (
    <ApprovalsSection title={translate('inYear.periods')} description={translate('inYear.periodsNote')}>
      <ApprovalsToolbar>
        <YearFilter
          value={yearText}
          onChange={(value) => {
            setYearText(value)
            setPage(1)
          }}
        />
      </ApprovalsToolbar>
      <ApprovalsQueryState query={query}>
        <ApprovalsTable
          items={query.data?.data?.items ?? []}
          rowKey={(period) => period.id}
          onOpen={(period) => onOpen(period.id)}
          columns={[
            {
              key: 'period',
              label: translate('inYear.period'),
              render: (period) => `${period.month}/${period.year} · ${translate(`inYear.periodKinds.${period.kind}`)}`
            },
            {
              key: 'state',
              label: translate('state'),
              render: (period) => translate(`inYear.periodStates.${period.state}`)
            },
            {
              key: 'closed',
              label: translate('inYear.closedBy'),
              render: (period) => (
                <span>
                  {person(period.closedBy)}
                  <span className='block text-xs text-muted-foreground'>{formatDateTime(period.closedAt)}</span>
                </span>
              )
            },
            {
              key: 'due',
              label: translate('inYear.explanationsDueOn'),
              numeric: true,
              align: 'center',
              render: (period) => (period.explanationsDueOn ? formatDate(period.explanationsDueOn) : '—')
            },
            {
              key: 'signed',
              label: translate('inYear.signedBy'),
              render: (period) =>
                period.signedAt ? (
                  <span>
                    {person(period.signedBy)}
                    <span className='block text-xs text-muted-foreground'>{formatDateTime(period.signedAt)}</span>
                    {period.note && (
                      <span className='block text-xs text-muted-foreground' title={period.note}>
                        {period.note}
                      </span>
                    )}
                  </span>
                ) : (
                  translate('inYear.notSigned')
                )
            },
            {
              key: 'spent',
              label: translate('inYear.companySpent'),
              numeric: true,
              render: (period) => (period.company ? formatMoney(period.company.spent, i18n.language) : '—')
            },
            {
              key: 'pool',
              label: translate('inYear.sharedPoolUnallocated'),
              numeric: true,
              render: (period) =>
                period.company ? (
                  <span className={period.company.sharedPoolOverReserve === true ? 'text-warning-ink' : undefined}>
                    {formatMoney(period.company.sharedPoolUnallocated, i18n.language)}
                    {period.company.sharedPoolOverReserve === true && (
                      <span className='block text-xs'>{translate('inYear.overReserveShort')}</span>
                    )}
                  </span>
                ) : (
                  '—'
                )
            }
          ]}
        />
        <ApprovalsPagination pagination={query.data?.data?.pagination} onPageChange={setPage} />
      </ApprovalsQueryState>
    </ApprovalsSection>
  )
}
