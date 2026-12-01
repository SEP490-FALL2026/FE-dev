import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ProvisioningEvidenceFiles } from './components/provisioning-evidence-files'

let links = 0,
  hidden = false
const server = setupServer(
  http.get('*/api/v1/provisioning-tasks/:id/evidence-files', ({ params }) =>
    hidden
      ? HttpResponse.json({ error: { code: 'PROVISIONING_TASK.NOT_FOUND' } }, { status: 404 })
      : HttpResponse.json({
          data: {
            items: [
              {
                id: 'file',
                fileName: `${params.id}.webp`,
                stage: 'COMPLETION',
                attachedAt: '2026-12-01T00:00:00Z',
                sizeBytes: 20,
                contentType: 'image/webp'
              }
            ]
          }
        })
  ),
  http.post('*/api/v1/provisioning-tasks/:id/evidence-files/:fileId/links', () => {
    links++
    return hidden
      ? HttpResponse.json({ error: { code: 'PROVISIONING_TASK.NOT_FOUND' } }, { status: 404 })
      : HttpResponse.json({ data: { url: 'https://storage.example.test/download', expiresAt: '2099-01-01T00:00:00Z' } })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  links = 0
  hidden = false
  await setAppLanguage('en', false)
})
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ProvisioningEvidenceFiles taskId='task' />
    </QueryClientProvider>
  )
  return client
}
it('requests a fresh file link only on click without caching a signed URL or offering deletion', async () => {
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const client = mount()
  await screen.findByText('task.webp')
  expect(links).toBe(0)
  expect(screen.queryByRole('button', { name: /remove|delete|replace/i })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Download file' }))
  await waitFor(() => expect(links).toBe(1))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Download file' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Download file' }))
  await waitFor(() => expect(links).toBe(2))
  expect(
    JSON.stringify(
      client
        .getMutationCache()
        .getAll()
        .map((mutation) => mutation.state.data)
    )
  ).not.toContain('storage.example.test')
})
it('returns null silently when the evidence file list returns 404', async () => {
  hidden = true
  const { container } = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ProvisioningEvidenceFiles taskId='task' />
    </QueryClientProvider>
  )
  await waitFor(() => expect(container).toBeEmptyDOMElement())
})
it('hides previously visible files on PROVISIONING_TASK.NOT_FOUND without falling back to document links', async () => {
  mount()
  await screen.findByText('task.webp')
  hidden = true
  fireEvent.click(screen.getByRole('button', { name: 'Download file' }))
  await waitFor(() => expect(screen.queryByText('task.webp')).not.toBeInTheDocument())
  expect(screen.queryByText('Evidence files')).not.toBeInTheDocument()
  expect(links).toBe(1)
})
it('refetches the list without hiding the section on PROVISIONING_TASK.EVIDENCE_FILE_NOT_FOUND', async () => {
  let listCalls = 0
  server.use(
    http.get('*/api/v1/provisioning-tasks/:id/evidence-files', ({ params }) => {
      listCalls++
      return HttpResponse.json({
        data: {
          items: [
            {
              id: 'file',
              fileName: `${params.id}.webp`,
              stage: 'COMPLETION',
              attachedAt: '2026-12-01T00:00:00Z',
              sizeBytes: 20,
              contentType: 'image/webp'
            }
          ]
        }
      })
    }),
    http.post('*/api/v1/provisioning-tasks/:id/evidence-files/:fileId/links', () => {
      links++
      return HttpResponse.json({ error: { code: 'PROVISIONING_TASK.EVIDENCE_FILE_NOT_FOUND' } }, { status: 404 })
    })
  )
  mount()
  await screen.findByText('task.webp')
  expect(listCalls).toBe(1)
  fireEvent.click(screen.getByRole('button', { name: 'Download file' }))
  await waitFor(() => expect(listCalls).toBe(2))
  expect(screen.getByText('Evidence files')).toBeInTheDocument()
})
