import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { RequestRevision } from './components/request-revision'
import { PlanSwitchSourcePicker } from './components/plan-switch-source-picker'

// Current contract: changes/2026-12-04-main-39be2d8d-openapi.md (#160),
// flows/paid-access-request.md: resubmit preserves its saved source and takes only replyNote.
const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => setAppLanguage('en', false))

it.each(['ACCESS_REQUEST.HOLDS_OTHER_PLAN', 'ACCESS_REQUEST.SWITCH_SOURCE_INVALID'])(
  'requires a new request after resubmit refuses the saved source with %s',
  async (code) => {
    const bodies: unknown[] = []
    server.use(
      http.post('*/api/v1/access-requests/request-id/resubmission', async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json({ error: { code } }, { status: code.endsWith('INVALID') ? 422 : 409 })
      })
    )
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RequestRevision id='request-id' group={false} departmentId='department-id' />
      </QueryClientProvider>
    )
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Updated justification' } })
    fireEvent.click(screen.getByRole('button', { name: 'Resubmit request' }))
    expect(await screen.findByRole('status')).toHaveTextContent(/Withdraw.*new plan change request/)
    expect(screen.getByRole('button', { name: 'Resubmit request' })).toBeDisabled()
    expect(bodies).toEqual([{ replyNote: 'Updated justification' }])
  }
)

it('opens the blocking request supplied by the current GH-4 error', async () => {
  const open = vi.fn()
  server.use(
    http.post('*/api/v1/access-requests/request-id/resubmission', () =>
      HttpResponse.json(
        { error: { code: 'ACCESS_REQUEST.SWITCH_SOURCE_BUSY', details: { requestId: 'blocking-id' } } },
        { status: 409 }
      )
    )
  )
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RequestRevision id='request-id' group={false} departmentId='department-id' onOpenRequest={open} />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Resubmit request' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Open the request blocking this switch' }))
  await waitFor(() => expect(open).toHaveBeenCalledWith('blocking-id'))
})

it('preselects the sole source and requires confirmation while treating ongoing revocation as information', () => {
  const change = vi.fn()
  render(
    <PlanSwitchSourcePicker
      disabled={false}
      onChange={change}
      plans={[
        {
          assignmentId: 'old-id',
          planId: 'old-plan',
          planName: 'Standard',
          provisioningType: 'K2',
          monthlyPrice: { amount: '250000', currency: 'VND' },
          paidThroughOn: '2026-12-31',
          revocationUnderWay: true
        }
      ]}
    />
  )
  expect(screen.getByRole('radio')).toBeEnabled()
  expect(screen.getByRole('radio')).toBeChecked()
  expect(change).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('checkbox', { name: /replaces Standard/ }))
  expect(change).toHaveBeenCalledWith('old-id')
})
