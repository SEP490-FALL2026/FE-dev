import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { LiveReviewFigures } from './components/live-review-figures'
import { ReviewCloseDialog } from './components/review-close-dialog'
import { ReviewSignDialog } from './components/review-sign-dialog'

const server = setupServer()
const periodId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const challengeId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  vi.useRealTimers()
  server.resetHandlers()
})
beforeEach(() => setAppLanguage('en', false))

function mount(children: ReactNode) {
  render(<QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>)
}

it('defaults to the last completed review quarter at the Vietnam date boundary', async () => {
  vi.setSystemTime(new Date('2026-06-30T17:00:00Z'))
  const close = vi.fn()
  const opened = vi.fn()
  server.use(
    http.post('*/api/v1/budget-review-periods', async ({ request }) => {
      close(await request.json())
      return HttpResponse.json({ data: { id: periodId } }, { status: 201 })
    })
  )
  mount(<ReviewCloseDialog onClose={() => {}} onClosed={opened} />)
  fireEvent.click(screen.getByRole('button', { name: 'Close quarter' }))
  await waitFor(() => expect(opened).toHaveBeenCalledWith(periodId))
  expect(close).toHaveBeenCalledExactlyOnceWith({ year: 2026, month: 6 })
})

it('signs using the server statement and keeps the optional note even when explanations are pending', async () => {
  const send = vi.fn()
  const sign = vi.fn()
  const closed = vi.fn()
  server.use(
    http.post('*/api/v1/budget-review-periods/:id/confirmation-challenges', ({ params }) => {
      send(params.id)
      return HttpResponse.json(
        {
          data: {
            challengeId,
            sentTo: 'f***@example.com',
            expiresAt: new Date(Date.now() + 600_000).toISOString(),
            resendAvailableAt: new Date(Date.now() + 60_000).toISOString(),
            statement: { version: 'BR-SIGN-1', text: 'The budget review statement from the server' }
          }
        },
        { status: 201 }
      )
    }),
    http.post('*/api/v1/budget-review-periods/:id/signature', async ({ params, request }) => {
      const body = await request.json()
      sign(params.id, body)
      if (sign.mock.calls.length === 1) {
        return HttpResponse.json(
          { error: { code: 'CONFIRMATION.CODE_INVALID', details: { attemptsLeft: 4 } } },
          { status: 422 }
        )
      }
      return HttpResponse.json({ data: { id: periodId, state: 'SIGNED' } })
    })
  )
  mount(<ReviewSignDialog periodId={periodId} kind='QUARTER' unexplained={2} moreLines={false} onClose={closed} />)
  expect(screen.getByRole('button', { name: 'Sign' })).toBeDisabled()
  fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), { target: { value: '  Follow up next week  ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send code' }))
  const agreement = await screen.findByRole('checkbox', { name: 'The budget review statement from the server' })
  expect(send).toHaveBeenCalledExactlyOnceWith(periodId)
  expect(screen.getByRole('button', { name: /Resend code/ })).toBeDisabled()
  fireEvent.change(screen.getByRole('textbox', { name: /Email code/ }), { target: { value: '012345' } })
  expect(screen.getByRole('button', { name: 'Sign' })).toBeDisabled()
  fireEvent.click(agreement)
  fireEvent.click(screen.getByRole('button', { name: 'Sign' }))
  expect(await screen.findByText(/attempts left: 4/i)).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: /Email code/ })).toHaveValue('')
  fireEvent.change(screen.getByRole('textbox', { name: /Email code/ }), { target: { value: '123456' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign' }))
  await waitFor(() => expect(closed).toHaveBeenCalledOnce())
  expect(sign).toHaveBeenNthCalledWith(1, periodId, {
    challengeId,
    code: '012345',
    statementVersion: 'BR-SIGN-1',
    statementAccepted: true,
    note: 'Follow up next week'
  })
  expect(sign).toHaveBeenNthCalledWith(2, periodId, {
    challengeId,
    code: '123456',
    statementVersion: 'BR-SIGN-1',
    statementAccepted: true,
    note: 'Follow up next week'
  })
})

it('reads live figures for the selected year and displays pace as an already computed percentage', async () => {
  const read = vi.fn()
  const money = { amount: '123', currency: 'VND' }
  server.use(
    http.get('*/api/v1/budget-review-figures', ({ request }) => {
      read(new URL(request.url).searchParams.get('year'))
      return HttpResponse.json({
        data: {
          year: 2027,
          asOfMonth: 6,
          asOf: '2027-07-01',
          currency: 'VND',
          pagination: { page: 1, pageSize: 20, totalPages: 1, totalItems: 1 },
          items: [
            {
              costCenter: { id: periodId, code: 'ENG', name: 'Engineering' },
              base: money,
              reserve: money,
              spent: money,
              committed: money,
              pendingSpend: money,
              remaining: money,
              forecast: money,
              light: 'YELLOW',
              pacePercent: '112.50'
            }
          ]
        }
      })
    })
  )
  mount(<LiveReviewFigures year={2027} />)
  expect(await screen.findByRole('cell', { name: /engineering/i })).toBeInTheDocument()
  expect(screen.getByRole('cell', { name: '112.5%' })).toBeInTheDocument()
  expect(screen.getByText(/figures through month 6\/2027/i)).toBeInTheDocument()
  expect(read).toHaveBeenCalledExactlyOnceWith('2027')
})
