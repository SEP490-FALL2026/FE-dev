import type { ExchangeRateListResponseDtoDataItemsItem } from '~/shared/api/generated/model/exchange-rates'
import { isDecimal } from '~/shared/lib/money'

export function invoiceRateWindowStart(issuedOn: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(issuedOn)) return undefined
  const date = new Date(`${issuedOn}T00:00:00Z`)
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== issuedOn) return undefined
  date.setUTCDate(date.getUTCDate() - 7)
  return date.toISOString().slice(0, 10)
}

export function latestInvoiceRate(
  rows: ExchangeRateListResponseDtoDataItemsItem[],
  currency: string,
  issuedOn: string
) {
  const earliest = invoiceRateWindowStart(issuedOn)
  if (!earliest) return undefined
  return rows
    .filter((row) => row.currency === currency && row.rateDate >= earliest && row.rateDate <= issuedOn)
    .sort((a, b) => b.rateDate.localeCompare(a.rateDate))[0]
}

export function isPositiveDecimal(value: string): boolean {
  return isDecimal(value) && /[1-9]/.test(value)
}

export function isInvoiceRate(value: string): boolean {
  return /^\d{1,7}(?:\.\d{1,10})?$/.test(value) && isPositiveDecimal(value)
}

export function convertInvoiceNetAmount(netOriginal: string, rate: string, cardFeeBp: string) {
  if (!isDecimal(netOriginal) || !isInvoiceRate(rate) || !/^\d{1,3}$/.test(cardFeeBp) || BigInt(cardFeeBp) > 500n)
    return undefined
  const [amountWhole, amountFraction = ''] = netOriginal.split('.')
  const [rateWhole, rateFraction = ''] = rate.split('.')
  const denominator = 10n ** BigInt(amountFraction.length + rateFraction.length + 4)
  const numerator =
    BigInt(amountWhole + amountFraction) * BigInt(rateWhole + rateFraction) * (10000n + BigInt(cardFeeBp))
  return ((numerator + denominator / 2n) / denominator).toString()
}
