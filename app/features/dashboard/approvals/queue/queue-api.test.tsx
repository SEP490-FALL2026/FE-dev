import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ApprovalQueueView } from './views/spend-queue-view'

const originalAdapter = apiClient.defaults.adapter
const calls: InternalAxiosRequestConfig[] = []
const pagination = { page: 1, pageSize: 20, totalItems: 21, totalPages: 2 }
const item = {
  requestId: '83c00000-0000-4000-8000-000000000001',
  stepId: 'step-1',
  openedAt: '2026-10-28T00:00:00Z',
  dueOn: '2026-10-31',
  slaWorkingDays: 3,
  plan: { planId: 'plan-1', applicationName: 'Live application', planName: 'Team' },
  softwareName: null,
  requester: { employeeId: 'employee-1', employeeCode: 'E01', fullName: 'Test requester' },
  beneficiary: { employeeId: 'employee-2', employeeCode: 'E02', fullName: 'Test beneficiary' },
  lineCount: 1,
  costCenter: { id: 'cc-1', code: 'CC-LIVE' },
  amount: { amount: '9007199254740993.25', currency: 'USD' },
  primaryCode: 'BUDGET_OK',
  samePersonAsSpend: false,
  noIndependentReview: false,
  offPlan: false,
  batchId: null
}
function setup(adapter: AxiosAdapter, onSelectTab = vi.fn(), initialUrl = '/?tab=queue') {
  apiClient.defaults.adapter = adapter
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <MemoryRouter initialEntries={[initialUrl]}>
      <QueryClientProvider client={client}>
        <ApprovalQueueView onSelectTab={onSelectTab} />
      </QueryClientProvider>
    </MemoryRouter>
  )
  return client
}
beforeEach(async () => {
  calls.length = 0
  await setAppLanguage('en', false)
})
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
})

it('renders authoritative queue data, exact money and server pagination', async () => {
  setup(async (config) => {
    calls.push(config)
    return {
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: {
        success: true,
        message: 'SPEND_APPROVAL.LISTED',
        data: { items: [item], pagination: { ...pagination, page: config.params?.page ?? 1 } }
      }
    }
  })
  expect(await screen.findAllByText('Live application')).not.toHaveLength(0)
  expect(screen.getAllByText(/9,007,199,254,740,993.25/)).not.toHaveLength(0)
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
  await waitFor(() => expect(calls.some((config) => config.params?.page === 2)).toBe(true))
  expect(screen.getByPlaceholderText('E.g. Figma, Nguyen Van A or CC-ENG')).toBeInTheDocument()
})

it('shows an empty state without restoring demo queue rows', async () => {
  setup(async (config) => ({
    config,
    status: 200,
    statusText: 'OK',
    headers: {},
    data: { success: true, data: { items: [], pagination: { ...pagination, totalItems: 0, totalPages: 0 } } }
  }))
  expect(await screen.findByText('No request is waiting for your spend decision')).toBeInTheDocument()
  expect(screen.queryByText('REQ-2026-089')).not.toBeInTheDocument()
})

it('shows a recoverable network error without demo fallback', async () => {
  setup(async (config) => {
    throw new AxiosError('offline', 'ERR_NETWORK', config)
  })
  expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument()
  expect(screen.queryByText('REQ-2026-089')).not.toBeInTheDocument()
})

it('keeps the queue compact and opens the request detail', async () => {
  const batchId = '81000000-0000-4000-8000-000000000001'
  const onSelectTab = vi.fn()
  setup(
    async (config) => ({
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: { success: true, data: { items: [{ ...item, batchId }], pagination } }
    }),
    onSelectTab
  )
  expect(await screen.findAllByText('Live application')).not.toHaveLength(0)
  expect(screen.getAllByText('CC-LIVE')).not.toHaveLength(0)
  expect(screen.queryByRole('columnheader', { name: 'Submission ID' })).not.toBeInTheDocument()
  expect(screen.queryByRole('columnheader', { name: 'Opened' })).not.toBeInTheDocument()
  expect(screen.queryByText('Open by ID')).not.toBeInTheDocument()
  fireEvent.click(screen.getAllByRole('button', { name: 'View details' })[0])
  expect(onSelectTab).toHaveBeenCalledWith('batch', { id: batchId })
})

