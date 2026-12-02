import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { DeviceLifecycleDialog } from './components/device-lifecycle-dialog'
import type { DeviceDetailResponseDtoData } from '~/shared/api/generated/model/devices'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
})

const baseDevice = {
  id: '00000000-0000-4000-8000-000000000201',
  assetCode: 'LAP-26-0001',
  assetCodeOrigin: 'GENERATED',
  deviceType: 'LAP',
  hostname: 'original-host',
  os: 'macOS 15.0',
  serialNumber: 'ORIGINAL-SERIAL',
  custody: 'IN_STOCK',
  condition: 'USABLE',
  conditionNote: null,
  registrationId: null,
  holder: null,
  department: null,
  actingItAdmins: [],
  retiredAt: null,
  retirementKind: null,
  retirementReason: null,
  voidedAt: null,
  voidReason: null,
  updatedAt: '2026-12-01T08:00:00.000Z'
} as unknown as NonNullable<DeviceDetailResponseDtoData>

it('blocks saving stale form fields when remote device version changed and reloads latest before saving', async () => {
  let patchPayload: unknown = null
  const updatedDevice = {
    ...baseDevice,
    hostname: 'remote-updated-host',
    serialNumber: 'REMOTE-SERIAL',
    updatedAt: '2026-12-02T09:30:00.000Z'
  }

  server.use(
    http.get('*/api/v1/me', () =>
      HttpResponse.json({
        success: true,
        data: {
          appUserId: 'user-1',
          roles: ['IT_ADMIN'],
          employee: { id: 'it-1', fullName: 'IT Admin', departmentId: 'dep-1' }
        }
      })
    ),
    http.get('*/api/v1/departments', () =>
      HttpResponse.json({
        success: true,
        data: { items: [], pagination: { page: 1, pageSize: 100, totalItems: 0, totalPages: 1 } }
      })
    ),
    http.get('*/api/v1/it-substitutes', () =>
      HttpResponse.json({
        success: true,
        data: { items: [], pagination: { page: 1, pageSize: 100, totalItems: 0, totalPages: 1 } }
      })
    ),
    http.get(`*/api/v1/devices/${baseDevice.id}`, () => HttpResponse.json({ success: true, data: updatedDevice })),
    http.patch(`*/api/v1/devices/${baseDevice.id}`, async ({ request }) => {
      patchPayload = await request.json()
      return HttpResponse.json({ success: true, data: updatedDevice })
    })
  )

  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <DeviceLifecycleDialog device={baseDevice} action='edit' onClose={vi.fn()} />
    </QueryClientProvider>
  )

  expect(await screen.findByText(/Device data changed on the server/i)).toBeInTheDocument()
  const saveButton = screen.getByRole('button', { name: 'Save changes' })
  expect(saveButton).toBeDisabled()
  expect(patchPayload).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Reload latest data' }))

  await waitFor(() => {
    expect(screen.getByLabelText('Hostname')).toHaveValue('remote-updated-host')
    expect(screen.getByLabelText('Serial number')).toHaveValue('REMOTE-SERIAL')
    expect(saveButton).toBeEnabled()
  })

  fireEvent.change(screen.getByLabelText('Operating system'), { target: { value: 'macOS 15.2' } })
  fireEvent.click(saveButton)

  await waitFor(() =>
    expect(patchPayload).toEqual({
      expectedUpdatedAt: '2026-12-02T09:30:00.000Z',
      hostname: 'remote-updated-host',
      os: 'macOS 15.2',
      serialNumber: 'REMOTE-SERIAL',
      deviceType: 'LAP'
    })
  )
})
