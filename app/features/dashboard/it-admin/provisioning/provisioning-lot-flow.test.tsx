import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type { TaskResponseDtoDataTask } from '~/shared/api/generated/model'
import { ProvisioningActionDialog } from './components/provisioning-action-dialog'

const task = {
  id: 'task',
  kind: 'GRANT',
  status: 'IN_PROGRESS',
  channel: 'MANUAL',
  requestId: 'request',
  subscriptionId: null,
  awaitingItAdmin: false,
  actingItAdmins: [{ id: 'it', fullName: 'IT', bySubstitute: false }],
  plan: { planId: 'plan', provisioningType: 'K4', planName: 'Editor' },
  availableDecisions: []
} as unknown as TaskResponseDtoDataTask
let completions: unknown[] = []
const page = (items: unknown[]) => ({
  data: { items, pagination: { page: 1, pageSize: 20, totalItems: items.length, totalPages: 1 } }
})
const server = setupServer(
  http.get('*/api/v1/me', () => HttpResponse.json({ data: { employee: { id: 'it' }, roles: ['IT_ADMIN'] } })),
  http.get('*/api/v1/provisioning-tasks/task', () => HttpResponse.json({ data: { task } })),
  http.get('*/api/v1/license-lots', () =>
    HttpResponse.json(
      page([
        {
          id: 'reserved',
          plan: { id: 'plan', name: 'Editor' },
          purpose: 'REQUEST',
          requestId: 'other',
          grantable: 0,
          free: 5,
          purchasedOn: '2026-12-01'
        },
        {
          id: 'lot',
          plan: { id: 'plan', name: 'Editor' },
          purpose: 'REQUEST',
          requestId: 'request',
          grantable: 1,
          free: 1,
          purchasedOn: '2026-12-01'
        }
      ])
    )
  ),
  http.get('*/api/v1/license-lots/lot', () =>
    HttpResponse.json({
      data: { id: 'lot', plan: { id: 'plan', name: 'Editor' }, requestId: 'request', purpose: 'REQUEST', grantable: 1 }
    })
  ),
  http.get('*/api/v1/license-lots/reserved', () =>
    HttpResponse.json({ data: { id: 'reserved', requestId: 'other', purpose: 'REQUEST' } })
  ),
  http.get('*/api/v1/license-keys', ({ request }) => {
    const params = new URL(request.url).searchParams
    if (params.get('licenseLotId') !== 'lot' || params.has('subscriptionId')) return HttpResponse.json(page([]))
    return HttpResponse.json(
      page([
        {
          id: 'key',
          licenseLot: { id: 'lot' },
          subscriptionId: 'lot',
          status: 'IN_STORE',
          withdrawnAt: null,
          masked: '****-SAFE'
        }
      ])
    )
  }),
  http.post('*/api/v1/provisioning-tasks/task/complete', async ({ request }) => {
    completions.push(await request.json())
    return HttpResponse.json({ data: null })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  completions = []
  await setAppLanguage('en', false)
})
it('completes an open K4 purchase task from its request lot when the task has no subscription id', async () => {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <ProvisioningActionDialog task={task} action='complete' onClose={() => {}} />
    </QueryClientProvider>
  )
  fireEvent.change(screen.getByLabelText('Evidence'), { target: { value: 'Vendor activation confirmed' } })
  const lot = await screen.findByLabelText('License lot')
  fireEvent.click(lot)
  fireEvent.click(await screen.findByRole('option', { name: 'Editor · lot' }))
  fireEvent.click(await screen.findByRole('combobox', { name: 'Available license key' }))
  fireEvent.click(await screen.findByRole('option', { name: '****-SAFE' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(completions).toEqual([{ evidence: 'Vendor activation confirmed', licenseKeyId: 'key' }]))
})

it('creates a REQUEST lot after the task exists, imports its keys and returns to complete the same task', async () => {
  let created = false,
    imported = false
  let body: unknown
  const lot = {
    id: 'lot',
    plan: { id: 'plan', name: 'Editor' },
    requestId: 'request',
    purpose: 'REQUEST',
    purchasedOn: '2026-12-01',
    licenseCount: 1,
    assigned: 0,
    free: 1,
    keysInStore: 0,
    grantable: 0,
    unitPrice: { amount: '500000', currency: 'VND' },
    responsibleItAdminEmployeeId: 'it',
    updatedAt: '2026-12-01T01:00:00Z',
    contract: null,
    note: null
  }
  server.use(
    http.get('*/api/v1/license-lots', () => HttpResponse.json(page(created ? [lot] : []))),
    http.get('*/api/v1/license-lots/lot', () => HttpResponse.json({ data: lot })),
    http.get('*/api/v1/plans/plan', () =>
      HttpResponse.json({
        data: {
          id: 'plan',
          applicationId: 'app',
          provisioningType: 'K4',
          keyBinding: 'ACCOUNT',
          hasAdminConsole: false
        }
      })
    ),
    http.get('*/api/v1/applications/app', () => HttpResponse.json({ data: { vendor: { id: 'vendor' } } })),
    http.get('*/api/v1/contracts', () => HttpResponse.json(page([]))),
    http.post('*/api/v1/license-lots', async ({ request }) => {
      body = await request.json()
      created = true
      return HttpResponse.json({ data: { id: 'lot' } }, { status: 201 })
    }),
    http.get('*/api/v1/license-keys', () =>
      HttpResponse.json({
        ...page(
          imported
            ? [
                {
                  id: 'key',
                  licenseLot: { id: 'lot' },
                  subscriptionId: 'lot',
                  status: 'IN_STORE',
                  withdrawnAt: null,
                  masked: '****-SAFE'
                }
              ]
            : []
        ),
        success: true
      })
    ),
    http.post('*/api/v1/license-lots/lot/keys', () => {
      imported = true
      return HttpResponse.json({ data: { imported: 1, errors: [], summary: { warning: null } } })
    })
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <ProvisioningActionDialog task={task} action='complete' onClose={() => {}} />
    </QueryClientProvider>
  )
  fireEvent.change(screen.getByLabelText('Evidence'), { target: { value: 'Original evidence kept' } })
  const create = await screen.findByRole('button', { name: 'Record a lot for this request' })
  await waitFor(() => expect(create).toBeEnabled())
  fireEvent.click(create)
  fireEvent.change(await screen.findByLabelText('Purchase date'), { target: { value: '2026-12-01' } })
  fireEvent.change(screen.getByLabelText('Purchased licenses'), { target: { value: '1' } })
  fireEvent.change(screen.getByLabelText('Unit price (VND)'), { target: { value: '500000' } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  const input = await screen.findByLabelText('License keys (one per line)')
  expect(body).toEqual({
    planId: 'plan',
    purpose: 'REQUEST',
    requestId: 'request',
    licenseCount: 1,
    purchasedOn: '2026-12-01',
    unitPrice: { amount: '500000', currency: 'VND' }
  })
  fireEvent.change(input, { target: { value: 'FIXTURE-KEY' } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Import keys' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Import keys' }))
  await screen.findByText('Imported: 1')
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(screen.getByLabelText('Evidence')).toHaveValue('Original evidence kept')
  fireEvent.click(await screen.findByRole('combobox', { name: 'Available license key' }))
  fireEvent.click(await screen.findByRole('option', { name: '****-SAFE' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(completions).toEqual([{ evidence: 'Original evidence kept', licenseKeyId: 'key' }]))
})
