import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { PoolCostBreakdown } from '~/entities/budget/components/pool-cost-breakdown'
import { FinanceCommitmentsView } from './commitments/views/finance-commitments-view'
import { FinanceCommitmentDetailView } from './commitments/views/finance-commitment-detail-view'
import { FinanceCommitmentReleaseView } from './commitments/views/finance-commitment-release-view'
import { CostCenterCommitments } from './cost-centers/components/cost-center-commitments'
import { CatalogContracts } from './catalog/components/catalog-contracts'
import { CycleBaseline } from './budget-cycles/components/cycle-baseline'
import { purchaseErrorKey } from './purchase-invoices/hooks/use-purchases-feedback'
import { DiscrepancyDetail } from './reconciliation/components/discrepancy-detail'
import { RequestMonitorDetail } from './request-monitor/components/request-monitor-detail'

const vnd = (amount: string) => ({ amount, currency: 'VND' })

function reply(config: InternalAxiosRequestConfig, data: unknown) {
  return {
    config,
    status: 200,
    statusText: 'OK',
    headers: new AxiosHeaders(),
    data: { success: true, message: 'OK', data }
  }
}

function renderWithQuery(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </MemoryRouter>
  )
}

const baseCommitment = {
  id: 'commit-1',
  requestId: 'req-1',
  costCenter: { id: 'cc-1', code: 'CC-ENG', name: 'Engineering' },
  year: 2026,
  amount: vnd('1000000'),
  released: vnd('0'),
  held: vnd('1000000'),
  state: 'HELD',
  flags: ['APPROVED_DESPITE_CROSS_CHECK'],
  request: {
    id: 'req-1',
    software: { id: 'app-1', name: 'Figma' },
    plan: { id: 'plan-1', name: 'Pro' },
    requester: { id: 'emp-1', fullName: 'Alice Nguyen', employeeCode: 'EMP-01' },
    beneficiaryCount: 1,
    spendApprovedAt: '2026-06-01T00:00:00Z'
  },
  invoiced: vnd('0'),
  invoiceCount: 0,
  hasDiscrepancy: false,
  attached: true,
  attachedAt: '2026-06-01T00:00:00Z',
  unattachedReason: null,
  createdAt: '2026-06-01T00:00:00Z'
}

const cleanCommitment = {
  ...baseCommitment,
  id: 'commit-2',
  requestId: 'req-2',
  flags: [],
  request: {
    ...baseCommitment.request,
    id: 'req-2',
    software: { id: 'app-2', name: 'Slack' }
  }
}

