import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { catalogPlan, catalogPlanDetails, employeeCatalogHandlers } from '../../../../../test/fixtures/employee-catalog'
import { groupCheck, pageResponse, planId, requestPreview } from '../../../../../test/fixtures/employee-api'
import { EmployeeLiveCreateView } from './views/employee-live-create-view'
import { useLiveRequestForm, type RequestFields } from './hooks/use-live-request-form'

const secondId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const ticketId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const secondPlan = { ...catalogPlan, id: secondId, name: 'Other plan' }
const server = setupServer(
  http.get('*/api/v1/group-request-candidates', () => HttpResponse.json(pageResponse([]))),
  http.get('*/api/v1/requestable-plans', () => HttpResponse.json(pageResponse([catalogPlan, secondPlan]))),
  http.get('*/api/v1/requestable-plans/:id', ({ params }) =>
    HttpResponse.json({
      success: true,
      data: {
        ...catalogPlanDetails,
        ...(params.id === secondId ? secondPlan : catalogPlan)
      }
    })
  ),
  ...employeeCatalogHandlers,
  http.post('*/api/v1/access-requests/preview', () =>
    HttpResponse.json({ success: true, data: { preview: requestPreview } })
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => setAppLanguage('en', false))

function wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/?planId=${planId}&ticket=new`]}>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}
function mount() {
  const navigate = vi.fn()
  render(<EmployeeLiveCreateView onSelectTab={navigate} />, { wrapper })
  return navigate
}
async function fillTwoSoftware() {
  fireEvent.change(await screen.findByLabelText('Term of use (months)'), { target: { value: '6' } })
  fireEvent.change(screen.getByLabelText('Business reason'), { target: { value: '  Shared project  ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add software' }))
  const row = within(screen.getByRole('group', { name: 'Software 2' }))
  fireEvent.click(row.getByRole('combobox', { name: 'Software' }))
  fireEvent.click(await screen.findByRole('option', { name: /Test Software/ }))
  await waitFor(() => expect(row.getByRole('combobox', { name: 'Software plan' })).toBeEnabled())
  fireEvent.click(row.getByRole('combobox', { name: 'Software plan' }))
  fireEvent.click(await screen.findByRole('option', { name: /Other plan/ }))
  fireEvent.change(await row.findByLabelText('Term of use (months)'), { target: { value: '3' } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Preview request' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Preview request' }))
  return screen.findByRole('button', { name: 'Submit request' })
}

it('keeps the existing personal form on old ticket links and shares one reason across up to six software selections', async () => {
  mount()
  expect(screen.queryByRole('heading', { name: 'Request multiple software plans' })).not.toBeInTheDocument()
  const reason = screen.getByLabelText('Business reason')
  fireEvent.change(reason, { target: { value: 'Team project' } })
  const add = screen.getByRole('button', { name: 'Add software' })
  for (let index = 0; index < 5; index++) fireEvent.click(add)
  expect(add).toBeDisabled()
  expect(screen.getAllByRole('textbox', { name: 'Business reason' })).toHaveLength(1)
  expect(reason).toHaveValue('Team project')
  fireEvent.click(screen.getByRole('button', { name: 'Remove software 2' }))
  expect(add).toBeEnabled()
})

it('does not show the add-software action in the group request form', () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/?mode=group']}>
        <EmployeeLiveCreateView onSelectTab={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  expect(screen.queryByRole('button', { name: 'Add software' })).not.toBeInTheDocument()
})

it('previews each plan and sends one ticket using the current shared reason and separate terms, with a double-send lock', async () => {
  const sent = vi.fn()
  server.use(
    http.post('*/api/v1/request-tickets', async ({ request }) => {
      sent(await request.json())
      return HttpResponse.json({ success: true, data: { ticket: { id: ticketId } } })
    })
  )
  const navigate = mount()
  const submit = await fillTwoSoftware()
  fireEvent.change(screen.getByLabelText('Business reason'), { target: { value: '  Updated shared project  ' } })
  fireEvent.click(submit)
  fireEvent.click(submit)
  await waitFor(() =>
    expect(sent).toHaveBeenCalledExactlyOnceWith({
      items: [
        { planId, businessReason: 'Updated shared project', termMonths: 6 },
        { planId: secondId, businessReason: 'Updated shared project', termMonths: 3 }
      ]
    })
  )
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('my-requests', { ticketId }))
})

it('retains the shared reason and identifies a refused software by position', async () => {
  server.use(
    http.post('*/api/v1/request-tickets', () =>
      HttpResponse.json(
        {
          success: false,
          error: {
            code: 'REQUEST_TICKET.ITEMS_REFUSED',
            details: { items: [{ position: 2, reason: 'HAS_OPEN_REQUEST' }] }
          }
        },
        { status: 422 }
      )
    )
  )
  mount()
  fireEvent.click(await fillTwoSoftware())
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Software 2: You already have an open request for this plan'
  )
  expect(screen.getByLabelText('Business reason')).toHaveValue('  Shared project  ')
})

it('locks sending after an uncertain ticket response', async () => {
  server.use(http.post('*/api/v1/request-tickets', () => HttpResponse.error()))
  mount()
  fireEvent.click(await fillTwoSoftware())
  await screen.findByText(
    'The result is uncertain. Do not resubmit; check notifications and records before creating another request.'
  )
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeDisabled())
  expect(screen.getByLabelText('Business reason')).toHaveValue('  Shared project  ')
})

it('rejects multiple software in group previews before calling the API', async () => {
  const checked = vi.fn()
  server.use(
    http.post('*/api/v1/group-requests/check', () => {
      checked()
      return HttpResponse.json({ success: true, data: groupCheck })
    })
  )
  const hook = renderHook(() => useLiveRequestForm('group', vi.fn(), vi.fn()), { wrapper })
  const fields: RequestFields = {
    planId,
    businessReason: 'Shared work',
    termMonths: 6,
    assignmentId: '',
    extensionMonths: 0,
    longTerm: false,
    softwareName: '',
    homepageUrl: '',
    purpose: '',
    dataDescription: '',
    expectedUsers: 0,
    additionalSoftware: [{ planId: secondId, businessReason: 'Shared work' }]
  }
  await expect(hook.result.current.preview.mutateAsync(fields)).rejects.toThrow('Group requests accept one plan')
  expect(checked).not.toHaveBeenCalled()
})

it('allows a new preview after removing a software row with an unconfirmed replacement', async () => {
  server.use(
    http.post('*/api/v1/access-requests/preview', async ({ request }) => {
      const body = (await request.json()) as { planId: string }
      const replacing = body.planId === secondId
      return HttpResponse.json({
        success: true,
        data: {
          preview: {
            ...requestPreview,
            plan: { ...requestPreview.plan, planId: body.planId },
            canSubmit: !replacing,
            otherPlansHeld: replacing
              ? [
                  {
                    assignmentId: ticketId,
                    planId,
                    planName: 'Previous plan',
                    provisioningType: 'K2',
                    monthlyPrice: null,
                    paidThroughOn: null,
                    revocationUnderWay: false
                  }
                ]
              : [],
            limits: { ...requestPreview.limits, refusal: replacing ? 'HOLDS_OTHER_PLAN' : null }
          }
        }
      })
    })
  )
  mount()
  await fillTwoSoftware()
  fireEvent.change(screen.getByLabelText('Plan to replace'), { target: { value: '' } })
  expect(screen.getByRole('button', { name: 'Submit request' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Remove software 2' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Preview request' })).toBeEnabled())
  expect(screen.getByLabelText('Business reason')).toHaveValue('  Shared project  ')
  fireEvent.click(screen.getByRole('button', { name: 'Preview request' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeEnabled())
})

it('requires a term for an additional K2 plan', async () => {
  server.use(
    http.get('*/api/v1/requestable-plans', () =>
      HttpResponse.json(pageResponse([catalogPlan, { ...secondPlan, provisioningType: 'K2' }]))
    ),
    http.get('*/api/v1/requestable-plans/:id', ({ params }) =>
      HttpResponse.json({
        success: true,
        data: {
          ...catalogPlanDetails,
          ...(params.id === secondId ? { ...secondPlan, provisioningType: 'K2' } : catalogPlan)
        }
      })
    )
  )
  mount()
  await fillTwoSoftware()
  const row = within(screen.getByRole('group', { name: 'Software 2' }))
  expect(row.getByLabelText('Term of use (months)')).toBeRequired()
  expect(row.queryByRole('checkbox', { name: 'Long-term use' })).not.toBeInTheDocument()
})
