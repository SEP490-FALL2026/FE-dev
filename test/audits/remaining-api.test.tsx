import { fireEvent, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, it, vi } from 'vitest'
import { server, id, ok, get, list, noop, mount, button, input } from './remaining-fixtures'

import { CatalogSeatPreview } from '~/features/dashboard/it-admin/dept-catalog/components/catalog-seat-preview'
import { DirectoryAvatar } from '~/features/dashboard/super-admin/personnel/components/directory-avatar'
import { AuditEvidence } from '~/features/dashboard/super-admin/operations/components/audit-evidence'
import { StockHolders } from '~/features/dashboard/it-admin/shared-stock/stock-holders'
import { taskActions } from '~/features/dashboard/it-admin/provisioning/task-actions'
import { task } from '~/features/dashboard/it-admin/provisioning/components/provisioning-action-dialog.test-utils'
import { ContractActionDialog } from '~/features/dashboard/it-admin/purchases/components/contract-actions'
import { VendorEntryDialog } from '~/features/dashboard/it-admin/dept-catalog/components/vendor-entry-dialog'

it('requires an authorized operator and the current HAND_OFF decision', () => {
  const failed: typeof task = { ...task, status: 'FAILED', channel: 'CONNECTOR', availableDecisions: ['HAND_OFF'] }
  const actor = task.actingItAdmins[0].id
  expect(taskActions(failed, actor)).toEqual(['handOff'])
  expect(taskActions(failed, 'other')).toEqual([])
  expect(taskActions({ ...failed, availableDecisions: [] }, actor)).toEqual([])
  expect(taskActions(failed, actor, true)).toEqual(['cancel'])
})
it.each(['valid', 'expired', 'denied'])('opens only requested and unexpired task evidence (%s)', async (mode) => {
  const open = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
  const path = 'provisioning-tasks/' + id + '/evidence-files'
  const reads = vi.fn()
  server.use(
    http.get('*/api/v1/' + path, () => {
      reads()
      return ok({ items: [{ id: 'file', fileName: 'qa.pdf', attachedAt: '2027-01-01T00:00:00Z' }] })
    }),
    http.post('*/api/v1/' + path + '/file/links', () =>
      mode === 'denied'
        ? HttpResponse.json({ error: { code: 'AUTHORIZATION.FORBIDDEN' } }, { status: 403 })
        : ok({
            url: 'https://storage.example.test/qa',
            expiresAt: mode === 'valid' ? '2099-01-01T00:00:00Z' : '2020-01-01T00:00:00Z'
          })
    )
  )
  mount(<AuditEvidence resourceType='PROVISIONING_TASK' ownerId={id} />)
  expect(reads).not.toHaveBeenCalled()
  fireEvent.click(button('Tệp bằng chứng'))
  fireEvent.click(await screen.findByRole('button', { name: 'Tải tệp' }))
  if (mode === 'valid') await waitFor(() => expect(open).toHaveBeenCalledTimes(1))
  else {
    await screen.findByRole('alert')
    expect(open).not.toHaveBeenCalled()
  }
})
it('marks only an IT holder with a reason and removes the flag', async () => {
  const writes = vi.fn()
  let marked = false
  const plan = { applicationName: 'QA', planName: 'Test' }
  server.use(
    http.get('*/api/v1/license-assignments', () =>
      ok({
        items: ['it', 'other'].map((employeeId) => ({
          employeeId,
          id: employeeId,
          employee: { fullName: employeeId },
          kind: 'PERSONAL',
          isMachineAccount: marked && employeeId === 'it',
          plan
        })),
        pagination: { totalItems: 2 }
      })
    ),
    http.post('*/api/v1/license-assignments/it/machine-account', async ({ request }) => {
      const body = (await request.json()) as { isMachineAccount: boolean }
      marked = body.isMachineAccount
      writes(body)
      return ok({})
    })
  )
  mount(<StockHolders />)
  fireEvent.click(await screen.findByRole('button', { name: 'Đánh dấu tài khoản máy' }))
  expect(button('Xác nhận đánh dấu')).toBeDisabled()
  input(screen.getByRole('textbox'), ' QA ')
  fireEvent.click(button('Xác nhận đánh dấu'))
  await waitFor(() => expect(writes).toHaveBeenCalledWith({ isMachineAccount: true, note: 'QA' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Bỏ đánh dấu tài khoản máy' }))
  fireEvent.click(button('Xác nhận bỏ đánh dấu'))
  await waitFor(() => expect(writes).toHaveBeenLastCalledWith({ isMachineAccount: false }))
})
const linked = { subscriptionId: 'old', applicationName: 'QA', planName: 'Gói cũ' }
const contract = {
  id,
  name: 'HĐ QA',
  vendor: { id: 'vendor' },
  subscriptionCount: 1,
  subscriptions: [linked],
  note: null,
  number: null,
  effectiveTo: null
} as React.ComponentProps<typeof ContractActionDialog>['contract']
it('links an eligible subscription, excluding the existing one and another vendor', async () => {
  const write = vi.fn()
  server.use(
    list(
      'subscriptions',
      ['old', 'new', 'other'].map((key) => ({
        id: key,
        applicationName: key,
        planName: 'QA',
        vendor: { id: key === 'other' ? 'other' : 'vendor' }
      }))
    ),
    http.post('*/api/v1/contracts/' + id + '/subscriptions', async ({ request }) => {
      write(await request.json())
      return ok({})
    })
  )
  mount(<ContractActionDialog contract={contract} action='link' onClose={noop} />)
  expect(button('Gắn thuê bao')).toBeDisabled()
  fireEvent.click(await screen.findByRole('radio', { name: /new/ }))
  expect(screen.getAllByRole('radio')).toHaveLength(1)
  fireEvent.click(button('Gắn thuê bao'))
  await waitFor(() => expect(write).toHaveBeenCalledWith({ subscriptionId: 'new' }))
})
it('removes only the selected contract link', async () => {
  const write = vi.fn()
  server.use(
    http.delete('*/api/v1/contracts/' + id + '/subscriptions/old', () => {
      write()
      return ok({})
    })
  )
  mount(<ContractActionDialog contract={contract} action={contract.subscriptions[0]} onClose={noop} />)
  fireEvent.click(button('Gỡ thuê bao'))
  await waitFor(() => expect(write).toHaveBeenCalledTimes(1))
})
it('preserves the contract draft on a conflict and submits only changed fields', async () => {
  const close = vi.fn(),
    write = vi.fn()
  server.use(
    http.patch('*/api/v1/contracts/' + id, async ({ request }) => {
      write(await request.json())
      return HttpResponse.json({ error: { code: 'CONTRACT.CONFLICT' } }, { status: 409 })
    })
  )
  mount(<ContractActionDialog contract={contract} action='edit' onClose={close} />)
  input(screen.getByDisplayValue('HĐ QA'), 'HĐ mới')
  input(screen.getByLabelText(/Lý do sửa/), 'QA')
  fireEvent.click(button('Sửa hợp đồng'))
  await waitFor(() => expect(write).toHaveBeenCalledWith({ name: 'HĐ mới', reason: 'QA' }))
  await waitFor(() => expect(button('Sửa hợp đồng')).toBeEnabled())
  expect(close).not.toHaveBeenCalled()
  expect(screen.getByDisplayValue('HĐ mới')).toBeVisible()
})
it('preserves group edits when the dictionary write fails', async () => {
  const write = vi.fn(),
    close = vi.fn()
  server.use(
    http.patch('*/api/v1/vendor-dictionary/groups/' + id, async ({ request }) => {
      write(await request.json())
      return HttpResponse.json({ error: { code: 'CONFLICT' } }, { status: 409 })
    })
  )
  mount(
    <VendorEntryDialog
      entry={{
        kind: 'group',
        group: {
          id,
          name: 'QA',
          brandDomains: [],
          serviceLines: [],
          createdAt: '2027-01-01T00:00:00Z',
          updatedAt: '2027-01-01T00:00:00Z'
        }
      }}
      onClose={close}
    />
  )
  input(screen.getByDisplayValue('QA'), 'QA 2')
  input(screen.getAllByRole('textbox')[1], ' qa.example.test ')
  fireEvent.click(button('Lưu'))
  await waitFor(() => expect(write).toHaveBeenCalledWith({ name: 'QA 2', brandDomains: ['qa.example.test'] }))
  await waitFor(() => expect(button('Lưu')).toBeEnabled())
  expect(close).not.toHaveBeenCalled()
  expect(screen.getByDisplayValue('QA 2')).toBeVisible()
})

it('requires a fresh CSV preview even when the expired file has valid rows', async () => {
  const path = 'seat-baseline-imports/' + id
  server.use(
    get(path, {
      id,
      status: 'PREVIEW',
      expiresAt: '2020-01-01T00:00:00Z',
      fileName: 'qa.csv',
      summary: { valid: 1, errors: 0, totalRows: 1 }
    }),
    list(path + '/rows', [{ lineNumber: 2, cells: { employee_code: 'QA' }, outcome: 'VALID', errors: [] }])
  )
  const reset = vi.fn()
  mount(<CatalogSeatPreview id={id} closed={false} onReset={reset} />)
  await screen.findByText('Mã nhân viên')
  expect(screen.queryByRole('button', { name: 'Nhập các dòng hợp lệ' })).toBeNull()
  fireEvent.click(button('Nhập tệp khác'))
  expect(reset).toHaveBeenCalledTimes(1)
})
it('hides expired and broken avatars and displays a renewed link', () => {
  const { container, rerender } = mount(
    <DirectoryAvatar url='https://example.test/old' expiresAt='2020-01-01T00:00:00Z' />
  )
  expect(container.querySelector('img')).toBeNull()
  rerender(<DirectoryAvatar url='https://example.test/new' expiresAt='2099-01-01T00:00:00Z' />)
  const image = container.querySelector('img')!
  expect(image).toHaveAttribute('referrerpolicy', 'no-referrer')
  fireEvent.error(image)
  expect(container.querySelector('img')).toBeNull()
})
