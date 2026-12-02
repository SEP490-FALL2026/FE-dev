import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter, useLocation } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MyRequestsPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/me/myRequestsPageResponseDtoDataItemsItem'
import { setAppLanguage } from '~/shared/i18n/i18n'
import {
  employeeId,
  planId,
  requestId,
  plan,
  person,
  accessRequest,
  pageResponse
} from '../../../../../test/fixtures/employee-api'
import { catalogPlanDetails } from '../../../../../test/fixtures/employee-catalog'
import { EmployeeLiveRequestsView } from './views/employee-live-requests-view'

const item: MyRequestsPageResponseDtoDataItemsItem = {
  ticketRef: null,
  id: requestId,
  type: 'GRANT',
  routing: { mode: 'VIA_HEAD', oneStepReason: null },
  expectedEndDate: null,
  involvement: 'SENT',
  myLine: null,
  branch: 'PAID_IN_CATALOG',
  state: 'PENDING',
  plan,
  softwareName: null,
  beneficiary: person,
  lineCount: 1,
  termMonths: null,
  submittedAt: '2026-11-01T03:00:00Z',
  updatedAt: '2026-11-01T03:00:00Z',
  needStep: { state: 'PENDING', assignee: null, waitingReason: null },
  spend: null,
  outcome: null,
  withdrawal: null,
  canWithdraw: true
}
const draft = {
  id: employeeId,
  kind: 'INDIVIDUAL',
  planId,
  departmentId: employeeId,
  beneficiaryCount: 1,
  createdAt: '2026-11-01T03:00:00Z'
}
const server = setupServer(
  http.get('*/api/v1/me/access-requests', () => HttpResponse.json(pageResponse([item]))),
  http.get('*/api/v1/access-requests/drafts', () => HttpResponse.json(pageResponse([]))),
  http.get('*/api/v1/requestable-plans/:id', () => HttpResponse.json({ success: true, data: catalogPlanDetails }))
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(async () => {
  await setAppLanguage('en', false)
})
function RouteProbe() {
  return <output data-testid='route'>{useLocation().search}</output>
}
function mount(url = '/?tab=my-requests') {
  const navigate = vi.fn()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <EmployeeLiveRequestsView onSelectTab={navigate} />
        <RouteProbe />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return navigate
}
function section(name: string) {
  return within(screen.getByRole('heading', { name, level: 2 }).closest('section')!)
}
async function pickFilter(container: ReturnType<typeof within>, label: string, option: string) {
  fireEvent.focus(container.getByRole('combobox', { name: label }))
  fireEvent.click(await screen.findByRole('option', { name: option }))
}

describe('Employee submitted request list', () => {
  it('shows one shared status for ticket items with the same state', async () => {
    const ref = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', position: 1, itemCount: 2 }
    server.use(
      http.get('*/api/v1/me/access-requests', () =>
        HttpResponse.json(
          pageResponse([
            { ...item, state: 'REJECTED', ticketRef: ref },
            { ...item, id: employeeId, state: 'REJECTED', ticketRef: { ...ref, position: 2 } }
          ])
        )
      )
    )
    mount()
    const list = section('Submitted requests')
    expect(await list.findAllByText('Rejected')).toHaveLength(1)
    expect(list.getAllByText('Sent by me').length).toBeGreaterThan(0)
  })
  it('does not present one item state as the status of a mixed ticket', async () => {
    const ref = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', position: 1, itemCount: 2 }
    server.use(
      http.get('*/api/v1/me/access-requests', () =>
        HttpResponse.json(
          pageResponse([
            { ...item, state: 'REJECTED', ticketRef: ref },
            { ...item, id: employeeId, state: 'PENDING', ticketRef: { ...ref, position: 2 } }
          ])
        )
      )
    )
    mount()
    const list = section('Submitted requests')
    expect(await list.findByText('Different statuses')).toBeInTheDocument()
    expect(list.queryByText('Rejected')).not.toBeInTheDocument()
  })
  it('reads the entire ticket before showing the status when only one item is on the page', async () => {
    const ref = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', position: 1, itemCount: 2 }
    server.use(
      http.get('*/api/v1/me/access-requests', () =>
        HttpResponse.json(pageResponse([{ ...item, state: 'REJECTED', ticketRef: ref }]))
      ),
      http.get('*/api/v1/request-tickets/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ticket: {
              id: ref.id,
              items: [
                { requestId, state: 'REJECTED' },
                { requestId: employeeId, state: 'PENDING' }
              ]
            }
          }
        })
      )
    )
    mount()
    expect(await section('Submitted requests').findByText('Different statuses')).toBeInTheDocument()
  })
  it('does not infer a ticket status if its missing items cannot be loaded', async () => {
    const ref = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', position: 1, itemCount: 2 }
    server.use(
      http.get('*/api/v1/me/access-requests', () =>
        HttpResponse.json(pageResponse([{ ...item, state: 'REJECTED', ticketRef: ref }]))
      ),
      http.get('*/api/v1/request-tickets/:id', () =>
        HttpResponse.json({ error: { code: 'TEMPORARY' } }, { status: 503 })
      )
    )
    mount()
    const list = section('Submitted requests')
    expect(await list.findByText('Status unavailable')).toBeInTheDocument()
    expect(list.queryByText('Rejected')).not.toBeInTheDocument()
  })
  it('shows software from the same ticket in one row and opens its details', async () => {
    const ticketId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    server.use(
      http.get('*/api/v1/me/access-requests', () =>
        HttpResponse.json(
          pageResponse([
            {
              ...item,
              ticketRef: { id: ticketId, position: 1, itemCount: 2 },
              plan: { ...plan, applicationName: 'Alpha' }
            },
            {
              ...item,
              id: employeeId,
              ticketRef: { id: ticketId, position: 2, itemCount: 2 },
              plan: { ...plan, applicationName: 'Beta' }
            }
          ])
        )
      )
    )
    const navigate = mount()
    const list = section('Submitted requests')
    expect(await list.findByText('Alpha, Beta')).toBeInTheDocument()
    fireEvent.click(list.getByRole('button', { name: 'View details' }))
    expect(navigate).toHaveBeenCalledWith('request-detail', { id: requestId })
  })
  it('keeps the current pagination visible and disables navigation while the next page loads', async () => {
    let releaseNextPage = () => {}
    const gate = new Promise<void>((resolve) => {
      releaseNextPage = resolve
    })
    server.use(
      http.get('*/api/v1/me/access-requests', async ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'))
        if (page === 2) await gate
        return HttpResponse.json({
          success: true,
          data: { items: [item], pagination: { page, pageSize: 10, totalItems: 20, totalPages: 2 } }
        })
      })
    )
    mount()
    const list = section('Submitted requests')
    await list.findByText('1–10 of 20 requests')
    fireEvent.click(list.getByRole('button', { name: 'Next' }))
    await waitFor(() =>
      expect(list.getByRole('navigation', { name: 'Pagination' })).toHaveAttribute('aria-busy', 'true')
    )
    expect(list.getByRole('button', { name: 'Next' })).toBeDisabled()
    expect(list.getByText('1–10 of 20 requests')).toBeVisible()
    releaseNextPage()
    expect(await list.findByText('11–20 of 20 requests')).toBeVisible()
  })

  it('shows pagination on one page and disables both boundaries', async () => {
    mount()
    const list = section('Submitted requests')
    expect(await list.findByText('1–1 of 1 requests')).toBeVisible()
    expect(list.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(list.getByRole('button', { name: 'Next' })).toBeDisabled()
    expect(list.getByRole('button', { name: 'Go to page 1' })).toHaveAttribute('aria-current', 'page')
  })

  it('changes the server page size and jumps to a numbered page while preserving filters and draft pagination', async () => {
    const reads: URLSearchParams[] = []
    server.use(
      http.get('*/api/v1/me/access-requests', ({ request }) => {
        const query = new URL(request.url).searchParams
        reads.push(query)
        const page = Number(query.get('page'))
        const pageSize = Number(query.get('pageSize'))
        return HttpResponse.json({
          success: true,
          data: {
            items: [{ ...item, softwareName: `Request page ${page}`, plan: null }],
            pagination: { page, pageSize, totalItems: 101, totalPages: Math.ceil(101 / pageSize) }
          }
        })
      })
    )
    mount('/?tab=my-requests&page=3&pageSize=10&requestState=PENDING&involvement=FOR_ME&draftsPage=2')
    const list = section('Submitted requests')
    await list.findByText('21–30 of 101 requests')
    await pickFilter(list, 'Requests per page', '50 requests / page')
    expect(await list.findByText('1–50 of 101 requests')).toBeVisible()
    expect(reads.at(-1)?.get('page')).toBe('1')
    expect(reads.at(-1)?.get('pageSize')).toBe('50')
    expect(reads.at(-1)?.get('state')).toBe('PENDING')
    expect(reads.at(-1)?.get('involvement')).toBe('FOR_ME')
    expect(screen.getByTestId('route').textContent).toContain('draftsPage=2')
    fireEvent.click(list.getByRole('button', { name: 'Go to page 3' }))
    expect(await list.findByText('101–101 of 101 requests')).toBeVisible()
    expect(list.getByRole('button', { name: 'Next' })).toBeDisabled()
    await pickFilter(list, 'Status', 'Completed')
    await waitFor(() => expect(reads.at(-1)?.get('state')).toBe('COMPLETED'))
    expect(reads.at(-1)?.get('page')).toBe('1')
    expect(reads.at(-1)?.get('pageSize')).toBe('50')
  })

  it('lists submitted requests before drafts, loads actual rows and opens the selected request', async () => {
    const navigate = mount()
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Submitted requests',
      'Drafts'
    ])
    const list = section('Submitted requests')
    expect(await list.findByText('Test Software')).toBeInTheDocument()
    expect(list.getByText('Test Employee')).toBeInTheDocument()
    expect(navigate).not.toHaveBeenCalled()
    fireEvent.click(list.getByRole('button', { name: 'View details' }))
    expect(navigate).toHaveBeenCalledWith('request-detail', { id: requestId })
    expect(list.queryByRole('button', { name: 'Submit draft' })).not.toBeInTheDocument()
  })

  it('paginates from the server and resets to page one when filtering by state, type and processing view', async () => {
    const reads: URLSearchParams[] = []
    server.use(
      http.get('*/api/v1/me/access-requests', ({ request }) => {
        const query = new URL(request.url).searchParams
        reads.push(query)
        const current = Number(query.get('page'))
        return HttpResponse.json({
          ...pageResponse([{ ...item, plan: { ...plan, applicationName: `Server page ${current}` } }], current, 4),
          data: {
            items: [{ ...item, plan: { ...plan, applicationName: `Server page ${current}` } }],
            pagination: { page: current, pageSize: 10, totalItems: 31, totalPages: 4 }
          }
        })
      })
    )
    mount('/?tab=my-requests&page=3&draftsPage=2')
    const list = section('Submitted requests')
    expect(await list.findByText('Server page 3')).toBeInTheDocument()
    expect(list.getByText('31 requests')).toBeInTheDocument()
    fireEvent.click(list.getByRole('button', { name: 'Next' }))
    expect(await list.findByText('Server page 4')).toBeInTheDocument()
    expect(list.getByRole('button', { name: 'Next' })).toBeDisabled()
    await pickFilter(list, 'Status', 'Completed')
    expect(await list.findByText('Server page 1')).toBeInTheDocument()
    await waitFor(() => expect(reads.at(-1)?.get('state')).toBe('COMPLETED'))
    await pickFilter(list, 'Request type', 'Group access')
    await waitFor(() => expect(reads.at(-1)?.get('type')).toBe('GROUP_GRANT'))
    await pickFilter(list, 'Processing', 'Ended')
    await waitFor(() => expect(reads.at(-1)?.get('view')).toBe('ended'))
    expect(reads.at(-1)?.get('state')).toBe('COMPLETED')
    expect(reads.at(-1)?.get('page')).toBe('1')
    expect(reads.every((query) => query.get('pageSize') === '10')).toBe(true)
    expect(screen.getByTestId('route').textContent).toContain('draftsPage=2')
    expect(screen.getByTestId('route').textContent).not.toMatch(/(?:\?|&)page=/)
    fireEvent.click(list.getByRole('button', { name: 'Clear filters' }))
    await waitFor(() => expect(reads.at(-1)?.has('state')).toBe(false))
    expect(reads.at(-1)?.has('type')).toBe(false)
    expect(reads.at(-1)?.has('view')).toBe(false)
  })

  it('keeps sent and draft pagination independent', async () => {
    const sentPages: number[] = []
    const draftPages: number[] = []
    server.use(
      http.get('*/api/v1/me/access-requests', ({ request }) => {
        const current = Number(new URL(request.url).searchParams.get('page'))
        sentPages.push(current)
        return HttpResponse.json(pageResponse([{ ...item, softwareName: `Sent ${current}`, plan: null }], current, 2))
      }),
      http.get('*/api/v1/access-requests/drafts', ({ request }) => {
        const current = Number(new URL(request.url).searchParams.get('page'))
        draftPages.push(current)
        return HttpResponse.json(pageResponse([draft], current, 2))
      })
    )
    mount()
    const sent = section('Submitted requests')
    const drafts = section('Drafts')
    await sent.findByText('Sent 1')
    await drafts.findByRole('button', { name: 'Next' })
    fireEvent.click(sent.getByRole('button', { name: 'Next' }))
    await sent.findByText('Sent 2')
    fireEvent.click(drafts.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(draftPages).toEqual([1, 2]))
    expect(sentPages).toEqual([1, 2])
    expect(screen.getByTestId('route').textContent).toContain('page=2')
    expect(screen.getByTestId('route').textContent).toContain('draftsPage=2')
  })

  it('shows filtered empty results and ignores invalid filter values before calling the API', async () => {
    const read = vi.fn()
    server.use(
      http.get('*/api/v1/me/access-requests', ({ request }) => {
        read(new URL(request.url).searchParams.toString())
        return HttpResponse.json(pageResponse([]))
      })
    )
    mount('/?tab=my-requests&requestState=made-up&requestType=ADMIN&requestView=all&page=-1')
    const list = section('Submitted requests')
    expect(await list.findByText('No requests match these filters')).toBeInTheDocument()
    expect(read).toHaveBeenCalledWith('involvement=ALL&page=1&pageSize=10')
    expect(list.getByRole('table', { name: 'Submitted requests' })).toBeInTheDocument()
    expect(list.getByLabelText('Status')).toHaveValue('All statuses')
    fireEvent.click(list.getByRole('button', { name: 'Clear filters' }))
    expect(await list.findByText('No submitted requests')).toBeInTheDocument()
  })

  it('retries a failed list without showing an error as zero requests', async () => {
    let fail = true
    server.use(
      http.get('*/api/v1/me/access-requests', () =>
        fail ? HttpResponse.json({ success: false }, { status: 503 }) : HttpResponse.json(pageResponse([item]))
      )
    )
    mount()
    const list = section('Submitted requests')
    expect(await list.findByRole('alert')).toBeInTheDocument()
    expect(list.queryByText('0 requests')).not.toBeInTheDocument()
    expect(list.queryByText('No submitted requests')).not.toBeInTheDocument()
    fail = false
    fireEvent.click(list.getByRole('button', { name: 'Try again' }))
    expect(await list.findByText('Test Software')).toBeInTheDocument()
  })

  it('refreshes submitted requests after submitting a draft with the contract body', async () => {
    let sent = false
    const written = vi.fn()
    server.use(
      http.get('*/api/v1/me/access-requests', () => HttpResponse.json(pageResponse(sent ? [item] : []))),
      http.get('*/api/v1/access-requests/drafts', () => HttpResponse.json(pageResponse(sent ? [] : [draft]))),
      http.post('*/api/v1/access-requests/drafts/:id/submission', async ({ request }) => {
        written(await request.json())
        sent = true
        return HttpResponse.json({ success: true, data: { request: accessRequest } }, { status: 201 })
      })
    )
    const navigate = mount()
    await section('Submitted requests').findByText('No submitted requests')
    fireEvent.click(await screen.findByRole('button', { name: 'Submit draft' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }))
    expect(await section('Submitted requests').findByText('Test Software')).toBeInTheDocument()
    expect(written).toHaveBeenCalledWith({})
    expect(written).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('request-detail', { id: requestId }))
  })
})
