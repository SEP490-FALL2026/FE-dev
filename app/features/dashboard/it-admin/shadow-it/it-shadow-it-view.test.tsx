import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItShadowItView } from './views/it-shadow-it-view'

vi.mock('~/shared/api/generated/operations/access-requests/assessment-queue-department-list', () => ({
  useAssessmentQueueDepartmentList: () => ({
    isPending: false,
    isError: false,
    data: { data: { items: [], pagination: { totalItems: 0 } } },
    refetch: vi.fn()
  })
}))
vi.mock('~/shared/api/generated/operations/access-requests/access-request-get', () => ({
  useAccessRequestGet: () => ({ isPending: false, isError: false, data: { data: null }, refetch: vi.fn() })
}))
vi.mock('~/shared/api/generated/operations/access-requests/assessment-queue-list', () => ({
  useAssessmentQueueList: () => ({
    isPending: false,
    isError: false,
    data: { data: { items: [], pagination: { totalItems: 0 } } },
    refetch: vi.fn()
  })
}))
vi.mock('~/shared/api/generated/operations/access-requests/access-request-assessment-get', () => ({
  useAccessRequestAssessmentGet: () => ({ isPending: false, isError: false, data: { data: null }, refetch: vi.fn() })
}))
vi.mock('~/shared/api/generated/operations/me/me-get', () => ({
  useMeGet: () => ({ data: { data: { roles: [] } } })
}))

afterEach(async () => setAppLanguage('vi', false))

describe('external software assessment queue', () => {
  it('renders assessment queue tabs without offering approval controls to IT Admin', async () => {
    await setAppLanguage('en', false)
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ItShadowItView />
      </QueryClientProvider>
    )
    expect(screen.getByRole('button', { name: 'Waiting for assessment' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Assessment decisions' })).toBeInTheDocument()
    expect(screen.getByText('Choose a department')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve request' })).not.toBeInTheDocument()
  })
})
