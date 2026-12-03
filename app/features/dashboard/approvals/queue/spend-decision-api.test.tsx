import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ApprovalRequestView } from './views/spend-request-view'

const requestId = '83c00000-0000-4000-8000-000000000001'
const actor = { employeeId: 'approver', employeeCode: 'AP01', fullName: 'Approver' }
const requester = { employeeId: 'requester', employeeCode: 'E01', fullName: 'Requester' }
const beneficiary = { employeeId: 'beneficiary', employeeCode: 'E02', fullName: 'Beneficiary' }
const money = { amount: '1200.25', currency: 'USD' }
const page = { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 }
const checklistBody = {
  policyVersionId: 'policy-1',
  answers: [{ itemCode: 'review', answer: 'YES' }]
}
const checklistNoBody = {
  policyVersionId: 'policy-1',
  answers: [{ itemCode: 'review', answer: 'NO' }]
}
const initialApproval = (cost: unknown = null) => ({
  requestId,
  routing: { mode: 'VIA_HEAD', oneStepReason: null },
  budgetSnapshot: null,
  annualVendorAmount: null,
  step: {
    id: 'step-1',
    state: 'PENDING',
    waitingReason: null,
    assignee: actor,
    openedAt: '2026-11-01T00:00:00Z',
    decidedAt: null,
    slaWorkingDays: 3
  },
  request: {
    state: 'AWAITING_SPEND_APPROVAL',
    plan: { planId: 'plan-1', planName: 'Team', applicationName: 'Live software' },
    softwareName: null,
    requester,
    beneficiary: beneficiary as typeof beneficiary | null,
    lineCount: 1,
    costCenter: { id: 'cc-1', code: 'CC-01' },
    businessReason: 'Project use',
    termMonths: 12,
    expectedEndDate: null,
    budgetYear: 2026,
    offPlan: false,
    planLineAttached: true
  },
  need: { decidedBy: requester, decidedAt: '2026-10-31T00:00:00Z', reason: null },
  cost,
  assessment: null,
  decision: null
})
const year = (code = 'BUDGET_OK') => ({
  year: 2026,
  cost: money,
  code,
  budget: money,
  base: money,
  reserve: money,
  held: money,
  spent: money,
  remaining: money,
  remainingBase: money,
  remainingWithReserve: money,
  shareBasisPoints: null,
  pending: null
})
const originalAdapter = apiClient.defaults.adapter
let approval = initialApproval()
let years = [year()]
let posted: { url?: string; body: unknown }[] = []
let failMutation = false
let crossCheckOnce = false
let pendingMutation: Promise<void> | undefined
let readCount = 0
let groupPages: Record<number, unknown[]> = {}
let linesFail = false
let checkRoute = 'SPEND_APPROVAL'
let checkOutcome = 'WITHIN_BASE'

