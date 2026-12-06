import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ReviewSignDialog } from './components/review-sign-dialog'
import { AdjustmentCreateDialog } from './components/adjustment-create-dialog'

const periodId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const challengeId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const fromId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const toId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
const statement = 'Exact statement from Finance API.'
const server = setupServer()

function envelope(data: unknown, status = 200) {
  return HttpResponse.json({ success: true, message: 'TEST', messageText: null, data }, { status })
}

function challenge(version: string) {
  return envelope(
    {
      challengeId,
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      resendAvailableAt: new Date(Date.now() + 60_000).toISOString(),
      sentTo: 'fi***@example.test',
      statement: { version, text: statement }
    },
    201
  )
}

function otpBody(version: string) {
  return { challengeId, code: '012345', statementVersion: version, statementAccepted: true }
}

function mount(component: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}>{component}</QueryClientProvider>)
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(async () => {
  await setAppLanguage('en', false)
})

it('signs a review only with the exact statement and six-digit code from its challenge', async () => {
  const requests: unknown[] = []
  const onClose = vi.fn()
  server.use(
    http.post(`*/api/v1/budget-review-periods/${periodId}/confirmation-challenges`, async ({ request }) => {
      requests.push(await request.text())
      return challenge('BR-SIGN-1')
    }),
    http.post(`*/api/v1/budget-review-periods/${periodId}/signature`, async ({ request }) => {
      requests.push(await request.json())
      return envelope({ id: periodId, state: 'SIGNED' })
    })
  )
  mount(<ReviewSignDialog periodId={periodId} kind='QUARTER' unexplained={0} moreLines={false} onClose={onClose} />)
  fireEvent.change(await screen.findByRole('textbox', { name: 'Note' }), { target: { value: 'Reviewed' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send code' }))
  expect(await screen.findByText(statement)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Sign' })).toBeDisabled()
  fireEvent.change(screen.getByLabelText(/Email code/), { target: { value: '012345' } })
  expect(screen.getByRole('button', { name: 'Sign' })).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox', { name: statement }))
  fireEvent.click(screen.getByRole('button', { name: 'Sign' }))
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(requests).toEqual(['', { note: 'Reviewed', ...otpBody('BR-SIGN-1') }])
})

it('creates only a transfer and sends the same transfer details with the accepted code', async () => {
  const requests: unknown[] = []
  const onClose = vi.fn()
  server.use(
    http.get('*/api/v1/budget-cycles/:year', () => envelope({ status: 'LOCKED' })),
    http.get('*/api/v1/cost-centers', () =>
      envelope({
        items: [
          { id: fromId, code: 'FROM', name: 'Source' },
          { id: toId, code: 'TO', name: 'Destination' }
        ],
        pagination: { page: 1, pageSize: 50, totalPages: 1, totalItems: 2 }
      })
    ),
    http.post('*/api/v1/budget-adjustments/confirmation-challenges', async ({ request }) => {
      requests.push(await request.json())
      return challenge('BT-EXEC-1')
    }),
    http.post('*/api/v1/budget-adjustments', async ({ request }) => {
      requests.push(await request.json())
      return envelope({ state: 'APPROVED' }, 201)
    })
  )
  mount(<AdjustmentCreateDialog initialYear={2026} onClose={onClose} />)
  const year = await screen.findByRole('spinbutton', { name: 'Year' })
  fireEvent.change(year, { target: { value: '2026' } })
  const [from, to] = screen.getAllByRole('combobox')
  fireEvent.click(from)
  fireEvent.click(await screen.findByRole('option', { name: /Source/ }))
  fireEvent.click(to)
  fireEvent.click(await screen.findByRole('option', { name: /Destination/ }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Amount' }), { target: { value: '20000' } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: 'Transfer this budget' } })
  fireEvent.click(screen.getByRole('button', { name: 'Review transfer' }))
  expect(screen.queryByRole('textbox', { name: 'Amount' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Send code' }))
  expect(await screen.findByText(statement)).toBeVisible()
  fireEvent.change(screen.getByLabelText(/Email code/), { target: { value: '012345' } })
  fireEvent.click(screen.getByRole('checkbox', { name: statement }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm transfer' }))
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  const details = {
    year: 2026,
    kind: 'TRANSFER',
    fromCostCenterId: fromId,
    toCostCenterId: toId,
    amount: { amount: '20000' },
    reason: 'Transfer this budget'
  }
  expect(requests).toEqual([details, { ...details, ...otpBody('BT-EXEC-1') }])
})

it('blocks another signature when the result of the previous signature is uncertain', async () => {
  let signatures = 0
  server.use(
    http.post(`*/api/v1/budget-review-periods/${periodId}/confirmation-challenges`, () => challenge('BR-SIGN-1')),
    http.post(`*/api/v1/budget-review-periods/${periodId}/signature`, () => {
      signatures += 1
      return HttpResponse.error()
    })
  )
  mount(<ReviewSignDialog periodId={periodId} kind='QUARTER' unexplained={0} moreLines={false} onClose={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: 'Send code' }))
  expect(await screen.findByText(statement)).toBeVisible()
  fireEvent.change(screen.getByLabelText(/Email code/), { target: { value: '012345' } })
  fireEvent.click(screen.getByRole('checkbox', { name: statement }))
  fireEvent.click(screen.getByRole('button', { name: 'Sign' }))
  expect(await screen.findByRole('button', { name: 'Check the review period first' })).toBeDisabled()
  expect(signatures).toBe(1)
})
