import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { assignmentId, employeeId, planId, requestId, requestPreview } from '../../../../test/fixtures/employee-api'
import { employeeCatalogHandlers } from '../../../../test/fixtures/employee-catalog'
import { TicketForm } from './ticket-form'

const server = setupServer(
  ...employeeCatalogHandlers,
  http.post('*/api/v1/access-requests/preview', async ({ request }) => {
    const body = (await request.json()) as { switchFromAssignmentId?: string }
    return HttpResponse.json({
      success: true,
      data: {
        preview: {
          ...requestPreview,
          otherPlansHeld: [
            {
              assignmentId,
              planId: employeeId,
              planName: 'Old plan',
              provisioningType: 'K2',
              monthlyPrice: null,
              paidThroughOn: null,
              revocationUnderWay: false
            }
          ],
          canSubmit: body.switchFromAssignmentId === assignmentId
        }
      }
    })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => setAppLanguage('en', false))
function mount() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <TicketForm onCreated={vi.fn()} requestTab='request-approval' />
      </MemoryRouter>
    </QueryClientProvider>
  )
}
async function fill() {
  mount()
  fireEvent.focus(screen.getByRole('combobox', { name: 'Software' }))
  fireEvent.click(await screen.findByRole('option', { name: /Test Software/ }))
  fireEvent.focus(screen.getByRole('combobox', { name: 'Software plan' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Standard' }))
  fireEvent.change(screen.getByLabelText(/^Term of use/), { target: { value: '3' } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Reason for this item' }), { target: { value: 'Project use' } })
}
it('includes each confirmed replacement source in the ticket item payload', async () => {
  const sent = vi.fn()
  server.use(
    http.post('*/api/v1/request-tickets', async ({ request }) => {
      sent(await request.json())
      return HttpResponse.json({
        success: true,
        data: { ticket: { id: requestId, department: { id: employeeId }, items: [{ requestId }] } }
      })
    })
  )
  await fill()
  fireEvent.click(screen.getByRole('button', { name: 'Check this item' }))
  expect(screen.getByRole('button', { name: 'Send ticket' })).toBeDisabled()
  await screen.findByLabelText('Plan to replace')
  expect(screen.getByRole('button', { name: 'Send ticket' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm replacement and update preview' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Send ticket' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }))
  await waitFor(() =>
    expect(sent).toHaveBeenCalledExactlyOnceWith({
      items: [{ planId, businessReason: 'Project use', termMonths: 3, switchFromAssignmentId: assignmentId }]
    })
  )
})
it('opens a refused ticket item’s pending request in the correct workspace', async () => {
  server.use(
    http.post('*/api/v1/request-tickets', () =>
      HttpResponse.json(
        {
          error: {
            code: 'REQUEST_TICKET.ITEMS_REFUSED',
            details: { items: [{ position: 1, reason: 'SWITCH_SOURCE_BUSY', openRequestId: requestId }] }
          }
        },
        { status: 422 }
      )
    )
  )
  await fill()
  fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }))
  expect(await screen.findByRole('link', { name: 'Open existing request' })).toHaveAttribute(
    'href',
    `/?tab=request-approval&id=${requestId}`
  )
})
