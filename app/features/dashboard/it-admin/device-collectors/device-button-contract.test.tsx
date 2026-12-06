import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import { deviceRecord, mountDevice } from './device-action-fixtures'
import { DeviceActionDialog } from './components/device-forms'
import { DeviceLifecycleDialog, type DeviceLifecycleAction } from './components/device-lifecycle-dialog'
import { DeviceReturnCompletion } from './components/device-return-completion'

const state = vi.hoisted(() => ({
  ready: false,
  pending: false,
  request: vi.fn(),
  purpose: vi.fn(),
  reject: vi.fn(),
  keyed: false,
  holderLabel: 'Select holder'
}))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('~/shared/config/env', () => ({ env: { API_BASE_URL: '/backend' } }))
vi.mock('../shared/hooks/use-it-evidence-upload', () => ({
  useItEvidenceUpload: (purpose: string) => {
    state.purpose(purpose)
    return { ready: state.ready, pending: state.pending, ids: ['completed-device-proof'], reject: state.reject }
  }
}))
vi.mock('../shared/components/it-evidence-upload', () => ({ ItEvidenceUpload: () => <div /> }))
// Directory transport is outside this suite; select through the form's actual callbacks.
vi.mock('../shared/components/it-directory-lookup', () => ({
  ItDirectoryLookup: ({
    onSelect,
    onSelectDepartment
  }: {
    onSelect: (id: string) => void
    onSelectDepartment: (id: string) => void
  }) => (
    <button
      type='button'
      onClick={() => {
        onSelectDepartment('dept')
        onSelect('new-holder')
      }}
    >
      {state.holderLabel}
    </button>
  )
}))
vi.mock('./hooks/use-device-access', () => ({
  useDeviceAccess: () => ({
    authorized: true,
    employeeId: 'it-admin',
    canCompleteTask: () => true,
    canChangeHolder: true,
    canRetire: true,
    canReturn: true,
    canReplace: true,
    canChangeCondition: true,
    canVoid: true,
    managedDepartments: [{ id: 'dept' }],
    me: {},
    departments: {}
  })
}))
vi.mock('./hooks/use-device-feedback', () => ({
  useDeviceFeedback: () => ({ onSuccess: vi.fn(), onError: vi.fn() })
}))
vi.mock('./hooks/use-retirement-activations', () => ({
  RETIREMENT_ACTIVATION_DECISION_LIMIT: 50,
  useRetirementActivations: () => ({
    data: state.keyed
      ? [{ id: 'activation', application: { name: 'App' }, plan: { name: 'Key', keyBinding: 'DEVICE_KEY' } }]
      : [],
    isSuccess: true,
    isFetching: false
  })
}))
vi.mock('~/shared/api/generated/operations/devices/device-get', () => ({
  useDeviceGet: () => ({ data: { data: deviceRecord }, isFetching: false, isError: false }),
  getDeviceGetQueryKey: (id: string) => ['device', id]
}))
vi.mock('~/shared/api/generated/operations/devices/device-list', () => ({
  useDeviceList: () => ({ data: { data: { items: [{ ...deviceRecord, id: 'replacement' }] } } })
}))
vi.mock('~/shared/api/generated/operations/devices/device-holder-software-list', () => ({
  useDeviceHolderSoftwareList: () => ({ data: { data: { items: [] } } })
}))
vi.mock('~/shared/api/generated/operations/devices/device-activation-list', () => ({
  useDeviceActivationList: () => ({ data: { data: { items: [] } }, isPending: false, isError: false })
}))

const originalAdapter = apiClient.defaults.adapter
beforeEach(() => {
  state.ready = false
  state.pending = false
  state.keyed = false
  state.purpose.mockClear()
  state.request.mockReset()
  apiClient.defaults.adapter = async (config) => {
    state.request(config.method, config.url, JSON.parse(config.data as string))
    return { config, status: 201, statusText: 'Created', headers: {}, data: { data: {} } }
  }
})
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
})

const evidence = { evidenceDocumentIds: ['completed-device-proof'] }
const lifecycleCases: { action: DeviceLifecycleAction; button: string; route: string; body: object }[] = [
  {
    action: 'return',
    button: 'returnToStock',
    route: 'returns',
    body: { condition: 'USABLE', softwareRemoval: { outcome: 'NOT_REMOVABLE' } }
  },
  {
    action: 'replace',
    button: 'replaceDevice',
    route: 'replacements',
    body: {
      replacementDeviceId: 'replacement',
      condition: 'USABLE',
      softwareRemoval: { outcome: 'NOT_REMOVABLE' },
      collectorInstalled: false
    }
  },
  { action: 'condition', button: 'changeCondition', route: 'condition-changes', body: { condition: 'BROKEN' } },
  { action: 'void', button: 'voidDevice', route: 'voids', body: {} }
]
function prepareLifecycle(action: DeviceLifecycleAction) {
  mountDevice(<DeviceLifecycleDialog device={deviceRecord} action={action} onClose={vi.fn()} />)
  if (action === 'return' || action === 'replace')
    fireEvent.change(screen.getByLabelText('softwareRemoval'), { target: { value: 'NOT_REMOVABLE' } })
  if (action === 'replace')
    fireEvent.change(screen.getByLabelText('replacementDevice'), { target: { value: 'replacement' } })
  if (action === 'condition') fireEvent.change(screen.getByLabelText('condition'), { target: { value: 'BROKEN' } })
}
async function expectRequest(path: string, body: object) {
  await waitFor(() =>
    expect(state.request).toHaveBeenCalledExactlyOnceWith('post', `/backend/api/v1/${path}`, { ...evidence, ...body })
  )
  expect(state.purpose).toHaveBeenCalledWith('DEVICE_EVIDENCE')
}

