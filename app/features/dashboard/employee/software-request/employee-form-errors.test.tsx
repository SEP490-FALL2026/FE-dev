import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { SoftwareProposalForm } from '~/entities/request/components/software-proposal-form'
import { EmployeeRequestWithdrawal } from '../my-requests/components/employee-request-withdrawal'
import { EmployeeLiveCreateView } from './views/employee-live-create-view'
import { employeeCatalogHandlers } from '../../../../../test/fixtures/employee-catalog'
import { departmentSoftwareEntry } from '../../../../../test/fixtures/personnel-flows'
import { pageResponse, planId, requestId, requestPreview } from '../../../../../test/fixtures/employee-api'

const server = setupServer(
  ...employeeCatalogHandlers,
  http.get('*/api/v1/me/department-software-list', () =>
    HttpResponse.json({
      ...pageResponse([departmentSoftwareEntry]),
      data: { ...pageResponse([departmentSoftwareEntry]).data, departmentId: planId }
    })
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
})
function mount(node: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/?tab=create-request']}>{node}</MemoryRouter>
    </QueryClientProvider>
  )
}

it('blocks a blank business reason before preview and lets the corrected request proceed', async () => {
  const preview = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests/preview', async ({ request }) => {
      preview(await request.json())
      return HttpResponse.json({ success: true, data: { preview: requestPreview } })
    })
  )
  mount(<EmployeeLiveCreateView onSelectTab={vi.fn()} />)
  fireEvent.click(screen.getByRole('combobox', { name: 'Software' }))
  fireEvent.click(await screen.findByRole('option', { name: /Test Software/ }))
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Software plan' })).toBeEnabled())
  fireEvent.click(screen.getByRole('combobox', { name: 'Software plan' }))
  fireEvent.click(await screen.findByRole('option', { name: /Standard/ }))
  fireEvent.change(screen.getByLabelText('Term of use (months)'), { target: { value: '3' } })
  fireEvent.change(screen.getByLabelText('Business reason'), { target: { value: '   ' } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Preview request' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Preview request' }))
  const reason = screen.getByRole('textbox', { name: /Business reason/ })
  expect(reason).toHaveAccessibleDescription('Enter text other than spaces.')
  expect(preview).not.toHaveBeenCalled()
  fireEvent.change(reason, { target: { value: 'Prepare quarterly reports' } })
  fireEvent.click(screen.getByRole('button', { name: 'Preview request' }))
  await waitFor(() => expect(preview).toHaveBeenCalledWith({ planId, termMonths: 3 }))
})

it('shows a proposal backend error at its field, preserves the input and translates the visible error', async () => {
  server.use(
    http.post('*/api/v1/access-requests/proposals', () =>
      HttpResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Developer-only text',
            details: { issues: [{ path: 'homepageUrl', code: 'invalid_format' }] }
          }
        },
        { status: 422 }
      )
    )
  )
  mount(<SoftwareProposalForm onCreated={vi.fn()} onUsePlan={vi.fn()} />)
  for (const [name, value] of [
    ['Software name', 'Reporting tool'],
    ['Homepage', 'https://example.com'],
    ['Purpose', 'Prepare reports'],
    ['Data to be processed', 'Internal reports'],
    ['Term of use (months)', '3']
  ])
    fireEvent.change(screen.getByLabelText(name), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Submit request' }))
  const website = screen.getByRole('textbox', { name: /Homepage/ })
  await waitFor(() => expect(website).toHaveAttribute('aria-invalid', 'true'))
  expect(website).toHaveValue('https://example.com')
  expect(website).toHaveAccessibleDescription('Enter a full website address, such as https://example.com.')
  await setAppLanguage('vi', false)
  expect(website).toHaveAccessibleDescription('Vui lòng nhập địa chỉ website đầy đủ, ví dụ https://example.com.')
  expect(screen.queryByText('Developer-only text')).not.toBeInTheDocument()
})

it('attaches a server-required withdrawal reason to the reason input and blocks empty retries', async () => {
  const writes = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests/:id/withdraw', () => {
      writes()
      return HttpResponse.json({ error: { code: 'ACCESS_REQUEST.REASON_REQUIRED' } }, { status: 422 })
    })
  )
  mount(<EmployeeRequestWithdrawal id={requestId} />)
  fireEvent.click(screen.getByRole('button', { name: 'Withdraw request' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Withdraw request' }))
  const reason = screen.getByRole('textbox', { name: /Reason for withdrawal/ })
  await waitFor(() => expect(reason).toHaveAttribute('aria-invalid', 'true'))
  expect(reason).toHaveAccessibleDescription('Fill in this field.')
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Withdraw request' }))
  expect(writes).toHaveBeenCalledTimes(1)
})
