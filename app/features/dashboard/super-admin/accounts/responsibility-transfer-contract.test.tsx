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
