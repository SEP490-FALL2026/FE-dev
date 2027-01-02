import { ProvisioningRenewalFields } from './provisioning-renewal-fields'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { RevocationCompletionBodyDto, TaskResponseDtoDataTask } from '~/shared/api/generated/model'
import * as api from '~/shared/api/generated/operations/provisioning-tasks'
import { getSubscriptionListQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import { getAssignmentExpiryQueueListQueryKey } from '~/shared/api/generated/operations/assignment-expiry'
import { getGrantQueueListQueryKey } from '~/shared/api/generated/operations/grant-queue/grant-queue-list'
import {
  getLicenseKeyListQueryKey,
  useLicenseKeyList
} from '~/shared/api/generated/operations/license-keys/license-key-list'
import { ItDateInput, ItField, ItFormDialog, itInputClass, itButtonClass } from '../../shared/components/it-form'
import { LicenseLotDetail } from '../../shared/components/license-lot-detail'
import { ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import type { TaskAction } from '../task-actions'
import { canOperateTask } from '../task-actions'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { buildK1Checklist, K1ChecklistFields, k1ChecklistProblem, type K1ChecklistTicks } from './k1-checklist-fields'
import { useProvisioningRequestLots } from '../hooks/use-provisioning-request-lots'
import { ProvisioningLotPurchase } from './provisioning-lot-purchase'
import { useProvisioningEvidenceUpload } from '../hooks/use-provisioning-evidence-upload'
import { ItEvidenceUpload } from '../../shared/components/it-evidence-upload'
import { EvidencePurpose } from '../enums/evidence-stage'
import { getItError } from '../../shared/hooks/it-errors'
import { TaskDecision } from '../enums/task-decision'

export function ProvisioningActionDialog({
  task,
  action,
  onClose
}: {
  task: TaskResponseDtoDataTask
  action: TaskAction
  onClose: () => void
}) {
  const { t: translate } = useTranslation('itProvisioning')
  const { t: evidenceText } = useTranslation('itEvidence')
  const requiresFiles = ['complete', 'revocation', 'accessCut'].includes(action)
  const { t: inventory } = useTranslation('itInventory')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const departureRevocation =
    action === 'revocation' && ['DEPARTURE', 'ABRUPT_DEPARTURE'].includes(task.revocation?.source ?? '')
  const [evidence, setEvidence] = useState('')
  const writeLock = useRef(false)
  const files = useProvisioningEvidenceUpload(
    action === 'accessCut' ? EvidencePurpose.ACCESS_CUT : EvidencePurpose.COMPLETION
  )
  const [uncertain, setUncertain] = useState(false)
  const [fileRejected, setFileRejected] = useState(false)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [completion, setCompletion] = useState<RevocationCompletionBodyDto['completion']>(
    task.plan?.provisioningType === 'K1'
      ? 'RENEWAL_CANCELLED'
      : task.plan?.provisioningType === 'K5'
        ? 'OFF_SYSTEM_REVOKED'
        : task.plan?.provisioningType === 'K4'
          ? 'KEY_DEACTIVATED'
          : 'ACCOUNT_REMOVED'
  )
  const [keyDisposition, setKeyDisposition] = useState<'RETURN_TO_STORE' | 'WITHDRAW'>('RETURN_TO_STORE')
  const [withdrawalReason, setWithdrawalReason] = useState('')
  const [keyId, setKeyId] = useState('')
  const [keyPage, setKeyPage] = useState(1)
  const [selectedLot, setSelectedLot] = useState('')
  const [lotPanel, setLotPanel] = useState(false)
  const needsKey = action === 'complete' && task.kind === 'GRANT' && task.plan?.provisioningType === 'K4'
  const lots = useProvisioningRequestLots(task.plan?.planId, task.requestId, needsKey && !task.subscriptionId)
  const lotId = task.subscriptionId ?? selectedLot
  const hasLot =
    !!task.subscriptionId || (lots.isSuccess && !lots.isFetching && lots.data.some((lot) => lot.id === selectedLot))
  const keys = useLicenseKeyList(
    {
      ...(task.subscriptionId ? { subscriptionId: task.subscriptionId } : { licenseLotId: lotId }),
      status: 'IN_STORE',
      withdrawn: 'false',
      page: keyPage,
      pageSize: 20
    },
    { query: { enabled: needsKey && !!lotId && hasLot } }
  )
  const availableKeys = (keys.data?.data?.items ?? []).filter(
    (key) =>
      (task.subscriptionId ? key.subscriptionId === task.subscriptionId : key.licenseLot?.id === lotId) &&
      key.status === 'IN_STORE' &&
      !key.withdrawnAt
  )
  const [accessState, setAccessState] = useState<'CUT' | 'UNTIL_PAID_END'>('UNTIL_PAID_END')
  const [paidThroughOn, setPaidThroughOn] = useState('')
  const [accessCutOn, setAccessCutOn] = useState('')
  const [accessEvidence, setAccessEvidence] = useState('')
  const [k1Ticks, setK1Ticks] = useState<K1ChecklistTicks>({})
  const grantsK1 = action === 'complete' && task.kind === 'GRANT' && task.plan?.provisioningType === 'K1'
  const completesK1 = grantsK1 || (action === 'revocation' && completion === 'RENEWAL_CANCELLED')
  // The server decides the steps (5 or 6 for a departure, 2 otherwise) and they can change while another K1 seat
  // of the same person is revoked, so the card is always read again before completing.
  const card = api.useProvisioningTaskGet(task.id, { query: { staleTime: 0, refetchOnMount: 'always', retry: false } })
  const me = useMeGet({ query: { retry: false, staleTime: 60000 } })
  const currentTask = card.data?.data?.task
  const canAct =
    !me.isError &&
    me.data?.data?.roles.includes('IT_ADMIN') === true &&
    !card.isError &&
    !card.isFetching &&
    !!currentTask &&
    canOperateTask(currentTask, me.data?.data?.employee.id) &&
    (action !== 'handOff' || currentTask.availableDecisions.includes(TaskDecision.HAND_OFF))
  const k1Template = completesK1 ? (card.data?.data?.task.k1Checklist ?? null) : null
  const k1Problem = k1Template ? k1ChecklistProblem(k1Template, k1Ticks) : null
  const feedback = useItMutationFeedback(
    [
      ['it-provisioning'],
      ['it-grant-queue'],
      api.getProvisioningTaskListQueryKey(),
      api.getProvisioningTaskGetQueryKey(task.id),
      getSubscriptionListQueryKey(),
      getLicenseKeyListQueryKey(),
      getAssignmentExpiryQueueListQueryKey(),
      getGrantQueueListQueryKey()
    ],
    onClose
  )
  const mutation = useMutation({
    retry: false,
    mutationFn: async () => {
      const id = task.id
      switch (action) {
        case 'claim':
          return api.provisioningTaskClaim(id)
        case 'complete':
          return api.provisioningTaskComplete(id, {
            evidence: evidence.trim(),
            ...(files.ids.length ? { evidenceDocumentIds: files.ids } : {}),
            ...(grantsK1 && k1Template ? { k1Checklist: buildK1Checklist(k1Template, k1Ticks) } : {}),
            ...(needsKey ? { licenseKeyId: keyId } : {})
          })
        case 'failure':
          return api.provisioningTaskReportFailure(id, { reason: reason.trim() })
        case 'retry':
          return api.provisioningTaskRetry(id)
        case 'handOff':
          return api.provisioningTaskHandOff(id, {})
        case 'closeFailed':
          return api.provisioningTaskCloseFailed(id, { reason: reason.trim() })
        case 'cancel':
          return api.provisioningTaskCancel(id)
        case 'accessCut':
          return api.provisioningTaskRecordAccessCut(id, {
            accessCutOn,
            evidence: evidence.trim(),
            ...(files.ids.length ? { evidenceDocumentIds: files.ids } : {})
          })
        case 'revocation':
          return api.provisioningTaskCompleteRevocation(id, {
            completion,
            ...(files.ids.length ? { evidenceDocumentIds: files.ids } : {}),
            ...(completion === 'ALREADY_GONE'
              ? { note: note.trim(), ...(departureRevocation ? { evidence: evidence.trim() } : {}) }
              : { evidence: evidence.trim() }),
            ...(completion === 'KEY_DEACTIVATED'
              ? {
                  keyDisposition,
                  ...(keyDisposition === 'WITHDRAW' ? { withdrawalReason: withdrawalReason.trim() } : {})
                }
              : {}),
            ...(completion === 'RENEWAL_CANCELLED'
              ? {
                  paidThroughOn,
                  accessState,
                  ...(accessState === 'CUT' ? { accessCutOn, accessEvidence: accessEvidence.trim() } : {}),
                  ...(k1Template ? { k1Checklist: buildK1Checklist(k1Template, k1Ticks) } : {})
                }
              : {})
          })
      }
    },
    ...feedback,
    onSuccess: async (result) => {
      if (['complete', 'revocation', 'accessCut'].includes(action) && !result?.data?.task) {
        setUncertain(true)
        await Promise.allSettled([card.refetch(), api.provisioningTaskEvidenceFileList(task.id)])
        toast.error(translate('evidenceFiles.uncertain'), { id: 'it-admin-write' })
        return
      }
      await feedback.onSuccess()
    },
    onError: async (error) => {
      files.reject(error)
      if (getItError(error).code === 'PROVISIONING_TASK.EVIDENCE_FILE_INVALID') setFileRejected(true)
      if (getItError(error).key === 'unknownOutcome') {
        setUncertain(true)
        await Promise.allSettled([card.refetch(), api.provisioningTaskEvidenceFileList(task.id)])
      }
      await feedback.onError(error)
    },
    onSettled: () => {
      writeLock.current = false
    }
  })
  const needsEvidence =
    ['complete', 'accessCut'].includes(action) ||
    (action === 'revocation' && (completion !== 'ALREADY_GONE' || departureRevocation))
  if (lotPanel && lotId)
    return (
      <section className='space-y-4'>
        <button
          type='button'
          className={itButtonClass}
          onClick={() => {
            setLotPanel(false)
            void keys.refetch()
          }}
        >
          {inventory('back')}
        </button>
        <LicenseLotDetail id={lotId} />
      </section>
    )
  return (
    <ItFormDialog
      wide={action === 'revocation'}
      title={translate(`actions.${action}`)}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (
          canAct &&
          (!requiresFiles || files.ready) &&
          !uncertain &&
          !fileRejected &&
          !writeLock.current &&
          !mutation.isPending &&
          !(completesK1 && (card.isFetching || card.isError || !k1Template || k1Problem))
        ) {
          writeLock.current = true
          mutation.mutate()
        }
      }}
      pending={mutation.isPending || files.pending}
      submitLabel={translate('confirm')}
      submitDisabled={
        !canAct ||
        (requiresFiles && !files.ready) ||
        uncertain ||
        fileRejected ||
        (needsKey && (!hasLot || !availableKeys.some((key) => key.id === keyId) || keys.isError || keys.isFetching)) ||
        (['failure', 'closeFailed'].includes(action) && !reason.trim()) ||
        (action === 'revocation' &&
          completion === 'KEY_DEACTIVATED' &&
          keyDisposition === 'WITHDRAW' &&
          !withdrawalReason.trim()) ||
        (completesK1 && (card.isFetching || card.isError || !k1Template || Boolean(k1Problem)))
      }
    >
      <ItQueryState query={me}>{null}</ItQueryState>
      <ItQueryState query={card}>{null}</ItQueryState>
      {['complete', 'revocation', 'accessCut'].includes(action) && (
        <ItEvidenceUpload
          upload={{
            ...files,
            remove: (key) => {
              files.remove(key)
              setFileRejected(false)
            }
          }}
          disabled={mutation.isPending || uncertain || !canAct}
        />
      )}
      {uncertain && (
        <p role='status' className='text-sm text-warning-ink'>
          {translate('evidenceFiles.uncertain')}
        </p>
      )}
      {fileRejected && (
        <p role='status' className='text-sm text-muted-foreground'>
          {translate('evidenceFiles.rejected')}
        </p>
      )}
      {currentTask && !card.isFetching && !card.isError && !canAct && !me.isPending && !me.isError && (
        <p role='status' className='text-sm text-muted-foreground'>
          {translate(currentTask.awaitingItAdmin ? 'awaitingAssignment' : 'readOnlyTask')}
        </p>
      )}
      {(needsEvidence || action === 'cancel') && (
        <p className='text-sm text-muted-foreground'>
          {translate(departureRevocation ? 'departureConfirmHint' : action === 'cancel' ? 'cancelHint' : 'confirmHint')}
        </p>
      )}
      {grantsK1 && k1Template && <K1ChecklistFields template={k1Template} ticks={k1Ticks} onChange={setK1Ticks} />}
      {needsKey && !task.subscriptionId && task.plan?.planId && task.requestId && (
        <>
          <ItQueryState query={lots}>
            <ItChoiceSelect
              label={inventory('selectLot')}
              value={selectedLot}
              options={lots.data?.map((lot) => ({ value: lot.id, label: lot.plan.name + ' · ' + lot.id })) ?? []}
              onChange={(value) => {
                setSelectedLot(value)
                setKeyId('')
                setKeyPage(1)
              }}
            />
          </ItQueryState>
          <ProvisioningLotPurchase
            planId={task.plan.planId}
            requestId={task.requestId}
            lotId={selectedLot}
            canAct={canAct}
            canCreate={lots.isSuccess && !lots.data.length}
            onOpenLot={() => setLotPanel(true)}
            onCreated={(id) => {
              setSelectedLot(id)
              setKeyId('')
              void lots.refetch()
            }}
          />
        </>
      )}
      {needsKey &&
        (hasLot ? (
          <ItQueryState query={keys}>
            {availableKeys.length ? (
              <>
                <ItChoiceSelect
                  label={translate('availableKey')}
                  value={keyId}
                  options={availableKeys.map((item) => ({ value: item.id, label: item.masked }))}
                  onChange={setKeyId}
                />
                <ItPagination
                  page={keyPage}
                  pageSize={20}
                  total={keys.data?.data?.pagination.totalItems ?? 0}
                  onChange={(page) => {
                    setKeyPage(page)
                    setKeyId('')
                  }}
                />
              </>
            ) : (
              <p role='status' className='text-sm'>
                {translate('noFreeKeys')}
              </p>
            )}
          </ItQueryState>
        ) : (
          <p role='status' className='text-sm'>
            {translate('keySubscriptionUnavailable')}
          </p>
        ))}
      {action === 'revocation' && task.plan?.provisioningType === 'K2' && (
        <ItChoiceSelect
          label={translate('completion')}
          value={completion}
          options={(['ACCOUNT_REMOVED', 'ALREADY_GONE'] as const).map((value) => ({
            value,
            label: translate(`values.${value}`)
          }))}
          onChange={(value) => {
            if (value === 'ACCOUNT_REMOVED' || value === 'ALREADY_GONE') setCompletion(value)
          }}
        />
      )}
      {action === 'revocation' && task.plan?.provisioningType !== 'K2' && (
        <dl className='space-y-1 text-sm'>
          <dt className='text-muted-foreground'>{translate('completion')}</dt>
          <dd className='font-medium'>{translate(`values.${completion}`)}</dd>
        </dl>
      )}
      {action === 'revocation' && completion === 'KEY_DEACTIVATED' && (
        <>
          <ItChoiceSelect
            label={translate('keyDisposition')}
            value={keyDisposition}
            options={(['RETURN_TO_STORE', 'WITHDRAW'] as const).map((value) => ({
              value,
              label: translate(`keyDispositions.${value}`)
            }))}
            onChange={(value) => {
              if (value === 'RETURN_TO_STORE' || value === 'WITHDRAW') setKeyDisposition(value)
            }}
          />
          {keyDisposition === 'WITHDRAW' && (
            <ItField label={translate('withdrawalReason')} hint={translate('withdrawalReasonHint')}>
              <textarea
                placeholder={translatePlaceholder('withdrawalReason')}
                className={itInputClass}
                required
                maxLength={500}
                value={withdrawalReason}
                onChange={(event) => setWithdrawalReason(event.target.value)}
              />
            </ItField>
          )}
        </>
      )}
      {needsEvidence && (
        <ItField label={evidenceText('note')}>
          {departureRevocation ? (
            <input
              type='text'
              className={itInputClass}
              maxLength={2000}
              placeholder={translate('departureEvidencePlaceholder')}
              value={evidence}
              onChange={(event) => setEvidence(event.target.value)}
            />
          ) : (
            <textarea
              className={itInputClass}
              maxLength={2000}
              placeholder={translate('placeholders.evidence')}
              value={evidence}
              onChange={(event) => setEvidence(event.target.value)}
            />
          )}
        </ItField>
      )}
      {['failure', 'closeFailed'].includes(action) && (
        <ItField label={translate('reason')} hint={translate('fieldHints.reason')}>
          <textarea
            className={itInputClass}
            required
            maxLength={1000}
            placeholder={translate('placeholders.reason')}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </ItField>
      )}
      {action === 'revocation' && completion === 'ALREADY_GONE' && (
        <ItField label={evidenceText('note')}>
          <textarea
            className={itInputClass}
            maxLength={1000}
            placeholder={translate('placeholders.note')}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </ItField>
      )}
      {action === 'revocation' && completion === 'RENEWAL_CANCELLED' && (
        <ProvisioningRenewalFields
          paidThroughOn={paidThroughOn}
          setPaidThroughOn={setPaidThroughOn}
          accessState={accessState}
          setAccessState={setAccessState}
          accessEvidence={accessEvidence}
          setAccessEvidence={setAccessEvidence}
          k1Template={k1Template}
          k1Ticks={k1Ticks}
          setK1Ticks={setK1Ticks}
        />
      )}
      {(action === 'accessCut' ||
        (action === 'revocation' && completion === 'RENEWAL_CANCELLED' && accessState === 'CUT')) && (
        <ItField label={translate('accessCutOn')} hint={translate('fieldHints.accessCutOn')}>
          <ItDateInput
            required
            className={itInputClass}
            value={accessCutOn}
            onChange={(event) => setAccessCutOn(event.target.value)}
          />
        </ItField>
      )}
    </ItFormDialog>
  )
}
