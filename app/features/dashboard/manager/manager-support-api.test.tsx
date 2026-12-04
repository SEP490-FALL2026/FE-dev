import { managerCatalogHandlers, managerReadHandlers } from '../../../../test/fixtures/manager-integration'
import { chooseCatalogPlan } from '../../../../test/fixtures/employee-catalog'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import {
  managerId,
  managerProfile,
  managerRequest,
  proposal,
  managerProposalFile
} from '../../../../test/fixtures/manager-api'
import { answerChecklist, checklistBody } from '../../../../test/fixtures/policy'
import {
  employeeId,
  requestId,
  planId,
  assignmentId,
  pageResponse,
  groupCheck,
  person
} from '../../../../test/fixtures/employee-api'
import { ManagerBudgetForm } from './annual-budget/views/manager-budget-form'
import { ManagerNoticeForm } from './personnel-notices/components/manager-notice-form'
import { ManagerLiveTeam } from './team/views/manager-live-team'
import { ManagerLiveCreate } from './team-requests/views/manager-live-create'
import { ManagerGroupDecisions } from './team-requests/components/manager-group-decisions'
import { ManagerSpendCorrections } from './team-requests/components/manager-spend-corrections'

const server = setupServer(...managerCatalogHandlers, ...managerReadHandlers)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(async () => {
  await setAppLanguage('en', false)
})
const memberHandlers = [
  http.get('*/api/v1/me', () => HttpResponse.json({ success: true, data: managerProfile })),
  http.get('*/api/v1/departments/:id/employees', () =>
    HttpResponse.json(
      pageResponse([
        {
          employeeId,
          employeeCode: 'EMP-001',
          fullName: 'Test Employee',
          status: 'ACTIVE',
          workState: 'WORKING',
          hasWorkEmail: true,
          memberSince: '2026-01-01'
        }
      ])
    )
  )
]
async function chooseEmployee() {
  const select = await screen.findByRole('combobox', { name: 'Employee' })
  fireEvent.click(select)
  fireEvent.click(await screen.findByRole('option', { name: /Test Employee.*EMP-001/ }))
  return select
}
function mount(children: React.ReactNode, url = '/dashboard/manager') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}
describe('Manager budget, group and personnel contracts', () => {
  it('adds a supplement without using removed plan allocation routes', async () => {
    const written = vi.fn()
    server.use(
      http.get('*/api/v1/access-requests/:id/supplements', () => HttpResponse.json(pageResponse([]))),
      http.post('*/api/v1/access-requests/:id/supplements', async ({ request }) => {
        written(await request.json())
        return HttpResponse.json({ success: true, data: null })
      })
    )
    mount(<ManagerSpendCorrections id={requestId} request={{ ...managerRequest, termMonths: 6 }} />)
    expect(screen.queryByRole('button', { name: 'Budget plan allocation' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Supplement request' }))
    fireEvent.change(screen.getByLabelText('Reason for the change'), { target: { value: 'Update participants' } })
    fireEvent.change(await screen.findByLabelText(/^Term of use/), { target: { value: '3' } })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(written).toHaveBeenCalledWith({ reason: 'Update participants', termMonths: 3 }))
  })
  it('submits valid VND unchanged with the selected BM-10 and omits an empty note', async () => {
    const written = vi.fn()
    server.use(
      http.get('*/api/v1/budget-attachments/mine', () => HttpResponse.json(pageResponse([managerProposalFile]))),
      http.post('*/api/v1/budget-proposals', async ({ request }) => {
        written(await request.json())
        return HttpResponse.json({ success: true, data: { proposal } }, { status: 201 })
      })
    )
    mount(<ManagerBudgetForm costCenterId={employeeId} />)
    fireEvent.change(screen.getByLabelText('Fiscal year'), { target: { value: '2027' } })
    fireEvent.change(screen.getByRole('textbox', { name: /^Amount/ }), { target: { value: '1000000000000' } })
    fireEvent.click(await screen.findByRole('checkbox', { name: /BM-10.xlsx/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(written).toHaveBeenCalledTimes(1))
    expect(written).toHaveBeenCalledWith({
      year: 2027,
      costCenterId: employeeId,
      requestedAmount: { amount: '1000000000000' },
      attachmentIds: [managerProposalFile.id]
    })
  })
  it('uses only sendable BM-09 event kinds and waits for server confirmation before closing', async () => {
    const written = vi.fn()
    const closed = vi.fn()
    let finish: () => void = () => undefined
    const pending = new Promise<void>((resolve) => {
      finish = resolve
    })
    server.use(
      http.post('*/api/v1/personnel-notices', async ({ request }) => {
        written(await request.json())
        await pending
        return HttpResponse.json({ success: true, data: { id: requestId } }, { status: 201 })
      })
    )
    server.use(...memberHandlers)
    mount(<ManagerNoticeForm onCreated={closed} onClose={vi.fn()} />)
    expect(screen.queryByRole('option', { name: 'Job title change' })).not.toBeInTheDocument()
    await chooseEmployee()
    fireEvent.change(screen.getByLabelText('Proposed effective date'), { target: { value: '2026-11-15' } })
    const submit = screen.getByRole('button', { name: 'Submit' })
    fireEvent.click(submit)
    fireEvent.click(submit)
    await waitFor(() => expect(written).toHaveBeenCalledTimes(1))
    expect(written).toHaveBeenCalledWith({ employeeId, kind: 'DEPARTURE', proposedOn: '2026-11-15' })
    expect(closed).not.toHaveBeenCalled()
    finish()
    await waitFor(() => expect(closed).toHaveBeenCalledWith(requestId))
  })
  it('loads server member pages instead of filtering an initial roster', async () => {
    const pages: number[] = []
    server.use(
      http.get('*/api/v1/departments/:id', () => HttpResponse.json({ success: true, data: { id: employeeId } })),
      http.get('*/api/v1/departments/:id/employees', ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'))
        pages.push(page)
        return HttpResponse.json(
          pageResponse(
            [
              {
                employeeId: `00000000-0000-4000-8000-${String(page).padStart(12, '0')}`,
                employeeCode: `EMP-${page}`,
                fullName: `Member ${page}`,
                status: 'ACTIVE',
                workState: 'WORKING',
                hasWorkEmail: true,
                memberSince: '2026-10-01'
              }
            ],
            page,
            2
          )
        )
      })
    )
    mount(<ManagerLiveTeam departmentId={employeeId} />)
    expect(await screen.findByText('Member 1')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Member 2')).toBeInTheDocument()
    expect(pages).toEqual([1, 2])
  })
  it('blocks group submission when the backend check reports an ineligible plan', async () => {
    const submitted = vi.fn()
    server.use(
      http.get('*/api/v1/group-request-candidates', () =>
        HttpResponse.json(
          pageResponse([
            { employeeId, fullName: 'Test Employee', workEmail: 'employee@example.test' },
            { employeeId: planId, fullName: 'Second Employee', workEmail: 'second@example.test' }
          ])
        )
      ),
      http.post('*/api/v1/group-requests/check', () =>
        HttpResponse.json({
          success: true,
          data: { ...groupCheck, plan: { eligible: false, reason: 'KIND_NOT_MULTI_SEAT' } }
        })
      ),
      http.post('*/api/v1/group-requests', () => {
        submitted()
        return HttpResponse.json({ success: true })
      })
    )
    mount(<ManagerLiveCreate onOpen={vi.fn()} />, '/dashboard/manager')
    await chooseCatalogPlan()
    await screen.findByText('Sharing not allowed')
    fireEvent.change(screen.getByLabelText('Term of use (months)'), { target: { value: '6' } })
    fireEvent.click(screen.getByRole('combobox', { name: 'Beneficiaries' }))
    fireEvent.click(await screen.findByRole('option', { name: /Test Employee/ }))
    fireEvent.click(screen.getByRole('combobox', { name: 'Beneficiaries' }))
    fireEvent.click(await screen.findByRole('option', { name: /Second Employee/ }))
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Team development' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(await screen.findByText('This plan does not support multiple seats')).toBeInTheDocument()
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' })).toBeDisabled()
    expect(submitted).not.toHaveBeenCalled()
  })
  it('decides all and only the group lines assigned to the current manager', async () => {
    const written = vi.fn()
    const assigned = {
      employee: person,
      position: 1,
      state: 'AWAITING_NEED',
      needStep: { id: requestId, state: 'PENDING', assignee: { ...person, employeeId: managerId } }
    }
    server.use(
      http.get('*/api/v1/access-requests/:id/decision-analysis', () => HttpResponse.json({}, { status: 404 })),
      http.get('*/api/v1/access-requests/:id/lines', () =>
        HttpResponse.json(
          pageResponse([
            assigned,
            {
              ...assigned,
              employee: { ...person, employeeId: planId, fullName: 'Other person' },
              needStep: { ...assigned.needStep, assignee: { ...person, employeeId: assignmentId } }
            }
          ])
        )
      ),
      http.post('*/api/v1/access-requests/:id/line-need-decisions', async ({ request }) => {
        written(await request.json())
        return HttpResponse.json({ success: true, data: { request: managerRequest } })
      })
    )
    mount(<ManagerGroupDecisions id={requestId} employeeId={managerId} requestPending />)
    fireEvent.click(await screen.findByRole('radio', { name: 'Approve need' }))
    await answerChecklist()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }))
    await waitFor(() =>
      expect(written).toHaveBeenCalledWith({
        lines: [{ employeeId, decision: 'APPROVE' }],
        checklist: checklistBody('1.2')
      })
    )
  })
  it('preserves fields and shows retry countdown for rate limits', async () => {
    server.use(
      http.post('*/api/v1/personnel-notices', () =>
        HttpResponse.json(
          { error: { code: 'HTTP_TOO_MANY_REQUESTS' } },
          { status: 429, headers: { 'Retry-After': '2' } }
        )
      )
    )
    server.use(...memberHandlers)
    mount(<ManagerNoticeForm onCreated={vi.fn()} onClose={vi.fn()} />)
    const employeeSelect = await chooseEmployee()
    fireEvent.change(screen.getByLabelText('Proposed effective date'), { target: { value: '2026-11-15' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(await screen.findByRole('button', { name: 'Retry in 2s' })).toBeDisabled()
    expect(employeeSelect).toHaveValue('Test Employee')
  })
})
