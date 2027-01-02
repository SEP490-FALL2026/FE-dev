import { fireEvent, screen, waitFor } from '@testing-library/react'
import { http } from 'msw'
import { expect, it, vi } from 'vitest'
import { AdminNavigationSearch } from '~/features/dashboard/components/admin-navigation-search'
import { DeviceReturnQueue } from '~/features/dashboard/it-admin/device-collectors/components/device-return-queue'
import { ItOperationsOverview } from '~/features/dashboard/it-admin/overview/components/it-operations-overview'
import { employeeProfile } from '../fixtures/employee-api'
import { button, get, input, mount, ok, server } from './remaining-fixtures'

it('finds only the active role’s destinations with unaccented text and Enter', () => {
  const select = vi.fn()
  mount(<AdminNavigationSearch role='super-admin' onSelect={select} />)
  const search = screen.getByRole('combobox', { name: 'Tìm chức năng' })
  input(search, 'hoa don')
  expect(screen.queryByRole('option')).toBeNull()
  input(search, 'phong ban')
  expect(screen.getByRole('option')).toHaveTextContent('Phòng ban')
  fireEvent.keyDown(search, { key: 'Enter' })
  expect(select).toHaveBeenCalledWith('departments')
})

it('shows only counted exceptions on demand, restores open work and reloads both sources', async () => {
  const select = vi.fn()
  const empty = { state: 'COUNTED', count: 0 }
  const unavailable = { state: 'NOT_AVAILABLE', count: null }
  const sections = {
    deviceReturnTasksOverdue: { state: 'COUNTED', count: 3 },
    deviceReturnTasksOpen: { state: 'COUNTED', count: 7 },
    transfers: { revocationFailed: empty },
    workspacesBelowVendorAdminMinimum: unavailable,
    plansBelowVendorAdminMinimum: empty,
    missingInvoicePeriods: empty,
    grantTasks: { state: 'AT_SOURCE', count: null },
    revocationTasks: empty,
    saasIssues: empty,
    discrepancies: empty
  }
  let usageLoads = 0
  let summaryLoads = 0
  server.use(
    http.get('*/api/v1/dashboards/it-admin', () => {
      summaryLoads++
      return ok({ asOf: '2027-01-02', sections })
    }),
    http.get('*/api/v1/usage-overview', () => {
      usageLoads++
      return ok({ items: [], pagination: { totalPages: 1 } })
    })
  )
  mount(<ItOperationsOverview onSelectTab={select} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Cần chú ý' }))
  expect(screen.queryByText('Việc thu máy đang mở')).toBeNull()
  expect(screen.queryByText('Kỳ chưa có hóa đơn')).toBeNull()
  expect(screen.queryByText('Chưa có dữ liệu')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Việc thu máy quá hạn/ }))
  expect(select).toHaveBeenCalledWith('device-collectors', { deviceView: 'returns', returnOverdue: 'true' })
  fireEvent.click(button('Tất cả'))
  expect(screen.getByText('Xem tại nguồn')).toBeVisible()
  expect(screen.getByText('Việc thu máy đang mở')).toBeVisible()
  await waitFor(() => expect(button('Làm mới')).toBeEnabled())
  fireEvent.click(button('Làm mới'))
  await waitFor(() => expect([summaryLoads, usageLoads]).toEqual([2, 2]))
})

it('uses the device return URL for the actual request and resets paging on filter change', async () => {
  const calls: URLSearchParams[] = []
  server.use(
    get('me', { ...employeeProfile, roles: ['IT_ADMIN'] }),
    http.get('*/api/v1/device-return-tasks', ({ request }) => {
      calls.push(new URL(request.url).searchParams)
      return ok({ items: [], pagination: { totalItems: 41 } })
    })
  )
  mount(<DeviceReturnQueue />, '/?returnScope=ALL&returnPage=2&returnOverdue=true')
  await waitFor(() => expect(calls).toHaveLength(1))
  expect(Object.fromEntries(calls[0])).toMatchObject({ scope: 'ALL', page: '2', state: 'OPEN', overdue: 'true' })
  fireEvent.click(screen.getByRole('combobox', { name: 'Tình trạng hạn' }))
  fireEvent.click(await screen.findByRole('option', { name: 'Tất cả' }))
  await waitFor(() => expect(calls).toHaveLength(2))
  expect(calls[1].has('overdue')).toBe(false)
  expect(calls[1].get('page')).toBe('1')
})
