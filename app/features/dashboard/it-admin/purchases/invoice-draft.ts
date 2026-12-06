import { isOptionalMoneyAmount, isValidMoneyAmount } from '~/shared/lib/money'
import type {
  PurchaseInvoicePreviewBodyDto,
  PurchaseInvoiceResponseDtoData,
  PurchaseInvoiceSubmitBodyDtoLink
} from '~/shared/api/generated/model/purchase-invoices'
import { isInvoiceRate, invoiceRateWindowStart } from './invoice-exchange'

export type InvoiceDraft = {
  number: string
  issuedOn: string
  month: string
  quantity: string
  unitPrice: string
  currency: string
  netAmount: string
  deductibleTax: string
  nonDeductibleTax: string
  paymentSource: PurchaseInvoicePreviewBodyDto['paymentSource']
  rate: string
  rateDate: string
  source: NonNullable<PurchaseInvoicePreviewBodyDto['exchange']>['source']
  netOriginal: string
  cardFeeBp: string
}

export type InvoiceFieldErrors = Partial<Record<keyof InvoiceDraft, string>>

export function initialInvoiceDraft(month: string, invoice?: PurchaseInvoiceResponseDtoData): InvoiceDraft {
  return {
    number: invoice?.vendorInvoiceNumber ?? '',
    issuedOn: invoice?.issuedOn ?? '',
    month,
    quantity: String(invoice?.quantity ?? 1),
    unitPrice: invoice?.unitPriceOriginal.amount ?? '',
    currency: invoice?.unitPriceOriginal.currency ?? 'VND',
    netAmount: invoice?.netAmount.amount ?? '',
    deductibleTax: invoice?.deductibleTax?.amount ?? '',
    nonDeductibleTax: invoice?.nonDeductibleTax?.amount ?? '',
    paymentSource: invoice?.paymentSource ?? 'COMPANY_CARD',
    rate: invoice?.exchange?.rate ?? '',
    rateDate: invoice?.exchange?.rateDate ?? '',
    source: invoice?.exchange?.source ?? 'RATE_TABLE',
    netOriginal: invoice?.exchange?.netOriginal.amount ?? '',
    cardFeeBp: String(invoice?.exchange?.cardFeeBp ?? 0)
  }
}

export function buildInvoiceBody(
  draft: InvoiceDraft,
  link: PurchaseInvoiceSubmitBodyDtoLink
): PurchaseInvoicePreviewBodyDto {
  return {
    link,
    vendorInvoiceNumber: draft.number.trim(),
    issuedOn: draft.issuedOn,
    servicePeriodMonth: draft.month,
    quantity: Number(draft.quantity),
    unitPriceOriginal: { amount: draft.unitPrice, currency: draft.currency },
    netAmount: { amount: draft.netAmount },
    paymentSource: draft.paymentSource,
    ...(draft.deductibleTax ? { deductibleTax: { amount: draft.deductibleTax } } : {}),
    ...(draft.nonDeductibleTax ? { nonDeductibleTax: { amount: draft.nonDeductibleTax } } : {}),
    ...(draft.currency && draft.currency !== 'VND' && (draft.rate || draft.rateDate || draft.netOriginal)
      ? {
          exchange: {
            currency: draft.currency,
            rate: draft.rate,
            rateDate: draft.rateDate,
            source: draft.source,
            netOriginal: { amount: draft.netOriginal },
            cardFeeBp: Number(draft.cardFeeBp)
          }
        }
      : {})
  }
}

export function buildInvoiceSubmission(
  body: PurchaseInvoicePreviewBodyDto,
  documentIds: string[],
  resubmit: true
): Omit<PurchaseInvoicePreviewBodyDto, 'link'> & { documentIds: string[] }
export function buildInvoiceSubmission(
  body: PurchaseInvoicePreviewBodyDto,
  documentIds: string[],
  resubmit: false
): PurchaseInvoicePreviewBodyDto & { documentIds: string[] }
export function buildInvoiceSubmission(body: PurchaseInvoicePreviewBodyDto, documentIds: string[], resubmit: boolean) {
  const { link, ...details } = body
  return { ...details, ...(!resubmit && { link }), documentIds }
}

export function invoicePreviewKey(body: PurchaseInvoicePreviewBodyDto, documentIds: string[]): string {
  return JSON.stringify([body, documentIds])
}

type InvoiceAmountError =
  'validation.currency' | 'validation.unitPrice' | 'validation.netAmount' | 'validation.tax' | 'validation.vndWhole'

export function invoiceAmountErrors(draft: InvoiceDraft): Partial<Record<keyof InvoiceDraft, InvoiceAmountError>> {
  const optionalVnd = (value: string) => isOptionalMoneyAmount(value, 0) && (!value || /^\d+$/.test(value))
  const validUnitPrice = isValidMoneyAmount(draft.unitPrice, 0)
  return {
    ...(!draft.currency && { currency: 'validation.currency' }),
    ...(!validUnitPrice
      ? { unitPrice: 'validation.unitPrice' }
      : draft.currency === 'VND' && !/^\d+$/.test(draft.unitPrice)
        ? { unitPrice: 'validation.vndWhole' }
        : {}),
    ...(!(isValidMoneyAmount(draft.netAmount, 0) && /^\d+$/.test(draft.netAmount)) && {
      netAmount: 'validation.netAmount'
    }),
    ...(!optionalVnd(draft.deductibleTax) && { deductibleTax: 'validation.tax' }),
    ...(!optionalVnd(draft.nonDeductibleTax) && { nonDeductibleTax: 'validation.tax' })
  }
}

type ExchangeFieldError =
  | 'exchange.errors.rate'
  | 'exchange.errors.netOriginal'
  | 'exchange.errors.cardFeeBp'
  | 'exchange.errors.rateDate'
  | 'exchange.errors.futureRate'
  | 'exchange.errors.oldRate'

export function invoiceExchangeErrors(
  draft: InvoiceDraft,
  body: PurchaseInvoicePreviewBodyDto
): Partial<Record<keyof InvoiceDraft, ExchangeFieldError>> {
  const exchange = body.exchange
  if (!exchange) return {}
  const earliest = invoiceRateWindowStart(draft.issuedOn)
  return {
    ...(!isInvoiceRate(exchange.rate) && { rate: 'exchange.errors.rate' }),
    ...(!isValidMoneyAmount(exchange.netOriginal.amount, 0) && {
      netOriginal: 'exchange.errors.netOriginal'
    }),
    ...(!/^\d{1,3}$/.test(draft.cardFeeBp) || Number(draft.cardFeeBp) > 500
      ? { cardFeeBp: 'exchange.errors.cardFeeBp' }
      : {}),
    ...(!invoiceRateWindowStart(exchange.rateDate)
      ? { rateDate: 'exchange.errors.rateDate' }
      : draft.issuedOn && exchange.rateDate > draft.issuedOn
        ? { rateDate: 'exchange.errors.futureRate' }
        : exchange.source === 'RATE_TABLE' && earliest && exchange.rateDate < earliest
          ? { rateDate: 'exchange.errors.oldRate' }
          : {})
  }
}
