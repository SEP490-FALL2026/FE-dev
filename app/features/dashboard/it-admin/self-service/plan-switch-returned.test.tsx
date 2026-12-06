import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest'
import { blockingRequestId, openReturned, requestId, returnedRequest, server } from './plan-switch.test-utils'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())

it.each(['ACCESS_REQUEST.HOLDS_OTHER_PLAN', 'ACCESS_REQUEST.SWITCH_SOURCE_INVALID'])(
  'IT returned request %s sends replyNote only and requires withdrawing before choosing a new source',
  async (code) => {
    const bodies: unknown[] = []
    const withdrawn: unknown[] = []
    server.use(
      http.post(`*/api/v1/access-requests/${requestId}/resubmission`, async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json(
          { error: { code, details: { reason: 'NOT_HELD' } } },
          { status: code.endsWith('INVALID') ? 422 : 409 }
        )
      }),
      http.post(`*/api/v1/access-requests/${requestId}/withdraw`, async ({ request }) => {
        withdrawn.push(await request.json())
        return HttpResponse.json({ data: { request: { ...returnedRequest, state: 'WITHDRAWN' } } })
      })
    )
    await openReturned()
    expect(screen.getByText('Replaces Current Standard')).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    const reply = screen.getByRole('textbox', { name: 'Reply to the reviewer' })
    expect(reply).toBeRequired()
    expect(screen.getByRole('button', { name: 'Resubmit request' })).toBeDisabled()
    fireEvent.change(reply, { target: { value: '  Updated justification  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Resubmit request' }))
    await screen.findByText(
      'This returned request cannot change its replacement source. Withdraw it and create a new plan change request.'
    )
    await waitFor(() => expect(screen.getByRole('button', { name: 'Resubmit request' })).toBeDisabled())
    expect(reply).toHaveValue('  Updated justification  ')
    expect(bodies).toEqual([{ replyNote: 'Updated justification' }])
    fireEvent.click(screen.getByRole('button', { name: 'Resubmit request' }))
    expect(bodies).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw and create a new request' }))
    const dialog = await screen.findByRole('dialog', { name: 'Withdraw this request?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Withdraw and create a new request' }))
    await waitFor(() => expect(screen.getByTestId('current-search')).toHaveTextContent('tab=personal-software-request'))
    expect(withdrawn).toEqual([{}])
  }
)

it.each(['ACCESS_REQUEST.SWITCH_SOURCE_BUSY', 'ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN'])(
  'IT returned request %s links the blocking request without changing its saved source',
  async (code) => {
    const submissions: unknown[] = []
    server.use(
      http.post(`*/api/v1/access-requests/${requestId}/resubmission`, async ({ request }) => {
        submissions.push(await request.json())
        return HttpResponse.json(
          { error: { code, details: { requestId: blockingRequestId, reason: 'ALREADY_BEING_SWITCHED' } } },
          { status: 409 }
        )
      })
    )
    await openReturned()
    fireEvent.change(screen.getByRole('textbox', { name: 'Reply to the reviewer' }), {
      target: { value: 'Please review the upgrade' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Resubmit request' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Open the request blocking this switch' }))
    await waitFor(() =>
      expect(screen.getByTestId('current-search')).toHaveTextContent(`requestContextId=${blockingRequestId}`)
    )
    expect(screen.getByTestId('current-search')).toHaveTextContent('tab=provisioning')
    expect(submissions).toEqual([{ replyNote: 'Please review the upgrade' }])
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  }
)
