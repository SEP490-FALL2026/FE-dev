import { fireEvent, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest'
import {
  attachProof,
  choose,
  documentId,
  openAction,
  revocation,
  server,
  subscriptionId,
  task,
  taskId,
  uploads,
  writes
} from './provisioning-action-dialog.test-utils'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  server.resetHandlers()
  writes.length = 0
  uploads.length = 0
})
afterAll(() => server.close())

it.each([
  {
    action: 'complete',
    endpoint: 'complete',
    purpose: 'PROVISIONING_EVIDENCE',
    body: { evidence: '', evidenceDocumentIds: [documentId] }
  },
  {
    action: 'revocation',
    endpoint: 'revocation-completion',
    purpose: 'PROVISIONING_EVIDENCE',
    body: { completion: 'ACCOUNT_REMOVED', evidence: '', evidenceDocumentIds: [documentId] }
  },
  {
    action: 'accessCut',
    endpoint: 'access-cut',
    purpose: 'ACCESS_CUT_EVIDENCE',
    body: { accessCutOn: '2026-12-05', evidence: '', evidenceDocumentIds: [documentId] }
  }
] as const)(
  '$action requires a ready file of purpose $purpose and submits empty optional notes',
  async ({ action, endpoint, purpose, body }) => {
    const onClose = await openAction(action, action === 'complete' ? {} : { kind: 'REVOKE', revocation })
    if (action === 'accessCut')
      fireEvent.change(screen.getByRole('textbox', { name: 'Access cut date' }), { target: { value: '2026-12-05' } })
    const note = screen.getByRole('textbox', { name: 'Notes (optional)' })
    expect(note).not.toBeRequired()
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
    fireEvent.change(note, { target: { value: 'A text note cannot replace proof' } })
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
    fireEvent.submit(screen.getByRole('button', { name: 'Confirm' }).closest('form')!)
    expect(writes).toEqual([])
    fireEvent.change(note, { target: { value: '   ' } })
    await attachProof()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(uploads).toEqual([{ fileName: 'proof.webp', contentType: 'image/webp', sizeBytes: 14, purpose }])
    expect(writes).toEqual([{ path: `/api/v1/provisioning-tasks/${taskId}/${endpoint}`, body }])
  }
)

it('complete remains blocked until documentComplete confirms PENDING_ATTACH', async () => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  server.use(
    http.post('*/api/v1/documents/:id/complete', async () => {
      await pending
      return HttpResponse.json({ data: { document: { id: documentId, status: 'PENDING_ATTACH' } } })
    })
  )
  await openAction('complete')
  fireEvent.change(screen.getByLabelText('Evidence files'), {
    target: { files: [new File(['proof'], 'proof.pdf', { type: 'application/pdf' })] }
  })
  await screen.findByText('proof.pdf · Uploading')
  fireEvent.submit(screen.getByRole('dialog').querySelector('form')!)
  expect(writes).toEqual([])
  release()
  await screen.findByText('proof.pdf · Ready')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
})

it.each(['complete', 'revocation', 'accessCut'] as const)(
  '%s rejects invalid evidence selections before any API upload',
  async (action) => {
    await openAction(action)
    const input = screen.getByLabelText('Evidence files')
    const invalidSelections = [
      [new File(['text'], 'proof.txt', { type: 'text/plain' })],
      [new File([], 'empty.pdf', { type: 'application/pdf' })],
      [new File(['x'], 'wrong.pdf', { type: 'image/png' })],
      [1, 2, 3, 4].map((n) => new File(['x'], `proof${n}.pdf`, { type: 'application/pdf' }))
    ]
    for (const files of invalidSelections) {
      fireEvent.change(input, { target: { files } })
      expect(input).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
      fireEvent.click(screen.getByRole('button', { name: 'Clear selection error' }))
    }
    expect(uploads).toEqual([])
    expect(writes).toEqual([])
  }
)

