import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { AssessmentResponseDtoDataAssessment } from '~/shared/api/generated/model/access-requests'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { AssessmentDialog } from './assessment-dialog'

const writes = vi.hoisted(() => ({ save: vi.fn(), complete: vi.fn(), reject: vi.fn() }))
vi.mock('~/shared/api/generated/operations/access-requests/access-request-assessment-save', () => ({
  useAccessRequestAssessmentSave: () => ({ mutateAsync: writes.save, isPending: false })
}))
vi.mock('~/shared/api/generated/operations/access-requests/access-request-assessment-complete', () => ({
  useAccessRequestAssessmentComplete: () => ({ mutateAsync: writes.complete, isPending: false })
}))
vi.mock('~/shared/api/generated/operations/access-requests/access-request-assessment-reject', () => ({
  useAccessRequestAssessmentReject: () => ({ mutateAsync: writes.reject, isPending: false })
}))
vi.mock('~/shared/api/generated/operations/policies/policy-step-get', () => ({
  usePolicyStepGet: () => ({ data: { data: { policyVersionId: 'policy-1', step: { checklist: [] } } } })
}))

it('keeps the assessment reply draft but blocks returning a proposal after permission is revoked', async () => {
  await setAppLanguage('en', false)
  const item = { requestId: 'request-1' } as AssessmentResponseDtoDataAssessment
  const client = new QueryClient()
  const form = (canAct: boolean) => (
    <QueryClientProvider client={client}>
      <AssessmentDialog item={item} mode='return' canAct={canAct} onClose={vi.fn()} />
    </QueryClientProvider>
  )
  const view = render(form(true))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Clarify the proposal' } })
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled()
  view.rerender(form(false))
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  fireEvent.submit(screen.getByRole('textbox').closest('form')!)
  expect(writes.reject).not.toHaveBeenCalled()
  expect(screen.getByRole('textbox')).toHaveValue('Clarify the proposal')
})
