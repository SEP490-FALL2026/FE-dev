import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { useInvoiceResponsibility } from './hooks/use-invoice-responsibility'
import { getSubscriptionGetQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-get'
let owner: string | null = 'it',
  purpose = 'STOCK'
const server = setupServer(
  http.get('*/api/v1/me', () => HttpResponse.json({ data: { employee: { id: 'it' }, roles: ['IT_ADMIN'] } })),
  http.get('*/api/v1/subscriptions/:id', () => HttpResponse.json({ data: { responsibleItAdminEmployeeId: owner } })),
  http.get('*/api/v1/license-lots/:id', () =>
    HttpResponse.json({ data: { purpose, responsibleItAdminEmployeeId: owner, requestId: 'request' } })
  ),
  http.get('*/api/v1/access-requests/:id', () =>
    HttpResponse.json({ data: { request: { department: { id: 'dept' } } } })
  ),
  http.get('*/api/v1/departments', () =>
    HttpResponse.json({
      data: { items: [{ id: 'dept', itAdmin: { employeeId: 'it', usable: true } }], pagination: { totalPages: 1 } }
    })
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => {
  owner = 'it'
  purpose = 'STOCK'
})
it.each([
  ['STOCK', 'it', true],
  ['STOCK', 'other', false],
  ['REPLACEMENT', 'other', false],
  ['REQUEST', 'other', true],
  ['OPENING', 'it', true],
  ['STOCK', null, false]
] as const)(
  'uses record responsibility for %s lots, except REQUEST department access',
  async (lotPurpose, responsible, allowed) => {
    purpose = lotPurpose
    owner = responsible
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { result } = renderHook(() => useInvoiceResponsibility({ licenseLotId: 'lot' }), {
      wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
    })
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.canSubmit).toBe(allowed)
  }
)
it('revokes invoice submission when the subscription owner changes regardless of the seat buyer', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { result } = renderHook(
    () => useInvoiceResponsibility({ subscriptionId: 'sub', seatPurchaseId: 'purchase-by-it' }),
    { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> }
  )
  await waitFor(() => expect(result.current.canSubmit).toBe(true))
  owner = 'other'
  await client.invalidateQueries({ queryKey: getSubscriptionGetQueryKey('sub') })
  await waitFor(() => expect(result.current.canSubmit).toBe(false))
})

it('does not lock canSubmit when link contains only seatPurchaseId without subscriptionId or requestId', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { result } = renderHook(() => useInvoiceResponsibility({ seatPurchaseId: 'purchase-only' }), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  })
  await waitFor(() => expect(result.current.ready).toBe(true))
  expect(result.current.canSubmit).toBe(true)
})
