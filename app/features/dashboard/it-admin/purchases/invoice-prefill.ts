import type {
  InvoiceReadingBodyDto,
  InvoiceReadingResponseDtoDataReadingPrefill
} from '~/shared/api/generated/model/purchase-invoice-readings'
import type { PurchaseInvoiceSubmitBodyDtoLink } from '~/shared/api/generated/model/purchase-invoices'
import type { InvoiceDraft } from './invoice-draft'

export function invoiceReadingBody(documentId: string, link: PurchaseInvoiceSubmitBodyDtoLink): InvoiceReadingBodyDto {
  if (link.licenseLotId) return { documentId, kind: 'LICENSE_LOT', licenseLotId: link.licenseLotId }
  if (link.subscriptionId) return { documentId, kind: 'SUBSCRIPTION', subscriptionId: link.subscriptionId }
  return { documentId, kind: 'REQUEST', ...(link.requestId && { requestId: link.requestId }) }
}

export const prefillLabels = {
  link: 'link',
  vendorInvoiceNumber: 'number',
  issuedOn: 'issuedOn',
  servicePeriodMonth: 'month',
  quantity: 'quantity',
  unitPriceOriginal: 'unitPrice',
  netAmount: 'netAmount',
  deductibleTax: 'deductibleTax',
  nonDeductibleTax: 'nonDeductibleTax',
  paymentSource: 'paymentSource',
  exchange: 'exchange.title'
} as const

function record(value: unknown) {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function text(value: unknown) {
  if (typeof value === 'string' && value) return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return undefined
}

export function invoicePrefill(prefill: NonNullable<InvoiceReadingResponseDtoDataReadingPrefill>) {
  const { body, cells, missing } = prefill
  const unitPrice = record(body.unitPriceOriginal)
  const exchange = record(body.exchange)
  const link = record(body.link)
  const lines = body.subscriptionLineIds
  const suggestedCurrency = text(unitPrice.currency) ?? prefill.exchange?.currency
  const patch: Partial<InvoiceDraft> = {}
  const values = {
    number: text(body.vendorInvoiceNumber) ?? '',
    issuedOn: text(body.issuedOn) ?? '',
    month: text(body.servicePeriodMonth) ?? '',
    quantity: text(body.quantity) ?? '',
    unitPrice: text(unitPrice.amount) ?? '',
    currency: suggestedCurrency ?? '',
    netAmount: text(record(body.netAmount).amount) ?? '',
    deductibleTax: text(record(body.deductibleTax).amount) ?? '',
    nonDeductibleTax: text(record(body.nonDeductibleTax).amount) ?? '',
    rate: text(exchange.rate) ?? '',
    rateDate: text(exchange.rateDate) ?? '',
    netOriginal: text(record(exchange.netOriginal).amount) ?? '',
    cardFeeBp: text(exchange.cardFeeBp) ?? '0'
  }
  for (const key of Object.keys(values) as (keyof typeof values)[]) {
    if (values[key] !== undefined) patch[key] = values[key]
  }
  patch.paymentSource = body.paymentSource === 'IT_ADVANCE' ? 'IT_ADVANCE' : 'COMPANY_CARD'
  patch.source = exchange.source === 'MANUAL' ? 'MANUAL' : 'RATE_TABLE'
  return {
    patch,
    cells,
    missing,
    subscriptionId: typeof link.subscriptionId === 'string' ? link.subscriptionId : undefined,
    subscriptionLineIds: Array.isArray(lines) ? lines.filter((id): id is string => typeof id === 'string' && !!id) : []
  }
}

export function mergeInvoicePrefill(
  draft: InvoiceDraft,
  patch: Partial<InvoiceDraft>,
  edited: ReadonlySet<keyof InvoiceDraft>
): InvoiceDraft {
  const available = { ...patch }
  for (const key of edited) delete available[key]
  const exchangeFields = ['rate', 'rateDate', 'source', 'netOriginal', 'cardFeeBp'] as const
  const convertedFields = ['netAmount', 'deductibleTax', 'nonDeductibleTax'] as const
  const currencyEdited =
    edited.has('currency') || edited.has('unitPrice') || exchangeFields.some((field) => edited.has(field))
  if (currencyEdited && patch.currency !== undefined && patch.currency !== draft.currency) {
    for (const key of ['currency', 'unitPrice', ...exchangeFields, ...convertedFields] as const) {
      delete available[key]
    }
  }
  if (
    exchangeFields.some((field) => edited.has(field) && patch[field] !== undefined && patch[field] !== draft[field])
  ) {
    for (const field of convertedFields) delete available[field]
  }
  return { ...draft, ...available }
}
