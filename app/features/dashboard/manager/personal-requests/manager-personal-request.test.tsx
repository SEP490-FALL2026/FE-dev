import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { employeeCatalogHandlers } from '../../../../../test/fixtures/employee-catalog'
import { accessRequest, planId, requestPreview } from '../../../../../test/fixtures/employee-api'
import { ManagerPersonalRequest } from './views/manager-personal-request'

const server = setupServer(...employeeCatalogHandlers)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(async () => {
  await setAppLanguage('en', false)
})
function mount() {
  const onOpen = vi.fn()
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[`/?tab=personal-request&planId=${planId}`]}>
        <ManagerPersonalRequest onOpen={onOpen} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return onOpen
}

it('submits an annual K1 re-request for the manager with 12 months during grace', async () => {
  const sent = vi.fn(),
    group = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests/preview', () =>
      HttpResponse.json({
        success: true,
        data: {
          preview: {
            ...requestPreview,
            limitExemption: 'TRANSFER_GRACE',
            existingAccess: { assignmentId: planId },
            canSubmit: true
          }
        }
      })
    ),
    http.post('*/api/v1/access-requests', async ({ request }) => {
      sent(await request.json())
      return HttpResponse.json({ success: true, data: { request: accessRequest } })
    }),
    http.post('*/api/v1/group-requests', () => {
      group()
      return new HttpResponse(null, { status: 400 })
    })
  )
  const open = mount()
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Software plan' })).toHaveValue('Standard'), {
    timeout: 5000
  })
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Continue in my new department' } })
  fireEvent.change(screen.getByLabelText('Term of use (months)'), { target: { value: '12' } })
  fireEvent.click(screen.getByRole('button', { name: 'Review request' }))
  await screen.findByText('Requesting again during your transfer grace period')
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
  await waitFor(() =>
    expect(sent).toHaveBeenCalledWith({ planId, businessReason: 'Continue in my new department', termMonths: 12 })
  )
  await waitFor(() => expect(open).toHaveBeenCalledWith(accessRequest.id))
  expect(group).not.toHaveBeenCalled()
})
it('requires another preview when the term changes and respects duplicate refusals', async () => {
  const send = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests/preview', () =>
      HttpResponse.json({
        success: true,
        data: {
          preview: {
            ...requestPreview,
            canSubmit: false,
            limitExemption: 'TRANSFER_GRACE',
            limits: { ...requestPreview.limits, refusal: 'HAS_OPEN_REQUEST' }
          }
        }
      })
    ),
    http.post('*/api/v1/access-requests', () => {
      send()
      return HttpResponse.json({ success: true })
    })
  )
  mount()
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Software plan' })).toHaveValue('Standard'), {
    timeout: 5000
  })
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Need access' } })
  fireEvent.change(screen.getByLabelText('Term of use (months)'), { target: { value: '6' } })
  fireEvent.click(screen.getByRole('button', { name: 'Review request' }))
  await screen.findByText('Requesting again during your transfer grace period')
  expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Term of use (months)'), { target: { value: '3' } })
  expect(screen.queryByText('Requesting again during your transfer grace period')).not.toBeInTheDocument()
  expect(send).not.toHaveBeenCalled()
})

it.each([
  ['en', 'NO_PRICE', 'No price yet'],
  ['en', 'NOT_APPLICABLE', 'Not applicable'],
  ['vi', 'NO_PRICE', 'Chưa có giá'],
  ['vi', 'NOT_APPLICABLE', 'Không áp dụng']
] as const)('uses the %s %s label in the real personal-request preview', async (language, basis, label) => {
  const zero = { amount: '0', currency: 'VND' }
  server.use(
    http.post('*/api/v1/access-requests/preview', () =>
      HttpResponse.json({
        success: true,
        data: {
          preview: {
            ...requestPreview,
            costEstimate: {
              basis,
              label: basis,
              taxGroup: null,
              preTax: zero,
              tax: zero,
              deductibleTax: zero,
              nonDeductibleTax: zero,
              estimatedCost: zero,
              totalPayable: zero
            }
          }
        }
      })
    )
  )
  mount()
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Software plan' })).toHaveValue('Standard'), {
    timeout: 5000
  })
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Need access' } })
  fireEvent.change(screen.getByLabelText('Term of use (months)'), { target: { value: '6' } })
  await setAppLanguage(language, false)
  fireEvent.click(screen.getByRole('button', { name: language === 'en' ? 'Review request' : 'Xem trước yêu cầu' }))
  expect(await screen.findByText(label)).toBeVisible()
  expect(screen.queryByText(/₫|VND|USD/)).not.toBeInTheDocument()
})