it('groups one-step items from a ticket and opens the first request', async () => {
  const ticketId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const onSelectTab = vi.fn()
  const entries = [
    { ...item, ticketRef: { id: ticketId, position: 1, itemCount: 2 }, routing: { mode: 'ONE_STEP' } },
    {
      ...item,
      requestId: 'another-request',
      stepId: 'step-2',
      ticketRef: { id: ticketId, position: 2, itemCount: 2 },
      routing: { mode: 'ONE_STEP' },
      plan: { ...item.plan, applicationName: 'Second app' }
    }
  ]
  setup(
    async (config) => ({
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: { success: true, data: { items: entries, pagination: { ...pagination, totalItems: 2, totalPages: 1 } } }
    }),
    onSelectTab
  )
  expect((await screen.findAllByText('Live application, Second app')).length).toBeGreaterThan(0)
  expect(screen.getAllByText(/18,014,398,509,481,986\.50/)).toHaveLength(2)
  expect(screen.getAllByText('Within budget')).toHaveLength(2)
  fireEvent.click(screen.getAllByRole('button', { name: 'View details' })[0])
  expect(onSelectTab).toHaveBeenCalledWith('queue', { ticketId })
})

it('does not invent a total or a common budget status for incomplete or different ticket items', async () => {
  const ticketId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const entries = [
    { ...item, ticketRef: { id: ticketId, position: 1, itemCount: 3 }, routing: { mode: 'ONE_STEP' } },
    {
      ...item,
      requestId: 'another-request',
      stepId: 'step-2',
      ticketRef: { id: ticketId, position: 2, itemCount: 3 },
      routing: { mode: 'ONE_STEP' },
      primaryCode: 'BUDGET_NOT_OK'
    }
  ]
  setup(async (config) => ({
    config,
    status: 200,
    statusText: 'OK',
    headers: {},
    data: { success: true, data: { items: entries, pagination } }
  }))
  expect(await screen.findAllByText('Total unavailable')).toHaveLength(2)
  expect(screen.getAllByText('Different statuses')).toHaveLength(2)
})

it.each([
  {
    language: 'en',
    title: 'Spend approval queue',
    previousDescription: 'Review and decide each request waiting for spend approval.',
    filterHint: 'This filter applies to the current page. Use pagination to see other requests.'
  },
  {
    language: 'vi',
    title: 'Hàng chờ duyệt chi',
    previousDescription: 'Xem xét và quyết định chi cho từng yêu cầu đang chờ duyệt.',
    filterHint: 'Chỉ lọc trên trang này. Chuyển trang để xem yêu cầu khác.'
  }
] as const)(
  'keeps only the request queue in $language, including old queue links',
  async ({ language, title, previousDescription, filterHint }) => {
    await setAppLanguage(language, false)
    setup(
      async (config) => {
        calls.push(config)
        return {
          config,
          status: 200,
          statusText: 'OK',
          headers: {},
          data: { success: true, data: { items: [item], pagination } }
        }
      },
      vi.fn(),
      '/?tab=queue&list=need'
    )
    expect((await screen.findAllByText('Live application')).length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    expect(screen.queryByText(previousDescription)).not.toBeInTheDocument()
    expect(screen.getByText(filterHint)).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.queryByText(/^(By batch|Theo đợt|By request|Theo yêu cầu)$/)).not.toBeInTheDocument()
    expect(calls.length).toBeGreaterThan(0)
    expect(calls.every((config) => config.url?.endsWith('/spend-approvals'))).toBe(true)
  }
)
