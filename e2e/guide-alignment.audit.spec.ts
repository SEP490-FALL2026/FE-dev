import { expect, login, test } from './support/fixtures'

test.use({ actionTimeout: 60000 })

test('Super Admin opens audit, KPI-2, and department substitute history', async ({ page }) => {
  await login(page, 'super-admin')
  await page.getByRole('button', { name: 'Giám sát quy trình', exact: true }).click()
  const picker = page.getByRole('button', { name: /Nội dung theo dõi/ })
  await picker.click()
  const auditTab = page.getByRole('button', { name: 'Nhật ký kiểm toán', exact: true })
  await expect(auditTab).toBeVisible({ timeout: 60000 })
  const [audit] = await Promise.all([
    page.waitForResponse((response) => response.url().includes('/audit-events?'), { timeout: 60000 }),
    auditTab.click()
  ])
  expect(audit.status()).toBe(200)
  const action = page.locator('select[name=action]')
  await expect(action).toBeEnabled()
  await action.selectOption('PROVISIONING_TASK.COMPLETED')
  const filtered = page.waitForResponse((response) => response.url().includes('action=PROVISIONING_TASK.COMPLETED'))
  await page.getByRole('button', { name: 'Áp dụng bộ lọc' }).click()
  expect((await filtered).status()).toBe(200)
  await picker.click()
  await page.getByRole('button', { name: 'Thời gian xử lý yêu cầu', exact: true }).click()
  const dates = page.locator('main input[type=date]')
  await dates.nth(0).fill('2026-12-01')
  await dates.nth(1).fill('2026-12-31')
  const timing = page.waitForResponse((response) => response.url().includes('/access-request-timing-summary?'))
  await page.getByRole('button', { name: 'Áp dụng bộ lọc' }).click()
  expect((await timing).status()).toBe(200)
  await expect(page.getByText('Số yêu cầu cấp xong được tính')).toBeVisible()
  const decisions = page.waitForResponse((response) => response.url().includes('/ghost-seat-decisions?'))
  const thresholds = page.waitForResponse((response) => response.url().includes('/ghost-seat-thresholds?'))
  await picker.click()
  await page.getByRole('button', { name: 'Suất không sử dụng', exact: true }).click()
  expect((await decisions).status()).toBe(200)
  expect((await thresholds).status()).toBe(200)
  await page.locator('main input[name=from]').fill('2026-12-01')
  await page.locator('main input[name=to]').fill('2026-12-31')
  const kpi = page.waitForResponse((response) => response.url().includes('/ghost-seat-kpi5?'))
  await page.getByRole('button', { name: 'Áp dụng bộ lọc' }).click()
  expect((await kpi).status()).toBe(200)
  await page.getByRole('button', { name: 'Phòng ban', exact: true }).click()
  const substitutes = page.waitForResponse((response) => response.url().includes('/department-it-substitutes?'))
  await page.getByRole('article').filter({ hasText: 'Kỹ thuật' }).first().getByRole('button').first().click()
  expect((await substitutes).status()).toBe(200)
})

