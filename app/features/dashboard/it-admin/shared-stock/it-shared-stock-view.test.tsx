import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItSharedStockView } from './it-shared-stock-view'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
const page = (items: unknown[]) =>
  HttpResponse.json({ success: true, data: { items, pagination: { totalItems: items.length, totalPages: 1 } } })
beforeEach(() => server.use(http.get('*/api/v1/stock-summary', () => page([]))))

it('opens a shared seat plan and shows the subscription availability from the API', async () => {
  await setAppLanguage('en', false)
  const openGrants = vi.fn()
  server.use(
    http.get('*/api/v1/plans', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [{ id: 'p1', applicationName: 'Example', name: 'Team', provisioningType: 'K2' }],
          pagination: { totalItems: 1 }
        }
      })
    ),
    http.get('*/api/v1/subscriptions', () =>
      HttpResponse.json({ success: true, data: { items: [{ id: 's1' }], pagination: { totalItems: 1 } } })
    ),
    http.get('*/api/v1/subscriptions/s1', () =>
      HttpResponse.json({
        success: true,
        data: { lines: [{ plan: { id: 'p1' }, seatsToday: 10, assignedToday: 7, freeToday: 3, closedOn: null }] }
      })
    )
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ItSharedStockView onOpenGrants={openGrants} />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'View subscriptions' }))
  expect(await screen.findByText('10')).toBeInTheDocument()
  expect(screen.getByText('7')).toBeInTheDocument()
  expect(screen.getByText('3')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Open grant queue' }))
  expect(openGrants).toHaveBeenCalledOnce()
})

it('lets the responsible IT select a K4 lot and import its keys', async () => {
  await setAppLanguage('en', false)
  const imported = vi.fn()
  server.use(
    http.get('*/api/v1/plans', () =>
      page([{ id: 'p4', applicationId: 'a1', applicationName: 'Editor', name: 'Pro', provisioningType: 'K4' }])
    ),
    http.get('*/api/v1/me', () => HttpResponse.json({ data: { employee: { id: 'it-1' }, roles: ['IT_ADMIN'] } })),
    http.get('*/api/v1/license-lots', () =>
      page([
        {
          id: 'lot-4',
          plan: { name: 'Pro' },
          purchasedOn: '2026-11-29',
          licenseCount: 5,
          assigned: 2,
          free: 3,
          responsibleItAdminEmployeeId: 'it-1'
        }
      ])
    ),
    http.get('*/api/v1/license-lots/lot-4', () =>
      HttpResponse.json({
        data: {
          id: 'lot-4',
          plan: { id: 'p4', name: 'Pro' },
          purchasedOn: '2026-11-29',
          licenseCount: 5,
          assigned: 2,
          free: 3,
          keysInStore: 0,
          grantable: 0,
          unitPrice: { amount: '500000', currency: 'VND' },
          purpose: 'STOCK',
          contract: null,
          responsibleItAdminEmployeeId: 'it-1',
          updatedAt: '2026-12-01T01:00:00Z'
        }
      })
    ),
    http.get('*/api/v1/plans/p4', () => HttpResponse.json({ data: { id: 'p4', applicationId: 'a1' } })),
    http.get('*/api/v1/applications/a1', () => HttpResponse.json({ data: { vendor: { id: 'vendor' } } })),
    http.get('*/api/v1/license-keys', () =>
      HttpResponse.json({ success: true, data: { items: [], pagination: { totalItems: 0 }, summary: {} } })
    ),
    http.post('*/api/v1/license-lots/lot-4/keys', async ({ request }) => {
      imported(await request.json())
      return HttpResponse.json({ success: true, data: { imported: 1, errors: [], summary: { warning: null } } })
    })
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <ItSharedStockView />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'View subscriptions' }))
  const keys = await screen.findByRole('button', { name: 'Import and manage keys' })
  await waitFor(() => expect(keys).toBeEnabled())
  fireEvent.click(keys)
  const input = await screen.findByRole('textbox', { name: 'License keys (one per line)' })
  expect(input).toBeRequired()
  fireEvent.change(input, { target: { value: 'EXAMPLE-KEY' } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Import keys' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Import keys' }))
  await vi.waitFor(() => expect(imported).toHaveBeenCalledWith({ keys: ['EXAMPLE-KEY'] }))
})

it('filters non-stock plans before pagination and retains stock plans from later API pages', async () => {
  await setAppLanguage('en', false)
  server.use(
    http.get('*/api/v1/plans', ({ request }) => {
      const currentPage = Number(new URL(request.url).searchParams.get('page'))
      return HttpResponse.json({
        data: {
          items:
            currentPage === 1
              ? [{ id: 'personal', applicationName: 'Personal-only', name: 'K1', provisioningType: 'K1' }]
              : [{ id: 'team', applicationName: 'Team-only', name: 'K2', provisioningType: 'K2' }],
          pagination: { totalItems: 2, totalPages: 2 }
        }
      })
    })
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ItSharedStockView />
    </QueryClientProvider>
  )
  expect(await screen.findByText(/Team-only/)).toBeInTheDocument()
  expect(screen.queryByText(/Personal-only/)).not.toBeInTheDocument()
})

it('uses the selected open K2 line for counts and for the holder list', async () => {
  await setAppLanguage('en', false)
  const holders = vi.fn()
  server.use(
    http.get('*/api/v1/plans', () =>
      page([{ id: 'p1', applicationName: 'Example', name: 'Selected plan', provisioningType: 'K2' }])
    ),
    http.get('*/api/v1/subscriptions', () => page([{ id: 's1', planName: 'Another plan', lineCount: 2 }])),
    http.get('*/api/v1/subscriptions/s1', () =>
      HttpResponse.json({
        data: {
          lines: [
            { plan: { id: 'p1' }, seatsToday: 5, assignedToday: 3, freeToday: 2, closedOn: null },
            { plan: { id: 'p2' }, seatsToday: 25, assignedToday: 17, freeToday: 8, closedOn: null },
            { plan: { id: 'p1' }, seatsToday: 50, assignedToday: 30, freeToday: 20, closedOn: '2026-10-01' }
          ]
        }
      })
    ),
    http.get('*/api/v1/license-assignments', ({ request }) => {
      holders(new URL(request.url).searchParams)
      return page([])
    })
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ItSharedStockView />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'View subscriptions' }))
  expect(await screen.findByText('5')).toBeInTheDocument()
  expect(screen.queryByText('30')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'View holders' }))
  await waitFor(() => expect(holders).toHaveBeenCalled())
  expect(holders.mock.calls[0][0].get('subscriptionId')).toBe('s1')
  expect(holders.mock.calls[0][0].get('planId')).toBe('p1')
})