it('complete preserves notes and files after invalid-file rejection and blocks resubmitting the rejected set', async () => {
  let count = 0
  server.use(
    http.post('*/api/v1/provisioning-tasks/:id/complete', () => {
      count++
      return HttpResponse.json(
        { error: { code: 'PROVISIONING_TASK.EVIDENCE_FILE_INVALID', details: { problem: 'PURPOSE_MISMATCH' } } },
        { status: 422 }
      )
    }),
    http.get('*/api/v1/documents/:id', () =>
      HttpResponse.json({
        data: { document: { id: documentId, purpose: 'ACCESS_CUT_EVIDENCE', status: 'PENDING_ATTACH' } }
      })
    )
  )
  const onClose = await openAction('complete')
  fireEvent.change(screen.getByRole('textbox', { name: 'Notes (optional)' }), {
    target: { value: 'Preserve the investigation' }
  })
  await attachProof()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await screen.findByText('The file is not evidence for this step. Upload it again.')
  await screen.findByText(/proof.webp · Upload failed/)
  expect(screen.getByRole('textbox', { name: 'Notes (optional)' })).toHaveValue('Preserve the investigation')
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  expect(onClose).not.toHaveBeenCalled()
  fireEvent.submit(screen.getByRole('dialog').querySelector('form')!)
  expect(count).toBe(1)
  fireEvent.click(screen.getByRole('button', { name: 'Remove proof.webp' }))
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  await attachProof()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
})

it.each(['empty success', 'server error'] as const)(
  'complete stops repeated writes after an uncertain %s and rereads task and attached evidence',
  async (outcome) => {
    let writesCount = 0
    let evidenceReads = 0
    let cardReads = 0
    const onClose = await openAction('complete')
    server.use(
      http.post('*/api/v1/provisioning-tasks/:id/complete', () => {
        writesCount++
        return outcome === 'empty success'
          ? HttpResponse.json({ data: null })
          : HttpResponse.json({ error: { code: 'SERVICE_UNAVAILABLE' } }, { status: 503 })
      }),
      http.get('*/api/v1/provisioning-tasks/:id', () => {
        cardReads++
        return HttpResponse.json({ data: { task } })
      }),
      http.get('*/api/v1/provisioning-tasks/:id/evidence-files', () => {
        evidenceReads++
        return HttpResponse.json({ data: { items: [] } })
      })
    )
    await attachProof()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await screen.findByText(
      'The result is unknown. Close this form and review the task and attached files before taking another action.'
    )
    await waitFor(() => expect(evidenceReads).toBeGreaterThan(0))
    expect(cardReads).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.submit(screen.getByRole('dialog').querySelector('form')!)
    expect(writesCount).toBe(1)
  }
)

it('K2 ALREADY_GONE still requires proof while its note and departure evidence remain optional', async () => {
  const onClose = await openAction('revocation', { kind: 'REVOKE', revocation })
  await choose('Revocation result', 'Already gone')
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  for (const note of screen.getAllByRole('textbox', { name: 'Notes (optional)' })) expect(note).not.toBeRequired()
  await attachProof()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(writes[0]).toEqual({
    path: `/api/v1/provisioning-tasks/${taskId}/revocation-completion`,
    body: { completion: 'ALREADY_GONE', note: '', evidence: '', evidenceDocumentIds: [documentId] }
  })
})

it.each(['RETURN_TO_STORE', 'WITHDRAW'] as const)(
  'K4 revocation submits %s and requires a reason only for withdrawal',
  async (disposition) => {
    const onClose = await openAction('revocation', { kind: 'REVOKE', plan: { ...task.plan!, provisioningType: 'K4' } })
    await attachProof()
    if (disposition === 'WITHDRAW') {
      await choose('Key handling', 'Withdraw key from stock')
      expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
      fireEvent.change(screen.getByRole('textbox', { name: 'Withdrawal reason' }), {
        target: { value: '  Vendor revoked this key  ' }
      })
    }
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(writes[0]?.body).toEqual({
      completion: 'KEY_DEACTIVATED',
      evidence: '',
      evidenceDocumentIds: [documentId],
      keyDisposition: disposition,
      ...(disposition === 'WITHDRAW' ? { withdrawalReason: 'Vendor revoked this key' } : {})
    })
  }
)

it('K5 revocation submits OFF_SYSTEM_REVOKED with proof and no note', async () => {
  const onClose = await openAction('revocation', { kind: 'REVOKE', plan: { ...task.plan!, provisioningType: 'K5' } })
  await attachProof()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(writes[0]?.body).toEqual({ completion: 'OFF_SYSTEM_REVOKED', evidence: '', evidenceDocumentIds: [documentId] })
})

