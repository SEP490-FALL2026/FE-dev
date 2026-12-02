import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse, delay } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n, setAppLanguage } from '~/shared/i18n/i18n'
import { env } from '~/shared/config/env'
import { adminAccounts } from '~/shared/i18n/locales/en/admin-accounts'
import { SuperAdminAccountsView } from './views/super-admin-accounts-view'

const endpoint = `${env.API_BASE_URL}/api/v1`
const account = {
  id: 'account-1',
  loginEmail: 'alex@example.com',
  status: 'ACTIVE',
  activationState: 'INVITED',
  createdAt: '2026-10-01T00:00:00Z',
  employee: { id: 'employee-1', employeeCode: 'EMP-001', fullName: 'Alex' },
  roles: ['EMPLOYEE']
}
const envelope = (data: unknown) => ({ success: true, message: 'APP_USER.LISTED', data })
const page = (items = [account], currentPage = 1) =>
  envelope({ items, pagination: { page: currentPage, pageSize: 20, totalItems: 21, totalPages: 2 } })
const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
  i18n.addResourceBundle('en', 'adminAccounts', adminAccounts, true, true)
  server.use(
    http.get(`${endpoint}/me`, () =>
      HttpResponse.json(
        envelope({
          managerScope: null,
          appUserId: 'previous-admin',
          loginEmail: 'admin@example.com',
          employee: {
            unplaced: false,
            id: 'previous-employee',
            employeeCode: 'E-001',
            fullName: 'Previous Administrator',
            department: null,
            jobTitle: null
          },
          roles: ['EMPLOYEE'],
          selfServiceOnly: false
        })
      )
    ),
    http.get(`${endpoint}/app-users`, () => HttpResponse.json(page())),
    http.get(`${endpoint}/app-users/:id`, () =>
      HttpResponse.json(envelope({ ...account, roleHistory: [], roleHistoryHasMore: false, invitation: null }))
    ),
    http.get(`${endpoint}/account-candidates`, () =>
      HttpResponse.json(
        envelope({
          items: [
            {
              id: 'employee-2',
              employeeCode: 'EMP-002',
              fullName: 'Jamie',
              workEmail: 'jamie@example.com',
              department: 'IT'
            }
          ]
        })
      )
    ),
    http.get(`${endpoint}/approval-roles`, () => HttpResponse.json(envelope({ items: [] })))
  )
})
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <SuperAdminAccountsView />
    </QueryClientProvider>
  )
  return client
}

