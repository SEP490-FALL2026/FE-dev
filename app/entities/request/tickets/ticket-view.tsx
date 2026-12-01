import type { ReactNode } from 'react'
import { ArrowLeft, Layers } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { useRequestTicketGet } from '~/shared/api/generated/operations/request-tickets/request-ticket-get'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { TicketDecision } from './ticket-decision'
import { TicketWithdraw } from './ticket-withdraw'
import { RequestReply } from './request-reply'
import { ticketButtonClass } from './ticket-ui'
import type { TicketDecisionKind } from './ticket-queries'

export function TicketView({
  id,
  decisionKind,
  analysisId,
  beforeDecision,
  onOpenRequest,
  onOpenBatch
}: {
  id: string
  decisionKind?: TicketDecisionKind
  analysisId?: string | null
  beforeDecision?: ReactNode
  onOpenRequest: (id: string) => void
  onOpenBatch?: (requestId: string) => void
}) {
  const { t } = useTranslation('requestFlow')
  const { t: employeeText } = useTranslation('employee')
  const { formatDateTime } = useWorkspaceFormat()
  const [, setParams] = useSearchParams()
  const valid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  const query = useRequestTicketGet(id, { query: { enabled: valid, retry: false } })
  const me = useMeGet()
  const ticket = !query.isError ? query.data?.data?.ticket : null
  const user = !me.isError && !me.isFetching ? me.data?.data : null
  const requester = !!user && user.employee.id === ticket?.requester.employeeId
  const kind =
    !requester &&
    user &&
    ((decisionKind === 'need' && user.roles.includes('MANAGER') && user.managerScope) ||
      (decisionKind === 'spend' && user.roles.includes('SPENDING_APPROVER')))
      ? decisionKind
      : undefined
  return (
    <div className='space-y-6'>
      <header className='flex flex-wrap items-center justify-between gap-4'>
        <h1 className='flex items-center gap-3 text-2xl font-semibold tracking-tight'>
          <Layers aria-hidden strokeWidth={1.5} className='size-6 text-primary-ink' />
          {t('ticket.title')}
        </h1>
        <button
          type='button'
          className={ticketButtonClass}
          onClick={() =>
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.delete('ticketId')
              return next
            })
          }
        >
          <ArrowLeft aria-hidden strokeWidth={1.5} className='size-4' />
          {t('ticket.back')}
        </button>
      </header>
      {!valid || query.isError ? (
        <div role='alert' className='space-y-3'>
          <p>{t('ticket.loadError')}</p>
          {valid && (
            <button type='button' className={ticketButtonClass} onClick={() => void query.refetch()}>
              {t('ticket.retry')}
            </button>
          )}
        </div>
      ) : query.isPending ? (
        <p role='status'>{t('ticket.loading')}</p>
      ) : ticket ? (
        <>
          <section className='space-y-5 rounded-xl border border-border/60 bg-surface p-4 shadow-sm sm:p-6'>
            <dl className='grid gap-4 border-b border-border/60 pb-5 text-sm sm:grid-cols-2 lg:grid-cols-4'>
              <div>
                <dt className='text-xs text-muted-foreground'>{t('ticket.requester')}</dt>
                <dd className='mt-1 font-medium'>{ticket.requester.fullName}</dd>
              </div>
              <div>
                <dt className='text-xs text-muted-foreground'>{t('ticket.department')}</dt>
                <dd className='mt-1 font-medium'>{ticket.department.name}</dd>
              </div>
              <div className='sm:text-right'>
                <dt className='text-xs text-muted-foreground'>{t('ticket.submittedAt')}</dt>
                <dd className='mt-1 font-mono tabular-nums'>{formatDateTime(ticket.submittedAt)}</dd>
              </div>
              <div className='sm:text-right'>
                <dt className='text-xs text-muted-foreground'>{employeeText('state')}</dt>
                <dd className='mt-1 font-medium'>{t(`ticket.status.${ticket.status}`)}</dd>
              </div>
            </dl>
            <div className='divide-y divide-border/60'>
              {ticket.items.map((item) => (
                <article key={item.requestId} className='space-y-4 py-5 first:pt-0'>
                  <div className='flex flex-wrap items-start justify-between gap-3'>
                    <div className='min-w-0 space-y-1'>
                      <p className='text-xs font-medium text-muted-foreground'>
                        {t('ticket.item', { position: item.position })}
                      </p>
                      <h2 className='break-words text-base font-semibold'>{item.plan.name}</h2>
                      <p className='text-sm text-muted-foreground'>
                        {employeeText(`statuses.${item.state}`, { defaultValue: employeeText('unknownStatus') })}
                      </p>
                      {decisionKind === 'spend' && item.routingMode !== 'ONE_STEP' && (
                        <p className='text-xs text-muted-foreground'>{t('ticket.resultReasons.USE_BATCH')}</p>
                      )}
                    </div>
                    <div className='flex flex-wrap gap-2'>
                      {decisionKind === 'spend' && item.routingMode !== 'ONE_STEP' && onOpenBatch && (
                        <button
                          type='button'
                          className={ticketButtonClass}
                          onClick={() => onOpenBatch(item.requestId)}
                        >
                          {t('ticket.openBatch')}
                        </button>
                      )}
                      <button
                        type='button'
                        className={ticketButtonClass}
                        onClick={() => onOpenRequest(item.requestId)}
                      >
                        {t('ticket.details')}
                      </button>
                    </div>
                  </div>
                  <RequestReply reply={item.latestReply} />
                </article>
              ))}
            </div>
            {requester && user && !user.roles.includes('SUPER_ADMIN') && !user.roles.includes('SPENDING_APPROVER') && (
              <TicketWithdraw ticket={ticket} blocked={query.isFetching} />
            )}
          </section>
          {beforeDecision}
          {kind && (
            <TicketDecision
              key={`${ticket.id}:${kind}`}
              ticket={ticket}
              kind={kind}
              blocked={query.isFetching}
              analysisId={analysisId}
            />
          )}
        </>
      ) : (
        <p>{t('ticket.loadError')}</p>
      )}
    </div>
  )
}
