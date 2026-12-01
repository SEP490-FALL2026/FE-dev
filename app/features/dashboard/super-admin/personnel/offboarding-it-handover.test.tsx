import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { OffboardingDetail } from './components/offboarding-detail'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
beforeEach(async () => {
  await setAppLanguage('en', false)
})

const emptyPage = () =>
  HttpResponse.json({
    success: true,
    data: { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 1 } }
  })

it('hands over IT Admin responsibilities on an offboarding case and displays full W3 counts', async () => {
  const success = vi.spyOn(toast, 'success')
  const caseId = '00000000-0000-4000-8000-000000000201'
  const leavingEmployeeId = '00000000-0000-4000-8000-000000000202'
  const targetEmployeeId = '00000000-0000-4000-8000-000000000203'
  let handoverBody: unknown

  server.use(
    http.get('*/api/v1/offboarding-cases/:id', () =>
      HttpResponse.json({
        success: true,
        data: {
          id: caseId,
          employee: { id: leavingEmployeeId, fullName: 'Alex Leaving' },
          department: { id: 'dep-1', name: 'IT Ops' },
          state: 'HANDING_OVER',
          closed: false,
          pastLastDay: false,
          lastWorkingDay: '2026-12-20',
          departureEffectiveOn: '2026-12-21',
          handoverDueOn: '2026-12-19',
          accessBlocked: false,
          accessBlockedFrom: null,
          groundsNote: 'Resignation',
          recordedAt: '2026-12-01T08:00:00Z',
          accountLockMissing: false,
          headSuccessor: null,
          blockers: {},
          warnings: {},
          cancellation: null,
          checklist: null,
          itHandover: {
            state: 'PENDING',
            subscriptions: 3,
            applications: 2,
            handedOver: null
          }
        }
      })
    ),
    http.get('*/api/v1/offboarding-cases/:id/rights', () => emptyPage()),
    http.get('*/api/v1/offboarding-cases/:id/changes', () => emptyPage()),
    http.get('*/api/v1/it-admins', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [
            { employeeId: leavingEmployeeId, fullName: 'Alex Leaving', appUserId: 'u-1' },
            { employeeId: targetEmployeeId, fullName: 'Taylor Replacement', appUserId: 'u-2' }
          ],
          pagination: { page: 1, pageSize: 20, totalItems: 2, totalPages: 1 }
        }
      })
    ),
    http.post('*/api/v1/offboarding-cases/:id/it-admin-handover', async ({ request }) => {
      handoverBody = await request.json()
      return HttpResponse.json({
        success: true,
        data: {
          sourceKind: 'OFFBOARDING_CASE',
          sourceId: caseId,
          fromEmployeeId: leavingEmployeeId,
          toItAdminEmployeeId: targetEmployeeId,
          subscriptions: 3,
          applications: 2,
          workspaces: 4,
          licenseLots: 5,
          handedOverAt: '2026-12-02T10:00:00Z'
        }
      })
    })
  )

  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <OffboardingDetail id={caseId} onClose={vi.fn()} onAction={vi.fn()} />
    </QueryClientProvider>
  )

  fireEvent.click(await screen.findByRole('button', { name: 'IT Admin handover' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(await within(dialog).findByRole('combobox', { name: /Replacement IT Admin/ }))
  expect(screen.queryByRole('option', { name: 'Alex Leaving' })).not.toBeInTheDocument()
  fireEvent.click(await screen.findByRole('option', { name: 'Taylor Replacement' }))
  fireEvent.click(within(dialog).getByRole('button', { name: 'Complete IT handover' }))

  await waitFor(() => expect(handoverBody).toEqual({ toItAdminEmployeeId: targetEmployeeId }))
  expect(
    await screen.findByText('Handed over 3 subscriptions · 2 applications · 4 workspaces · 5 license lots')
  ).toBeInTheDocument()
  expect(success).toHaveBeenCalledWith('Handed over 3 subscriptions · 2 applications · 4 workspaces · 5 license lots')
})
