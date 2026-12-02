import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import type { LicenseLotDetailResponseDtoData } from '~/shared/api/generated/model/license-lots'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { LicenseLotEditor } from '../shared/components/license-lot-editor'

const lot = {
  id: 'lot',
  plan: { id: 'plan', name: 'Editor' },
  contract: { id: 'old', name: 'Existing contract' },
  unitPrice: { amount: '500000', currency: 'VND' },
  note: 'Initial note',
  assigned: 1,
  invoiceActual: null,
  updatedAt: '2026-12-01T01:00:00.123Z'
} as NonNullable<LicenseLotDetailResponseDtoData>
let writes: unknown[] = []
const server = setupServer(
  http.get('*/api/v1/contracts', () =>
    HttpResponse.json({
      data: {
        items: [
          { id: 'old', name: 'Existing contract', vendor: { id: 'vendor' } },
          { id: 'new', name: 'New contract', vendor: { id: 'vendor' } }
        ],
        pagination: { totalItems: 2, totalPages: 1 }
      }
    })
  ),
  http.patch('*/api/v1/license-lots/lot', async ({ request }) => {
    writes.push(await request.json())
    return HttpResponse.json({ data: lot })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  writes = []
  await setAppLanguage('en', false)
})
it('locks assigned lot prices and requires a reason before removing an existing contract', async () => {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <LicenseLotEditor lot={lot} vendorId='vendor' canEdit onClose={() => {}} />
    </QueryClientProvider>
  )
  expect(screen.getByLabelText('Unit price (VND)')).toBeDisabled()
  fireEvent.click(await screen.findByLabelText('Contract'))
  fireEvent.click(await screen.findByRole('option', { name: 'No contract' }))
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Reason for changing the contract'), {
    target: { value: ' Contract closed ' }
  })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(writes).toEqual([
      { contractId: null, contractChangeReason: 'Contract closed', expectedUpdatedAt: lot.updatedAt }
    ])
  )
})
it('preserves a stale draft until reload is chosen and then shows the fresh lot fields', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = render(
    <QueryClientProvider client={client}>
      <LicenseLotEditor lot={lot} vendorId='vendor' canEdit onClose={() => {}} />
    </QueryClientProvider>
  )
  fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'Local draft' } })
  view.rerender(
    <QueryClientProvider client={client}>
      <LicenseLotEditor
        lot={{ ...lot, note: 'Remote update', updatedAt: '2026-12-01T02:00:00.456Z' }}
        vendorId='vendor'
        canEdit
        onClose={() => {}}
      />
    </QueryClientProvider>
  )
  expect(screen.getByLabelText('Note')).toHaveValue('Local draft')
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Reload latest record' }))
  expect(screen.getByLabelText('Note')).toHaveValue('Remote update')
  expect(writes).toEqual([])
})
