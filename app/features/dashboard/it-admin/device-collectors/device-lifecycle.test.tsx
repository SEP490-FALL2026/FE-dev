import { fireEvent, screen, waitFor } from '@testing-library/react'
import { AxiosError } from 'axios'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { DeviceDetail } from './components/device-detail'
import { DeviceInitialRecordDialog } from './components/device-initial-record-dialog'
import { DeviceLifecycleDialog } from './components/device-lifecycle-dialog'
import { deviceRecord, managedDepartment, devicePage, mountDevice } from './device-action-fixtures'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)

const makeAxiosError = (status: number, code: string) =>
  new AxiosError(code, String(status), undefined, undefined, {
    status,
    statusText: code,
    headers: {},
    config: {} as never,
    data: { error: { code } }
  })

let current = { ...deviceRecord }

beforeEach(async () => {
  vi.resetAllMocks()
  current = {
    ...deviceRecord,
    updatedAt: '2026-12-01T08:00:00.000Z',
    serialNumber: 'SN-100',
    assetCodeOrigin: 'GENERATED' as const,
    collectorInstalled: false
  }
  await setAppLanguage('en', false)
  request.mockImplementation(async (config) => {
    if (config.url?.endsWith('/me')) return { data: { employee: { id: 'it-1' }, roles: ['IT_ADMIN'] } }
    if (config.url?.endsWith('/departments')) return devicePage([managedDepartment])
    if (config.url?.includes('/holder-software'))
      return devicePage([
        { assignmentId: 'a-1', applicationName: 'Figma', planName: 'Pro', grantedOn: '2026-01-01', endsOn: null }
      ])
    if (config.url?.includes('/device-activations'))
      return devicePage([
        {
          id: 'act-1',
          device: {
            id: current.id,
            assetCode: current.assetCode,
            hostname: current.hostname,
            custody: 'ASSIGNED',
            condition: 'USABLE'
          },
          plan: { id: 'plan-1', name: 'Office LTSC', keyBinding: 'DEVICE_KEY' },
          application: { id: 'app-1', name: 'Microsoft Office' },
          licenseKey: { id: 'key-1', masked: 'XXXX-1234' },
          lotId: 'lot-1',
          origin: 'MANUAL',
          activatedOn: '2026-11-01',
          deactivatedOn: null,
          endCause: null,
          licenseReleased: null,
          overActivationCap: false,
          needsKeyReplacement: false
        }
      ])
    if (config.url?.endsWith('/devices') && config.method === 'GET')
      return devicePage([
        {
          ...current,
          id: 'replacement-1',
          assetCode: 'LAP-26-0099',
          hostname: 'stock-laptop',
          custody: 'IN_STOCK',
          condition: 'USABLE'
        }
      ])
    return { data: current }
  })
})

it('sends legacy assetCode and serialNumber on initial record creation', async () => {
  mountDevice(<DeviceInitialRecordDialog onClose={vi.fn()} />)
  fireEvent.change(screen.getByLabelText('Legacy asset code (optional)'), { target: { value: 'OLD-LAP-01' } })
  fireEvent.change(screen.getByLabelText('Hostname'), { target: { value: 'legacy-host' } })
  fireEvent.change(screen.getByLabelText('Operating system'), { target: { value: 'Windows 11' } })
  fireEvent.change(screen.getByLabelText('Serial number'), { target: { value: 'SN-LEGACY-1' } })
  const saveButton = screen.getByRole('button', { name: 'Save' })
  await waitFor(() => expect(saveButton).toBeEnabled())
  fireEvent.click(saveButton)
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: expect.stringContaining('/device-initial-records'),
        data: expect.objectContaining({
          assetCode: 'OLD-LAP-01',
          hostname: 'legacy-host',
          os: 'Windows 11',
          serialNumber: 'SN-LEGACY-1'
        })
      }),
      undefined
    )
  )
})

