import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { apiClient } from '~/shared/api/axios-client'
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
const defaultAdapter = apiClient.defaults.adapter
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
  apiClient.defaults.adapter = defaultAdapter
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
  ['Markdown', 'markdown', 'md', 'text/markdown'],
  ['HTML', 'html', 'html', 'text/html'],
  ['PDF', 'pdf', 'pdf', 'application/pdf']
])(
  'downloads the displayed published version as %s with a deterministic filename and no duplicate request',
  async (label, format, extension, mimeType) => {
    const pdfBytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55, 10, 0, 255, 195, 169])
    const text = format === 'html' ? '<h1>Chính sách đã xuất bản</h1>' : '# Chính sách đã xuất bản'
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
        return new HttpResponse(format === 'pdf' ? pdfBytes : text, { headers: { 'Content-Type': mimeType } })
      })
    )
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe(`POL-01-v2.${extension}`)
      expect(this.href).toBe('blob:policy-file')
    })
    mount()
    const button = await screen.findByRole('button', { name: `Download ${label}` })
    if (format === 'pdf') {
      // MSW's XHR mock decodes binary bodies as UTF-8. Preserve the adapter's binary result here.
      apiClient.defaults.adapter = async (config) => {
        expect(config.responseType).toBe('blob')
        expect(config.headers.get('Accept-Language')).toBe('en')
        calls.push(new URL(apiClient.getUri(config), 'http://localhost'))
        await pending
        return {
          config,
          status: 200,
          statusText: 'OK',
          headers: { 'content-type': mimeType },
          data: new Blob([pdfBytes], { type: mimeType })
        }
      }
    }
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
    const file = createUrl.mock.calls[0][0]
    expect(file.type).toBe(mimeType)
    const content = await new Promise<string | ArrayBuffer | null>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(reader.error)
      if (format === 'pdf') reader.readAsArrayBuffer(file)
      else reader.readAsText(file)
    })
    if (format === 'pdf') {
      if (!(content instanceof ArrayBuffer)) throw new Error('The PDF must contain binary bytes')
      expect(new Uint8Array(content)).toEqual(pdfBytes)
    } else expect(content).toBe(text)
    await waitFor(() => expect(revokeUrl).toHaveBeenCalledWith('blob:policy-file'))
  }
)

it.each(['Markdown', 'HTML', 'PDF'])(
  'hides downloads after NOT_PUBLISHED from %s without acknowledgement or retry actions',
  async (format) => {
    server.use(
      http.get('*/api/v1/policies/POL-01/document', () =>
        HttpResponse.json(
          { success: false, error: { code: 'POLICY.NOT_PUBLISHED', message: 'This policy is not published.' } },
          { status: 409, headers: { 'Content-Language': 'en' } }
        )
      )
    )
    mount()
    fireEvent.click(await screen.findByRole('button', { name: `Download ${format}` }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Download HTML' })).not.toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /understood|reload/i })).not.toBeInTheDocument()
    expect(createUrl).not.toHaveBeenCalled()
  }
)

it.each(['Markdown', 'PDF'])('keeps %s available after a network failure without creating a file', async (format) => {
  server.use(http.get('*/api/v1/policies/POL-01/document', () => HttpResponse.error()))
  mount()
  const button = await screen.findByRole('button', { name: `Download ${format}` })
  fireEvent.click(button)
  await waitFor(() => expect(button).not.toBeDisabled())
  expect(createUrl).not.toHaveBeenCalled()
})

it('blocks every format during Retry-After from a PDF download without saving the error envelope', async () => {
  const calls = vi.fn()
  server.use(
    http.get('*/api/v1/policies/POL-01/document', () => {
      calls()
      return HttpResponse.json(
        { error: { code: 'HTTP_TOO_MANY_REQUESTS', details: { retryAfterSeconds: 30 } } },
        { status: 429, headers: { 'Retry-After': '30' } }
      )
    })
  )
  mount()
  fireEvent.click(await screen.findByRole('button', { name: 'Download PDF' }))
  const buttons = await screen.findAllByRole('button', { name: /Try again in \d+s/ })
  expect(buttons).toHaveLength(3)
  buttons.forEach((button) => {
    expect(button).toBeDisabled()
    fireEvent.click(button)
  })
  expect(calls).toHaveBeenCalledTimes(1)
  expect(createUrl).not.toHaveBeenCalled()
})

it('labels the PDF download in Vietnamese', async () => {
  await setAppLanguage('vi', false)
  mount()
  expect(await screen.findByRole('button', { name: 'Tải PDF' })).toBeEnabled()
})