test('Spending Approver opens live figures and sees shared pages without request creation', async ({ page }) => {
  await login(page, 'spending-approver')
  const figures = page.waitForResponse((response) => response.url().includes('/budget-review-figures?'))
  await page.goto('/dashboard/spending-approver?tab=in-year&id=section:figures')
  expect((await figures).status()).toBe(200)
  await page.getByRole('button', { name: 'Không gian cá nhân' }).click()
  await expect(page.getByRole('button', { name: 'Quyền sử dụng', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tạo yêu cầu', exact: true })).toHaveCount(0)
})

test('Finance opens vendor taxes and can navigate between personal request modes', async ({ page }) => {
  await login(page, 'finance')
  const vendors = page.waitForResponse((response) => response.url().includes('/vendors?'))
  await page.goto('/dashboard/finance?tab=saas-cost&catalogView=vendors')
  expect((await vendors).status()).toBe(200)
  const profile = page.waitForResponse((response) => response.url().endsWith('/tax-profile'))
  const vendor = page.getByRole('row').nth(1)
  await vendor.getByRole('button', { name: 'Xem chi tiết', exact: true }).click()
  expect((await profile).status()).toBe(200)
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await vendor.getByRole('button', { name: 'Ước tính thuế', exact: true }).click()
  const estimateDialog = page.getByRole('dialog')
  await estimateDialog.getByLabel('Số tiền trước thuế').fill('100000')
  const [estimate] = await Promise.all([
    page.waitForResponse((response) => response.url().includes('/tax-estimate?')),
    estimateDialog.getByRole('button', { name: 'Ước tính thuế', exact: true }).click()
  ])
  expect(estimate.status()).toBe(200)
  await estimateDialog.getByRole('button', { name: 'Đóng', exact: true }).click()
  await expect(estimateDialog).toBeHidden()
  await page.getByRole('button', { name: 'Không gian cá nhân' }).click()
  await page.locator('#dashboard-sidebar').getByRole('button', { name: 'Tạo yêu cầu', exact: true }).click()
  await page.getByRole('button', { name: 'Cấp quyền theo nhóm', exact: true }).click()
  expect(page.url()).toContain('workspace=personal')
  expect(page.url()).toContain('mode=group')
})

test('IT Admin opens vendor reconciliation, seat baseline, usage sources, and optimization', async ({ page }) => {
  await login(page, 'it-admin')
  const [discrepancies] = await Promise.all([
    page.waitForResponse((response) => response.url().includes('/vendor-account-discrepancies?'), { timeout: 60000 }),
    page.getByRole('button', { name: 'Sai lệch tài khoản nhà cung cấp', exact: true }).click()
  ])
  expect(discrepancies.status()).toBe(200)
  await expect(page.getByRole('heading', { name: 'Sai lệch tài khoản nhà cung cấp' })).toBeVisible()
  const [findings] = await Promise.all([
    page.waitForResponse((response) => response.url().includes('/usage-no-assignment-findings?')),
    page.getByRole('link', { name: 'Có hoạt động nhưng chưa được cấp suất', exact: true }).click()
  ])
  expect(findings.status()).toBe(200)
  await page
    .locator('#dashboard-sidebar button:not([aria-expanded])')
    .filter({ hasText: /^Danh mục phần mềm$/ })
    .click()
  const jira = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Jira', exact: true }) })
  await page.getByRole('textbox', { name: 'Tìm ứng dụng theo tên' }).fill('Jira')
  await jira.locator('summary').click()
  const [baseline] = await Promise.all([
    page.waitForResponse((response) => response.url().endsWith('/seat-baseline'), { timeout: 60000 }),
    jira.getByRole('button', { name: 'Thiết lập Standard', exact: true }).click()
  ])
  expect(baseline.status()).toBe(200)
  await expect(page.getByRole('heading', { name: 'Số suất ban đầu' })).toBeVisible()
  await page.locator('#dashboard-sidebar').getByRole('button', { name: 'Theo dõi sử dụng', exact: true }).click()
  const [identities] = await Promise.all([
    page.waitForResponse((response) => response.url().includes('/usage-unmatched-identities?'), { timeout: 60000 }),
    page.getByRole('button', { name: 'Đối chiếu tài khoản sử dụng' }).click()
  ])
  expect(identities.status()).toBe(200)
  await page.locator('main').getByRole('button', { name: 'Quay lại', exact: true }).click()
  await page
    .locator('main')
    .getByRole('button', { name: /Lịch sử nhập/ })
    .click()
  const [sources] = await Promise.all([
    page.waitForResponse((response) => response.url().includes('/usage-sources?'), { timeout: 60000 }),
    page.getByRole('button', { name: 'Nguồn báo cáo sử dụng' }).click()
  ])
  expect(sources.status()).toBe(200)
  await page.getByRole('button', { name: 'Thêm nguồn báo cáo' }).click()
  const addSource = page.getByRole('dialog')
  await expect(addSource).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(addSource).toBeHidden()
  const [summary] = await Promise.all([
    page.waitForResponse((response) => response.url().endsWith('/ghost-seat-optimization-summary'), { timeout: 60000 }),
    page.locator('#dashboard-sidebar').getByRole('button', { name: 'Tối ưu bản quyền', exact: true }).click()
  ])
  expect(summary.status()).toBe(200)
  const [seats] = await Promise.all([
    page.waitForResponse((response) => response.url().includes('/ghost-seat-seat-states?')),
    page.getByText('Trạng thái sử dụng suất', { exact: true }).click()
  ])
  expect(seats.status()).toBe(200)
})

test('IT Admin loads the dictionary and looks up a domain without writing', async ({ page }) => {
  await login(page, 'it-admin')
  await page
    .locator('#dashboard-sidebar button:not([aria-expanded])')
    .filter({ hasText: /^Danh mục phần mềm$/ })
    .click()
  const [groups, proposals] = await Promise.all([
    page.waitForResponse((response) => response.url().includes('/vendor-dictionary/groups?')),
    page.waitForResponse((response) => response.url().includes('/vendor-dictionary/proposals?')),
    page.getByRole('button', { name: 'Từ điển nhà cung cấp', exact: true }).click()
  ])
  expect(groups.status()).toBe(200)
  expect(proposals.status()).toBe(200)
  await page.getByPlaceholder('Nhập tên miền hoặc mô tả').fill('github.com')
  const [lookup] = await Promise.all([
    page.waitForResponse((response) => response.url().endsWith('/vendor-dictionary/normalizations')),
    page.getByRole('button', { name: 'Nhận diện', exact: true }).click()
  ])
  expect(lookup.status()).toBe(200)
})

test('Manager sees department budget cycle history', async ({ page }) => {
  await login(page, 'manager')
  const [response] = await Promise.all([
    page.waitForResponse((res) => /\/departments\/[^/]+\/budget-cycles\?/.test(res.url()), { timeout: 60000 }),
    page.getByRole('button', { name: 'Ngân sách năm', exact: true }).click()
  ])
  expect(response.status()).toBe(200)
  await expect(page.getByRole('heading', { name: 'Các kỳ ngân sách của phòng' })).toBeVisible()
})

test('Employee can read a software issue conversation', async ({ page }) => {
  await login(page, 'employee')
  await page.getByRole('button', { name: 'Báo lỗi phần mềm', exact: true }).click()
  const [entries] = await Promise.all([
    page.waitForResponse((res) => /\/saas-issues\/[^/]+\/entries\?/.test(res.url()), { timeout: 60000 }),
    page.locator('main').getByRole('button', { name: 'Mở chi tiết', exact: true }).first().click()
  ])
  expect(entries.status()).toBe(200)
  await expect(page.getByRole('heading', { name: 'Trao đổi về phiếu báo lỗi' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Tệp bằng chứng của IT' })).toHaveCount(1)
})
