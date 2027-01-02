import { fireEvent, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, it, vi } from 'vitest'
import { server, id, ok, get, list, noop, mount, button, input, choose } from './remaining-fixtures'
import { SuperAdminOverviewView } from '~/features/dashboard/super-admin/overview/views/super-admin-overview-view'
import { SuperAdminDepartmentsView } from '~/features/dashboard/super-admin/departments/views/super-admin-departments-view'
import { ResponsibilityTransfer } from '~/features/dashboard/super-admin/accounts/components/responsibility-transfer'
import { MonitoringNoticePanel } from '~/features/dashboard/super-admin/operations/components/monitoring-notice-panel'
import { PolicyPublishDialog } from '~/features/dashboard/super-admin/policies/components/policy-publish-dialog'
import { CatalogSeatBaseline } from '~/features/dashboard/it-admin/dept-catalog/components/catalog-seat-baseline'
import { RenewalProposalDialog } from '~/features/dashboard/it-admin/renewals/components/renewal-proposal-dialog'
import { ThemeProvider } from '~/shared/theme/theme-provider'
import { AuthActionPage } from '~/features/auth/auth-action-page'
import { DepartmentForm } from '~/features/dashboard/super-admin/departments/components/department-form'
import { ManagerGhostSeatDetail } from '~/features/dashboard/manager/ghost-seats/views/manager-ghost-seat-detail'
import { VendorTaxProfiles } from '~/features/dashboard/finance/catalog/components/vendor-tax-profiles'
import { useSpendDecision } from '~/features/dashboard/approvals/queue/hooks/use-spend-decision'
import { toast } from 'sonner'
it('opens staffing warnings from actual overview figures and reloads those figures', async () => {
  let count = 1
  const select = vi.fn()
  server.use(
    get('super-admin-watch', { status: 'HEALTHY' }),
    http.get('*/api/v1/dashboards/super-admin', () =>
      ok({
        asOf: '2027-01-02',
        sections: { departmentsWithoutHead: { state: 'COUNTED', count, sourceOperationId: 'departmentWarningList' } }
      })
    )
  )
  mount(<SuperAdminOverviewView onSelectTab={select} />)
  fireEvent.click(await screen.findByRole('button', { name: /Xem phòng ban chưa có trưởng phòng/i }))
  expect(select).toHaveBeenCalledWith('departments', { view: 'warnings' })
  count = 37
  fireEvent.click(button('Làm mới dữ liệu'))
  expect(await screen.findByText('37')).toBeVisible()
})
it('keeps attention counts, reference figures and shortcuts separate on the Super Admin overview', async () => {
  const select = vi.fn()
  server.use(
    get('super-admin-watch', { status: 'HEALTHY' }),
    get('dashboards/super-admin', {
      asOf: '2027-01-02',
      sections: {
        departures: {
          revocationOverdue: { state: 'COUNTED', count: 3 },
          closedThisMonth: { state: 'COUNTED', count: 14 }
        },
        departmentsWithoutHead: { state: 'COUNTED', count: 0, sourceOperationId: 'departmentWarningList' },
        personnelNotices: { state: 'COUNTED', count: 2, sourceOperationId: 'personnelNoticeList' },
        backgroundJobs: { state: 'NOT_AVAILABLE', reason: 'NO_DATA_SOURCE' },
        approverConfiguration: { state: 'AT_SOURCE', sourceOperationId: 'appUserList' }
      }
    })
  )
  mount(<SuperAdminOverviewView onSelectTab={select} />)
  expect(await screen.findByText('Quá hạn thu hồi quyền')).toBeVisible()
  expect(screen.queryByText('14')).toBeNull()
  expect(screen.queryByText('Chưa có nguồn dữ liệu')).toBeNull()
  expect(screen.queryByText('phòng ban chưa có trưởng phòng')).toBeNull()
  fireEvent.click(button('Xem thông báo biến động nhân sự'))
  expect(select).toHaveBeenCalledWith('personnel', { section: 'notices' })
  fireEvent.click(button('Lối tắt'))
  fireEvent.click(button('Xem người duyệt chi'))
  expect(select).toHaveBeenCalledWith('personnel', { role: 'SPENDING_APPROVER' })
  fireEvent.click(button('Tất cả chỉ số'))
  fireEvent.click(screen.getByText('Nhân sự nghỉ việc'))
  expect(screen.getByText('14')).toBeVisible()
  fireEvent.click(screen.getByText('Quản trị dịch vụ'))
  expect(screen.getByText('Chưa có nguồn dữ liệu')).toBeVisible()
  fireEvent.click(button('Cần chú ý'))
  expect(screen.queryByText('14')).toBeNull()
})

