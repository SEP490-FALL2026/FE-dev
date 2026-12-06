import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { apiClient } from '~/shared/api/axios-client'
import { PolicyDetailDialog } from './components/policy-detail-dialog'

const policy = {
  code: 'POL-MF1',
  title: 'Published policy',
  versionNumber: 2,
  isCurrent: false,
  publishedAt: '2026-12-01T00:00:00Z',
  publishedByAppUserId: null,
  changeNote: 'Updated',
  requiresReacknowledgement: false,
  applicableRoles: ['EMPLOYEE'],
  content: { sections: [], steps: [] },
  myAcknowledgement: 'NOT_REQUIRED'
}
const server = setupServer(
  http.get('*/api/v1/policies/POL-MF1', () => HttpResponse.json({ success: true, data: policy })),
  http.get('*/api/v1/policies/POL-MF1/versions', () =>
    HttpResponse.json({
      success: true,
      data: {
        items: [],
        pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 }
      }
    })
  )
)
const clients: QueryClient[] = []
const adapter = apiClient.defaults.adapter
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
beforeEach(async () => {
  await setAppLanguage('en', false)
})
afterEach(() => {
  server.resetHandlers()
  clients.splice(0).forEach((client) => client.clear())
  apiClient.defaults.adapter = adapter
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  clients.push(client)
  return render(
    <MemoryRouter initialEntries={['/?policyVersion=2']}>
      <QueryClientProvider client={client}>
        <PolicyDetailDialog code='POL-MF1' onClose={() => undefined} />
      </QueryClientProvider>
    </MemoryRouter>
  )
}

it('downloads the selected published Super Admin policy as intact PDF bytes once', async () => {
  const createUrl = vi.fn<(blob: Blob) => string>().mockReturnValue('blob:policy-pdf')
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = createUrl
      static revokeObjectURL = vi.fn()
    }
  )
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    expect(this.download).toBe('POL-MF1-v2.pdf')
  })
  mount()
  const button = await screen.findByRole('button', { name: 'Download PDF' })
  const bytes = new Uint8Array([37, 80, 68, 70, 45, 49, 10, 0, 255, 195, 169])
  let calls = 0
  let release: () => void = () => undefined
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  apiClient.defaults.adapter = async (config) => {
    calls++
    expect(config.responseType).toBe('blob')
    expect(config.params).toMatchObject({ format: 'pdf', version: 2 })
    expect(config.headers.get('Accept-Language')).toBe('en')
    await pending
    return { config, status: 200, statusText: 'OK', headers: {}, data: new Blob([bytes], { type: 'application/pdf' }) }
  }
  fireEvent.click(button)
  fireEvent.click(button)
  await waitFor(() => expect(calls).toBe(1))
  expect(button).toBeDisabled()
  release()
  await waitFor(() => expect(click).toHaveBeenCalledTimes(1))
  const file = createUrl.mock.calls[0][0]
  expect(file.type).toBe('application/pdf')
  const content = await new Promise<ArrayBuffer>((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.readAsArrayBuffer(file)
  })
  expect(new Uint8Array(content)).toEqual(bytes)
})

it('offers the PDF action in Vietnamese without acknowledgement controls', async () => {
  await setAppLanguage('vi', false)
  mount()
  expect(await screen.findByRole('button', { name: 'Tải PDF' })).toBeEnabled()
  expect(screen.queryByRole('button', { name: /xác nhận đã đọc/i })).not.toBeInTheDocument()
})
