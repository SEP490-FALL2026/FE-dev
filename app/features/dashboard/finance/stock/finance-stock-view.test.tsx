import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { FinanceScreen } from '../finance-screen'

const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const subject = { id, kind: 'SUBSCRIPTION', applicationName: 'Figma', planName: 'Professional' }
const actor = { employeeId: id, employeeCode: 'NV-IT01', fullName: 'IT Owner' }
const task = {
  id,
  subject,
  month: '2026-11',
  ratioPercent: '12.50',
  assignee: actor,
  dueOn: '2026-12-22',
  overdue: false,
  state: 'DONE',
  outcome: 'REASSIGN',
  note: 'Reassign the available seats.',
  doneBy: actor,
  doneAt: '2026-12-03T03:00:00Z',
  createdAt: '2026-12-02T03:00:00Z'
}
const list = (items: unknown[], page = 1, totalPages = 1) =>
  HttpResponse.json({
    success: true,
    data: { items, pagination: { page, pageSize: 20, totalItems: items.length, totalPages } }
  })
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
beforeEach(() => setAppLanguage('en', false))
afterEach(() => {
  vi.useRealTimers()
  server.resetHandlers()
})

function mount(initialId?: string) {
  function Screen() {
    const [itemId, setItemId] = useState(initialId)
    return <FinanceScreen tab='stock-review' itemId={itemId} onSelectTab={(_tab, params) => setItemId(params?.id)} />
  }
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Screen />
      </QueryClientProvider>
    </MemoryRouter>
  )
}

it('defaults to the last completed Vietnam month, keeps API order, and displays unavailable costs as a dash', async () => {
  vi.setSystemTime(new Date('2026-12-31T17:00:00Z'))
  const read = vi.fn()
  server.use(
    http.get('*/api/v1/stock-reviews', ({ request }) => {
      read(Object.fromEntries(new URL(request.url).searchParams))
      return list([
        {
          subject,
          responsibleItAdmin: actor,
          vacantSeats: 2,
          vendorMinimumSeats: null,
          vacantDays: 12,
          idleCost: null,
          paid: null,
          ratioPercent: '12.50',
          exceedsIdleRatio: true,
          labels: null,
          nextAdjustmentOn: null,
          vacatedFrom: [{ assignmentId: id, departmentId: id, departmentName: 'Design', endedOn: '2026-12-19' }],
          task: null
        }
      ])
    })
  )
  mount()
  const table = within(await screen.findByRole('table'))
  expect(table.getByText('Over 10%')).toBeVisible()
  expect(table.getByText('12.5%')).toBeVisible()
  expect(table.getByText('—')).toBeVisible()
  expect(read).toHaveBeenCalledExactlyOnceWith({ year: '2026', month: '12', page: '1', pageSize: '20' })
  const month = screen.getByLabelText('Review month')
  expect(month).toHaveAttribute('max', '2026-12')
  fireEvent.change(month, { target: { value: '2027-01' } })
  expect(screen.getByText('Choose a month that has already ended.')).toBeVisible()
  expect(read).toHaveBeenCalledTimes(1)
  fireEvent.change(month, { target: { value: '2026-12' } })
  fireEvent.click(within(await screen.findByRole('table')).getByRole('button', { name: 'View details' }))
  expect(await screen.findByRole('cell', { name: 'Design' })).toBeVisible()
})

it('opens a completed stock task by its exact id from another page and shows its recorded outcome', async () => {
  const read = vi.fn()
  server.use(
    http.get('*/api/v1/stock-idle-tasks', ({ request }) => {
      const params = new URL(request.url).searchParams
      read(params.get('page'))
      return params.get('page') === '1' ? list([], 1, 2) : list([task], 2, 2)
    })
  )
  mount(`task:${id}`)
  expect(await screen.findByText('Reassign the available seats.')).toBeVisible()
  expect(screen.getByText('Reassign')).toBeVisible()
  expect(screen.queryByRole('button', { name: /record outcome/i })).not.toBeInTheDocument()
  await waitFor(() => expect(read.mock.calls).toEqual([['1'], ['2']]))
})

it('lists open and recorded tasks by status without restricting them to the Finance user', async () => {
  const read = vi.fn()
  server.use(
    http.get('*/api/v1/stock-idle-tasks', ({ request }) => {
      const params = new URL(request.url).searchParams
      read(Object.fromEntries(params))
      return params.get('state') === 'OPEN'
        ? list([{ ...task, state: 'OPEN', overdue: true, outcome: null }])
        : list([task])
    })
  )
  mount('tasks')
  expect(await within(await screen.findByRole('table')).findByText('Overdue')).toBeVisible()
  expect(read).toHaveBeenCalledWith({ state: 'OPEN', page: '1', pageSize: '20' })
  fireEvent.click(screen.getByRole('button', { name: 'Outcome recorded' }))
  expect(await within(await screen.findByRole('table')).findByText('Reassign')).toBeVisible()
  expect(read).toHaveBeenCalledWith({ state: 'DONE', page: '1', pageSize: '20' })
})
