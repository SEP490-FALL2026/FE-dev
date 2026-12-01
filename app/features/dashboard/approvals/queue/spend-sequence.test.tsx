import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ApprovalRequestView } from './views/spend-request-view'
import type { ApprovalTabKey } from '../enums'

const requestId = '83c00000-0000-4000-8000-000000000001'
const nextId = '83c00000-0000-4000-8000-000000000002'
const ticketRef = { id: 'ticket', position: 1, itemCount: 2 }
const mocks = vi.hoisted(() => ({
  label: 'decided',
  refetch: vi.fn(),
  items: [] as { requestId: string; ticketRef: { id: string; position: number; itemCount: number } }[]
}))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('~/shared/api/generated/operations/spend-approvals/spend-approval-get', () => ({
  useSpendApprovalGet: () => ({
    isSuccess: true,
    data: {
      data: { spendApproval: { step: { id: 'step' }, request: { beneficiary: {}, plan: { applicationName: 'App' } } } }
    }
  })
}))
vi.mock('~/shared/api/generated/operations/budget-checks/budget-check-get', () => ({
  useBudgetCheckGet: () => ({
    isSuccess: true,
    data: {
      data: { budgetCheck: { route: 'SPEND_APPROVAL', outcome: 'WITHIN_BASE', primaryCode: null, yearCount: 0 } }
    }
  })
}))
vi.mock('./hooks/use-spend-years', () => ({ useSpendYears: () => ({ isSuccess: true, isComplete: true, years: [] }) }))
vi.mock('./hooks/use-spend-request-kind', () => ({ useSpendRequestKind: () => ({ kind: 'individual' }) }))
vi.mock('./hooks/use-pending-spend-items', async (original) => ({
  ...(await original<typeof import('./hooks/use-pending-spend-items')>()),
  usePendingSpendItems: () => ({ isSuccess: true, data: mocks.items, refetch: mocks.refetch })
}))
vi.mock('../shared/components/approvals-query-state', () => ({
  ApprovalsQueryState: ({ children }: { children: React.ReactNode }) => children
}))
vi.mock('./components/spend-request-facts', () => ({ SpendRequestFacts: () => null }))
vi.mock('./components/spend-budget-panel', () => ({ SpendBudgetPanel: () => null }))
vi.mock('~/entities/request/tickets/request-ticket-context', () => ({ RequestTicketContext: () => null }))
vi.mock('./components/spend-decision-form', () => ({
  SpendDecisionForm: ({ onSingleSuccess }: { onSingleSuccess: () => void }) => (
    <button onClick={onSingleSuccess}>{mocks.label}</button>
  )
}))

beforeEach(() => {
  mocks.items = [{ requestId, ticketRef }]
  mocks.refetch.mockReset()
})

function mount(onSelectTab: (tab: ApprovalTabKey, params?: Record<string, string>) => void, id = requestId) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ApprovalRequestView itemId={id} onSelectTab={onSelectTab} />
    </QueryClientProvider>
  )
}

it('navigates between pending software in the same request without a decision', () => {
  mocks.items = [
    { requestId: nextId, ticketRef: { ...ticketRef, position: 2 } },
    { requestId: 'other', ticketRef: { ...ticketRef, id: 'another-ticket' } },
    { requestId, ticketRef }
  ]
  const onSelectTab = vi.fn()
  const view = mount(onSelectTab)
  expect(screen.getByRole('button', { name: 'previousSoftware' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'nextSoftware' }))
  expect(onSelectTab).toHaveBeenCalledWith('request', { id: nextId })
  expect(mocks.refetch).not.toHaveBeenCalled()
  view.unmount()
  mount(onSelectTab, nextId)
  expect(screen.getByRole('button', { name: 'nextSoftware' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'previousSoftware' }))
  expect(onSelectTab).toHaveBeenLastCalledWith('request', { id: requestId })
})

it('does not show navigation for a single pending software', () => {
  mount(vi.fn())
  expect(screen.queryByRole('navigation', { name: 'softwareNavigation' })).not.toBeInTheDocument()
})

it('opens the next pending software after a successful decision', async () => {
  mocks.refetch.mockResolvedValue({ data: [{ requestId: nextId, ticketRef: { ...ticketRef, position: 2 } }] })
  const onSelectTab = vi.fn()
  mount(onSelectTab)
  fireEvent.click(screen.getByText('decided'))
  await waitFor(() => expect(onSelectTab).toHaveBeenCalledWith('request', { id: nextId }))
})

it('returns to the queue only after the last pending item', async () => {
  mocks.refetch.mockResolvedValue({ data: [] })
  const onSelectTab = vi.fn()
  mount(onSelectTab)
  fireEvent.click(screen.getByText('decided'))
  await waitFor(() => expect(onSelectTab).toHaveBeenCalledWith('queue', undefined))
})

it('does not navigate when refreshing the pending items fails', async () => {
  mocks.refetch.mockResolvedValue({ isError: true })
  const onSelectTab = vi.fn()
  mount(onSelectTab)
  fireEvent.click(screen.getByText('decided'))
  await waitFor(() => expect(mocks.refetch).toHaveBeenCalled())
  expect(onSelectTab).not.toHaveBeenCalled()
})
