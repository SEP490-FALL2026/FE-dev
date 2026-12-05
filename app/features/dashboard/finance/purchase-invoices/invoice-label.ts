import type { TFunction } from 'i18next'
import type { PurchaseInvoiceResponseDtoData } from '~/shared/api/generated/model/purchase-invoices'

type InvoiceLabel = NonNullable<PurchaseInvoiceResponseDtoData>['label']

export function formatInvoiceDate(value: string, language: string): string {
  return new Intl.DateTimeFormat(language, { dateStyle: 'short', timeZone: 'UTC' }).format(new Date(value))
}

/**
 * Text of the label BE derives for an invoice: "Mua mới — tháng 1/6", "Kỳ 2/6", "Kỳ 2" for a long-term Request
 * (`periodCount = null`), "Gia hạn" for a subscription or a continued Request (no period at all).
 */
export function invoiceLabelText(
  translate: TFunction<'financePurchases'>,
  label: InvoiceLabel,
  periodIndex: number | null,
  periodCount: number | null
): string {
  if (label === 'SEAT_PURCHASE') return translate('invoice.labels.SEAT_PURCHASE')
  if (label === 'RENEWAL') return translate('invoice.labels.RENEWAL')
  if (label === 'NEW_PURCHASE') {
    const base = translate('invoice.labels.NEW_PURCHASE')
    if (!periodIndex) return base
    return `${base} — ${
      periodCount
        ? translate('invoice.monthOf', { index: periodIndex, count: periodCount })
        : translate('invoice.monthOpen', { index: periodIndex })
    }`
  }
  if (!periodIndex) return translate('invoice.labels.PERIOD')
  return periodCount
    ? translate('invoice.period', { index: periodIndex, count: periodCount })
    : translate('invoice.periodOpen', { index: periodIndex })
}

/** Money the invoice books as spend once signed: the price before tax plus the tax that cannot be deducted. */
export function invoiceSpend(
  netAmount: { amount: string; currency: string },
  nonDeductibleTax: { amount: string } | null | undefined
): { amount: string; currency: string } {
  const values = [netAmount.amount, nonDeductibleTax?.amount ?? '0']
  if (values.some((value) => !/^\d+(\.\d+)?$/.test(value))) return netAmount
  const scale = Math.max(...values.map((value) => value.split('.')[1]?.length ?? 0))
  const sum = values
    .reduce((total, value) => {
      const [whole, fraction = ''] = value.split('.')
      return total + BigInt(whole + fraction.padEnd(scale, '0'))
    }, 0n)
    .toString()
    .padStart(scale + 1, '0')
  const amount = scale ? `${sum.slice(0, -scale)}.${sum.slice(-scale)}` : sum
  return { amount, currency: netAmount.currency }
}
