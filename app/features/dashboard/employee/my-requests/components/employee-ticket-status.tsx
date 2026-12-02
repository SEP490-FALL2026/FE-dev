import { useTranslation } from 'react-i18next'
import { useRequestTicketGet } from '~/shared/api/generated/operations/request-tickets/request-ticket-get'
import type { MyRequestsPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/me/myRequestsPageResponseDtoDataItemsItem'
import { EmployeeStatus } from '../../shared/components/employee-api-ui'

export function EmployeeTicketStatus({ rows }: { rows: MyRequestsPageResponseDtoDataItemsItem[] }) {
  const { t } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const reference = rows[0].ticketRef
  const complete =
    !!reference &&
    rows.length === reference.itemCount &&
    new Set(rows.map((row) => row.id)).size === reference.itemCount &&
    rows.every((row) => row.ticketRef?.itemCount === reference.itemCount)
  const query = useRequestTicketGet(reference?.id ?? '', { query: { enabled: !!reference && !complete, retry: false } })
  const ticket = !query.isError ? query.data?.data?.ticket : undefined
  const ticketComplete =
    !!reference &&
    ticket?.id === reference.id &&
    ticket.items.length === reference.itemCount &&
    new Set(ticket.items.map((item) => item.requestId)).size === reference.itemCount
  const states = complete ? rows.map((row) => row.state) : ticketComplete ? ticket.items.map((item) => item.state) : []
  const allSame = states.length > 0 && states.every((state) => state === states[0])
  return (
    <div className='space-y-1'>
      {states.length ? (
        allSame ? (
          <EmployeeStatus value={states[0]} />
        ) : (
          <span className='inline-flex rounded-md border border-border/60 bg-surface-subtle px-2 py-1 text-xs font-medium text-muted-foreground'>
            {t('requestBundle.mixedStates')}
          </span>
        )
      ) : query.isPending && !complete ? (
        <span role='status' className='text-xs text-muted-foreground'>
          {t('loading')}
        </span>
      ) : (
        <div className='space-y-1'>
          <p className='text-xs text-muted-foreground'>{t('requestBundle.stateUnavailable')}</p>
          <button
            type='button'
            className='min-h-11 text-xs font-medium text-primary-ink underline'
            onClick={() => void query.refetch()}
          >
            {t('retry')}
          </button>
        </div>
      )}
      <p className='text-xs text-muted-foreground'>{flow(rows[0].involvement)}</p>
    </div>
  )
}
