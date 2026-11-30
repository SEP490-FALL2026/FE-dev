import { useState, type ReactNode } from 'react'
import { useQueries } from '@tanstack/react-query'
import { ArrowLeft, Check, FileText, Layers } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useRequestTicketGet } from '~/shared/api/generated/operations/request-tickets/request-ticket-get'
import { getAccessRequestGetQueryOptions } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { sumDecimalMoney } from '~/shared/lib/sum-decimal-money'
import { TicketWithdraw } from '~/entities/request/tickets/ticket-withdraw'
import { RequestEventTimeline } from '~/entities/request/components/request-event-timeline'
import { isEmployeeResourceId } from '../../shared/employee-identifiers'
import { EmployeePageHeader } from '../../shared/components/employee-page-header'
import { EmployeeButton, EmployeeQueryState, EmployeeSection } from '../../shared/components/employee-api-ui'
import { EmployeeMoney } from '../../shared/components/employee-money'
import { useDashboardFormat } from '../../../dashboard-ui'
import { EmployeeTicketSoftwareItem } from './employee-ticket-software-item'

export function EmployeeTicketRequestDetail({
  id,
  itemCount,
  employeeId,
  canRequest = true,
  onBack,
  renderItem
}: {
  id: string
  itemCount?: number
  employeeId?: string
  canRequest?: boolean
  onBack: () => void
  renderItem: (id: string) => ReactNode
}) {
  const { t } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const { formatDateTime, formatNumber } = useDashboardFormat()
  const [showHistory, setShowHistory] = useState(false)
  const valid = isEmployeeResourceId(id)
  const query = useRequestTicketGet(id, { query: { enabled: valid, retry: false } })
  const ticket = !query.isError && query.data?.data?.ticket?.id === id ? query.data.data.ticket : undefined
  const items = ticket?.items ?? []
  const details = useQueries({
    queries: items.map((item) => getAccessRequestGetQueryOptions(item.requestId, { query: { retry: false } }))
  })
  const requests = details.map((detail, index) => {
    const data = !detail.isError ? detail.data?.data : undefined
    const request = data && 'request' in data ? data.request : undefined
    return request?.id === items[index].requestId && request?.ticketRef?.id === id ? request : undefined
  })
  const loading = query.isFetching || details.some((detail) => detail.isPending || detail.isFetching)
  const incomplete =
    requests.some((request) => !request || request.ticketRef?.itemCount !== items.length) ||
    !items.length ||
    (itemCount != null && items.length !== itemCount)
  const amounts = requests.map((request) => (request?.pricing.status === 'PRICED' ? request.pricing.amount : null))
  const mixed = new Set(amounts.filter((amount) => amount != null).map((amount) => amount.currency)).size > 1
  const total = !loading && !incomplete ? sumDecimalMoney(amounts) : null
  const sharedReason =
    requests.length > 0 &&
    requests.every((request) => request && request.businessReason === requests[0]?.businessReason)
      ? requests[0]?.businessReason
      : undefined
  const refusals = requests.flatMap((request, index) => {
    if (!request) return []
    const reasons = [
      request.needDecision?.decision === 'REJECTED' ? request.needDecision.reason : null,
      request.spend?.stage === 'REFUSED' ? request.spend.refusalReason : null
    ].filter((reason): reason is string => !!reason)
    return reasons.map((reason) => ({
      id: request.id,
      name: request.plan?.applicationName ?? items[index].plan.name,
      reason
    }))
  })
  return (
    <div className='space-y-6'>
      <EmployeePageHeader
        title={t('requestDetail')}
        icon={FileText}
        actions={
          <EmployeeButton onClick={onBack}>
            <ArrowLeft aria-hidden strokeWidth={1.5} className='size-4' />
            {t('back')}
          </EmployeeButton>
        }
      />
      {valid ? <EmployeeQueryState query={query} empty={!ticket} /> : <p role='alert'>{t('errors.missing')}</p>}
      {ticket && (
        <>
          <EmployeeSection title={t('timeline')}>
            <ol className='grid gap-5 sm:grid-cols-2'>
              <li className='flex items-center gap-3'>
                <span className='grid size-10 shrink-0 place-items-center rounded-full border border-primary/30 bg-primary-soft text-primary-ink'>
                  <Check aria-hidden strokeWidth={1.5} className='size-5' />
                </span>
                <div>
                  <p className='text-sm font-semibold'>{flow('progress.stages.SUBMITTED')}</p>
                  <p className='text-xs text-muted-foreground'>{formatDateTime(ticket.submittedAt)}</p>
                </div>
              </li>
              <li className='flex items-center gap-3'>
                <span className='grid size-10 shrink-0 place-items-center rounded-full border border-primary/30 bg-primary-soft text-primary-ink'>
                  <Layers aria-hidden strokeWidth={1.5} className='size-5' />
                </span>
                <div>
                  <p className='text-sm font-semibold'>{t('state')}</p>
                  <p className='text-xs text-muted-foreground'>{flow(`ticket.status.${ticket.status}`)}</p>
                </div>
              </li>
            </ol>
          </EmployeeSection>
          <EmployeeSection title={t('redesign.requestSummary')}>
            <dl className='grid gap-5 sm:grid-cols-2'>
              <div className='min-w-0 space-y-2 sm:col-span-2'>
                <dt className='text-sm text-muted-foreground'>{t('requestBundle.totalEstimate')}</dt>
                <dd
                  className='font-mono text-2xl font-semibold tabular-nums [overflow-wrap:anywhere]'
                  aria-live='polite'
                >
                  {loading ? (
                    <span role='status' className='text-base'>
                      {flow('ticket.loading')}
                    </span>
                  ) : total ? (
                    <EmployeeMoney value={total} />
                  ) : (
                    t('requestBundle.unavailable')
                  )}
                </dd>
                {!loading && !total && (
                  <p className='text-sm text-muted-foreground'>
                    {t(
                      incomplete
                        ? 'requestBundle.incomplete'
                        : mixed
                          ? 'requestBundle.mixedCurrencies'
                          : 'requestBundle.unpriced'
                    )}
                  </p>
                )}
              </div>
              <div>
                <dt className='text-xs text-muted-foreground'>{t('requester')}</dt>
                <dd className='mt-1 font-medium'>{ticket.requester.fullName}</dd>
              </div>
              <div>
                <dt className='text-xs text-muted-foreground'>{t('department')}</dt>
                <dd className='mt-1 font-medium'>{ticket.department.name}</dd>
              </div>
              <div>
                <dt className='text-xs text-muted-foreground'>{t('submittedAt')}</dt>
                <dd className='mt-1 font-mono text-sm tabular-nums'>{formatDateTime(ticket.submittedAt)}</dd>
              </div>
              <div>
                <dt className='text-xs text-muted-foreground'>{t('state')}</dt>
                <dd className='mt-1 font-medium'>{flow(`ticket.status.${ticket.status}`)}</dd>
              </div>
            </dl>
            {!loading && !total && (
              <EmployeeButton
                onClick={() => {
                  void query.refetch()
                  for (const detail of details) void detail.refetch()
                }}
              >
                {t('retry')}
              </EmployeeButton>
            )}
          </EmployeeSection>
          <section className='min-w-0 space-y-4' aria-label={t('requestBundle.software')}>
            <h2 className='text-base font-semibold'>
              {t('requestBundle.softwareCount', { count: items.length, formattedCount: formatNumber(items.length) })}
            </h2>
            {items.map((item, index) =>
              requests[index] ? (
                <EmployeeTicketSoftwareItem key={item.requestId} request={requests[index]}>
                  {renderItem(item.requestId)}
                </EmployeeTicketSoftwareItem>
              ) : (
                <article key={item.requestId} className='rounded-xl border border-border/60 bg-surface p-4'>
                  <h3 className='font-semibold'>{item.plan.name}</h3>
                  <EmployeeQueryState
                    query={details[index]}
                    empty={!details[index].isPending && !details[index].isError}
                    emptyTitle={t('requestBundle.itemUnavailable')}
                  />
                </article>
              )
            )}
          </section>
          <EmployeeSection title={t('reason')}>
            {sharedReason ? (
              <p className='whitespace-pre-wrap break-words text-sm'>{sharedReason}</p>
            ) : (
              items.map((item, index) => (
                <div key={item.requestId} className='space-y-1'>
                  <h3 className='font-medium'>
                    {requests[index]?.plan?.applicationName ?? item.plan.name} · {item.plan.name}
                  </h3>
                  {requests[index] ? (
                    <p className='whitespace-pre-wrap break-words text-sm'>{requests[index].businessReason}</p>
                  ) : (
                    <EmployeeQueryState
                      query={details[index]}
                      empty={!details[index].isPending}
                      emptyTitle={t('requestBundle.itemUnavailable')}
                    />
                  )}
                </div>
              ))
            )}
          </EmployeeSection>
          {refusals.length > 0 && (
            <EmployeeSection title={t('rejectionReason')}>
              {refusals.map((item, index) => (
                <div key={`${item.id}-${index}`} className='space-y-1'>
                  <h3 className='text-sm font-medium'>{item.name}</h3>
                  <p className='whitespace-pre-wrap break-words text-sm'>{item.reason}</p>
                </div>
              ))}
            </EmployeeSection>
          )}
          <EmployeeSection title={flow('timeline')}>
            <button
              type='button'
              aria-expanded={showHistory}
              onClick={() => setShowHistory(!showHistory)}
              className='min-h-11 text-sm font-medium text-primary-ink focus-visible:outline-2 focus-visible:outline-primary'
            >
              {flow('timeline')}
            </button>
            {showHistory &&
              items.map((item, index) => (
                <section key={item.requestId} className='space-y-3 border-t border-border/60 pt-4'>
                  <h3 className='font-medium'>
                    {requests[index]?.plan?.applicationName ?? item.plan.name} · {item.plan.name}
                  </h3>
                  <RequestEventTimeline id={item.requestId} bare />
                </section>
              ))}
          </EmployeeSection>
          {canRequest && employeeId === ticket.requester.employeeId && (
            <TicketWithdraw ticket={ticket} blocked={loading || incomplete} />
          )}
        </>
      )}
    </div>
  )
}
