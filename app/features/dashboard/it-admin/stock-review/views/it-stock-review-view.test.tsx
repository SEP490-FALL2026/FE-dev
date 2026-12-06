import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter, useLocation } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StockIdleTaskListResponseDtoDataItemsItem } from '~/shared/api/generated/model/stock-idle-tasks'
import type { StockReviewListResponseDtoDataItemsItem } from '~/shared/api/generated/model/stock-reviews'
import { getStockReviewListQueryKey } from '~/shared/api/generated/operations/stock-reviews/stock-review-list'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { Toaster } from 'sonner'
import { dashboardList, itProfile } from '../../../../../../test/fixtures/dashboard-shell-api'
import { ItStockReviewView } from './it-stock-review-view'

const taskId = '3f6c2a1e-7b4d-4c8e-9a21-000000000101'
const subjectId = '3f6c2a1e-7b4d-4c8e-9a21-000000000102'
const assignee = { employeeId: itProfile.employee.id, employeeCode: 'IT-001', fullName: 'IT Assignee' }
const assignedTask: StockIdleTaskListResponseDtoDataItemsItem = {
  id: taskId,
  subject: { kind: 'SUBSCRIPTION', id: subjectId, applicationName: 'Design Workspace', planName: 'Business' },
  state: 'OPEN',
  month: '2026-10',
  ratioPercent: '16.75',
  assignee,
  dueOn: '2026-11-10',
  overdue: true,
  outcome: null,
  note: null,
  doneAt: null,
  doneBy: null,
  createdAt: '2026-11-03T01:00:00.000Z'
}
const reviewRow: StockReviewListResponseDtoDataItemsItem = {
  subject: assignedTask.subject,
  responsibleItAdmin: assignee,
  vacantSeats: 3,
  vendorMinimumSeats: null,
  vacantDays: 8,
  idleCost: null,
  paid: { amount: '1200000', currency: 'VND' },
  ratioPercent: '15.80',
  exceedsIdleRatio: true,
  labels: null,
  nextAdjustmentOn: '2027-01-15',
  vacatedFrom: [
    { assignmentId: 'closed-right', departmentId: 'design', departmentName: 'Design', endedOn: '2026-11-12' }
  ],
  task: { id: taskId, state: 'OPEN', dueOn: assignedTask.dueOn }
}

const server = setupServer(
  http.get('*/api/v1/me', () => HttpResponse.json({ success: true, data: itProfile })),
  http.get('*/api/v1/stock-idle-tasks', () => HttpResponse.json(dashboardList([assignedTask])))
)

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  vi.setSystemTime(new Date('2026-12-05T03:00:00.000Z'))
  await setAppLanguage('en', false)
})
afterEach(() => {
  vi.useRealTimers()
  server.resetHandlers()
})

function LocationTrace() {
  return <output data-testid='location'>{useLocation().search}</output>
}

