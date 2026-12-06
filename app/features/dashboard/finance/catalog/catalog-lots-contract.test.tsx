import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { FinanceCatalogSubscriptions } from './components/finance-catalog-subscriptions'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
beforeEach(async () => {
  vi.resetAllMocks()
  await setAppLanguage('en', false)
})

it('reads K4 purchases as license lots inside the existing plan catalog flow', async () => {
  request.mockImplementation(async (config) =>
    config.url?.endsWith('/plans/plan-4')
      ? { data: { id: 'plan-4', provisioningType: 'K4' } }
      : {
          data: {
            items: [
              {
                id: 'lot-1',
                plan: { name: 'Design Pro' },
                purchasedOn: '2026-11-28',
                licenseCount: 5,
                free: 2,
                unitPrice: { amount: '150000', currency: 'VND' }
              }
            ],
            pagination: { page: 1, pageSize: 10, totalItems: 1, totalPages: 1 }
          }
        }
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FinanceCatalogSubscriptions applicationId='app-1' planId='plan-4' onOpenSubscription={vi.fn()} />
    </QueryClientProvider>
  )
  expect(await screen.findByRole('heading', { name: 'License lots' })).toBeInTheDocument()
  await waitFor(() =>
    expect(
      request.mock.calls.some(([config]) => config.url?.endsWith('/license-lots') && config.params?.planId === 'plan-4')
    ).toBe(true)
  )
  expect(screen.getAllByText('Design Pro').length).toBeGreaterThan(0)
  expect(request.mock.calls.some(([config]) => config.url?.endsWith('/subscriptions'))).toBe(false)
})
