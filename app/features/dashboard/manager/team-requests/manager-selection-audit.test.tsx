import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { needItem } from '../../../../../test/fixtures/manager-integration'
import { answerChecklist, policyStepHandlers } from '../../../../../test/fixtures/policy'
import { ManagerNeedSelectionDialog } from './components/manager-need-selection-dialog'

const writes = vi.fn()
const server = setupServer(
  ...policyStepHandlers,
  http.post('*/api/v1/access-requests/:id/need-decision', async ({ request }) => {
    const body = (await request.json()) as { confirmations?: unknown[] }
    writes(body)
    if (!body.confirmations)
      return HttpResponse.json(
        {
          error: {
            code: 'POLICY.CROSS_CHECK_UNCONFIRMED',
            details: {
              mismatches: [{ requestId: needItem.requestId, questionCode: '1.2-08', heldPlanName: 'Existing' }]
            }
          }
        },
        { status: 422 }
      )
    return HttpResponse.json({ success: true, data: { request: { id: needItem.requestId } } })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())

it('keeps the originally submitted analysis ID when a newer card arrives during cross-check', async () => {
  await setAppLanguage('en', false)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = (analysisId: string) => (
    <QueryClientProvider client={client}>
      <ManagerNeedSelectionDialog
        rows={[needItem]}
        requestAnalyses={{ [needItem.stepId]: analysisId }}
        onClose={vi.fn()}
      />
    </QueryClientProvider>
  )
  const { rerender } = render(view('original-analysis'))
  await answerChecklist()
  fireEvent.click(screen.getByRole('radio', { name: 'Approve need' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  const confirm = await screen.findByRole('button', { name: 'Confirm and approve' })
  rerender(view('new-analysis'))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Confirm approval' }))
  fireEvent.click(confirm)
  await waitFor(() => expect(writes).toHaveBeenCalledTimes(2))
  expect(writes.mock.calls[0][0]).toMatchObject({ analysisId: 'original-analysis' })
  expect(writes.mock.calls[1][0]).toMatchObject({ analysisId: 'original-analysis' })
})
