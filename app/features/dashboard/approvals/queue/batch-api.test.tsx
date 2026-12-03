import { approvals } from '~/shared/i18n/locales/en/approvals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { apiClient } from '~/shared/api/axios-client'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { isApprovalRelatedKey } from '../shared/approvals-query-keys'
import { ApprovalBatchView } from './views/spend-batch-view'

const batchId = '81000000-0000-4000-8000-000000000001'
const firstRequestId = '81000000-0000-4000-8000-000000000002'
const skippedRequestId = '81000000-0000-4000-8000-000000000003'
const financeRequestId = '81000000-0000-4000-8000-000000000004'
const originalAdapter = apiClient.defaults.adapter
const clients: QueryClient[] = []
const calls: InternalAxiosRequestConfig[] = []
let failMutation = false
let failureCode = 'VALIDATION_ERROR'
let policyVersion = 'policy-1'
let returnedOutcome = 'SKIPPED'
let financeState = 'AWAITING_FINANCE_REVIEW'
let singleBatchState: string | null = null
let batchDepartmentName: string | null = 'Engineering'
const batch = {
  id: batchId,
  department: { id: 'department', code: 'CC-ENG' },
  submittedBy: { employeeId: 'employee', employeeCode: 'E01', fullName: 'Batch sender' },
  submittedAt: '2026-10-30T00:00:00Z',
  itemCount: 51
}
const items = [
  {
    requestId: firstRequestId,
    position: 1,
    outcome: 'SENT_TO_APPROVER',
    stopReason: null,
    leftReason: null,
    leftAt: null,
    requestState: 'AWAITING_SPEND_DECISION'
  },
  {
    requestId: skippedRequestId,
    position: 2,
    outcome: 'SENT_TO_APPROVER',
    stopReason: null,
    leftReason: null,
    leftAt: null,
    requestState: 'AWAITING_SPEND_DECISION'
  },
  {
    requestId: financeRequestId,
    position: 3,
    outcome: 'SENT_TO_FINANCE',
    stopReason: null,
    leftReason: null,
    leftAt: null,
    requestState: 'AWAITING_FINANCE_REVIEW'
  }
]

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  clients.push(client)
  render(
    <QueryClientProvider client={client}>
      <ApprovalBatchView itemId={batchId} onSelectTab={vi.fn()} />
    </QueryClientProvider>
  )
  return client
}

beforeEach(async () => {
  calls.length = 0
  failMutation = false
  failureCode = 'VALIDATION_ERROR'
  policyVersion = 'policy-1'
  returnedOutcome = 'SKIPPED'
  financeState = 'AWAITING_FINANCE_REVIEW'
  singleBatchState = null
  batchDepartmentName = 'Engineering'
  await setAppLanguage('en', false)
  apiClient.defaults.adapter = async (config) => {
    calls.push(config)
    if (config.method === 'post') {
      if (failMutation)
        throw new AxiosError('Private error', undefined, config, undefined, {
          config,
          status: 422,
          statusText: 'Invalid',
          headers: new AxiosHeaders(),
          data: { error: { code: failureCode } }
        })
      return {
        config,
        status: 200,
        statusText: 'OK',
        headers: {},
        data: {
          success: true,
          data: {
            results: [
              { requestId: firstRequestId, outcome: 'APPROVED', reason: null },
              {
                requestId: skippedRequestId,
                outcome: returnedOutcome,
                reason: returnedOutcome === 'RETRYABLE' ? 'TRANSIENT_FAILURE' : 'ALREADY_DECIDED'
              }
            ].filter((result) => {
              const requestIds: string[] | undefined = JSON.parse(config.data).requestIds
              return !requestIds || requestIds.includes(result.requestId)
            })
          }
        }
      }
    }
    if (config.url?.includes('/policies/'))
      return {
        config,
        status: 200,
        statusText: 'OK',
        headers: {},
        data: {
          data: {
            policyVersionId: policyVersion,
            step: { checklist: [{ code: 'review', text: 'Review supporting evidence', check: 'PERSON' }] }
          }
        }
      }
    if (config.url?.endsWith('/spend-batches'))
      return {
        config,
        status: 200,
        statusText: 'OK',
        headers: {},
        data: {
          success: true,
          data: {
            items: batchDepartmentName
              ? [{ ...batch, department: { ...batch.department, name: batchDepartmentName } }]
              : [],
            pagination: { page: 1, pageSize: 1, totalItems: batchDepartmentName ? 1 : 0, totalPages: 1 }
          }
        }
      }
    const page = config.params?.page ?? 1
    const data = config.url?.endsWith('/items')
      ? {
          items: singleBatchState
            ? [{ ...items[0], requestState: singleBatchState }]
            : page === 2
              ? [items[0]]
              : items.map((item) =>
                  item.requestId === financeRequestId ? { ...item, requestState: financeState } : item
                ),
          pagination: {
            page,
            pageSize: 50,
            totalItems: singleBatchState ? 1 : 51,
            totalPages: singleBatchState ? 1 : 2
          }
        }
      : { batch: { ...batch, itemCount: singleBatchState ? 1 : batch.itemCount } }
    return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data } }
  }
})

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  clients.forEach((client) => client.clear())
  clients.length = 0
  vi.restoreAllMocks()
})

