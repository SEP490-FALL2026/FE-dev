import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeAll, afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import type { UserRole } from '~/entities/user-role/user-role'
import { AppProviders } from '~/providers/app-providers'
import { setAppLanguage } from '~/shared/i18n/i18n'

import { DashboardPage } from './dashboard-page'
// Pre-transform lazy code outside assertion timeouts; production network tests cover deferred downloads.
import './super-admin/super-admin-screen'
import './finance/finance-screen'
import './approvals/approval-screen'

const server = setupServer(
  http.get('*/api/v1/onboarding-checklist', () => HttpResponse.json({ success: true, data: { steps: [] } })),
  http.get('*/api/v1/super-admin-watch', () =>
    HttpResponse.json({ success: true, data: { status: 'HEALTHY', reasons: {}, warnings: {}, holder: null } })
  ),
  http.get('*/api/v1/app-users', () =>
    HttpResponse.json({
      success: true,
      data: { items: [], pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } }
    })
  ),
  http.get('*/api/v1/notifications/unread-count', () => HttpResponse.json({ success: true, data: { unread: 0 } })),
  http.get('*/api/v1/budgets/summary', () => HttpResponse.json({ success: true, data: null })),
  http.get('*/api/v1/budget-cycles/:year/baseline', () => HttpResponse.json({ success: true, data: null })),
  ...[
    'provisioning-tasks',
    'saas-issues',
    'offboarding-cases',
    'budget-proposals',
    'budget-versions',
    'budget-adjustments',
    'budget-review-periods',
    'finance-reviews',
    'stock-reviews',
    'stock-idle-tasks',
    'budgets',
    'budget-commitments',
    'cost-centers',
    'spend-approvals',
    'decision-analyses',
    'purchase-invoices',
    'purchase-invoices/missing-periods',
    'subscription-renewals',
    'subscription-deadline-events',
    'notifications'
  ].map((path) =>
    http.get(`*/api/v1/${path}`, () =>
      HttpResponse.json({
        success: true,
        data: { items: [], pagination: { page: 1, pageSize: 1, totalItems: 0, totalPages: 0 } }
      })
    )
  ),
  http.get('*/api/v1/me', () => HttpResponse.json({ error: { code: 'AUTHORIZATION.FORBIDDEN' } }, { status: 403 }))
)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())

const roleLabels: Record<UserRole, string> = {
  employee: 'Nhân viên',
  finance: 'Tài chính',
  'it-admin': 'Quản trị viên CNTT',
  manager: 'Quản lý trực tiếp',
  'spending-approver': 'Người duyệt chi',
  'super-admin': 'Quản trị hệ thống'
}

async function renderDashboard(role: UserRole, initialEntry = '/') {
  const view = render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders>
        <DashboardPage role={role} />
      </AppProviders>
    </MemoryRouter>
  )
  await act(() => vi.dynamicImportSettled())
  return view
}

