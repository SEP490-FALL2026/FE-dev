import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type {
  SubscriptionResponseDtoData,
  SubscriptionResponseDtoDataLinesItem
} from '~/shared/api/generated/model/subscriptions'
import { LicenseKeyCapDialog } from '../../shared/components/license-key-cap-dialog'
import { SeatCorrectionDialog } from './seat-correction-dialog'
import { SeatReductionDialog } from './seat-reduction-dialog'
import { SeatPurchaseDialog } from './seat-purchase-dialog'

const server = setupServer()
const line = {
  id: 'line-1',
  plan: { id: 'plan-1', name: 'Team' },
  closedOn: null,
  updatedAt: '2026-12-05T02:10:00.000Z'
} as SubscriptionResponseDtoDataLinesItem
const subscription = {
  id: 'subscription-1',
  status: 'ACTIVE',
  seatCounting: 'FIXED',
  startDate: '2026-12-01',
  updatedAt: '2026-12-04T00:00:00.000Z',
  lines: [line, { ...line, id: 'source-line', plan: { id: 'source-plan', name: 'Source plan' } }]
} as NonNullable<SubscriptionResponseDtoData>
const licenseKey = { id: 'key-1', masked: '••••1234', maxActivations: 2, activationsUsed: 2, updatedAt: line.updatedAt }
const candidate = {
  requestId: 'request-1',
  beneficiary: { employeeId: 'employee-1', fullName: 'Ada Test', workEmail: 'ada@example.test' },
  execution: { taskId: 'task-1', status: 'IN_PROGRESS' }
}
const pagination = { page: 1, pageSize: 100, totalItems: 1, totalPages: 1 }
let writes: unknown[]
let declarations: unknown[]
let storageWrites: number
let completionWrites: number

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
beforeEach(() => {
  setAppLanguage('en', false)
  writes = []
  declarations = []
  storageWrites = 0
  completionWrites = 0
  server.use(
    http.post('*/api/v1/documents', async ({ request }) => {
      declarations.push(await request.json())
      return HttpResponse.json({
        data: {
          document: { id: 'evidence-1', status: 'AWAITING_UPLOAD' },
          upload: {
            url: 'https://storage.example.test/proof',
            method: 'PUT',
            headers: { 'Content-Type': 'image/webp' },
            expiresAt: '2099-01-01T00:00:00Z'
          }
        }
      })
    }),
    http.put('https://storage.example.test/proof', ({ request }) => {
      storageWrites++
      expect(request.headers.has('authorization')).toBe(false)
      return new HttpResponse(null, { status: 200 })
    }),
    http.post('*/api/v1/documents/evidence-1/complete', () => {
      completionWrites++
      return HttpResponse.json({ data: { document: { id: 'evidence-1', status: 'PENDING_ATTACH' } } })
    }),
    http.get('*/api/v1/me', () => HttpResponse.json({ data: { employee: { id: 'actor-1' }, roles: ['IT_ADMIN'] } })),
    http.get('*/api/v1/grant-queue', () => HttpResponse.json({ data: { items: [candidate], pagination } })),
    http.get('*/api/v1/provisioning-tasks/task-1', () =>
      HttpResponse.json({
        data: {
          task: {
            id: 'task-1',
            kind: 'GRANT',
            status: 'IN_PROGRESS',
            awaitingItAdmin: false,
            actingItAdmins: [{ id: 'actor-1' }]
          }
        }
      })
    ),
    http.get('*/api/v1/subscription-lines/line-1/seat-changes', () =>
      HttpResponse.json({
        data: {
          items: [
            { id: 'increase-1', delta: 5, effectiveOn: '2026-12-01', reason: 'INITIAL', seatPurchase: null },
            { id: 'decrease-1', delta: -1, effectiveOn: '2026-12-02', reason: 'REDUCE', seatPurchase: null }
          ],
          pagination
        }
      })
    )
  )
})