it('groups both staffing warnings on the same page and opens the exact department', async () => {
  const row = { departmentId: id, name: 'Phòng QA', code: 'QA' }
  server.use(
    list('department-warnings', [
      { ...row, warning: 'MISSING_HEAD' },
      { ...row, warning: 'MISSING_IT_ADMIN' }
    ])
  )
  mount(<SuperAdminDepartmentsView />, '/?view=warnings')
  expect(await screen.findByText('Chưa có trưởng phòng')).toBeVisible()
  expect(screen.getByText(/Chưa có IT/)).toBeVisible()
  expect(screen.getAllByText(row.name)).toHaveLength(1)
})
it('shows the company count and hides the CSV template after closing', async () => {
  server.use(get('seat-baseline', { closed: true }))
  mount(<CatalogSeatBaseline applicationId='app' planId='plan' provisioningType='K1' />)
  expect(await screen.findByText(/17 quyền/)).toBeVisible()
  expect(screen.queryByText(/Tải tệp mẫu/)).toBeNull()
  expect(document.querySelector('input[type=file]')).toBeNull()
})
it('previews renewal demand before the adjustment date without offering a write', async () => {
  server.use(
    get('subscription-renewals/adjustment', {
      adjustment: {
        callerIsResponsible: true,
        adjustmentPointOn: '2099-02-01',
        renewalOn: '2099-02-05',
        target: 9,
        seatsNeeded: { total: 9 },
        lines: [],
        suggestedChoice: 'RENEW'
      }
    })
  )
  mount(
    <RenewalProposalDialog
      subscription={{ id, applicationName: 'QA', planName: 'Plus' }}
      onClose={noop}
      onOpenCase={noop}
    />
  )
  expect(await screen.findByText(/từ ngày/i)).toBeVisible()
  expect(screen.queryAllByRole('radio')).toHaveLength(0)
  expect(screen.queryByRole('button', { name: 'Ghi kết quả' })).toBeNull()
})
it('requires confirmation of the subscription ID and sends only the selected employee and reason', async () => {
  const received = vi.fn()
  server.use(
    http.post('*/api/v1/subscriptions/' + id + '/responsible-it-admin', async ({ request }) => {
      received(await request.json())
      return ok({ changed: true })
    })
  )
  mount(<ResponsibilityTransfer onClose={noop} />)
  fireEvent.click(screen.getByRole('tab', { name: 'Thuê bao' }))
  const field = await screen.findByLabelText(/ID thuê bao/)
  input(field, 'abc')
  expect(field).toHaveAttribute('aria-invalid', 'true')
  input(field, id)
  await choose(0, 'An QA')
  input(screen.getByLabelText(/Lý do thay đổi/), '  Thay ca  ')
  expect(button('Xác nhận bàn giao')).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(button('Xác nhận bàn giao'))
  await waitFor(() => expect(received).toHaveBeenCalledWith({ employeeId: 'it', reason: 'Thay ca' }))
})
it('uses the authorized catalog for application handover without leaking the previous reason', async () => {
  const received = vi.fn()
  server.use(
    list('departments', [{ id: 'dept', name: 'Phòng kiểm thử', code: 'QA' }]),
    list('departments/dept/software-list', [{ applicationId: id, applicationName: 'QA Tool' }]),
    http.post('*/api/v1/applications/' + id + '/responsibility-transfer', async ({ request }) => {
      received(await request.json())
      return ok({})
    })
  )
  mount(<ResponsibilityTransfer onClose={noop} />)
  fireEvent.click(screen.getByRole('tab', { name: 'Ứng dụng' }))
  await waitFor(() => expect(screen.getAllByRole('combobox')).toHaveLength(2))
  await choose(0, 'Phòng kiểm thử')
  await waitFor(() => expect(screen.getAllByRole('combobox')).toHaveLength(3))
  await choose(1, 'QA Tool')
  await choose(2, 'An QA')
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(button('Xác nhận bàn giao'))
  await waitFor(() => expect(received).toHaveBeenCalledWith({ toItAdminEmployeeId: 'it' }))
})
const notice = {
  id: 'v1',
  versionNumber: 1,
  collected: 'A',
  notCollected: 'B',
  purpose: 'C',
  retention: 'D',
  stopRight: 'E',
  includesToolStatus: false,
  includesAccountIdentity: false
}
it('blocks an unchanged monitoring notice and requires fresh review after another publication', async () => {
  let latest = notice
  const received = vi.fn()
  server.use(
    http.get('*/api/v1/monitoring-notices/current', () => ok(latest)),
    http.post('*/api/v1/monitoring-notice-versions', () => {
      received()
      return ok({})
    })
  )
  mount(<MonitoringNoticePanel />)
  fireEvent.click(await screen.findByText('Soạn phiên bản mới'))
  expect(button('Phát hành thông báo')).toBeDisabled()
  input(screen.getAllByRole('textbox')[0], 'A2')
  latest = { ...notice, id: 'v2', versionNumber: 2 }
  fireEvent.click(button('Phát hành thông báo'))
  await screen.findByText('Phiên bản 2')
  expect(button('Phát hành thông báo')).toBeDisabled()
  expect(screen.getAllByRole('textbox')[0]).toHaveValue('A2')
  expect(received).not.toHaveBeenCalled()
})
it('names the policy being issued and sends its selected roles', async () => {
  const received = vi.fn()
  server.use(
    http.post('*/api/v1/policies/POL-MF5/draft/publish', async ({ request }) => {
      received(await request.json())
      return ok({})
    })
  )
  mount(<PolicyPublishDialog code='POL-MF5' roles={['MANAGER']} onClose={noop} onPublished={noop} />)
  expect(screen.getByRole('dialog', { name: /POL-MF5/ })).toBeVisible()
  expect(button('Xác nhận ban hành')).toBeDisabled()
  input(screen.getByRole('textbox'), '  QA  ')
  fireEvent.click(button('Xác nhận ban hành'))
  await waitFor(() =>
    expect(received).toHaveBeenCalledWith({
      changeNote: 'QA',
      applicableRoles: ['MANAGER'],
      requiresReacknowledgement: true
    })
  )
})
it('does not ask for a password on an invalid invitation', () => {
  mount(
    <ThemeProvider>
      <AuthActionPage action='activate' />
    </ThemeProvider>
  )
  expect(screen.getByRole('alert')).toBeVisible()
  expect(screen.queryByText(/Đặt mật khẩu để/)).toBeNull()
})

