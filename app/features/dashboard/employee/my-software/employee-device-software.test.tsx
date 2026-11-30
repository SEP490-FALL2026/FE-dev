import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { EmployeeLiveAccessView } from './views/employee-live-access-view'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
beforeEach(async () => {
  request.mockReset()
  await setAppLanguage('en', false)
})

function mount() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/?accessList=device-software']}>
        <EmployeeLiveAccessView onSelectTab={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

it('shows machine activations read-only and paginates without loading personal software or privileged device APIs', async () => {
  request.mockResolvedValue({
    data: {
      items: [
        {
          activationId: 'activation-1',
          application: { id: 'app-1', name: 'Office' },
          plan: { id: 'plan-1', name: 'Office 2024', keyBinding: 'DEVICE_KEY' },
          device: { id: 'device-1', assetCode: 'LAP-26-0001', hostname: 'Work laptop' },
          activatedOn: '2026-11-28'
        }
      ],
      pagination: { page: 1, pageSize: 20, totalItems: 21, totalPages: 2 }
    }
  })
  mount()
  expect((await screen.findAllByText('Office 2024')).length).toBeGreaterThan(0)
  expect(
    request.mock.calls.every(([config]) => config.method === 'GET' && config.url?.endsWith('/me/device-software'))
  ).toBe(true)
  expect(screen.queryByRole('button', { name: /Report.*issue/i })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await waitFor(() => expect(request.mock.calls.some(([config]) => config.params?.page === 2)).toBe(true))
})

it('shows an explicit empty state for devices without recorded software', async () => {
  request.mockResolvedValue({
    data: { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } }
  })
  mount()
  expect(await screen.findByText('No software is recorded on your current devices.')).toBeInTheDocument()
})
