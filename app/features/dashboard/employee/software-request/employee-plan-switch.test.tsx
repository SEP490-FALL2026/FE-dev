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
  planId,
  requestId,
  requestPreview
} from '../../../../../test/fixtures/employee-api'
import { chooseCatalogPlan, employeeCatalogHandlers } from '../../../../../test/fixtures/employee-catalog'
import { EmployeeLiveCreateView } from './views/employee-live-create-view'
import { RequestRevision } from '~/entities/request/components/request-revision'
import { RequestPlanSwitch } from '~/entities/request/components/request-plan-switch'

const otherId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const held = {
  assignmentId,
  planId: otherId,
  planName: 'Old Standard',
  provisioningType: 'K2' as const,
  monthlyPrice: null,
  paidThroughOn: '2026-12-31',
  revocationUnderWay: false
}
const previewBodies: unknown[] = []
const server = setupServer(
  ...employeeCatalogHandlers,
  http.post('*/api/v1/access-requests/preview', async ({ request }) => {
    const body = (await request.json()) as { switchFromAssignmentId?: string }
    previewBodies.push(body)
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
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
  previewBodies.length = 0
})
beforeEach(() => setAppLanguage('en', false))
function mount(children?: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/?planId=${planId}`]}>
        {children ?? <EmployeeLiveCreateView onSelectTab={vi.fn()} />}
      </MemoryRouter>
    </QueryClientProvider>
  )
}
async function review() {
  mount()
  await chooseCatalogPlan()
  fireEvent.change(await screen.findByLabelText('Term of use (months)'), { target: { value: '6' } })
  fireEvent.change(screen.getByLabelText('Business reason'), { target: { value: 'Project work' } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Preview request' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Preview request' }))
  await screen.findByLabelText('Plan to replace')
}
async function confirm() {
  fireEvent.click(screen.getByRole('button', { name: 'Confirm replacement and update preview' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeEnabled())
}
it('requires explicit confirmation and submits the previewed source exactly once', async () => {
  const submit = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests', async ({ request }) => {
      submit(await request.json())
      return HttpResponse.json({ success: true, data: { request: accessRequest } })
    })
  )
  await review()
  expect(screen.getByLabelText('Plan to replace')).toHaveValue(assignmentId)
  expect(screen.getByRole('button', { name: 'Submit request' })).toBeDisabled()
  expect(previewBodies).toEqual([{ planId, termMonths: 6 }])
  await confirm()
  fireEvent.click(screen.getByRole('button', { name: 'Submit request' }))
  fireEvent.click(screen.getByRole('button', { name: 'Submit request' }))
  await waitFor(() =>
    expect(submit).toHaveBeenCalledExactlyOnceWith({
      planId,
      termMonths: 6,
      businessReason: 'Project work',
      switchFromAssignmentId: assignmentId
    })
  )
})
it('stores the confirmed source when saving an individual draft', async () => {
  const save = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests/drafts', async ({ request }) => {
      save(await request.json())
      return HttpResponse.json({ success: true, data: { draft: { id: requestId } } })
    })
  )
  await review()
  await confirm()
  fireEvent.click(screen.getByRole('button', { name: 'Save draft' }))
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ switchFromAssignmentId: assignmentId, kind: 'INDIVIDUAL' })
    )
  )
})
it('requires confirmation again after changing a previously confirmed source', async () => {
  const submit = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests/preview', async ({ request }) => {
      const body = (await request.json()) as { switchFromAssignmentId?: string }
      return HttpResponse.json({
        success: true,
        data: {
          preview: {
            ...requestPreview,
            otherPlansHeld: [held, { ...held, assignmentId: otherId, planName: 'Legacy plan' }],
            canSubmit: !!body.switchFromAssignmentId
          }
        }
      })
    }),
    http.post('*/api/v1/access-requests', async ({ request }) => {
      submit(await request.json())
      return HttpResponse.json({ success: true, data: { request: accessRequest } })
    })
  )
  await review()
  expect(screen.getByLabelText('Plan to replace')).toHaveValue('')
  fireEvent.change(screen.getByLabelText('Plan to replace'), { target: { value: assignmentId } })
  await confirm()
  fireEvent.change(screen.getByLabelText('Plan to replace'), { target: { value: otherId } })
  expect(screen.getByRole('button', { name: 'Submit request' })).toBeDisabled()
  await confirm()
  fireEvent.click(screen.getByRole('button', { name: 'Submit request' }))
  await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({ switchFromAssignmentId: otherId })))
})
it('shows old-plan facts and the outcome in request detail without exposing an IT task link', () => {
  mount(
    <RequestPlanSwitch
      value={{
        fromAssignmentId: assignmentId,
        fromPlan: { id: otherId, name: 'Old Standard' },
        fromProvisioningType: 'K2',
        fromMonthlyPrice: null,
        fromPaidThroughOn: '2026-12-31',
        outcome: 'REVOKE_AFTER_GRANT',
        revocationTaskId: requestId
      }}
    />
  )
  expect(screen.getByRole('heading', { name: 'Replaces Old Standard' })).toBeVisible()
  expect(screen.getByText('Revocation of the old plan has been scheduled.')).toBeVisible()
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})
it('does not submit a source which the preview now considers unavailable', async () => {
  await review()
  server.use(
    http.post('*/api/v1/access-requests/preview', () =>
      HttpResponse.json({
        success: true,
        data: {
          preview: {
            ...requestPreview,
            otherPlansHeld: [held],
            canSubmit: false,
            limits: { ...requestPreview.limits, refusal: null }
          }
        }
      })
    )
  )
  fireEvent.click(screen.getByRole('button', { name: 'Confirm replacement and update preview' }))
  expect(await screen.findByText(/selected plan cannot be replaced right now/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Submit request' })).toBeDisabled()
  expect(screen.getByLabelText('Business reason')).toHaveValue('Project work')
})
it('links a racing open request and keeps the entered business reason', async () => {
  server.use(
    http.post('*/api/v1/access-requests', () =>
      HttpResponse.json(
        {
          error: { code: 'ACCESS_REQUEST.SWITCH_SOURCE_BUSY', details: { requestId: otherId, reason: 'RENEWAL_OPEN' } }
        },
        { status: 409 }
      )
    )
  )
  await review()
  await confirm()
  fireEvent.click(screen.getByRole('button', { name: 'Submit request' }))
  expect(await screen.findByRole('link', { name: 'Open existing request' })).toHaveAttribute(
    'href',
    expect.stringContaining(otherId)
  )
  expect(screen.getByLabelText('Business reason')).toHaveValue('Project work')
})
it('guides returned requests to withdraw and recreate without adding unsupported resubmit fields', async () => {
  const bodies: string[] = []
  server.use(
    http.post('*/api/v1/access-requests/:id/resubmission', async ({ request }) => {
      bodies.push(await request.text())
      return HttpResponse.json({ error: { code: 'ACCESS_REQUEST.HOLDS_OTHER_PLAN' } }, { status: 409 })
    })
  )
  mount(<RequestRevision id={requestId} group={false} departmentId={planId} planSwitchRecovery />)
  fireEvent.click(screen.getByRole('button', { name: 'Resubmit request' }))
  expect(await screen.findByText(/Withdraw this returned request/)).toBeVisible()
  expect(bodies).toEqual([''])
})
