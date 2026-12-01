import { useTranslation } from 'react-i18next'
import { useBudgetCommitmentList } from '~/shared/api/generated/operations/budget-commitments/budget-commitment-list'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { ManagerDataTable } from '../../shared/components/manager-data-table'
import {
  ManagerMoney,
  ManagerPagination,
  ManagerQueryState,
  ManagerSection
} from '../../shared/components/manager-api-ui'
import { useManagerPage } from '../../shared/hooks/use-manager-page'

/** The server defines long-term commitments as the year's commitments still held, regardless of request duration. */
export function ManagerLongTermCommitments({ year, costCenterId }: { year: number; costCenterId: string }) {
  const { t: translate } = useTranslation('manager')
  const { formatDateTime } = useWorkspaceFormat()
  const paging = useManagerPage('commitmentPage')
  const query = useBudgetCommitmentList({
    year,
    costCenterId,
    longTerm: 'true',
    page: paging.page,
    pageSize: paging.pageSize
  })
  const items = !query.isError
    ? (query.data?.data?.items ?? []).filter((item) => item.year === year && item.costCenter.id === costCenterId)
    : []
  return (
    <ManagerSection
      title={translate('budgetWorkspace.views.commitments')}
      description={translate('budgetWorkspace.commitmentsHint')}
    >
      <ManagerQueryState query={query} empty={!items.length} />
      {!query.isError && (
        <ManagerDataTable
          label={translate('budgetWorkspace.views.commitments')}
          items={items}
          rowKey={(item) => item.id}
          columns={[
            {
              key: 'software',
              label: translate('application'),
              render: (item) => item.request?.software.name ?? translate('notReported')
            },
            {
              key: 'requester',
              label: translate('budgetWorkspace.employee'),
              render: (item) => item.request?.requester.fullName ?? translate('notReported')
            },
            {
              key: 'amount',
              label: translate('amount'),
              align: 'right',
              render: (item) => <ManagerMoney money={item.amount} />
            },
            {
              key: 'held',
              label: translate('budgetWorkspace.commitmentHeld'),
              align: 'right',
              render: (item) => <ManagerMoney money={item.held} />
            },
            {
              key: 'invoiced',
              label: translate('budgetWorkspace.commitmentInvoiced'),
              align: 'right',
              render: (item) => <ManagerMoney money={item.invoiced} />
            },
            {
              key: 'createdAt',
              label: translate('budgetWorkspace.createdAt'),
              align: 'right',
              render: (item) => formatDateTime(item.createdAt)
            }
          ]}
        />
      )}
      <ManagerPagination pagination={query.data?.data?.pagination} onPage={paging.onPage} busy={query.isFetching} />
    </ManagerSection>
  )
}
