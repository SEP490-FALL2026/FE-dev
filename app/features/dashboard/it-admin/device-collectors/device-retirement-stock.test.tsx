import { fireEvent, screen, waitFor } from '@testing-library/react'
import { AxiosError } from 'axios'
import { beforeEach, expect, it, vi } from 'vitest'
import type { DeviceActivationPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/devices'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { DeviceActionDialog } from './components/device-forms'
import { DeviceReturnCompletion } from './components/device-return-completion'
import { devicePage, deviceRecord, managedDepartment, mountDevice } from './device-action-fixtures'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
const readActivations = vi.fn<(page: number) => Promise<ReturnType<typeof activationPage>>>()
const activation = (id: string, bundled = false): DeviceActivationPageResponseDtoDataItemsItem => ({
  id,
  device: {
    id: deviceRecord.id,
    assetCode: deviceRecord.assetCode,
    custody: 'IN_STOCK',
    condition: 'USABLE'
  },
  plan: { id: `plan-${id}`, name: `Plan ${id}`, keyBinding: bundled ? 'DEVICE_BUNDLED' : 'DEVICE_KEY' },
  application: { id: `app-${id}`, name: `App ${id}` },
  licenseKey: bundled ? null : { id: `key-${id}`, masked: 'XXXX-1234', withdrawn: false },
  lotId: bundled ? null : 'lot-1',
  origin: 'OPERATION',
  activatedOn: '2026-11-01',
  deactivatedOn: null,
  endCause: null,
  licenseReleased: null,
  overActivationCap: false,
  needsKeyReplacement: false
})
function activationPage(items: DeviceActivationPageResponseDtoDataItemsItem[], page = 1, totalPages = 1) {
  return {
    data: { items, pagination: { page, pageSize: 50, totalPages, totalItems: totalPages > 1 ? 51 : items.length } }
  }
}
const posts = () => request.mock.calls.filter(([config]) => config.method === 'POST')
const unavailable = () =>
  new AxiosError('Unavailable', '503', undefined, undefined, {
    status: 503,
    statusText: 'Unavailable',
    headers: {},
    config: {} as never,
    data: { error: { code: 'SERVICE_UNAVAILABLE' } }
  })
function openRetirement() {
  const view = mountDevice(<DeviceActionDialog device={deviceRecord} action='retire' onClose={vi.fn()} />)
  fireEvent.change(screen.getByLabelText('Retirement kind'), { target: { value: 'LOST' } })
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Lost laptop' } })
  return { ...view, retire: screen.getByRole('button', { name: 'Retire device' }) }
}

beforeEach(async () => {
  vi.resetAllMocks()
  await setAppLanguage('en', false)
  readActivations.mockResolvedValue(activationPage([]))
  request.mockImplementation(async (config) => {
    if (config.url?.endsWith('/me')) return { data: { employee: { id: 'it-1' }, roles: ['IT_ADMIN'] } }
    if (config.url?.endsWith('/departments')) return devicePage([managedDepartment])
    if (config.url?.includes('/device-activations')) return readActivations(Number(config.params?.page ?? 1))
    return { data: deviceRecord }
  })
})

it('blocks retirement while activations load instead of treating an unknown list as no licenses', async () => {
  let resolvePage!: (page: ReturnType<typeof activationPage>) => void
  readActivations.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolvePage = resolve
      })
  )
  const { retire, client } = openRetirement()
  await waitFor(() => expect(readActivations).toHaveBeenCalled())
  await waitFor(() =>
    expect(
      client.isFetching({
        predicate: (query) => !String(query.queryKey[0]).includes('/device-activations')
      })
    ).toBe(0)
  )
  expect(retire).toBeDisabled()
  fireEvent.submit(retire.closest('form')!)
  expect(posts()).toHaveLength(0)
  resolvePage(activationPage([]))
  await waitFor(() => expect(retire).toBeEnabled())
})