function mount(search = '?tab=stock-review&stockView=tasks') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/${search}`]}>
        <ItStockReviewView />
        <LocationTrace />
        <Toaster />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return client
}

function selectOption(label: string, option: string) {
  fireEvent.change(screen.getByRole('combobox', { name: label }), { target: { value: option } })
  fireEvent.click(screen.getByRole('option', { name: option }))
}

async function openDraft(note: string) {
  fireEvent.click(await screen.findByRole('button', { name: 'Record outcome' }))
  selectOption('Outcome', 'Reassign')
  const form = within(screen.getByRole('dialog'))
  const field = form.getByRole('textbox', { name: 'Note' })
  fireEvent.change(field, { target: { value: note } })
  return { field, submit: form.getByRole('button', { name: 'Save outcome' }) }
}

describe('IT Admin stock review', () => {
  it('defaults an unfinished review month to the latest ended month and keeps paging in the URL', async () => {
    const queries: URLSearchParams[] = []
    server.use(
      http.get('*/api/v1/stock-reviews', ({ request }) => {
        const params = new URL(request.url).searchParams
        queries.push(params)
        return HttpResponse.json(dashboardList([], Number(params.get('page')), 20, 41))
      })
    )
    mount('?tab=stock-review&reviewMonth=2026-12&page=2')
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }))
    await waitFor(() => expect(queries.at(-1)?.get('page')).toBe('3'))
    expect(Object.fromEntries(queries[0])).toEqual({ year: '2026', month: '11', page: '2', pageSize: '20' })
    selectOption('Review month', '10-2026')
    await waitFor(() => expect(queries.at(-1)?.get('month')).toBe('10'))
    expect(queries.at(-1)?.get('page')).toBe('1')
    expect(screen.getByTestId('location')).toHaveTextContent('reviewMonth=2026-10')
  })

  it('queries open tasks assigned to me by default and resets paging for each task filter', async () => {
    const queries: URLSearchParams[] = []
    server.use(
      http.get('*/api/v1/stock-idle-tasks', ({ request }) => {
        const params = new URL(request.url).searchParams
        queries.push(params)
        return HttpResponse.json(dashboardList([assignedTask], Number(params.get('page')), 20, 41))
      })
    )
    mount('?tab=stock-review&stockView=tasks&page=2')
    await screen.findByText('Design Workspace')
    expect(Object.fromEntries(queries[0])).toEqual({ state: 'OPEN', mine: 'true', page: '2', pageSize: '20' })
    selectOption('Task status', 'Completed')
    await waitFor(() => expect(queries.at(-1)?.get('state')).toBe('DONE'))
    expect(queries.at(-1)?.get('page')).toBe('1')
    selectOption('Task month', '10-2026')
    await waitFor(() => expect(queries.at(-1)?.get('month')).toBe('2026-10'))
    selectOption('Assignment', 'All assignees')
    await waitFor(() => expect(queries.at(-1)?.get('mine')).toBe('false'))
    expect(screen.getByTestId('location')).toHaveTextContent('taskState=DONE')
    expect(screen.getByTestId('location')).toHaveTextContent('taskMonth=2026-10')
    expect(screen.getByTestId('location')).toHaveTextContent('taskMine=false')
  })

  it('shows the supplied ratio, unavailable idle cost, and department source from the review', async () => {
    server.use(http.get('*/api/v1/stock-reviews', () => HttpResponse.json(dashboardList([reviewRow]))))
    mount('?tab=stock-review')
    const table = await screen.findByRole('table', { name: 'Monthly review' })
    expect(within(table).getByText('15.80%')).toBeInTheDocument()
    expect(within(table).getByText('Above 10% threshold')).toBeInTheDocument()
    expect(within(table).getByText('—')).toBeInTheDocument()
    fireEvent.click(within(table).getByRole('button', { name: 'Review details' }))
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByText('Design')).toBeInTheDocument()
    expect(dialog.getByText('12-11-2026')).toBeInTheDocument()
  })

  it('links subscriptions to Workspaces with the current stock review as the return destination', async () => {
    server.use(http.get('*/api/v1/stock-reviews', () => HttpResponse.json(dashboardList([reviewRow]))))
    const source = '?tab=stock-review&reviewMonth=2026-10&page=2'
    mount(source)
    const link = await screen.findByRole('link', { name: 'Design Workspace' })
    const target = new URL(link.getAttribute('href') ?? '', 'http://localhost')
    expect(target.searchParams.get('tab')).toBe('workspaces')
    expect(target.searchParams.get('subscriptionId')).toBe(subjectId)
    expect(target.searchParams.get('returnTo')).toBe(source)
  })

  it('gives the action to the assigned employee on an open task only', async () => {
    server.use(
      http.get('*/api/v1/stock-idle-tasks', () =>
        HttpResponse.json(
          dashboardList([
            assignedTask,
            {
              ...assignedTask,
              id: 'another-task',
              assignee: { ...assignee, employeeId: 'other-employee', fullName: 'Different Assignee' }
            },
            { ...assignedTask, id: 'done-task', state: 'DONE', overdue: false, outcome: 'REASSIGN' }
          ])
        )
      )
    )
    mount('?tab=stock-review&stockView=tasks&taskMine=false')
    await screen.findByText('Different Assignee')
    expect(screen.getAllByRole('button', { name: 'Record outcome' })).toHaveLength(1)
  })

  it('does not give an assigned Finance employee the IT Admin action', async () => {
    server.use(
      http.get('*/api/v1/me', () => HttpResponse.json({ success: true, data: { ...itProfile, roles: ['FINANCE'] } }))
    )
    const client = mount()
    await screen.findByText('IT Assignee')
    await waitFor(() => expect(client.isFetching()).toBe(0))
    expect(screen.queryByRole('button', { name: 'Record outcome' })).not.toBeInTheDocument()
  })

  it('validates the trimmed note and preserves both fields after a rejected outcome', async () => {
    const posts: unknown[] = []
    server.use(
      http.post('*/api/v1/stock-idle-tasks/:id/outcome', async ({ request }) => {
        posts.push(await request.json())
        return HttpResponse.json(
          { success: false, error: { code: 'VALIDATION_ERROR', details: { issues: [{ path: ['note'] }] } } },
          { status: 422 }
        )
      })
    )
    mount()
    const { field, submit } = await openDraft('   ')
    await act(async () => fireEvent.click(submit))
    expect(posts).toHaveLength(0)
    expect(field).toHaveAttribute('aria-invalid', 'true')
    fireEvent.change(field, { target: { value: '  Assign to design.  ' } })
    fireEvent.click(submit)
    await screen.findByText('Check the note and try again.')
    expect(posts).toEqual([{ outcome: 'REASSIGN', note: 'Assign to design.' }])
    expect(field).toHaveValue('  Assign to design.  ')
    expect(screen.getByRole('combobox', { name: 'Outcome' })).toHaveValue('Reassign')
  })

  it('finds a linked completed task beyond the first page of its month', async () => {
    const queries: string[] = []
    server.use(
      http.get('*/api/v1/stock-idle-tasks', ({ request }) => {
        const params = new URL(request.url).searchParams
        const page = Number(params.get('page'))
        queries.push(params.toString())
        return HttpResponse.json(
          dashboardList(
            page === 1
              ? []
              : [
                  {
                    ...assignedTask,
                    state: 'DONE',
                    overdue: false,
                    outcome: 'REASSIGN',
                    note: 'Already reassigned.'
                  }
                ],
            page,
            100,
            101
          )
        )
      })
    )
    mount(`?tab=stock-review&stockView=tasks&taskMonth=2026-10&stockTask=${taskId}`)
    await screen.findByText('Already reassigned.')
    expect(queries.map((query) => Object.fromEntries(new URLSearchParams(query)))).toEqual([
      { month: '2026-10', mine: 'true', page: '1', pageSize: '100' },
      { month: '2026-10', mine: 'true', page: '2', pageSize: '100' }
    ])
    expect(screen.queryByRole('button', { name: 'Record outcome' })).not.toBeInTheDocument()
  })

  it('checks the saved outcome by reading the task after an uncertain response', async () => {
    let writes = 0
    server.use(
      http.get('*/api/v1/stock-idle-tasks', ({ request }) => {
        const search = new URL(request.url).searchParams
        const doneTask = {
          ...assignedTask,
          state: 'DONE' as const,
          outcome: 'REASSIGN' as const,
          note: 'Saved on the server.'
        }
        return HttpResponse.json(
          dashboardList(writes && !search.has('state') ? [doneTask] : writes ? [] : [assignedTask])
        )
      }),
      http.post('*/api/v1/stock-idle-tasks/:id/outcome', () => {
        writes++
        return HttpResponse.error()
      })
    )
    mount()
    const { field, submit } = await openDraft('Save on the server.')
    fireEvent.click(submit)
    const check = await screen.findByRole('button', { name: 'Check task status' })
    expect(submit).toBeDisabled()
    expect(field).toHaveValue('Save on the server.')
    fireEvent.click(check)
    expect(await screen.findByText('Saved on the server.')).toBeInTheDocument()
    expect(writes).toBe(1)
  })

  it('submits only once while saving and invalidates review and task results after success', async () => {
    let taskReads = 0
    let writes = 0
    let complete: () => void = () => undefined
    const responseGate = new Promise<void>((resolve) => (complete = resolve))
    server.use(
      http.get('*/api/v1/stock-idle-tasks', () => {
        taskReads++
        return HttpResponse.json(dashboardList(writes ? [] : [assignedTask]))
      }),
      http.post('*/api/v1/stock-idle-tasks/:id/outcome', async () => {
        writes++
        await responseGate
        return HttpResponse.json({ success: true, data: { ...assignedTask, state: 'DONE', outcome: 'REASSIGN' } })
      })
    )
    const client = mount()
    const cachedReview = getStockReviewListQueryKey({ year: 2026, month: 10, page: 1, pageSize: 20 })
    client.setQueryData(cachedReview, dashboardList())
    const { submit } = await openDraft('Assign to design.')
    fireEvent.click(submit)
    fireEvent.click(submit)
    try {
      await waitFor(() => expect(writes).toBe(1))
      expect(submit).toBeDisabled()
    } finally {
      complete()
    }
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(writes).toBe(1)
    await waitFor(() => expect(taskReads).toBe(2))
    expect(client.getQueryState(cachedReview)?.isInvalidated).toBe(true)
  })
})