describe('DashboardPage', () => {
  beforeEach(async () => {
    localStorage.clear()
    localStorage.setItem('saas-sentry.language', 'vi')
    await setAppLanguage('vi', false)
  })

  it('renders the super-admin dashboard and navigates the UF-13 screens', async () => {
    const view = await renderDashboard('super-admin')

    expect(screen.getByRole('heading', { level: 1, name: 'Thiết lập tổ chức' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Điều hướng dashboard' })).toBeInTheDocument()
    expect(screen.getByTestId('dashboard-role')).toHaveTextContent(roleLabels['super-admin'])

    const nav = screen.getByRole('navigation', { name: 'Điều hướng dashboard' })
    const accountsBtn = within(nav).getByRole('button', { name: /Tài khoản và trách nhiệm/i })
    fireEvent.click(accountsBtn)
    expect(screen.getByRole('heading', { level: 1, name: 'Tài khoản và trách nhiệm' })).toBeInTheDocument()

    view.unmount()
  })

  it('translates the super-admin overview and navigation when English is selected', async () => {
    await setAppLanguage('en')
    await renderDashboard('super-admin')

    expect(screen.getByRole('heading', { level: 1, name: 'Organization setup' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Setup checklist' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Dashboard navigation' })
    expect(within(nav).getByRole('button', { name: 'Departments' })).toBeInTheDocument()
    expect(screen.queryByText('Minh Anh')).not.toBeInTheDocument()
  })

  it('opens Finance cost center management, budget review and stock review from navigation', async () => {
    await renderDashboard('finance')
    expect(screen.getByRole('heading', { level: 1, name: 'Tổng quan tài chính' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Điều hướng dashboard' })
    fireEvent.click(within(nav).getByRole('button', { name: 'Trung tâm chi phí và ngân sách' }))
    expect(within(nav).queryByRole('button', { name: 'Ngân sách hiện hành' })).not.toBeInTheDocument()
    fireEvent.click(within(nav).getByRole('button', { name: 'Trung tâm chi phí' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Trung tâm chi phí' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thêm trung tâm chi phí' })).toBeInTheDocument()
    fireEvent.click(within(nav).getByRole('button', { name: 'Rà soát ngân sách' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Rà soát ngân sách' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chốt quý' })).toBeInTheDocument()

    const budgetGroup = within(nav).getByRole('button', { name: 'Trung tâm chi phí và ngân sách' })
    if (budgetGroup.getAttribute('aria-expanded') === 'false') fireEvent.click(budgetGroup)
    fireEvent.click(within(nav).getByRole('button', { name: 'Rà soát kho' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Rà soát kho' })).toBeInTheDocument()
    expect(await screen.findByText('Không có dữ liệu kho trong tháng này.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Việc kho' }))
    expect(await screen.findByText('Không có việc kho theo bộ lọc này.')).toBeInTheDocument()
  })

  it('opens the Finance overview from an old budget parameters link', async () => {
    await renderDashboard('finance', '/dashboard/finance?tab=budget-parameters')

    expect(screen.getByRole('heading', { level: 1, name: 'Tổng quan tài chính' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Điều hướng dashboard' })
    fireEvent.click(within(nav).getByRole('button', { name: 'Trung tâm chi phí và ngân sách' }))
    expect(within(nav).queryByRole('button', { name: 'Tham số ngân sách' })).not.toBeInTheDocument()
  })

  it('navigates the Spending Approver API workspaces without demo badges or profile', async () => {
    const view = await renderDashboard('spending-approver')
    const nav = screen.getByRole('navigation', { name: 'Điều hướng dashboard' })

    expect(screen.getByRole('heading', { level: 1, name: 'Tổng quan duyệt chi' })).toBeInTheDocument()
    expect(screen.getByTestId('dashboard-role')).toHaveTextContent(roleLabels['spending-approver'])
    expect(screen.queryByText('Hoàng Nam')).not.toBeInTheDocument()

    const queueBtn = within(nav).getByRole('button', { name: /Hàng chờ duyệt/i })
    expect(queueBtn).not.toHaveAttribute('aria-current')
    fireEvent.click(queueBtn)
    expect(queueBtn).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 1, name: 'Hàng chờ duyệt chi' })).toBeInTheDocument()
    expect(await screen.findByText('Chưa có yêu cầu nào chờ bạn duyệt chi')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Ví dụ: Figma, Nguyễn Văn A hoặc CC-ENG')).toBeInTheDocument()

    expect(within(nav).queryByRole('button', { name: /Báo cáo/i })).not.toBeInTheDocument()
    fireEvent.click(within(nav).getByRole('button', { name: /Ngân sách năm/i }))
    expect(screen.getByRole('heading', { level: 1, name: 'Duyệt ngân sách năm' })).toBeInTheDocument()
    fireEvent.click(within(nav).getByRole('button', { name: 'Ngân sách trong năm' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Ngân sách trong năm' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Điều chỉnh', pressed: true })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Kỳ rà soát' }))
    expect(screen.getByRole('button', { name: 'Kỳ rà soát', pressed: true })).toBeInTheDocument()

    view.unmount()
  })

  it('sends removed tabs back to the overview without a renewals menu item', async () => {
    await renderDashboard('spending-approver', '/?tab=reports')
    expect(screen.getByRole('heading', { level: 1, name: 'Tổng quan duyệt chi' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Điều hướng dashboard' })
    expect(within(nav).queryByRole('button', { name: 'Gia hạn thuê bao' })).not.toBeInTheDocument()
  })

  it('does not restore a demo Request for a legacy fixture ID', async () => {
    await renderDashboard('spending-approver', '/?tab=request&id=req-101')
    expect(screen.getByRole('heading', { level: 1, name: 'Duyệt yêu cầu chi' })).toBeInTheDocument()
    expect(screen.getByText('Không có bản ghi phù hợp.')).toBeInTheDocument()
  })
})
