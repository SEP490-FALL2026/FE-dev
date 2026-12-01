import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { buildSubscriptionCreate } from './subscription-create'
import { SubscriptionLines } from './components/subscription-lines'
import type { SubscriptionResponseDtoData } from '~/shared/api/generated/model/subscriptions'

const originalAdapter = apiClient.defaults.adapter

function makeSubscription(lineUpdatedAt?: string) {
  return {
    id: 'sub-1',
    status: 'ACTIVE',
    seatCounting: 'FIXED',
    updatedAt: '2026-12-01T01:00:00.123Z',
    responsibleItAdminEmployeeId: 'it-1',
    vendor: { id: 'vendor-1', name: 'Vendor' },
    lines: [
      {
        id: 'line-1',
        plan: { id: 'plan-1', name: 'Standard' },
        monthlyUnitPrice: { amount: '500000', currency: 'VND' },
        seatsToday: 10,
        assignedToday: 8,
        freeToday: 2,
        minimumSeats: 3,
        closedOn: null,
        closedReason: null,
        ...(lineUpdatedAt ? { updatedAt: lineUpdatedAt } : {})
      }
    ]
  } as NonNullable<SubscriptionResponseDtoData>
}

function makeError(config: InternalAxiosRequestConfig, status: number, code: string) {
  return new AxiosError(code, 'ERR_BAD_REQUEST', config, undefined, {
    status,
    statusText: 'Error',
    headers: {},
    config,
    data: { success: false, error: { code, message: code, requestId: 'req-1' } }
  })
}

beforeEach(() => setAppLanguage('en', false))
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
})

it('creates only the lines branch and refuses incomplete multi-line purchases', () => {
  const form = new FormData()
  form.set('kind', 'TERM')
  form.set('workspaceId', 'ws')
  form.set('linePlanId', 'plan-a')
  form.set('lineAmount', '1234567890123456')
  form.set('lineQuantity', '3')
  form.set('lineMinimum', '2')
  form.append('linePlanId', 'plan-b')
  form.append('lineAmount', '900000')
  form.append('lineQuantity', '4')
  form.append('lineMinimum', '')
  form.set('amount', '999')
  form.set('quantity', '999')
  expect(buildSubscriptionCreate(form, 'ignored')).toEqual({
    kind: 'TERM',
    workspaceId: 'ws',
    lines: [
      {
        planId: 'plan-a',
        monthlyUnitPrice: { amount: '1234567890123456', currency: 'VND' },
        quantity: 3,
        minimumSeats: 2
      },
      { planId: 'plan-b', monthlyUnitPrice: { amount: '900000', currency: 'VND' }, quantity: 4 }
    ]
  })
  form.set('lineAmount', '0')
  expect(buildSubscriptionCreate(form, 'ignored')).toBeUndefined()
})

it('keeps line mutations disabled when line.updatedAt is absent or user is read-only', () => {
  const { rerender } = render(
    <QueryClientProvider client={new QueryClient()}>
      <SubscriptionLines subscription={makeSubscription(undefined)} canEdit />
    </QueryClientProvider>
  )
  expect(screen.getByRole('button', { name: 'Edit line price' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Record vendor seats' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Reduce seats' })).toBeDisabled()

  rerender(
    <QueryClientProvider client={new QueryClient()}>
      <SubscriptionLines subscription={makeSubscription('2026-12-01T02:00:00.000Z')} canEdit={false} />
    </QueryClientProvider>
  )
  expect(screen.getByRole('button', { name: 'Edit line price' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Record vendor seats' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Reduce seats' })).toBeDisabled()
})