beforeEach(async () => {
  approval = initialApproval()
  years = [year()]
  posted = []
  failMutation = false
  crossCheckOnce = false
  pendingMutation = undefined
  readCount = 0
  groupPages = {}
  linesFail = false
  checkRoute = 'SPEND_APPROVAL'
  checkOutcome = 'WITHIN_BASE'
  await setAppLanguage('en', false)
  apiClient.defaults.adapter = async (config) => {
    const response = (data: unknown) => ({
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: { success: true, message: 'TEST.READ', data }
    })
    if (config.method === 'post') {
      const body = JSON.parse(config.data as string)
      posted.push({ url: config.url, body })
      if (pendingMutation) await pendingMutation
      if (crossCheckOnce && !body.confirmations) {
        throw new AxiosError('cross check', 'ERR_BAD_REQUEST', config, undefined, {
          config,
          status: 422,
          statusText: 'Unprocessable Entity',
          headers: {},
          data: {
            success: false,
            error: {
              code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
              message: 'Cross check required',
              details: {
                mismatches: [
                  {
                    requestId,
                    questionCode: '1.7-08',
                    factCode: 'SAME_GROUP_HELD',
                    heldPlanName: 'Figma Pro',
                    groupName: 'Design'
                  }
                ]
              }
            }
          }
        })
      }
      if (failMutation)
        throw new AxiosError('conflict', 'ERR_BAD_REQUEST', config, undefined, {
          config,
          status: 409,
          statusText: 'Conflict',
          headers: {},
          data: { success: false, error: { code: 'SPEND.STEP_NOT_PENDING', message: 'Internal message' } }
        })
      return response({ spendApproval: approval })
    }
    if (config.url?.endsWith('/me')) return response({ employee: { id: actor.employeeId } })
    if (config.url?.includes('/policies/'))
      return response({
        policyVersionId: 'policy-1',
        step: { checklist: [{ code: 'review', text: 'Review supporting evidence', check: 'PERSON' }] }
      })
    if (config.url?.includes('/spend-approvals') && !config.url.includes(requestId))
      return response({ items: [], pagination: { page: 1, pageSize: 100, totalItems: 0, totalPages: 1 } })
    if (config.url?.endsWith('/decision-analysis'))
      return response({
        analysis: {
          analysisId: 'analysis-123',
          level: 'CONSIDER',
          modelStatus: 'DONE',
          simulated: false,
          provisional: false,
          policyChecks: [],
          findings: [],
          facts: [],
          questions: []
        }
      })
    if (config.url?.endsWith('/spend-approval')) {
      readCount++
      return response({ spendApproval: approval })
    }
    if (config.url?.endsWith('/budgets')) {
      const budgetPage = config.params?.page ?? 1
      return response({
        items: [
          {
            costCenter: {
              id: budgetPage === 1 ? 'another-center' : 'cc-1',
              code: 'CC-01',
              name: budgetPage === 1 ? 'Another department' : 'Design budget'
            }
          }
        ],
        pagination: { page: budgetPage, pageSize: 100, totalItems: 2, totalPages: 2 }
      })
    }
    if (config.url?.endsWith('/budget-check'))
      return response({
        budgetCheck: {
          id: 'check-1',
          number: 1,
          trigger: 'SUBMISSION',
          route: checkRoute,
          primaryCode: years[0].code,
          outcome: checkOutcome,
          blockedReasons: [],
          overBaseBy: null,
          overBy: null,
          bindingTotal: money,
          yearCount: years.length,
          ranAt: '2026-11-01T01:00:00Z'
        }
      })
    if (config.url?.endsWith('/budget-check/years'))
      return response({ items: years, pagination: { ...page, totalItems: years.length } })
    if (config.url?.endsWith('/lines')) {
      if (linesFail) throw new AxiosError('offline', 'ERR_NETWORK', config)
      if (!Object.keys(groupPages).length)
        throw new AxiosError('not a group', 'ERR_BAD_REQUEST', config, undefined, {
          config,
          status: 404,
          statusText: 'Not Found',
          headers: {},
          data: { success: false, error: { code: 'ACCESS_REQUEST.NOT_FOUND', message: 'Internal message' } }
        })
      return response({
        items: groupPages[config.params?.page ?? 1] ?? [],
        pagination: {
          ...page,
          page: config.params?.page ?? 1,
          totalItems: approval.request.lineCount,
          totalPages: Object.keys(groupPages).length
        }
      })
    }
    throw new AxiosError('unexpected test request', 'ERR_NETWORK', config)
  }
})
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
})
function mount(initialUrl = '/', onSelectTab = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <MemoryRouter initialEntries={[initialUrl]}>
      <QueryClientProvider client={client}>
        <ApprovalRequestView itemId={requestId} onSelectTab={onSelectTab} />
      </QueryClientProvider>
    </MemoryRouter>
  )
  return client
}

it.each([
  ['NO_PROFILE', 'NO_PROFILE', null, 'The vendor has no tax profile. Estimated tax is zero.', true],
  ['NO_PRICE', 'NO_PRICE', null, 'A price is required to estimate costs.', false],
  ['NOT_APPLICABLE', 'NOT_APPLICABLE', null, 'Tax estimates do not apply to this request.', false],
  [
    'DEFAULT_NO_PROFILE',
    'ESTIMATE_NO_PROFILE',
    'T2',
    'The vendor has no tax profile, so the default tax of group T2 is used.',
    true
  ],
  ['PROFILE', 'ESTIMATE', 'T1', 'Estimated from the vendor tax profile, group T1.', true]
])('explains the %s estimate basis', async (basis, label, taxGroup, message, showsAmounts) => {
  const zero = { amount: '0', currency: 'VND' }
  approval = initialApproval({
    basis,
    label,
    taxGroup,
    preTax: zero,
    tax: zero,
    deductibleTax: zero,
    nonDeductibleTax: zero,
    estimatedCost: zero,
    totalPayable: zero
  })
  mount()
  const hint = await screen.findByText(message)
  expect(hint).toBeVisible()
  const section = hint.closest('section')
  if (!section) throw new Error('The cost estimate section is missing')
  const figures = within(section).queryAllByText('0 VND')
  expect(figures).toHaveLength(showsAmounts ? 6 : 0)
})
async function chooseLine(value: 'Approve' | 'Reject' | 'Return', index = 0) {
  await waitFor(() => expect(screen.getAllByRole('combobox', { name: 'Decision' })[index]).toBeEnabled())
  fireEvent.click(screen.getAllByRole('combobox', { name: 'Decision' })[index])
  fireEvent.click(screen.getByRole('option', { name: value }))
}
async function agreeAllAndReady() {
  const box = await screen.findByRole('checkbox', {
    name: 'I have read and agree to everything (answers Yes to every checklist question).'
  })
  await waitFor(() => expect(box).toBeEnabled())
  fireEvent.click(box)
}
async function answerChecklistNoAndConfirm() {
  const show = await screen.findByRole('button', { name: /Show the decision checklist/i })
  await waitFor(() => expect(show).toBeEnabled())
  fireEvent.click(show)
  const noRadio = await screen.findByRole('radio', { name: 'No' })
  fireEvent.click(noRadio)
  fireEvent.click(
    screen.getByRole('checkbox', { name: 'I have reviewed the request, budget check and supporting information.' })
  )
}

