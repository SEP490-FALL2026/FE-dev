import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { employeeCatalogHandlers } from '../../../../../test/fixtures/employee-catalog'
import {
  accessRequest,
  assignmentId,
  pageResponse,
  planId,
  requestPreview
} from '../../../../../test/fixtures/employee-api'
import { EmployeeLiveCreateView } from './views/employee-live-create-view'

const server = setupServer(...employeeCatalogHandlers)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => setAppLanguage('en', false))

function mount(url = `/?planId=${planId}`) {
  const onSelectTab = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <EmployeeLiveCreateView onSelectTab={onSelectTab} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return onSelectTab
}

it('previews and submits annual K1 with exactly 12 months through the existing request form', async () => {
  const previewed = vi.fn()
  const submitted = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests/preview', async ({ request }) => {
      previewed(await request.json())
      return HttpResponse.json({ success: true, data: { preview: { ...requestPreview, termMonths: 12 } } })
    }),
    http.post('*/api/v1/access-requests', async ({ request }) => {
      submitted(await request.json())
      return HttpResponse.json({ success: true, data: { request: accessRequest } })
    })
  )
  const navigate = mount()
  const term = await screen.findByLabelText('Term of use (months)')
  fireEvent.change(term, { target: { value: '12' } })
  fireEvent.change(screen.getByLabelText('Business reason'), { target: { value: 'Annual project' } })
  const review = screen.getByRole('button', { name: 'Preview request' })
  await waitFor(() => expect(review).toBeEnabled())
  fireEvent.click(review)
  const submit = await screen.findByRole('button', { name: 'Submit request' })
  expect(previewed).toHaveBeenCalledWith({ planId, termMonths: 12 })
  fireEvent.click(submit)
  fireEvent.click(submit)
  await waitFor(() =>
    expect(submitted).toHaveBeenCalledExactlyOnceWith({ planId, termMonths: 12, businessReason: 'Annual project' })
  )
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('request-detail', { id: accessRequest.id }))
})

it('blocks submission when the server refuses the remaining contract length', async () => {
  const submitted = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests/preview', () =>
      HttpResponse.json({
        success: true,
        data: {
          preview: {
            ...requestPreview,
            termMonths: 12,
            canSubmit: false,
            termRefusal: 'K1_ANNUAL_CONTRACT_TOO_SHORT'
          }
        }
      })
    ),
    http.post('*/api/v1/access-requests', () => {
      submitted()
      return new HttpResponse(null, { status: 422 })
    })
  )
  mount()
  fireEvent.change(await screen.findByLabelText('Term of use (months)'), { target: { value: '12' } })
  fireEvent.change(screen.getByLabelText('Business reason'), { target: { value: 'Annual project' } })
  const review = screen.getByRole('button', { name: 'Preview request' })
  await waitFor(() => expect(review).toBeEnabled())
  fireEvent.click(review)
  expect(
    await screen.findByText(
      'The employment contract has less than 12 months left, so an annual K1 plan cannot be requested.'
    )
  ).toBeVisible()
  expect(screen.getByRole('button', { name: 'Submit request' })).toBeDisabled()
  expect(screen.getByLabelText('Business reason')).toHaveValue('Annual project')
  expect(submitted).not.toHaveBeenCalled()
})

it('submits a 12-month K1 continuation through the existing renewal form', async () => {
  const renewed = vi.fn()
  server.use(
    http.get('*/api/v1/me/software-rights', () =>
      HttpResponse.json(
        pageResponse([
          {
            assignmentId,
            application: { id: planId, name: 'Annual software', logoUrl: null },
            plan: { id: planId, name: 'Annual' },
            provisioningType: 'K1',
            status: 'ACTIVE',
            effectiveFrom: '2026-01-01',
            grantedOn: '2026-01-01',
            effectiveFromLabel: null,
            expectedEndDate: '2026-12-31',
            expiringSoon: true,
            validUntil: '2026-12-31',
            successorAssignmentId: null
          }
        ])
      )
    ),
    http.post('*/api/v1/access-requests/renewals', async ({ request }) => {
      renewed(await request.json())
      return HttpResponse.json({ success: true, data: { request: accessRequest } })
    })
  )
  mount(`/?mode=renewal&assignmentId=${assignmentId}`)
  const extension = await screen.findByLabelText(/^Extension in months/)
  await waitFor(() => expect(extension).toBeEnabled())
  fireEvent.change(extension, { target: { value: '12' } })
  fireEvent.change(screen.getByLabelText('Business reason'), { target: { value: 'Continue annual access' } })
  fireEvent.click(screen.getByRole('button', { name: 'Submit request' }))
  await waitFor(() =>
    expect(renewed).toHaveBeenCalledExactlyOnceWith({
      assignmentId,
      extensionMonths: 12,
      businessReason: 'Continue annual access'
    })
  )
})
