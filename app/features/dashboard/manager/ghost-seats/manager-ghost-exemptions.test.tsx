import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ManagerGhostSeats } from './views/manager-ghost-seats'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
beforeEach(async () => {
  request.mockReset()
  await setAppLanguage('en', false)
})
afterEach(cleanup)
function mount(onOpen = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ManagerGhostSeats onOpen={onOpen} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return onOpen
}
const exemption = {
  id: 'exemption-1',
  recommendationId: 'recommendation-1',
  holder: { employeeId: 'employee-1', employeeCode: 'NV-01', fullName: 'Exempt employee' },
  application: { applicationId: 'app-1', applicationName: 'Design app' },
  exemptUntil: '2027-01-01',
  createdAt: '2026-11-01T00:00:00Z',
  endedAt: null,
  remindedAt: null
}
it('opens the existing-screen exemption tab, pages on the server and opens its recommendation', async () => {
  request.mockImplementation(async (config) => ({
    data: {
      items: config.url?.endsWith('/ghost-seat-exemptions') ? [exemption] : [],
      pagination: { page: Number(config.params?.page ?? 1), pageSize: 20, totalItems: 21, totalPages: 2 }
    }
  }))
  const onOpen = mount()
  fireEvent.click(screen.getByRole('button', { name: 'Recorded exemptions' }))
  expect(await screen.findByText('Exempt employee')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await waitFor(() =>
    expect(
      request.mock.calls.some(([config]) => config.url?.endsWith('/ghost-seat-exemptions') && config.params?.page === 2)
    ).toBe(true)
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Open' }))
  expect(onOpen).toHaveBeenCalledWith('recommendation-1')
  expect(request.mock.calls.every(([config]) => config.method === 'GET')).toBe(true)
})
it('shows a read failure instead of pretending there are no exemptions', async () => {
  request.mockImplementation(async (config) => {
    if (config.url?.endsWith('/ghost-seat-exemptions'))
      throw {
        isAxiosError: true,
        response: { status: 403, headers: {}, data: { error: { code: 'AUTHORIZATION.FORBIDDEN' } } }
      }
    return { data: { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } } }
  })
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'Recorded exemptions' }))
  expect(await screen.findByRole('alert')).toBeVisible()
})
