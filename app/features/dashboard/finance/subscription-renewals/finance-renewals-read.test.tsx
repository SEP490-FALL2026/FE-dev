import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { FinanceRenewalHistory } from './components/renewal-history'
import { FinanceRenewalDeadlineEvents } from './components/renewal-deadline-events'
import { SubscriptionAdjustmentPanel } from './components/subscription-adjustment-panel'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
const subscription = {
  id: 'subscription-1',
  applicationName: 'Design app',
  planName: 'Design plan',
  responsibleItAdmin: { fullName: 'Responsible IT' }
}
const line = {
  subscriptionLineId: 'line-1',
  plan: { id: 'plan-1', name: 'Annual plan' },
  seatsToday: 10,
  need: 7,
  target: 8
}
const record = {
  id: 'renewal-1',
  state: 'OUTCOME_RECORDED',
  subscription,
  milestone: { baseDate: '2026-12-01' },
  proposedChoice: 'REDUCE',
  lineCount: 1,
  minimumSeatsTotal: 8,
  shortfall: 1,
  lines: [line],
  period: { startDate: '2026-01-01', endDate: '2026-12-31', seatsInUse: 7 },
  proposal: { note: 'Proposed seat reduction' },
  outcome: 'AS_DECIDED',
  outcomeDetail: {
    kind: 'AS_DECIDED',
    recordedAt: '2026-11-29T08:00:00Z',
    note: 'Vendor confirmed eight seats',
    vendorFollowUpOpen: false,
    realisedSavings: { amount: '9007199254740993', currency: 'VND' }
  }
}
const pagination = { page: 1, pageSize: 10, totalItems: 11, totalPages: 2 }
beforeEach(async () => {
  request.mockReset()
  await setAppLanguage('en', false)
})
afterEach(cleanup)
function mount(node: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {node}
    </QueryClientProvider>
  )
}
it('reads the selected subscription history with server pages and opens the outcome without write controls', async () => {
  request.mockImplementation(async (config) => ({
    data: config.url?.endsWith('/renewal-1') ? { renewal: record } : { items: [record], pagination }
  }))
  mount(<FinanceRenewalHistory subscriptionId='subscription-1' />)
  expect((await screen.findAllByText('Design app · Design plan'))[0]).toBeVisible()
  expect(request.mock.calls[0][0].params).toMatchObject({ subscriptionId: 'subscription-1', page: 1, pageSize: 10 })
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await waitFor(() => expect(request.mock.calls.some(([config]) => config.params?.page === 2)).toBe(true))
  fireEvent.click((await screen.findAllByRole('button', { name: 'View details' }))[0])
  expect(await screen.findByText('Vendor confirmed eight seats')).toBeVisible()
  expect(screen.getByText('Responsible IT')).toBeVisible()
  expect(screen.getByText('Minimum seats across the period')).toBeVisible()
  expect(screen.getByText('Seats short of the minimum')).toBeVisible()
  expect(screen.getAllByText('Annual plan')[0]).toBeVisible()
  expect(screen.queryByRole('button', { name: /approve|propose|record outcome|rank/i })).not.toBeInTheDocument()
  expect(request.mock.calls.every(([config]) => config.method === 'GET')).toBe(true)
})
it('opens the recorded outcome directly from an adjustment, including its minimum and shortfall', async () => {
  request.mockImplementation(async (config) => ({
    data: config.url?.endsWith('/renewal-1')
      ? { renewal: record }
      : {
          adjustment: {
            deadline: '2026-12-01',
            deadlineKind: 'RENEWAL_DATE',
            adjustmentPointOn: '2026-11-01',
            renewalOn: '2027-01-01',
            redAlertOn: null,
            purchasedQuantity: 10,
            vendorMinimumSeats: 8,
            seatsNeeded: { total: 7, heldPastRenewal: 7, pendingContinuations: 0, approvedAwaitingGrant: 0 },
            target: 8,
            suggestedChoice: 'REDUCE',
            commitment: 'ANNUAL',
            activeSeatsToday: 7,
            openRequests: 0,
            lines: [line],
            recordedRenewalId: 'renewal-1',
            minimumSeatsTotal: 8,
            shortfall: 1
          }
        }
  }))
  mount(<SubscriptionAdjustmentPanel subscriptionId='subscription-1' />)
  fireEvent.click(await screen.findByRole('button', { name: 'View recorded outcome' }))
  expect(await screen.findByText('Vendor confirmed eight seats')).toBeVisible()
})
it('filters company-wide deadline events on the server and resets their page', async () => {
  request.mockResolvedValue({
    data: {
      items: [
        {
          id: 'event-1',
          subscription,
          kind: 'EXPIRY_MARKED',
          milestoneDate: '2026-11-01',
          autoRenewAtTime: false,
          recordedOn: '2026-11-02'
        }
      ],
      pagination
    }
  })
  mount(<FinanceRenewalDeadlineEvents />)
  expect((await screen.findAllByText('Design app · Design plan'))[0]).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await waitFor(() => expect(request.mock.calls.some(([config]) => config.params?.page === 2)).toBe(true))
  fireEvent.click(screen.getByRole('combobox', { name: 'Event kind' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Automatic renewal incident' }))
  await waitFor(() =>
    expect(
      request.mock.calls.some(
        ([config]) => config.params?.kind === 'AUTO_RENEWAL_INCIDENT' && config.params?.page === 1
      )
    ).toBe(true)
  )
  expect(request.mock.calls.every(([config]) => !config.params?.subscriptionId)).toBe(true)
})
it('keeps a failed history load distinct from an empty history and allows retry', async () => {
  request.mockRejectedValueOnce({
    isAxiosError: true,
    response: { status: 503, data: { error: { code: 'SERVICE_UNAVAILABLE' } } }
  })
  request.mockResolvedValue({ data: { items: [record], pagination } })
  mount(<FinanceRenewalHistory subscriptionId='subscription-1' />)
  expect(await screen.findByRole('alert')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: /retry|try again/i }))
  expect((await screen.findAllByText('Design app · Design plan'))[0]).toBeVisible()
})
