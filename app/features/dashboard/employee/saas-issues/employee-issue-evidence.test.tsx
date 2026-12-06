import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { pageResponse, requestId, assignmentId } from '../../../../../test/fixtures/employee-api'
import { EmployeeIssueEvidence } from './components/employee-issue-evidence'

const file = {
  id: assignmentId,
  fileName: 'proof.pdf',
  purpose: 'SAAS_ISSUE_EVIDENCE',
  contentType: 'application/pdf',
  sizeBytes: 1024,
  attachedAt: '2026-12-04T10:00:00Z'
}
const server = setupServer(
  http.get('*/api/v1/saas-issues/:id/evidence-files', () => HttpResponse.json(pageResponse([file])))
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
beforeEach(() => setAppLanguage('en', false))
function mount() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EmployeeIssueEvidence issueId={requestId} />
    </QueryClientProvider>
  )
}
it('obtains a fresh short-lived link for each download without reading the generic document route', async () => {
  const links = vi.fn()
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  server.use(
    http.post('*/api/v1/saas-issues/:id/evidence-files/:fileId/links', ({ params }) => {
      links(params.id, params.fileId)
      return HttpResponse.json({
        success: true,
        data: { url: 'https://files.example.test/proof.pdf', expiresAt: '2099-01-01T00:00:00Z' }
      })
    })
  )
  mount()
  fireEvent.click(await screen.findByRole('button', { name: 'Download proof.pdf' }))
  await waitFor(() => expect(click).toHaveBeenCalledTimes(1))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Download proof.pdf' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Download proof.pdf' }))
  await waitFor(() => expect(links).toHaveBeenCalledTimes(2))
  expect(links).toHaveBeenCalledWith(requestId, assignmentId)
})
it('hides inaccessible evidence on a 404 without changing report content', async () => {
  server.use(
    http.get('*/api/v1/saas-issues/:id/evidence-files', () =>
      HttpResponse.json({ error: { code: 'SAAS_ISSUE.NOT_FOUND' } }, { status: 404 })
    )
  )
  mount()
  await waitFor(() => expect(screen.queryByRole('region', { name: 'IT evidence files' })).not.toBeInTheDocument())
})
it('loads subsequent evidence pages through the report-specific endpoint', async () => {
  const pages: number[] = []
  server.use(
    http.get('*/api/v1/saas-issues/:id/evidence-files', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page'))
      pages.push(page)
      return HttpResponse.json(
        pageResponse([{ ...file, fileName: page === 1 ? 'proof.pdf' : 'follow-up.pdf' }], page, 2)
      )
    })
  )
  mount()
  await screen.findByRole('button', { name: 'Download proof.pdf' })
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(await screen.findByRole('button', { name: 'Download follow-up.pdf' })).toBeVisible()
  expect(pages).toEqual([1, 2])
})
it('does not navigate to expired or unsafe download URLs', async () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const called = vi.fn()
  server.use(
    http.post('*/api/v1/saas-issues/:id/evidence-files/:fileId/links', () => {
      called()
      return HttpResponse.json({
        success: true,
        data: { url: 'javascript:alert(1)', expiresAt: '2099-01-01T00:00:00Z' }
      })
    })
  )
  mount()
  fireEvent.click(await screen.findByRole('button', { name: 'Download proof.pdf' }))
  await waitFor(() => expect(called).toHaveBeenCalledOnce())
  await waitFor(() => expect(screen.getByRole('button', { name: 'Download proof.pdf' })).toBeEnabled())
  expect(click).not.toHaveBeenCalled()
})
