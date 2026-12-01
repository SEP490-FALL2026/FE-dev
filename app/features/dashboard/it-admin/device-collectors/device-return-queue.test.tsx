import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { DeviceReturnQueue } from './components/device-return-queue'
import { managedDepartment, devicePage, mountDevice } from './device-action-fixtures'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)

const baseTask = {
  id: 'task-1',
  device: { id: 'dev-1', assetCode: 'LAP-26-0001', hostname: 'alice-laptop' },
  employee: { id: 'emp-departing', employeeCode: 'E10', fullName: 'Alice Departing' },
  offboardingCaseId: 'off-1',
  department: { id: 'managed-dept', name: 'Engineering' },
  actingItAdmins: [{ id: 'it-1', employeeCode: 'IT1', fullName: 'IT One' }],
  waiting: false,
  dueOn: '2026-12-05',
  overdue: true,
  state: 'OPEN' as const,
  handledAt: null
}

let tasks = [baseTask]
let actor = 'it-1'

beforeEach(async () => {
  vi.resetAllMocks()
  tasks = [baseTask]
  actor = 'it-1'
  await setAppLanguage('en', false)
  request.mockImplementation(async (config) => {
    if (config.url?.endsWith('/me')) return { data: { employee: { id: actor }, roles: ['IT_ADMIN'] } }
    if (config.url?.endsWith('/departments')) return devicePage([managedDepartment])
    if (config.url?.includes('/device-return-tasks') && config.method === 'GET') return devicePage(tasks)
    if (config.url?.includes('/holder-software')) return devicePage([])
    if (config.url?.includes('/device-activations'))
      return devicePage([
        {
          id: 'act-key-1',
          device: {
            id: 'dev-1',
            assetCode: 'LAP-26-0001',
            hostname: 'alice-laptop',
            custody: 'AWAITING_RETURN',
            condition: 'USABLE'
          },
          plan: { id: 'plan-k4', name: 'Office LTSC', keyBinding: 'DEVICE_KEY' },
          application: { id: 'app-1', name: 'Microsoft Office' },
          licenseKey: { id: 'k-1', masked: 'XXXX-9999' },
          lotId: 'lot-1',
          origin: 'MANUAL',
          activatedOn: '2026-10-01',
          deactivatedOn: null,
          endCause: null,
          licenseReleased: null,
          overActivationCap: false,
          needsKeyReplacement: false
        }
      ])
    return { data: { task: { ...baseTask, state: 'RECEIVED' } } }
  })
})

it('completes RECEIVED return task with condition and softwareRemoval', async () => {
  mountDevice(<DeviceReturnQueue />)
  const openBtn = await screen.findByRole('button', { name: 'Complete return task' })
  fireEvent.click(openBtn)
  fireEvent.change(await screen.findByLabelText('Previous holder software removal'), { target: { value: 'REMOVED' } })
  const submitButtons = screen.getAllByRole('button', { name: 'Complete return task' })
  fireEvent.click(submitButtons[submitButtons.length - 1])
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: expect.stringContaining('/device-return-tasks/task-1/completion'),
        data: {
          outcome: 'RECEIVED',
          condition: 'USABLE',
          softwareRemoval: { outcome: 'REMOVED' }
        }
      }),
      undefined
    )
  )
})

it('requires reason and activationDecisions when completing NOT_RECOVERED', async () => {
  mountDevice(<DeviceReturnQueue />)
  fireEvent.click(await screen.findByRole('button', { name: 'Complete return task' }))
  fireEvent.change(await screen.findByLabelText('Return outcome'), { target: { value: 'NOT_RECOVERED' } })
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Lost during travel' } })
  const submitButtons = screen.getAllByRole('button', { name: 'Complete return task' })
  expect(submitButtons[submitButtons.length - 1]).toBeDisabled()
  fireEvent.change(await screen.findByLabelText('Microsoft Office · Office LTSC'), {
    target: { value: 'LOST_WITH_DEVICE' }
  })
  fireEvent.click(submitButtons[submitButtons.length - 1])
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: expect.stringContaining('/device-return-tasks/task-1/completion'),
        data: {
          outcome: 'NOT_RECOVERED',
          reason: 'Lost during travel',
          activationDecisions: [{ activationId: 'act-key-1', licenseRelease: 'LOST_WITH_DEVICE' }]
        }
      }),
      undefined
    )
  )
})

it('blocks departing employee from completing their own return task and hides action when waiting', async () => {
  actor = 'emp-departing'
  tasks = [
    { ...baseTask, id: 'task-self', employee: { id: 'emp-departing', employeeCode: 'E10', fullName: 'Self IT' } },
    { ...baseTask, id: 'task-wait', waiting: true, actingItAdmins: [] }
  ]
  mountDevice(<DeviceReturnQueue />)
  await screen.findByText('Self IT')
  expect(screen.queryByRole('button', { name: 'Complete return task' })).not.toBeInTheDocument()
  expect(screen.getByText(/Waiting for Super Admin designation/)).toBeInTheDocument()
})
