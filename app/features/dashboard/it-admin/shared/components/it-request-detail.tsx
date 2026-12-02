import { useTranslation } from 'react-i18next'
import { useAccessRequestGet } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { TicketReference } from '~/entities/request/tickets/ticket-reference'
import { RequestReply } from '~/entities/request/tickets/request-reply'
import { RequestRevision } from '~/entities/request/components/request-revision'
import { ItQueryState } from './it-query-state'
import { itButtonClass } from './it-form'

export function ItRequestDetail({
  id,
  onBack,
  personal = false
}: {
  id: string
  onBack: () => void
  personal?: boolean
}) {
  const { t } = useTranslation('itAdmin')
  const { t: employee } = useTranslation('employee')
  const query = useAccessRequestGet(id, { query: { retry: false } })
  const me = useMeGet()
  const data = !query.isError ? query.data?.data : undefined
  const request = data && 'request' in data ? data.request : undefined
  const owner =
    personal &&
    !me.isError &&
    !me.isFetching &&
    !query.isFetching &&
    me.data?.data?.roles.includes('IT_ADMIN') === true &&
    request?.requester.employeeId === me.data.data.employee.id
  return (
    <section className='space-y-4'>
      <button type='button' className={itButtonClass} onClick={onBack}>
        {t('selfService.back')}
      </button>
      <ItQueryState query={query}>
        {request && (
          <>
            <h1 className='break-words text-xl font-semibold'>
              {request.plan?.applicationName ?? request.proposal?.softwareName ?? t('selfService.detail')}
            </h1>
            <p>{employee(`statuses.${request.state}`, { defaultValue: employee('unknownStatus') })}</p>
            <p className='whitespace-pre-wrap break-words text-sm'>{request.businessReason}</p>
            <TicketReference reference={request.ticketRef} />
            <RequestReply reply={request.latestReply} />
            {owner && request.state === 'AWAITING_REQUESTER_REVISION' && (
              <RequestRevision
                key={request.id}
                id={request.id}
                group={request.type === 'GROUP_GRANT'}
                departmentId={request.department.id}
                termMonths={request.termMonths}
                request={request}
              />
            )}
          </>
        )}
      </ItQueryState>
    </section>
  )
}