it('K4 completion requires a free key from the task subscription and includes only the selected key', async () => {
  server.use(
    http.get('*/api/v1/license-keys', () =>
      HttpResponse.json({
        data: {
          items: [
            { id: 'key-good', subscriptionId, masked: 'GOOD-****', status: 'IN_STORE', withdrawnAt: null },
            { id: 'key-other', subscriptionId: 'other', masked: 'OTHER-****', status: 'IN_STORE', withdrawnAt: null },
            { id: 'key-used', subscriptionId, masked: 'USED-****', status: 'IN_USE', withdrawnAt: null }
          ],
          pagination: { totalItems: 3 }
        }
      })
    )
  )
  const onClose = await openAction('complete', { plan: { ...task.plan!, provisioningType: 'K4' } })
  await attachProof()
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  fireEvent.click(screen.getByRole('combobox', { name: 'Available license key' }))
  expect(screen.queryByRole('option', { name: 'OTHER-****' })).not.toBeInTheDocument()
  expect(screen.queryByRole('option', { name: 'USED-****' })).not.toBeInTheDocument()
  fireEvent.click(await screen.findByRole('option', { name: 'GOOD-****' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(writes[0]?.body).toEqual({ evidence: '', evidenceDocumentIds: [documentId], licenseKeyId: 'key-good' })
})

it.each([
  { action: 'complete', accessState: 'UNTIL_PAID_END' },
  { action: 'revocation', accessState: 'UNTIL_PAID_END' },
  { action: 'revocation', accessState: 'CUT' }
] as const)(
  'K1 $action with $accessState requires every ordered checklist timestamp in addition to proof',
  async ({ action, accessState }) => {
    const grant = action === 'complete'
    const codes = grant
      ? (['COMPANY_EMAIL_REGISTERED', 'NO_PERSONAL_DEVICE_MFA'] as const)
      : (['RENEWAL_DISABLED', 'EVIDENCE_RECORDED'] as const)
    const onClose = await openAction(action, {
      kind: grant ? 'GRANT' : 'REVOKE',
      plan: { ...task.plan!, provisioningType: 'K1' },
      k1Checklist: {
        variant: grant ? 'GRANT' : 'STILL_EMPLOYED',
        items: codes.map((code, i) => ({ code, label: code, order: i + 1, doneAt: null }))
      }
    })
    await attachProof()
    if (!grant)
      fireEvent.change(screen.getByRole('textbox', { name: 'Paid through' }), { target: { value: '2026-12-31' } })
    if (accessState === 'CUT') {
      await choose('Access after cancellation', 'Access cut')
      fireEvent.change(screen.getByRole('textbox', { name: 'Access cut date' }), { target: { value: '2026-12-05' } })
      for (const note of screen.getAllByRole('textbox', { name: 'Notes (optional)' })) expect(note).not.toBeRequired()
    }
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
    for (const checkbox of screen.getAllByRole('checkbox')) fireEvent.click(checkbox)
    const times = Array.from(screen.getByRole('dialog').querySelectorAll('input[type="datetime-local"]'))
    fireEvent.change(times[0], { target: { value: '2026-12-05T10:02' } })
    fireEvent.change(times[1], { target: { value: '2026-12-05T10:01' } })
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
    fireEvent.change(times[0], { target: { value: '2026-12-05T10:00' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(writes[0]?.body).toEqual({
      evidence: '',
      evidenceDocumentIds: [documentId],
      ...(!grant
        ? {
            completion: 'RENEWAL_CANCELLED',
            paidThroughOn: '2026-12-31',
            accessState,
            ...(accessState === 'CUT' ? { accessCutOn: '2026-12-05', accessEvidence: '' } : {})
          }
        : {}),
      k1Checklist: {
        items: [
          { code: codes[0], done: true, doneAt: new Date('2026-12-05T10:00').toISOString() },
          { code: codes[1], done: true, doneAt: new Date('2026-12-05T10:01').toISOString() }
        ]
      }
    })
  }
)
