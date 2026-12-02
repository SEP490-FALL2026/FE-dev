import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ManagerLongTermCommitments } from './components/manager-long-term-commitments'

const costCenterId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const money = (amount: string) => ({ amount, currency: 'VND' })
const commitment = {
  id: costCenterId,
  requestId: costCenterId,
  year: 2026,
  costCenter: { id: costCenterId, code: 'ENG', name: 'Engineering' },
  amount: money('9007199254740993.25'),
  held: money('1000.25'),
  released: money('0'),
  invoiced: money('500'),
  state: 'HELD',
  createdAt: '2026-11-01T00:00:00Z',
  request: {
    id: costCenterId,
    software: { name: 'Department Design' },
    requester: { fullName: 'Department employee', employeeCode: 'E01' }
  }
}
const calls: URL[] = []
const clients: QueryClient[] = []
const server = setupServer(
  http.get('*/api/v1/budget-commitments', ({ request }) => {
    const url = new URL(request.url)
    calls.push(url)
    const page = Number(url.searchParams.get('page'))
    return HttpResponse.json({
      success: true,
      message: 'BUDGET.COMMITMENTS_LISTED',
      messageText: null,
      data: {
        items: [
          {
            ...commitment,
            request: { ...commitment.request, software: { name: page === 2 ? 'Second page' : 'Department Design' } }
          },
          {
            ...commitment,
            id: 'other',
            costCenter: { ...commitment.costCenter, id: 'outside' },
            request: { ...commitment.request, software: { name: 'Other department' } }
          }
        ],
        pagination: { page, pageSize: 20, totalItems: 21, totalPages: 2 }
      }
    })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  calls.length = 0
  await setAppLanguage('en', false)
})
afterEach(() => {
  server.resetHandlers()
  clients.splice(0).forEach((client) => client.clear())
})
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  clients.push(client)
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ManagerLongTermCommitments year={2026} costCenterId={costCenterId} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}
it('requests the backend long-term view for the selected year and department, without exposing another department', async () => {
  mount()
  expect((await screen.findAllByText('Department Design')).length).toBeGreaterThan(0)
  expect(calls[0].searchParams.get('longTerm')).toBe('true')
  expect(calls[0].searchParams.get('year')).toBe('2026')
  expect(calls[0].searchParams.get('costCenterId')).toBe(costCenterId)
  expect(screen.queryByText('Other department')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Release|Approve|Reject/ })).not.toBeInTheDocument()
})
it('paginates on the server while retaining the year, long-term flag and department', async () => {
  mount()
  await screen.findAllByText('Department Design')
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await screen.findAllByText('Second page')
  await waitFor(() => expect(calls.some((url) => url.searchParams.get('page') === '2')).toBe(true))
  expect(
    calls.every(
      (url) => url.searchParams.get('costCenterId') === costCenterId && url.searchParams.get('longTerm') === 'true'
    )
  ).toBe(true)
})
