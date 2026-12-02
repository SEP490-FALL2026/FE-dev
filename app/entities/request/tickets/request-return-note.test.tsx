import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { RequestRevision } from '../components/request-revision'
import { accessRequest } from '../../../../test/fixtures/employee-api'

beforeEach(async () => {
  await setAppLanguage('en', false)
})
it('requires a reply before resubmitting a human return identified by the request', () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RequestRevision
        id='request'
        group={false}
        departmentId='dept'
        request={{
          ...accessRequest,
          needDecision: {
            decision: 'RETURNED',
            decidedAt: '2026-12-01T00:00:00Z',
            decidedBy: { employeeId: 'head', employeeCode: 'HEAD', fullName: 'Head' },
            deciderRole: 'MANAGER',
            reason: 'Clarify'
          }
        }}
      />
    </QueryClientProvider>
  )
  expect(screen.getByRole('button', { name: 'Resubmit request' })).toBeDisabled()
  expect(screen.getByRole('textbox')).toBeRequired()
})
it('does not demand a human reply for a system-only block', () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RequestRevision
        id='request'
        group={false}
        departmentId='dept'
        request={{ ...accessRequest, needDecision: null }}
      />
    </QueryClientProvider>
  )
  expect(screen.getByRole('button', { name: 'Resubmit request' })).toBeEnabled()
})