it('keeps retirement blocked after activation failure and allows an explicit retry before submitting', async () => {
  readActivations.mockRejectedValueOnce(unavailable()).mockResolvedValue(activationPage([]))
  const { retire } = openRetirement()
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  expect(retire).toBeDisabled()
  fireEvent.submit(retire.closest('form')!)
  expect(posts()).toHaveLength(0)
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await waitFor(() => expect(retire).toBeEnabled())
  fireEvent.click(retire)
  await waitFor(() => expect(posts()).toHaveLength(1))
  expect(posts()[0][0].data).toEqual({ reason: 'Lost laptop', retirementKind: 'LOST' })
})

it('loads later activation pages and submits the explicit lost-license decision', async () => {
  const firstPage = Array.from({ length: 50 }, (_, index) => activation(`bundled-${index}`, true))
  readActivations.mockImplementation(async (page) =>
    page === 1 ? activationPage(firstPage, 1, 2) : activationPage([activation('old-license')], 2, 2)
  )
  const { retire } = openRetirement()
  const release = await screen.findByLabelText('App old-license · Plan old-license')
  expect(retire).toBeDisabled()
  fireEvent.change(release, { target: { value: 'LOST_WITH_DEVICE' } })
  await waitFor(() => expect(retire).toBeEnabled())
  fireEvent.click(retire)
  await waitFor(() => expect(posts()).toHaveLength(1))
  expect(posts()[0][0].data).toEqual({
    reason: 'Lost laptop',
    retirementKind: 'LOST',
    activationDecisions: [{ activationId: 'old-license', licenseRelease: 'LOST_WITH_DEVICE' }]
  })
})

it('does not submit a partial activation list when a later page fails', async () => {
  readActivations.mockImplementation(async (page) => {
    if (page === 2) throw unavailable()
    return activationPage(
      Array.from({ length: 50 }, (_, index) => activation(`bundled-${index}`, true)),
      1,
      2
    )
  })
  const { retire } = openRetirement()
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  expect(retire).toBeDisabled()
  fireEvent.submit(retire.closest('form')!)
  expect(posts()).toHaveLength(0)
})

it('preserves the license on a later page when completing a not-recovered device return', async () => {
  readActivations.mockImplementation(async (page) =>
    page === 1
      ? activationPage(
          Array.from({ length: 50 }, (_, index) => activation(`bundled-${index}`, true)),
          1,
          2
        )
      : activationPage([activation('lost-on-return')], 2, 2)
  )
  mountDevice(
    <DeviceReturnCompletion
      task={{
        id: 'return-task',
        device: { id: deviceRecord.id, assetCode: deviceRecord.assetCode, hostname: deviceRecord.hostname },
        employee: { id: 'departing', employeeCode: 'E1', fullName: 'Departing employee' },
        offboardingCaseId: 'offboarding-1',
        department: { id: managedDepartment.id, name: managedDepartment.name },
        actingItAdmins: [{ id: 'it-1', fullName: 'IT Admin', bySubstitute: false }],
        waiting: false,
        dueOn: '2026-12-01',
        overdue: true,
        state: 'OPEN',
        handledAt: null
      }}
      onClose={vi.fn()}
    />
  )
  fireEvent.change(screen.getByLabelText('Return outcome'), { target: { value: 'NOT_RECOVERED' } })
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Lost laptop' } })
  const submit = screen.getByRole('button', { name: 'Complete return task' })
  const choice = await screen.findByLabelText('App lost-on-return · Plan lost-on-return')
  expect(submit).toBeDisabled()
  fireEvent.change(choice, { target: { value: 'LOST_WITH_DEVICE' } })
  await waitFor(() => expect(submit).toBeEnabled())
  fireEvent.click(submit)
  await waitFor(() => expect(posts()).toHaveLength(1))
  expect(posts()[0][0].data).toEqual({
    outcome: 'NOT_RECOVERED',
    reason: 'Lost laptop',
    activationDecisions: [{ activationId: 'lost-on-return', licenseRelease: 'LOST_WITH_DEVICE' }]
  })
})
