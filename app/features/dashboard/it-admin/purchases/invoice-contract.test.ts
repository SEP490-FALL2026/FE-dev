import { describe, expect, it } from 'vitest'
import type { InvoiceReadingResponseDtoDataReadingPrefill } from '~/shared/api/generated/model/purchase-invoice-readings'
import { invoiceReadingBody, invoicePrefill, mergeInvoicePrefill } from './invoice-prefill'
import {
  buildInvoiceBody,
  buildInvoiceSubmission,
  initialInvoiceDraft,
  invoiceAmountErrors,
  invoiceExchangeErrors,
  invoicePreviewKey
} from './invoice-draft'
import { convertInvoiceNetAmount, latestInvoiceRate } from './invoice-exchange'

describe('purchase invoice reading', () => {
  it('clears values from a previous reading when the new document lacks them, preserving only operator edits', () => {
    const previous = {
      ...initialInvoiceDraft('2026-12'),
      number: 'MANUAL',
      netAmount: '520000',
      deductibleTax: '20000',
      nonDeductibleTax: '10000',
      currency: 'USD',
      unitPrice: '20',
      rate: '26000',
      rateDate: '2026-12-01',
      netOriginal: '20',
      cardFeeBp: '175'
    }
    const reading = {
      body: { vendorInvoiceNumber: 'FILE-B', unitPriceOriginal: { currency: 'USD', amount: '30' } },
      cells: {},
      missing: ['netAmount', 'quantity', 'issuedOn'],
      layout: [],
      lines: [],
      taxes: [],
      exchange: null,
      warnings: []
    } satisfies NonNullable<InvoiceReadingResponseDtoDataReadingPrefill>
    expect(mergeInvoicePrefill(previous, invoicePrefill(reading).patch, new Set(['number', 'month']))).toMatchObject({
      number: 'MANUAL',
      month: '2026-12',
      unitPrice: '30',
      netAmount: '',
      quantity: '',
      deductibleTax: '',
      nonDeductibleTax: '',
      rate: '',
      rateDate: '',
      netOriginal: '',
      cardFeeBp: '0'
    })
  })
  it('sends the target ID matching the selected link kind', () => {
    expect(invoiceReadingBody('pdf', { requestId: 'request', provisioningTaskId: 'task' })).toEqual({
      documentId: 'pdf',
      kind: 'REQUEST',
      requestId: 'request'
    })
    expect(invoiceReadingBody('png', { subscriptionId: 'subscription', seatPurchaseId: 'seats' })).toEqual({
      documentId: 'png',
      kind: 'SUBSCRIPTION',
      subscriptionId: 'subscription'
    })
    expect(invoiceReadingBody('jpg', { licenseLotId: 'lot', requestId: 'other' })).toEqual({
      documentId: 'jpg',
      kind: 'LICENSE_LOT',
      licenseLotId: 'lot'
    })
  })

  it('keeps prefilled CHECK values, reasons and missing cells alongside the draft', () => {
    const prefill = {
      body: {
        vendorInvoiceNumber: '2026-CHECK',
        quantity: 2,
        unitPriceOriginal: { currency: 'USD', amount: '20.00' },
        netAmount: { amount: '1000000' },
        nonDeductibleTax: { amount: '50000' },
        link: { subscriptionId: 'sub' },
        subscriptionLineIds: ['line']
      },
      cells: { vendorInvoiceNumber: { origin: 'READ', review: 'CHECK', reasons: ['OCR'] } },
      missing: ['issuedOn'],
      layout: [],
      lines: [],
      taxes: [],
      exchange: null,
      warnings: []
    } satisfies NonNullable<InvoiceReadingResponseDtoDataReadingPrefill>
    expect(invoicePrefill(prefill)).toMatchObject({
      patch: { number: '2026-CHECK', quantity: '2', currency: 'USD', nonDeductibleTax: '50000' },
      missing: ['issuedOn'],
      cells: { vendorInvoiceNumber: { review: 'CHECK', reasons: ['OCR'] } },
      subscriptionLineIds: ['line']
    })
    expect(
      mergeInvoicePrefill(
        { ...initialInvoiceDraft(''), number: 'operator edit' },
        invoicePrefill(prefill).patch,
        new Set(['number'])
      )
    ).toMatchObject({
      number: 'operator edit',
      quantity: '2',
      netAmount: '1000000'
    })
  })
})