describe('Finance Wave 2 audit fixes', () => {
  const previousAdapter = apiClient.defaults.adapter

  beforeEach(async () => {
    await setAppLanguage('en', false)
  })

  afterEach(() => {
    apiClient.defaults.adapter = previousAdapter
  })

  it('shows APPROVED_DESPITE_CROSS_CHECK badge and filters client-side on commitments list', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url?.includes('/cost-centers')) {
        return reply(config, {
          items: [{ id: 'cc-1', code: 'CC-ENG', name: 'Engineering' }],
          pagination: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 }
        })
      }
      return reply(config, {
        items: [baseCommitment, cleanCommitment],
        pagination: { page: 1, pageSize: 20, totalItems: 2, totalPages: 1 }
      })
    }

    renderWithQuery(<FinanceCommitmentsView />)

    expect((await screen.findAllByText('Figma')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Slack').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Approved despite cross-check').length).toBeGreaterThan(0)

    const filterInput = screen.getByLabelText('Cross-check flag')
    fireEvent.focus(filterInput)
    fireEvent.click(await screen.findByRole('option', { name: 'Approved despite cross-check' }))

    await waitFor(() => {
      expect(screen.getAllByText('Figma').length).toBeGreaterThan(0)
      expect(screen.queryByText('Slack')).not.toBeInTheDocument()
    })
  })

  it('shows APPROVED_DESPITE_CROSS_CHECK badge on commitment detail, release, and cost center views', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url?.endsWith('/invoices') || config.url?.endsWith('/releases')) {
        return reply(config, {
          items: [],
          pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 }
        })
      }
      return reply(config, {
        items: [baseCommitment],
        pagination: { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 }
      })
    }

    const detail = renderWithQuery(<FinanceCommitmentDetailView itemId='commit-1' onSelectTab={() => undefined} />)
    expect(await screen.findByText('Approved despite cross-check')).toBeInTheDocument()
    detail.unmount()

    const release = renderWithQuery(<FinanceCommitmentReleaseView itemId='commit-1' onSelectTab={() => undefined} />)
    expect(await screen.findByText('Approved despite cross-check')).toBeInTheDocument()
    release.unmount()

    renderWithQuery(<CostCenterCommitments costCenterId='cc-1' year={2026} />)
    expect((await screen.findAllByText('Approved despite cross-check')).length).toBeGreaterThan(0)
  })

  it('renders idleCostByLabel and data-quality flags on PoolCostBreakdown', () => {
    renderWithQuery(
      <PoolCostBreakdown
        pool={{
          idleCost: vnd('600000'),
          idleCostByLabel: {
            missedAdjustment: vnd('100000'),
            reducible: vnd('200000'),
            lockedUntil: { '2026-12-31': vnd('300000') }
          },
          invoiceVariance: vnd('0'),
          invoiceVarianceInReview: vnd('0'),
          deviceLotPurchases: vnd('0'),
          replacementKeys: vnd('0'),
          flags: { NO_PRICE: true, NO_QUANTITY: true }
        }}
      />
    )

    expect(screen.getByText('Missed adjustment')).toBeInTheDocument()
    expect(screen.getByText('Reducible')).toBeInTheDocument()
    expect(screen.getByText(/Locked until renewal \(2026-12-31\)/)).toBeInTheDocument()
    expect(screen.getByText('Monthly price missing')).toBeInTheDocument()
    expect(screen.getByText('Purchased seats missing')).toBeInTheDocument()
  })

  it('hides PROVISIONING_EVIDENCE and ACCESS_CUT_EVIDENCE documents on ContractDetail', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url?.endsWith('/contracts')) {
        return reply(config, {
          items: [
            {
              id: 'contract-1',
              name: 'Enterprise MSA',
              vendor: { id: 'v-1', name: 'Acme' },
              effectiveFrom: '2026-01-01',
              effectiveTo: '2026-12-31',
              status: 'ACTIVE',
              subscriptionCount: 0
            }
          ],
          pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }
        })
      }
      if (config.url?.includes('/usage-sources')) {
        return reply(config, { items: [], pagination: { page: 1, pageSize: 10, totalItems: 0, totalPages: 0 } })
      }
      return reply(config, {
        contract: {
          id: 'contract-1',
          name: 'Enterprise MSA',
          number: 'MSA-001',
          vendor: { id: 'v-1', name: 'Acme' },
          effectiveFrom: '2026-01-01',
          effectiveTo: '2026-12-31',
          status: 'ACTIVE',
          note: null,
          subscriptions: [],
          documents: [
            {
              id: 'doc-1',
              purpose: 'CONTRACT_ATTACHMENT',
              fileName: 'signed-msa.pdf',
              contentType: 'application/pdf',
              sizeBytes: 1024,
              attachedAt: '2026-01-01T00:00:00Z'
            },
            {
              id: 'doc-2',
              purpose: 'PROVISIONING_EVIDENCE',
              fileName: 'seat-grant-proof.png',
              contentType: 'image/png',
              sizeBytes: 512,
              attachedAt: '2026-01-02T00:00:00Z'
            },
            {
              id: 'doc-3',
              purpose: 'ACCESS_CUT_EVIDENCE',
              fileName: 'seat-revoke-proof.png',
              contentType: 'image/png',
              sizeBytes: 512,
              attachedAt: '2026-01-03T00:00:00Z'
            }
          ],
          truncated: { subscriptions: false, documents: false }
        }
      })
    }

    renderWithQuery(<CatalogContracts />)
    fireEvent.click((await screen.findAllByRole('button', { name: 'View details' }))[0])

    expect(await screen.findByText('signed-msa.pdf')).toBeInTheDocument()
    expect(screen.queryByText('seat-grant-proof.png')).not.toBeInTheDocument()
    expect(screen.queryByText('seat-revoke-proof.png')).not.toBeInTheDocument()
  })

  it('renders sharedPoolUnallocated.software rows on CycleBaseline', () => {
    renderWithQuery(
      <CycleBaseline
        baseline={{
          basis: 'HOLDER_DEPARTMENT',
          year: 2027,
          currency: 'VND',
          computedAt: '2026-11-10T00:00:00Z',
          departmentsTotal: 0,
          departments: [],
          sharedPoolUnallocated: {
            line: 'SHARED_POOL_UNALLOCATED',
            estimatedAnnualCost: vnd('12000000'),
            hasUnknownCost: false,
            seatsIdle: 4,
            softwareTotal: 1,
            software: [
              {
                subscriptionId: 'sub-1',
                planId: 'plan-1',
                application: 'Linear',
                plan: 'Business',
                seatsPurchased: 10,
                seatsAssigned: 6,
                seatsIdle: 4,
                monthlyUnitPrice: vnd('250000'),
                monthsRunning: 12,
                estimatedAnnualCost: vnd('12000000')
              }
            ]
          }
        }}
      />
    )

    expect(screen.getByText('Linear · Business')).toBeInTheDocument()
    expect(screen.getByText('6 / 10')).toBeInTheDocument()
  })

  it('maps new purchase invoice error codes and renders LICENSE_LOT discrepancy header and vendorChargeUntilRenewal', async () => {
    expect(purchaseErrorKey('PURCHASE_INVOICE.NUMBER_TAKEN')).toBe('numberTaken')
    expect(purchaseErrorKey('PURCHASE_INVOICE.NO_PLACE')).toBe('noPlace')
    expect(purchaseErrorKey('PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED')).toBe('seatPurchaseInvoiced')

    apiClient.defaults.adapter = async (config) => {
      if (config.url?.includes('/invoice-discrepancies/')) {
        return reply(config, {
          id: 'disc-1',
          state: 'OPEN',
          outcome: null,
          mismatches: ['QUANTITY'],
          openedAt: '2026-06-01T00:00:00Z',
          closure: null,
          quantity: { invoice: 12, expected: 10 },
          unitPrice: { invoice: vnd('100000'), expected: vnd('100000') },
          purchaseInvoice: {
            id: 'inv-1',
            vendorInvoiceNumber: 'INV-100',
            linkKind: 'LICENSE_LOT',
            netAmount: vnd('1200000'),
            servicePeriodMonth: '2026-06'
          }
        })
      }
      if (config.url?.endsWith('/budget-check')) {
        return reply(config, {
          budgetCheck: {
            outcome: 'BLOCKED',
            bindingTotal: vnd('15000000'),
            overBy: null,
            reserveDraw: vnd('13000000'),
            reserveDrawCap: vnd('10000000'),
            blockedReasons: ['RESERVE_DRAW_OVER_CAP'],
            nextYearBudget: null
          }
        })
      }
      if (config.url?.endsWith('/budget-check/years')) {
        return reply(config, { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } })
      }
      if (config.url?.includes('/access-requests/req-1')) {
        return reply(config, {
          request: {
            id: 'req-1',
            type: 'GRANT',
            branch: 'STANDARD',
            state: 'COMPLETED',
            routing: 'DIRECT',
            plan: { applicationName: 'Notion', planName: 'Plus' },
            planSwitch: {
              fromPlan: { name: 'Notion Basic' },
              fromMonthlyPrice: null,
              fromPaidThroughOn: null,
              outcome: 'REVOKE_AFTER_GRANT'
            },
            proposal: null,
            department: { id: 'd-1', name: 'Engineering' },
            costCenter: { id: 'cc-1', code: 'CC-ENG', name: 'Engineering' },
            requester: { id: 'e-1', fullName: 'Alice' },
            beneficiary: { id: 'e-1', fullName: 'Alice' },
            lineCount: 3,
            businessReason: 'Team docs',
            termMonths: 12,
            expectedEndDate: null,
            serviceAccount: null,
            limitExemption: null,
            renewal: null,
            spend: null,
            budgetYear: 2026,
            pricing: { status: 'PRICED', unitPrice: vnd('500000'), billingCycle: 'MONTHLY', kind: 'RECURRING' },
            cost: { currentYear: { year: 2026, amount: vnd('1500000') }, nextYear: null, termCutAt: null, months: 12 },
            vendorChargeUntilRenewal: {
              until: '2026-12-31',
              amount: vnd('500000'),
              mode: 'ONE_OFF',
              tierStepSeats: 5
            },
            policy: {},
            submittedAt: '2026-06-01T00:00:00Z',
            ticketRef: null,
            latestReply: null,
            needStep: 'APPROVED',
            needDecision: null,
            withdrawal: null,
            cancellation: null
          }
        })
      }
      return reply(config, { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } })
    }

    const disc = renderWithQuery(<DiscrepancyDetail id='disc-1' onBack={() => undefined} />)
    expect(await screen.findByRole('columnheader', { name: 'License lot' })).toBeInTheDocument()
    disc.unmount()

    renderWithQuery(<RequestMonitorDetail id='req-1' onBack={() => undefined} />)
    const pricing = await screen.findByRole('region', { name: 'Request pricing' })
    expect(within(pricing).getByText('3')).toBeInTheDocument()
    expect(within(pricing).getByText('500,000 VND / month')).toBeInTheDocument()
    expect(within(pricing).getByText('Pre-tax cost for 2026')).toBeInTheDocument()
    expect(within(pricing).getByText('1,500,000 VND')).toBeInTheDocument()
    expect(await screen.findByText('Vendor charge until renewal')).toBeInTheDocument()
    expect(screen.getByText(/2026-12-31/)).toBeInTheDocument()
    expect(screen.getByText(/5 seats per step/)).toBeInTheDocument()
    expect(screen.getByText('Notion Basic')).toBeInTheDocument()
    expect(screen.getByText('Old plan revocation opened')).toBeInTheDocument()
    expect(await screen.findByText(/13,000,000.*10,000,000/)).toBeInTheDocument()
    expect(screen.getByText('Reserve draw exceeds the 20% cap.')).toBeInTheDocument()
  })
})
