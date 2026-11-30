import { useTranslation } from 'react-i18next'
import { useSpendBatchGet } from '~/shared/api/generated/operations/spend-submission/spend-batch-get'
import { useSpendBatchItemList } from '~/shared/api/generated/operations/spend-submission/spend-batch-item-list'
import { useManagerPage } from '../../shared/hooks/use-manager-page'
import {
  ManagerButton,
  ManagerPagination,
  ManagerQueryState,
  ManagerStatus
} from '../../shared/components/manager-api-ui'
export function BatchResult({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const { t: translate } = useTranslation('manager')
  const paging = useManagerPage('batchPage')
  const batch = useSpendBatchGet(id)
  const items = useSpendBatchItemList(
    id,
    { page: paging.page, pageSize: paging.pageSize },
    { query: { enabled: !!batch.data?.data && !batch.isError } }
  )
  return (
    <div>
      <ManagerQueryState query={batch} />
      {!batch.isError && batch.data?.data && (
        <div className='space-y-4'>
          <ManagerQueryState query={items} empty={!items.data?.data?.items.length} />
          {!items.isError && (
            <div className='space-y-2'>
              {items.data?.data?.items.map((item) => (
                <div
                  key={item.requestId}
                  className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface p-3.5 transition hover:border-primary/40'
                >
                  <div className='flex items-center gap-3'>
                    <span className='grid size-7 shrink-0 place-items-center rounded-lg bg-surface-subtle font-mono text-xs font-semibold text-muted-foreground'>
                      #{item.position}
                    </span>
                    <p className='text-sm font-medium text-foreground'>
                      {translate('batchItem', { position: item.position })}
                    </p>
                  </div>
                  <div className='flex items-center gap-2'>
                    <span className='text-xs text-muted-foreground'>
                      {translate(`statuses.${item.outcome}`, { defaultValue: translate('unknownStatus') })}
                    </span>
                    <ManagerStatus value={item.requestState} />
                    <ManagerButton onClick={() => onOpen(item.requestId)}>{translate('open')}</ManagerButton>
                  </div>
                </div>
              ))}
            </div>
          )}
          <ManagerPagination pagination={items.data?.data?.pagination} onPage={paging.onPage} busy={items.isFetching} />
        </div>
      )}
    </div>
  )
}
