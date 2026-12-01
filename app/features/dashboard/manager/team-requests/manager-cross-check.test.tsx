import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { answerChecklist, policyStepHandlers } from '../../../../../test/fixtures/policy'
import { requestId } from '../../../../../test/fixtures/employee-api'
import { ManagerNeedForm } from './components/manager-need-form'
import { ManagerDecisionAnalysis } from './components/manager-decision-analysis'

const writes = vi.fn()
const server = setupServer(...policyStepHandlers)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  writes.mockReset()
  await setAppLanguage('en', false)
})
function mount(child: React.ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {child}
    </QueryClientProvider>
  )
}

it('requires explicit confirmation of every mismatch and preserves the original checklist on resubmit', async () => {
  server.use(
    http.post('*/api/v1/access-requests/:id/need-decision', async ({ request }) => {
      const body = (await request.json()) as { confirmations?: unknown[] }
      writes(body)
      if (!body.confirmations)
        return HttpResponse.json(
          {
            error: {
              code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
              details: {
                mismatches: [{ requestId, questionCode: '1.2-08', heldPlanName: 'Existing plan', groupName: 'Design' }]
              }
            }
          },
          { status: 422 }
        )
      return HttpResponse.json({ success: true, data: { request: { id: requestId } } })
    })
  )
  mount(<ManagerNeedForm id={requestId} />)
  await answerChecklist()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  fireEvent.click(screen.getAllByRole('button', { name: 'Confirm' }).at(-1)!)
  const confirm = await screen.findByRole('button', { name: 'Confirm and approve' })
  expect(confirm).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Confirm approval' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Note (optional)' }), {
    target: { value: '  Replacing the old tool  ' }
  })
  fireEvent.click(confirm)
  await waitFor(() => expect(writes).toHaveBeenCalledTimes(2))
  expect(writes.mock.calls[1][0]).toEqual({
    ...writes.mock.calls[0][0],
    confirmations: [{ requestId, questionCode: '1.2-08', note: 'Replacing the old tool' }]
  })
})

it('loads assistance only when opened and leaves the core decision available after an analysis failure', async () => {
  const reads = vi.fn()
  server.use(
    http.get('*/api/v1/access-requests/:id/decision-analysis', () => {
      reads()
      return HttpResponse.json({}, { status: 503 })
    })
  )
  mount(<ManagerDecisionAnalysis id={requestId} />)
  expect(reads).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'View decision assessment' }))
  await waitFor(() => expect(reads).toHaveBeenCalledTimes(1))
  expect(await screen.findByRole('button', { name: 'Retry' })).toBeEnabled()
})
