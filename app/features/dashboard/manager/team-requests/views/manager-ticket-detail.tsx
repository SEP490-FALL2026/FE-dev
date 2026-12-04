import { ManagerTicketNeedDecision } from '../components/manager-ticket-need-decision'
import { ManagerTicketProgress } from '../components/manager-ticket-progress'
import { RequestPlanSwitch } from '~/entities/request/components/request-plan-switch'
import { useQueries } from '@tanstack/react-query'
import { ArrowLeft, Boxes, Building2, Calendar, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useRequestTicketGet } from '~/shared/api/generated/operations/request-tickets/request-ticket-get'
import { getAccessRequestGetQueryOptions } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { RequestEventTimeline } from '~/entities/request/components/request-event-timeline'
import { requestTermLabel } from '~/entities/request/term-months'
import { ManagerRequestSpend } from '../components/manager-request-spend'
import { useDashboardFormat } from '../../../dashboard-ui'
import {
  ManagerButton,
  ManagerMoney,
  ManagerQueryState,
  ManagerSection,
  ManagerStatus
} from '../../shared/components/manager-api-ui'

export function ManagerTicketDetail({
  id,
  employeeId,
  canDecide,
  onBack
}: {
  id: string
  employeeId: string
  canDecide: boolean
  onBack: () => void
}) {
  const { t: translate } = useTranslation('manager')
  const { t: flow } = useTranslation('requestFlow')
  const { formatDate, formatDateTime } = useDashboardFormat()
  const query = useRequestTicketGet(id, { query: { retry: false } })
  const ticket = !query.isError && query.data?.data?.ticket?.id === id ? query.data.data.ticket : undefined
  const items = ticket?.items ?? []
  const details = useQueries({
    queries: items.map((item) => getAccessRequestGetQueryOptions(item.requestId, { query: { retry: false } }))
  })
  const requests = details.map((detail, index) => {
    const data = !detail.isError ? detail.data?.data : undefined
    const request = data && 'request' in data ? data.request : undefined
    return request?.id === items[index].requestId && request.ticketRef?.id === id ? request : undefined
  })
  const sharedReason =
    requests.length > 0 &&
    requests.every((request) => request && request.businessReason === requests[0]?.businessReason)
      ? requests[0]?.businessReason
      : undefined
  return (
    <div className='space-y-6'>
      <header className='flex items-start gap-3'>
        <ManagerButton onClick={onBack} aria-label={translate('back')}>
          <ArrowLeft aria-hidden strokeWidth={1.5} className='size-4' />
        </ManagerButton>
        <div className='min-w-0 flex-1 space-y-1'>
          <h1 className='text-xl font-semibold sm:text-2xl'>{flow('ticket.title')}</h1>
          {ticket && (
            <ul className='flex flex-wrap gap-2 pt-2'>
              {items.map((item, index) => (
                <li key={item.requestId} className='min-w-0 rounded-lg border border-border bg-surface px-3 py-2'>
                  <span className='block break-words text-sm font-semibold'>
                    {requests[index]?.plan?.applicationName ?? item.plan.name}
                  </span>
                  {requests[index]?.plan?.applicationName && (
                    <span className='block break-words text-xs text-muted-foreground'>{item.plan.name}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>
      <ManagerQueryState query={query} empty={!ticket} />
      {ticket && (
        <>
          <ManagerTicketProgress
            ticket={ticket}
            requests={requests}
            loading={details.some((detail) => detail.isPending || detail.isFetching)}
            incomplete={requests.some((request) => !request)}
            onRetryDetails={() => {
              for (const detail of details) void detail.refetch()
            }}
          />
          <ManagerSection title={translate('requestDetail.requestInfo')}>
            {items.map((item, index) => {
              const request = requests[index]
              return (
                <article
                  key={item.requestId}
                  className='space-y-4 rounded-lg border border-border/70 bg-surface p-4 sm:p-5'
                >
                  <div className='flex min-w-0 items-start gap-3'>
                    <span className='grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-ink'>
                      <Boxes aria-hidden strokeWidth={1.5} className='size-5' />
                    </span>
                    <div className='min-w-0'>
                      <h2 className='break-words font-semibold'>{request?.plan?.applicationName ?? item.plan.name}</h2>
                      <p className='break-words text-sm text-muted-foreground'>{item.plan.name}</p>
                    </div>
                  </div>
                  {request ? (
                    <dl className='grid gap-3 border-t border-border/60 pt-4 sm:grid-cols-3'>
                      <div className='min-w-0 rounded-md bg-surface-subtle/60 p-3'>
                        <dt className='text-xs font-medium text-muted-foreground'>{translate('total')}</dt>
                        <dd className='mt-1 break-words text-base font-semibold tabular-nums'>
                          <ManagerMoney money={request.pricing.amount} />
                        </dd>
                      </div>
                      <div className='min-w-0 rounded-md bg-surface-subtle/60 p-3'>
                        <dt className='text-xs font-medium text-muted-foreground'>{flow('termMonths')}</dt>
                        <dd className='mt-1 font-semibold'>{requestTermLabel(request, flow, formatDate)}</dd>
                      </div>
                      <div className='min-w-0 rounded-md bg-surface-subtle/60 p-3'>
                        <dt className='text-xs font-medium text-muted-foreground'>{translate('status')}</dt>
                        <dd className='mt-1'>
                          <ManagerStatus value={request.state} />
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <ManagerQueryState query={details[index]} empty={!details[index].isPending} />
                  )}
                  {request && <ManagerRequestSpend request={request} />}
                </article>
              )
            })}
            <dl className='grid gap-4 rounded-lg border border-border/70 bg-surface-subtle/30 p-4 text-sm sm:grid-cols-3'>
              <div>
                <dt className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                  <UserRound aria-hidden strokeWidth={1.5} className='size-4' />
                  {translate('requestDetail.requester')}
                </dt>
                <dd className='mt-1 font-medium'>{ticket.requester.fullName}</dd>
              </div>
              <div>
                <dt className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                  <Building2 aria-hidden strokeWidth={1.5} className='size-4' />
                  {translate('requestDetail.department')}
                </dt>
                <dd className='mt-1 font-medium'>{ticket.department.name}</dd>
              </div>
              <div>
                <dt className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                  <Calendar aria-hidden strokeWidth={1.5} className='size-4' />
                  {translate('requestDetail.submittedAt')}
                </dt>
                <dd className='mt-1 font-medium tabular-nums'>{formatDateTime(ticket.submittedAt)}</dd>
              </div>
            </dl>
            <section className='space-y-2'>
              <h2 className='text-xs font-semibold uppercase tracking-wider text-muted-foreground'>
                {translate('reason')}
              </h2>
              <div className='space-y-3 rounded-lg border border-border/60 bg-surface-subtle/50 p-4'>
                {sharedReason ? (
                  <p className='whitespace-pre-wrap break-words text-sm'>{sharedReason}</p>
                ) : (
                  items.map((item, index) => (
                    <div key={item.requestId}>
                      <h3 className='text-sm font-medium'>
                        {requests[index]?.plan?.applicationName ?? item.plan.name} · {item.plan.name}
                      </h3>
                      {requests[index] && (
                        <p className='whitespace-pre-wrap break-words text-sm'>{requests[index].businessReason}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>
            {requests.map((request) =>
              request?.planSwitch ? <RequestPlanSwitch key={request.id} value={request.planSwitch} /> : null
            )}
            <details className='border-t border-border/60 pt-3'>
              <summary className='cursor-pointer font-semibold'>{flow('timeline')}</summary>
              {items.map((item, index) => (
                <section key={item.requestId} className='space-y-2 py-3'>
                  <h3 className='font-medium'>
                    {requests[index]?.plan?.applicationName ?? item.plan.name} · {item.plan.name}
                  </h3>
                  <RequestEventTimeline id={item.requestId} bare />
                </section>
              ))}
            </details>
          </ManagerSection>
          {canDecide && ticket.requester.employeeId !== employeeId && (
            <ManagerTicketNeedDecision key={ticket.id} id={ticket.id} employeeId={employeeId} />
          )}
        </>
      )}
    </div>
  )
}
