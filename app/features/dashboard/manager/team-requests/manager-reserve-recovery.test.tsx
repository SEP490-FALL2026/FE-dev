import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { pageResponse } from '../../../../../test/fixtures/employee-api'
import { queueItem } from '../../../../../test/fixtures/manager-api'
import { managerReadHandlers } from '../../../../../test/fixtures/manager-integration'
import { answerChecklist } from '../../../../../test/fixtures/policy'
import { ManagerLiveBatch } from './views/manager-live-batch'

let replyRequired = false
let stillPending = true
const sent = vi.fn()
const server = setupServer(
  http.get('*/api/v1/spend-queue', () =>
    HttpResponse.json(
      pageResponse([
        {
          ...queueItem,
          stage: stillPending ? 'RESERVE_CONFIRMATION' : 'NOT_SUBMITTED',
          budgetOutcome: stillPending ? 'USES_RESERVE' : 'WITHIN_BASE',
          replyNoteRequired: replyRequired,
          readyToSubmit: true
        }
      ])
    )
  ),
  ...managerReadHandlers
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  replyRequired = false
  stillPending = true
  sent.mockReset()
  await setAppLanguage('en', false)
})

async function openConfirmation() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <MemoryRouter>
        <ManagerLiveBatch onOpen={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm reserve use' }))
  await answerChecklist()
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.change(dialog.getByRole('textbox', { name: 'Reason for using the reserve' }), {
    target: { value: 'Approved project needs' }
  })
  return dialog.getByRole('button', { name: 'Confirm reserve use' })
}

it('returns to the refreshed queue when a spending return requires resubmission through a batch', async () => {
  server.use(
    http.post('*/api/v1/access-requests/:id/reserve-confirmation', async ({ request }) => {
      sent(await request.json())
      replyRequired = true
      return HttpResponse.json({ error: { code: 'ACCESS_REQUEST.REPLY_NOTE_REQUIRED' } }, { status: 422 })
    })
  )
  fireEvent.click(await openConfirmation())
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.queryByRole('button', { name: 'Confirm reserve use' })).not.toBeInTheDocument()
  expect(screen.getByText(/reply.*batch|batch.*reply/i)).toBeVisible()
  expect(screen.getByRole('checkbox', { name: 'Test Software' })).toBeEnabled()
  expect(sent).toHaveBeenCalledOnce()
})

it('closes an obsolete confirmation when BE says the request no longer awaits reserve use', async () => {
  server.use(
    http.post('*/api/v1/access-requests/:id/reserve-confirmation', async ({ request }) => {
      sent(await request.json())
      stillPending = false
      return HttpResponse.json({ error: { code: 'SPEND.RESERVE_NOT_PENDING' } }, { status: 409 })
    })
  )
  fireEvent.click(await openConfirmation())
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.queryByRole('button', { name: 'Confirm reserve use' })).not.toBeInTheDocument()
  expect(sent).toHaveBeenCalledOnce()
})

it('keeps the reason and blocks a duplicate write when the network outcome is unknown', async () => {
  server.use(
    http.post('*/api/v1/access-requests/:id/reserve-confirmation', () => {
      sent()
      return HttpResponse.error()
    })
  )
  fireEvent.click(await openConfirmation())
  await waitFor(() => expect(sent).toHaveBeenCalledOnce())
  const dialog = within(screen.getByRole('dialog'))
  await waitFor(() => expect(dialog.getByRole('button', { name: 'Confirm reserve use' })).toBeDisabled())
  expect(dialog.getByRole('textbox', { name: 'Reason for using the reserve' })).toHaveValue('Approved project needs')
  fireEvent.click(dialog.getByRole('button', { name: 'Confirm reserve use' }))
  expect(sent).toHaveBeenCalledOnce()
})
