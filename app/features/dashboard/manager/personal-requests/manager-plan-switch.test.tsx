import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import {
  accessRequest,
  assignmentId,
  employeeId,
  planId,
  requestId,
  requestPreview
} from '../../../../../test/fixtures/employee-api'
import { employeeCatalogHandlers } from '../../../../../test/fixtures/employee-catalog'
import { ManagerPersonalRequest } from './views/manager-personal-request'
import { RequestRevision } from '~/entities/request/components/request-revision'

const held = {
  assignmentId,
  planId: employeeId,
  planName: 'Previous plan',
  provisioningType: 'K2',
  monthlyPrice: null,
  paidThroughOn: null,
  revocationUnderWay: false
}
const server = setupServer(
  ...employeeCatalogHandlers,
  http.post('*/api/v1/access-requests/preview', async ({ request }) => {
    const body = (await request.json()) as { switchFromAssignmentId?: string }
    return HttpResponse.json({
      success: true,
      data: {
        preview: {
          ...requestPreview,
          otherPlansHeld: [held],
          canSubmit: body.switchFromAssignmentId === assignmentId,
          limits: { ...requestPreview.limits, refusal: body.switchFromAssignmentId ? null : 'HOLDS_OTHER_PLAN' }
        }
      }
    })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => setAppLanguage('en', false))
function mount(children?: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/?tab=personal-request&planId=${planId}`]}>
        {children ?? <ManagerPersonalRequest onOpen={vi.fn()} />}
      </MemoryRouter>
    </QueryClientProvider>
  )
}
async function review() {
  mount()
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Software plan' })).toHaveValue('Standard'))
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'My project needs' } })
  fireEvent.change(screen.getByLabelText('Term of use (months)'), { target: { value: '6' } })
  fireEvent.click(screen.getByRole('button', { name: 'Review request' }))
  await screen.findByLabelText('Plan to replace')
}
it('confirms the replacement source and includes it in a manager personal request', async () => {
  const sent = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests', async ({ request }) => {
      sent(await request.json())
      return HttpResponse.json({ success: true, data: { request: accessRequest } })
    })
  )
  await review()
  expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm replacement and update preview' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Submit' }))
  await waitFor(() =>
    expect(sent).toHaveBeenCalledExactlyOnceWith({
      planId,
      businessReason: 'My project needs',
      termMonths: 6,
      switchFromAssignmentId: assignmentId
    })
  )
})
it('links a pending replacement request in the manager workspace and retains the reason', async () => {
  server.use(
    http.post('*/api/v1/access-requests', () =>
      HttpResponse.json(
        { error: { code: 'ACCESS_REQUEST.SWITCH_SOURCE_BUSY', details: { requestId } } },
        { status: 409 }
      )
    )
  )
  await review()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm replacement and update preview' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Submit' }))
  expect(await screen.findByRole('link', { name: 'Open existing request' })).toHaveAttribute(
    'href',
    `/?tab=request-approval&id=${requestId}`
  )
  expect(screen.getByLabelText('Reason')).toHaveValue('My project needs')
})
it('uses the manager request route for plan-switch recovery during resubmission', async () => {
  server.use(
    http.post('*/api/v1/access-requests/:id/resubmission', () =>
      HttpResponse.json(
        { error: { code: 'ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN', details: { requestId } } },
        { status: 409 }
      )
    )
  )
  mount(
    <RequestRevision
      id={requestId}
      departmentId={employeeId}
      group={false}
      planSwitchRecovery
      requestTab='request-approval'
    />
  )
  fireEvent.click(screen.getByRole('button', { name: 'Resubmit request' }))
  expect(await screen.findByRole('link', { name: 'Open existing request' })).toHaveAttribute(
    'href',
    `/?tab=request-approval&id=${requestId}`
  )
})
