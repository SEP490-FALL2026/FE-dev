import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useSearchParams } from 'react-router'
import { expect, it } from 'vitest'
import { serverNotificationTarget } from '~/entities/notification/server-notification-target'
import { isValidSuperAdminTab, superAdminNavItems, SUPER_ADMIN_TAB_KEYS } from '~/features/dashboard/super-admin'
import { SuperAdminScreen } from '~/features/dashboard/super-admin/super-admin-screen'
import { resolveSuperAdminRoute } from '~/features/dashboard/super-admin/super-admin-route'
import { SuperAdminTransferView } from '~/features/dashboard/super-admin/transfer/views/super-admin-transfer-view'
import { button, choose, get, id, input, list, mount, noop, ok, server } from './remaining-fixtures'

function Dashboard() {
  const [params] = useSearchParams()
  const tab = params.get('tab')
  return (
    <>
      <output data-testid='location'>{params.toString()}</output>
      <SuperAdminScreen tab={isValidSuperAdminTab(tab) ? tab : 'overview'} onSelectTab={noop} />
    </>
  )
}

const currentSearch = () => screen.getByTestId('location').textContent
const workspace = {
  id,
  name: 'Google QA',
  vendor: { name: 'Vendor' },
  flags: [],
  admins: [],
  workingAdminCount: 1,
  adminCount: 1,
  subscriptionCount: 0
}

function openDashboard(search: string) {
  server.use(get('workspaces/' + id, workspace), list('employees', []), list('app-users', []))
  mount(<Dashboard />, '/dashboard/super-admin?' + search)
}

it('only accepts top-level tabs reachable from the Super Admin menu', () => {
  expect(SUPER_ADMIN_TAB_KEYS).toEqual(superAdminNavItems.map((item) => item.key))
  expect(isValidSuperAdminTab('accounts')).toBe(false)
})

const root = '/dashboard/super-admin'
const resolve = (path: string) => {
  const url = new URL(root + path, 'https://example.test')
  return resolveSuperAdminRoute(url.pathname, url.searchParams)
}

it.each([
  ['?tab=audit', '?tab=operations&view=auditTrail'],
  ['?tab=unknown&employeeId=x', ''],
  [
    '?tab=personnel&section=imports&importId=i&action=handover&workspaceId=w',
    '?tab=personnel&section=imports&importId=i'
  ],
  ['?tab=personnel&section=unknown&employeeId=x', '?tab=personnel'],
  ['?tab=personnel&transferId=t&personnelView=transfers', '?tab=personnel'],
  ['?tab=personnel&employeeId=e&transferId=t', '?tab=personnel&employeeId=e'],
  ['?tab=personnel&employeeId=e&action=invite', '?tab=personnel&employeeId=e'],
  ['?tab=operations&view=removed&invoiceTaskId=x&workspaceId=w', '?tab=operations'],
  ['?tab=operations&view=workspaces&workspaceId=..%2Fx', '?tab=operations&view=workspaces'],
  ['?tab=policies&policy=POL-MF5&policyView=removed&policyPage=Infinity', '?tab=policies'],
  ['?tab=policies&policyView=report&policyReportPage=2', '?tab=policies'],
  ['?tab=departments&departmentId=d&action=create', '?tab=departments&departmentId=d'],
  ['/personnel/other?tab=accounts', '?tab=personnel'],
  ['/personnel/correct', '?tab=personnel'],
  ['/personnel/new?tab=accounts&employeeId=e', '/personnel/new'],
  ['/personnel/correct?employeeId=e&action=handover', '/personnel/correct?employeeId=e']
])('redirects invalid Super Admin child %s to its real parent or canonical target', (path, expected) => {
  expect(resolve(path)).toEqual({ redirect: root + expected })
  expect(resolve(expected)).not.toHaveProperty('redirect')
})

it('passes the validated employee into the personnel correction form', () => {
  expect(resolve('/personnel/correct?employeeId=e')).toEqual({ form: { action: 'update', employeeId: 'e' } })
})

it('keeps a transfer belonging to another employee out of this profile', async () => {
  server.use(
    get('department-transfers/t', { id: 't', employee: { id: 'other', fullName: 'Other QA' }, status: 'PENDING' }),
    list('department-transfers', [])
  )
  mount(
    <SuperAdminTransferView employeeId='e' onClose={noop} />,
    '/?tab=personnel&employeeId=e&personnelView=transfers&transferId=t'
  )
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(screen.queryByText('Other QA')).toBeNull()
})

