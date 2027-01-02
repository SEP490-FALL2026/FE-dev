import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRoleRightList } from '~/shared/api/generated/operations/role-rights/role-right-list'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { AdminQueryState } from '../../shared/components/admin-query-state'

export function RoleRightsPanel() {
  const { t } = useTranslation('admin')
  const [page, setPage] = useState(1)
  const query = useRoleRightList({ page, pageSize: 20 })
  return (
    <section className='space-y-4 rounded-lg border border-border bg-surface p-5 sm:p-6'>
      <h2 className='text-lg font-semibold'>{t('oversight.roleRights')}</h2>
      <AdminQueryState query={query}>
        {query.data?.data?.items.length ? (
          <ul className='divide-y divide-border rounded-lg border border-border'>
            {query.data.data.items.map((item) => (
              <li key={item.assignmentId} className='space-y-1 p-4 text-sm'>
                <p className='font-medium'>
                  {item.holder.fullName} · {item.holder.employeeCode}
                </p>
                <p>
                  {item.application.name} · {item.plan.name}
                </p>
                <p className='break-all text-muted-foreground'>{item.accountIdentifier}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className='text-sm text-muted-foreground'>{t('oversight.roleRightsEmpty')}</p>
        )}
        <AdminPagination pagination={query.data?.data?.pagination} disabled={query.isFetching} onPageChange={setPage} />
      </AdminQueryState>
    </section>
  )
}
