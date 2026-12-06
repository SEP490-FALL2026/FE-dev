import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import type { SubscriptionRenewalAdjustmentResponseDtoDataAdjustment } from '~/shared/api/generated/model/subscription-renewals'
import { RenewalProposalDialog } from './components/renewal-proposal-dialog'
import { RenewalOutcomeDialog } from './components/renewal-outcome-dialog'

const state = vi.hoisted(() => ({
  ready: false,
  pending: false,
  request: vi.fn(),
  purpose: vi.fn(),
  adjustment: {} as SubscriptionRenewalAdjustmentResponseDtoDataAdjustment,
  reject: vi.fn(),
  refetch: vi.fn(),
  responsible: true
}))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { resolvedLanguage: 'en' } })
}))
vi.mock('~/shared/config/env', () => ({ env: { API_BASE_URL: '/backend' } }))
vi.mock('../shared/hooks/use-it-evidence-upload', () => ({
  useItEvidenceUpload: (purpose: string) => {
    state.purpose(purpose)
    return { ready: state.ready, pending: state.pending, ids: ['completed-renewal-proof'], reject: state.reject }
  }
}))
vi.mock('../shared/components/it-evidence-upload', () => ({
  ItEvidenceUpload: () => <div data-testid='renewal-proof' />
}))
vi.mock('../shared/hooks/use-it-mutation-feedback', () => ({
  useItMutationFeedback: () => ({ onSuccess: vi.fn(), onError: vi.fn() })
}))
vi.mock('~/features/dashboard/it-admin/shared/hooks/use-it-format', () => ({
  useItFormat: () => ({ formatNumber: String, formatDate: String })
}))
vi.mock('~/shared/api/generated/operations/subscription-renewals/subscription-renewal-adjustment-get', () => ({
  useSubscriptionRenewalAdjustmentGet: () => ({
    data: { data: { adjustment: state.adjustment } },
    isFetching: false,
    isError: false,
    refetch: state.refetch
  }),
  getSubscriptionRenewalAdjustmentGetQueryKey: () => ['adjustment']
}))
vi.mock('~/shared/api/generated/operations/me/me-get', () => ({
  useMeGet: () => ({
    data: { data: { roles: ['IT_ADMIN'], employee: { id: state.responsible ? 'it-admin' : 'other-admin' } } },
    isFetching: false,
    isError: false
  })
}))

