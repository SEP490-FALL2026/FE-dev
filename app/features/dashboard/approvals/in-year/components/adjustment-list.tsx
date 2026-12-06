import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { poolTransferSide } from '~/entities/budget/budget-transfer'
import { useBudgetAdjustmentList } from '~/shared/api/generated/operations/budget-adjustments/budget-adjustment-list'
import { BudgetAdjustmentListState } from '~/shared/api/generated/model/budget-adjustments/budgetAdjustmentListState'
import { useDashboardFormat } from '../../../dashboard-ui'
import { useBudgetYearOptions } from '../../shared/hooks/use-budget-year-options'
import {
  ApprovalsPagination,
  ApprovalsSection,
  ApprovalsSelect,
  ApprovalsToolbar
} from '../../shared/components/approvals-ui'
import { ApprovalsQueryState } from '../../shared/components/approvals-query-state'
import { ApprovalsTable } from '../../shared/components/approvals-table'
import { formatMoney } from '../../shared/approvals-money'

export function AdjustmentList({ onOpen }: { onOpen: (id: string) => void }) {
  const { t: translate, i18n } = useTranslation('approvalsBudget')
  const { t: translateApprovals } = useTranslation('approvals')
  const { formatDateTime } = useDashboardFormat()
  const years = useBudgetYearOptions()
  const [page, setPage] = useState(1)
  const [year, setYear] = useState('')
  const [state, setState] = useState<BudgetAdjustmentListState | ''>('')
  const query = useBudgetAdjustmentList({
    ...(year ? { year: Number(year) } : {}),
    ...(state ? { state } : {}),
    page,
    pageSize: 20
  })
  return (
    <ApprovalsSection title={translate('inYear.adjustments')} description={translate('inYear.adjustmentsNote')}>
      <ApprovalsToolbar>
        <div className='w-full sm:w-48'>
          <ApprovalsSelect
            label={translate('year')}
            value={year}
            options={[{ value: '', label: translate('inYear.allYears') }, ...years.options]}
            onChange={(value) => {
              setYear(value)
              setPage(1)
            }}
          />
        </div>
        <div className='w-full sm:w-56'>
          <ApprovalsSelect
            label={translate('inYear.status')}
            value={state}
            options={[
              { value: '', label: translate('inYear.allStates') },
              ...Object.values(BudgetAdjustmentListState).map((value) => ({
                value,
                label: translate(`inYear.states.${value}`)
              }))
            ]}
            onChange={(value) => {
              setState(Object.values(BudgetAdjustmentListState).find((item) => item === value) ?? '')
              setPage(1)
            }}
          />
        </div>
      </ApprovalsToolbar>
      <ApprovalsQueryState query={query}>
        <ApprovalsTable
          items={query.data?.data?.items ?? []}
          rowKey={(item) => item.id}
          onOpen={(item) => onOpen(item.id)}
          columns={[
            {
              key: 'kind',
              label: translate('inYear.kind'),
              render: (item) => translate(`inYear.kinds.${item.kind}`, { defaultValue: translateApprovals('unknown') })
            },
            {
              key: 'from',
              label: translate('inYear.from'),
              render: (item) =>
                item.from?.name ??
                translate(poolTransferSide(item.kind) === 'from' ? 'inYear.sharedPool' : 'inYear.none')
            },
            {
              key: 'to',
              label: translate('inYear.to'),
              render: (item) =>
                item.to?.name ?? translate(poolTransferSide(item.kind) === 'to' ? 'inYear.sharedPool' : 'inYear.none')
            },
            {
              key: 'amount',
              label: translate('inYear.amount'),
              numeric: true,
              render: (item) => formatMoney(item.amount, i18n.language)
            },
            {
              key: 'state',
              label: translate('inYear.status'),
              render: (item) =>
                translate(`inYear.states.${item.state}`, { defaultValue: translateApprovals('unknown') })
            },
            {
              key: 'createdAt',
              label: translate('inYear.proposedAt'),
              numeric: true,
              render: (item) => formatDateTime(item.createdAt)
            }
          ]}
        />
        <ApprovalsPagination pagination={query.data?.data?.pagination} onPageChange={setPage} />
      </ApprovalsQueryState>
    </ApprovalsSection>
  )
}
