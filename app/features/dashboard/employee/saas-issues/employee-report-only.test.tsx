import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { assignmentId, pageResponse, plan, softwareIssue } from '../../../../../test/fixtures/employee-api'
import { EmployeeReportIssue } from './views/employee-report-issue'
import { EmployeeIssueDetail } from './views/employee-issue-detail'

const server = setupServer(
  http.get('*/api/v1/saas-issues/:id/evidence-files', () => HttpResponse.json(pageResponse())),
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
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
})
function mount(node: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>
  )
}
async function fill() {
  fireEvent.click(await screen.findByRole('combobox', { name: /assignment/i }))
  fireEvent.click(await screen.findByRole('option', { name: /Test Software/ }))
  fireEvent.change(screen.getByLabelText('Occurred at'), { target: { value: '2026-11-01T09:30' } })
  fireEvent.change(screen.getByLabelText('Description'), { target: { value: '  Cannot use my software  ' } })
}
it('sends only the report payload once and navigates after confirmation', async () => {
  let finish: () => void = () => undefined
  const pending = new Promise<void>((resolve) => {
    finish = resolve
  })
  const sent = vi.fn()
  const created = vi.fn()
  server.use(
    http.post('*/api/v1/saas-issues', async ({ request }) => {
      sent(await request.json())
      await pending
      return HttpResponse.json({ success: true, data: softwareIssue }, { status: 201 })
    })
  )
  mount(<EmployeeReportIssue onCreated={created} onBack={vi.fn()} />)
  await fill()
  fireEvent.click(screen.getByRole('button', { name: 'Report issue' }))
  fireEvent.click(screen.getByRole('button', { name: 'Report issue' }))
  await waitFor(() => expect(sent).toHaveBeenCalledTimes(1))
  expect(created).not.toHaveBeenCalled()
  expect(sent.mock.calls[0][0]).toEqual({
    assignmentId,
    category: 'NO_ACCESS',
    impact: 'UNUSABLE',
    description: 'Cannot use my software',
    occurredAt: new Date('2026-11-01T09:30').toISOString()
  })
  finish()
  await waitFor(() => expect(created).toHaveBeenCalledWith(softwareIssue.id))
})
it('retains a failed report for correction without making up a tracking id', async () => {
  server.use(
    http.post('*/api/v1/saas-issues', () => HttpResponse.json({ error: { code: 'VALIDATION_ERROR' } }, { status: 422 }))
  )
  const created = vi.fn()
  mount(<EmployeeReportIssue onCreated={created} onBack={vi.fn()} />)
  await fill()
  fireEvent.click(screen.getByRole('button', { name: 'Report issue' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Report issue' })).not.toBeDisabled())
  expect(screen.getByLabelText('Description')).toHaveValue('  Cannot use my software  ')
  expect(created).not.toHaveBeenCalled()
})
it('shows an external follow-up state and original duplicate reference without chat actions', async () => {
  server.use(
    http.get('*/api/v1/saas-issues/:id', () =>
      HttpResponse.json({
        success: true,
        data: {
          ...softwareIssue,
          state: 'WAITING_REPORTER',
          duplicateOf: { id: assignmentId, code: 'ISSUE-ORIGINAL' },
          duplicateReason: 'Same incident'
        }
      })
    )
  )
  mount(<EmployeeIssueDetail id={softwareIssue.id} onBack={vi.fn()} />)
  expect(await screen.findByText(/follow-up takes place outside/)).toBeVisible()
  expect(screen.getByText('ISSUE-ORIGINAL')).toBeVisible()
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /reply|reopen/i })).not.toBeInTheDocument()
})
