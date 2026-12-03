import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionLineSeatChangeList } from '~/shared/api/generated/operations/subscription-lines'
import { useItFormat as useWorkspaceFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { InvoiceSourceLink } from '../../shared/components/invoice-source-link'

export function SeatLedger({ lineId, subscriptionId }: { lineId: string; subscriptionId?: string }) {
  const { t } = useTranslation('itInventory')
  const { formatDate, formatNumber } = useWorkspaceFormat()
  const [page, setPage] = useState(1)
  const query = useSubscriptionLineSeatChangeList(lineId, { page, pageSize: 20 })
  return (
    <section className='space-y-3'>
      <h3 className='font-semibold'>{t('ledger')}</h3>
      <ItQueryState query={query}>
        <div className='divide-y divide-border rounded-md border border-border'>
          {query.data?.data?.items.map((item) => (
            <article key={item.id} className='space-y-2 p-3 text-sm'>
              <div className='flex flex-wrap items-center justify-between gap-3'>
                <span>
                  {t(`reason.${item.reason}`)} · {t(`sources.${item.source}`)}
                </span>
                <span className='text-right font-mono tabular-nums'>
                  {formatDate(item.effectiveOn)} · {item.delta > 0 ? '+' : ''}
                  {formatNumber(item.delta)}
                </span>
              </div>
              <p>
                {t('basis')}: {t(`bases.${item.basis}`)}
                {item.request && <> · {item.request.code ?? item.request.id}</>}
                {item.beneficiary && <> · {item.beneficiary.fullName}</>}
              </p>
              {item.seatPurchase && (
                <p>
                  {t('purchase')}: <span className='font-mono'>{item.seatPurchase.code}</span>
                </p>
              )}
              {item.seatPurchase && subscriptionId && (
                <InvoiceSourceLink link={{ subscriptionId, seatPurchaseId: item.seatPurchase.id }} />
              )}
              {item.note && <p className='break-words'>{item.note}</p>}
              {item.outOfProcess && <p className='text-warning'>{t('outOfProcess')}</p>}
              {item.autoRecorded && <p className='text-muted-foreground'>{t('autoRecorded')}</p>}
            </article>
          ))}
        </div>
        {query.data?.data?.items.length === 0 && <ItEmpty />}
      </ItQueryState>
      <ItPagination page={page} pageSize={20} total={query.data?.data?.pagination.totalItems ?? 0} onChange={setPage} />
    </section>
  )
}
