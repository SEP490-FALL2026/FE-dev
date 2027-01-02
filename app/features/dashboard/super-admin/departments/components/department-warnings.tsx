import { ArrowLeft, ChevronRight, TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useDepartmentWarningList } from '~/shared/api/generated/operations/departments/department-warning-list'
import type { DepartmentWarningsResponseDtoDataItemsItem } from '~/shared/api/generated/model/departments'
import { adminButtonClass } from '../../shared/components/admin-form'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { AdminQueryState } from '../../shared/components/admin-query-state'

export function DepartmentWarnings({
  page,
  onPageChange,
  onOpen,
  onBack
}: {
  page: number
  onPageChange: (page: number) => void
  onOpen: (id: string) => void
  onBack: () => void
}) {
  const { t: translate } = useTranslation('adminOrganization')
  const query = useDepartmentWarningList({ page, pageSize: 20 })
  const data = query.data?.data
  const groups = new Map<string, DepartmentWarningsResponseDtoDataItemsItem[]>()
  for (const warning of data?.items ?? []) {
    const items = groups.get(warning.departmentId) ?? []
    items.push(warning)
    groups.set(warning.departmentId, items)
  }
  return (
    <section className='grid gap-4'>
      <button className={`${adminButtonClass} justify-self-start`} type='button' onClick={onBack}>
        <ArrowLeft aria-hidden strokeWidth={1.5} className='size-4' />
        {translate('back')}
      </button>
      <h1 className='text-xl font-semibold sm:text-2xl'>{translate('staffingWarnings')}</h1>
      <AdminQueryState query={query}>
        {data && data.pagination.totalItems === 0 && <p role='status'>{translate('noStaffingWarnings')}</p>}
        {groups.size > 0 && (
          <div className='min-w-0 divide-y divide-border/70 rounded-lg border border-border bg-surface'>
            {Array.from(groups, ([departmentId, items]) => (
              <article key={departmentId} className='flex min-w-0 flex-wrap items-center justify-between gap-3 p-4'>
                <div className='min-w-0 flex-1 basis-56 space-y-1'>
                  <h2 className='truncate font-semibold' title={items[0].name}>
                    {items[0].name}
                  </h2>
                  {items.map(({ warning }) => (
                    <p key={warning} className='flex items-center gap-2 text-sm text-warning-ink'>
                      <TriangleAlert aria-hidden strokeWidth={1.5} className='size-4 shrink-0' />
                      {translate(`warnings.${warning}`, { defaultValue: translate('unknown') })}
                    </p>
                  ))}
                </div>
                <button
                  type='button'
                  className={adminButtonClass}
                  aria-label={translate('viewDepartment', { name: items[0].name })}
                  onClick={() => onOpen(departmentId)}
                >
                  {translate('viewDetails')}
                  <ChevronRight aria-hidden strokeWidth={1.5} className='size-4' />
                </button>
              </article>
            ))}
          </div>
        )}
        <AdminPagination pagination={data?.pagination} onPageChange={onPageChange} disabled={query.isFetching} />
      </AdminQueryState>
    </section>
  )
}
