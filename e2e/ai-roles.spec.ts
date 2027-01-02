import { expect, login, openTab, test } from './support/fixtures'

test('Super Admin đọc tham số hỗ trợ duyệt AI trong đúng nhóm', async ({ page }) => {
  await login(page, 'super-admin')
  await openTab(page, 'Tham số vận hành')
  await page.getByRole('tab', { name: /Trợ lý AI/ }).click()
  for (const label of ['Công tắc tổng của các tính năng AI', 'Hỗ trợ duyệt bằng AI', 'Đọc hóa đơn bằng AI']) {
    await expect(page.getByRole('switch', { name: label })).toBeVisible()
  }
})

for (const role of ['manager', 'spending-approver'] as const) {
  test(`${role} đọc hàng phân tích và chạy đánh giá một hồ sơ`, async ({ page }) => {
    const manager = role === 'manager'
    await login(page, role)
    await openTab(page, manager ? 'Duyệt nhu cầu' : 'Hàng chờ duyệt chi')
    const [queue] = await Promise.all([
      page.waitForResponse((response) => response.url().includes('/decision-analyses?')),
      page.getByRole('button', { name: 'Phân tích', exact: true }).click()
    ])
    expect(queue.status()).toBe(200)
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const run = dialog.getByRole('button', { name: manager ? 'Chạy đánh giá' : 'Tạo đánh giá', exact: true }).first()
    const [result] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/decision-analysis')),
      run.click()
    ])
    expect(result.status()).toBe(200)
    await expect(dialog.getByRole('button', { name: /Ẩn đánh giá/ }).first()).toBeVisible()
  })
}

test('Finance mở đối chiếu hóa đơn và xem dữ liệu từ chứng từ', async ({ page }) => {
  await login(page, 'finance')
  await openTab(page, 'Chi tiêu và hóa đơn')
  await openTab(page, 'Hóa đơn mua phần mềm')
  const [response] = await Promise.all([
    page.waitForResponse((res) => new URL(res.url()).pathname.endsWith('/reconciliation')),
    page.getByRole('row').getByRole('button', { name: 'Xem chi tiết' }).first().click()
  ])
  expect(response.status()).toBe(200)
  await expect(page.getByText('Phiếu đối chiếu hóa đơn', { exact: true })).toBeVisible()
  const { data } = (await response.json()) as { data: { reconciliation: { rows: { file: unknown }[] } } }
  const sheet = page.getByRole('region', { name: 'Phiếu đối chiếu hóa đơn' })
  await expect(sheet.getByRole('columnheader', { name: 'IT nhập' })).toBeVisible()
  if (data.reconciliation.rows.some((row) => row.file != null)) {
    await expect(sheet.getByRole('columnheader', { name: 'Tệp ghi' })).toBeVisible()
  } else {
    await expect(sheet.getByText('Phiếu đối chiếu chưa có số liệu đã xác minh từ tệp hóa đơn.')).toBeVisible()
  }
})
