import { expect, login, openTab, test } from './support/fixtures'

for (const departure of [true, false]) {
  const action = departure ? 'Ghi nhận nghỉ việc' : 'Ghi nhận điều chuyển'
  const path = departure ? '/offboarding-cases/preview' : '/department-transfers/preview'
  test(`Super Admin xem trước tác động và hủy biểu mẫu ${action}`, async ({ page }) => {
    await login(page, 'super-admin')
    await openTab(page, 'Nhân sự')
    // The ENG demo employee has a department and no pending transfer.
    const row = page.getByRole('row').filter({ hasText: 'NV-ENG2' })
    await row.getByRole('button', { name: 'Xem chi tiết' }).click()
    await page.getByRole('button', { name: action, exact: true }).click()
    await page.locator('[name=groundsNote]').fill('QA kiểm tra tác động trên dữ liệu mẫu')
    if (departure) {
      await page.getByLabel('Chặn quyền truy cập ngay', { exact: true }).check()
    } else {
      await page.getByRole('combobox', { name: 'Phòng ban đích' }).click()
      await page.getByRole('option', { name: /Phòng Thiết kế/ }).click()
      const future = new Date(Date.now() + 7 * 86400000)
      await page.locator('[name=effectiveOn]').fill(future.toISOString().slice(0, 10))
    }
    const [preview] = await Promise.all([
      page.waitForResponse((res) => res.url().endsWith(path) && res.request().method() === 'POST'),
      page.getByRole('button', { name: 'Xem trước tác động', exact: true }).click()
    ])
    expect(preview.status()).toBe(200)
    await expect(page.getByText('Dự kiến tác động', { exact: true })).toBeVisible()
    const confirm = page.getByRole('button', { name: 'Xác nhận và lưu', exact: true })
    await expect(confirm).toBeVisible()
    await page.getByRole('button', { name: 'Hủy', exact: true }).last().click()
    await expect(confirm).toBeHidden()
  })
}

test('IT Admin xem thu hồi nghỉ việc và điều chuyển', async ({ page }) => {
  await login(page, 'it-admin')
  for (const label of ['Thu hồi khi nghỉ việc', 'Điều chuyển phòng ban']) {
    await openTab(page, label)
    const title = label === 'Thu hồi khi nghỉ việc' ? 'Hồ sơ nghỉ việc' : label
    await expect(page.getByRole('heading', { name: title }).first()).toBeVisible()
  }
})
