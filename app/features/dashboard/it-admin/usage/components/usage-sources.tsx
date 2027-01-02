import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useUsageSourceGet, useUsageSourceList } from '~/shared/api/generated/operations/usage-sources'
import { useUsageImportList } from '~/shared/api/generated/operations/usage-imports/usage-import-list'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { itButtonClass, itPrimaryClass } from '../../shared/components/it-form'
import { UsageSourceEditor } from './usage-source-editor'

export function UsageSources({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation('itDepartmentWork')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<string>()
  const sources = useUsageSourceList({ page, pageSize: 20 })
  const rows = sources.data?.data?.items ?? []
  return (
    <section className='space-y-5'>
      <button className={itButtonClass} type='button' onClick={onBack}>
        {t('back')}
      </button>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h1 className='text-2xl font-semibold'>{t('usageSources.title')}</h1>
        <button className={itPrimaryClass} type='button' onClick={() => setEditing('new')}>
          {t('usageSources.add')}
        </button>
      </div>
      <ItQueryState query={sources}>
        {!rows.length && <ItEmpty />}
        <ul className='divide-y divide-border rounded-lg border border-border bg-surface'>
          {rows.map((item) => (
            <li key={item.id} className='grid gap-3 p-4 sm:grid-cols-[1fr_auto]'>
              <div className='min-w-0'>
                <p className='truncate font-medium' title={item.name}>
                  {item.application.name} · {item.name}
                </p>
                <p className='text-sm text-muted-foreground'>{item.activityDefinition}</p>
                {item.limitation && <p className='text-sm text-muted-foreground'>{item.limitation}</p>}
              </div>
              <button className={itButtonClass} type='button' onClick={() => setEditing(item.id)}>
                {t('usageSources.edit')}
              </button>
            </li>
          ))}
        </ul>
        <ItPagination
          page={page}
          pageSize={20}
          total={sources.data?.data?.pagination.totalItems ?? 0}
          onChange={setPage}
          disabled={sources.isFetching}
        />
      </ItQueryState>
      {editing === 'new' ? (
        <UsageSourceEditor onClose={() => setEditing(undefined)} />
      ) : (
        editing && <ExistingSourceEditor key={editing} id={editing} onClose={() => setEditing(undefined)} />
      )}
    </section>
  )
}

function ExistingSourceEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const source = useUsageSourceGet(id)
  const imports = useUsageImportList({ sourceId: id, status: 'COMPLETED', page: 1, pageSize: 1 })
  return (
    <ItQueryState query={source}>
      <ItQueryState query={imports}>
        {source.data?.data && (
          <UsageSourceEditor initial={source.data.data} inUse={!!imports.data?.data?.items.length} onClose={onClose} />
        )}
      </ItQueryState>
    </ItQueryState>
  )
}
