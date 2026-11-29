import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { getDeviceGetQueryKey } from '~/shared/api/generated/operations/devices/device-get'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { DeviceDetail } from './components/device-detail'
import { DeviceActionDialog } from './components/device-forms'
import { deviceRecord, managedDepartment, devicePage, mountDevice, chooseDeviceHolder } from './device-action-fixtures'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
let current = { ...deviceRecord }
let departments: object[] = [managedDepartment]
let designations: object[] = []
let actor = 'it-1'
beforeEach(async () => {
  vi.resetAllMocks()
  current = { ...deviceRecord }
  departments = [managedDepartment]
  designations = []
  actor = 'it-1'
  await setAppLanguage('en', false)
  request.mockImplementation(async (config) => {
    if (config.method === 'POST') return { data: current }
    if (config.url?.endsWith('/me')) return { data: { employee: { id: actor }, roles: ['IT_ADMIN'] } }
    if (config.url?.endsWith('/unplaced-work-designations')) return devicePage(designations)
    if (config.url?.includes('/technical-members'))
      return devicePage([{ id: 'new-holder', fullName: 'New holder', code: 'E2', employmentStatus: 'WORKING' }])
    if (config.url?.endsWith('/departments')) return devicePage(departments)
    return { data: current }
  })
})
const posts = () => request.mock.calls.filter(([config]) => config.method === 'POST')
it.each(['AWAITING_RETURN', 'VOIDED', 'RETIRED'] as const)(
  'keeps a %s device readable without holder or retirement writes',
  async (custody) => {
    current.custody = custody
    mountDevice(<DeviceDetail id={current.id} onClose={vi.fn()} />)
    await screen.findByRole('heading', { name: current.assetCode })
    expect(screen.queryByRole('button', { name: 'Change holder' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retire device' })).not.toBeInTheDocument()
  }
)
it.each(['BROKEN', 'IN_REPAIR'] as const)(
  'does not hand over a %s device but permits retirement',
  async (condition) => {
    current.condition = condition
    mountDevice(<DeviceDetail id={current.id} onClose={vi.fn()} />)
    expect(await screen.findByRole('button', { name: 'Retire device' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Change holder' })).not.toBeInTheDocument()
  }
)
it('permits every authenticated IT Admin to hand over a usable device in stock', async () => {
  departments = []
  mountDevice(<DeviceDetail id={current.id} onClose={vi.fn()} />)
  expect(await screen.findByRole('button', { name: 'Change holder' })).toBeEnabled()
})
it.each(['assigned', 'substitute', 'foreign'] as const)(
  'uses the current holder department scope: %s',
  async (scope) => {
    current = {
      ...current,
      custody: 'ASSIGNED',
      holder: { id: 'old-holder', fullName: 'Old holder', employeeCode: 'E1' },
      currentDepartment: { id: 'managed-dept', name: 'Engineering' }
    }
    if (scope === 'foreign') actor = 'other-it'
    if (scope === 'substitute')
      departments = [{ ...managedDepartment, itAdmin: null, itSubstitute: { employee: { id: 'it-1' } } }]
    const { client } = mountDevice(<DeviceDetail id={current.id} onClose={vi.fn()} />)
    await waitFor(() => expect(client.isFetching()).toBe(0))
    expect(screen.queryByRole('button', { name: 'Change holder' }) !== null).toBe(scope !== 'foreign')
  }
)
it('accepts only the active usable designation for this unplaced device', async () => {
  current = { ...current, custody: 'ASSIGNED', holder: { id: 'old-holder', fullName: 'Holder', employeeCode: 'E1' } }
  designations = [{ workKind: 'DEVICE', workId: current.id, endedAt: null, designee: { id: 'it-1', usable: true } }]
  mountDevice(<DeviceDetail id={current.id} onClose={vi.fn()} />)
  expect(await screen.findByRole('button', { name: 'Change holder' })).toBeEnabled()
})

it.each(['other-device', 'ended', 'unusable'] as const)(
  'does not accept an invalid device designation: %s',
  async (reason) => {
    current = { ...current, custody: 'ASSIGNED', holder: { id: 'old-holder', fullName: 'Holder', employeeCode: 'E1' } }
    designations = [
      {
        workKind: 'DEVICE',
        workId: reason === 'other-device' ? 'another-device' : current.id,
        endedAt: reason === 'ended' ? '2026-11-29T00:00:00Z' : null,
        designee: { id: 'it-1', usable: reason !== 'unusable' }
      }
    ]
    const { client } = mountDevice(<DeviceDetail id={current.id} onClose={vi.fn()} />)
    await waitFor(() => expect(client.isFetching()).toBe(0))
    expect(screen.queryByRole('button', { name: 'Change holder' })).not.toBeInTheDocument()
  }
)

it('blocks retirement through a direct form submit after a fresh card reports an open return', async () => {
  current.custody = 'AWAITING_RETURN'
  const { client } = mountDevice(<DeviceActionDialog device={current} action='retire' onClose={vi.fn()} />)
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Remove machine' } })
  await waitFor(() => expect(client.isFetching()).toBe(0))
  const confirm = screen.getByRole('button', { name: 'Retire device' })
  expect(confirm).toBeDisabled()
  fireEvent.submit(confirm.closest('form')!)
  expect(posts()).toHaveLength(0)
})
it('blocks direct form submission when the current holder is outside the IT scope', async () => {
  current = {
    ...current,
    custody: 'ASSIGNED',
    holder: { id: 'old-holder', fullName: 'Holder', employeeCode: 'E1' },
    currentDepartment: { id: 'foreign-dept', name: 'Other department' }
  }
  mountDevice(<DeviceActionDialog device={current} action='holder' onClose={vi.fn()} />)
  await chooseDeviceHolder()
  fireEvent.change(await screen.findByLabelText('Previous holder software removal'), { target: { value: 'REMOVED' } })
  const confirm = screen.getByRole('button', { name: 'Change holder' })
  expect(confirm).toBeDisabled()
  fireEvent.submit(confirm.closest('form')!)
  expect(posts()).toHaveLength(0)
})
it('rechecks a stale holder form and blocks it when the machine becomes broken', async () => {
  const { client } = mountDevice(<DeviceActionDialog device={current} action='holder' onClose={vi.fn()} />)
  await chooseDeviceHolder()
  const confirm = screen.getByRole('button', { name: 'Change holder' })
  await waitFor(() => expect(confirm).toBeEnabled())
  current = { ...current, condition: 'BROKEN' }
  await client.refetchQueries({ queryKey: getDeviceGetQueryKey(current.id) })
  await waitFor(() => expect(confirm).toBeDisabled())
  fireEvent.submit(confirm.closest('form')!)
  expect(posts()).toHaveLength(0)
})
