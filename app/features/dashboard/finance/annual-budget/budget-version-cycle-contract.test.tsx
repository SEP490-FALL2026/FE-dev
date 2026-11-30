import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { BudgetVersionDetail } from './components/budget-version-detail'
import { apiVersion } from './budget-test-fixtures'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
beforeEach(async () => {
  request.mockReset()
  await setAppLanguage('en', false)
})

it.each(['DRAFT', 'OPEN', 'LOCKED'])(
  'only offers sending a budget version when its cycle is locked (%s)',
  async (status) => {
    request.mockImplementation(async (config) => {
      if (config.url?.includes('/budget-cycles/')) return { data: { year: 2027, status } }
      if (config.url?.endsWith('/attachments'))
        return {
          data: {
            items: [
              {
                id: 'explanation',
                status: 'ATTACHED',
                fileName: 'budget.pdf',
                contentType: 'application/pdf',
                sizeBytes: 2048,
                attachedAt: '2026-11-28T00:00:00Z',
                uploadedBy: null,
                removedAt: null
              }
            ],
            pagination: { page: 1, pageSize: 10, totalItems: 1, totalPages: 1 }
          }
        }
      return { data: { version: apiVersion } }
    })
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <BudgetVersionDetail itemId='version-1' />
      </QueryClientProvider>
    )
    await waitFor(() =>
      expect(request.mock.calls.some(([config]) => config.url?.endsWith('/budget-cycles/2027'))).toBe(true)
    )
    if (status === 'LOCKED') {
      expect(await screen.findByRole('button', { name: 'Send for decision' })).toBeEnabled()
    } else {
      expect(
        await screen.findByText('The submission deadline has not passed. Send the version after the cycle is locked.')
      ).toBeVisible()
      expect(screen.queryByRole('button', { name: 'Send for decision' })).not.toBeInTheDocument()
    }
    expect(request.mock.calls.every(([config]) => config.method === 'GET')).toBe(true)
  }
)