describe('device evidence buttons against PR #157 route table', () => {
  it.each(lifecycleCases)(
    '$action submits exact generated endpoint and completed proof without optional text',
    async ({ action, button, route, body }) => {
      state.ready = true
      prepareLifecycle(action)
      fireEvent.click(screen.getByRole('button', { name: button }))
      await expectRequest(`devices/device-1/${route}`, body)
    }
  )
  it.each(lifecycleCases)('$action blocks incomplete upload including direct form submit', async ({ action }) => {
    state.pending = true
    prepareLifecycle(action)
    const submit = document.querySelector<HTMLButtonElement>('button[type="submit"]')!
    expect(submit).toBeDisabled()
    await act(async () => {
      fireEvent.submit(submit.closest('form')!)
    })
    expect(state.request).not.toHaveBeenCalled()
  })
  it('holder change submits proof without optional note', async () => {
    state.ready = true
    mountDevice(<DeviceActionDialog device={deviceRecord} action='holder' onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Select holder' }))
    fireEvent.click(screen.getByRole('button', { name: 'holder' }))
    await expectRequest('devices/device-1/holder-changes', {
      holderEmployeeId: 'new-holder',
      collectorInstalled: false
    })
  })
  it.each(['holder', 'retire'] as const)('%s blocks missing proof despite otherwise valid input', async (action) => {
    mountDevice(<DeviceActionDialog device={deviceRecord} action={action} onClose={vi.fn()} />)
    if (action === 'holder') fireEvent.click(screen.getByRole('button', { name: 'Select holder' }))
    const submit = screen.getByRole('button', { name: action })
    expect(submit).toBeDisabled()
    await act(async () => {
      fireEvent.submit(submit.closest('form')!)
    })
    expect(state.request).not.toHaveBeenCalled()
  })
  it.each(['DISPOSED', 'LOST'])(
    'retire %s submits proof with optional reason absent and explicit activation release',
    async (kind) => {
      state.ready = true
      state.keyed = true
      mountDevice(<DeviceActionDialog device={deviceRecord} action='retire' onClose={vi.fn()} />)
      fireEvent.change(screen.getByLabelText('retirementKind'), { target: { value: kind } })
      expect(screen.getByRole('button', { name: 'retire' })).toBeDisabled()
      fireEvent.change(screen.getByLabelText('App · Key'), { target: { value: 'RETURN_TO_LOT' } })
      fireEvent.click(screen.getByRole('button', { name: 'retire' }))
      await expectRequest('devices/device-1/retirements', {
        retirementKind: kind,
        activationDecisions: [{ activationId: 'activation', licenseRelease: 'RETURN_TO_LOT' }]
      })
    }
  )
  const task = {
    id: 'return-task',
    device: { id: 'device-1', assetCode: 'LAP-26-0001', hostname: 'laptop' },
    employee: { id: 'leaver', fullName: 'Leaver' },
    waiting: false
  } as Parameters<typeof DeviceReturnCompletion>[0]['task']
  it.each(['RECEIVED', 'NOT_RECOVERED'])('complete return %s submits proof without optional notes', async (outcome) => {
    state.ready = true
    mountDevice(<DeviceReturnCompletion task={task} onClose={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('returnOutcome'), { target: { value: outcome } })
    if (outcome === 'RECEIVED')
      fireEvent.change(screen.getByLabelText('softwareRemoval'), { target: { value: 'NOT_REMOVABLE' } })
    fireEvent.click(screen.getByRole('button', { name: 'completeReturnTask' }))
    await expectRequest('device-return-tasks/return-task/completion', {
      outcome,
      ...(outcome === 'RECEIVED' ? { condition: 'USABLE', softwareRemoval: { outcome: 'NOT_REMOVABLE' } } : {})
    })
  })
  it.each(['RECEIVED', 'NOT_RECOVERED'])('complete return %s blocks incomplete proof', async (outcome) => {
    mountDevice(<DeviceReturnCompletion task={task} onClose={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('returnOutcome'), { target: { value: outcome } })
    if (outcome === 'RECEIVED')
      fireEvent.change(screen.getByLabelText('softwareRemoval'), { target: { value: 'REMOVED' } })
    const submit = screen.getByRole('button', { name: 'completeReturnTask' })
    expect(submit).toBeDisabled()
    await act(async () => {
      fireEvent.submit(submit.closest('form')!)
    })
    expect(state.request).not.toHaveBeenCalled()
  })
})
