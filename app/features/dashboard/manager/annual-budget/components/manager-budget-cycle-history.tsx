import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { useDepartmentBudgetCycleList } from '~/shared/api/generated/operations/budget-cycles/department-budget-cycle-list'
import { useDashboardFormat } from '../../../dashboard-ui'
import {
  ManagerPagination,
  ManagerQueryState,
  ManagerSection,
  ManagerStatus
} from '../../shared/components/manager-api-ui'
import { ManagerDataTable } from '../../shared/components/manager-data-table'
import { resetBudgetDetails } from '../budget-navigation'

export function ManagerBudgetCycleHistory({ departmentId }: { departmentId: string }) {
  const { t } = useTranslation('manager')
  const { formatDate } = useDashboardFormat()
  const [, setSearchParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const query = useDepartmentBudgetCycleList(departmentId, { page, pageSize: 20 })
  const items = query.data?.data?.items ?? []
  return (
    <ManagerSection title={t('cycleHistory.title')}>
      <ManagerQueryState query={query} empty={items.length === 0} emptyTitle={t('cycleHistory.empty')} />
      {!query.isError && items.length > 0 && (
        <ManagerDataTable
          label={t('cycleHistory.title')}
          items={items}
          rowKey={(row) => `${row.costCenter.id}:${row.year}`}
          columns={[
            { key: 'year', label: t('year'), align: 'right', render: (row) => row.year },
            { key: 'costCenter', label: t('costCenter'), render: (row) => row.costCenter.code },
            { key: 'cycle', label: t('status'), render: (row) => <ManagerStatus value={row.cycleState} /> },
            {
              key: 'submission',
              label: t('cycleHistory.submission'),
              align: 'right',
              render: (row) => formatDate(row.submissionDeadline)
            },
            {
              key: 'decision',
              label: t('cycleHistory.decision'),
              align: 'right',
              render: (row) => formatDate(row.decisionDeadline)
            },
            {
              key: 'proposal',
              label: t('cycleHistory.proposal'),
              render: (row) => (row.proposalState ? <ManagerStatus value={row.proposalState} /> : '—')
            },
            {
              key: 'version',
              label: t('cycleHistory.version'),
              render: (row) => (row.latestVersionState ? <ManagerStatus value={row.latestVersionState} /> : '—')
            }
          ]}
          onOpen={(row) =>
            setSearchParams((previous) => {
              const next = resetBudgetDetails(new URLSearchParams(previous))
              next.set('year', String(row.year))
              next.set('costCenterId', row.costCenter.id)
              return next
            })
          }
        />
      )}
      <ManagerPagination pagination={query.data?.data?.pagination} onPage={setPage} busy={query.isFetching} />
    </ManagerSection>
  )
}
