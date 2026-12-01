import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { itDevices } from '~/shared/i18n/locales/en/it-devices'
import { DeviceStopRequests } from './components/device-stop-requests'
import { deviceRecord, managedDepartment } from './device-action-fixtures'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))

it('prevents confirming collection stop after IT coverage changes while the dialog is open', async () => {
  await setAppLanguage('en', false)
  let assigned = true
  const request = vi.mocked(customAxios)
  request.mockReset()
  request.mockImplementation(async (config) => {
    if (config.url?.endsWith('/me')) return { data: { roles: ['IT_ADMIN'], employee: { id: 'it-1' } } }
    if (config.url?.endsWith('/departments'))
      return {
        data: {
          items: assigned ? [managedDepartment] : [],
          pagination: { totalPages: 1 }
        }
      }
    if (config.url?.endsWith('/device-stop-requests'))
      return {
        data: {
          items: [
            {
              id: 'stop-1',
              state: 'OPEN',
              registrationId: 'reg-1',
              deviceId: 'device-1',
              holderEmployeeId: 'holder-1',
              requestedAt: '2026-12-01T01:00:00Z',
              dueAt: '2026-12-03T01:00:00Z'
            }
          ],
          pagination: { totalItems: 1 }
        }
      }
    return {
      data: {
        ...deviceRecord,
        custody: 'ASSIGNED',
        registrationId: 'reg-1',
        holder: { id: 'holder-1' },
        currentDepartment: { id: managedDepartment.id }
      }
    }
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <DeviceStopRequests />
      </QueryClientProvider>
    </MemoryRouter>
  )
  const open = await screen.findByRole('button', { name: itDevices.stopComplete })
  await waitFor(() => expect(open).toBeEnabled())
  fireEvent.click(open)
  const dialog = screen.getByRole('dialog')
  assigned = false
  await client.invalidateQueries()
  await waitFor(() => expect(within(dialog).getByRole('button', { name: itDevices.stopComplete })).toBeDisabled())
  fireEvent.submit(within(dialog).getByRole('button', { name: itDevices.stopComplete }).closest('form')!)
  expect(request.mock.calls.some(([config]) => config.method === 'POST')).toBe(false)
})
