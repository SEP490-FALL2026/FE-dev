import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import { i18n, setAppLanguage } from '~/shared/i18n/i18n'
import { approvalsBudget } from '~/shared/i18n/locales/en/approvals-budget'
import { ApprovalAnnualBudgetView } from './views/approval-annual-budget-view'
import { ApprovalVersionHistoryView } from './views/approval-version-history-view'

const money = { amount: '9007199254740993.25', currency: 'USD' }
const center = { id: 'center-1', code: 'ENG', name: 'Engineering API' }
const checklistYesBody = {
  policyVersionId: 'policy-budget-1',
  answers: [{ itemCode: 'budget-review', answer: 'YES' }]
}
const checklistNoBody = {
  policyVersionId: 'policy-budget-1',
  answers: [{ itemCode: 'budget-review', answer: 'NO' }]
}
const version = {
  id: 'version-1',
  costCenter: center,
  year: 2027,
  number: 2,
  kind: 'INITIAL',
  state: 'SENT',
  proposalId: null,
  basedOnVersionId: null,
  rejectedPredecessorId: null,
  base: money,
  reserve: { amount: '0', currency: 'USD' },
  total: money,
  highValuePercent: 10,
  highValueAmount: null,
  quarters: null,
  reason: null,
  previousTotal: null,
  decision: null,
  createdBy: { employeeId: 'finance-1', employeeCode: 'FIN', fullName: 'Finance API' },
  createdAt: '2026-10-30T00:00:00Z',
  sentAt: '2026-11-01T00:00:00Z',
  detachedAt: null,
  neverCurrent: false,
  expiredAt: null
}
const page = (items: unknown[], pageNumber = 1) => ({
  items,
  pagination: { page: pageNumber, pageSize: 20, totalItems: items.length ? 21 : 0, totalPages: items.length ? 2 : 0 }
})
const proposal = {
  id: 'proposal-1',
  costCenter: center,
  year: 2027,
  state: 'SUBMITTED',
  requestedAmount: money,
  total: money,
  note: 'API proposal note',
  previousProposalId: null,
  successorOfProposalId: null,
  successorProposalId: null,
  submittedBy: null,
  submittedAt: '2026-11-01T00:00:00Z',
  returned: null,
  withdrawnAt: null,
  succeededAt: null,
  closedAt: null
}

const attachment = {
  id: 'attachment-1',
  fileName: 'vendor-quote.pdf',
  contentType: 'application/pdf',
  sizeBytes: 2048,
  status: 'ATTACHED',
  uploadedBy: { employeeId: 'finance-1', employeeCode: 'FIN', fullName: 'Finance uploader' },
  attachedAt: '2026-11-01T00:00:00Z',
  removedAt: null
}

