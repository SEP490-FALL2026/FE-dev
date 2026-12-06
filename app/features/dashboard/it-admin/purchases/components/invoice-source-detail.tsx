import { useTranslation } from 'react-i18next'
import { useSubscriptionGet } from '~/shared/api/generated/operations/subscriptions'
import type { PurchaseInvoiceResponseDtoData } from '~/shared/api/generated/model/purchase-invoices'
import { ItRequestDetail } from '../../shared/components/it-request-detail'
import { LicenseLotDetail } from '../../shared/components/license-lot-detail'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'
import { useItFormat } from '../../shared/hooks/use-it-format'

export function InvoiceSourceDetail({
  invoice,
  onBack
}: {
  invoice: NonNullable<PurchaseInvoiceResponseDtoData>
  onBack: () => void
}) {
  const { t } = useTranslation('itInvoices')
  const { formatDate } = useItFormat()
  const query = useSubscriptionGet(invoice.subscriptionId ?? '', {
    query: { enabled: invoice.linkKind === 'SUBSCRIPTION' && !!invoice.subscriptionId }
  })
  if (invoice.linkKind === 'REQUEST' && invoice.requestId)
    return <ItRequestDetail key={invoice.requestId} id={invoice.requestId} onBack={onBack} />
  const subscription = query.data?.data
  const fields = subscription
    ? ([
        ['saved.sourceId', subscription.id],
        ['saved.workspace', subscription.workspace?.name ?? t('unavailable')],
        [
          'saved.responsible',
          subscription.responsibleItAdmin?.fullName ?? subscription.responsibleItAdminEmployeeId ?? t('unavailable')
        ],
        ['saved.startsOn', subscription.startDate ? formatDate(subscription.startDate) : t('unavailable')],
        ['saved.endsOn', subscription.endDate ? formatDate(subscription.endDate) : t('unavailable')],
        ['saved.renewsOn', subscription.renewalDate ? formatDate(subscription.renewalDate) : t('unavailable')]
      ] as const)
    : []
  return (
    <section className='space-y-5'>
      <button type='button' className={itButtonClass} onClick={onBack}>
        {t('saved.backToInvoice')}
      </button>
      {invoice.linkKind === 'LICENSE_LOT' && invoice.licenseLotId ? (
        <LicenseLotDetail key={invoice.licenseLotId} id={invoice.licenseLotId} />
      ) : (
        <ItQueryState query={query}>
          {subscription ? (
            <>
              <h1 className='break-words text-2xl font-semibold'>{subscription.applicationName}</h1>
              <p className='break-words'>{subscription.planName}</p>
              <dl className='grid gap-4 rounded-lg border border-border bg-surface p-5 sm:grid-cols-2'>
                {fields.map(([label, value]) => (
                  <div key={label} className='min-w-0 space-y-1'>
                    <dt className='text-sm text-muted-foreground'>{t(label)}</dt>
                    <dd className='truncate text-right font-mono tabular-nums' title={value}>
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <ItEmpty />
          )}
        </ItQueryState>
      )}
    </section>
  )
}
