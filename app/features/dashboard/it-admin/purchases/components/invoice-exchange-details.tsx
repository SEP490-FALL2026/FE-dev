import { useTranslation } from 'react-i18next'
import type { PurchaseInvoicePreviewBodyDtoExchange } from '~/shared/api/generated/model/purchase-invoices'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'
import { useItFormat } from '../../shared/hooks/use-it-format'

export function InvoiceExchangeDetails({ exchange }: { exchange: PurchaseInvoicePreviewBodyDtoExchange }) {
  const { t, i18n } = useTranslation('itInvoices')
  const { formatDate } = useItFormat()
  return (
    <section className='space-y-2'>
      <h3 className='font-medium'>{t('exchange.title')}</h3>
      <dl className='grid gap-2 text-sm sm:grid-cols-2'>
        {(
          [
            ['rate', exchange.rate],
            ['rateDate', formatDate(exchange.rateDate)],
            ['source', t(`exchange.sources.${exchange.source}`)],
            [
              'netOriginal',
              formatDecimalMoney({ amount: exchange.netOriginal.amount, currency: exchange.currency }, i18n.language)
            ],
            ['cardFeeBp', exchange.cardFeeBp ?? 0]
          ] as const
        ).map(([field, value]) => (
          <div key={field} className='flex min-w-0 items-baseline justify-between gap-3'>
            <dt className='text-muted-foreground'>{t(`exchange.${field}`)}</dt>
            <dd className='text-right font-mono tabular-nums'>{value ?? t('unavailable')}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