describe('Spending Approver annual budget API', () => {
  const previousAdapter = apiClient.defaults.adapter
  let requests: InternalAxiosRequestConfig[]
  let decided: boolean
  let rejectWrite: boolean
  let ownVersion: boolean
  let decisionDenial: 'BUDGET.OWN_VERSION' | 'BUDGET.CONFLICT_OF_INTEREST' | null
  let versionStatus: string
  let deferDecision: boolean
  let releaseDecision: (() => void) | undefined
  beforeEach(async () => {
    requests = []
    decided = false
    rejectWrite = false
    ownVersion = false
    decisionDenial = null
    versionStatus = 'SENT'
    deferDecision = false
    releaseDecision = undefined
    i18n.addResourceBundle('en', 'approvalsBudget', approvalsBudget)
    await setAppLanguage('en', false)
    apiClient.defaults.adapter = async (config) => {
      requests.push(config)
      const path = config.url?.split('/api/v1')[1] ?? ''
      let data: unknown = null
      if (path === '/me')
        data = {
          employee: { id: ownVersion ? 'finance-1' : 'approver-1' },
          roles: ['SPENDING_APPROVER']
        }
      if (path.includes('/policies/'))
        data = {
          policyVersionId: 'policy-budget-1',
          step: { checklist: [{ code: 'budget-review', text: 'Verify annual ceiling and reserve', check: 'PERSON' }] }
        }
      if (path === '/budget-cycles')
        data = {
          items: [
            { year: 2027, status: 'OPEN' },
            { year: 2028, status: 'OPEN' }
          ],
          pagination: { page: 1, pageSize: 50, totalItems: 2, totalPages: 1 }
        }
      if (path === '/budget-versions')
        data = page(
          [
            { ...version, costCenter: { ...center, name: config.params?.page === 2 ? 'Second API page' : center.name } }
          ],
          config.params?.page
        )
      if (path === '/budget-versions/version-1') data = { version: { ...version, state: versionStatus } }
      if (path === '/budget-versions/version-1/history')
        data = page([
          {
            seq: 1,
            kind: 'FIGURES_UPDATED',
            versionState: 'SENT',
            position: null,
            lines: null,
            changes: [{ field: 'base', before: '100', after: '200' }],
            currency: 'USD',
            by: { id: 'finance-1', name: 'Finance actor API' },
            at: '2026-11-01T00:00:00Z'
          }
        ])
      if (path === '/budget-versions/version-1/decision') {
        if (deferDecision)
          await new Promise<void>((resolve) => {
            releaseDecision = resolve
          })
        if (decisionDenial)
          throw new AxiosError('forbidden', 'ERR_BAD_REQUEST', config, undefined, {
            config,
            status: 403,
            statusText: 'Forbidden',
            headers: new AxiosHeaders(),
            data: { success: false, error: { code: decisionDenial, message: 'technical forbidden message' } }
          })
        if (rejectWrite)
          throw new AxiosError('conflict', 'ERR_BAD_REQUEST', config, undefined, {
            config,
            status: 409,
            statusText: 'Conflict',
            headers: new AxiosHeaders(),
            data: { success: false, error: { code: 'BUDGET.VERSION_NOT_SENT', message: 'technical message' } }
          })
        decided = true
        versionStatus = JSON.parse(config.data).decision === 'APPROVE' ? 'APPROVED_AWAITING_ISSUE' : 'CHANGES_REQUESTED'
        data = { version: { ...version, state: versionStatus } }
      }
      if (path === '/budget-versions/version-1/attachments' || path === '/budget-proposals/proposal-1/attachments')
        data = {
          items: [
            attachment,
            {
              ...attachment,
              id: 'attachment-2',
              fileName: 'old-quote.xlsx',
              status: 'REMOVED',
              removedAt: '2026-11-02T00:00:00Z'
            }
          ],
          pagination: { page: 1, pageSize: 10, totalItems: 2, totalPages: 1 }
        }
      if (path === '/budget-attachments/attachment-1/links')
        data = { url: 'https://files.example.test/quote.pdf', expiresAt: '2026-11-04T01:00:00Z' }
      if (path === '/budget-proposals') data = page([proposal])
      if (path === '/budget-proposals/proposal-1') data = { proposal }
      return {
        config,
        data: { success: true, message: 'BUDGET.FETCHED', data },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders()
      }
    }
  })
  afterEach(() => {
    releaseDecision?.()
    apiClient.defaults.adapter = previousAdapter
  })

  const selectTab = vi.fn()

  function mountHistory(itemId: string) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <ApprovalVersionHistoryView itemId={itemId} onSelectTab={selectTab} />
      </QueryClientProvider>
    )
  }

  function mount(itemId?: string) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <ApprovalAnnualBudgetView itemId={itemId} onSelectTab={selectTab} />
      </QueryClientProvider>
    )
    return client
  }

  async function agreeAllChecklist() {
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
    fireEvent.click(await screen.findByRole('radio', { name: 'No' }))
    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'I have reviewed the version, the department proposal and the supporting information.'
      })
    )
  }

  it('loads authoritative versions and pages on the server', async () => {
    mount()
    await waitFor(() => expect(requests.some((request) => request.url?.endsWith('/budget-versions'))).toBe(true))
    expect((await screen.findAllByText('Engineering API')).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    expect((await screen.findAllByText('Second API page')).length).toBeGreaterThan(0)
    expect(requests.some((request) => request.params?.page === 2)).toBe(true)
  })

  it('approves with the exact contract body and refreshes the detail', async () => {
    mount('version-1')
    await agreeAllChecklist()
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(decided).toBe(true))
    const write = requests.find((request) => request.url?.endsWith('/decision'))
    expect(JSON.parse(write?.data)).toEqual({ decision: 'APPROVE', checklist: checklistYesBody })
    expect(await screen.findByText('Approved, awaiting issuance')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(requests.filter((request) => request.url?.endsWith('/budget-versions/version-1')).length).toBeGreaterThan(1)
  })

  it('requires a return reason and retains it after a stale decision response', async () => {
    rejectWrite = true
    mount('version-1')
    await answerChecklistNoAndConfirm()
    fireEvent.click(screen.getByRole('button', { name: 'Return to Finance' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Confirm return' })).toBeDisabled()
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason/ }), {
      target: { value: 'Please revise the scope' }
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm return' }))
    await waitFor(() => expect(requests.some((request) => request.url?.endsWith('/decision'))).toBe(true))
    expect(JSON.parse(requests.find((request) => request.url?.endsWith('/decision'))?.data)).toEqual({
      decision: 'RETURN',
      reason: 'Please revise the scope',
      checklist: checklistNoBody
    })
    await waitFor(() =>
      expect(requests.filter((request) => request.url?.endsWith('/budget-versions/version-1')).length).toBeGreaterThan(
        1
      )
    )
    expect(within(screen.getByRole('dialog')).getByRole('textbox', { name: /Reason/ })).toHaveValue(
      'Please revise the scope'
    )
    expect(screen.queryByText('technical message')).not.toBeInTheDocument()
  })

  it('blocks creators from deciding their own version', async () => {
    ownVersion = true
    mount('version-1')
    await screen.findByText('Engineering API')
    await waitFor(() => expect(requests.some((request) => request.url?.endsWith('/me'))).toBe(true))
    expect(screen.queryByRole('button', { name: 'Review decision' })).not.toBeInTheDocument()
  })

  it('blocks unknown version states and uses a safe status label', async () => {
    versionStatus = 'FUTURE_STATUS'
    mount('version-1')
    await screen.findByText('Engineering API')
    expect(await screen.findByText('Unknown status')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Review decision' })).not.toBeInTheDocument()
  })

  it('returns to Finance with a trimmed reason and checklist', async () => {
    mount('version-1')
    await answerChecklistNoAndConfirm()
    fireEvent.click(screen.getByRole('button', { name: 'Return to Finance' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason/ }), {
      target: { value: '  Amend the reserve  ' }
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm return' }))
    await waitFor(() => expect(decided).toBe(true))
    expect(JSON.parse(requests.find((request) => request.url?.endsWith('/decision'))?.data)).toEqual({
      decision: 'RETURN',
      reason: 'Amend the reserve',
      checklist: checklistNoBody
    })
  })

  it.each(['BUDGET.OWN_VERSION', 'BUDGET.CONFLICT_OF_INTEREST'] as const)(
    'keeps the decision closed after %s and a background refresh',
    async (code) => {
      decisionDenial = code
      mount('version-1')
      await agreeAllChecklist()
      fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
      await waitFor(() =>
        expect(
          requests.filter((request) => request.url?.endsWith('/budget-versions/version-1')).length
        ).toBeGreaterThan(1)
      )
      const message =
        code === 'BUDGET.OWN_VERSION' ? /version you created or sent/i : /you sent the original budget proposal/i
      expect(await screen.findByText(message)).toBeVisible()
      expect(screen.queryByRole('button', { name: 'Review decision' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
      expect(requests.filter((request) => request.url?.endsWith('/decision'))).toHaveLength(1)
      expect(screen.queryByText('technical forbidden message')).not.toBeInTheDocument()
      expect(decided).toBe(false)
    }
  )

  it('loads version summary figures on the server', async () => {
    mount('version-1')
    expect(await screen.findByText('Engineering API')).toBeInTheDocument()
    expect(requests.some((request) => request.url?.endsWith('/budget-versions/version-1'))).toBe(true)
  })

  it('opens the version history on its own screen', async () => {
    mount('version-1')
    fireEvent.click(await screen.findByRole('button', { name: 'Version history' }))
    expect(selectTab).toHaveBeenCalledWith('version-history', { id: 'version-1' })
    expect(screen.queryByRole('region', { name: 'Version history' })).not.toBeInTheDocument()
  })

  it('shows the audit change details on the history screen', async () => {
    mountHistory('version-1')
    const history = await screen.findByRole('region', { name: 'Version history' })
    expect((await within(history).findAllByText('Finance actor API')).length).toBeGreaterThan(0)
    expect(within(history).getAllByText('Budget figures updated').length).toBeGreaterThan(0)
    expect(within(history).getAllByText('Before: $100.00').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Back to budget version' }))
    expect(selectTab).toHaveBeenCalledWith('annual-budget', { id: 'version-1' })
  })

  it('reads department proposals without offering a decision action', async () => {
    mount('proposal:proposal-1')
    expect(await screen.findByText('Engineering API')).toBeInTheDocument()
    expect(await screen.findByText('API proposal note')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Review decision' })).not.toBeInTheDocument()
    expect(requests.some((request) => request.url?.endsWith('/budget-proposals/proposal-1'))).toBe(true)
  })

  it('waits for the server and prevents duplicate decision submissions', async () => {
    deferDecision = true
    mount('version-1')
    await agreeAllChecklist()
    const submit = screen.getByRole('button', { name: 'Approve' })
    fireEvent.click(submit)
    await waitFor(() => expect(submit).toBeDisabled())
    fireEvent.click(submit)
    expect(decided).toBe(false)
    expect(requests.filter((request) => request.url?.endsWith('/decision'))).toHaveLength(1)
    releaseDecision?.()
    await waitFor(() => expect(decided).toBe(true))
  })

  it('sends supported status and year filters and resets the page', async () => {
    mount()
    await screen.findAllByText('Engineering API')
    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    await screen.findAllByText('Second API page')
    fireEvent.click(screen.getByRole('combobox', { name: 'Status' }))
    fireEvent.click(screen.getByRole('option', { name: 'All statuses' }))
    const yearCombo = screen.getByRole('combobox', { name: 'Fiscal year' })
    fireEvent.click(yearCombo)
    fireEvent.click(await screen.findByRole('option', { name: '2028' }))
    await waitFor(() =>
      expect(
        requests.some(
          (request) =>
            request.url?.endsWith('/budget-versions') &&
            request.params?.year === 2028 &&
            request.params?.page === 1 &&
            request.params?.state === undefined
        )
      ).toBe(true)
    )
  })

  it('lists version attachments read-only and opens a server download link', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    mount('version-1')
    const region = await screen.findByRole('region', { name: 'Supporting documents' })
    expect(await within(region).findByText('vendor-quote.pdf')).toBeInTheDocument()
    expect(within(region).getAllByText(/Finance uploader/)).toHaveLength(2)
    expect(within(region).getAllByText(/^2 KB$/)).toHaveLength(2)
    expect(within(region).getByText('old-quote.xlsx')).toHaveClass('line-through')
    expect(within(region).queryByRole('button', { name: 'Download old-quote.xlsx' })).not.toBeInTheDocument()
    expect(within(region).queryByRole('button', { name: /remove|upload/i })).not.toBeInTheDocument()
    fireEvent.click(within(region).getByRole('button', { name: 'Download vendor-quote.pdf' }))
    await waitFor(() =>
      expect(open).toHaveBeenCalledWith('https://files.example.test/quote.pdf', '_blank', 'noopener,noreferrer')
    )
    expect(
      requests.some(
        (request) => request.method === 'post' && request.url?.endsWith('/budget-attachments/attachment-1/links')
      )
    ).toBe(true)
    open.mockRestore()
  })

  it('lists proposal attachments from the proposal endpoint', async () => {
    mount('proposal:proposal-1')
    const region = await screen.findByRole('region', { name: 'Supporting documents' })
    expect(await within(region).findByText('vendor-quote.pdf')).toBeInTheDocument()
    expect(requests.some((request) => request.url?.endsWith('/budget-proposals/proposal-1/attachments'))).toBe(true)
  })
})
