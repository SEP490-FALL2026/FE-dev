import { useTranslation } from 'react-i18next'
import type { PurchaseInvoiceResponseDtoData } from '~/shared/api/generated/model/purchase-invoices'
import { formatMoney } from '~/shared/lib/money'
import { useItFormat } from '../../shared/hooks/use-it-format'

export function InvoiceSavedFields({ invoice }: { invoice: NonNullable<PurchaseInvoiceResponseDtoData> }) {
  const { t, i18n } = useTranslation('itInvoices')
  const { formatDate, formatMonthYear, formatNumber } = useItFormat()
  const fields = [
    ['issuedOn', formatDate(invoice.issuedOn)],
    ['month', formatMonthYear(invoice.servicePeriodMonth)],
    ['quantity', formatNumber(invoice.quantity)],
    ['unitPrice', formatMoney(invoice.unitPriceOriginal, i18n.language)],
    ['currency', invoice.unitPriceOriginal?.currency ?? t('unavailable')],
    ['amount', formatMoney(invoice.netAmount, i18n.language)],
    ['deductibleTax', formatMoney(invoice.deductibleTax, i18n.language)],
    ['nonDeductibleTax', formatMoney(invoice.nonDeductibleTax, i18n.language)],
    ['paymentSource', t(`sources.${invoice.paymentSource}`, { defaultValue: t('unavailable') })],
    ['chargedCostCenter', invoice.chargedCostCenterId ?? t('unallocated')],
    ...(invoice.poolExpected
      ? ([['saved.poolExpected', formatMoney(invoice.poolExpected, i18n.language)]] as const)
      : []),
    ...(invoice.poolVariance
      ? ([['saved.poolVariance', formatMoney(invoice.poolVariance, i18n.language)]] as const)
      : [])
  ] as const
  return (
    <>
      <div className='space-y-1'>
        <p>{t(`labels.${invoice.label}`, { defaultValue: t('unavailable') })}</p>
        {(invoice.label === 'NEW_PURCHASE' || invoice.label === 'PERIOD') && invoice.periodIndex != null && (
          <p className='text-sm text-muted-foreground'>
            {invoice.periodCount == null
              ? t('saved.periodOpen', { index: invoice.periodIndex })
              : t('periodPosition', { index: invoice.periodIndex, total: invoice.periodCount })}
          </p>
        )}
      </div>
      <dl className='grid gap-4 rounded-lg border border-border bg-surface p-5 sm:grid-cols-2'>
        {fields.map(([label, value]) => (
          <div key={label} className='flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1'>
            <dt className='text-sm text-muted-foreground'>{t(label)}</dt>
            <dd className='min-w-0 truncate text-right font-mono tabular-nums' title={value}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </>
  )
}
