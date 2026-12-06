import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { accessRequest, employeeId, requestId, planId } from '../../../../../../test/fixtures/employee-api'
import { ProvisioningGrantQueue } from './provisioning-grant-queue'
import { task } from './provisioning-action-dialog.test-utils'

const departmentId = '55555555-5555-4555-8555-555555555555'
const taskId = '66666666-6666-4666-8666-666666666666'
const row = {
  requestId,
  type: 'GRANT',
  lineCount: 1,
  boundaryState: null,
  plan: { planId, applicationName: 'Design app', planName: 'Enterprise' },
  department: { id: departmentId, name: 'Engineering' },
  beneficiary: { employeeId, fullName: 'Alex', workEmail: 'alex@example.test' },
  state: 'WAITING',
  execution: null,
  requester: { employeeId, fullName: 'Alex' },
  expectedEndDate: null,
  stock: { kind: 'SEATS', free: 2, inRevocation: 0 },
  submittedAt: '2026-12-05T00:00:00Z'
}
const server = setupServer(
  http.get('*/api/v1/grant-queue', () =>
    HttpResponse.json({ data: { items: [row], pagination: { totalPages: 1, totalItems: 1 } } })
  ),
  http.get('*/api/v1/subscriptions', () =>
    HttpResponse.json({ data: { items: [], pagination: { totalPages: 1, totalItems: 0 } } })
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

async function openGrant() {
  await setAppLanguage('en', false)
  const onCreated = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ProvisioningGrantQueue context={{ departmentId, employeeId }} onCreated={onCreated} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Start grant' }))
  return onCreated
}

it('blocks grant until the Request detail exposes the previous plan and its manual revocation state', async () => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  server.use(
    http.get('*/api/v1/access-requests/:id', async () => {
      await pending
      return HttpResponse.json({
        data: {
          request: {
            ...accessRequest,
            planSwitch: {
              fromAssignmentId: employeeId,
              fromPlan: { id: planId, name: 'Professional' },
              fromProvisioningType: 'K2',
              fromMonthlyPrice: null,
              fromPaidThroughOn: null,
              outcome: 'NOT_REVOKED',
              revocationTaskId: taskId
            }
          }
        }
      })
    })
  )
  const onCreated = await openGrant()
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  release()
  expect(await screen.findByText('Replaces Professional')).toBeInTheDocument()
  expect(screen.getByText('The previous plan needs manual review before it can be revoked.')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Open previous plan revocation' }))
  expect(onCreated).toHaveBeenCalledWith(taskId)
})

it('keeps grant blocked after a detail load error until an explicit retry succeeds', async () => {
  let failed = true
  server.use(
    http.get('*/api/v1/access-requests/:id', () =>
      failed
        ? HttpResponse.json({ error: { code: 'SERVICE_UNAVAILABLE' } }, { status: 503 })
        : HttpResponse.json({ data: { request: { ...accessRequest, planSwitch: null } } })
    )
  )
  await openGrant()
  const retry = await screen.findByRole('button', { name: 'Try again' })
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  failed = false
  fireEvent.click(retry)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
})

it('keeps grant blocked when the Request detail is outside the caller permission', async () => {
  server.use(
    http.get('*/api/v1/access-requests/:id', () =>
      HttpResponse.json({ error: { code: 'AUTHORIZATION.FORBIDDEN' } }, { status: 403 })
    )
  )
  await openGrant()
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(screen.getByText('You do not have permission for this action.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
})

it('treats an empty detail envelope as unavailable and offers retry without enabling grant', async () => {
  server.use(http.get('*/api/v1/access-requests/:id', () => HttpResponse.json({ data: null })))
  await openGrant()
  expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
})

it('Confirm starts a grant with the request id and omits unchanged account, purchase and subscription fields', async () => {
  const bodies: unknown[] = []
  server.use(
    http.get('*/api/v1/access-requests/:id', () =>
      HttpResponse.json({ data: { request: { ...accessRequest, planSwitch: null } } })
    ),
    http.post('*/api/v1/provisioning-tasks', async ({ request }) => {
      bodies.push(await request.json())
      return HttpResponse.json({ data: { task, warnings: [] } }, { status: 201 })
    })
  )
  const onCreated = await openGrant()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith(taskId))
  expect(bodies).toEqual([{ requestId }])
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('Confirm includes a trimmed account override and selected subscription without adding a purchase while stock remains', async () => {
  const bodies: unknown[] = []
  server.use(
    http.get('*/api/v1/access-requests/:id', () =>
      HttpResponse.json({ data: { request: { ...accessRequest, planSwitch: null } } })
    ),
    http.get('*/api/v1/subscriptions', () =>
      HttpResponse.json({
        data: { items: [{ id: 'subscription-a', planName: 'Alternative subscription' }], pagination: { totalItems: 1 } }
      })
    ),
    http.post('*/api/v1/provisioning-tasks', async ({ request }) => {
      bodies.push(await request.json())
      return HttpResponse.json({ data: { task, warnings: [] } }, { status: 201 })
    })
  )
  const onCreated = await openGrant()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
  fireEvent.change(screen.getByRole('textbox', { name: 'Account email' }), {
    target: { value: '  alternate@example.test  ' }
  })
  fireEvent.click(screen.getByRole('combobox', { name: 'Subscription' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Alternative subscription' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith(taskId))
  expect(bodies).toEqual([{ requestId, subscriptionId: 'subscription-a', accountIdentifier: 'alternate@example.test' }])
})

it('sameSubscription rejection preserves the account and prevents another submit until a different subscription is selected', async () => {
  const bodies: unknown[] = []
  server.use(
    http.get('*/api/v1/access-requests/:id', () =>
      HttpResponse.json({ data: { request: { ...accessRequest, planSwitch: null } } })
    ),
    http.get('*/api/v1/subscriptions', () =>
      HttpResponse.json({
        data: {
          items: [
            { id: 'old-subscription', planName: 'Previous subscription' },
            { id: 'new-subscription', planName: 'Replacement subscription' }
          ],
          pagination: { totalItems: 2 }
        }
      })
    ),
    http.post('*/api/v1/provisioning-tasks', async ({ request }) => {
      bodies.push(await request.json())
      return bodies.length === 1
        ? HttpResponse.json(
            {
              error: {
                code: 'PROVISIONING.SWITCH_SAME_SUBSCRIPTION',
                details: { subscriptionId: 'old-subscription', switchFromAssignmentId: employeeId }
              }
            },
            { status: 409 }
          )
        : HttpResponse.json({ data: { task, warnings: [] } }, { status: 201 })
    })
  )
  const onCreated = await openGrant()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
  fireEvent.change(screen.getByRole('textbox', { name: 'Account email' }), {
    target: { value: 'replacement@example.test' }
  })
  fireEvent.click(screen.getByRole('combobox', { name: 'Subscription' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Previous subscription' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await screen.findByText(
    'Choose a different subscription for this plan change. The previous subscription cannot be reused.'
  )
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled())
  expect(screen.getByRole('textbox', { name: 'Account email' })).toHaveValue('replacement@example.test')
  expect(onCreated).not.toHaveBeenCalled()
  fireEvent.submit(screen.getByRole('dialog').querySelector('form')!)
  expect(bodies).toHaveLength(1)
  fireEvent.click(screen.getByRole('combobox', { name: 'Subscription' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Replacement subscription' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith(taskId))
  expect(bodies).toEqual([
    { requestId, subscriptionId: 'old-subscription', accountIdentifier: 'replacement@example.test' },
    { requestId, subscriptionId: 'new-subscription', accountIdentifier: 'replacement@example.test' }
  ])
})
