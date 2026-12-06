import { fireEvent, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest'
import { employeeProfile } from '../../../../../../test/fixtures/employee-api'
import type { TaskAction } from '../task-actions'
import { openAction, server, task, taskId, uploads, writes } from './provisioning-action-dialog.test-utils'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  server.resetHandlers()
  writes.length = 0
  uploads.length = 0
})
afterAll(() => server.close())

it.each([
  { action: 'claim', endpoint: 'claim', body: null },
  { action: 'retry', endpoint: 'retry', body: null },
  { action: 'handOff', endpoint: 'hand-off', body: {} },
  { action: 'cancel', endpoint: 'cancel', body: null },
  { action: 'failure', endpoint: 'report-failure', body: { reason: 'Vendor unavailable' } },
  { action: 'closeFailed', endpoint: 'close-failed', body: { reason: 'Vendor unavailable' } }
] as const)(
  '$action submits the documented endpoint and body without uploading evidence',
  async ({ action, endpoint, body }) => {
    const onClose = await openAction(
      action,
      action === 'claim' ? { status: 'QUEUED' } : action === 'failure' ? {} : { status: 'FAILED' }
    )
    if (action === 'failure' || action === 'closeFailed') {
      const reason = screen.getByRole('textbox', { name: 'Reason' })
      expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
      fireEvent.change(reason, { target: { value: '   ' } })
      expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
      fireEvent.change(reason, { target: { value: '  Vendor unavailable  ' } })
    }
    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(writes).toEqual([{ path: `/api/v1/provisioning-tasks/${taskId}/${endpoint}`, body }])
    expect(uploads).toEqual([])
    expect(screen.queryByLabelText('Evidence files')).not.toBeInTheDocument()
  }
)

it.each(['claim', 'retry', 'handOff', 'cancel', 'failure', 'closeFailed'] as const)(
  '%s refuses submission when the fresh task no longer assigns this IT Admin',
  async (action) => {
    await openAction(action, { actingItAdmins: [] })
    if (action === 'failure' || action === 'closeFailed')
      fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: 'Reason entered' } })
    expect(
      await screen.findByText(
        'You can view this task. Only its assigned IT Admin or appointed substitute can perform it.'
      )
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
    fireEvent.submit(screen.getByRole('button', { name: 'Confirm' }).closest('form')!)
    expect(writes).toEqual([])
  }
)

it('claim requires the IT Admin role even for an assigned employee', async () => {
  server.use(http.get('*/api/v1/me', () => HttpResponse.json({ data: employeeProfile })))
  await openAction('claim')
  expect(
    await screen.findByText(
      'You can view this task. Only its assigned IT Admin or appointed substitute can perform it.'
    )
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  fireEvent.submit(screen.getByRole('button', { name: 'Confirm' }).closest('form')!)
  expect(writes).toEqual([])
})

it.each(['failure', 'closeFailed'] as const)(
  '%s preserves the reason after a server rejection and allows a deliberate retry',
  async (action) => {
    const endpoint = action === 'failure' ? 'report-failure' : 'close-failed'
    const attempts: unknown[] = []
    server.use(
      http.post(`*/api/v1/provisioning-tasks/:id/${endpoint}`, async ({ request }) => {
        attempts.push(await request.json())
        return HttpResponse.json({ error: { code: 'PROVISIONING_TASK.REASON_REQUIRED' } }, { status: 422 })
      })
    )
    const onClose = await openAction(action)
    const reason = screen.getByRole('textbox', { name: 'Reason' })
    fireEvent.change(reason, { target: { value: 'Vendor outage investigated' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(attempts).toHaveLength(1))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
    expect(reason).toHaveValue('Vendor outage investigated')
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() =>
      expect(attempts).toEqual([{ reason: 'Vendor outage investigated' }, { reason: 'Vendor outage investigated' }])
    )
  }
)

it('retry locks repeated submit events and dismissal while the write is pending', async () => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  let count = 0
  server.use(
    http.post('*/api/v1/provisioning-tasks/:id/retry', async () => {
      count++
      await pending
      return HttpResponse.json({ data: { task } })
    })
  )
  const onClose = await openAction('retry', { status: 'FAILED' })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
  const form = screen.getByRole('button', { name: 'Confirm' }).closest('form')!
  fireEvent.submit(form)
  fireEvent.submit(form)
  await waitFor(() => expect(count).toBe(1))
  expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  expect(onClose).not.toHaveBeenCalled()
  release()
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(count).toBe(1)
})

it.each(['Close', 'Cancel'])('%s dismisses the action dialog without a write', async (button) => {
  const onClose = await openAction('claim' satisfies TaskAction)
  fireEvent.click(screen.getByRole('button', { name: button }))
  expect(onClose).toHaveBeenCalledOnce()
  expect(writes).toEqual([])
})
