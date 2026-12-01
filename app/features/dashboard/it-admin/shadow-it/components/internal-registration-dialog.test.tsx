import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { InternalRegistrationDialog } from './internal-registration-dialog'
import type { AssessmentResponseDtoDataAssessment } from '~/shared/api/generated/model/access-requests/assessmentResponseDtoDataAssessment'
const mocks = vi.hoisted(() => ({ register: vi.fn(), error: vi.fn(), success: vi.fn() }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('~/shared/api/generated/operations/access-requests/access-request-internal-register', () => ({
  useAccessRequestInternalRegister: () => ({ mutateAsync: mocks.register, isPending: false })
}))
vi.mock('../../shared/hooks/use-it-mutation-feedback', () => ({
  useItMutationFeedback: () => ({ onError: mocks.error, onSuccess: mocks.success })
}))
describe('internal proposal registration', () => {
  it('blocks a previously opened form after the IT loses permission', async () => {
    mocks.register.mockClear()
    const item = {
      requestId: 'request-1',
      proposal: { softwareName: 'Internal tool' }
    } as AssessmentResponseDtoDataAssessment
    const client = new QueryClient()
    const close = vi.fn()
    const form = (canAct: boolean) => (
      <QueryClientProvider client={client}>
        <InternalRegistrationDialog item={item} canAct={canAct} onClose={close} />
      </QueryClientProvider>
    )
    const view = render(form(true))
    fireEvent.change(screen.getByLabelText('softwareName'), { target: { value: 'Draft retained' } })
    view.rerender(form(false))
    expect(screen.getByRole('button', { name: 'confirm' })).toBeDisabled()
    fireEvent.submit(screen.getByLabelText('softwareName').closest('form')!)
    expect(mocks.register).not.toHaveBeenCalled()
    expect(screen.getByLabelText('softwareName')).toHaveValue('Draft retained')
  })
  it('registers without a business owner and keeps the draft on error', async () => {
    mocks.register.mockRejectedValue(new Error('validation'))
    const close = vi.fn()
    const item = {
      requestId: 'request-1',
      proposal: { softwareName: 'Internal tool' },
      proposedBusinessOwner: null,
      dataSensitivity: 'HIGH'
    } as unknown as AssessmentResponseDtoDataAssessment
    render(
      <QueryClientProvider client={new QueryClient()}>
        <InternalRegistrationDialog item={item} canAct onClose={close} />
      </QueryClientProvider>
    )
    expect(screen.queryByLabelText('owner')).not.toBeInTheDocument()
    fireEvent.submit(screen.getByLabelText('softwareName').closest('form')!)
    await waitFor(() => expect(mocks.error).toHaveBeenCalled())
    expect(mocks.register).toHaveBeenCalledWith({
      id: 'request-1',
      data: {
        softwareName: 'Internal tool',
        dataSensitivity: 'HIGH'
      }
    })
    expect(screen.getByLabelText('softwareName')).toHaveValue('Internal tool')
    expect(close).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
  })
})
