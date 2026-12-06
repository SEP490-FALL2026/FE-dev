import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItRequestWithdrawal } from './it-request-withdrawal'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => setAppLanguage('en', false))

function mount() {
  const next = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ItRequestWithdrawal id='returned-id' onWithdrawn={next} />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Withdraw and create a new request' }))
  const submit = within(screen.getByRole('dialog')).getByRole('button', { name: 'Withdraw and create a new request' })
  return { next, submit }
}

it('confirms withdrawal before opening the new request, and submits only once while pending', async () => {
  let writes = 0
  server.use(
    http.post('*/api/v1/access-requests/returned-id/withdraw', async ({ request }) => {
      writes++
      expect(await request.json()).toEqual({})
      await delay(30)
      return HttpResponse.json({ success: true, data: { request: { id: 'returned-id', state: 'WITHDRAWN' } } })
    })
  )
  const { next, submit } = mount()
  expect(writes).toBe(0)
  fireEvent.click(submit)
  fireEvent.click(submit)
  await waitFor(() => expect(next).toHaveBeenCalledOnce())
  expect(writes).toBe(1)
})

it('keeps the recovery dialog locked when the write and subsequent read cannot confirm withdrawal', async () => {
  server.use(
    http.post('*/api/v1/access-requests/returned-id/withdraw', () => HttpResponse.json({ success: true, data: null })),
    http.get('*/api/v1/access-requests/returned-id', () =>
      HttpResponse.json({ data: { request: { state: 'AWAITING_REQUESTER_REVISION' } } })
    )
  )
  const { next, submit } = mount()
  fireEvent.click(submit)
  await screen.findByRole('button', { name: 'Reload request' })
  expect(submit).toBeDisabled()
  expect(next).not.toHaveBeenCalled()
})
