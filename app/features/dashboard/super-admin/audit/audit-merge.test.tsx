import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { SuperAdminAuditView } from './views/super-admin-audit-view'
import { ProvisioningEvidencePanel } from './components/provisioning-evidence-panel'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  server.resetHandlers()
  vi.restoreAllMocks()
})
afterAll(() => server.close())
beforeEach(async () => {
  await setAppLanguage('en', false)
})

function mount(content: React.ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{content}</MemoryRouter>
    </QueryClientProvider>
  )
}

it('includes the entire selected audit end date even for a single-day search', async () => {
  const requests: URL[] = []
  server.use(
    http.get('*/api/v1/audit-actions', () => HttpResponse.json({ success: true, data: { items: [] } })),
    http.get('*/api/v1/audit-events', ({ request }) => {
      requests.push(new URL(request.url))
      return HttpResponse.json({ success: true, data: { items: [] } })
    })
  )
  mount(<SuperAdminAuditView />)
  fireEvent.change(screen.getByLabelText('Occurred from'), { target: { value: '2026-11-30' } })
  fireEvent.change(screen.getByLabelText('Occurred to'), { target: { value: '2026-11-30' } })
  await waitFor(() => {
    const range = requests.at(-1)?.searchParams
    expect(range?.get('occurredFrom')).toBe(new Date(2026, 10, 30, 0, 0, 0, 0).toISOString())
    expect(range?.get('occurredTo')).toBe(new Date(2026, 11, 1, 0, 0, 0, 0).toISOString())
  })
})

it('opens the evidence tab during the click and navigates it after the link arrives', async () => {
  let release: (() => void) | undefined
  const replace = vi.fn()
  const tab = { opener: window, location: { replace }, close: vi.fn() }
  const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
  server.use(
    http.get('*/api/v1/provisioning-tasks/task-1/evidence-files', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [
            {
              id: 'file-1',
              fileName: 'proof.pdf',
              sizeBytes: 1024,
              stage: 'COMPLETION',
              attachedAt: '2026-11-30T00:00:00Z'
            }
          ]
        }
      })
    ),
    http.post('*/api/v1/provisioning-tasks/task-1/evidence-files/file-1/links', async () => {
      await new Promise<void>((resolve) => {
        release = resolve
      })
      return HttpResponse.json({ success: true, data: { url: 'https://files.example/proof.pdf' } })
    })
  )
  mount(<ProvisioningEvidencePanel taskId='task-1' />)
  fireEvent.click(await screen.findByRole('button', { name: 'Download' }))
  const openedDuringClick = open.mock.calls.length
  await waitFor(() => expect(release).toBeDefined())
  release?.()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Download' })).toBeEnabled())
  expect(openedDuringClick).toBe(1)
  expect(tab.opener).toBeNull()
  expect(replace).toHaveBeenCalledWith('https://files.example/proof.pdf')
})

it('sends selected exact audit actions as one comma-separated query parameter', async () => {
  const requests: URL[] = []
  server.use(
    http.get('*/api/v1/audit-actions', () =>
      HttpResponse.json({
        success: true,
        data: {
          items: [
            { action: 'ACCOUNT.CREATED', label: 'Account created' },
            { action: 'ACCOUNT.LOCKED', label: 'Account locked' }
          ]
        }
      })
    ),
    http.get('*/api/v1/audit-events', ({ request }) => {
      requests.push(new URL(request.url))
      return HttpResponse.json({ success: true, data: { items: [] } })
    })
  )
  mount(<SuperAdminAuditView />)
  fireEvent.click(screen.getByRole('button', { name: 'Specific actions' }))
  const picker = screen.getByPlaceholderText('Select or search actions…')
  fireEvent.focus(picker)
  fireEvent.click(await screen.findByRole('option', { name: 'Account created (ACCOUNT.CREATED)' }))
  fireEvent.focus(picker)
  fireEvent.click(await screen.findByRole('option', { name: 'Account locked (ACCOUNT.LOCKED)' }))
  await waitFor(() =>
    expect(requests.at(-1)?.searchParams.getAll('action')).toEqual(['ACCOUNT.CREATED,ACCOUNT.LOCKED'])
  )
})
