import { expect, login, noteVisibleProblems, openTab, settle, test } from './support/fixtures'

test('trưởng phòng mở tổng quan và danh sách nhân sự', async ({ page, report }) => {
  await login(page, 'manager')
  await settle(page)
  await noteVisibleProblems(page, report, 'Dashboard trưởng phòng')
  await expect(page.locator('main').getByRole('heading').first()).toBeVisible()
  await openTab(page, 'Nhân sự phòng ban')
  await expect(page.getByRole('row').nth(1)).toBeVisible()
})

test('trưởng phòng lọc mức phân tích trong hàng duyệt nhu cầu', async ({ page }) => {
  await login(page, 'manager')
  await openTab(page, 'Duyệt nhu cầu')
  await page.getByRole('button', { name: 'Phân tích', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const [response] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/decision-analyses?') && res.url().includes('level=ASK_MORE')),
    dialog.locator('select').selectOption('ASK_MORE')
  ])
  expect(response.status()).toBe(200)
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click()
  await expect(dialog).toBeHidden()
})
