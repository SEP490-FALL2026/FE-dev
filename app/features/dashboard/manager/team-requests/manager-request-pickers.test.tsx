import { managerCatalogHandlers, managerReadHandlers } from '../../../../../test/fixtures/manager-integration'
import { chooseCatalogPlan } from '../../../../../test/fixtures/employee-catalog'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { useState, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { employeeId, planId, requestId, groupCheck, pageResponse } from '../../../../../test/fixtures/employee-api'
import { managerRequest } from '../../../../../test/fixtures/manager-api'
import { ManagerPeoplePicker } from '../shared/components/manager-people-picker'
import type { ManagerChoice } from '../shared/components/manager-choice-select'
import { ManagerLiveCreate } from './views/manager-live-create'

const first = { employeeId, fullName: 'Alex Nguyen', workEmail: 'alex.nguyen@example.test' }
const second = { employeeId: requestId, fullName: 'Alex Nguyen', workEmail: 'alex.design@example.test' }
const server = setupServer(...managerCatalogHandlers, ...managerReadHandlers)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(async () => {
  await setAppLanguage('en', false)
})

function mount(children: ReactNode, url = '/dashboard/manager') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}
function People({ limit = 10 }: { limit?: number }) {
  const [value, setValue] = useState<ManagerChoice[]>([])
  return <ManagerPeoplePicker value={value} onChange={setValue} multiple disabled={false} limit={limit} />
}
function candidatePage(items: (typeof first)[], current = 1, pages = 1) {
  return HttpResponse.json({
    success: true,
    data: {
      items,
      pagination: { page: current, pageSize: 20, totalItems: pages === 1 ? items.length : 21, totalPages: pages }
    }
  })
}

