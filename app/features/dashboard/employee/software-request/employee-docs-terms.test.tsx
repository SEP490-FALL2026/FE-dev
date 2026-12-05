import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { accessRequest, planId, requestPreview } from '../../../../../test/fixtures/employee-api'
import {
  catalogPlan,
  catalogPlanDetails,
  chooseCatalogPlan,
  employeeCatalogHandlers
} from '../../../../../test/fixtures/employee-catalog'
import { pageResponse } from '../../../../../test/fixtures/employee-api'
import { EmployeeLiveCreateView } from './views/employee-live-create-view'
import { EmployeePreviewContext } from './components/employee-preview-context'

const previewed = vi.fn()
const submitted = vi.fn()
const server = setupServer(
  ...employeeCatalogHandlers,
  http.post('*/api/v1/access-requests/preview', async ({ request }) => {
    const body = (await request.json()) as { termMonths?: number }
    previewed(body)
    return HttpResponse.json({
      success: true,
      data: { preview: { ...requestPreview, termMonths: body.termMonths ?? null } }
    })
  }),
  http.post('*/api/v1/access-requests', async ({ request }) => {
    submitted(await request.json())
    return HttpResponse.json({ success: true, data: { request: accessRequest } })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.clearAllMocks()
})
beforeEach(() => setAppLanguage('en', false))
async function mount(kind: 'K1' | 'K2' | 'K4' | 'K5', mode = 'individual') {
  server.use(
    http.get('*/api/v1/requestable-plans', () =>
      HttpResponse.json(pageResponse([{ ...catalogPlan, provisioningType: kind }]))
    ),
    http.get('*/api/v1/requestable-plans/:id', () =>
      HttpResponse.json({ success: true, data: { ...catalogPlanDetails, provisioningType: kind } })
    )
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/?planId=${planId}&mode=${mode}`]}>
        <EmployeeLiveCreateView onSelectTab={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await chooseCatalogPlan()
}
it.each(['K1', 'K2', 'K5'] as const)('requires a fixed term for %s', async (kind) => {
  await mount(kind)
  const term = await screen.findByLabelText('Term of use (months)')
  expect(term).toBeRequired()
  expect(screen.queryByRole('checkbox', { name: 'Long-term use' })).not.toBeInTheDocument()
  fireEvent.change(term, { target: { value: '6' } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Business reason' }), { target: { value: 'Daily work tool' } })
  const review = screen.getByRole('button', { name: 'Preview request' })
  await waitFor(() => expect(review).toBeEnabled())
  fireEvent.click(review)
  await screen.findByRole('button', { name: 'Submit request' })
  expect(previewed).toHaveBeenCalledWith({ planId, termMonths: 6 })
})
it.each(['Submit request', 'Save draft'])(
  'preserves a 12-month monthly K1 term through preview and %s',
  async (action) => {
    const saved = vi.fn()
    server.use(
      http.post('*/api/v1/access-requests/drafts', async ({ request }) => {
        saved(await request.json())
        return HttpResponse.json({ success: true, data: { id: accessRequest.id } }, { status: 201 })
      })
    )
    await mount('K1')
    const term = await screen.findByLabelText('Term of use (months)')
    expect(term).toHaveAttribute('max', '12')
    fireEvent.change(term, { target: { value: '12' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Business reason' }), {
      target: { value: 'Twelve months of project work' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Preview request' }))
    await screen.findByRole('button', { name: 'Submit request' })
    expect(previewed).toHaveBeenCalledWith({ planId, termMonths: 12 })
    expect(screen.queryByRole('checkbox', { name: 'Long-term use' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: action }))
    const expected = { planId, termMonths: 12, businessReason: 'Twelve months of project work' }
    await waitFor(() =>
      expect(action === 'Save draft' ? saved : submitted).toHaveBeenCalledWith(
        action === 'Save draft' ? { ...expected, kind: 'INDIVIDUAL' } : expected
      )
    )
  }
)
it('rejects a K1 term over 12 months without sending a preview', async () => {
  await mount('K1')
  const term = await screen.findByLabelText('Term of use (months)')
  fireEvent.change(term, { target: { value: '13' } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Business reason' }), {
    target: { value: 'Project work' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Preview request' }))
  expect(term).toHaveAttribute('aria-invalid', 'true')
  expect(term).toHaveValue(13)
  expect(previewed).not.toHaveBeenCalled()
})
it('does not offer a term field for K4', async () => {
  await mount('K4')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Preview request' })).toBeEnabled())
  expect(screen.queryByLabelText('Term of use (months)')).not.toBeInTheDocument()
  expect(screen.queryByRole('checkbox', { name: 'Long-term use' })).not.toBeInTheDocument()
})
it('explains a request waiting for a department head rather than implying an IT assignment', () => {
  render(
    <MemoryRouter>
      <EmployeePreviewContext
        previews={[
          {
            ...requestPreview,
            chain: [
              {
                sequence: 1,
                kind: 'NEED',
                role: 'MANAGER',
                assignee: null,
                expectedWorkingDays: 3,
                explanation: null,
                waitingReason: 'NO_DEPARTMENT_HEAD'
              }
            ]
          }
        ]}
      />
    </MemoryRouter>
  )
  expect(screen.getByText(/Waiting for a department head to be assigned/)).toBeVisible()
})
