import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { EmployeePanel } from './components/employee-panel'

const server = setupServer()
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  await setAppLanguage('en', false)
})

it('creates an unplaced intern with a contract date and retains the draft on rejection', async () => {
  let received: unknown
  server.use(
    http.get('*/api/v1/departments', () =>
      HttpResponse.json({
        success: true,
        data: { items: [], pagination: { page: 1, pageSize: 100, totalPages: 0, totalItems: 0 } }
      })
    ),
    http.post('*/api/v1/employees', async ({ request }) => {
      received = await request.json()
      return HttpResponse.json({ success: false, error: { code: 'EMPLOYEE.CODE_TAKEN' } }, { status: 409 })
    })
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
    >
      <MemoryRouter initialEntries={['/dashboard/super-admin/personnel/new']}>
        <EmployeePanel />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled())
  fireEvent.change(screen.getByLabelText('Employee code'), { target: { value: 'INT-100' } })
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'New Intern' } })
  fireEvent.click(screen.getByRole('combobox', { name: /^Employment type/ }))
  fireEvent.click(await screen.findByRole('option', { name: 'Intern' }))
  fireEvent.change(screen.getByLabelText('Hire date'), { target: { value: '2026-12-01' } })
  fireEvent.change(screen.getByLabelText('Contract end date'), { target: { value: '2027-06-01' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(received).toEqual({
      employeeCode: 'INT-100',
      fullName: 'New Intern',
      employmentType: 'INTERN',
      hireDate: '2026-12-01',
      contractEndDate: '2027-06-01'
    })
  )
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled())
  expect(screen.getByLabelText('Full name')).toHaveValue('New Intern')
})