it('shows the cost center name and code from the matching budget row', async () => {
  mount()
  expect(await screen.findByText('Design budget (CC-01)')).toBeInTheDocument()
  expect(screen.queryByText(/Another department/)).not.toBeInTheDocument()
})

it('requires a rejection reason and sends only the strict rejection payload', async () => {
  mount()
  await answerChecklistNoAndConfirm()
  fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByRole('button', { name: 'Confirm rejection' })).toBeDisabled()
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason/ }), {
    target: { value: '  No business need  ' }
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm rejection' }))
  await waitFor(() => expect(posted).toHaveLength(1))
  expect(posted[0].body).toEqual({ decision: 'REJECT', reason: 'No business need', checklist: checklistNoBody })
})

it('blocks insufficient-budget approval without offering removed override fields', async () => {
  years = [year('INSUFFICIENT_BUDGET')]
  checkOutcome = 'BLOCKED'
  checkRoute = 'BLOCKED'
  mount()
  expect(await screen.findByRole('button', { name: 'Approve' })).toBeDisabled()
  expect(screen.queryByRole('checkbox', { name: 'Approve with a budget override' })).not.toBeInTheDocument()
  expect(posted).toHaveLength(0)
})

it('blocks repeated decisions while the server has not confirmed the write', async () => {
  let finish: () => void = () => undefined
  pendingMutation = new Promise<void>((resolve) => {
    finish = resolve
  })
  mount()
  await agreeAllAndReady()
  const submit = screen.getByRole('button', { name: 'Approve' })
  fireEvent.click(submit)
  fireEvent.click(submit)
  await waitFor(() => expect(posted).toHaveLength(1))
  expect(submit).toBeDisabled()
  finish()
})

it('keeps a failed decision draft and refreshes authoritative data after conflict', async () => {
  failMutation = true
  mount()
  await answerChecklistNoAndConfirm()
  fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason/ }), {
    target: { value: 'Keep this reason' }
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm rejection' }))
  await waitFor(() => expect(readCount).toBeGreaterThan(1))
  expect(within(screen.getByRole('dialog')).getByRole('textbox', { name: /Reason/ })).toHaveValue('Keep this reason')
  expect(screen.queryByText('Internal message')).not.toBeInTheDocument()
})

function setGroupBeneficiaries() {
  approval.request.beneficiary = null
  approval.request.lineCount = 2
  const line = (employee: typeof beneficiary) => ({
    employee,
    position: 1,
    state: 'NEED_CONFIRMED',
    needStep: { id: 'need-step', state: 'APPROVED', assignee: requester },
    expectedEndDate: null,
    needDecision: null,
    spendDecision: null,
    cost: money,
    share: money,
    endedAt: null,
    endedBy: null,
    endReason: null,
    cancelCause: null
  })
  groupPages = {
    1: [line(beneficiary)],
    2: [line({ ...beneficiary, employeeId: 'beneficiary-2', fullName: 'Second beneficiary' })]
  }
}

it('returns to the queue only after the server confirms returning the group', async () => {
  setGroupBeneficiaries()
  let finish: () => void = () => undefined
  pendingMutation = new Promise<void>((resolve) => {
    finish = resolve
  })
  const onSelectTab = vi.fn()
  mount('/', onSelectTab)
  await chooseLine('Return')
  for (const input of screen.getAllByRole('textbox', { name: /Reason for returning/ })) {
    fireEvent.change(input, { target: { value: 'Clarify the need' } })
  }
  await agreeAllAndReady()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }))
  await waitFor(() => expect(posted).toHaveLength(1))
  expect(onSelectTab).not.toHaveBeenCalled()
  finish()
  await waitFor(() => expect(onSelectTab).toHaveBeenCalledExactlyOnceWith('queue'))
})

