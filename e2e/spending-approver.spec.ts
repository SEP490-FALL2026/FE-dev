import { expect, login, openTab, test } from './support/fixtures'

test('người duyệt chi lọc yêu cầu trên trang, xóa bộ lọc và xem lại hàng chờ', async ({ page }) => {
  await login(page, 'spending-approver')
  await openTab(page, 'Hàng chờ duyệt chi')
  const main = page.locator('main')
  const rows = main.getByRole('row').getByRole('button', { name: 'Xem chi tiết' })
  await expect(rows.first()).toBeVisible()
  const count = await rows.count()
  const search = main.locator('input[type=search],input[type=text]').first()
  await search.fill('qa-no-such-request-270101')
  await expect(rows).toHaveCount(0)
  await search.clear()
  await expect(rows).toHaveCount(count)
})

for (const batch of [true, false]) {
  test(`người duyệt chi mở ${batch ? 'đợt đề nghị' : 'yêu cầu một bước'} rồi về hàng chờ`, async ({ page }) => {
    await login(page, 'spending-approver')
    await openTab(page, 'Hàng chờ duyệt chi')
    const rows = page.locator('main tbody tr')
    const row = batch ? rows.filter({ hasNotText: 'Một bước' }) : rows.filter({ hasText: 'Một bước' })
    await row.first().getByRole('button', { name: 'Xem chi tiết' }).click()
    await expect(page).toHaveURL(batch ? /tab=batch/ : /tab=request/)
    await page.getByRole('button', { name: batch ? 'Về danh sách yêu cầu' : 'Về hàng chờ duyệt chi' }).click()
    await expect(page).toHaveURL(/tab=queue/)
    await expect(rows.first()).toBeVisible()
  })
}
