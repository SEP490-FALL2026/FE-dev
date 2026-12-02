import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { CatalogPurchaseForm } from './catalog-purchase-form'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
let planType = 'K2',
  workspaces = [
    { id: 'workspace-a', name: 'Workspace A' },
    { id: 'workspace-b', name: 'Workspace B' }
  ]
beforeEach(async () => {
  vi.resetAllMocks()
  await setAppLanguage('en', false)
  planType = 'K2'
  workspaces = [
    { id: 'workspace-a', name: 'Workspace A' },
    { id: 'workspace-b', name: 'Workspace B' }
  ]
  request.mockImplementation(async (config) => {
    if (config.url?.endsWith('/me')) return { data: { employee: { id: 'it-1' }, roles: ['IT_ADMIN'] } }
    if (config.url?.endsWith('/contracts')) return { data: { items: [], pagination: { totalPages: 1, totalItems: 0 } } }
    if (config.method === 'POST') return { data: { id: 'created' } }
    if (config.url?.endsWith('/plans/plan-1'))
      return {
        data: {
          id: 'plan-1',
          applicationId: 'app-1',
          provisioningType: planType,
          hasAdminConsole: false,
          keyBinding: planType === 'K4' ? 'ACCOUNT' : null
        }
      }
    if (config.url?.endsWith('/applications/app-1')) return { data: { vendor: { id: 'vendor-1' } } }
    return {
      data: { items: workspaces, pagination: { page: 1, pageSize: 100, totalPages: 1, totalItems: workspaces.length } }
    }
  })
})
function mount() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <CatalogPurchaseForm
        mode='subscription'
        applicationId='app-1'
        applicationKind='EXTERNAL'
        planId='plan-1'
        onClose={vi.fn()}
      />
    </QueryClientProvider>
  )
}
const posts = () => request.mock.calls.filter(([config]) => config.method === 'POST').map(([config]) => config)
it('requires an explicit workspace when the vendor has more than one', async () => {
  mount()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled(), { timeout: 5000 })
  fireEvent.click(screen.getByRole('radio'))
  await screen.findByRole('option', { name: 'Workspace B' })
  expect(document.querySelector('form')?.checkValidity()).toBe(false)
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'workspace-b' } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled(), { timeout: 5000 })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(posts()).toHaveLength(1))
  expect(posts()[0].url?.endsWith('/subscriptions')).toBe(true)
  expect(posts()[0].data).toEqual({ planId: 'plan-1', kind: 'TERM', workspaceId: 'workspace-b' })
})
it('records a K4 purchase as a license lot without sending a perpetual subscription', async () => {
  planType = 'K4'
  mount()
  fireEvent.change(await screen.findByLabelText('Purchased licenses'), { target: { value: '5' } })
  fireEvent.change(screen.getByLabelText('Unit price (VND)'), { target: { value: '150000' } })
  fireEvent.change(screen.getByLabelText('Purchase date'), { target: { value: '2026-11-28' } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled(), { timeout: 5000 })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(posts()).toHaveLength(1))
  expect(posts()[0].url?.endsWith('/license-lots')).toBe(true)
  expect(posts()[0].data).toEqual({
    planId: 'plan-1',
    licenseCount: 5,
    purchasedOn: '2026-11-28',
    unitPrice: { amount: '150000', currency: 'VND' },
    purpose: 'STOCK'
  })
})
it('rejects annual billing with a one-month commitment before writing', async () => {
  workspaces = []
  mount()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled(), { timeout: 5000 })
  fireEvent.click(screen.getByRole('radio'))
  fireEvent.click(document.querySelector('input[name=billingCycle][value=ANNUAL]')!)
  fireEvent.click(document.querySelector('input[name=commitmentTermMonths][value="1"]')!)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled(), { timeout: 5000 })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(posts()).toHaveLength(0)
})
it('does not offer a K1 shared subscription purchase', async () => {
  planType = 'K1'
  mount()
  await waitFor(() => expect(request.mock.calls.some(([config]) => config.url?.endsWith('/plans/plan-1'))).toBe(true))
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  expect(posts()).toHaveLength(0)
})
