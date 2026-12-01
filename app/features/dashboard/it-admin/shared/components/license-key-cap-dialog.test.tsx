import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { LicenseKeyCapDialog } from './license-key-cap-dialog'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)

const sampleKey = {
  id: 'key-1',
  masked: 'XXXX-XXXX-9999',
  maxActivations: 5,
  activationsUsed: 5,
  updatedAt: '2026-12-01T09:30:00.000Z'
}

beforeEach(async () => {
  vi.resetAllMocks()
  await setAppLanguage('en', false)
  request.mockResolvedValue({ data: { key: { ...sampleKey, maxActivations: 10 } } })
})

it('only allows strictly increasing cap with a note and sends expectedUpdatedAt', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={client}>
      <LicenseKeyCapDialog licenseKey={sampleKey} licenseLotId='lot-1' onClose={onClose} />
    </QueryClientProvider>
  )
  const capInput = screen.getByLabelText('New activation cap')
  const noteInput = screen.getByLabelText('Reason for raising cap')
  const submit = screen.getByRole('button', { name: 'Save new cap' })

  expect(submit).toBeDisabled()
  fireEvent.change(noteInput, { target: { value: 'Vendor approved extra activations' } })
  fireEvent.change(capInput, { target: { value: '5' } })
  expect(submit).toBeDisabled()
  fireEvent.change(capInput, { target: { value: '10' } })
  expect(submit).toBeEnabled()
  fireEvent.click(submit)

  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'PATCH',
        url: expect.stringContaining('/license-keys/key-1'),
        data: {
          maxActivations: 10,
          note: 'Vendor approved extra activations',
          expectedUpdatedAt: '2026-12-01T09:30:00.000Z'
        }
      }),
      undefined
    )
  )
  expect(onClose).toHaveBeenCalled()
})
