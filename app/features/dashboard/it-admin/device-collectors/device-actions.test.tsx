import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { DeviceCreateDialog, DeviceActionDialog } from './components/device-forms'
import { deviceRecord, managedDepartment, devicePage, mountDevice, chooseDeviceHolder } from './device-action-fixtures'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
beforeEach(async () => {
  vi.resetAllMocks()
  await setAppLanguage('en', false)
  request.mockImplementation(async (config) => {
    if (config.method === 'POST') return { data: deviceRecord }
    if (config.url?.endsWith('/me')) return { data: { employee: { id: 'it-1' }, roles: ['IT_ADMIN'] } }
    if (config.url?.endsWith('/departments')) return devicePage([managedDepartment])
    if (config.url?.includes('/device-activations')) return devicePage([])
    if (config.url?.includes('/technical-members'))
      return devicePage([{ id: 'new-holder', fullName: 'New holder', code: 'E2', employmentStatus: 'WORKING' }])
    return { data: deviceRecord }
  })
})
const posts = () => request.mock.calls.filter(([config]) => config.method === 'POST')
it('creates a typed machine for a managed recipient and leaves the asset code to the server', async () => {
  mountDevice(<DeviceCreateDialog onClose={vi.fn()} />)
  expect(screen.queryByLabelText('Asset code')).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Hostname'), { target: { value: 'workstation' } })
  fireEvent.change(screen.getByLabelText('Operating system'), { target: { value: 'Windows' } })
  await chooseDeviceHolder()
  fireEvent.click(screen.getByRole('button', { name: 'Create device' }))
  await waitFor(() => expect(posts()).toHaveLength(1))
  expect(posts()[0][0].data).toEqual({
    deviceType: 'LAP',
    hostname: 'workstation',
    os: 'Windows',
    holderEmployeeId: 'new-holder',
    collectorInstalled: false
  })
})
it('changes the holder and retires only after an eligible explicit submission', async () => {
  const view = mountDevice(<DeviceActionDialog device={deviceRecord} action='holder' onClose={vi.fn()} />)
  await chooseDeviceHolder()
  const confirm = screen.getByRole('button', { name: 'Change holder' })
  await waitFor(() => expect(confirm).toBeEnabled())
  expect(posts()).toHaveLength(0)
  fireEvent.click(confirm)
  await waitFor(() => expect(posts()).toHaveLength(1))
  expect(posts()[0][0].data).toEqual({ holderEmployeeId: 'new-holder', collectorInstalled: false })
  view.unmount()
  mountDevice(<DeviceActionDialog device={deviceRecord} action='retire' onClose={vi.fn()} />)
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Hardware replacement' } })
  const retire = screen.getByRole('button', { name: 'Retire device' })
  await waitFor(() => expect(retire).toBeEnabled())
  expect(posts()).toHaveLength(1)
  fireEvent.click(retire)
  await waitFor(() => expect(posts()).toHaveLength(2))
  expect(posts()[1][0].data).toEqual({ reason: 'Hardware replacement' })
})
