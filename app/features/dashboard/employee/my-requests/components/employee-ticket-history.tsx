import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { accessRequestEventList } from '~/shared/api/generated/operations/access-requests/access-request-event-list'
import type { RequestEventPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/access-requests/requestEventPageResponseDtoDataItemsItem'
import { useDashboardFormat } from '../../../dashboard-ui'
import { EmployeeButton } from '../../shared/components/employee-api-ui'

type Item = { id: string; name: string }
type HistoryGroup = { event: RequestEventPageResponseDtoDataItemsItem; ids: string[] }

export function EmployeeTicketHistory({ items }: { items: Item[] }) {
  const { t } = useTranslation('requestFlow')
  const { formatDateTime } = useDashboardFormat()
  const query = useQuery({
    queryKey: ['employee-ticket-history', items.map((item) => item.id)],
    retry: false,
    queryFn: async ({ signal }) =>
      Promise.all(
        items.map(async (item) => {
          const events: RequestEventPageResponseDtoDataItemsItem[] = []
          let page = 1
          let pages = 1
          while (page <= pages) {
            const response = await accessRequestEventList(item.id, { page, pageSize: 100 }, undefined, signal)
            if (!response.data) throw new Error('Missing request history')
            events.push(...response.data.items)
            pages = response.data.pagination.totalPages
            page++
          }
          return { id: item.id, events }
        })
      )
  })
  const groups: HistoryGroup[] = []
  for (const source of query.data ?? []) {
    for (const event of source.events) {
      const time = Date.parse(event.occurredAt)
      const group = Number.isFinite(time)
        ? groups.find((entry) => {
            const previous = entry.event
            return (
              !entry.ids.includes(source.id) &&
              Math.floor(Date.parse(previous.occurredAt) / 60000) === Math.floor(time / 60000) &&
              previous.kind === event.kind &&
              previous.actorKind === event.actorKind &&
              previous.actorRole === event.actorRole &&
              previous.actor?.employeeId === event.actor?.employeeId &&
              previous.line?.employeeId === event.line?.employeeId &&
              previous.reason === event.reason
            )
          })
        : undefined
      if (group) group.ids.push(source.id)
      else groups.push({ event, ids: [source.id] })
    }
  }
  groups.sort((a, b) => Date.parse(a.event.occurredAt) - Date.parse(b.event.occurredAt))
  return (
    <div className='space-y-4'>
      {query.isPending && (
        <p role='status' className='text-sm text-muted-foreground'>
          {t('loading')}
        </p>
      )}
      {query.isError && (
        <div role='alert' className='space-y-2'>
          <p>{t('loadError')}</p>
          <EmployeeButton onClick={() => void query.refetch()}>{t('retry')}</EmployeeButton>
        </div>
      )}
      {query.isSuccess && groups.length === 0 && <p className='text-sm text-muted-foreground'>{t('noEvents')}</p>}
      <ol className='divide-y divide-border/40'>
        {groups.map(({ event, ids }) => (
          <li
            key={`${ids.join(':')}:${event.id}`}
            className='grid gap-x-6 gap-y-1 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto]'
          >
            <p className='min-w-0 font-medium'>{t(`events.${event.kind}`, { defaultValue: t('unknown') })}</p>
            <time
              dateTime={event.occurredAt}
              className='text-xs tabular-nums text-muted-foreground sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:text-right'
            >
              {formatDateTime(event.occurredAt)}
            </time>
            {event.actor && <p className='text-xs text-muted-foreground'>{event.actor.fullName}</p>}
            {ids.length < items.length && (
              <p className='text-xs text-muted-foreground sm:col-span-2'>
                {items
                  .filter((item) => ids.includes(item.id))
                  .map((item) => item.name)
                  .join(', ')}
              </p>
            )}
            {event.line && <p className='sm:col-span-2'>{event.line.fullName}</p>}
            {event.reason && (
              <p className='whitespace-pre-wrap break-words text-muted-foreground sm:col-span-2'>{event.reason}</p>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
