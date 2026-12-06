import { useItEvidenceUpload } from '../../shared/hooks/use-it-evidence-upload'
import { ItEvidenceUpload } from '../../shared/components/it-evidence-upload'
import { ItQueryState } from '../../shared/components/it-query-state'
import { useOffboardingCancellationEvidence } from './offboarding-cancellation-evidence'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getItError } from '../../shared/hooks/it-errors'
import { recordAdminRetryDelay } from '~/shared/lib/use-retry-delay'
import { getMeGetQueryOptions } from '~/shared/api/generated/operations/me/me-get'
import { useOffboardingCaseRecordAccountLock } from '~/shared/api/generated/operations/offboarding-cases/offboarding-case-record-account-lock'
import { useOffboardingCaseRecordMailboxLock } from '~/shared/api/generated/operations/offboarding-cases/offboarding-case-record-mailbox-lock'
import { useOffboardingCaseOpenRevocations } from '~/shared/api/generated/operations/offboarding-cases/offboarding-case-open-revocations'
import { useAccessRequestCancelForDeparture } from '~/shared/api/generated/operations/access-requests/access-request-cancel-for-departure'
import { useAccessRequestLineCloseForDeparture } from '~/shared/api/generated/operations/group-requests/access-request-line-close-for-departure'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { refreshItWorkAccess } from '../../shared/hooks/use-it-work-access'

export type OffboardingAction = {
  caseId: string
  assignmentIds?: string[]
} & (
  { kind: 'lock' | 'revoke' | 'mailbox' } | { kind: 'cancel'; requestId: string; employeeId: string; group: boolean }
)
export function OffboardingActionDialog({
  action,
  canAct,
  onClose
}: {
  action: OffboardingAction
  canAct: boolean
  onClose: () => void
}) {
  const upload = useItEvidenceUpload(
    action.kind === 'lock'
      ? 'ACCOUNT_LOCK_EVIDENCE'
      : action.kind === 'mailbox'
        ? 'MAILBOX_LOCK_EVIDENCE'
        : 'CANCELLATION_EVIDENCE'
  )
  const cancellation = useOffboardingCancellationEvidence(
    action.caseId,
    action.kind === 'cancel' ? action.requestId : undefined
  )
  const requiresFiles =
    action.kind === 'lock' || action.kind === 'mailbox' || (action.kind === 'cancel' && cancellation.data === true)
  const { t: evidenceText } = useTranslation('itEvidence')
  const { t: translate } = useTranslation('itOffboarding')
  const { t: translateError } = useTranslation('itAdmin')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const [note, setNote] = useState('')
  const [evidence, setEvidence] = useState('')
  const sending = useRef(false)
  const client = useQueryClient()
  const lock = useOffboardingCaseRecordAccountLock()
  const revoke = useOffboardingCaseOpenRevocations()
  const mailbox = useOffboardingCaseRecordMailboxLock()
  const cancel = useAccessRequestCancelForDeparture()
  const closeLine = useAccessRequestLineCloseForDeparture()
  const pending = lock.isPending || revoke.isPending || mailbox.isPending || cancel.isPending || closeLine.isPending
  async function submit() {
    if (
      !canAct ||
      sending.current ||
      pending ||
      (requiresFiles && !upload.ready) ||
      (action.kind === 'cancel' && (!cancellation.isSuccess || cancellation.isFetching))
    )
      return
    sending.current = true
    try {
      if (action.kind === 'cancel') {
        const fresh = await cancellation.refetch()
        if (!fresh.isSuccess || fresh.data !== cancellation.data || (fresh.data && !upload.ready)) return
      }
      if (action.kind === 'lock')
        await lock.mutateAsync({
          id: action.caseId,
          data: { ...(note.trim() ? { note: note.trim() } : {}), evidenceDocumentIds: upload.ids }
        })
      if (action.kind === 'mailbox')
        await mailbox.mutateAsync({
          id: action.caseId,
          data: { ...(note.trim() ? { note: note.trim() } : {}), evidenceDocumentIds: upload.ids }
        })
      if (action.kind === 'revoke')
        await revoke.mutateAsync({
          id: action.caseId,
          data: {
            ...(action.assignmentIds ? { assignmentIds: action.assignmentIds } : {}),
            ...(note.trim() ? { note: note.trim() } : {})
          }
        })
      if (action.kind === 'cancel') {
        const data = {
          cause: 'BENEFICIARY_LEFT' as const,
          ...(note.trim() ? { note: note.trim() } : {}),
          ...(requiresFiles ? { evidenceDocumentIds: upload.ids } : {}),
          ...(evidence.trim() ? { evidence: evidence.trim() } : {})
        }
        if (action.group) await closeLine.mutateAsync({ id: action.requestId, employeeId: action.employeeId, data })
        else await cancel.mutateAsync({ id: action.requestId, data })
      }
      await client.invalidateQueries({
        predicate: (query) =>
          query.queryKey.some(
            (key) =>
              typeof key === 'string' &&
              /evidence-files|offboarding-cases|provisioning-tasks|access-requests|dashboards\/it-admin|subscription-renewals/.test(
                key
              )
          )
      })
      toast.success(translate('saved'), { id: 'it-offboarding-action' })
      onClose()
    } catch (error) {
      upload.reject(error)
      recordAdminRetryDelay(client, error)
      if (['notInCharge', 'employeeNotStarted'].includes(getItError(error).key)) await refreshItWorkAccess(client)
      if (getItError(error).key === 'forbidden')
        await client.fetchQuery({ ...getMeGetQueryOptions(), staleTime: 0, retry: false }).catch(() => undefined)
      toast.error(translateError(`errors.${getItError(error).key}`), { id: 'it-offboarding-action' })
      await client.invalidateQueries({
        predicate: (query) =>
          query.queryKey.some(
            (key) => typeof key === 'string' && /offboarding-cases|dashboards\/it-admin|\/me$/.test(key)
          )
      })
    } finally {
      sending.current = false
    }
  }
  return (
    <ItFormDialog
      title={translate(action.kind === 'cancel' && action.group ? 'actions.closeLine' : `actions.${action.kind}`)}
      pending={pending || upload.pending}
      onClose={onClose}
      submitLabel={translate('confirm')}
      submitDisabled={
        !canAct ||
        (requiresFiles && !upload.ready) ||
        (action.kind === 'cancel' && (!cancellation.isSuccess || cancellation.isFetching))
      }
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <p className='text-sm text-muted-foreground'>{translate(`hints.${action.kind}`)}</p>
      {action.kind === 'cancel' && action.group && <p className='text-sm'>{translate('hints.closeLine')}</p>}
      {
        <ItField label={evidenceText('note')}>
          <textarea
            placeholder={translatePlaceholder('note')}
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={itInputClass}
          />
        </ItField>
      }
      {action.kind === 'cancel' && <ItQueryState query={cancellation}>{null}</ItQueryState>}
      {requiresFiles && <ItEvidenceUpload upload={upload} disabled={pending || !canAct} />}
      {action.kind === 'cancel' && requiresFiles && (
        <ItField label={translate('cancellationEvidence')} hint={translate('hints.cancellationEvidence')}>
          <textarea
            placeholder={translatePlaceholder('evidence')}
            maxLength={1000}
            value={evidence}
            onChange={(event) => setEvidence(event.target.value)}
            className={itInputClass}
          />
        </ItField>
      )}
    </ItFormDialog>
  )
}