it('switches monitoring views from a grouped picker and clears workspace filters when leaving', async () => {
  server.use(list('controlled-waits', []), list('step-congestion', []))
  openDashboard('tab=operations&view=workspaces&flag=ADMINS_BELOW_MINIMUM&workspaceId=' + id)
  const heading = screen.getByRole('heading', { level: 1, name: 'Giám sát quy trình' })
  expect(heading.querySelector('svg')).toBeNull()
  const trigger = screen.getByRole('button', { name: /Nội dung theo dõi.*Workspace/ })
  fireEvent.click(trigger)
  const picker = screen.getByRole('dialog', { name: 'Nội dung theo dõi' })
  expect(within(picker).getAllByRole('button')).toHaveLength(12)
  expect(within(picker).getByRole('button', { name: 'Workspace', pressed: true })).toBeVisible()
  fireEvent.keyDown(picker, { key: 'Escape' })
  expect(trigger).toHaveFocus()
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(trigger)
  fireEvent.click(button('Hàng đợi xử lý'))
  expect(currentSearch()).toBe('tab=operations')
  expect(trigger).toHaveTextContent('Hàng đợi xử lý')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('opens the personnel handover from monitoring and submits the preselected workspace outside page one', async () => {
  let body: unknown
  server.use(
    http.post('*/api/v1/workspaces/' + id + '/responsible-it-admin', async ({ request }) => {
      body = await request.json()
      return ok({ changed: true })
    })
  )
  openDashboard('tab=operations&view=workspaces&flag=ADMINS_BELOW_MINIMUM&workspaceId=' + id)
  fireEvent.click(await screen.findByText('Đổi IT Admin phụ trách'))
  expect(currentSearch()).toBe('tab=personnel&action=handover&workspaceId=' + id)
  expect(await screen.findByDisplayValue(workspace.name)).toBeVisible()
  expect(screen.queryByText('Tài khoản & Phân quyền')).toBeNull()
  await choose(1, 'An QA')
  input(screen.getByLabelText(/Lý do thay đổi/), '  Chuyển ca  ')
  fireEvent.click(button('Lưu người phụ trách mới'))
  await waitFor(() => expect(currentSearch()).toBe('tab=personnel'))
  expect(body).toEqual({ employeeId: 'it', reason: 'Chuyển ca' })
})

it('redirects a bookmarked workspace, clears it on cancel and opens a blank handover from personnel', async () => {
  openDashboard('tab=accounts&section=responsibilities&workspaceId=' + id)
  expect(await screen.findByDisplayValue(workspace.name)).toBeVisible()
  expect(currentSearch()).toBe('tab=personnel&action=handover&workspaceId=' + id)
  fireEvent.click(button('Hủy'))
  expect(currentSearch()).toBe('tab=personnel')
  fireEvent.click(button('Bàn giao công việc IT'))
  expect(currentSearch()).toBe('tab=personnel&action=handover')
  expect(await screen.findByPlaceholderText('Chọn không gian làm việc')).toHaveValue('')
})

it('opens the personnel role filter from the spending approver configuration hint', async () => {
  server.use(
    list('step-congestion', []),
    list('controlled-waits', [
      {
        stepId: id,
        requester: { fullName: 'An' },
        department: { id, name: 'QA' },
        configurationHint: 'CONFIGURE_SPENDING_APPROVER',
        waitingSince: '2026-12-01T00:00:00Z'
      }
    ])
  )
  openDashboard('tab=operations')
  fireEvent.click(await screen.findByText('Cấu hình người duyệt chi'))
  expect(currentSearch()).toBe('tab=personnel&role=SPENDING_APPROVER')
  expect(await screen.findByDisplayValue('Người duyệt chi')).toBeVisible()
})

it('opens unplaced work notifications in the monitoring panel that manages them', () => {
  expect(
    serverNotificationTarget({ operationId: 'unplacedWorkDesignationList', pathParams: {} }, 'super-admin')
  ).toEqual({ tab: 'operations', params: { view: 'unplacedWork' } })
})

it('lets users return to personnel if the bookmarked workspace no longer exists', async () => {
  server.use(http.get('*/api/v1/workspaces/missing', () => new HttpResponse(null, { status: 404 })))
  openDashboard('tab=personnel&action=handover&workspaceId=missing')
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(screen.queryByText('Lưu người phụ trách mới')).toBeNull()
  fireEvent.click(button('Quay lại danh sách nhân viên'))
  expect(currentSearch()).toBe('tab=personnel')
})

it('resolves an old account link to its employee instead of treating the account ID as an employee ID', async () => {
  server.use(get('app-users/' + id, { id, employee: { id: 'employee-qa' } }), get('employees/employee-qa', null))
  openDashboard('tab=accounts&id=' + id)
  await waitFor(() => expect(currentSearch()).toBe('tab=personnel&employeeId=employee-qa'))
  expect(screen.queryByText('Danh sách tài khoản')).toBeNull()
})

it('keeps legacy invite links inside personnel and closes them to the directory', async () => {
  server.use(list('account-candidates', []))
  openDashboard('tab=accounts&action=invite')
  expect(await screen.findByRole('heading', { name: 'Mời tạo tài khoản' })).toBeVisible()
  expect(currentSearch()).toBe('tab=personnel&action=invite')
  fireEvent.click(button('Hủy'))
  expect(currentSearch()).toBe('tab=personnel')
})
