import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiClient } from '~/shared/api/axios-client'
import type { SeatChangePageResponseDtoDataItemsItem } from '~/shared/api/generated/model/subscription-lines'
import type { SubscriptionResponseDtoData } from '~/shared/api/generated/model/subscriptions'
import { getSubscriptionLineSeatChangeListQueryKey } from '~/shared/api/generated/operations/subscription-lines'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { SeatReductionDialog } from './components/seat-reduction-dialog'

const originalAdapter = apiClient.defaults.adapter
const subscription = {
  id: 'sub-1',
  status: 'ACTIVE',
  lines: [{ id: 'line-1', updatedAt: '2026-12-01T04:00:00.000Z', closedOn: null, plan: { name: 'Standard' } }]
} as NonNullable<SubscriptionResponseDtoData>

function entry(id: string, delta: number, reason: SeatChangePageResponseDtoDataItemsItem['reason']) {
  return {
    id,
    effectiveOn: '2026-11-01',
    delta,
    reason,
    source: 'ADJUSTMENT',
    basis: 'NONE',
    request: null,
    beneficiary: null,
    seatPurchase: null,
    note: null,
    outOfProcess: false,
    autoRecorded: false,
    recordedBy: null,
    recordedAt: '2026-11-01T01:00:00.000Z'
  } satisfies SeatChangePageResponseDtoDataItemsItem
}

const firstPage = Array.from({ length: 100 }, (_, index) => entry(`reduce-${index}`, -1, 'REDUCE'))
const olderEntries = [entry('initial', 10, 'INITIAL'), entry('top-up', 5, 'TOP_UP'), entry('renewal', 8, 'RENEWAL')]

function response(config: InternalAxiosRequestConfig, data: unknown) {
  return {
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
    data: { success: true, message: 'OK', messageText: null, data }
  }
}

function pageResponse(config: InternalAxiosRequestConfig, page: number, items = page === 1 ? firstPage : olderEntries) {
  return response(config, { items, pagination: { page, pageSize: 100, totalItems: 103, totalPages: 2 } })
}

function pageError(config: InternalAxiosRequestConfig) {
  return new AxiosError('Unavailable', 'ERR_BAD_RESPONSE', config, undefined, {
    status: 503,
    statusText: 'Unavailable',
    headers: {},
    config,
    data: { success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Unavailable', requestId: 'req-1' } }
  })
}

function renderDialog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={client}>
      <SeatReductionDialog subscription={subscription} line={subscription.lines[0]} canEdit onClose={onClose} />
    </QueryClientProvider>
  )
  return { client, onClose }
}

function fillDraft() {
  fireEvent.change(screen.getByLabelText('Seats to reduce'), { target: { value: '2' } })
  fireEvent.change(screen.getByLabelText('Effective date'), { target: { value: '2026-12-02' } })
  fireEvent.change(screen.getByLabelText('Note'), { target: { value: '  Vendor agreed  ' } })
}

beforeEach(() => setAppLanguage('en', false))
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
})

it('selects older positive entries from page two and submits once with the selected ledger ID', async () => {
  const writes: unknown[] = []
  let finishWrite = () => {}
  apiClient.defaults.adapter = (async (config) => {
    if (config.method === 'get') return pageResponse(config, Number(config.params.page))
    writes.push(JSON.parse(config.data))
    await new Promise<void>((resolve) => {
      finishWrite = resolve
    })
    return response(config, { seatChange: { id: 'reduced' } })
  }) as AxiosAdapter
  const { onClose } = renderDialog()

  const select = await screen.findByLabelText('Seat increase entry to reduce')
  await waitFor(() => expect(select.querySelector('option[value="initial"]')).toBeInTheDocument())
  expect(select.querySelector('option[value="top-up"]')).toBeInTheDocument()
  expect(select.querySelector('option[value="renewal"]')).toBeInTheDocument()
  expect(select.querySelector('option[value="reduce-0"]')).not.toBeInTheDocument()
  fireEvent.change(select, { target: { value: 'initial' } })
  fillDraft()
  const save = screen.getByRole('button', { name: 'Save' })
  fireEvent.click(save)
  fireEvent.submit(select.closest('form')!)
  await waitFor(() =>
    expect(writes).toEqual([
      {
        refundedSeatChangeId: 'initial',
        quantity: 2,
        effectiveOn: '2026-12-02',
        note: 'Vendor agreed',
        expectedUpdatedAt: '2026-12-01T04:00:00.000Z'
      }
    ])
  )
  expect(save).toBeDisabled()
  expect(onClose).not.toHaveBeenCalled()
  finishWrite()
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
})

it('fails closed when page two fails even when page one has an eligible entry', async () => {
  const writes: unknown[] = []
  apiClient.defaults.adapter = (async (config) => {
    if (config.method !== 'get') {
      writes.push(config.data)
      return response(config, {})
    }
    if (config.params.page === 2) throw pageError(config)
    return pageResponse(config, 1, [olderEntries[0], ...firstPage.slice(1)])
  }) as AxiosAdapter
  renderDialog()
  fillDraft()

  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(screen.queryByLabelText('Seat increase entry to reduce')).not.toBeInTheDocument()
  expect(
    screen.queryByText('No positive seat ledger entries are available for mid-term reduction.')
  ).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  fireEvent.submit(screen.getByLabelText('Note').closest('form')!)
  expect(writes).toEqual([])
})

it('keeps a historical selection and draft while refetching and retrying all pages after failure', async () => {
  let failSecondPage = false
  let holdSecondPage = false
  let finishPage = () => {}
  let pageStarted = () => {}
  const secondPageStarted = new Promise<void>((resolve) => {
    pageStarted = resolve
  })
  const writes: unknown[] = []
  apiClient.defaults.adapter = (async (config) => {
    if (config.method !== 'get') {
      writes.push(JSON.parse(config.data))
      return response(config, { seatChange: { id: 'reduced' } })
    }
    if (config.params.page === 2) {
      if (holdSecondPage)
        await new Promise<void>((resolve) => {
          finishPage = resolve
          pageStarted()
        })
      if (failSecondPage) throw pageError(config)
    }
    return pageResponse(config, Number(config.params.page))
  }) as AxiosAdapter
  const { client } = renderDialog()
  const select = await screen.findByLabelText('Seat increase entry to reduce')
  await waitFor(() => expect(select.querySelector('option[value="renewal"]')).toBeInTheDocument())
  fireEvent.change(select, { target: { value: 'renewal' } })
  fillDraft()
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()

  failSecondPage = true
  holdSecondPage = true
  let refetch: Promise<void>
  act(() => {
    refetch = client.invalidateQueries({ queryKey: getSubscriptionLineSeatChangeListQueryKey('line-1') })
  })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled())
  expect(screen.getByText('Loading data')).toBeInTheDocument()
  fireEvent.submit(screen.getByLabelText('Note').closest('form')!)
  expect(writes).toEqual([])
  await act(async () => {
    await secondPageStarted
    finishPage()
    await refetch!
  })
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()

  failSecondPage = false
  holdSecondPage = false
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await waitFor(() => expect(screen.getByLabelText('Seat increase entry to reduce')).toHaveValue('renewal'))
  expect(screen.getByLabelText('Seats to reduce')).toHaveValue(2)
  expect(screen.getByLabelText('Note')).toHaveValue('  Vendor agreed  ')
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(writes[0]).toMatchObject({ refundedSeatChangeId: 'renewal', quantity: 2 }))
})
