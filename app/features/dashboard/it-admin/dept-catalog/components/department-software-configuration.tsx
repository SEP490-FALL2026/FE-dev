import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDepartmentSoftwareList } from '~/shared/api/generated/operations/department-software-list/department-software-list'
import { useItFormat } from '../../shared/hooks/use-it-format'
import { ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { itPrimaryClass } from '../../shared/components/it-form'
import { DepartmentSoftwareEditor } from './department-software-editor'

export function DepartmentSoftwareConfiguration({
  departmentId,
  canManage
}: {
  departmentId: string
  canManage: boolean
}) {
  const { t: translate } = useTranslation('itDepartmentSoftware')
  const { formatDateTime } = useItFormat()
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(false)
  const query = useDepartmentSoftwareList(departmentId, { page, pageSize: 20 })

  if (editing) return <DepartmentSoftwareEditor departmentId={departmentId} onClose={() => setEditing(false)} />

  return (
    <section className='space-y-4'>
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <div>
          <h2 className='text-lg font-semibold'>{translate('tabs.configuration')}</h2>
          <p className='max-w-3xl text-sm text-muted-foreground'>{translate('description')}</p>
        </div>
        <button
          type='button'
          className={itPrimaryClass}
          onClick={() => setEditing(true)}
          disabled={!canManage || query.isError}
        >
          {translate('editSelection')}
        </button>
      </div>
      <ItQueryState query={query}>
        {query.data?.data?.items.length ? (
          <div className='divide-y divide-border rounded-lg border border-border bg-surface'>
            {query.data.data.items.map((item) => {
              const name = `${item.applicationName} · ${item.planName ?? translate('wholeApplication')}`
              return (
                <article key={item.entryId} className='flex items-start gap-3 p-4'>
                  <div className='min-w-0 flex-1'>
                    <h3 className='break-words font-medium'>{name}</h3>
                    {item.note && <p className='whitespace-pre-wrap text-sm text-muted-foreground'>{item.note}</p>}
                    <p className='mt-1 text-right font-mono text-xs tabular-nums text-muted-foreground'>
                      {translate('addedAt')}: {formatDateTime(item.addedAt)}
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <p role='status' className='p-6 text-sm text-muted-foreground'>
            {translate('empty')}
          </p>
        )}
      </ItQueryState>
      <ItPagination page={page} pageSize={20} total={query.data?.data?.pagination.totalItems ?? 0} onChange={setPage} />
    </section>
  )
}
