import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import { OffboardingActionDialog, type OffboardingAction } from './components/offboarding-action-dialog'

const state = vi.hoisted(() => ({ ready: false, pending: false, purpose: vi.fn(), request: vi.fn(), reject: vi.fn() }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('~/shared/config/env', () => ({ env: { API_BASE_URL: '/backend' } }))
vi.mock('../shared/hooks/use-it-evidence-upload', () => ({
  useItEvidenceUpload: (purpose: string) => {
    state.purpose(purpose)
    return { ready: state.ready, pending: state.pending, ids: ['completed-offboarding-proof'], reject: state.reject }
  }
}))
vi.mock('../shared/components/it-evidence-upload', () => ({
  ItEvidenceUpload: () => <div data-testid='offboarding-proof' />
}))

// Keep generated writes, mutation hooks and Axios mutator real. No adapter call can leave this process.
const originalAdapter = apiClient.defaults.adapter
beforeEach(() => {
  state.ready = false
  state.pending = false
  state.purpose.mockClear()
  state.request.mockReset()
  apiClient.defaults.adapter = async (config) => {
    state.request(config.method, config.url, JSON.parse(config.data as string))
    return { config, status: 200, statusText: 'OK', headers: {}, data: { data: {} } }
  }
})
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
})
function mount(action: OffboardingAction, canAct = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const close = vi.fn()
  render(
    <QueryClientProvider client={client}>
      <OffboardingActionDialog action={action} canAct={canAct} onClose={close} />
    </QueryClientProvider>
  )
  return { close }
}
function submitButton() {
  return document.querySelector<HTMLButtonElement>('button[type="submit"]')!
}
async function expectRequest(route: string, body: object) {
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledExactlyOnceWith(
      'post',
      `/backend/api/v1/offboarding-cases/case/${route}`,
      body
    )
  )
}

const lockCases = [
  { kind: 'lock' as const, route: 'account-lock', purpose: 'ACCOUNT_LOCK_EVIDENCE' },
  { kind: 'mailbox' as const, route: 'mailbox-lock', purpose: 'MAILBOX_LOCK_EVIDENCE' }
]
describe('offboarding real form submit buttons against PR #157 evidence contract', () => {
  it.each(lockCases)(
    '$kind submits completed proof with the documented purpose and no optional note',
    async ({ kind, route, purpose }) => {
      state.ready = true
      const { close } = mount({ kind, caseId: 'case' })
      expect(state.purpose).toHaveBeenCalledWith(purpose)
      expect(screen.getByTestId('offboarding-proof')).toBeInTheDocument()
      expect(screen.getByLabelText('note')).not.toBeRequired()
      fireEvent.click(submitButton())
      await expectRequest(route, { evidenceDocumentIds: ['completed-offboarding-proof'] })
      await waitFor(() => expect(close).toHaveBeenCalledOnce())
    }
  )
  it.each(lockCases)('$kind trims and preserves an optional note alongside proof', async ({ kind, route }) => {
    state.ready = true
    mount({ kind, caseId: 'case' })
    fireEvent.change(screen.getByLabelText('note'), { target: { value: '  Confirmed outside system  ' } })
    fireEvent.click(submitButton())
    await expectRequest(route, {
      evidenceDocumentIds: ['completed-offboarding-proof'],
      note: 'Confirmed outside system'
    })
  })
  it.each(lockCases)(
    '$kind blocks missing proof despite a text note, including direct form submit',
    async ({ kind }) => {
      mount({ kind, caseId: 'case' })
      fireEvent.change(screen.getByLabelText('note'), { target: { value: 'Text is not a file' } })
      expect(submitButton()).toBeDisabled()
      await act(async () => {
        fireEvent.submit(submitButton().closest('form')!)
      })
      expect(state.request).not.toHaveBeenCalled()
    }
  )
  it.each(lockCases)('$kind blocks pending proof including direct form submit', async ({ kind }) => {
    state.pending = true
    mount({ kind, caseId: 'case' })
    expect(submitButton()).toBeDisabled()
    await act(async () => {
      fireEvent.submit(submitButton().closest('form')!)
    })
    expect(state.request).not.toHaveBeenCalled()
  })
  it.each(lockCases)('$kind cannot act despite completed proof when access is denied', async ({ kind }) => {
    state.ready = true
    mount({ kind, caseId: 'case' }, false)
    expect(submitButton()).toBeDisabled()
    await act(async () => {
      fireEvent.submit(submitButton().closest('form')!)
    })
    expect(state.request).not.toHaveBeenCalled()
  })
  it('open revocations after account lock submits selected assignments without accountLock or evidence fields', async () => {
    // The parent enables this action only after item.accountLock exists; the child receives that canAct decision.
    mount({ kind: 'revoke', caseId: 'case', assignmentIds: ['assignment-1', 'assignment-2'] })
    expect(screen.queryByTestId('offboarding-proof')).not.toBeInTheDocument()
    expect(submitButton()).toBeEnabled()
    fireEvent.click(submitButton())
    await expectRequest('revocations', { assignmentIds: ['assignment-1', 'assignment-2'] })
  })
  it('open all revocations omits optional assignments, account lock, evidence and blank note', async () => {
    mount({ kind: 'revoke', caseId: 'case' })
    fireEvent.change(screen.getByLabelText('note'), { target: { value: '   ' } })
    fireEvent.click(submitButton())
    await expectRequest('revocations', {})
  })
  it('open revocations preserves a trimmed optional task note without evidence', async () => {
    mount({ kind: 'revoke', caseId: 'case', assignmentIds: ['assignment-1'] })
    fireEvent.change(screen.getByLabelText('note'), { target: { value: '  Selected rights  ' } })
    fireEvent.click(submitButton())
    await expectRequest('revocations', { assignmentIds: ['assignment-1'], note: 'Selected rights' })
  })
  it('open revocations cannot submit when its parent access decision is denied', async () => {
    mount({ kind: 'revoke', caseId: 'case', assignmentIds: ['assignment-1'] }, false)
    expect(submitButton()).toBeDisabled()
    await act(async () => {
      fireEvent.submit(submitButton().closest('form')!)
    })
    expect(state.request).not.toHaveBeenCalled()
  })
})
