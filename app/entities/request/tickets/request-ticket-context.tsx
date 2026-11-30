import { useTranslation } from 'react-i18next'
import { useAccessRequestGet } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { TicketReference } from './ticket-reference'
import { RequestReply } from './request-reply'

/** Spend approval detail has no ticket/reply fields; read their authoritative Request view separately. */
export function RequestTicketContext({ requestId }: { requestId: string }) {
  const { t } = useTranslation('requestFlow')
  const query = useAccessRequestGet(requestId)
  const data = !query.isError ? query.data?.data : null
  const request = data && 'request' in data ? data.request : null
  if (query.isError)
    return (
      <p role='status' className='text-sm text-muted-foreground'>
        {t('ticket.loadError')}{' '}
        <button type='button' className='min-h-11 underline' onClick={() => void query.refetch()}>
          {t('ticket.retry')}
        </button>
      </p>
    )
  if (!request) return null
  return (
    <div className='space-y-3'>
      <TicketReference reference={request.ticketRef} />
      <RequestReply reply={request.latestReply} />
    </div>
  )
}
