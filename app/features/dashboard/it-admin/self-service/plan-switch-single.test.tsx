import { fireEvent, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest'
import {
  blockingRequestId,
  calls,
  confirmSource,
  discoverSources,
  openCreate,
  planId,
  requestId,
  secondSource,
  secondSourceId,
  selectTarget,
  server,
  source,
  sourceId,
  state
} from './plan-switch.test-utils'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  calls.length = 0
  state.held = [source]
  state.previewAllowed = true
})

it('IT single request preselects the sole source but requires explicit confirmation and another preview before submitting its id', async () => {
  const navigate = await openCreate()
  await selectTarget()
  await discoverSources()
  expect(screen.getByRole('radio', { name: /Current Standard/ })).toBeChecked()
  const confirmation = screen.getByRole('checkbox', { name: /replaces Current Standard/ })
  expect(confirmation).not.toBeChecked()
  expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled()
  expect(screen.queryByRole('radio', { name: /keep both/i })).not.toBeInTheDocument()
  fireEvent.click(confirmation)
  expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Check this item' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Send request' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }))
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('personal-requests', { personalRequestId: requestId }))
  expect(calls).toEqual([
    { path: '/api/v1/access-requests/preview', body: { planId, termMonths: 3 } },
    { path: '/api/v1/access-requests/preview', body: { planId, termMonths: 3, switchFromAssignmentId: sourceId } },
    {
      path: '/api/v1/access-requests',
      body: { planId, businessReason: 'Upgrade for design work', termMonths: 3, switchFromAssignmentId: sourceId }
    }
  ])
})

it('IT single request offers multiple source choices including an ongoing revocation and rechecks after changing the confirmed source', async () => {
  state.held = [source, secondSource]
  const navigate = await openCreate()
  await selectTarget()
  await discoverSources()
  for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked()
  expect(screen.queryByRole('checkbox', { name: /replaces/ })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: /Current Standard/ }))
  await confirmSource()
  expect(screen.getByRole('button', { name: 'Send request' })).toBeEnabled()
  const revoking = screen.getByRole('radio', { name: /Current Business/ })
  expect(revoking).toBeEnabled()
  expect(
    screen.getByText('This plan already has an open revocation task. Check the replacement eligibility before sending.')
  ).toBeInTheDocument()
  fireEvent.click(revoking)
  expect(screen.getByRole('checkbox', { name: /replaces Current Business/ })).not.toBeChecked()
  expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled()
  await confirmSource('Current Business')
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }))
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('personal-requests', { personalRequestId: requestId }))
  expect(calls).toEqual([
    { path: '/api/v1/access-requests/preview', body: { planId, termMonths: 3 } },
    { path: '/api/v1/access-requests/preview', body: { planId, termMonths: 3, switchFromAssignmentId: sourceId } },
    {
      path: '/api/v1/access-requests/preview',
      body: { planId, termMonths: 3, switchFromAssignmentId: secondSourceId }
    },
    {
      path: '/api/v1/access-requests',
      body: { planId, businessReason: 'Upgrade for design work', termMonths: 3, switchFromAssignmentId: secondSourceId }
    }
  ])
})

it('IT single request clears a confirmed source and its submit eligibility when replacement confirmation is unchecked', async () => {
  await openCreate()
  await selectTarget()
  await discoverSources()
  await confirmSource()
  fireEvent.click(screen.getByRole('checkbox', { name: /replaces Current Standard/ }))
  expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Check this item' }))
  await screen.findByText('Select the plan you currently hold, then check this item again.')
  expect(calls.at(-1)).toEqual({ path: '/api/v1/access-requests/preview', body: { planId, termMonths: 3 } })
  expect(calls.filter((call) => call.path === '/api/v1/access-requests')).toEqual([])
})

it('IT single request keeps send blocked for a selected unavailable source returned as preview 200 with no refusal code', async () => {
  await openCreate()
  await selectTarget()
  await discoverSources()
  state.previewAllowed = false
  fireEvent.click(screen.getByRole('checkbox', { name: /replaces Current Standard/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Check this item' }))
  await screen.findByText(
    'The selected plan cannot be replaced at this time. Check its current access and open requests.'
  )
  expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled()
  expect(screen.getByRole('checkbox', { name: /replaces Current Standard/ })).toBeChecked()
  expect(calls.at(-1)?.body).toEqual({ planId, termMonths: 3, switchFromAssignmentId: sourceId })
  expect(calls.filter((call) => call.path === '/api/v1/access-requests')).toEqual([])
})

it.each(['ACCESS_REQUEST.SWITCH_SOURCE_BUSY', 'ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN'])(
  'IT single request preserves input and opens the blocking request after %s',
  async (code) => {
    const submitted: unknown[] = []
    server.use(
      http.post('*/api/v1/access-requests', async ({ request }) => {
        submitted.push(await request.json())
        return HttpResponse.json(
          { error: { code, details: { requestId: blockingRequestId, reason: 'RENEWAL_OPEN' } } },
          { status: 409 }
        )
      })
    )
    const navigate = await openCreate()
    await selectTarget()
    await discoverSources()
    await confirmSource()
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }))
    const open = await screen.findByRole('button', { name: 'Open the request blocking this switch' })
    expect(screen.getByLabelText('Reason for this item')).toHaveValue('  Upgrade for design work  ')
    expect(screen.getByLabelText(/^Term of use/)).toHaveValue(3)
    expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled()
    expect(submitted).toEqual([
      { planId, businessReason: 'Upgrade for design work', termMonths: 3, switchFromAssignmentId: sourceId }
    ])
    expect(calls).toHaveLength(2)
    fireEvent.click(open)
    expect(navigate).toHaveBeenCalledWith('provisioning', { requestContextId: blockingRequestId })
  }
)

it('IT single request refreshes source choices after SWITCH_SOURCE_INVALID without automatically repeating the rejected write', async () => {
  let submits = 0
  server.use(
    http.post('*/api/v1/access-requests', async ({ request }) => {
      const body = await request.json()
      calls.push({ path: '/api/v1/access-requests', body })
      submits++
      if (submits === 1) {
        state.held = [secondSource]
        return HttpResponse.json(
          { error: { code: 'ACCESS_REQUEST.SWITCH_SOURCE_INVALID', details: { reason: 'NOT_HELD' } } },
          { status: 422 }
        )
      }
      return HttpResponse.json({ data: { request: { id: requestId } } }, { status: 201 })
    })
  )
  const navigate = await openCreate()
  await selectTarget()
  await discoverSources()
  await confirmSource()
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }))
  await screen.findByRole('radio', { name: /Current Business/ })
  expect(submits).toBe(1)
  expect(screen.getByRole('checkbox', { name: /replaces Current Business/ })).not.toBeChecked()
  expect(screen.getByRole('button', { name: 'Send request' })).toBeDisabled()
  expect(screen.getByLabelText('Reason for this item')).toHaveValue('  Upgrade for design work  ')
  await confirmSource('Current Business')
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }))
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('personal-requests', { personalRequestId: requestId }))
  expect(submits).toBe(2)
  expect(calls.filter((call) => call.path === '/api/v1/access-requests').map((call) => call.body)).toEqual([
    { planId, businessReason: 'Upgrade for design work', termMonths: 3, switchFromAssignmentId: sourceId },
    { planId, businessReason: 'Upgrade for design work', termMonths: 3, switchFromAssignmentId: secondSourceId }
  ])
})