const originalAdapter = apiClient.defaults.adapter
beforeEach(() => {
  state.ready = false
  state.pending = false
  state.responsible = true
  state.purpose.mockClear()
  state.request.mockReset()
  state.adjustment = {
    subscriptionId: 'subscription',
    commitment: 'MONTHLY',
    deadlineKind: 'RENEWAL_DATE',
    deadline: '2099-12-01',
    adjustmentPointOn: '2020-01-01',
    renewalOn: '2099-12-01',
    redAlertOn: null,
    purchasedQuantity: 10,
    vendorMinimumSeats: null,
    seatsNeeded: { total: 8, heldPastRenewal: 8, pendingContinuations: 0, approvedAwaitingGrant: 0 },
    target: 8,
    suggestedChoice: 'RENEW',
    canCancel: true,
    activeSeatsToday: 8,
    openRequests: 0,
    responsibleItAdminEmployeeId: 'it-admin',
    callerIsResponsible: true,
    recordedRenewalId: null,
    lines: [],
    minimumSeatsTotal: null,
    shortfall: 0
  }
  state.refetch
    .mockReset()
    .mockImplementation(async () => ({ data: { data: { adjustment: state.adjustment } }, isError: false }))
  apiClient.defaults.adapter = async (config) => {
    state.request(config.method, config.url, JSON.parse(config.data as string))
    return { config, status: 201, statusText: 'Created', headers: {}, data: { data: {} } }
  }
})
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
})
function mount(child: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={client}>{child}</QueryClientProvider>)
}
function proposal() {
  return mount(
    <RenewalProposalDialog
      subscription={{ id: 'subscription', applicationName: 'App', planName: 'Plan' }}
      onClose={vi.fn()}
      onOpenCase={vi.fn()}
    />
  )
}
const renewal: Parameters<typeof RenewalOutcomeDialog>[0]['renewal'] = {
  id: 'renewal',
  state: 'DECIDED',
  subscription: {
    id: 'subscription',
    planId: 'plan',
    planName: 'Plan',
    applicationId: 'application',
    applicationName: 'App',
    provisioningType: 'K2',
    responsibleItAdmin: { employeeId: 'it-admin', employeeCode: 'IT-001', fullName: 'IT Admin' }
  },
  milestone: { basis: 'BY_RENEWAL_DATE', baseDate: '2099-12-01' },
  proposedChoice: 'RENEW',
  proposedQuantity: 8,
  decidedChoice: 'RENEW',
  executionPoint: 'NEXT_RENEWAL',
  outcome: null,
  lateFlagged: false,
  waitingReason: null,
  lineCount: 0,
  proposedAt: '2099-11-01T00:00:00Z',
  period: {
    purchasedQuantity: 8,
    seatsInUse: 0,
    billingCycle: 'MONTHLY',
    startDate: '2099-11-01',
    endDate: null,
    renewalDate: '2099-12-01',
    autoRenew: false,
    allowsMidTermReduction: false
  },
  usage: { status: 'AVAILABLE' },
  proposal: {
    choice: 'RENEW',
    quantity: 8,
    note: null,
    proposedByEmployeeId: 'it-admin',
    proposedAt: '2099-11-01T00:00:00Z',
    seatsNeeded: 8,
    releasedSeatCount: 0
  },
  decision: null,
  lateFlaggedAt: null,
  outcomeDetail: null,
  lines: [],
  minimumSeatsTotal: null,
  shortfall: 0
}
function outcome() {
  return mount(<RenewalOutcomeDialog renewal={renewal} onClose={vi.fn()} />)
}
function chooseOutcome(value: string) {
  fireEvent.click(screen.getByRole('combobox', { name: 'outcome' }))
  fireEvent.click(screen.getByRole('option', { name: `values.${value}` }))
}
function submit() {
  return document.querySelector<HTMLButtonElement>('button[type="submit"]')!
}
async function expectRequest(path: string, body: object) {
  await waitFor(() => expect(state.request).toHaveBeenCalledExactlyOnceWith('post', `/backend/api/v1/${path}`, body))
  expect(state.purpose).toHaveBeenCalledWith('RENEWAL_EVIDENCE')
}

