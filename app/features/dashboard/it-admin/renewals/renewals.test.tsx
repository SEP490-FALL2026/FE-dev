import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { RenewalProposalDialog } from './components/renewal-proposal-dialog'
import { RenewalOutcomeDialog } from './components/renewal-outcome-dialog'
import type { SubscriptionRenewalResponseDtoDataRenewal } from '~/shared/api/generated/model/subscription-renewals'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(async () => {
  await setAppLanguage('en', false)
})
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
function mount(child: React.ReactNode) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      {child}
    </QueryClientProvider>
  )
}
const adjustment = {
  subscriptionId: 'sub-1',
  commitment: 'MONTHLY',
  deadlineKind: 'RENEWAL_DATE',
  deadline: '2030-01-01',
  adjustmentPointOn: '2020-01-01',
  renewalOn: '2030-01-01',
  redAlertOn: null,
  purchasedQuantity: 3,
  vendorMinimumSeats: null,
  seatsNeeded: { total: 3, heldPastRenewal: 3, pendingContinuations: 0, approvedAwaitingGrant: 0 },
  target: 3,
  suggestedChoice: 'RENEW',
  canCancel: false,
  activeSeatsToday: 3,
  openRequests: 0,
  responsibleItAdminEmployeeId: 'it-1',
  callerIsResponsible: true,
  recordedRenewalId: null,
  minimumSeatsTotal: null,
  shortfall: 0,
  lines: [
    {
      subscriptionLineId: 'line-a',
      plan: { id: 'plan-a', name: 'Plan A' },
      seatsToday: 2,
      need: 2,
      target: 2,
      label: null
    },
    {
      subscriptionLineId: 'line-b',
      plan: { id: 'plan-b', name: 'Plan B' },
      seatsToday: 1,
      need: 1,
      target: 1,
      label: null
    }
  ]
}
const proposal = () => (
  <RenewalProposalDialog
    subscription={{ id: 'sub-1', applicationName: 'Workspace', planName: 'Team' }}
    onClose={vi.fn()}
    onOpenCase={vi.fn()}
  />
)
it('records the per-line quantities and next period without the retired parent seat or price fields', async () => {
  let body: Record<string, unknown> | undefined
  server.use(
    http.get('*/api/v1/subscription-renewals/adjustment', () => HttpResponse.json({ data: { adjustment } })),
    http.post('*/api/v1/subscription-renewals', async ({ request }) => {
      body = (await request.json()) as Record<string, unknown>
      return HttpResponse.json({ data: null })
    })
  )
  mount(proposal())
  const submit = await screen.findByRole('button', { name: 'Record outcome' })
  await waitFor(() => expect(submit).toBeEnabled())
  fireEvent.click(submit)
  await waitFor(() => expect(body).toBeDefined())
  const lines = [
    { subscriptionLineId: 'line-a', quantity: 2 },
    { subscriptionLineId: 'line-b', quantity: 1 }
  ]
  expect(body).toMatchObject({
    subscriptionId: 'sub-1',
    choice: 'RENEW',
    outcome: 'AS_DECIDED',
    lines,
    nextPeriod: { lines, billingCycle: 'MONTHLY', startDate: '2030-01-01' }
  })
  expect(body).not.toHaveProperty('proposedQuantity')
  expect(body?.nextPeriod).not.toHaveProperty('purchasedQuantity')
  expect(body?.nextPeriod).not.toHaveProperty('unitPrice')
})
it('prevents recording by an IT Admin who is not responsible', async () => {
  server.use(
    http.get('*/api/v1/subscription-renewals/adjustment', () =>
      HttpResponse.json({ data: { adjustment: { ...adjustment, callerIsResponsible: false } } })
    )
  )
  mount(proposal())
  await screen.findByText('Plan A')
  expect(screen.getByRole('button', { name: 'Record outcome' })).toBeDisabled()
})
it('preserves the draft when refreshed requirements differ before writing', async () => {
  let reads = 0,
    writes = 0
  server.use(
    http.get('*/api/v1/subscription-renewals/adjustment', () =>
      HttpResponse.json({ data: { adjustment: ++reads === 1 ? adjustment : { ...adjustment, target: 4 } } })
    ),
    http.post('*/api/v1/subscription-renewals', () => {
      writes++
      return HttpResponse.json({ data: null })
    })
  )
  mount(proposal())
  const submit = await screen.findByRole('button', { name: 'Record outcome' })
  await waitFor(() => expect(submit).toBeEnabled())
  fireEvent.click(submit)
  await waitFor(() => expect(reads).toBe(2))
  expect(writes).toBe(0)
})
it('allows only the current responsible IT Admin to record a legacy decided outcome', async () => {
  server.use(http.get('*/api/v1/me', () => HttpResponse.json({ data: { employee: { id: 'other' } } })))
  const renewal = {
    id: 'renewal-1',
    state: 'DECIDED',
    decidedChoice: 'CANCEL',
    subscription: { responsibleItAdmin: { employeeId: 'it-1' } },
    period: { seatsInUse: 0 },
    lines: []
  } as unknown as SubscriptionRenewalResponseDtoDataRenewal
  mount(<RenewalOutcomeDialog renewal={renewal} onClose={vi.fn()} />)
  expect(screen.getByRole('button', { name: 'Record outcome' })).toBeDisabled()
})

it('requires the holder line and vendor evidence for a workspace minimum shortfall', async () => {
  let body: Record<string, unknown> | undefined
  const minimum = { ...adjustment, minimumSeatsTotal: 5, shortfall: 2, target: 5 }
  server.use(
    http.get('*/api/v1/subscription-renewals/adjustment', () => HttpResponse.json({ data: { adjustment: minimum } })),
    http.post('*/api/v1/subscription-renewals', async ({ request }) => {
      body = (await request.json()) as Record<string, unknown>
      return HttpResponse.json({ data: null })
    })
  )
  mount(proposal())
  const holder = await screen.findByRole('combobox', { name: /Line holding 2 seats/ })
  const submit = screen.getByRole('button', { name: 'Record outcome' })
  expect(submit).toBeDisabled()
  fireEvent.click(holder)
  fireEvent.click(screen.getByRole('option', { name: 'Plan B' }))
  fireEvent.change(screen.getByRole('textbox', { name: /Adjustment note/ }), {
    target: { value: 'Vendor requires five seats across the workspace' }
  })
  await waitFor(() => expect(submit).toBeEnabled())
  fireEvent.click(submit)
  await waitFor(() =>
    expect(body).toMatchObject({
      minimumTotalHolderLineId: 'line-b',
      minimumTotalNote: 'Vendor requires five seats across the workspace'
    })
  )
})
