import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IssueTransitionDialog } from './issue-transition-dialog'

const originalPickerLabel = 'Select original'
const state = vi.hoisted(() => ({ ready: false, transition: vi.fn(), duplicate: vi.fn(), reject: vi.fn() }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('../../shared/hooks/use-it-evidence-upload', () => ({
  useItEvidenceUpload: (purpose: string) => {
    expect(purpose).toBe('SAAS_ISSUE_EVIDENCE')
    return { ready: state.ready, pending: false, ids: ['completed-proof'], reject: state.reject }
  }
}))
vi.mock('../../shared/components/it-evidence-upload', () => ({
  ItEvidenceUpload: () => <div data-testid='evidence-upload' />
}))
vi.mock('../../shared/components/it-evidence-files', () => ({ getItEvidenceQueryKey: () => ['evidence'] }))
vi.mock('../../shared/hooks/use-it-mutation-feedback', () => ({
  useItMutationFeedback: () => ({ onSuccess: vi.fn(), onError: vi.fn() })
}))
vi.mock('~/shared/api/generated/operations/saas-issues/saas-issue-transition', () => ({
  useSaasIssueTransition: () => ({ isPending: false, mutate: state.transition })
}))
vi.mock('~/shared/api/generated/operations/saas-issues/saas-issue-mark-duplicate', () => ({
  useSaasIssueMarkDuplicate: () => ({ isPending: false, mutate: state.duplicate })
}))
vi.mock('./issue-original-picker', () => ({
  IssueOriginalPicker: ({ onChange }: { onChange: (id: string) => void }) => (
    <button type='button' onClick={() => onChange('original-issue')}>
      {originalPickerLabel}
    </button>
  )
}))
vi.mock('../../shared/components/it-choice-select', () => ({
  ItChoiceSelect: ({
    label,
    value,
    options,
    onChange
  }: {
    label: string
    value: string
    options: { value: string; label: string }[]
    onChange: (value: string) => void
  }) => (
    <label>
      {label}
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}))

function mount(mode: 'transition' | 'duplicate' = 'transition') {
  const issue = { id: 'issue', state: 'IN_PROGRESS' } as Parameters<typeof IssueTransitionDialog>[0]['issue']
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <IssueTransitionDialog issue={issue} mode={mode} canAct queryKeys={[]} onClose={vi.fn()} />
    </QueryClientProvider>
  )
}
beforeEach(() => {
  state.ready = false
  vi.clearAllMocks()
})

describe('PR #157 SaaS issue evidence', () => {
  it('blocks resolution before proof completes and sends completed proof with optional resolution text', () => {
    const view = mount()
    fireEvent.change(screen.getByLabelText('state'), { target: { value: 'RESOLVED' } })
    expect(screen.getByRole('button', { name: 'save' })).toHaveProperty('disabled', true)
    view.unmount()
    state.ready = true
    mount()
    fireEvent.change(screen.getByLabelText('state'), { target: { value: 'RESOLVED' } })
    fireEvent.click(screen.getByRole('button', { name: 'save' }))
    expect(state.transition).toHaveBeenCalledWith({
      id: 'issue',
      data: { to: 'RESOLVED', evidenceDocumentIds: ['completed-proof'] }
    })
  })
  it('omits evidence for other transitions and still requires a message when waiting for reporter', () => {
    state.ready = true
    mount()
    expect(screen.queryByTestId('evidence-upload')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'save' }))
    expect(state.transition).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('state'), { target: { value: 'WAITING_PROVIDER' } })
    fireEvent.click(screen.getByRole('button', { name: 'save' }))
    expect(state.transition).toHaveBeenCalledWith({ id: 'issue', data: { to: 'WAITING_PROVIDER' } })
  })
  it('marks a duplicate with completed proof and no reason text', () => {
    state.ready = true
    mount('duplicate')
    fireEvent.click(screen.getByRole('button', { name: 'Select original' }))
    fireEvent.click(screen.getByRole('button', { name: 'save' }))
    expect(state.duplicate).toHaveBeenCalledWith({
      id: 'issue',
      data: { ofIssueId: 'original-issue', reason: '', evidenceDocumentIds: ['completed-proof'] }
    })
  })
})
