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
  secondSource,
  secondSourceId,
  selectTarget,
  server,
  source,
  sourceId,
  state,
  ticketId
} from './plan-switch.test-utils'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  calls.length = 0
  state.held = [source]
  state.previewAllowed = true
})

it('IT ticket item sends its explicitly confirmed sole source to preview and items[].switchFromAssignmentId', async () => {
  const navigate = await openCreate('ticket')
  await selectTarget()
  await discoverSources()
  expect(screen.getByRole('radio', { name: /Current Standard/ })).toBeChecked()
  expect(screen.getByRole('checkbox', { name: /replaces Current Standard/ })).not.toBeChecked()
  await confirmSource()
  fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }))
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('personal-requests', { ticketId }))
  expect(calls).toEqual([
    { path: '/api/v1/access-requests/preview', body: { planId, termMonths: 3 } },
    { path: '/api/v1/access-requests/preview', body: { planId, termMonths: 3, switchFromAssignmentId: sourceId } },
    {
      path: '/api/v1/request-tickets',
      body: {
        items: [{ planId, businessReason: 'Upgrade for design work', termMonths: 3, switchFromAssignmentId: sourceId }]
      }
    }
  ])
})

it('IT ticket item permits selecting a revocation-underway source from multiple choices and sends only that source', async () => {
  state.held = [source, secondSource]
  const navigate = await openCreate('ticket')
  await selectTarget()
  await discoverSources()
  for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked()
  const revoking = screen.getByRole('radio', { name: /Current Business/ })
  expect(revoking).toBeEnabled()
  fireEvent.click(revoking)
  expect(screen.getByRole('checkbox', { name: /replaces Current Business/ })).not.toBeChecked()
  await confirmSource('Current Business')
  fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }))
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('personal-requests', { ticketId }))
  expect(calls.at(-2)).toEqual({
    path: '/api/v1/access-requests/preview',
    body: { planId, termMonths: 3, switchFromAssignmentId: secondSourceId }
  })
  expect(calls.at(-1)).toEqual({
    path: '/api/v1/request-tickets',
    body: {
      items: [
        { planId, businessReason: 'Upgrade for design work', termMonths: 3, switchFromAssignmentId: secondSourceId }
      ]
    }
  })
})

it.each(['SWITCH_SOURCE_BUSY', 'OTHER_PLAN_REQUEST_OPEN'])(
  'IT ticket item preserves its source and uses openRequestId after ITEMS_REFUSED %s',
  async (reason) => {
    const bodies: unknown[] = []
    server.use(
      http.post('*/api/v1/request-tickets', async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json(
          {
            error: {
              code: 'REQUEST_TICKET.ITEMS_REFUSED',
              details: { items: [{ position: 1, reason, openRequestId: blockingRequestId }] }
            }
          },
          { status: 422 }
        )
      })
    )
    const navigate = await openCreate('ticket')
    await selectTarget()
    await discoverSources()
    await confirmSource()
    fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }))
    const open = await screen.findByRole('button', { name: 'Open the request blocking this switch' })
    expect(screen.getByRole('checkbox', { name: /replaces Current Standard/ })).toBeChecked()
    expect(screen.getByLabelText('Reason for this item')).toHaveValue('  Upgrade for design work  ')
    expect(screen.getByLabelText(/^Term of use/)).toHaveValue(3)
    expect(bodies).toEqual([
      {
        items: [{ planId, businessReason: 'Upgrade for design work', termMonths: 3, switchFromAssignmentId: sourceId }]
      }
    ])
    expect(calls).toHaveLength(2)
    fireEvent.click(open)
    expect(navigate).toHaveBeenCalledWith('provisioning', { requestContextId: blockingRequestId })
  }
)

it('IT ticket HOLDS_OTHER_PLAN refusal can be recovered by checking the item and explicitly choosing its replacement source', async () => {
  const bodies: unknown[] = []
  server.use(
    http.post('*/api/v1/request-tickets', async ({ request }) => {
      const body = await request.json()
      bodies.push(body)
      return bodies.length === 1
        ? HttpResponse.json(
            {
              error: {
                code: 'REQUEST_TICKET.ITEMS_REFUSED',
                details: { items: [{ position: 1, reason: 'HOLDS_OTHER_PLAN' }] }
              }
            },
            { status: 422 }
          )
        : HttpResponse.json(
            { data: { ticket: { id: ticketId, department: { id: 'department' }, items: [] } } },
            { status: 201 }
          )
    })
  )
  const navigate = await openCreate('ticket')
  await selectTarget()
  fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }))
  await screen.findByText(
    'If an item cannot be submitted, no items are sent. Review the highlighted items and send again.'
  )
  expect(screen.getByLabelText('Reason for this item')).toHaveValue('  Upgrade for design work  ')
  await discoverSources()
  await confirmSource()
  fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }))
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('personal-requests', { ticketId }))
  expect(bodies).toEqual([
    { items: [{ planId, businessReason: 'Upgrade for design work', termMonths: 3 }] },
    { items: [{ planId, businessReason: 'Upgrade for design work', termMonths: 3, switchFromAssignmentId: sourceId }] }
  ])
})
