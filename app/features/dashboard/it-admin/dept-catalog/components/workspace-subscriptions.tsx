import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionList } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import { ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { SubscriptionSummary } from './subscription-summary'

export function WorkspaceSubscriptions({
  workspaceId,
  compact = false,
  onOpen
}: {
  workspaceId: string
  compact?: boolean
  onOpen: (id: string) => void
}) {
  const { t: translate } = useTranslation('itInventory')
  const [page, setPage] = useState(1)
  const pageSize = compact ? 5 : 20
  const query = useSubscriptionList({ workspaceId, page, pageSize })
  const total = query.data?.data?.pagination.totalItems ?? 0
  return (
    <section aria-label={translate('workspaceSubscriptions')} className='min-w-0 space-y-2'>
      {compact && <h3 className='text-sm font-medium'>{translate('workspaceSubscriptions')}</h3>}
      <ItQueryState query={query}>
        <div className='divide-y divide-border/60'>
          {query.data?.data?.items.map((subscription) => (
            <SubscriptionSummary key={subscription.id} subscription={subscription} onOpen={onOpen} />
          ))}
        </div>
        {query.data?.data?.items.length === 0 && (
          <p className='py-2 text-sm text-muted-foreground'>{translate('noSubscriptions')}</p>
        )}
      </ItQueryState>
      {total > pageSize && (
        <ItPagination page={page} total={total} pageSize={pageSize} onChange={setPage} disabled={query.isFetching} />
      )}
    </section>
  )
}
