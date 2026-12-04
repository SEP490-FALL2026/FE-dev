import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { GroupBodyDto } from '~/shared/api/generated/model/group-requests/groupBodyDto'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { employeeId, groupCheck, pageResponse, planId } from '../../../../../test/fixtures/employee-api'
import { managerRequest } from '../../../../../test/fixtures/manager-api'
import { catalogPlanDetails, chooseCatalogPlan } from '../../../../../test/fixtures/employee-catalog'
import { managerCatalogHandlers, managerReadHandlers } from '../../../../../test/fixtures/manager-integration'
import { ManagerLiveCreate } from './views/manager-live-create'
import { useManagerGroupCreate } from './hooks/use-manager-group-create'

const checked = vi.fn()
const submitted = vi.fn()
let termRefused = false
let lineRefused = false
const server = setupServer(
  http.get('*/api/v1/requestable-plans/:id', () =>
    HttpResponse.json({
      success: true,
      data: { ...catalogPlanDetails, provisioningType: 'K2', sharingPolicy: 'NOT_ALLOWED' }
    })
  ),
  ...managerCatalogHandlers,
  ...managerReadHandlers,
  http.get('*/api/v1/group-request-candidates', () =>
    HttpResponse.json(
      pageResponse([
        { employeeId, fullName: 'Alex', workEmail: 'alex@example.test' },
        { employeeId: planId, fullName: 'Robin', workEmail: 'robin@example.test' }
      ])
    )
  ),
  http.post('*/api/v1/group-requests/check', async ({ request }) => {
    const body = (await request.json()) as GroupBodyDto
    checked(body)
    return HttpResponse.json({
      success: true,
      data: {
        ...groupCheck,
        termRefusal: termRefused ? 'TERM_MONTHS_OUT_OF_RANGE' : null,
        tooFewLines: body.lines.length < 2 ? { min: 2 } : null,
        lines: body.lines.map((line, index) => ({
          employeeId: line.employeeId,
          ok: !lineRefused || index !== 0,
          reason: lineRefused && index === 0 ? 'TERM_LONG_TERM_NOT_ALLOWED' : null
        }))
      }
    })
  }),
  http.post('*/api/v1/group-requests', async ({ request }) => {
    const body = (await request.json()) as GroupBodyDto
    submitted(body)
    return HttpResponse.json({
      success: true,
      data: { request: { ...managerRequest, id: body.planId === planId ? managerRequest.id : body.planId } }
    })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  termRefused = false
  lineRefused = false
  checked.mockClear()
  submitted.mockClear()
  await setAppLanguage('en', false)
})
async function mount() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ManagerLiveCreate onOpen={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await chooseCatalogPlan()
  await screen.findByText('Sharing not allowed')
  fireEvent.change(screen.getByLabelText('Term of use (months)'), { target: { value: '6' } })
  fireEvent.click(screen.getByRole('combobox', { name: 'Beneficiaries' }))
  fireEvent.click(await screen.findByRole('option', { name: /alex@example.test/ }))
  fireEvent.click(screen.getByRole('combobox', { name: 'Beneficiaries' }))
  fireEvent.click(await screen.findByRole('option', { name: /robin@example.test/ }))
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Beneficiaries' }), { key: 'Escape' })
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Design work' } })
}
async function confirm() {
  const button = within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' })
  await waitFor(() => expect(button).toBeEnabled())
  fireEvent.click(button)
  await waitFor(() => expect(submitted).toHaveBeenCalledOnce())
}
it('checks and submits the same strict group body without removed fields', async () => {
  await mount()
  expect(screen.queryByLabelText('Expected spend date')).not.toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: 'Long-term use' })).not.toBeChecked()
  expect(screen.getByLabelText('Term of use (months)')).toBeRequired()
  expect(
    screen.getByText('Enter 1 to 12 months, or select long-term use (permanent employees only).')
  ).toBeInTheDocument()
  expect(screen.queryByLabelText('Access end date (if applicable)')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
  await confirm()
  const body = {
    planId,
    businessReason: 'Design work',
    termMonths: 6,
    lines: [{ employeeId }, { employeeId: planId }]
  }
  expect(checked).toHaveBeenCalledWith(body)
  expect(submitted).toHaveBeenCalledWith(body)
})
it('requires at least two people', async () => {
  await mount()
  fireEvent.change(screen.getByLabelText('Term of use (months)'), { target: { value: '6' } })
  fireEvent.click(screen.getByRole('button', { name: 'Remove Robin' }))
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled()
})
it('checks and submits long-term use without sending a month count', async () => {
  await mount()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Long-term use' }))
  expect(screen.getByLabelText('Term of use (months)')).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
  await confirm()
  const body = { planId, businessReason: 'Design work', lines: [{ employeeId }, { employeeId: planId }] }
  expect(checked).toHaveBeenCalledExactlyOnceWith(body)
  expect(submitted).toHaveBeenCalledExactlyOnceWith(body)
})
it('keeps long-term use selected and prevents submission when a member is ineligible', async () => {
  lineRefused = true
  await mount()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Long-term use' }))
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
  const dialog = await screen.findByRole('dialog')
  await within(dialog).findByText(
    'Contractors, collaborators and interns can only be granted access for a number of months'
  )
  expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeDisabled()
  expect(submitted).not.toHaveBeenCalled()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(screen.getByRole('checkbox', { name: 'Long-term use' })).toBeChecked()
  expect(screen.getByLabelText('Reason')).toHaveValue('Design work')
})
it('blocks confirmation when the server refuses the term', async () => {
  termRefused = true
  await mount()
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
  const dialog = await screen.findByRole('dialog')
  await within(dialog).findByText(
    'The term must be a whole number of months: monthly K1 plans use 1 to 9, annual K1 plans exactly 12; other plans use 1 to 12.'
  )
  expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeDisabled()
  expect(submitted).not.toHaveBeenCalled()
})

it('does not offer adding a second plan to a group request', async () => {
  await mount()
  expect(screen.queryByRole('button', { name: 'Add software' })).not.toBeInTheDocument()
  expect(screen.getAllByRole('combobox', { name: 'Software plan' })).toHaveLength(1)
})

it('rejects multiple group bodies before making an API call', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const hook = renderHook(() => useManagerGroupCreate(vi.fn()), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  })
  const body: GroupBodyDto = { planId, businessReason: 'Design work', lines: [{ employeeId }, { employeeId: planId }] }
  act(() => hook.result.current.action.mutate([body, { ...body, planId: employeeId }]))
  await waitFor(() => expect(hook.result.current.action.isError).toBe(true))
  expect(submitted).not.toHaveBeenCalled()
})