it('can identify an application outside the department list and resets consent on ID change', async () => {
  mount(<ResponsibilityTransfer onClose={noop} />)
  fireEvent.click(screen.getByRole('tab', { name: 'Ứng dụng' }))
  fireEvent.click(button('Nhập ID ứng dụng'))
  const field = screen.getByLabelText('ID ứng dụng')
  input(field, id)
  await choose(0, 'An QA')
  fireEvent.click(screen.getByRole('checkbox'))
  expect(button('Xác nhận bàn giao')).toBeEnabled()
  input(field, '9' + id.slice(1))
  expect(button('Xác nhận bàn giao')).toBeDisabled()
})

it('submits a test invitation once and returns to login', async () => {
  const received = vi.fn()
  server.use(
    http.post('*/api/v1/auth/invitations/redeem', async ({ request }) => {
      const data = await request.json()
      received(data)
      return ok({})
    })
  )
  window.history.replaceState(null, '', '/#token=local-invitation')
  mount(
    <ThemeProvider>
      <AuthActionPage action='activate' />
    </ThemeProvider>
  )
  expect(window.location.hash).toBe('')
  input(screen.getByLabelText('Mật khẩu mới'), 'sample-local-only')
  input(screen.getByLabelText('Xác nhận mật khẩu mới'), 'sample-local-only')
  fireEvent.click(button('Kích hoạt tài khoản'))
  await waitFor(() => expect(received).toHaveBeenCalledTimes(1))
  expect(received).toHaveBeenCalledWith({ token: 'local-invitation', password: 'sample-local-only' })
  await screen.findByText('Đến trang đăng nhập')
})
it('requires an eligible head on the effective date and uses the employee ID', async () => {
  const received = vi.fn()
  const department = { id, name: 'Phòng QA', function: null, code: 'QA', itAdmin: null, head: null }
  server.use(
    list('app-users', [
      { roles: ['MANAGER'], employee: { id: 'head', fullName: 'Trưởng phòng QA', employeeCode: 'M1' } }
    ]),
    get('departments/' + id, department),
    http.post('*/api/v1/departments/' + id + '/head-assignments', async ({ request }) => {
      received(await request.json())
      return ok(department)
    })
  )
  const { container } = mount(
    <DepartmentForm
      department={department as React.ComponentProps<typeof DepartmentForm>['department']}
      onClose={noop}
    />
  )
  await choose(1, 'Chọn trưởng phòng mới')
  expect(button('Lưu')).toBeDisabled()
  await choose(2, 'Trưởng phòng QA')
  const effectiveFrom = container.querySelector<HTMLInputElement>('input[type=date]')?.value
  fireEvent.click(button('Lưu'))
  await waitFor(() => expect(received).toHaveBeenCalledWith({ effectiveFrom, employeeId: 'head' }))
})
it('requires another acknowledgement when monitoring gains account identity', async () => {
  const received = vi.fn()
  server.use(
    get('monitoring-notices/current', notice),
    http.post('*/api/v1/monitoring-notice-versions', async ({ request }) => {
      received(await request.json())
      return ok({})
    })
  )
  mount(<MonitoringNoticePanel />)
  fireEvent.click(await screen.findByText('Soạn phiên bản mới'))
  const boxes = screen.getAllByRole('checkbox')
  fireEvent.click(boxes[1])
  expect(boxes[2]).toBeChecked()
  expect(boxes[2]).toBeDisabled()
  fireEvent.click(button('Phát hành thông báo'))
  await waitFor(() =>
    expect(received).toHaveBeenCalledWith(
      expect.objectContaining({ includesAccountIdentity: true, requiresReacknowledgement: true })
    )
  )
})
it('records an eligible renewal only after rechecking its demand', async () => {
  const received = vi.fn()
  let reads = 0
  server.use(
    http.get('*/api/v1/subscription-renewals/adjustment', () => {
      reads++
      return ok({
        adjustment: {
          callerIsResponsible: true,
          adjustmentPointOn: '2020-01-01',
          renewalOn: '2027-01-05',
          target: 2,
          shortfall: 0,
          commitment: 'MONTHLY',
          seatsNeeded: { total: 2 },
          lines: [{ subscriptionLineId: 'line', plan: { name: 'Plus' }, target: 2 }],
          suggestedChoice: 'RENEW'
        }
      })
    }),
    http.post('*/api/v1/subscription-renewals', async ({ request }) => {
      received(await request.json())
      return ok({})
    })
  )
  mount(
    <RenewalProposalDialog
      subscription={{ id, applicationName: 'QA', planName: 'Plus' }}
      onClose={noop}
      onOpenCase={noop}
    />
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Ghi kết quả' }))
  await waitFor(() =>
    expect(received).toHaveBeenCalledWith(
      expect.objectContaining({
        subscriptionId: id,
        choice: 'RENEW',
        lines: [{ subscriptionLineId: 'line', quantity: 2 }]
      })
    )
  )
  expect(reads).toBeGreaterThanOrEqual(2)
})
it.each(['K1', 'K2', 'K5'] as const)('only uploads the correct target and previews %s', async (provisioningType) => {
  const upload = vi.fn()
  const append = vi.spyOn(FormData.prototype, 'append')
  const confirm = vi.fn()
  const path = 'seat-baseline-imports'
  const record = {
    id,
    status: 'PREVIEW',
    fileName: 'qa.csv',
    previewVersion: 3,
    expiresAt: '2099-01-01T00:00:00Z',
    summary: { valid: 1, errors: 0, totalRows: 1 }
  }
  server.use(
    get('seat-baseline', { closed: false }),
    list('subscriptions', [{ id: 'sub', planName: 'Gói QA', purchasedQuantity: 3 }]),
    http.post('*/api/v1/' + path, () => {
      upload()
      return ok(record)
    }),
    get(path + '/' + id, record),
    list(path + '/' + id + '/rows', [{ lineNumber: 2, cells: { employee_code: 'QA' }, outcome: 'VALID', errors: [] }]),
    http.post('*/api/v1/' + path + '/' + id + '/confirm', async ({ request }) => {
      confirm(await request.json())
      return ok({})
    })
  )
  mount(<CatalogSeatBaseline applicationId='app' planId='plan' provisioningType={provisioningType} />)
  if (provisioningType === 'K2') fireEvent.click(await screen.findByRole('radio'))
  const file = await screen.findByLabelText('Tệp CSV')
  fireEvent.change(file, { target: { files: [new File(['test'], 'qa.csv', { type: 'text/csv' })] } })
  expect(button('Xem trước')).toBeEnabled()
  fireEvent.submit(file.closest('form')!)
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(1))
  await screen.findByText('qa.csv')
  expect(append).toHaveBeenCalledWith(...(provisioningType === 'K2' ? ['subscriptionId', 'sub'] : ['planId', 'plan']))
  expect(append).not.toHaveBeenCalledWith(provisioningType === 'K2' ? 'planId' : 'subscriptionId', expect.anything())
  await waitFor(() => expect(button('Nhập các dòng hợp lệ')).toBeEnabled())
  fireEvent.click(button('Nhập các dòng hợp lệ'))
  await waitFor(() => expect(confirm).toHaveBeenCalledWith({ previewVersion: 3, idempotencyKey: expect.any(String) }))
})
it('keeps the typed tax rate after 422 and accepts a Vietnamese decimal comma', async () => {
  const received = vi.fn()
  server.use(
    list('vendors', [{ id, name: 'Vendor QA', taxGroup: 'T2' }]),
    get('vendors/' + id + '/tax-profile', {
      profile: { group: 'T2', lines: [{ taxType: 'VAT', ratePercent: '0', deductible: false }] }
    }),
    http.put('*/api/v1/vendors/' + id + '/tax-profile', async ({ request }) => {
      received(await request.json())
      return HttpResponse.json({ error: { code: 'VENDOR_TAX_PROFILE.RATE_INVALID' } }, { status: 422 })
    })
  )
  mount(<VendorTaxProfiles />)
  fireEvent.click((await screen.findAllByText('Vendor QA')).at(-1)!)
  const rate = await screen.findByDisplayValue('0')
  input(rate, '5,5')
  expect(button('Lưu hồ sơ thuế')).toBeEnabled()
  fireEvent.click(button('Lưu hồ sơ thuế'))
  await waitFor(() =>
    expect(received).toHaveBeenCalledWith({
      group: 'T2',
      lines: [{ taxType: 'VAT', ratePercent: '5.5', deductible: false }]
    })
  )
  await waitFor(() => expect(button('Lưu hồ sơ thuế')).toBeEnabled())
  expect(rate).toHaveValue('5,5')
})
it('sends the exemption decision and date with the policy version', async () => {
  const received = vi.fn()
  server.use(
    get('me', { employee: { id: 'mgr' } }),
    get('ghost-seat-recommendations/' + id, {
      recommendation: {
        id,
        state: 'AWAITING_DECISION',
        application: { applicationName: 'QA' },
        plan: { planName: 'Free' },
        evidence: { sources: [{ name: 'QA', kind: 'LAST_ACTIVITY' }] }
      }
    }),
    get('policies/POL-MF5/steps/5.4', { policyVersionId: 'v1', step: { checklist: [] } }),
    http.post('*/api/v1/ghost-seat-decisions', async ({ request }) => {
      received(await request.json())
      return ok({ items: [{ outcome: 'EXEMPTED' }] })
    })
  )
  const { container } = mount(<ManagerGhostSeatDetail id={id} onBack={noop} />)
  fireEvent.click(await screen.findByLabelText('Miễn trừ'))
  const date = container.querySelector<HTMLInputElement>('input[name=exemptUntil]')!
  input(date, date.min)
  input(container.querySelector('textarea')!, 'QA exemption')
  await waitFor(() => expect(button('Xác nhận miễn trừ')).toBeEnabled())
  expect(screen.queryByText('LAST_ACTIVITY')).toBeNull()
  fireEvent.click(button('Xác nhận miễn trừ'))
  await waitFor(() =>
    expect(received).toHaveBeenCalledWith(
      expect.objectContaining({
        choice: 'EXEMPT',
        exemptUntil: date.min,
        checklist: { policyVersionId: 'v1', answers: [] }
      })
    )
  )
})
it.each([
  ['HEAD', 'trưởng phòng'],
  ['REQUESTER', 'người gửi']
])('does not report success when the budget recheck returns to %s', async (code, recipient) => {
  const success = vi.fn()
  const error = vi.spyOn(toast, 'error')
  server.use(
    http.post('*/api/v1/access-requests/' + id + '/spend-approval', () =>
      HttpResponse.json({ error: { code: 'SPEND.RECHECKED_RETURNED_TO_' + code } }, { status: 409 })
    )
  )
  function Decision() {
    const { single } = useSpendDecision(success)
    return (
      <button
        onClick={() =>
          single.mutate({ id, data: { decision: 'APPROVE', checklist: { policyVersionId: 'v1', answers: [] } } })
        }
      >
        {recipient}
      </button>
    )
  }
  mount(<Decision />)
  fireEvent.click(button(recipient))
  await waitFor(() => expect(error).toHaveBeenCalledWith(expect.stringContaining(recipient), expect.anything()))
  expect(success).not.toHaveBeenCalled()
})
