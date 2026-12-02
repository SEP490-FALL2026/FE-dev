import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { UnplacedWorkDesignationsPanel } from './components/unplaced-work-designations-panel'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
})

const page = (items: unknown[]) =>
  HttpResponse.json({
    success: true,
    data: {
      items,
      pagination: { page: 1, pageSize: 20, totalPages: 1, totalItems: items.length }
    }
  })

it('lists, appoints with real open works, and ends an unplaced work designation', async () => {
  const employeeId = '00000000-0000-4000-8000-000000000101'
  const designeeEmployeeId = '00000000-0000-4000-8000-000000000102'
  const offboardingId = '00000000-0000-4000-8000-000000000103'
  const deviceTaskId = '00000000-0000-4000-8000-000000000104'
  const designationId = '00000000-0000-4000-8000-000000000105'
  let appointedBody: unknown
  let endedId: string | undefined

  const existingDesignation = {
    id: designationId,
    workKind: 'OFFBOARDING_CASE',
    workId: offboardingId,
    employee: { id: employeeId, fullName: 'Jordan Unplaced' },
    designee: { id: designeeEmployeeId, fullName: 'Taylor IT' },
    reason: 'Never placed in a department',
    appointedAt: '2026-11-28T09:00:00Z',
    endedAt: null,
    endCause: null
  }

  server.use(
    http.get('*/api/v1/employees', () =>
      page([{ id: employeeId, employeeCode: 'EMP-900', fullName: 'Jordan Unplaced' }])
    ),
    http.get('*/api/v1/unplaced-work-designations', () => page([existingDesignation])),
    http.get('*/api/v1/it-admins', () =>
      page([{ employeeId: designeeEmployeeId, fullName: 'Taylor IT', appUserId: 'user-it-1' }])
    ),
    http.get('*/api/v1/offboarding-cases', () =>
      page([
        {
          id: offboardingId,
          employee: { id: employeeId, fullName: 'Jordan Unplaced' },
          lastWorkingDay: '2026-12-15',
          state: 'HANDING_OVER'
        }
      ])
    ),
    http.get('*/api/v1/device-return-tasks', () =>
      page([
        {
          id: deviceTaskId,
          device: { id: 'dev-1', assetCode: 'LAP-01', hostname: 'jordan-mac' },
          employee: { id: employeeId, fullName: 'Jordan Unplaced' },
          offboardingCaseId: offboardingId,
          department: null,
          actingItAdmins: [],
          waiting: true,
          dueOn: '2026-12-16',
          overdue: false,
          state: 'OPEN',
          handledAt: null
        }
      ])
    ),
    http.post('*/api/v1/unplaced-work-designations', async ({ request }) => {
      appointedBody = await request.json()
      return HttpResponse.json({ success: true, data: { items: [existingDesignation] } }, { status: 201 })
    }),
    http.post('*/api/v1/unplaced-work-designations/:id/end', ({ params }) => {
      endedId = String(params.id)
      return HttpResponse.json(
        { success: true, data: { ...existingDesignation, endedAt: '2026-12-01T10:00:00Z', endCause: 'MANUAL' } },
        { status: 201 }
      )
    })
  )

  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <UnplacedWorkDesignationsPanel />
    </QueryClientProvider>
  )

  expect(await screen.findByText('Jordan Unplaced')).toBeInTheDocument()
  expect(screen.getByText('Taylor IT')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Designate IT Admin' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(within(dialog).getByRole('combobox', { name: /Unplaced employee/ }))
  fireEvent.click(await screen.findByRole('option', { name: /Jordan Unplaced/ }))

  const checkboxes = await within(dialog).findAllByRole('checkbox')
  expect(checkboxes).toHaveLength(2)
  fireEvent.click(checkboxes[0]!)
  fireEvent.click(checkboxes[1]!)

  fireEvent.click(within(dialog).getByRole('combobox', { name: /Designated IT Admin/ }))
  fireEvent.click(await screen.findByRole('option', { name: 'Taylor IT' }))

  fireEvent.change(within(dialog).getByLabelText(/Reason/), {
    target: { value: '  Handle offboarding and laptop return  ' }
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save designation' }))

  await waitFor(() =>
    expect(appointedBody).toEqual({
      employeeId,
      designeeEmployeeId,
      reason: 'Handle offboarding and laptop return',
      works: [
        { workKind: 'OFFBOARDING_CASE', workId: offboardingId },
        { workKind: 'DEVICE_RETURN_TASK', workId: deviceTaskId }
      ]
    })
  )

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  fireEvent.click(screen.getByRole('button', { name: 'End designation' }))
  const endDialog = await screen.findByRole('dialog')
  fireEvent.click(within(endDialog).getByRole('button', { name: 'End designation' }))
  await waitFor(() => expect(endedId).toBe(designationId))
})
