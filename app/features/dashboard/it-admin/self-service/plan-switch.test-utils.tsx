import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { expect, vi } from 'vitest'
import type {
  AccessRequestResponseDtoDataRequest,
  PreviewResponseDtoDataPreviewOtherPlansHeldItem
} from '~/shared/api/generated/model/access-requests'
import { setAppLanguage } from '~/shared/i18n/i18n'
import {
  accessRequest,
  employeeId,
  employeeProfile,
  pageResponse,
  planId,
  requestId,
  requestPreview
} from '../../../../../test/fixtures/employee-api'
import { catalogApplication, catalogPlan, catalogPlanDetails } from '../../../../../test/fixtures/employee-catalog'
import { ItPersonalSoftwareRequestView } from './views/it-personal-software-request-view'
import { ItPersonalRequestsView } from './views/it-personal-requests-view'

export { employeeId, planId, requestId }
export const sourceId = '44444444-4444-4444-8444-444444444444'
export const secondSourceId = '55555555-5555-4555-8555-555555555555'
export const blockingRequestId = '66666666-6666-4666-8666-666666666666'
export const ticketId = '77777777-7777-4777-8777-777777777777'
export const source: PreviewResponseDtoDataPreviewOtherPlansHeldItem = {
  assignmentId: sourceId,
  planId: 'old-plan',
  planName: 'Current Standard',
  provisioningType: 'K1',
  monthlyPrice: { amount: '20', currency: 'USD' },
  paidThroughOn: '2026-12-31',
  revocationUnderWay: false
}
export const secondSource: PreviewResponseDtoDataPreviewOtherPlansHeldItem = {
  assignmentId: secondSourceId,
  planId: 'other-old-plan',
  planName: 'Current Business',
  provisioningType: 'K2',
  monthlyPrice: null,
  paidThroughOn: null,
  revocationUnderWay: true
}
export const returnedRequest: AccessRequestResponseDtoDataRequest = {
  ...accessRequest,
  state: 'AWAITING_REQUESTER_REVISION' as const,
  planSwitch: {
    fromAssignmentId: sourceId,
    fromPlan: { id: source.planId, name: source.planName },
    fromProvisioningType: 'K1' as const,
    fromMonthlyPrice: source.monthlyPrice,
    fromPaidThroughOn: source.paidThroughOn,
    outcome: null,
    revocationTaskId: null
  },
  needDecision: {
    decision: 'RETURNED' as const,
    decidedAt: '2026-12-04T00:00:00Z',
    decidedBy: { employeeId, employeeCode: 'HEAD', fullName: 'Department Head' },
    deciderRole: 'MANAGER' as const,
    reason: 'Clarify the replacement'
  }
}
export const calls: { path: string; body: unknown }[] = []
export const state = { held: [source], previewAllowed: true }
async function record(request: Request) {
  const text = await request.text()
  const body: unknown = text ? JSON.parse(text) : null
  calls.push({ path: new URL(request.url).pathname.replace(/^\/backend(?=\/api\/v1\/)/, ''), body })
  return body as { switchFromAssignmentId?: string }
}
export const server = setupServer(
  http.get('*/api/v1/me', () => HttpResponse.json({ data: { ...employeeProfile, roles: ['IT_ADMIN'] } })),
  http.get('*/api/v1/requestable-applications', () => HttpResponse.json(pageResponse([catalogApplication]))),
  http.get('*/api/v1/requestable-plans', () =>
    HttpResponse.json(pageResponse([{ ...catalogPlan, name: 'Target Premium', provisioningType: 'K2' }]))
  ),
  http.get('*/api/v1/requestable-plans/:id', () =>
    HttpResponse.json({ data: { ...catalogPlanDetails, name: 'Target Premium', provisioningType: 'K2' } })
  ),
  http.post('*/api/v1/access-requests/preview', async ({ request }) => {
    const body = await record(request)
    const selected = state.held.some((held) => held.assignmentId === body.switchFromAssignmentId)
    return HttpResponse.json({
      data: {
        preview: {
          ...requestPreview,
          canSubmit: selected && state.previewAllowed,
          limits: { ...requestPreview.limits, refusal: body.switchFromAssignmentId ? null : 'HOLDS_OTHER_PLAN' },
          otherPlansHeld: state.held
        }
      }
    })
  }),
  http.post('*/api/v1/access-requests', async ({ request }) => {
    await record(request)
    return HttpResponse.json({ data: { request: accessRequest } }, { status: 201 })
  }),
  http.post('*/api/v1/request-tickets', async ({ request }) => {
    await record(request)
    return HttpResponse.json(
      {
        data: {
          ticket: {
            id: ticketId,
            requester: accessRequest.requester,
            department: accessRequest.department,
            submittedAt: '2026-12-05T00:00:00Z',
            status: 'IN_PROGRESS',
            items: [
              {
                position: 1,
                requestId,
                plan: { id: planId, name: 'Target Premium' },
                state: 'PENDING',
                termMonths: 3,
                routingMode: 'VIA_HEAD',
                latestReply: null
              }
            ]
          }
        }
      },
      { status: 201 }
    )
  }),
  http.get('*/api/v1/access-requests/:id', () => HttpResponse.json({ data: { request: returnedRequest } })),
  http.get('*/api/v1/me/access-requests', () => HttpResponse.json(pageResponse([]))),
  http.get('*/api/v1/evidence-files', () => HttpResponse.json(pageResponse([])))
)

function LocationProbe() {
  return <output data-testid='current-search'>{useLocation().search}</output>
}
export async function openCreate(mode: 'single' | 'ticket' = 'single') {
  await setAppLanguage('en', false)
  const navigate = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ItPersonalSoftwareRequestView onSelectTab={navigate} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await screen.findByRole('combobox', { name: 'Software' })
  if (mode === 'single') fireEvent.click(screen.getByRole('button', { name: 'One plan or internal software' }))
  return navigate
}
export async function selectTarget() {
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Software' })).toBeEnabled())
  fireEvent.focus(screen.getByRole('combobox', { name: 'Software' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Test Software' }))
  fireEvent.focus(screen.getByRole('combobox', { name: 'Software plan' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Target Premium' }))
  fireEvent.change(screen.getByLabelText('Reason for this item'), { target: { value: '  Upgrade for design work  ' } })
  fireEvent.change(screen.getByLabelText(/^Term of use/), { target: { value: '3' } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Check this item' })).toBeEnabled())
}
export async function discoverSources() {
  fireEvent.click(screen.getByRole('button', { name: 'Check this item' }))
  await screen.findByRole('radio', { name: /Current Standard/ })
}
export async function confirmSource(name = 'Current Standard') {
  fireEvent.click(screen.getByRole('checkbox', { name: new RegExp(`replaces ${name}`) }))
  fireEvent.click(screen.getByRole('button', { name: 'Check this item' }))
  await screen.findByText('The item has been checked. Eligibility is checked again when sending.')
}
export async function openReturned() {
  await setAppLanguage('en', false)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/?personalRequestId=${requestId}`]}>
        <ItPersonalRequestsView onSelectTab={vi.fn()} />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await screen.findByRole('button', { name: 'Resubmit request' })
}
