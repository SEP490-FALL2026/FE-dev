import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWorkspaceGet, useWorkspaceList } from '~/shared/api/generated/operations/workspaces'
import {
  FinanceDrawer,
  FinancePagination,
  FinanceQueryState,
  FinanceSection,
  FinanceStat,
  FinanceStatGrid
} from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'

/** Finance reads responsibility and capacity; technical administrator identities are not rendered. */
export function CatalogWorkspaces() {
  const { t: translate } = useTranslation('financeSettings')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState('')
  const query = useWorkspaceList({ page, pageSize: 20 })
  return (
    <FinanceSection title={translate('catalogW3.workspaces')}>
      <FinanceQueryState query={query}>
        <FinanceTable
          items={query.data?.data?.items ?? []}
          rowKey={(workspace) => workspace.id}
          onOpen={(workspace) => setSelectedId(workspace.id)}
          columns={[
            { key: 'name', label: translate('catalogW3.workspace'), render: (workspace) => workspace.name },
            { key: 'vendor', label: translate('vendor'), render: (workspace) => workspace.vendor.name },
            {
              key: 'responsible',
              label: translate('catalogDetail.responsibleItAdmin'),
              render: (workspace) => workspace.responsibleItAdmin?.name ?? translate('unavailable')
            },
            {
              key: 'subscriptions',
              label: translate('subscriptions'),
              numeric: true,
              render: (workspace) => workspace.subscriptionCount
            },
            {
              key: 'flags',
              label: translate('catalogW3.flags'),
              render: (workspace) =>
                workspace.flags?.length
                  ? workspace.flags.map((flag) => translate(`catalogW3.workspaceFlags.${flag}`)).join(' · ')
                  : translate('catalogW3.noFlags')
            }
          ]}
        />
        <FinancePagination pagination={query.data?.data?.pagination} onPageChange={setPage} />
      </FinanceQueryState>
      {selectedId && <WorkspaceDetail id={selectedId} onClose={() => setSelectedId('')} />}
    </FinanceSection>
  )
}

function WorkspaceDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { t: translate } = useTranslation('financeSettings')
  const query = useWorkspaceGet(id)
  const workspace = query.data?.data
  return (
    <FinanceDrawer title={workspace?.name ?? translate('catalogW3.workspace')} onClose={onClose}>
      <FinanceQueryState query={query}>
        {workspace && (
          <FinanceStatGrid>
            <FinanceStat label={translate('vendor')} value={workspace.vendor.name} />
            <FinanceStat
              label={translate('catalogDetail.responsibleItAdmin')}
              value={workspace.responsibleItAdmin?.name ?? translate('unavailable')}
            />
            <FinanceStat label={translate('subscriptions')} value={workspace.subscriptionCount} />
            <FinanceStat label={translate('catalogW3.workingAdmins')} value={workspace.workingAdminCount} />
            <FinanceStat
              label={translate('catalogW3.flags')}
              value={
                workspace.flags?.length
                  ? workspace.flags.map((flag) => translate(`catalogW3.workspaceFlags.${flag}`)).join(' · ')
                  : translate('catalogW3.noFlags')
              }
            />
          </FinanceStatGrid>
        )}
      </FinanceQueryState>
    </FinanceDrawer>
  )
}