describe('Manager request dropdowns', () => {
  it('shows no catalog software when the department list is empty', async () => {
    const catalog = vi.fn()
    server.use(
      http.get('*/api/v1/me/department-software-list', () =>
        HttpResponse.json({ ...pageResponse(), data: { ...pageResponse().data, departmentId: employeeId } })
      ),
      http.get('*/api/v1/requestable-applications', () => {
        catalog()
        return candidatePage([])
      }),
      http.get('*/api/v1/group-request-candidates', () => candidatePage([]))
    )
    mount(<ManagerLiveCreate onOpen={vi.fn()} />)
    fireEvent.click(screen.getByRole('combobox', { name: 'Software' }))
    expect(await screen.findByText('No records')).toBeVisible()
    expect(screen.queryByRole('option', { name: /Test Software/ })).not.toBeInTheDocument()
    expect(catalog).not.toHaveBeenCalled()
  })
  it('keeps selected people across server searches and pages, identifies duplicate names by email and allows removal', async () => {
    const reads: string[] = []
    server.use(
      http.get('*/api/v1/group-request-candidates', ({ request }) => {
        const params = new URL(request.url).searchParams
        reads.push(params.toString())
        const current = Number(params.get('page'))
        return params.get('q')
          ? candidatePage([second])
          : Number(params.get('pageSize')) > 20
            ? candidatePage([first, second])
            : candidatePage([first], current, 2)
      })
    )
    mount(<People />)
    fireEvent.click(screen.getByRole('combobox', { name: 'Beneficiaries' }))
    fireEvent.click(await screen.findByRole('option', { name: /alex.nguyen@example.test/ }))
    fireEvent.click(screen.getByRole('combobox', { name: 'Beneficiaries' }))
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }))
    const other = await screen.findByRole('option', { name: /alex.design@example.test/ })
    expect(other).toHaveAttribute('aria-selected', 'false')
    fireEvent.click(other)
    expect(screen.getByText('2 employees selected')).toBeVisible()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '  design  ' } })
    await waitFor(() => expect(reads.some((read) => read.includes('q=design') && read.includes('page=1'))).toBe(true))
    expect(await screen.findByRole('option', { name: /alex.design@example.test/ })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
    expect(screen.getByRole('combobox')).toHaveFocus()
    const selected = screen.getByRole('list', { name: 'Selected employees' })
    expect(within(selected).getAllByRole('listitem')).toHaveLength(2)
    fireEvent.click(within(selected).getAllByRole('button', { name: 'Remove Alex Nguyen' })[0]!)
    expect(within(selected).getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('1 employee selected')).toBeVisible()
  })

  it('supports keyboard selection, enforces the person limit and retries failed reads', async () => {
    let fail = true
    server.use(
      http.get('*/api/v1/group-request-candidates', () =>
        fail ? HttpResponse.json({ success: false }, { status: 503 }) : candidatePage([first, second])
      )
    )
    mount(<People limit={1} />)
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowUp' })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    const option = await screen.findByRole('option', { name: /alex.nguyen@example.test/ })
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowUp' })
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-activedescendant', option.id)
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' })
    expect(screen.getByRole('combobox')).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Remove Alex Nguyen' }))
    expect(screen.getByRole('combobox')).toBeEnabled()
    fireEvent.click(screen.getByRole('combobox'))
    expect(await screen.findByRole('option', { name: /alex.design@example.test/ })).not.toHaveAttribute(
      'aria-disabled',
      'true'
    )
  })

  it('loads the catalog without ID inputs or privileged directory requests', async () => {
    const privileged = vi.fn()
    server.use(
      http.get('*/api/v1/group-request-candidates', () => candidatePage([])),
      http.get('*/api/v1/plans', () => {
        privileged()
        return candidatePage([])
      }),
      http.get('*/api/v1/app-users', () => {
        privileged()
        return candidatePage([])
      })
    )
    mount(<ManagerLiveCreate onOpen={vi.fn()} />)
    expect(screen.queryByLabelText('Project label (optional)')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Plan ID')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Beneficiary employee IDs (one per line)')).not.toBeInTheDocument()
    expect(screen.getAllByRole('combobox')).toHaveLength(3)
    expect(screen.getByRole('combobox', { name: 'Software plan' })).toBeDisabled()
    await chooseCatalogPlan()
    await screen.findByText('Sharing not allowed')
    expect(await screen.findByText('Sharing not allowed')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled()
    expect(privileged).not.toHaveBeenCalled()
  })

  it('submits a group with only the IDs of the named selections after the backend check and confirmation', async () => {
    const checked = vi.fn()
    const submitted = vi.fn()
    server.use(
      http.get('*/api/v1/group-request-candidates', () => candidatePage([first, second])),
      http.post('*/api/v1/group-requests/check', async ({ request }) => {
        checked(await request.json())
        return HttpResponse.json({
          success: true,
          data: {
            ...groupCheck,
            lines: [
              { employeeId, ok: true, reason: null },
              { employeeId: requestId, ok: true, reason: null }
            ]
          }
        })
      }),
      http.post('*/api/v1/group-requests', async ({ request }) => {
        submitted(await request.json())
        return HttpResponse.json({ success: true, data: { request: managerRequest } }, { status: 201 })
      })
    )
    mount(<ManagerLiveCreate onOpen={vi.fn()} />, '/dashboard/manager')
    await chooseCatalogPlan()
    await screen.findByText('Sharing not allowed')
    fireEvent.click(screen.getByRole('combobox', { name: 'Beneficiaries' }))
    fireEvent.click(await screen.findByRole('option', { name: /alex.nguyen@example.test/ }))
    fireEvent.click(screen.getByRole('combobox', { name: 'Beneficiaries' }))
    fireEvent.click(await screen.findByRole('option', { name: /alex.design@example.test/ }))
    fireEvent.change(screen.getByLabelText('Term of use (months)'), { target: { value: '6' } })
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Design work' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    const dialog = screen.getByRole('dialog')
    const expected = {
      businessReason: 'Design work',
      termMonths: 6,
      planId,
      lines: [{ employeeId }, { employeeId: requestId }]
    }
    await waitFor(() => expect(checked).toHaveBeenCalledWith(expected))
    expect(submitted).not.toHaveBeenCalled()
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeEnabled())
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(submitted).toHaveBeenCalledWith(expected))
  })
})
