import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { DeviceActionDialog, DeviceCreateDialog } from './components/device-forms'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
vi.mock('../shared/components/it-directory-lookup', () => ({
  ItDirectoryLookup: ({ label, value, onSelect }: { label: string; value: string; onSelect: (id: string) => void }) => (
    <label>
      {label}
      <input value={value} onChange={(event) => onSelect(event.target.value)} />
    </label>
  )
}))
const request = vi.mocked(customAxios)
beforeEach(async () => {
  vi.resetAllMocks()
  await setAppLanguage('en', false)
})
function mount(child: React.ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {child}
    </QueryClientProvider>
  )
}

it('creates an unassigned device with its type and lets BE generate the asset code', async () => {
  request.mockResolvedValue({ data: null })
  mount(<DeviceCreateDialog onClose={vi.fn()} />)
  expect(screen.queryByLabelText('Asset code')).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Hostname'), { target: { value: 'laptop-1' } })
  fireEvent.change(screen.getByLabelText('Operating system'), { target: { value: 'Windows' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create device' }))
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        data: {
          deviceType: 'LAP',
          hostname: 'laptop-1',
          os: 'Windows'
        }
      }),
      undefined
    )
  )
})

it('requires the removal outcome before handing an occupied device to another holder', async () => {
  request.mockImplementation(async (config) =>
    config.method === 'GET' ? { data: { holder: { employeeId: 'previous' } } } : { data: null }
  )
  mount(
    <DeviceActionDialog
      device={{ id: 'device-1', registrationId: 'registration-1' }}
      action='holder'
      onClose={vi.fn()}
    />
  )
  fireEvent.change(screen.getByLabelText('Device holder'), { target: { value: 'new-holder' } })
  const submit = screen.getByRole('button', { name: 'Change holder' })
  await screen.findByLabelText('Previous holder software removal')
  expect(submit).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Previous holder software removal'), { target: { value: 'REMOVED' } })
  await waitFor(() => expect(submit).toBeEnabled())
  fireEvent.click(submit)
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        data: {
          holderEmployeeId: 'new-holder',
          collectorInstalled: false,
          softwareRemoval: { outcome: 'REMOVED' }
        }
      }),
      undefined
    )
  )
})
