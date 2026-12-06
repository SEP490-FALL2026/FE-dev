import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import { deviceRecord, mountDevice } from './device-action-fixtures'
import { DeviceActivations } from './components/device-activations'

const state = vi.hoisted(() => ({ request: vi.fn(), binding: 'DEVICE_KEY' }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('~/shared/config/env', () => ({ env: { API_BASE_URL: '/backend' } }))
vi.mock('./hooks/use-device-access', () => ({
  useDeviceAccess: () => ({ canActivate: true, canManageActivations: true })
}))
vi.mock('./hooks/use-device-feedback', () => ({
  useDeviceFeedback: () => ({ onSuccess: vi.fn(), onError: vi.fn() })
}))
vi.mock('~/features/dashboard/it-admin/shared/hooks/use-it-format', () => ({
  useItFormat: () => ({ formatDate: String })
}))
vi.mock('~/shared/api/generated/operations/plans/plan-list', () => ({
  usePlanList: () => ({
    data: { data: { items: [{ id: 'plan', applicationName: 'App', name: 'Plan', keyBinding: state.binding }] } }
  })
}))
vi.mock('~/shared/api/generated/operations/license-lots', () => ({
  useLicenseLotList: () => ({
    data: { data: { items: [{ id: 'lot', purchasedOn: '2026-12-01', purpose: 'NEW', free: 5, licenseCount: 5 }] } }
  })
}))
vi.mock('~/shared/api/generated/operations/license-keys/license-key-list', () => ({
  useLicenseKeyList: () => ({
    data: {
      data: { items: [{ id: 'key', masked: '****1234', withdrawnAt: null, activationsUsed: 0, maxActivations: 5 }] }
    }
  })
}))
vi.mock('~/shared/api/generated/operations/devices/device-list', () => ({
  useDeviceList: () => ({
    data: { data: { items: [deviceRecord, { ...deviceRecord, id: 'target', assetCode: 'LAP-26-0002' }] } }
  })
}))
vi.mock('~/shared/api/generated/operations/devices/device-activation-list', () => ({
  useDeviceActivationList: () => ({
    data: {
      data: {
        items: [
          {
            id: 'activation',
            application: { name: 'App' },
            plan: { name: 'Plan', keyBinding: state.binding },
            licenseKey: state.binding === 'DEVICE_KEY' ? { masked: '****1234' } : null,
            deactivatedOn: null,
            activatedOn: '2026-12-01',
            origin: 'OPERATION'
          }
        ],
        pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }
      }
    },
    isFetching: false
  })
}))
const originalAdapter = apiClient.defaults.adapter
beforeEach(() => {
  state.binding = 'DEVICE_KEY'
  state.request.mockReset()
  apiClient.defaults.adapter = async (config) => {
    state.request(config.method, config.url, JSON.parse(config.data as string))
    return { config, status: 201, statusText: 'Created', headers: {}, data: { data: { overActivationCap: false } } }
  }
})
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
})
function mount() {
  return mountDevice(<DeviceActivations device={deviceRecord} onClose={vi.fn()} />)
}
async function expectRequest(path: string, body: object) {
  await waitFor(() => expect(state.request).toHaveBeenCalledExactlyOnceWith('post', `/backend/api/v1/${path}`, body))
}

describe('activation buttons use their separate contracts without device evidence', () => {
  it.each(['DEVICE_KEY', 'DEVICE_BUNDLED'])(
    'activate %s opens real form and sends applicable key fields',
    async (binding) => {
      state.binding = binding
      mount()
      fireEvent.click(screen.getByRole('button', { name: 'activateSoftware' }))
      const dialog = within(screen.getByRole('dialog', { name: 'activateSoftware' }))
      expect(dialog.getByRole('button', { name: 'activateSoftware' })).toBeDisabled()
      fireEvent.change(dialog.getByLabelText('selectPlan'), { target: { value: 'plan' } })
      if (binding === 'DEVICE_KEY') {
        expect(dialog.getByRole('button', { name: 'activateSoftware' })).toBeDisabled()
        fireEvent.change(dialog.getByLabelText('selectLot'), { target: { value: 'lot' } })
        fireEvent.change(dialog.getByLabelText('selectKey'), { target: { value: 'key' } })
      }
      fireEvent.click(dialog.getByRole('button', { name: 'activateSoftware' }))
      await expectRequest('devices/device-1/activations', {
        planId: 'plan',
        ...(binding === 'DEVICE_KEY' ? { licenseKeyId: 'key' } : {})
      })
    }
  )
  it.each(['RETURN_TO_LOT', 'LOST_WITH_DEVICE'])(
    'deactivate key sends selected license release %s',
    async (release) => {
      mount()
      fireEvent.click(screen.getByRole('button', { name: 'deactivateSoftware' }))
      const dialog = within(screen.getByRole('dialog', { name: 'deactivateSoftware' }))
      fireEvent.change(dialog.getByLabelText('activationDecisions'), { target: { value: release } })
      fireEvent.click(dialog.getByRole('button', { name: 'deactivateSoftware' }))
      await expectRequest('device-activations/activation/deactivation', { licenseRelease: release })
    }
  )
  it('deactivate bundled sends empty body and hides inapplicable release field and move button', async () => {
    state.binding = 'DEVICE_BUNDLED'
    mount()
    expect(screen.queryByRole('button', { name: 'moveActivation' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'deactivateSoftware' }))
    const dialog = within(screen.getByRole('dialog', { name: 'deactivateSoftware' }))
    expect(dialog.queryByLabelText('activationDecisions')).not.toBeInTheDocument()
    fireEvent.click(dialog.getByRole('button', { name: 'deactivateSoftware' }))
    await expectRequest('device-activations/activation/deactivation', {})
  })
  it('move opens target form, excludes source and sends only target id', async () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'moveActivation' }))
    const dialog = within(screen.getByRole('dialog', { name: 'moveActivation' }))
    expect(dialog.getByRole('button', { name: 'moveActivation' })).toBeDisabled()
    expect(dialog.queryByRole('option', { name: /LAP-26-0001/ })).not.toBeInTheDocument()
    fireEvent.change(dialog.getByLabelText('targetDevice'), { target: { value: 'target' } })
    fireEvent.click(dialog.getByRole('button', { name: 'moveActivation' }))
    await expectRequest('device-activations/activation/moves', { targetDeviceId: 'target' })
  })
})
