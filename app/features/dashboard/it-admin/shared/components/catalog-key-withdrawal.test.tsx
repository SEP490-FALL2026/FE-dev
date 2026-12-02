import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, expect, it, vi } from 'vitest'
import { customAxios } from '~/shared/api/mutator/custom-axios'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { env } from '~/shared/config/env'
import type { KeyPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/license-keys'
import { CatalogKeyVault } from './catalog-key-vault'

vi.mock('~/shared/api/mutator/custom-axios', () => ({ customAxios: vi.fn() }))
const request = vi.mocked(customAxios)
const freeKey: KeyPageResponseDtoDataItemsItem = {
  id: 'key-1',
  subscriptionId: 'sub-1',
  licenseLot: { id: 'lot-1' },
  masked: '****-FREE',
  status: 'IN_STORE',
  importedAt: '2026-11-01T00:00:00Z',
  assignmentId: null,
  withdrawnAt: null,
  withdrawalReason: null,
  maxActivations: 1,
  activationsUsed: 0,
  openActivations: 0,
  capReached: false,
  updatedAt: '2026-11-01T00:00:00Z'
}
let items: (typeof freeKey)[]
let withdraw: () => Promise<unknown>
let admin: boolean
beforeEach(async () => {
  vi.resetAllMocks()
  await setAppLanguage('en', false)
  items = [{ ...freeKey }]
  admin = true
  withdraw = async () => {
    items = [{ ...freeKey, withdrawnAt: '2026-12-02T00:00:00Z', withdrawalReason: 'Exposed key' } as typeof freeKey]
    return { data: { key: items[0] } }
  }
  request.mockImplementation(async (config) => {
    if (config.url?.endsWith('/withdrawal')) return withdraw()
    if (config.url?.endsWith('/reveal')) return { data: { id: 'key-1', value: 'FULL-SECRET' } }
    if (config.url?.endsWith('/me'))
      return { data: { roles: admin ? ['IT_ADMIN'] : ['EMPLOYEE'], employee: { id: 'it-1' } } }
    return {
      data: {
        items,
        pagination: { totalItems: items.length },
        summary: { usableKeys: items.filter((key) => !key.withdrawnAt && key.status === 'IN_STORE').length }
      }
    }
  })
})
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <CatalogKeyVault subscriptionId='sub-1' />
    </QueryClientProvider>
  )
  return client
}
async function openWithdrawal() {
  fireEvent.click((await screen.findAllByText('Key actions'))[0])
  fireEvent.click(await screen.findByRole('button', { name: 'Withdraw key' }))
  return screen.getByRole('dialog', { name: 'Withdraw license key' })
}
function confirm(dialog: HTMLElement, reason = '  Exposed key  ') {
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Withdrawal reason' }), { target: { value: reason } })
  fireEvent.click(within(dialog).getByRole('checkbox'))
}
function posts() {
  return request.mock.calls.filter(([config]) => config.url?.endsWith('/withdrawal'))
}

it('offers withdrawal only for free unwithdrawn keys and disables reveal for withdrawn keys', async () => {
  items = [
    freeKey,
    {
      ...freeKey,
      id: 'assigned',
      masked: '****-ASSIGNED',
      status: 'ASSIGNED',
      assignmentId: 'seat-1'
    } as typeof freeKey,
    { ...freeKey, id: 'withdrawn', masked: '****-WITHDRAWN', withdrawnAt: '2026-12-01T00:00:00Z' } as typeof freeKey
  ]
  setup()
  await screen.findByText('****-WITHDRAWN')
  for (const action of await screen.findAllByText('Key actions')) fireEvent.click(action)
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Withdraw key' })).toHaveLength(1))
  expect(
    within(screen.getByText('****-WITHDRAWN').closest('article')!).getByRole('button', { name: 'Reveal key' })
  ).toBeDisabled()
})

it('requires a trimmed reason and irreversible confirmation before submitting the trimmed payload', async () => {
  setup()
  const dialog = await openWithdrawal()
  const submit = within(dialog).getByRole('button', { name: 'Confirm withdrawal' })
  expect(within(dialog).getByText(/cannot be undone/i)).toBeInTheDocument()
  expect(posts()).toHaveLength(0)
  expect(submit).toBeDisabled()
  fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: '   ' } })
  fireEvent.click(within(dialog).getByRole('checkbox'))
  expect(submit).toBeDisabled()
  fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'x'.repeat(501) } })
  expect(submit).toBeDisabled()
  fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: '  Exposed key  ' } })
  fireEvent.click(within(dialog).getByRole('checkbox'))
  expect(submit).toBeDisabled()
  fireEvent.click(within(dialog).getByRole('checkbox'))
  fireEvent.click(submit)
  await waitFor(() => expect(posts()).toHaveLength(1))
  expect(posts()[0][0]).toMatchObject({
    method: 'POST',
    url: expect.stringMatching(/\/license-keys\/key-1\/withdrawal$/),
    data: { reason: 'Exposed key' }
  })
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.queryByRole('button', { name: 'Withdraw key' })).not.toBeInTheDocument()
})