describe('renewal form buttons against PR #157 evidence contract', () => {
  it('propose VENDOR_REFUSED sends completed proof with both optional notes omitted', async () => {
    state.ready = true
    proposal()
    chooseOutcome('VENDOR_REFUSED')
    fireEvent.click(submit())
    await expectRequest('subscription-renewals', {
      subscriptionId: 'subscription',
      choice: 'RENEW',
      outcome: 'VENDOR_REFUSED',
      proposedQuantity: 8,
      evidenceDocumentIds: ['completed-renewal-proof']
    })
    expect(state.refetch).toHaveBeenCalledOnce()
  })
  it.each(['VENDOR_REFUSED', 'DIFFERENT'])(
    'propose %s blocks pending proof and direct form submission',
    async (value) => {
      state.pending = true
      proposal()
      chooseOutcome(value)
      expect(submit()).toBeDisabled()
      await act(async () => {
        fireEvent.submit(submit().closest('form')!)
      })
      expect(state.refetch).not.toHaveBeenCalled()
      expect(state.request).not.toHaveBeenCalled()
    }
  )
  it('propose vendor minimum excess blocks absent proof even with ordinary outcome', async () => {
    state.adjustment.target = 10
    proposal()
    expect(screen.getByTestId('renewal-proof')).toBeInTheDocument()
    expect(submit()).toBeDisabled()
    await act(async () => {
      fireEvent.submit(submit().closest('form')!)
    })
    expect(state.request).not.toHaveBeenCalled()
  })
  it('propose vendor minimum sends line targets, completed proof and next period without optional minimum notes', async () => {
    state.ready = true
    state.adjustment.target = 10
    state.adjustment.shortfall = 2
    state.adjustment.minimumSeatsTotal = 10
    state.adjustment.lines = [
      {
        subscriptionLineId: 'line',
        plan: { id: 'plan', name: 'Plan' },
        seatsToday: 8,
        need: 8,
        target: 10,
        label: null
      }
    ]
    proposal()
    fireEvent.click(screen.getByRole('combobox', { name: 'minimumHolder' }))
    fireEvent.click(screen.getByRole('option', { name: 'Plan' }))
    fireEvent.click(submit())
    await expectRequest('subscription-renewals', {
      subscriptionId: 'subscription',
      choice: 'RENEW',
      outcome: 'AS_DECIDED',
      evidenceDocumentIds: ['completed-renewal-proof'],
      lines: [{ subscriptionLineId: 'line', quantity: 10 }],
      minimumTotalHolderLineId: 'line',
      nextPeriod: {
        lines: [{ subscriptionLineId: 'line', quantity: 10 }],
        billingCycle: 'MONTHLY',
        startDate: '2099-12-01',
        autoRenew: false,
        allowsMidTermReduction: false
      }
    })
  })
  it('propose confirmed cancellation sends closure without proof or notes', async () => {
    proposal()
    fireEvent.click(screen.getByRole('radio', { name: 'values.CANCEL' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'dataExported' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'adminsTransferred' }))
    expect(screen.queryByTestId('renewal-proof')).not.toBeInTheDocument()
    fireEvent.click(submit())
    await expectRequest('subscription-renewals', {
      subscriptionId: 'subscription',
      choice: 'CANCEL',
      outcome: 'AS_DECIDED',
      closure: { dataExported: true, adminsTransferred: true }
    })
  })
  it.each(['VENDOR_REFUSED', 'DIFFERENT'])(
    'record outcome %s sends exact endpoint, proof and no optional note',
    async (value) => {
      state.ready = true
      outcome()
      chooseOutcome(value)
      fireEvent.click(submit())
      await expectRequest('subscription-renewals/renewal/outcome', {
        outcome: value,
        evidenceDocumentIds: ['completed-renewal-proof']
      })
    }
  )
  it.each(['VENDOR_REFUSED', 'DIFFERENT'])(
    'record outcome %s blocks incomplete upload including direct form submit',
    async (value) => {
      state.pending = true
      outcome()
      chooseOutcome(value)
      expect(submit()).toBeDisabled()
      await act(async () => {
        fireEvent.submit(submit().closest('form')!)
      })
      expect(state.request).not.toHaveBeenCalled()
    }
  )
  it('record outcome trims the optional note while preserving proof ids', async () => {
    state.ready = true
    outcome()
    chooseOutcome('VENDOR_REFUSED')
    fireEvent.change(screen.getByLabelText('outcomeNote'), { target: { value: '  Vendor email  ' } })
    fireEvent.click(submit())
    await expectRequest('subscription-renewals/renewal/outcome', {
      outcome: 'VENDOR_REFUSED',
      evidenceDocumentIds: ['completed-renewal-proof'],
      note: 'Vendor email'
    })
  })
  it('record outcome remains blocked for a different responsible IT Admin despite completed proof', async () => {
    state.ready = true
    state.responsible = false
    outcome()
    chooseOutcome('VENDOR_REFUSED')
    expect(submit()).toBeDisabled()
    await act(async () => {
      fireEvent.submit(submit().closest('form')!)
    })
    expect(state.request).not.toHaveBeenCalled()
  })
})
