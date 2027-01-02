import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useWorkspaceGet } from '~/shared/api/generated/operations/workspaces/workspace-get'
import { useAppUserList } from '~/shared/api/generated/operations/app-users/app-user-list'
import { adminButtonClass } from '../../shared/components/admin-form'
import { AdminEmpty, AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { AccountDetailModal } from './account-detail-modal'
import { ResponsibilityTransfer } from './responsibility-transfer'

export function RolesSubtabView() {
  const { t: translate } = useTranslation('adminAccounts')
  const [searchParams, setSearchParams] = useSearchParams()
  const workspaceId = searchParams.get('workspaceId')
  const workspace = useWorkspaceGet(workspaceId ?? '', { query: { enabled: Boolean(workspaceId), retry: false } })
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [transferring, setTransferring] = useState(false)
  const query = useAppUserList({ role: 'SPENDING_APPROVER', page, pageSize: 20 }, { query: { retry: false } })
  const data = query.data?.data
  if (workspaceId)
    return (
      <AdminQueryState query={workspace}>
        {workspace.data?.data && (
          <ResponsibilityTransfer
            initialWorkspace={{ id: workspaceId, name: workspace.data.data.name }}
            onClose={() => {
              setSearchParams((previous) => {
                const next = new URLSearchParams(previous)
                next.delete('workspaceId')
                return next
              })
            }}
          />
        )}
      </AdminQueryState>
    )
  if (transferring) return <ResponsibilityTransfer onClose={() => setTransferring(false)} />
  if (selectedId) return <AccountDetailModal page id={selectedId} onClose={() => setSelectedId(null)} />
  return (
    <div className='space-y-5'>
      <button type='button' className={adminButtonClass} onClick={() => setTransferring(true)}>
        {translate('applicationHandover.title')}
      </button>
      <p className='max-w-3xl text-sm text-muted-foreground'>{translate('derivedHint')}</p>
      <AdminQueryState query={query}>
        {!data?.items.length && <AdminEmpty />}
        {data?.items.map((account) => (
          <article
            className='flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface p-5'
            key={account.id}
          >
            <div className='min-w-0'>
              <h2 className='truncate font-semibold' title={account.employee?.fullName}>
                {account.employee?.fullName ?? translate('none')}
              </h2>
              <p className='truncate text-sm text-muted-foreground' title={account.loginEmail}>
                {account.loginEmail}
              </p>
            </div>
            <button className={adminButtonClass} disabled={query.isFetching} onClick={() => setSelectedId(account.id)}>
              {translate('details')}
            </button>
          </article>
        ))}
        <AdminPagination pagination={data?.pagination} onPageChange={setPage} disabled={query.isFetching} />
      </AdminQueryState>
    </div>
  )
}