it('sends expectedUpdatedAt on edit and preserves draft on DEVICE.STALE', async () => {
  request.mockImplementation(async (config) => {
    if (config.method === 'PATCH') throw makeAxiosError(409, 'DEVICE.STALE')
    if (config.url?.endsWith('/me')) return { data: { employee: { id: 'it-1' }, roles: ['IT_ADMIN'] } }
    if (config.url?.endsWith('/departments')) return devicePage([managedDepartment])
    return { data: current }
  })
  mountDevice(<DeviceLifecycleDialog device={current as never} action='edit' onClose={vi.fn()} />)
  const hostInput = await screen.findByLabelText('Hostname')
  fireEvent.change(hostInput, { target: { value: 'updated-host' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'PATCH',
        data: expect.objectContaining({
          expectedUpdatedAt: '2026-12-01T08:00:00.000Z',
          hostname: 'updated-host'
        })
      }),
      undefined
    )
  )
  expect(await screen.findByRole('button', { name: 'Reload latest data' })).toBeInTheDocument()
  expect((screen.getByLabelText('Hostname') as HTMLInputElement).value).toBe('updated-host')
})

it('submits return-to-stock with holder personal software check and removal note', async () => {
  current = {
    ...current,
    custody: 'ASSIGNED',
    holder: { id: 'emp-1', fullName: 'Alice', employeeCode: 'E1' },
    currentDepartment: { id: 'managed-dept', name: 'Engineering' }
  }
  mountDevice(<DeviceLifecycleDialog device={current as never} action='return' onClose={vi.fn()} />)
  expect(await screen.findByText(/Figma · Pro/)).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Previous holder software removal'), { target: { value: 'NOT_REMOVABLE' } })
  expect(screen.getByRole('button', { name: 'Return to stock' })).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Encrypted disk' } })
  fireEvent.click(screen.getByRole('button', { name: 'Return to stock' }))
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: expect.stringContaining(`/devices/${current.id}/returns`),
        data: {
          condition: 'USABLE',
          softwareRemoval: { outcome: 'NOT_REMOVABLE', note: 'Encrypted disk' }
        }
      }),
      undefined
    )
  )
})

it('requires activation MOVE/STAY decisions during device replacement', async () => {
  current = {
    ...current,
    custody: 'ASSIGNED',
    holder: { id: 'emp-1', fullName: 'Alice', employeeCode: 'E1' },
    currentDepartment: { id: 'managed-dept', name: 'Engineering' }
  }
  mountDevice(<DeviceLifecycleDialog device={current as never} action='replace' onClose={vi.fn()} />)
  await screen.findByText(/Microsoft Office · Office LTSC/)
  fireEvent.change(screen.getByLabelText('Replacement device in stock'), { target: { value: 'replacement-1' } })
  fireEvent.change(screen.getByLabelText('Previous holder software removal'), { target: { value: 'REMOVED' } })
  expect(screen.getByRole('button', { name: 'Replace device' })).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Microsoft Office · Office LTSC'), { target: { value: 'MOVE' } })
  fireEvent.click(screen.getByRole('button', { name: 'Replace device' }))
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: expect.stringContaining(`/devices/${current.id}/replacements`),
        data: expect.objectContaining({
          replacementDeviceId: 'replacement-1',
          activations: [{ activationId: 'act-1', action: 'MOVE' }]
        })
      }),
      undefined
    )
  )
})

it('enables collector on NO_COLLECTOR open registration and shows not-required notice', async () => {
  current = {
    ...current,
    custody: 'ASSIGNED',
    state: 'NO_COLLECTOR',
    collectorInstalled: false,
    registrationId: 'reg-1',
    holder: { id: 'emp-1', fullName: 'Alice', employeeCode: 'E1' },
    currentDepartment: { id: 'managed-dept', name: 'Engineering' }
  }
  mountDevice(<DeviceDetail id={current.id} onClose={vi.fn()} />)
  expect(
    await screen.findByText(
      'Collector is not installed on this registration, so holder acknowledgement is not required.'
    )
  ).toBeInTheDocument()
  const btn = await screen.findByRole('button', { name: 'Enable collector' })
  fireEvent.click(btn)
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: expect.stringContaining('/device-registrations/reg-1/collector-installation')
      }),
      undefined
    )
  )
})