it('locks the row and modal while pending and sends only one request on duplicate submit', async () => {
  let finish: (() => void) | undefined
  withdraw = () =>
    new Promise((resolve) => {
      finish = () => resolve({ data: { key: freeKey } })
    })
  setup()
  const dialog = await openWithdrawal()
  confirm(dialog)
  const form = within(dialog).getByRole('button', { name: 'Confirm withdrawal' }).closest('form')!
  fireEvent.submit(form)
  fireEvent.submit(form)
  await waitFor(() => expect(posts()).toHaveLength(1))
  expect(screen.getByRole('dialog')).toHaveAttribute('aria-busy', 'true')
  expect(within(dialog).getByRole('textbox')).toBeDisabled()
  expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Withdraw key' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Reveal key' })).toBeDisabled()
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  await act(async () => finish?.())
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('preserves the reason and confirmation after a conflict and refreshes key eligibility', async () => {
  withdraw = async () => {
    items = [{ ...freeKey, status: 'ASSIGNED', assignmentId: 'seat-1' } as typeof freeKey]
    throw { isAxiosError: true, response: { status: 409, data: { error: { code: 'LICENSE_KEY.ASSIGNED' } } } }
  }
  setup()
  const dialog = await openWithdrawal()
  confirm(dialog)
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm withdrawal' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Withdraw key' })).not.toBeInTheDocument())
  expect(within(dialog).getByRole('textbox')).toHaveValue('  Exposed key  ')
  expect(within(dialog).getByRole('checkbox')).toBeChecked()
  expect(within(dialog).getByRole('button', { name: 'Confirm withdrawal' })).toBeDisabled()
  expect(posts()).toHaveLength(1)
})

it('clears the revealed key and refreshes lot, stock, grant and device activation data after withdrawal', async () => {
  items = [{ ...freeKey, openActivations: 1, activationsUsed: 1 }]
  const client = setup()
  const cacheKeys = [
    '/api/v1/license-lots',
    '/api/v1/license-lots/lot-1',
    '/api/v1/stock-summary',
    '/api/v1/grant-queue',
    '/api/v1/device-activations'
  ].map((path) => [`${env.API_BASE_URL}${path}`])
  cacheKeys.forEach((key) => client.setQueryData(key, { stale: false }))
  fireEvent.click(await screen.findByRole('button', { name: 'Reveal key' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm reveal' }))
  await screen.findByText('FULL-SECRET')
  const dialog = await openWithdrawal()
  confirm(dialog)
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm withdrawal' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.queryByText('FULL-SECRET')).not.toBeInTheDocument()
  for (const key of cacheKeys) expect(client.getQueryState(key)?.isInvalidated).toBe(true)
})

it('keeps user input and respects Retry-After without automatically resubmitting', async () => {
  withdraw = async () => {
    throw {
      isAxiosError: true,
      response: { status: 429, headers: { 'retry-after': '30' }, data: { error: { code: 'HTTP_TOO_MANY_REQUESTS' } } }
    }
  }
  setup()
  const dialog = await openWithdrawal()
  confirm(dialog)
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm withdrawal' }))
  await waitFor(() => expect(within(dialog).getByRole('button', { name: /Try again in 30s/i })).toBeDisabled())
  expect(within(dialog).getByRole('textbox')).toHaveValue('  Exposed key  ')
  fireEvent.submit(within(dialog).getByRole('textbox').closest('form')!)
  expect(posts()).toHaveLength(1)
})

it('hides the withdrawal action when the current user is not an IT administrator', async () => {
  admin = false
  const client = setup()
  await screen.findByText('****-FREE')
  await waitFor(() => expect(client.isFetching()).toBe(0))
  for (const action of screen.getAllByText('Key actions')) fireEvent.click(action)
  expect(screen.queryByRole('button', { name: 'Withdraw key' })).not.toBeInTheDocument()
})