it('sends line.updatedAt on line price edit, invalidates caches, and preserves draft on STALE error', async () => {
  const requests: { url?: string; method?: string; data?: unknown }[] = []
  let failStale = true
  apiClient.defaults.adapter = (async (config) => {
    const parsed = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
    requests.push({ url: config.url, method: config.method, data: parsed })
    if (failStale) throw makeError(config, 409, 'SUBSCRIPTION_LINE.STALE')
    return {
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
      data: { success: true, message: 'OK', messageText: null, data: { line: { id: 'line-1' } } }
    }
  }) as AxiosAdapter

  const client = new QueryClient()
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  render(
    <QueryClientProvider client={client}>
      <SubscriptionLines subscription={makeSubscription('2026-12-01T02:30:00.000Z')} canEdit />
    </QueryClientProvider>
  )

  fireEvent.click(screen.getByRole('button', { name: 'Edit line price' }))
  const priceInput = screen.getByLabelText('Monthly unit price (VND)')
  fireEvent.change(priceInput, { target: { value: '650000' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(requests).toHaveLength(1))
  expect(requests[0]).toMatchObject({
    method: 'patch',
    data: {
      monthlyUnitPrice: { amount: '650000', currency: 'VND' },
      minimumSeats: 3,
      expectedUpdatedAt: '2026-12-01T02:30:00.000Z'
    }
  })
  // Draft stays open after STALE error
  expect(screen.getByLabelText('Monthly unit price (VND)')).toHaveValue('650000')

  failStale = false
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(invalidate).toHaveBeenCalled()
})

it('handles seat correction errors (BELOW_OCCUPANCY / closed month) and blocks double-submit', async () => {
  const calls: unknown[] = []
  const deferred = { resolve: () => {} }
  apiClient.defaults.adapter = (async (config) => {
    const parsed = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
    calls.push(parsed)
    if (calls.length === 1) throw makeError(config, 409, 'SEAT_LEDGER.BELOW_OCCUPANCY')
    if (calls.length === 2) throw makeError(config, 409, 'SEAT_LEDGER.EFFECTIVE_IN_CLOSED_MONTH')
    await new Promise<void>((resolve) => {
      deferred.resolve = resolve
    })
    return {
      status: 201,
      statusText: 'Created',
      headers: {},
      config,
      data: { success: true, message: 'OK', messageText: null, data: { seatChange: { id: 'chg-1' } } }
    }
  }) as AxiosAdapter

  render(
    <QueryClientProvider client={new QueryClient()}>
      <SubscriptionLines subscription={makeSubscription('2026-12-01T03:00:00.000Z')} canEdit />
    </QueryClientProvider>
  )

  fireEvent.click(screen.getByRole('button', { name: 'Record vendor seats' }))
  fireEvent.change(screen.getByLabelText('Seat change'), { target: { value: '-2' } })
  fireEvent.change(screen.getByLabelText('Effective date'), { target: { value: '2026-12-01' } })
  fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'Vendor portal sync' } })

  // 1st attempt: BELOW_OCCUPANCY preserves draft
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(calls).toHaveLength(1))
  expect(screen.getByLabelText('Note')).toHaveValue('Vendor portal sync')

  // 2nd attempt: EFFECTIVE_IN_CLOSED_MONTH preserves draft
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(calls).toHaveLength(2))
  expect(screen.getByLabelText('Note')).toHaveValue('Vendor portal sync')

  // 3rd attempt: double-submit blocked while pending
  const saveButton = screen.getByRole('button', { name: 'Save' })
  fireEvent.click(saveButton)
  fireEvent.click(saveButton)
  await waitFor(() => expect(calls).toHaveLength(3))
  expect(calls[2]).toEqual({
    delta: -2,
    effectiveOn: '2026-12-01',
    note: 'Vendor portal sync',
    expectedUpdatedAt: '2026-12-01T03:00:00.000Z'
  })
  deferred.resolve()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('loads positive ledger entries and submits mid-term seat reduction with line.updatedAt', async () => {
  let reductionBody: unknown
  apiClient.defaults.adapter = (async (config) => {
    if (config.method === 'get' && config.url?.includes('/seat-changes')) {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          success: true,
          message: 'OK',
          messageText: null,
          data: {
            items: [
              {
                id: 'chg-pos',
                effectiveOn: '2026-12-01',
                delta: 5,
                reason: 'TOP_UP',
                source: 'GRANT',
                basis: 'REQUEST_ITEM',
                seatPurchase: { id: 'sp-1', code: 'MUA-2026-001' }
              },
              {
                id: 'chg-neg',
                effectiveOn: '2026-12-01',
                delta: -1,
                reason: 'REDUCE',
                source: 'ADJUSTMENT',
                basis: 'NONE'
              }
            ],
            pagination: { page: 1, pageSize: 100, totalItems: 2, totalPages: 1 }
          }
        }
      }
    }
    reductionBody = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
    return {
      status: 201,
      statusText: 'Created',
      headers: {},
      config,
      data: { success: true, message: 'OK', messageText: null, data: { seatChange: { id: 'chg-red' } } }
    }
  }) as AxiosAdapter

  render(
    <QueryClientProvider client={new QueryClient()}>
      <SubscriptionLines subscription={makeSubscription('2026-12-01T04:00:00.000Z')} canEdit />
    </QueryClientProvider>
  )

  fireEvent.click(screen.getByRole('button', { name: 'Reduce seats' }))
  const select = await screen.findByLabelText('Seat increase entry to reduce')
  await waitFor(() => expect(select.querySelectorAll('option')).toHaveLength(2))
  fireEvent.change(select, { target: { value: 'chg-pos' } })
  fireEvent.change(screen.getByLabelText('Seats to reduce'), { target: { value: '2' } })
  fireEvent.change(screen.getByLabelText('Effective date'), { target: { value: '2026-12-02' } })
  fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'Vendor approved mid-term reduction' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(reductionBody).toEqual({
    refundedSeatChangeId: 'chg-pos',
    quantity: 2,
    effectiveOn: '2026-12-02',
    note: 'Vendor approved mid-term reduction',
    expectedUpdatedAt: '2026-12-01T04:00:00.000Z'
  })
})