function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const result = render(<QueryClientProvider client={client}>{children}</QueryClientProvider>)
  return {
    ...result,
    client,
    wrap: (next: ReactNode) => <QueryClientProvider client={client}>{next}</QueryClientProvider>
  }
}
function change(name: string, value: string) {
  fireEvent.change(screen.getByLabelText(name), { target: { value } })
}
function submit() {
  return screen.getByRole('button', { name: /^(Save|Save new cap)$/ })
}
async function upload(purpose: string) {
  fireEvent.change(screen.getByLabelText('Evidence files'), {
    target: { files: [new File(['RIFFtestWEBP'], 'proof.webp', { type: 'image/webp' })] }
  })
  await screen.findByText('proof.webp · Ready')
  expect(declarations).toEqual([{ fileName: 'proof.webp', contentType: 'image/webp', sizeBytes: 12, purpose }])
  expect(storageWrites).toBe(1)
  expect(completionWrites).toBe(1)
}
function writeAt(path: string, method: 'post' | 'patch' = 'post', error?: string) {
  server.use(
    http[method](`*/api/v1/${path}`, async ({ request }) => {
      writes.push(await request.json())
      return error
        ? HttpResponse.json(
            {
              error: {
                code: error,
                details: { field: 'evidenceDocumentIds', purpose: 'SEAT_CHANGE_EVIDENCE', maxFiles: 3 }
              }
            },
            { status: 422 }
          )
        : HttpResponse.json({ success: true, data: { id: 'purchase-1', code: 'MUA-001', invoiceDueOn: null } })
    })
  )
}
async function fillPurchase() {
  fireEvent.click(await screen.findByRole('checkbox', { name: /Ada Test/ }))
  change('Purchase date', '2026-12-05')
}