it('loads all beneficiary pages and sends a decision for every confirmed person', async () => {
  setGroupBeneficiaries()
  mount()
  await chooseLine('Approve', 0)
  await chooseLine('Reject', 1)
  fireEvent.change(screen.getByPlaceholderText('E.g. This person already has a seat on another plan'), {
    target: { value: 'Duplicate seat' }
  })
  await agreeAllAndReady()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }))
  await waitFor(() => expect(posted).toHaveLength(1))
  expect(posted[0].url).toMatch(/line-spend-decisions$/)
  expect(posted[0].body).toEqual({
    lines: [
      { employeeId: 'beneficiary', decision: 'APPROVE' },
      { employeeId: 'beneficiary-2', decision: 'REJECT', reason: 'Duplicate seat' }
    ],
    checklist: checklistBody
  })
})

it('blocks unknown step states and never submits a guessed approval', async () => {
  approval.step.state = 'NEW_SERVER_STATE'
  mount()
  expect(await screen.findByRole('button', { name: 'Approve' })).toBeDisabled()
  expect(posted).toHaveLength(0)
})

it('lets the approver decide a request that uses the department reserve', async () => {
  checkOutcome = 'USES_RESERVE'
  mount()
  await agreeAllAndReady()
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
  await waitFor(() => expect(posted).toHaveLength(1))
  expect(posted[0].body).toEqual({ decision: 'APPROVE', checklist: checklistBody })
})

it('keeps the decision closed when the recheck blocks the request', async () => {
  checkOutcome = 'BLOCKED'
  checkRoute = 'BLOCKED'
  mount()
  expect(await screen.findByRole('button', { name: 'Approve' })).toBeDisabled()
  expect(posted).toHaveLength(0)
})

it('treats a request without beneficiary and without group lines as one decision', async () => {
  approval.request.beneficiary = null
  mount()
  await agreeAllAndReady()
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
  await waitFor(() => expect(posted).toHaveLength(1))
  expect(posted[0].url).toMatch(/spend-approval$/)
})

it('refreshes the active request once after a confirmed decision', async () => {
  mount()
  await agreeAllAndReady()
  const submit = screen.getByRole('button', { name: 'Approve' })
  fireEvent.click(submit)
  await waitFor(() => expect(readCount).toBeGreaterThan(1))
  await waitFor(() => expect(submit).not.toHaveAttribute('aria-busy', 'true'))
  expect(readCount).toBe(2)
})

it('does not offer the old batch view even when a batch id is present', () => {
  const batchId = '81000000-0000-4000-8000-000000000001'
  const onSelectTab = vi.fn()
  mount(`/?tab=request&id=${requestId}&batch=${batchId}`, onSelectTab)
  expect(screen.queryByRole('button', { name: 'View whole submission' })).not.toBeInTheDocument()
  expect(onSelectTab).not.toHaveBeenCalled()
})

it('hides the batch action when the batch id is missing or malformed', () => {
  mount(`/?tab=request&id=${requestId}&batch=not-a-uuid`)
  expect(screen.queryByRole('button', { name: 'View whole submission' })).not.toBeInTheDocument()
})

it('decides a named-beneficiary request at once even when accessRequestGet is unavailable', async () => {
  mount()
  await agreeAllAndReady()
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
  await waitFor(() => expect(posted).toHaveLength(1))
  expect(posted[0].url).toMatch(/spend-approval$/)
  expect(screen.queryByText(/outside your access/i)).not.toBeInTheDocument()
})

it('keeps the decision closed and offers a retry when the group check fails for another reason', async () => {
  approval.request.beneficiary = null
  linesFail = true
  mount()
  expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
  expect(posted).toHaveLength(0)
})

it('opens the 1.7-08 cross-check dialog on 422 POLICY.CROSS_CHECK_UNCONFIRMED and resubmits with confirmations and analysisId', async () => {
  crossCheckOnce = true
  mount()
  fireEvent.click(await screen.findByRole('button', { name: 'Run assessment' }))
  await screen.findByText('Consider')
  await agreeAllAndReady()
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getByText(/1\.7-08/)).toBeInTheDocument()
  expect(within(dialog).getByText(/Figma Pro/)).toBeInTheDocument()
  const confirmBtn = within(dialog).getByRole('button', { name: 'Confirm and submit' })
  expect(confirmBtn).toBeDisabled()
  fireEvent.click(
    within(dialog).getByRole('checkbox', {
      name: 'I have reviewed this mismatch and confirm proceeding with approval.'
    })
  )
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Confirmation note (optional)' }), {
    target: { value: '  Approved exception  ' }
  })
  fireEvent.click(confirmBtn)
  await waitFor(() => expect(posted).toHaveLength(2))
  expect(posted[0].body).toEqual({
    decision: 'APPROVE',
    checklist: checklistBody,
    analysisId: 'analysis-123'
  })
  expect(posted[1].body).toEqual({
    decision: 'APPROVE',
    checklist: checklistBody,
    analysisId: 'analysis-123',
    confirmations: [{ requestId, questionCode: '1.7-08', note: 'Approved exception' }]
  })
})
