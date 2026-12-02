import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { getApplicationGetQueryKey } from '~/shared/api/generated/operations/applications/application-get'
import { getApplicationListQueryKey } from '~/shared/api/generated/operations/applications/application-list'
import { ResponsibilityTransfer } from './components/responsibility-transfer'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
})
const page = (items: unknown[]) =>
  HttpResponse.json({
    success: true,
    data: {
      items,
      pagination: { page: 1, pageSize: 20, totalPages: 1, totalItems: items.length }
    }
  })

it('transfers the application using an employee ID and refreshes application caches', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  client.setQueryData(getApplicationGetQueryKey('app-1'), { data: { id: 'app-1' } })
  client.setQueryData(getApplicationListQueryKey(), { data: { items: [] } })
  const close = vi.fn()
  let received: unknown
  server.use(
    http.get('*/api/v1/departments', () => page([{ id: 'dep-1', name: 'Engineering' }])),
    http.get('*/api/v1/departments/:id/software-list', () =>
      page([{ applicationId: 'app-1', applicationName: 'Jira' }])
    ),
    http.get('*/api/v1/it-admins', () =>
      page([{ employeeId: 'employee-it', fullName: 'Taylor', appUserId: 'account-it' }])
    ),
    http.post('*/api/v1/applications/:id/responsibility-transfer', async ({ params, request }) => {
      received = { id: params.id, body: await request.json() }
      return HttpResponse.json({ success: true, data: {} })
    })
  )
  render(
    <QueryClientProvider client={client}>
      <ResponsibilityTransfer onClose={close} />
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('combobox', { name: /^Department using the application/ }))
  fireEvent.click(await screen.findByRole('option', { name: 'Engineering' }))
  fireEvent.click(await screen.findByRole('combobox', { name: /^Application to transfer/ }))
  fireEvent.click(await screen.findByRole('option', { name: 'Jira' }))
  fireEvent.click(screen.getByRole('combobox', { name: /^Receiving administrator/ }))
  fireEvent.click(await screen.findByRole('option', { name: 'Taylor' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save new administrator' }))
  await waitFor(() => expect(received).toEqual({ id: 'app-1', body: { toItAdminEmployeeId: 'employee-it' } }))
  await waitFor(() => expect(close).toHaveBeenCalledOnce())
  expect(client.getQueryState(getApplicationGetQueryKey('app-1'))?.isInvalidated).toBe(true)
  expect(client.getQueryState(getApplicationListQueryKey())?.isInvalidated).toBe(true)
})

it('changes responsible IT Admin for subscriptions, workspaces, and license lots with required reason', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const close = vi.fn()
  const calls: Array<{ url: string; body: unknown }> = []

  server.use(
    http.get('*/api/v1/departments', () => page([])),
    http.get('*/api/v1/it-admins', () =>
      page([{ employeeId: 'employee-it', fullName: 'Taylor', appUserId: 'account-it' }])
    ),
    http.get('*/api/v1/subscriptions', () =>
      page([
        {
          id: 'sub-1',
          applicationName: 'Figma',
          planName: 'Enterprise',
          responsibleItAdmin: { employeeId: 'old-it', fullName: 'Alex' }
        }
      ])
    ),
    http.get('*/api/v1/workspaces', () =>
      page([
        {
          id: 'ws-1',
          name: 'Figma Corp',
          responsibleItAdmin: { employeeId: 'old-it', fullName: 'Alex' }
        }
      ])
    ),
    http.get('*/api/v1/license-lots', () =>
      page([
        {
          id: 'lot-1',
          plan: { id: 'p-1', name: 'Office LTSC' },
          purchasedOn: '2026-06-01'
        }
      ])
    ),
    http.post('*/api/v1/subscriptions/:id/responsible-it-admin', async ({ params, request }) => {
      calls.push({ url: `subscriptions/${params.id}`, body: await request.json() })
      return HttpResponse.json({ success: true, data: {} })
    }),
    http.post('*/api/v1/workspaces/:id/responsible-it-admin', async ({ params, request }) => {
      calls.push({ url: `workspaces/${params.id}`, body: await request.json() })
      return HttpResponse.json({ success: true, data: {} })
    }),
    http.post('*/api/v1/license-lots/:id/responsible-it-admin', async ({ params, request }) => {
      calls.push({ url: `license-lots/${params.id}`, body: await request.json() })
      return HttpResponse.json({ success: true, data: {} })
    })
  )

  render(
    <QueryClientProvider client={client}>
      <ResponsibilityTransfer onClose={close} />
    </QueryClientProvider>
  )

  // Subscriptions tab
  fireEvent.click(screen.getByRole('tab', { name: 'Subscriptions' }))
  fireEvent.click(await screen.findByRole('combobox', { name: /^Subscription/ }))
  fireEvent.click(await screen.findByRole('option', { name: /Figma — Enterprise/ }))
  fireEvent.click(screen.getByRole('combobox', { name: /^Receiving administrator/ }))
  fireEvent.click(await screen.findByRole('option', { name: 'Taylor' }))
  fireEvent.change(screen.getByLabelText(/^Reason for change/), { target: { value: ' Rebalancing IT load ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save new administrator' }))
  await waitFor(() =>
    expect(calls).toContainEqual({
      url: 'subscriptions/sub-1',
      body: { employeeId: 'employee-it', reason: 'Rebalancing IT load' }
    })
  )

  // Workspaces tab
  fireEvent.click(screen.getByRole('tab', { name: 'Workspaces' }))
  fireEvent.click(await screen.findByRole('combobox', { name: /^Workspace/ }))
  fireEvent.click(await screen.findByRole('option', { name: /Figma Corp/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Save new administrator' }))
  await waitFor(() =>
    expect(calls).toContainEqual({
      url: 'workspaces/ws-1',
      body: { employeeId: 'employee-it', reason: 'Rebalancing IT load' }
    })
  )

  // License lots tab
  fireEvent.click(screen.getByRole('tab', { name: 'License lots' }))
  fireEvent.click(await screen.findByRole('combobox', { name: /^License lot/ }))
  fireEvent.click(await screen.findByRole('option', { name: /Office LTSC/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Save new administrator' }))
  await waitFor(() =>
    expect(calls).toContainEqual({
      url: 'license-lots/lot-1',
      body: { employeeId: 'employee-it', reason: 'Rebalancing IT load' }
    })
  )
}, 15000)
