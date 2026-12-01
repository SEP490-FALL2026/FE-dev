import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { PolicyReader } from './components/policy-reader'

const policy = {
  id: 'version-2',
  code: 'POL-01',
  title: 'Software policy',
  versionNumber: 2,
  isCurrent: false,
  publishedAt: '2026-11-01T00:00:00Z',
  publishedByAppUserId: null,
  changeNote: '',
  requiresReacknowledgement: false,
  applicableRoles: ['EMPLOYEE'],
  content: { sections: [{ heading: 'Policy content', body: 'Published content.' }], steps: [] },
  myAcknowledgement: 'NOT_REQUIRED'
}
const server = setupServer(
  http.get('*/api/v1/policies/POL-01', () =>
    HttpResponse.json({ success: true, message: 'POLICY.FETCHED', messageText: null, data: policy })
  )
)
const clients: QueryClient[] = []
const createUrl = vi.fn<(blob: Blob) => string>().mockReturnValue('blob:policy-file')
const revokeUrl = vi.fn()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  await setAppLanguage('en', false)
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = createUrl
      static revokeObjectURL = revokeUrl
    }
  )
  createUrl.mockClear()
  revokeUrl.mockClear()
})
afterEach(() => {
  server.resetHandlers()
  clients.splice(0).forEach((client) => client.clear())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  clients.push(client)
  render(
    <QueryClientProvider client={client}>
      <PolicyReader code='POL-01' version={2} />
    </QueryClientProvider>
  )
}

it.each([
  ['Markdown', 'markdown', 'md'],
  ['HTML', 'html', 'html']
])(
  'downloads the displayed published version as %s with a deterministic filename and no duplicate request',
  async (label, format, extension) => {
    const calls: URL[] = []
    let release: () => void = () => undefined
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    server.use(
      http.get('*/api/v1/policies/POL-01/document', async ({ request }) => {
        calls.push(new URL(request.url))
        expect(request.headers.get('Accept-Language')).toBe('en')
        await pending
        return new HttpResponse(format === 'html' ? '<h1>Published policy</h1>' : '# Published policy')
      })
    )
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe(`POL-01-v2.${extension}`)
      expect(this.href).toBe('blob:policy-file')
    })
    mount()
    const button = await screen.findByRole('button', { name: `Download ${label}` })
    fireEvent.click(button)
    fireEvent.click(button)
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(button).toBeDisabled()
    release()
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1))
    expect(calls).toHaveLength(1)
    expect(calls[0].searchParams.get('version')).toBe('2')
    expect(calls[0].searchParams.get('format')).toBe(format)
    expect(createUrl.mock.calls[0][0]).toBeInstanceOf(Blob)
    await waitFor(() => expect(revokeUrl).toHaveBeenCalledWith('blob:policy-file'))
  }
)

it('hides downloads after NOT_PUBLISHED and keeps content read-only without acknowledgement or retry actions', async () => {
  server.use(
    http.get('*/api/v1/policies/POL-01/document', () =>
      HttpResponse.json(
        { success: false, error: { code: 'POLICY.NOT_PUBLISHED', message: 'This policy is not published.' } },
        { status: 409, headers: { 'Content-Language': 'en' } }
      )
    )
  )
  mount()
  fireEvent.click(await screen.findByRole('button', { name: 'Download Markdown' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Download HTML' })).not.toBeInTheDocument())
  expect(screen.queryByRole('button', { name: /understood|reload/i })).not.toBeInTheDocument()
  expect(createUrl).not.toHaveBeenCalled()
})

it('keeps downloads available after a network failure and never creates a file for the error', async () => {
  server.use(http.get('*/api/v1/policies/POL-01/document', () => HttpResponse.error()))
  mount()
  const button = await screen.findByRole('button', { name: 'Download Markdown' })
  fireEvent.click(button)
  await waitFor(() => expect(button).not.toBeDisabled())
  expect(createUrl).not.toHaveBeenCalled()
})
