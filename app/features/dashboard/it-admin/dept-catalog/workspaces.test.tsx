import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItWorkspacesView } from './views/it-workspaces-view'

const initial = {
  id: 'ws-1',
  name: 'Design workspace',
  vendor: { id: 'vendor-1', name: 'Acme' },
  adminCount: 2,
  workingAdminCount: 2,
  flags: [],
  subscriptionCount: 0,
  responsibleItAdmin: { employeeId: 'it-1', name: 'IT One' },
  admins: [
    { employeeId: 'it-1', name: 'IT One', role: 'OWNER', flags: [] },
    { employeeId: 'it-2', name: 'IT Two', role: 'ADMIN', flags: [] }
  ],
  primaryOwner: { employeeId: 'it-1', name: 'IT One' },
  ownerAccountEmail: 'owner@acme.test',
  ownerLimit: 1,
  adminLimit: 2,
  adminNote: null,
  ownerTransferProcedure: null,
  emergencyAccount: null,
  updatedAt: '2026-12-01T01:00:00.123Z'
}
let workspace = structuredClone(initial)
let actor = 'it-1'
let writes: { method: string; body: Record<string, unknown> }[] = []
const page = (items: unknown[]) => ({
  data: { items, pagination: { page: 1, pageSize: 20, totalItems: items.length, totalPages: 1 } }
})
const server = setupServer(
  http.get('*/api/v1/me', () => HttpResponse.json({ data: { employee: { id: actor }, roles: ['IT_ADMIN'] } })),
  http.get('*/api/v1/workspaces', () =>
    HttpResponse.json(page([workspace, { ...workspace, id: 'ws-2', name: 'Engineering workspace' }]))
  ),
  http.get('*/api/v1/workspaces/ws-1', () => HttpResponse.json({ data: workspace })),
  http.get('*/api/v1/subscriptions', () => HttpResponse.json(page([]))),
  http.get('*/api/v1/it-admins', () =>
    HttpResponse.json(
      page([1, 2, 3].map((n) => ({ employeeId: `it-${n}`, fullName: `IT ${n}`, employeeCode: `IT0${n}` })))
    )
  ),
  http.patch('*/api/v1/workspaces/ws-1', async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>
    writes.push({ method: 'profile', body })
    workspace = { ...workspace, ...body, updatedAt: '2026-12-01T02:00:00.456Z' }
    return HttpResponse.json({ data: workspace })
  }),
  http.put('*/api/v1/workspaces/ws-1/admins', async ({ request }) => {
    writes.push({ method: 'admins', body: (await request.json()) as Record<string, unknown> })
    workspace = { ...workspace, updatedAt: '2026-12-01T03:00:00.789Z' }
    return HttpResponse.json({ data: workspace })
  })
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  workspace = structuredClone(initial)
  writes = []
  actor = 'it-1'
  await setAppLanguage('en', false)
})
function mount() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <ItWorkspacesView />
    </QueryClientProvider>
  )
}
async function openAdmins() {
  mount()
  fireEvent.click(await screen.findByRole('button', { name: 'Design workspace' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Edit vendor administrators' }))
  await screen.findByLabelText('Administrator limit')
}
it('reads multiple workspaces for the same vendor and keeps detail readable for another IT', async () => {
  actor = 'other'
  mount()
  expect(await screen.findByRole('button', { name: 'Engineering workspace' }, { timeout: 5000 })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Design workspace' }))
  expect(await screen.findByText('owner@acme.test')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Edit workspace' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Edit vendor administrators' })).toBeDisabled()
  expect(writes).toEqual([])
})
it('raises limits before replacing admins and uses the returned workspace version', async () => {
  await openAdmins()
  fireEvent.change(screen.getByLabelText('Administrator limit'), { target: { value: '3' } })
  fireEvent.click(await screen.findByLabelText('IT 3'))
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(writes).toHaveLength(2))
  expect(writes[0]).toEqual({ method: 'profile', body: { adminLimit: 3, expectedUpdatedAt: initial.updatedAt } })
  expect(writes[1].method).toBe('admins')
  expect(writes[1].body.expectedUpdatedAt).toBe('2026-12-01T02:00:00.456Z')
  expect(writes[1].body.admins).toEqual([
    { employeeId: 'it-1', role: 'OWNER' },
    { employeeId: 'it-2', role: 'ADMIN' },
    { employeeId: 'it-3', role: 'ADMIN' }
  ])
})
it('removes administrators before lowering the limit and uses the admin response version', async () => {
  workspace.adminLimit = 3
  workspace.admins.push({ employeeId: 'it-3', name: 'IT Three', role: 'ADMIN', flags: [] })
  await openAdmins()
  fireEvent.click(await screen.findByLabelText('IT 3'))
  fireEvent.change(screen.getByLabelText('Administrator limit'), { target: { value: '2' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(writes).toHaveLength(2))
  expect(writes[0].method).toBe('admins')
  expect(writes[0].body.expectedUpdatedAt).toBe(initial.updatedAt)
  expect(writes[1]).toEqual({
    method: 'profile',
    body: { adminLimit: 2, expectedUpdatedAt: '2026-12-01T03:00:00.789Z' }
  })
})
it('does not submit fewer than two distinct administrators or an owner absent from the list', async () => {
  await openAdmins()
  fireEvent.click(await screen.findByLabelText('IT 2'))
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  fireEvent.submit(screen.getByRole('button', { name: 'Save' }).closest('form')!)
  expect(writes).toEqual([])
  fireEvent.click(screen.getByLabelText('IT 2'))
  fireEvent.click(screen.getByLabelText('IT 1'))
  fireEvent.click(screen.getByLabelText('IT 3'))
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  expect(writes).toEqual([])
})
it('keeps the admin draft after the second step fails without repeating the first write', async () => {
  server.use(
    http.put('*/api/v1/workspaces/ws-1/admins', () =>
      HttpResponse.json({ error: { code: 'WORKSPACE.STALE' } }, { status: 409 })
    )
  )
  await openAdmins()
  fireEvent.change(screen.getByLabelText('Administrator limit'), { target: { value: '3' } })
  fireEvent.click(await screen.findByLabelText('IT 3'))
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(writes).toHaveLength(1))
  expect(screen.getByLabelText('Administrator limit')).toHaveValue(3)
  expect(screen.getByLabelText('IT 3')).toBeChecked()
})
