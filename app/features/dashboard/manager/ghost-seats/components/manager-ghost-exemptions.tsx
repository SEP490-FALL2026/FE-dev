import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useGhostSeatExemptionList } from '~/shared/api/generated/operations/ghost-seats/ghost-seat-exemption-list'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { ManagerDataTable } from '../../shared/components/manager-data-table'
import { ManagerPagination, ManagerQueryState, ManagerSection } from '../../shared/components/manager-api-ui'

export function ManagerGhostExemptions({ onOpen }: { onOpen: (id: string) => void }) {
  const { t: translate } = useTranslation('manager')
  const { formatDate } = useWorkspaceFormat()
  const [page, setPage] = useState(1)
  const query = useGhostSeatExemptionList({ page, pageSize: 20 })
  const data = !query.isError ? query.data?.data : null
  return (
    <ManagerSection title={translate('ghost.exemptions')}>
      <ManagerQueryState query={query} empty={!data?.items.length} />
      {data && (
        <ManagerDataTable
          label={translate('ghost.exemptions')}
          items={data.items}
          rowKey={(item) => item.id}
          onOpen={(item) => onOpen(item.recommendationId)}
          columns={[
            {
              key: 'holder',
              label: translate('employee'),
              render: (item) => item.holder?.fullName ?? translate('unknownPerson')
            },
            { key: 'application', label: translate('application'), render: (item) => item.application.applicationName },
            {
              key: 'until',
              label: translate('ghost.exemptUntil'),
              align: 'right',
              render: (item) => formatDate(item.exemptUntil)
            },
            {
              key: 'created',
              label: translate('ghost.exemptionCreated'),
              align: 'right',
              render: (item) => formatDate(item.createdAt)
            },
            {
              key: 'ended',
              label: translate('ghost.exemptionEnded'),
              align: 'right',
              render: (item) => (item.endedAt ? formatDate(item.endedAt) : translate('ghost.exemptionNotEnded'))
            }
          ]}
        />
      )}
      <ManagerPagination pagination={data?.pagination} onPage={setPage} busy={query.isFetching} />
    </ManagerSection>
  )
}
