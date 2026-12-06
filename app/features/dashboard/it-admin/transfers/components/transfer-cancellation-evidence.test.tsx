import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TransferCancellationDialog } from './transfer-request-cancellation'

const state = vi.hoisted(() => ({ ready: false, cancel: vi.fn(), closeLine: vi.fn(), read: vi.fn() }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('../../shared/hooks/use-it-evidence-upload', () => ({
  useItEvidenceUpload: (purpose: string) => {
    expect(purpose).toBe('CANCELLATION_EVIDENCE')
    return { ready: state.ready, pending: false, ids: ['transfer-proof'], reject: vi.fn() }
  }
}))
vi.mock('../../shared/components/it-evidence-upload', () => ({ ItEvidenceUpload: () => <div /> }))
vi.mock('../../shared/hooks/use-it-mutation-feedback', () => ({
  useItMutationFeedback: () => ({ onSuccess: vi.fn(), onError: vi.fn() })
}))
vi.mock('../hooks/use-transfer-open-requests', () => ({
  readTransferOpenRequests: (...args: unknown[]) => state.read(...args),
  useTransferOpenRequests: vi.fn()
}))
vi.mock('~/shared/api/generated/operations/access-requests/access-request-cancel-for-departure', () => ({
  accessRequestCancelForDeparture: (...args: unknown[]) => state.cancel(...args)
}))
vi.mock('~/shared/api/generated/operations/group-requests/access-request-line-close-for-departure', () => ({
  accessRequestLineCloseForDeparture: (...args: unknown[]) => state.closeLine(...args)
}))

function mount(group: boolean, requestState = 'EXECUTING') {
  const item = { id: 'request', group, state: requestState, name: 'Software' }
  state.read.mockResolvedValue([item])
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TransferCancellationDialog
        item={item}
        employeeId='employee'
        departmentId='old-department'
        canAct
        onClose={vi.fn()}
      />
    </QueryClientProvider>
  )
}
beforeEach(() => {
  vi.clearAllMocks()
  state.ready = false
  state.cancel.mockResolvedValue({})
  state.closeLine.mockResolvedValue({})
})
describe('transferred employee cancellation evidence', () => {
  it('requires a reason and completed proof for a request with an open grant', () => {
    mount(false)
    fireEvent.change(screen.getByLabelText('cancellation.reason'), { target: { value: 'Employee moved departments' } })
    expect(screen.getByRole('button', { name: 'cancellation.confirm' })).toHaveProperty('disabled', true)
  })
  it.each([false, true])('sends completed evidence for the executing request/line (group=%s)', async (group) => {
    state.ready = true
    mount(group)
    fireEvent.change(screen.getByLabelText('cancellation.reason'), { target: { value: 'Employee moved departments' } })
    fireEvent.click(screen.getByRole('button', { name: 'cancellation.confirm' }))
    const data = {
      cause: 'BENEFICIARY_TRANSFERRED',
      note: 'Employee moved departments',
      evidenceDocumentIds: ['transfer-proof']
    }
    await waitFor(() => expect(group ? state.closeLine : state.cancel).toHaveBeenCalled())
    if (group) expect(state.closeLine).toHaveBeenCalledWith('request', 'employee', data)
    else expect(state.cancel).toHaveBeenCalledWith('request', data)
  })
  it('omits files when closing an approved group line that has no grant task', async () => {
    mount(true, 'APPROVED')
    fireEvent.change(screen.getByLabelText('cancellation.reason'), { target: { value: 'Employee moved departments' } })
    fireEvent.click(screen.getByRole('button', { name: 'cancellation.confirm' }))
    await waitFor(() =>
      expect(state.closeLine).toHaveBeenCalledWith('request', 'employee', {
        cause: 'BENEFICIARY_TRANSFERRED',
        note: 'Employee moved departments'
      })
    )
  })
  it('does not submit if the selected line changed while the dialog was open', async () => {
    state.ready = true
    mount(true)
    state.read.mockResolvedValue([{ id: 'request', group: true, state: 'APPROVED' }])
    fireEvent.change(screen.getByLabelText('cancellation.reason'), { target: { value: 'Employee moved departments' } })
    fireEvent.click(screen.getByRole('button', { name: 'cancellation.confirm' }))
    await waitFor(() => expect(state.read).toHaveBeenCalled())
    expect(state.closeLine).not.toHaveBeenCalled()
  })
})