describe('Super Admin account requests', () => {
  it('requests server filters and pagination rather than filtering the current page', async () => {
    const requests: URL[] = []
    server.use(
      http.get(`${endpoint}/app-users`, ({ request }) => {
        requests.push(new URL(request.url))
        return HttpResponse.json(page())
      })
    )
    mount()
    await screen.findByText('alex@example.com')
    fireEvent.click(screen.getByRole('combobox', { name: /^Account status/ }))
    fireEvent.click(await screen.findByRole('option', { name: 'Locked' }))
    await waitFor(() => expect(requests.at(-1)?.searchParams.get('status')).toBe('LOCKED'))
    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    await waitFor(() => expect(requests.at(-1)?.searchParams.get('page')).toBe('2'))
  })

  it('sends the selected candidate and retains the form after rejection', async () => {
    const create = vi.fn()
    server.use(
      http.post(`${endpoint}/app-users`, async ({ request }) => {
        create(await request.json())
        return HttpResponse.json({ success: false, error: { code: 'APP_USER.LOGIN_EMAIL_TAKEN' } }, { status: 409 })
      })
    )
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Invite account' }))
    const dialog = screen.getByRole('dialog')
    const employeeCombobox = within(dialog).getByRole('combobox', { name: /^Employee/ })
    fireEvent.click(employeeCombobox)
    fireEvent.click(await within(dialog).findByRole('option', { name: /Jamie/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }))
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        employeeId: 'employee-2',
        role: 'EMPLOYEE'
      })
    )
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Send invitation' })).toBeEnabled())
    expect(employeeCombobox).toHaveValue('Jamie')
  })

  it('blocks duplicate invite submissions while pending and invalidates the account list on success', async () => {
    let creates = 0
    server.use(
      http.post(`${endpoint}/app-users`, async () => {
        creates++
        await delay(100)
        return HttpResponse.json(envelope(account), { status: 201 })
      })
    )
    const client = mount()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    fireEvent.click(screen.getByRole('button', { name: 'Invite account' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('combobox', { name: /^Employee/ }))
    fireEvent.click(await within(dialog).findByRole('option', { name: /Jamie/ }))
    const submit = within(dialog).getByRole('button', { name: 'Send invitation' })
    fireEvent.click(submit)
    fireEvent.click(submit)
    await waitFor(() => expect(submit).toBeDisabled())
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(creates).toBe(1)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [expect.stringContaining('/app-users')] })
  })

  it('blocks status dependent writes for an unrecognized account status', async () => {
    server.use(
      http.get(`${endpoint}/app-users/:id`, () =>
        HttpResponse.json(
          envelope({ ...account, status: 'FUTURE', roleHistory: [], roleHistoryHasMore: false, invitation: null })
        )
      )
    )
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'View details' }))
    const region = await screen.findByRole('region', { name: 'View details' })
    await within(region).findByText('Unknown')
    expect(within(region).getByRole('button', { name: 'Lock account' })).toBeDisabled()
    expect(within(region).getByRole('button', { name: 'Change role' })).toBeDisabled()
  })

  it('changes the single account role with the current PUT endpoint', async () => {
    const grant = vi.fn()
    server.use(
      http.put(`${endpoint}/app-users/:id/role`, async ({ request }) => {
        grant(await request.json())
        return HttpResponse.json(envelope(account), { status: 201 })
      })
    )
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'View details' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Change role' }))
    const dialog = screen.getByRole('dialog')
    const picker = within(dialog).getByRole('combobox', { name: /^Role/ })
    fireEvent.click(picker)
    expect(await within(dialog).findByRole('option', { name: 'Manager' })).toBeInTheDocument()
    expect(within(dialog).getByRole('option', { name: 'Spending Approver' })).toBeInTheDocument()
    expect(within(dialog).queryByRole('option', { name: 'Super Admin' })).not.toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('option', { name: 'Finance' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(grant).toHaveBeenCalledWith({ role: 'FINANCE' }))
  })

  it.each([
    ['ACTIVE', 'Lock account', 'lock'],
    ['LOCKED', 'Unlock account', 'unlock']
  ])('sends a reason for %s status changes', async (status, label, operation) => {
    const save = vi.fn()
    server.use(
      http.get(`${endpoint}/app-users/:id`, () =>
        HttpResponse.json(
          envelope({ ...account, status, roleHistory: [], roleHistoryHasMore: false, invitation: null })
        )
      ),
      http.post(`${endpoint}/app-users/:id/${operation}`, async ({ request }) => {
        save(await request.json())
        return HttpResponse.json(envelope(account))
      })
    )
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'View details' }))
    fireEvent.click(await screen.findByRole('button', { name: label }))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: '  Security review  ' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(save).toHaveBeenCalledWith({ reason: 'Security review' }))
  })

  it('reads spending approvers from account roles and opens account details without retired APIs', async () => {
    const requests: URL[] = []
    server.use(
      http.get(`${endpoint}/app-users`, ({ request }) => {
        requests.push(new URL(request.url))
        return HttpResponse.json(page([{ ...account, roles: ['EMPLOYEE', 'SPENDING_APPROVER'] }]))
      })
    )
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Spending approver' }))
    await waitFor(() => expect(requests.at(-1)?.searchParams.get('role')).toBe('SPENDING_APPROVER'))
    fireEvent.click(await screen.findByRole('button', { name: 'View details' }))
    expect(await screen.findByRole('button', { name: 'Change role' })).toBeInTheDocument()
  })

  it('does not offer the retired Super Admin transfer action', async () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Spending approver' }))
    expect(await screen.findByText('alex@example.com')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Transfer Super Admin' })).not.toBeInTheDocument()
  })

  it('shows a retryable read error and recovers to an empty state', async () => {
    server.use(
      http.get(`${endpoint}/app-users`, () =>
        HttpResponse.json({ success: false, error: { code: 'SERVICE_UNAVAILABLE' } }, { status: 503 })
      )
    )
    mount()
    await screen.findByRole('alert')
    server.use(http.get(`${endpoint}/app-users`, () => HttpResponse.json(page([]))))
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('No matching accounts')).toBeInTheDocument()
  })

  it('honors Retry-After without clearing the invitation form', async () => {
    server.use(
      http.post(`${endpoint}/app-users`, () =>
        HttpResponse.json(
          { success: false, error: { code: 'HTTP_TOO_MANY_REQUESTS' } },
          { status: 429, headers: { 'Retry-After': '60' } }
        )
      )
    )
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Invite account' }))
    const dialog = screen.getByRole('dialog')
    const employeeCombobox = within(dialog).getByRole('combobox', { name: /^Employee/ })
    fireEvent.click(employeeCombobox)
    fireEvent.click(await within(dialog).findByRole('option', { name: /Jamie/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }))
    expect(await within(dialog).findByRole('button', { name: /Try again in/ })).toBeDisabled()
    expect(employeeCombobox).toHaveValue('Jamie')
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeEnabled()
  })
})
