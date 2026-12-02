import { fireEvent, screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { DeviceActivations } from './components/device-activations'
import { deviceRecord, managedDepartment, devicePage, mountDevice } from './device-action-fixtures'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
vi.spyOn(toast, 'warning').mockImplementation(() => '')
const request = vi.mocked(customAxios)

const activations = [
  {
    id: 'act-key',
    device: {
      id: deviceRecord.id,
      assetCode: deviceRecord.assetCode,
      hostname: deviceRecord.hostname,
      custody: 'IN_STOCK',
      condition: 'USABLE'
    },
    plan: { id: 'plan-key', name: 'Office LTSC', keyBinding: 'DEVICE_KEY' },
    application: { id: 'app-1', name: 'Microsoft Office' },
    licenseKey: { id: 'key-1', masked: 'XXXX-1111' },
    lotId: 'lot-1',
    origin: 'MANUAL',
    activatedOn: '2026-11-01',
    deactivatedOn: null,
    endCause: null,
    licenseReleased: null,
    overActivationCap: false,
    needsKeyReplacement: false
  },
  {
    id: 'act-bundled',
    device: {
      id: deviceRecord.id,
      assetCode: deviceRecord.assetCode,
      hostname: deviceRecord.hostname,
      custody: 'IN_STOCK',
      condition: 'USABLE'
    },
    plan: { id: 'plan-bundled', name: 'Windows OEM', keyBinding: 'DEVICE_BUNDLED' },
    application: { id: 'app-2', name: 'Windows 11 Pro' },
    licenseKey: null,
    lotId: null,
    origin: 'BUNDLED',
    activatedOn: '2026-11-01',
    deactivatedOn: null,
    endCause: null,
    licenseReleased: null,
    overActivationCap: false,
    needsKeyReplacement: false
  }
]

beforeEach(async () => {
  vi.resetAllMocks()
  await setAppLanguage('en', false)
  request.mockImplementation(async (config) => {
    if (config.url?.endsWith('/me')) return { data: { employee: { id: 'it-1' }, roles: ['IT_ADMIN'] } }
    if (config.url?.endsWith('/departments')) return devicePage([managedDepartment])
    if (config.url?.includes('/device-activations') && config.method === 'GET') return devicePage(activations)
    if (config.url?.includes('/plans'))
      return devicePage([
        {
          id: 'plan-acc',
          applicationName: 'JetBrains',
          name: 'Individual',
          provisioningType: 'K4',
          keyBinding: 'ACCOUNT'
        },
        {
          id: 'plan-key',
          applicationName: 'Microsoft Office',
          name: 'Office LTSC',
          provisioningType: 'K4',
          keyBinding: 'DEVICE_KEY'
        },
        {
          id: 'plan-bundled',
          applicationName: 'Windows 11 Pro',
          name: 'Windows OEM',
          provisioningType: 'K4',
          keyBinding: 'DEVICE_BUNDLED'
        }
      ])
    if (config.url?.includes('/license-lots'))
      return devicePage([{ id: 'lot-1', purchasedOn: '2026-11-01', purpose: 'STOCK', free: 3, licenseCount: 5 }])
    if (config.url?.includes('/license-keys'))
      return devicePage([
        {
          id: 'key-1',
          masked: 'XXXX-1111',
          status: 'IN_STORE',
          withdrawnAt: null,
          activationsUsed: 5,
          maxActivations: 5,
          openActivations: 2,
          capReached: true,
          updatedAt: '2026-11-01T00:00:00.000Z'
        }
      ])
    if (config.url?.includes('/activations') && config.method === 'POST')
      return { data: { activation: activations[0], activationsUsed: 6, maxActivations: 5, overActivationCap: true } }
    if (config.url?.endsWith('/devices') && config.method === 'GET')
      return devicePage([
        {
          ...deviceRecord,
          id: 'target-dev',
          assetCode: 'LAP-26-0002',
          hostname: 'target-host',
          custody: 'IN_STOCK',
          condition: 'USABLE'
        }
      ])
    return { data: {} }
  })
})

it('only offers DEVICE_KEY and DEVICE_BUNDLED plans and warns on overActivationCap=true', async () => {
  mountDevice(<DeviceActivations device={deviceRecord as never} onClose={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Activate device software' }))
  const planSelect = await screen.findByLabelText('Device-bound K4 plan')
  expect(screen.queryByText(/JetBrains/)).not.toBeInTheDocument()
  fireEvent.change(planSelect, { target: { value: 'plan-key' } })
  fireEvent.change(await screen.findByLabelText('License lot'), { target: { value: 'lot-1' } })
  fireEvent.change(await screen.findByLabelText('License key'), { target: { value: 'key-1' } })
  const submitButtons = screen.getAllByRole('button', { name: 'Activate device software' })
  fireEvent.click(submitButtons[submitButtons.length - 1])
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: expect.stringContaining(`/devices/${deviceRecord.id}/activations`),
        data: { planId: 'plan-key', licenseKeyId: 'key-1' }
      }),
      undefined
    )
  )
  expect(toast.warning).toHaveBeenCalled()
})

it('activates DEVICE_BUNDLED without sending licenseKeyId and only allows Move on DEVICE_KEY', async () => {
  mountDevice(<DeviceActivations device={deviceRecord as never} onClose={vi.fn()} />)
  await screen.findByText(/Windows 11 Pro · Windows OEM/)
  expect(screen.getAllByRole('button', { name: 'Move to another device' })).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Activate device software' }))
  fireEvent.change(await screen.findByLabelText('Device-bound K4 plan'), { target: { value: 'plan-bundled' } })
  const submitButtons = screen.getAllByRole('button', { name: 'Activate device software' })
  fireEvent.click(submitButtons[submitButtons.length - 1])
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        data: { planId: 'plan-bundled' }
      }),
      undefined
    )
  )
})

it('moves DEVICE_KEY activation to an eligible usable device', async () => {
  mountDevice(<DeviceActivations device={deviceRecord as never} onClose={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Move to another device' }))
  fireEvent.change(await screen.findByLabelText('Target device (usable)'), { target: { value: 'target-dev' } })
  const moveButtons = screen.getAllByRole('button', { name: 'Move to another device' })
  fireEvent.click(moveButtons[moveButtons.length - 1])
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: expect.stringContaining('/device-activations/act-key/moves'),
        data: { targetDeviceId: 'target-dev' }
      }),
      undefined
    )
  )
})
