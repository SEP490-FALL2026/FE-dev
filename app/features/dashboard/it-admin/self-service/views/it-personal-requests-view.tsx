import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { FileText } from 'lucide-react'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { useMeAccessRequestList } from '~/shared/api/generated/operations/me/me-access-request-list'
import { TicketReference } from '~/entities/request/tickets/ticket-reference'
import { TicketView } from '~/entities/request/tickets/ticket-view'
import { canCreatePersonalRequest } from '~/entities/request/personal-request-permission'
import { useItFormat as useWorkspaceFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { ItPageHeader } from '../../shared/components/it-page-header'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItRequestDetail } from '../../shared/components/it-request-detail'
import { itButtonClass } from '../../shared/components/it-form'
import type { ItAdminTabKey } from '../../enums'

export function ItPersonalRequestsView({
  onSelectTab
}: {
  onSelectTab: (tab: ItAdminTabKey, params?: Record<string, string>) => void
}) {
  const { t } = useTranslation('itAdmin')
  const { t: employee } = useTranslation('employee')
  const { formatDate } = useWorkspaceFormat()
  const [params, setParams] = useSearchParams()
  const me = useMeGet({ query: { retry: false } })
  const authorized = !me.isError && me.data?.data?.roles.includes('IT_ADMIN') === true
  const page = Math.max(1, Number(params.get('page')) || 1)
  const requestId = params.get('personalRequestId') ?? ''
  const ticketId = params.get('ticketId') ?? ''
  const query = useMeAccessRequestList(
    { page, pageSize: 20, involvement: 'SENT' },
    { query: { enabled: authorized && !requestId && !ticketId, retry: false } }
  )
  function update(values: Record<string, string>) {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    })
  }
  if (!authorized)
    return (
      <ItQueryState query={me}>
        <p role='status'>{t('selfService.unavailable')}</p>
      </ItQueryState>
    )
  if (ticketId)
    return (
      <TicketView
        key={ticketId}
        id={ticketId}
        onOpenRequest={(id) => update({ personalRequestId: id, ticketId: '' })}
      />
    )
  if (requestId)
    return <ItRequestDetail key={requestId} id={requestId} personal onBack={() => update({ personalRequestId: '' })} />
  return (
    <section className='space-y-5'>
      <ItPageHeader
        icon={FileText}
        title={t('selfService.requests')}
        actions={
          canCreatePersonalRequest(me.data?.data) && (
            <button type='button' className={itButtonClass} onClick={() => onSelectTab('personal-software-request')}>
              {t('selfService.create')}
            </button>
          )
        }
      />
      <ItQueryState query={query}>
        <div className='divide-y divide-border/60'>
          {query.data?.data?.items.map((item) => (
            <article key={item.id} className='flex min-w-0 flex-wrap items-center justify-between gap-3 py-4'>
              <div className='min-w-0 flex-1'>
                <h2 className='truncate font-medium' title={item.plan?.applicationName ?? item.softwareName ?? ''}>
                  {item.plan?.applicationName ?? item.softwareName}
                </h2>
                <p className='text-sm text-muted-foreground'>
                  {employee(`statuses.${item.state}`, { defaultValue: employee('unknownStatus') })}
                </p>
                <TicketReference reference={item.ticketRef} />
              </div>
              <time className='text-right font-mono text-xs tabular-nums'>{formatDate(item.submittedAt)}</time>
              <button type='button' className={itButtonClass} onClick={() => update({ personalRequestId: item.id })}>
                {t('selfService.open')}
              </button>
            </article>
          ))}
        </div>
        {query.data?.data?.items.length === 0 && <ItEmpty />}
      </ItQueryState>
      <ItPagination
        page={page}
        pageSize={20}
        total={query.data?.data?.pagination.totalItems ?? 0}
        onChange={(value) => update({ page: String(value) })}
      />
    </section>
  )
}
