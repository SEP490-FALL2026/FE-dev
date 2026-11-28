import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { employeeProfile } from '../../../../test/fixtures/employee-api'
import { canCreatePersonalRequest } from '~/entities/request/personal-request-permission'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { EmployeeScreen } from './employee-screen'
import type { EmployeeTabKey } from './enums'

const server = setupServer()
const data = (value: unknown) => HttpResponse.json({ success: true, data: value })
let unplaced = true
let creationReads = 0
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  unplaced = true
  creationReads = 0
  await setAppLanguage('en', false)
  server.use(
    http.get('*/api/v1/me', () => data({ ...employeeProfile, employee: { ...employeeProfile.employee, unplaced } })),
    http.get('*/api/v1/me/department-transfer', () => data(null)),
    http.get('*/api/v1/me/departure-notice', () => data(null)),
    http.get('*/api/v1/dashboards/employee', () => data(null)),
    http.get('*/api/v1/access-requests/drafts', () => data({ items: [], pagination: { totalItems: 0 } })),
    http.get('*/api/v1/plans/requestable', () => {
      creationReads++
      return data({ items: [] })
    })
  )
})
function mount(tab: EmployeeTabKey) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <EmployeeScreen tab={tab} onSelectTab={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  )
}
it('keeps the overview readable and hides request creation for an unplaced employee', async () => {
  mount('overview')
  expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Create request' })).not.toBeInTheDocument()
})
it.each<EmployeeTabKey>([
  'create-request',
  'request-new-software',
  'temporary-renewal',
  'return-license',
  'review-request'
])('blocks direct navigation to %s before mounting a creation form', async (tab) => {
  mount(tab)
  expect(
    await screen.findByText('Requests and returns are currently unavailable for this account.')
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Submit/ })).not.toBeInTheDocument()
  expect(creationReads).toBe(0)
})
it('retains the create action after placement', async () => {
  unplaced = false
  mount('overview')
  expect(await screen.findByRole('button', { name: 'Create request' })).toBeInTheDocument()
})
it('allows only documented personal-request roles with a placed employee', () => {
  for (const role of ['EMPLOYEE', 'MANAGER', 'IT_ADMIN', 'FINANCE'] as const)
    expect(canCreatePersonalRequest({ ...employeeProfile, roles: [role] })).toBe(true)
  for (const role of ['SUPER_ADMIN', 'SPENDING_APPROVER'] as const)
    expect(canCreatePersonalRequest({ ...employeeProfile, roles: [role] })).toBe(false)
  expect(canCreatePersonalRequest(undefined)).toBe(false)
})
