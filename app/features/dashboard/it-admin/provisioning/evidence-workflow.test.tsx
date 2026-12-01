import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import type { TaskResponseDtoDataTask } from '~/shared/api/generated/model'
import { ProvisioningActionDialog } from './components/provisioning-action-dialog'

const task = {
  id: 'task',
  kind: 'GRANT',
  status: 'IN_PROGRESS',
  channel: 'MANUAL',
  plan: { provisioningType: 'K2' },
  awaitingItAdmin: false,
  actingItAdmins: [{ id: 'it' }]
} as unknown as TaskResponseDtoDataTask
let events: string[] = [],
  bodies: Record<string, unknown>[] = [],
  documents: Record<string, unknown>[] = []
let completeAttempts = 0,
  pendingOnce = false,
  failure = ''
const server = setupServer(
  http.get('*/api/v1/me', () => HttpResponse.json({ data: { employee: { id: 'it' }, roles: ['IT_ADMIN'] } })),
  http.get('*/api/v1/provisioning-tasks/task', () => HttpResponse.json({ data: { task } })),
  http.get('*/api/v1/provisioning-tasks/task/evidence-files', () => {
    events.push('read-files')
    return HttpResponse.json({ data: { items: [] } })
  }),
  http.post('*/api/v1/documents', async ({ request }) => {
    documents.push((await request.json()) as Record<string, unknown>)
    events.push('create')
    return HttpResponse.json({
      data: {
        document: { id: `doc-${documents.length}` },
        upload: {
          url: 'https://storage.example.test/evidence',
          method: 'PUT',
          headers: { 'Content-Type': documents.at(-1)!.contentType },
          expiresAt: '2099-01-01T00:00:00Z'
        }
      }
    })
  }),
  http.put('https://storage.example.test/evidence', ({ request }) => {
    expect(request.headers.has('authorization')).toBe(false)
    events.push('put')
    return new HttpResponse(null, { status: 200 })
  }),
  http.post('*/api/v1/documents/:id/complete', ({ params }) => {
    completeAttempts++
    events.push('complete')
    if (pendingOnce && completeAttempts === 1)
      return HttpResponse.json({ error: { code: 'DOCUMENT.UPLOAD_PENDING' } }, { status: 409 })
    return HttpResponse.json({ data: { document: { id: params.id, status: 'PENDING_ATTACH' } } })
  }),
  http.post('*/api/v1/provisioning-tasks/task/:action', async ({ request }) => {
    bodies.push((await request.json()) as Record<string, unknown>)
    await delay(40)
    if (failure === 'UNKNOWN') return HttpResponse.json({ error: { code: 'UNAVAILABLE' } }, { status: 503 })
    if (failure === 'EMPTY') return HttpResponse.json({ data: null })
    return failure
      ? HttpResponse.json(
          { error: { code: 'PROVISIONING_TASK.EVIDENCE_FILE_INVALID', details: { problem: failure } } },
          { status: 422 }
        )
      : HttpResponse.json({ data: { task: { ...task, status: 'COMPLETED' } } })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  events = []
  bodies = []
  documents = []
  completeAttempts = 0
  pendingOnce = false
  failure = ''
  await setAppLanguage('en', false)
})
function mount(action: 'complete' | 'revocation' | 'accessCut' = 'complete') {
  const close = vi.fn()
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <ProvisioningActionDialog task={task} action={action} onClose={close} />
    </QueryClientProvider>
  )
  return close
}
it.each(['UNKNOWN', 'EMPTY'])('reconciles an uncertain completion without success or retry: %s', async (mode) => {
  failure = mode
  const close = mount()
  fireEvent.change(screen.getByLabelText('Evidence'), { target: { value: 'Keep me' } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await screen.findByText(/result is unknown/)
  expect(close).not.toHaveBeenCalled()
  expect(events).toContain('read-files')
  expect(bodies).toHaveLength(1)
  expect(screen.getByLabelText('Evidence')).toHaveValue('Keep me')
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
})
it.each([
  ['application/pdf', 'proof.pdf'],
  ['image/png', 'proof.png'],
  ['image/jpeg', 'proof.jpg'],
  ['image/webp', 'proof.webp']
])('uploads %s before completing with the same evidence and IDs', async (type, name) => {
  mount()
  fireEvent.change(await screen.findByLabelText('Evidence files'), {
    target: { files: [new File(['file'], name, { type })] }
  })
  fireEvent.change(screen.getByLabelText('Evidence'), { target: { value: 'Original evidence' } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(bodies).toHaveLength(1))
  expect(documents[0]).toMatchObject({ fileName: name, purpose: 'PROVISIONING_EVIDENCE', contentType: type })
  expect(events.slice(0, 3)).toEqual(['create', 'put', 'complete'])
  expect(bodies[0]).toEqual({ evidence: 'Original evidence', evidenceDocumentIds: ['doc-1'] })
})
it('rejects a fourth file before declaring any file', async () => {
  mount()
  fireEvent.change(await screen.findByLabelText('Evidence files'), {
    target: { files: [1, 2, 3, 4].map((n) => new File(['file'], `${n}.pdf`, { type: 'application/pdf' })) }
  })
  expect(documents).toHaveLength(0)
  expect(screen.getByLabelText('Evidence files')).toHaveAttribute('aria-invalid', 'true')
})
it('waits before completing UPLOAD_PENDING again without another declaration or PUT', async () => {
  pendingOnce = true
  mount()
  fireEvent.change(await screen.findByLabelText('Evidence files'), {
    target: { files: [new File(['file'], 'proof.webp', { type: 'image/webp' })] }
  })
  await waitFor(() => expect(completeAttempts).toBe(2), { timeout: 4000 })
  expect(events).toEqual(['create', 'put', 'complete', 'complete'])
})
it.each(['revocation', 'accessCut'] as const)(
  'uses the correct purpose and keeps existing %s fields',
  async (action) => {
    mount(action)
    fireEvent.change(await screen.findByLabelText('Evidence files'), {
      target: { files: [new File(['file'], 'proof.pdf', { type: 'application/pdf' })] }
    })
    fireEvent.change(screen.getByLabelText('Evidence'), { target: { value: 'Removed' } })
    if (action === 'accessCut')
      fireEvent.change(screen.getByLabelText('Access cut date'), { target: { value: '2026-12-01' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(documents[0].purpose).toBe(action === 'accessCut' ? 'ACCESS_CUT_EVIDENCE' : 'PROVISIONING_EVIDENCE')
    expect(bodies[0]).toMatchObject({
      evidence: 'Removed',
      evidenceDocumentIds: ['doc-1'],
      ...(action === 'accessCut' ? { accessCutOn: '2026-12-01' } : { completion: 'ACCOUNT_REMOVED' })
    })
  }
)
it.each(['TOO_MANY', 'DUPLICATE', 'NOT_FOUND', 'PURPOSE_MISMATCH', 'ALREADY_ATTACHED', 'NOT_READY_TO_ATTACH'])(
  'preserves draft and pending files when attachment is rejected: %s',
  async (problem) => {
    failure = problem
    const close = mount()
    fireEvent.change(await screen.findByLabelText('Evidence files'), {
      target: { files: [new File(['file'], 'proof.pdf', { type: 'application/pdf' })] }
    })
    fireEvent.change(screen.getByLabelText('Evidence'), { target: { value: 'Keep this evidence' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await screen.findByText(/server did not identify the invalid file/)
    expect(close).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Evidence')).toHaveValue('Keep this evidence')
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
    expect(screen.getByText(/proof.pdf · Ready to attach/)).toBeInTheDocument()
    expect(bodies).toHaveLength(1)
  }
)