describe('purchase invoice exchange metadata', () => {
  const draft = {
    ...initialInvoiceDraft('2026-12'),
    number: 'INV-42',
    issuedOn: '2026-12-04',
    currency: 'USD',
    unitPrice: '20.00',
    netAmount: '520123',
    rate: '25700.0000000001',
    rateDate: '2026-12-01',
    source: 'RATE_TABLE' as const,
    netOriginal: '20.00',
    cardFeeBp: '175'
  }

  it('accepts nonnegative invoice amounts and converts foreign zero to zero while retaining positive exchange rates', () => {
    const zero = { ...draft, unitPrice: '0.00', netAmount: '0', netOriginal: '0.00' }
    expect(invoiceAmountErrors(zero)).toEqual({})
    expect(invoiceExchangeErrors(zero, buildInvoiceBody(zero, {}))).toEqual({})
    expect(convertInvoiceNetAmount('0.00', '25700', '0')).toBe('0')
    expect(convertInvoiceNetAmount('-1', '25700', '0')).toBeUndefined()
    const zeroRate = { ...zero, rate: '0' }
    expect(invoiceExchangeErrors(zeroRate, buildInvoiceBody(zeroRate, {}))).toEqual({ rate: 'exchange.errors.rate' })
    expect(invoiceAmountErrors({ ...zero, unitPrice: '-1', netAmount: '-1' })).toEqual({
      unitPrice: 'validation.unitPrice',
      netAmount: 'validation.netAmount'
    })
  })

  it('sends precise foreign metadata with the actual charged amount in every mutation', () => {
    const body = buildInvoiceBody(draft, { requestId: 'request' })
    const exchange = {
      currency: 'USD',
      rate: '25700.0000000001',
      rateDate: '2026-12-01',
      source: 'RATE_TABLE',
      netOriginal: { amount: '20.00' },
      cardFeeBp: 175
    }
    expect(body).toMatchObject({ exchange, netAmount: { amount: '520123' } })
    expect(buildInvoiceSubmission(body, ['pdf'], false)).toMatchObject({
      link: { requestId: 'request' },
      exchange,
      documentIds: ['pdf']
    })
    expect(buildInvoiceSubmission(body, ['png'], true)).toMatchObject({ exchange, documentIds: ['png'] })
    expect(buildInvoiceSubmission(body, ['png'], true)).not.toHaveProperty('link')
    expect(buildInvoiceBody({ ...draft, currency: 'VND' }, { requestId: 'request' })).not.toHaveProperty('exchange')
  })

  it('changes the preview key whenever the payload or document IDs change', () => {
    const body = buildInvoiceBody(draft, { requestId: 'request' })
    const key = invoicePreviewKey(body, ['pdf'])
    expect(invoicePreviewKey(buildInvoiceBody({ ...draft, rate: '25800' }, body.link), ['pdf'])).not.toBe(key)
    expect(invoicePreviewKey(buildInvoiceBody(draft, { requestId: 'new-request' }), ['pdf'])).not.toBe(key)
    expect(invoicePreviewKey(body, ['png'])).not.toBe(key)
    expect(invoicePreviewKey(buildInvoiceBody({ ...draft, number: '  INV-42  ' }, body.link), ['pdf'])).toBe(key)
  })

  it('chooses the closest eligible table rate and rounds decimal conversion half up', () => {
    const rows = ['2026-12-05', '2026-11-26', '2026-11-27', '2026-12-01'].map((rateDate) => ({
      id: rateDate,
      rateDate,
      rate: '25710',
      source: 'VCB' as const,
      currency: 'USD'
    }))
    expect(latestInvoiceRate(rows, 'USD', '2026-12-04')?.rateDate).toBe('2026-12-01')
    expect(latestInvoiceRate(rows.slice(0, 2), 'USD', '2026-12-04')).toBeUndefined()
    expect(latestInvoiceRate(rows.slice(0, 3), 'USD', '2026-12-04')?.rateDate).toBe('2026-11-27')
    expect(convertInvoiceNetAmount('10.05', '123.4567890123', '175')).toBe('1262')
    expect(convertInvoiceNetAmount('0.1', '15', '0')).toBe('2')
  })

  it('points out future or stale rates at the rate date field', () => {
    const future = { ...draft, rateDate: '2026-12-05' }
    expect(invoiceExchangeErrors(future, buildInvoiceBody(future, {}))).toEqual({
      rateDate: 'exchange.errors.futureRate'
    })
    const old = { ...draft, rateDate: '2026-11-26' }
    expect(invoiceExchangeErrors(old, buildInvoiceBody(old, {}))).toEqual({
      rateDate: 'exchange.errors.oldRate'
    })
  })

  it('applies the excluded trillion ceiling to the original foreign amount too', () => {
    const tooLarge = { ...draft, netOriginal: '1000000000000' }
    expect(invoiceExchangeErrors(tooLarge, buildInvoiceBody(tooLarge, {}))).toEqual({
      netOriginal: 'exchange.errors.netOriginal'
    })
    const valid = { ...draft, netOriginal: '999999999999.99' }
    expect(invoiceExchangeErrors(valid, buildInvoiceBody(valid, {}))).toEqual({})
  })

  it('keeps the entered amount when the reading used a different exchange rate', () => {
    expect(
      mergeInvoicePrefill(
        draft,
        { rate: '25500', source: 'RATE_TABLE', netAmount: '510000' },
        new Set(['rate', 'source'])
      )
    ).toMatchObject({ rate: '25700.0000000001', netAmount: '520123' })
  })
})
