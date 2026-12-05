import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { accessRequest, planId, requestPreview } from '../../../../../test/fixtures/employee-api'
import { catalogPlanDetails, employeeCatalogHandlers } from '../../../../../test/fixtures/employee-catalog'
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
function mount(kind: 'K1' | 'K2' | 'K4' | 'K5', mode = 'individual') {
  server.use(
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
}
it.each(['K1', 'K2', 'K5'] as const)('requires a fixed term for %s', async (kind) => {
  mount(kind)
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
it('does not offer a term field for K4', async () => {
  mount('K4')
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
