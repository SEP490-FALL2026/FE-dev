import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DeviceReturnCompletion } from './device-return-completion'

const state = vi.hoisted(() => ({ ready: false, complete: vi.fn(), reject: vi.fn() }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('../../shared/hooks/use-it-evidence-upload', () => ({
  useItEvidenceUpload: (purpose: string) => {
    expect(purpose).toBe('DEVICE_EVIDENCE')
    return { ready: state.ready, pending: false, ids: ['completed-device-proof'], reject: state.reject }
  }
}))
vi.mock('../../shared/components/it-evidence-upload', () => ({ ItEvidenceUpload: () => <div /> }))
vi.mock('../hooks/use-device-access', () => ({
  useDeviceAccess: () => ({ authorized: true, employeeId: 'it-admin', canCompleteTask: () => true })
}))
vi.mock('../hooks/use-device-feedback', () => ({
  useDeviceFeedback: () => ({ onSuccess: vi.fn(), onError: vi.fn() })
}))
vi.mock('../hooks/use-retirement-activations', () => ({
  RETIREMENT_ACTIVATION_DECISION_LIMIT: 50,
  useRetirementActivations: () => ({ data: [], isSuccess: true, isFetching: false })
}))
vi.mock('~/shared/api/generated/operations/devices/device-holder-software-list', () => ({
  useDeviceHolderSoftwareList: () => ({ data: { data: { items: [] } } })
}))
vi.mock('~/shared/api/generated/operations/device-return-tasks/device-return-task-complete', () => ({
  deviceReturnTaskComplete: (...args: unknown[]) => state.complete(...args)
}))

const task = {
  id: 'return-task',
  device: { id: 'device', assetCode: 'LAP-26-0001', hostname: 'laptop' },
  employee: { id: 'departing-employee', fullName: 'Employee' },
  waiting: false
} as Parameters<typeof DeviceReturnCompletion>[0]['task']

function mount() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <DeviceReturnCompletion task={task} onClose={vi.fn()} />
    </QueryClientProvider>
  )
}

beforeEach(() => {
  state.ready = false
  state.complete.mockReset().mockResolvedValue({})
})

describe('PR #157 device return proof', () => {
  it('blocks receiving a device until proof completes, even when removal is selected', () => {
    mount()
    fireEvent.change(screen.getByLabelText('softwareRemoval'), { target: { value: 'REMOVED' } })
    expect(screen.getByRole('button', { name: 'completeReturnTask' })).toHaveProperty('disabled', true)
  })

  it('accepts NOT_REMOVABLE with completed proof and no text note', async () => {
    state.ready = true
    mount()
    fireEvent.change(screen.getByLabelText('softwareRemoval'), { target: { value: 'NOT_REMOVABLE' } })
    fireEvent.click(screen.getByRole('button', { name: 'completeReturnTask' }))
    await waitFor(() =>
      expect(state.complete).toHaveBeenCalledWith('return-task', {
        outcome: 'RECEIVED',
        condition: 'USABLE',
        evidenceDocumentIds: ['completed-device-proof'],
        softwareRemoval: { outcome: 'NOT_REMOVABLE' }
      })
    )
  })

  it('accepts NOT_RECOVERED with completed proof and no reason', async () => {
    state.ready = true
    mount()
    fireEvent.change(screen.getByLabelText('returnOutcome'), { target: { value: 'NOT_RECOVERED' } })
    fireEvent.click(screen.getByRole('button', { name: 'completeReturnTask' }))
    await waitFor(() =>
      expect(state.complete).toHaveBeenCalledWith('return-task', {
        outcome: 'NOT_RECOVERED',
        evidenceDocumentIds: ['completed-device-proof']
      })
    )
  })
})