describe('Spending Approver batch API', () => {
  it('shows the department name alongside the code for a directly opened batch', async () => {
    setup()
    expect(await screen.findByText('Engineering')).toBeInTheDocument()
    expect(screen.getByText('CC-ENG')).toBeInTheDocument()
    expect(calls).toContainEqual(
      expect.objectContaining({
        url: expect.stringMatching(/\/spend-batches$/),
        params: expect.objectContaining({ departmentId: batch.department.id, pageSize: 1 })
      })
    )
  })

  it('keeps the department code visible when the batch list has no matching department', async () => {
    batchDepartmentName = null
    setup()
    expect(await screen.findByText('CC-ENG')).toBeInTheDocument()
    await waitFor(() => expect(calls.some((config) => config.url?.endsWith('/spend-batches'))).toBe(true))
    expect(screen.queryByText('Engineering')).not.toBeInTheDocument()
  })

  it('preselects the only eligible request while leaving review and approval to the approver', async () => {
    singleBatchState = 'AWAITING_SPEND_DECISION'
    setup()
    const [selection] = await screen.findAllByRole('checkbox', { name: 'Select request #1' })
    const approve = screen.getByRole('button', { name: 'Approve' })
    expect(selection).toBeChecked()
    expect(approve).toBeDisabled()
    expect(calls.some((config) => config.method === 'post')).toBe(false)

    fireEvent.click(selection)
    expect(selection).not.toBeChecked()
    fireEvent.click(selection)
    fireEvent.click(screen.getByRole('checkbox', { name: approvals.checklist.agreeAll }))
    fireEvent.click(approve)
    await waitFor(() => expect(calls.some((config) => config.method === 'post')).toBe(true))
    expect(JSON.parse(calls.find((config) => config.method === 'post')?.data)).toMatchObject({
      decision: 'APPROVE',
      requestIds: [firstRequestId]
    })
  })

  it('does not preselect a single request that no longer awaits a spending decision', async () => {
    singleBatchState = 'REJECTED'
    setup()
    const [selection] = await screen.findAllByRole('checkbox', { name: 'Select request #1' })
    expect(selection).toBeDisabled()
    expect(selection).not.toBeChecked()
  })

  it('allows a reviewed Finance request that is now awaiting the spending decision', async () => {
    financeState = 'AWAITING_SPEND_DECISION'
    setup()
    const controls = await screen.findAllByRole('checkbox', { name: 'Select request #3' })
    expect(controls[0]).toBeEnabled()
  })
  it('paginates on the server and only selects eligible visible requests', async () => {
    setup()
    expect(await screen.findByText('Batch sender')).toBeInTheDocument()
    expect(screen.getAllByRole('checkbox', { name: 'Select request #3' })[0]).toBeDisabled()
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select request #1' })[0])
    expect(screen.getByText('1 requests selected')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await waitFor(() => expect(calls.some((config) => config.params?.page === 2)).toBe(true))
    expect(await screen.findByText('0 requests selected')).toBeInTheDocument()
  })

  it.each(['SKIPPED', 'RETRYABLE'])('reports partial %s results without a success toast', async (outcome) => {
    returnedOutcome = outcome
    const warning = vi.spyOn(toast, 'warning')
    const success = vi.spyOn(toast, 'success')
    setup()
    await screen.findByText('Batch sender')
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select request #1' })[0])
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select request #2' })[0])
    fireEvent.click(screen.getByRole('checkbox', { name: approvals.checklist.agreeAll }))
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(calls.some((config) => config.method === 'post')).toBe(true))
    expect(JSON.parse(calls.find((config) => config.method === 'post')?.data)).toEqual({
      decision: 'APPROVE',
      requestIds: [firstRequestId, skippedRequestId],
      checklist: { policyVersionId: 'policy-1', answers: [{ itemCode: 'review', answer: 'YES' }] }
    })
    expect(
      await screen.findAllByText(
        outcome === 'RETRYABLE' ? 'Temporary failure. Retry this item.' : 'Already decided. Reload before continuing.'
      )
    ).not.toHaveLength(0)
    await waitFor(() => expect(warning).toHaveBeenCalledOnce())
    expect(success).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
    if (outcome === 'RETRYABLE') expect(screen.getAllByRole('checkbox', { name: 'Select request #2' })[0]).toBeChecked()
  })

  it('retries only temporary failures with the original decision and checklist, without deciding successful items twice', async () => {
    returnedOutcome = 'RETRYABLE'
    setup()
    await screen.findByText('Batch sender')
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select request #1' })[0])
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select request #2' })[0])
    fireEvent.click(screen.getByRole('checkbox', { name: approvals.checklist.agreeAll }))
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    const retry = await screen.findByRole('button', { name: 'Retry temporary failures' })
    await waitFor(() => expect(retry).toBeEnabled())
    returnedOutcome = 'APPROVED'
    fireEvent.click(retry)
    fireEvent.click(retry)
    await waitFor(() => expect(calls.filter((config) => config.method === 'post')).toHaveLength(2))
    const [original, repeated] = calls
      .filter((config) => config.method === 'post')
      .map((config) => JSON.parse(config.data))
    expect(repeated).toEqual({ ...original, requestIds: [skippedRequestId] })
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Retry temporary failures' })).not.toBeInTheDocument()
    )
    const results = screen.getByRole('heading', { name: 'Submission results' }).closest('section')!
    expect(within(results).getAllByText('#1').length).toBeGreaterThan(0)
    expect(within(results).getAllByText('#2').length).toBeGreaterThan(0)
    expect(within(results).queryByText('Temporary failure. Retry this item.')).not.toBeInTheDocument()
  })

  it('requires a fresh checklist after the policy changes while retrying a temporary failure', async () => {
    returnedOutcome = 'RETRYABLE'
    setup()
    await screen.findByText('Batch sender')
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select request #2' })[0])
    fireEvent.click(screen.getByRole('checkbox', { name: approvals.checklist.agreeAll }))
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    const retry = await screen.findByRole('button', { name: 'Retry temporary failures' })
    await waitFor(() => expect(retry).toBeEnabled())
    failMutation = true
    failureCode = 'POLICY.VERSION_CHANGED'
    policyVersion = 'policy-2'
    fireEvent.click(retry)
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Retry temporary failures' })).not.toBeInTheDocument()
    )
    await waitFor(() => expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled())
    failMutation = false
    fireEvent.click(screen.getByRole('checkbox', { name: approvals.checklist.agreeAll }))
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(calls.filter((config) => config.method === 'post')).toHaveLength(3))
    const latest = calls.filter((config) => config.method === 'post').at(-1)
    expect(JSON.parse(latest?.data).checklist.policyVersionId).toBe('policy-2')
  })

  it('requires a rejection reason and keeps the draft after an API refusal', async () => {
    setup()
    await screen.findByText('Batch sender')
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Select request #1' })[0])
    fireEvent.click(screen.getByRole('checkbox', { name: approvals.checklist.agreeAll }))
    fireEvent.click(screen.getByRole('button', { name: approvals.checklist.show }))
    fireEvent.click(screen.getByRole('radio', { name: 'No' }))
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
    const submit = screen.getByRole('button', { name: 'Confirm rejection' })
    expect(submit).toBeDisabled()
    fireEvent.change(screen.getByRole('textbox', { name: new RegExp(approvals.decline.reason) }), {
      target: { value: 'Insufficient business need' }
    })
    failMutation = true
    fireEvent.click(submit)
    await waitFor(() => expect(calls.some((config) => config.method === 'post')).toBe(true))
    expect(JSON.parse(calls.find((config) => config.method === 'post')?.data)).toEqual({
      decision: 'REJECT',
      requestIds: [firstRequestId],
      reason: 'Insufficient business need',
      checklist: { policyVersionId: 'policy-1', answers: [{ itemCode: 'review', answer: 'NO' }] }
    })
    await waitFor(() => expect(submit).not.toBeDisabled())
    expect(screen.getByRole('textbox', { name: new RegExp(approvals.decline.reason) })).toHaveValue(
      'Insufficient business need'
    )
  })

  it('matches generated API keys with relative or absolute base URL prefixes', () => {
    for (const prefix of ['', '/backend', 'https://api.example.test']) {
      expect(isApprovalRelatedKey([`${prefix}/api/v1/spend-batches/${batchId}`])).toBe(true)
      expect(isApprovalRelatedKey([`${prefix}/api/v1/access-requests/${firstRequestId}/budget-check`])).toBe(true)
      expect(isApprovalRelatedKey([`${prefix}/api/v1/notifications`, { page: 2 }])).toBe(true)
    }
    expect(isApprovalRelatedKey(['/backend/api/v1/spend-batches-other'])).toBe(false)
    expect(isApprovalRelatedKey(['/backend/api/v1/app-users'])).toBe(false)
  })
})
