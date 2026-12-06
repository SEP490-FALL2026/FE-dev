import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { expect, vi } from 'vitest'
import type { TaskResponseDtoDataTask } from '~/shared/api/generated/model'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { employeeId, employeeProfile, planId, requestId } from '../../../../../../test/fixtures/employee-api'
import type { TaskAction } from '../task-actions'
import { ProvisioningActionDialog } from './provisioning-action-dialog'

export const taskId = '66666666-6666-4666-8666-666666666666'
export const documentId = '77777777-7777-4777-8777-777777777777'
export const subscriptionId = '88888888-8888-4888-8888-888888888888'
export const task: TaskResponseDtoDataTask = {
  id: taskId,
  kind: 'GRANT',
  channel: 'MANUAL',
  status: 'IN_PROGRESS',
  requestId,
  assignmentId: employeeId,
  beneficiary: { employeeId, employeeCode: 'EMP-TEST', fullName: 'Alex', workEmail: 'alex@example.test' },
  plan: {
    planId,
    applicationId: planId,
    applicationName: 'Design app',
    planName: 'Enterprise',
    provisioningType: 'K2',
    preRevocationNote: null
  },
  subscriptionId,
  accountIdentifier: 'alex@example.test',
  defaultResponsibleEmployeeId: null,
  awaitingItAdmin: false,
  actingItAdmins: [{ id: employeeId, fullName: 'IT Admin', bySubstitute: false }],
  dueOn: null,
  notBefore: null,
  claimableNow: true,
  createdAt: '2026-12-01T00:00:00Z',
  claimedBy: employeeId,
  claimedAt: '2026-12-01T00:00:00Z',
  completedAt: null,
  failedAt: null,
  failureKind: null,
  attempts: 0,
  maxAttempts: 3,
  nextRetryAt: null,
  availableDecisions: [],
  closedAt: null,
  revocation: null,
  purchase: null,
  termCutAt: null,
  elapsedSeconds: 1,
  steps: [],
  doneWhen: null,
  completedBy: null,
  evidence: null,
  failedBy: null,
  failureReason: null,
  lastError: null,
  handedOffBy: null,
  handedOffAt: null,
  handOffEvidence: null,
  closedBy: null,
  closeReason: null,
  k1Checklist: null
}
export const revocation: NonNullable<TaskResponseDtoDataTask['revocation']> = {
  source: 'DEPARTURE',
  reasonCount: 1,
  completion: null,
  accessState: null,
  paidThroughOn: null,
  terminating: false,
  terminatingUntil: null,
  completionNote: null,
  accessCutOn: null,
  accessEvidence: null,
  firstReason: null,
  withdrawnReasonCount: 0,
  lastWithdrawnAt: null
}
export const writes: { path: string; body: unknown }[] = []
export const uploads: unknown[] = []
export const server = setupServer(
  http.get('*/api/v1/me', () => HttpResponse.json({ data: { ...employeeProfile, roles: ['IT_ADMIN'] } })),
  http.get('*/api/v1/provisioning-tasks/:id', () => HttpResponse.json({ data: { task } })),
  http.get('*/api/v1/provisioning-tasks/:id/evidence-files', () => HttpResponse.json({ data: { items: [] } })),
  http.post('*/api/v1/documents', async ({ request }) => {
    const body = (await request.json()) as { purpose: string }
    uploads.push(body)
    return HttpResponse.json(
      {
        data: {
          document: { id: documentId, status: 'AWAITING_UPLOAD', purpose: body.purpose },
          upload: {
            url: 'https://storage.example.test/proof',
            method: 'PUT',
            headers: { 'Content-Type': 'image/webp' },
            expiresAt: '2099-01-01T00:00:00Z'
          }
        }
      },
      { status: 201 }
    )
  }),
  http.put('https://storage.example.test/proof', () => new HttpResponse(null, { status: 200 })),
  http.post('*/api/v1/documents/:id/complete', () =>
    HttpResponse.json({ data: { document: { id: documentId, status: 'PENDING_ATTACH' } } })
  ),
  http.post('*/api/v1/provisioning-tasks/:id/:action', async ({ request }) => {
    const text = await request.text()
    writes.push({
      path: new URL(request.url).pathname.replace(/^\/backend(?=\/api\/v1\/)/, ''),
      body: text ? JSON.parse(text) : null
    })
    return HttpResponse.json({ data: { task } })
  })
)

export async function openAction(action: TaskAction, changes: Partial<TaskResponseDtoDataTask> = {}) {
  await setAppLanguage('en', false)
  const currentTask = { ...task, ...changes }
  server.use(http.get('*/api/v1/provisioning-tasks/:id', () => HttpResponse.json({ data: { task: currentTask } })))
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ProvisioningActionDialog task={currentTask} action={action} onClose={onClose} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await waitFor(() => expect(screen.queryAllByText('Loading data')).toHaveLength(0))
  return onClose
}

export async function attachProof() {
  fireEvent.change(screen.getByLabelText('Evidence files'), {
    target: { files: [new File(['RIFF-test-WEBP'], 'proof.webp', { type: 'image/webp' })] }
  })
  await screen.findByText('proof.webp · Ready')
}

export async function choose(label: string, option: string) {
  fireEvent.click(screen.getByRole('combobox', { name: label }))
  fireEvent.click(await screen.findByRole('option', { name: option }))
}
