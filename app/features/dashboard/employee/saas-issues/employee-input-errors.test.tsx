import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { assignmentId, pageResponse, plan } from '../../../../../test/fixtures/employee-api'
import { EmployeeReportIssue } from './views/employee-report-issue'

const server = setupServer(
  http.get('*/api/v1/saas-issues/options', () =>
    HttpResponse.json({
      success: true,
      data: {
        ...pageResponse([{ assignmentId, plan, grantTaskId: null }]).data,
        descriptionMaxLength: 2000,
        categories: {},
        impacts: {},
        secretWarning: { code: 'WARNING', message: '' }
      }
    })
  )
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
beforeEach(async () => {
  await setAppLanguage('en', false)
})

function mount() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <EmployeeReportIssue onCreated={vi.fn()} onBack={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}
async function fill(description = 'Cannot use the software', occurredAt = '2026-11-01T09:30') {
  fireEvent.click(await screen.findByRole('combobox', { name: /assignment|quyền phần mềm/i }))
  fireEvent.click(await screen.findByRole('option', { name: /Test Software/ }))
  fireEvent.change(screen.getByLabelText(/Occurred at|Thời điểm xảy ra/), { target: { value: occurredAt } })
  fireEvent.change(screen.getByLabelText(/Description|Mô tả$/), { target: { value: description } })
}
function send() {
  fireEvent.click(screen.getByRole('button', { name: /^(Report issue|Gửi báo lỗi)$/ }))
}

it.each(['vi', 'en'] as const)(
  'explains whitespace-only reports in %s and preserves the description',
  async (language) => {
    await setAppLanguage(language, false)
    const sent = vi.fn()
    server.use(
      http.post('*/api/v1/saas-issues', () => {
        sent()
        return HttpResponse.json({})
      })
    )
    mount()
    await fill('   ')
    send()
    const description = screen.getByRole('textbox', { name: /Description|Mô tả/ })
    expect(description).toHaveAttribute('aria-invalid', 'true')
    expect(description).toHaveValue('   ')
    expect(description).toHaveFocus()
    expect(description).toHaveAccessibleDescription(
      language === 'vi' ? 'Vui lòng nhập nội dung, không chỉ nhập dấu cách.' : 'Enter text other than spaces.'
    )
    expect(sent).not.toHaveBeenCalled()
  }
)

it.each(['vi', 'en'] as const)('explains a future incident time in %s before sending', async (language) => {
  await setAppLanguage(language, false)
  mount()
  await fill('Cannot sign in', '2099-01-01T10:00')
  send()
  expect(screen.getByLabelText(/Occurred at|Thời điểm xảy ra/)).toHaveAttribute('aria-invalid', 'true')
  expect(
    screen.getByText(
      language === 'vi'
        ? 'Thời điểm xảy ra sự cố không được ở tương lai.'
        : 'The incident time cannot be in the future.'
    )
  ).toBeVisible()
})

it('marks the assignment combobox for a backend field error and clears it on a new selection', async () => {
  server.use(
    http.post('*/api/v1/saas-issues', () =>
      HttpResponse.json(
        { error: { code: 'VALIDATION_ERROR', details: { issues: [{ path: ['assignmentId'], code: 'custom' }] } } },
        { status: 422 }
      )
    )
  )
  mount()
  await fill()
  send()
  const assignment = screen.getByRole('combobox', { name: /assignment/i })
  await waitFor(() => expect(assignment).toHaveAttribute('aria-invalid', 'true'))
  expect(assignment).toHaveAccessibleDescription('This value is not valid. Check and correct this field.')
  fireEvent.click(assignment)
  fireEvent.click(await screen.findByRole('option', { name: /Test Software/ }))
  expect(assignment).not.toHaveAttribute('aria-invalid')
})

it.each(['vi', 'en'] as const)('explains missing IT coverage in %s without blaming entered data', async (language) => {
  await setAppLanguage(language, false)
  const errorToast = vi.spyOn(toast, 'error')
  server.use(
    http.post('*/api/v1/saas-issues', () =>
      HttpResponse.json({ error: { code: 'SAAS_ISSUE.NO_IT_ADMIN', message: 'Developer-only text' } }, { status: 409 })
    )
  )
  mount()
  await fill()
  send()
  await waitFor(() =>
    expect(errorToast).toHaveBeenCalledWith(
      language === 'vi'
        ? 'Chưa có IT Admin tiếp nhận báo cáo. Giữ nội dung và thử lại sau hoặc liên hệ quản trị viên.'
        : 'No IT administrator is available to receive this report. Keep your description and try again later or contact your administrator.',
      expect.anything()
    )
  )
  expect(screen.getByLabelText(/Description|Mô tả$/)).toHaveValue('Cannot use the software')
})
