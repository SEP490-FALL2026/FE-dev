import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { requestId, pageResponse } from '../../../../../test/fixtures/employee-api'
import { queueItem } from '../../../../../test/fixtures/manager-api'
import { answerChecklist, checklistBody, policyStepHandlers } from '../../../../../test/fixtures/policy'
import { ManagerLiveBatch } from './views/manager-live-batch'

const otherId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const written = vi.fn()
const returnedItem = { ...queueItem, replyNoteRequired: true, budgetOutcome: 'USES_RESERVE', stage: 'NOT_SUBMITTED' }
const server = setupServer(
  ...policyStepHandlers,
  http.get('*/api/v1/spend-queue', () => HttpResponse.json(pageResponse([returnedItem]))),
  http.post('*/api/v1/spend-batches', async ({ request }) => {
    written(await request.json())
    return HttpResponse.json({
      success: true,
      data: {
        batch: { id: 'test-batch' },
        results: [{ requestId, outcome: 'SENT_TO_APPROVER', stopReason: null, reserveConfirmation: 'APPLIED' }]
      }
    })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
beforeEach(async () => {
  written.mockReset()
  await setAppLanguage('en', false)
})
function mount() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[`/?tab=weekly-batch&batchId=${otherId}`]}>
        <ManagerLiveBatch onOpen={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

it('shows one checkbox and an exact total for a complete ticket', async () => {
  server.use(
    http.get('*/api/v1/spend-queue', () =>
      HttpResponse.json(
        pageResponse([
          {
            ...queueItem,
            amount: { amount: '180000', currency: 'VND' },
            ticketRef: { id: otherId, position: 1, itemCount: 2 }
          },
          {
            ...queueItem,
            requestId: otherId,
            plan: { ...queueItem.plan, applicationName: 'Editor' },
            amount: { amount: '100000', currency: 'VND' },
            ticketRef: { id: otherId, position: 2, itemCount: 2 }
          }
        ])
      )
    )
  )
  mount()
  const grouped = await screen.findByRole('checkbox', { name: 'Test Software, Editor' })
  expect(within(grouped.closest('tr')!).getByText(/280,000/)).toBeInTheDocument()
})

it('shows the same server reserve figures in the queue and batch confirmation', async () => {
  server.use(
    http.get('*/api/v1/spend-queue', () =>
      HttpResponse.json(
        pageResponse([
          {
            ...returnedItem,
            reserveDraw: { amount: '1300000', currency: 'VND' },
            reserveDrawCap: { amount: '2000000', currency: 'VND' }
          }
        ])
      )
    )
  )
  mount()
  const item = await screen.findByRole('checkbox', { name: 'Test Software' })
  expect(screen.getByText('Reserve draw cap')).toBeVisible()
  fireEvent.click(item)
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByText('Reserve draw')).toBeVisible()
  expect(dialog.getByText(/1,300,000/)).toBeVisible()
  expect(dialog.getByText(/2,000,000/)).toBeVisible()
  expect(written).not.toHaveBeenCalled()
})

it('keeps reserve figures in a standalone reserve confirmation without changing its payload', async () => {
  server.use(
    http.get('*/api/v1/spend-queue', () =>
      HttpResponse.json(
        pageResponse([
          {
            ...queueItem,
            stage: 'RESERVE_CONFIRMATION',
            reserveDraw: { amount: '0', currency: 'VND' },
            reserveDrawCap: { amount: '2000000', currency: 'VND' }
          }
        ])
      )
    )
  )
  mount()
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm reserve use' }))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByText('0 VND')).toBeVisible()
  expect(dialog.getByText('Reserve draw cap')).toBeVisible()
  expect(written).not.toHaveBeenCalled()
})

it('requires a reply and submits it together with the reserve confirmation and current checklist', async () => {
  mount()
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Test Software' }))
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
  const dialog = await screen.findByRole('dialog')
  await answerChecklist()
  const reply = within(dialog).getByRole('textbox', { name: /Reply to the reviewer/ })
  const reserve = within(dialog).getByRole('textbox', { name: /Reason for using the reserve/ })
  fireEvent.change(reserve, { target: { value: '  Approved project reserve  ' } })
  expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeDisabled()
  fireEvent.change(reply, { target: { value: '  Scope and price clarified  ' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }))
  await waitFor(() =>
    expect(written).toHaveBeenCalledWith({
      requestIds: [requestId],
      replyNotes: [{ requestId, note: 'Scope and price clarified' }],
      reserveConfirmations: [{ requestId, reason: 'Approved project reserve' }],
      checklist: checklistBody('1.6')
    })
  )
})

it('warns about a partial submission and preserves stopped items without rendering item results or IDs', async () => {
  const warning = vi.spyOn(toast, 'warning')
  const success = vi.spyOn(toast, 'success')
  server.use(
    http.get('*/api/v1/spend-queue', () =>
      HttpResponse.json(
        pageResponse([
          { ...queueItem, replyNoteRequired: true, ticketRef: { id: otherId, position: 2, itemCount: 4 } },
          ...(!written.mock.calls.length
            ? [
                {
                  ...queueItem,
                  requestId: otherId,
                  plan: { ...queueItem.plan, applicationName: 'Editor' },
                  ticketRef: { id: otherId, position: 4, itemCount: 4 }
                }
              ]
            : [])
        ])
      )
    ),
    http.post('*/api/v1/spend-batches', async ({ request }) => {
      written(await request.json())
      return HttpResponse.json({
        success: true,
        data: {
          batch: { id: 'test-batch' },
          results: [
            { requestId, outcome: 'STOPPED', stopReason: 'REPLY_NOTE_REQUIRED', reserveConfirmation: 'NOT_GIVEN' },
            { requestId: otherId, outcome: 'SENT_TO_APPROVER', stopReason: null, reserveConfirmation: 'NOT_GIVEN' }
          ]
        }
      })
    })
  )
  mount()
  const groupedItems = await screen.findByRole('checkbox', { name: 'Test Software, Editor' })
  expect(within(groupedItems.closest('tr')!).getByText('Total unavailable')).toBeInTheDocument()
  fireEvent.click(groupedItems)
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Reply to the reviewer/ }), {
    target: { value: 'Updated justification' }
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(warning).toHaveBeenCalled())
  expect(success).not.toHaveBeenCalled()
  expect(screen.getByRole('checkbox', { name: 'Test Software' })).toBeChecked()
  await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Editor' })).not.toBeInTheDocument())
  expect(screen.queryByRole('region', { name: 'Result for each item' })).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Result of the submitted batch' })).not.toBeInTheDocument()
  expect(screen.queryByText(new RegExp(`${requestId}|${otherId}`))).not.toBeInTheDocument()
  expect(written.mock.calls[0][0].replyNotes).toEqual([{ requestId, note: 'Updated justification' }])
})
