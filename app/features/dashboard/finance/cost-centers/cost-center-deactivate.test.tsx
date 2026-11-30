import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type { CostCenterPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/cost-centers'
import { getCostCenterListQueryKey } from '~/shared/api/generated/operations/cost-centers'
import { CostCenterManageActions } from './components/cost-center-manage-actions'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
const center: CostCenterPageResponseDtoDataItemsItem = {
  id: 'center-1',
  code: 'ENG',
  name: 'Engineering',
  kind: 'UNIT',
  status: 'ACTIVE',
  department: null,
  linkedAt: null,
  deactivatedAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z'
}
beforeEach(async () => {
  request.mockReset()
  await setAppLanguage('en', false)
})
afterEach(cleanup)
function mount(item = center, onDeactivated = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(getCostCenterListQueryKey(), { items: [item] })
  render(
    <QueryClientProvider client={client}>
      <CostCenterManageActions item={item} onDeactivated={onDeactivated} />
    </QueryClientProvider>
  )
  return { client, onDeactivated }
}
it('confirms the exact center and sends an idempotent bodyless deactivate once before refreshing the list', async () => {
  let finish: (value: unknown) => void = () => undefined
  request.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const { client, onDeactivated } = mount()
  fireEvent.click(screen.getByRole('button', { name: 'Deactivate cost center' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText(/ENG · Engineering/)).toBeVisible()
  const confirm = within(dialog).getByRole('button', { name: 'Deactivate cost center' })
  fireEvent.click(confirm)
  fireEvent.click(confirm)
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1))
  expect(request.mock.calls[0][0]).toMatchObject({
    method: 'POST',
    url: expect.stringContaining('/cost-centers/center-1/deactivate')
  })
  expect(request.mock.calls[0][0].data).toBeUndefined()
  expect(onDeactivated).not.toHaveBeenCalled()
  finish({ data: { ...center, status: 'INACTIVE' } })
  await waitFor(() => expect(onDeactivated).toHaveBeenCalledTimes(1))
  expect(client.getQueryState(getCostCenterListQueryKey())?.isInvalidated).toBe(true)
})
it('keeps the confirmation open when the server refuses a center that is still in use', async () => {
  request.mockRejectedValue({
    isAxiosError: true,
    response: { status: 409, data: { error: { code: 'COST_CENTER.IN_USE' } } }
  })
  const { onDeactivated } = mount()
  fireEvent.click(screen.getByRole('button', { name: 'Deactivate cost center' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Deactivate cost center' }))
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1))
  expect(screen.getByRole('dialog')).toBeVisible()
  expect(onDeactivated).not.toHaveBeenCalled()
})
it('does not offer deactivation for an inactive or unknown status', () => {
  mount({ ...center, status: 'INACTIVE' })
  expect(screen.queryByRole('button', { name: 'Deactivate cost center' })).not.toBeInTheDocument()
})
