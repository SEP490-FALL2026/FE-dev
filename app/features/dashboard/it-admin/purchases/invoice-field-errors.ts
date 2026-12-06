import axios from 'axios'
import type { TFunction } from 'i18next'
import type { InvoiceDraft, InvoiceFieldErrors } from './invoice-draft'

const fields: Record<string, keyof InvoiceDraft> = {
  vendorInvoiceNumber: 'number',
  issuedOn: 'issuedOn',
  servicePeriodMonth: 'month',
  quantity: 'quantity',
  unitPriceOriginal: 'unitPrice',
  'unitPriceOriginal.currency': 'currency',
  netAmount: 'netAmount',
  deductibleTax: 'deductibleTax',
  nonDeductibleTax: 'nonDeductibleTax',
  paymentSource: 'paymentSource',
  'exchange.currency': 'currency',
  'exchange.rate': 'rate',
  'exchange.rateDate': 'rateDate',
  'exchange.netOriginal': 'netOriginal',
  'exchange.cardFeeBp': 'cardFeeBp'
}

const labels = {
  number: 'number',
  issuedOn: 'issuedOn',
  month: 'month',
  quantity: 'quantity',
  unitPrice: 'unitPrice',
  currency: 'currency',
  netAmount: 'netAmount',
  deductibleTax: 'deductibleTax',
  nonDeductibleTax: 'nonDeductibleTax',
  paymentSource: 'paymentSource',
  rate: 'exchange.rate',
  rateDate: 'exchange.rateDate',
  source: 'exchange.title',
  netOriginal: 'exchange.netOriginal',
  cardFeeBp: 'exchange.cardFeeBp'
} as const

function fieldAt(path: unknown) {
  const value = Array.isArray(path) ? path.join('.') : typeof path === 'string' ? path : ''
  const normalized = value.replace(/^body\./, '').replace(/\.amount$/, '')
  return fields[normalized]
}

export function resolveInvoiceFieldErrors(error: unknown, t: TFunction<'itInvoices'>): InvoiceFieldErrors {
  if (!axios.isAxiosError<{ error?: { code?: string; details?: Record<string, unknown> } }>(error)) return {}
  const payload = error.response?.data?.error
  const details = payload?.details
  const code = payload?.code
  if (['MONEY_OUT_OF_RANGE', 'MONEY_SCALE_EXCEEDED', 'CURRENCY_NOT_SUPPORTED'].includes(code ?? '')) {
    if (code === 'CURRENCY_NOT_SUPPORTED') return { currency: t('validation.currency') }
    const field = fieldAt(details?.path) ?? fieldAt(details?.field)
    if (field)
      return {
        [field]: t(code === 'MONEY_SCALE_EXCEEDED' ? 'validation.currencyScale' : 'validation.serverAmount')
      }
  }
  switch (code) {
    case 'PURCHASE_INVOICE.ISSUED_IN_FUTURE':
      return { issuedOn: t('dateErrors.issuedInFuture', { today: String(details?.today ?? '') }) }
    case 'PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE':
      return {
        month: t('dateErrors.serviceMonthOutOfRange', {
          earliest: String(details?.earliest ?? ''),
          latest: String(details?.latest ?? '')
        })
      }
    case 'PURCHASE_INVOICE.EXCHANGE_CURRENCY_MISMATCH':
      return { currency: t('exchange.errors.currencyMismatch') }
    case 'PURCHASE_INVOICE.EXCHANGE_RATE_AFTER_ISSUE':
      return { rateDate: t('exchange.errors.futureRate') }
    case 'PURCHASE_INVOICE.EXCHANGE_RATE_NOT_IN_TABLE':
      return { rate: t('exchange.errors.rateNotInTable') }
    case 'VALIDATION_ERROR': {
      const errors: InvoiceFieldErrors = {}
      if (Array.isArray(details?.issues))
        for (const issue of details.issues) {
          if (!issue || typeof issue !== 'object') continue
          const field = fieldAt((issue as { path?: unknown }).path)
          if (field) errors[field] = t('validation.nativeField', { field: t(labels[field]) })
        }
      return errors
    }
  }
  return {}
}