describe('rendered catalog seat button API contracts', () => {
  it('correction uploads SEAT_CHANGE_EVIDENCE and submits blank optional note with line version', async () => {
    writeAt('subscription-lines/line-1/seat-corrections')
    const close = vi.fn()
    mount(<SeatCorrectionDialog subscription={subscription} line={line} canEdit onClose={close} />)
    change('Seat change', '-2')
    change('Effective date', '2026-12-05')
    expect(submit()).toBeDisabled()
    await upload('SEAT_CHANGE_EVIDENCE')
    fireEvent.click(submit())
    await waitFor(() => expect(close).toHaveBeenCalledOnce())
    expect(writes).toEqual([
      {
        delta: -2,
        effectiveOn: '2026-12-05',
        note: '',
        evidenceDocumentIds: ['evidence-1'],
        expectedUpdatedAt: line.updatedAt
      }
    ])
  })

  it.each(['correction', 'reduction'] as const)(
    '%s blocks a changed line until Reload latest record is clicked',
    async (kind) => {
      writeAt(`subscription-lines/line-1/${kind === 'correction' ? 'seat-corrections' : 'seat-reductions'}`)
      const Component = kind === 'correction' ? SeatCorrectionDialog : SeatReductionDialog
      const close = vi.fn()
      const view = mount(<Component subscription={subscription} line={line} canEdit onClose={close} />)
      if (kind === 'correction') change('Seat change', '2')
      else {
        await screen.findByRole('option', { name: /Opening seats/ })
        change('Seat increase entry to reduce', 'increase-1')
        change('Seats to reduce', '2')
      }
      change('Effective date', '2026-12-05')
      await upload('SEAT_CHANGE_EVIDENCE')
      const updated = { ...line, updatedAt: '2026-12-05T03:00:00.000Z' }
      view.rerender(view.wrap(<Component subscription={subscription} line={updated} canEdit onClose={close} />))
      expect(submit()).toBeDisabled()
      expect(writes).toHaveLength(0)
      fireEvent.click(screen.getByRole('button', { name: 'Reload latest record' }))
      expect(submit()).toBeEnabled()
      fireEvent.click(submit())
      await waitFor(() => expect(writes).toHaveLength(1))
      expect(writes[0]).toMatchObject({ expectedUpdatedAt: updated.updatedAt })
    }
  )

  it('reduction submits only a positive ledger source and accepts a blank optional note', async () => {
    writeAt('subscription-lines/line-1/seat-reductions')
    const close = vi.fn()
    mount(<SeatReductionDialog subscription={subscription} line={line} canEdit onClose={close} />)
    await screen.findByRole('option', { name: /Opening seats/ })
    expect(screen.queryByRole('option', { name: /Seat reduction/ })).not.toBeInTheDocument()
    change('Seat increase entry to reduce', 'increase-1')
    change('Seats to reduce', '2')
    change('Effective date', '2026-12-05')
    expect(submit()).toBeDisabled()
    await upload('SEAT_CHANGE_EVIDENCE')
    fireEvent.click(submit())
    await waitFor(() => expect(close).toHaveBeenCalledOnce())
    expect(writes).toEqual([
      {
        refundedSeatChangeId: 'increase-1',
        quantity: 2,
        effectiveOn: '2026-12-05',
        note: '',
        evidenceDocumentIds: ['evidence-1'],
        expectedUpdatedAt: line.updatedAt
      }
    ])
  })

  it('purchase refetches eligible tasks and submits exact request/person/task evidence payload then exposes invoice source link', async () => {
    writeAt('subscription-lines/line-1/purchases')
    mount(<SeatPurchaseDialog subscription={subscription} lineId={line.id} onClose={vi.fn()} />)
    await fillPurchase()
    expect(submit()).toBeDisabled()
    await upload('SEAT_CHANGE_EVIDENCE')
    const save = submit()
    fireEvent.click(save)
    fireEvent.click(save)
    await screen.findByText('Recorded purchase MUA-001')
    expect(writes).toEqual([
      {
        purchasedOn: '2026-12-05',
        items: [{ requestId: 'request-1', beneficiaryEmployeeId: 'employee-1', taskId: 'task-1' }],
        evidenceDocumentIds: ['evidence-1']
      }
    ])
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      '/dashboard/it-admin?tab=purchase-invoices&view=new&subscriptionId=subscription-1&seatPurchaseId=purchase-1'
    )
    expect(submit()).toBeDisabled()
  })

  it('purchase does not write when a selected task disappears during submit-time refetch', async () => {
    writeAt('subscription-lines/line-1/purchases')
    mount(<SeatPurchaseDialog subscription={subscription} lineId={line.id} onClose={vi.fn()} />)
    await fillPurchase()
    await upload('SEAT_CHANGE_EVIDENCE')
    server.use(http.get('*/api/v1/grant-queue', () => HttpResponse.json({ data: { items: [], pagination } })))
    fireEvent.click(submit())
    await screen.findByText('No matching records.')
    expect(writes).toHaveLength(0)
  })

  it.each(['TIER', 'REPLACE'] as const)(
    'purchase %s sends its mode field without sending the other mode field',
    async (mode) => {
      writeAt('subscription-lines/line-1/purchases')
      mount(<SeatPurchaseDialog subscription={subscription} lineId={line.id} onClose={vi.fn()} />)
      await fillPurchase()
      fireEvent.click(screen.getByRole('combobox', { name: 'Purchase type' }))
      fireEvent.click(screen.getByRole('option', { name: mode === 'TIER' ? 'Vendor seat tier' : 'Change seat type' }))
      await upload('SEAT_CHANGE_EVIDENCE')
      expect(submit()).toBeDisabled()
      if (mode === 'TIER') {
        change('Seats in vendor tier', '0')
        expect(submit()).toBeDisabled()
        change('Seats in vendor tier', '10001')
        expect(submit()).toBeDisabled()
        change('Seats in vendor tier', '1.5')
        expect(submit()).toBeDisabled()
        change('Seats in vendor tier', '10')
      } else {
        fireEvent.click(screen.getByRole('combobox', { name: 'Source line' }))
        fireEvent.click(screen.getByRole('option', { name: 'Source plan' }))
      }
      expect(submit()).toBeEnabled()
      fireEvent.click(submit())
      await screen.findByText('Recorded purchase MUA-001')
      expect(writes).toEqual([
        {
          purchasedOn: '2026-12-05',
          items: [{ requestId: 'request-1', beneficiaryEmployeeId: 'employee-1', taskId: 'task-1' }],
          evidenceDocumentIds: ['evidence-1'],
          ...(mode === 'TIER' ? { tierStepSeats: 10 } : { replacesFromLineId: 'source-line' })
        }
      ])
    }
  )

  it.each(['purchase', 'correction', 'reduction', 'cap'] as const)(
    '%s Cancel closes without any business write',
    async (kind) => {
      const close = vi.fn()
      mount(
        kind === 'purchase' ? (
          <SeatPurchaseDialog subscription={subscription} lineId={line.id} onClose={close} />
        ) : kind === 'correction' ? (
          <SeatCorrectionDialog subscription={subscription} line={line} canEdit onClose={close} />
        ) : kind === 'reduction' ? (
          <SeatReductionDialog subscription={subscription} line={line} canEdit onClose={close} />
        ) : (
          <LicenseKeyCapDialog licenseKey={licenseKey} onClose={close} />
        )
      )
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(close).toHaveBeenCalledOnce()
      expect(writes).toHaveLength(0)
      expect(declarations).toHaveLength(0)
    }
  )

  it('cap uploads LICENSE_KEY_EVIDENCE and PATCHes increased cap with exact key version and trimmed optional note', async () => {
    writeAt('license-keys/key-1', 'patch')
    const close = vi.fn()
    mount(<LicenseKeyCapDialog licenseKey={licenseKey} onClose={close} />)
    expect(submit()).toBeDisabled()
    change('New activation cap', '2')
    await upload('LICENSE_KEY_EVIDENCE')
    expect(submit()).toBeDisabled()
    change('New activation cap', '3')
    change('Notes (optional)', '  vendor approved  ')
    fireEvent.click(submit())
    await waitFor(() => expect(close).toHaveBeenCalledOnce())
    expect(writes).toEqual([
      {
        maxActivations: 3,
        note: 'vendor approved',
        evidenceDocumentIds: ['evidence-1'],
        expectedUpdatedAt: licenseKey.updatedAt
      }
    ])
  })

  it('cap accepts blank optional note and removing its completed upload blocks Save again', async () => {
    writeAt('license-keys/key-1', 'patch')
    const close = vi.fn()
    mount(<LicenseKeyCapDialog licenseKey={licenseKey} onClose={close} />)
    await upload('LICENSE_KEY_EVIDENCE')
    expect(submit()).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Remove proof.webp' }))
    expect(submit()).toBeDisabled()
    expect(writes).toHaveLength(0)
    declarations = []
    storageWrites = 0
    completionWrites = 0
    await upload('LICENSE_KEY_EVIDENCE')
    fireEvent.click(submit())
    await waitFor(() => expect(close).toHaveBeenCalledOnce())
    expect(writes).toEqual([
      { maxActivations: 3, note: '', evidenceDocumentIds: ['evidence-1'], expectedUpdatedAt: licenseKey.updatedAt }
    ])
  })

  it.each(['purchase', 'correction', 'reduction', 'cap'] as const)(
    '%s surfaces required-file API rejection at the upload field without closing',
    async (kind) => {
      const path =
        kind === 'cap'
          ? 'license-keys/key-1'
          : `subscription-lines/line-1/${kind === 'purchase' ? 'purchases' : kind === 'correction' ? 'seat-corrections' : 'seat-reductions'}`
      writeAt(path, kind === 'cap' ? 'patch' : 'post', 'EVIDENCE_FILE_REQUIRED')
      const close = vi.fn()
      const error = vi.spyOn(toast, 'error')
      mount(
        kind === 'purchase' ? (
          <SeatPurchaseDialog subscription={subscription} lineId={line.id} onClose={close} />
        ) : kind === 'correction' ? (
          <SeatCorrectionDialog subscription={subscription} line={line} canEdit onClose={close} />
        ) : kind === 'reduction' ? (
          <SeatReductionDialog subscription={subscription} line={line} canEdit onClose={close} />
        ) : (
          <LicenseKeyCapDialog licenseKey={licenseKey} onClose={close} />
        )
      )
      if (kind === 'purchase') await fillPurchase()
      else if (kind !== 'cap') {
        if (kind === 'correction') change('Seat change', '1')
        else {
          await screen.findByRole('option', { name: /Opening seats/ })
          change('Seat increase entry to reduce', 'increase-1')
          change('Seats to reduce', '2')
        }
        change('Effective date', '2026-12-05')
      }
      await upload(kind === 'cap' ? 'LICENSE_KEY_EVIDENCE' : 'SEAT_CHANGE_EVIDENCE')
      fireEvent.click(submit())
      await screen.findByText('Attach at least one completed evidence file.')
      expect(screen.getByLabelText('Evidence files')).toHaveAttribute('aria-invalid', 'true')
      expect(close).not.toHaveBeenCalled()
      expect(submit()).toBeDisabled()
      await waitFor(() => expect(error).toHaveBeenCalledOnce())
    }
  )
})
