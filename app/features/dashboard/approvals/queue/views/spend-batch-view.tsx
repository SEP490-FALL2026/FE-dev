import { ArrowLeft, Layers } from 'lucide-react'
import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { localizedSuccessMessage } from '~/shared/api/localized-messages'
import type { BatchDecisionBodyDtoDecision } from '~/shared/api/generated/model/spend-approvals/batchDecisionBodyDtoDecision'
import type { BatchDecisionBodyDto } from '~/shared/api/generated/model/spend-approvals/batchDecisionBodyDto'
import type { BatchDecisionBodyDtoConfirmationsItem } from '~/shared/api/generated/model/spend-approvals/batchDecisionBodyDtoConfirmationsItem'
import type { BatchDecisionResponseDtoDataResultsItem } from '~/shared/api/generated/model/spend-approvals/batchDecisionResponseDtoDataResultsItem'
import { useSpendBatchDecide } from '~/shared/api/generated/operations/spend-approvals/spend-batch-decide'
import { useSpendBatchGet } from '~/shared/api/generated/operations/spend-submission/spend-batch-get'
import { useSpendBatchItemList } from '~/shared/api/generated/operations/spend-submission/spend-batch-item-list'
import { useSpendBatchList } from '~/shared/api/generated/operations/spend-submission/spend-batch-list'
import { useDashboardFormat } from '../../../dashboard-ui'
import type { ApprovalTabKey } from '../../approvals-nav'
import { isApprovalRelatedKey } from '../../shared/approvals-query-keys'
import { getApprovalsError } from '../../shared/approvals-errors'
import { DECISION_STEP, useDecisionChecklist } from '../../shared/hooks/use-decision-checklist'
import { ApprovalsQueryState } from '../../shared/components/approvals-query-state'
import {
  ApprovalsButton,
  ApprovalsEmpty,
  ApprovalsPage,
  ApprovalsPagination,
  ApprovalsSection,
  ApprovalsStat,
  ApprovalsStatGrid
} from '../../shared/components/approvals-ui'
import { useApprovalsFeedback } from '../../shared/hooks/use-approvals-feedback'
import { useApprovalsRetry } from '../../shared/hooks/use-approvals-retry'
import { SpendBatchDecision } from '../components/spend-batch-decision'
import { SpendBatchItems, isBatchItemEligible } from '../components/spend-batch-items'
import { SpendBatchResults } from '../components/spend-batch-results'
import { SpendBatchList } from '../components/spend-batch-list'
import { SpendCrossCheckDialog, type SpendCrossCheckMismatch } from '../components/spend-cross-check-dialog'
import { BATCH_SELECTION_LIMIT } from '../batch-constraints'
import { BATCH_RESULT_OUTCOME } from '../enums/batch-result-outcome'
import { SPEND_DECISION } from '../enums/spend-decision'

interface ApprovalBatchViewProps {
  itemId?: string
  onSelectTab: (tab: ApprovalTabKey, params?: Record<string, string>) => void
}

const isBatchId = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

export function ApprovalBatchView({ itemId, onSelectTab }: ApprovalBatchViewProps) {
  const { t: translate } = useTranslation('approvalsSpend')
  return (
    <ApprovalsPage
      icon={Layers}
      title={translate('batch')}
      actions={
        <ApprovalsButton variant='ghost' onClick={() => onSelectTab('queue')}>
          <ArrowLeft aria-hidden className='size-4' strokeWidth={1.5} />
          {translate('batchBack')}
        </ApprovalsButton>
      }
    >
      {itemId && isBatchId(itemId) ? (
        <BatchWorkspace key={itemId} batchId={itemId} onSelectTab={onSelectTab} />
      ) : (
        <SpendBatchList onOpen={(batchId) => onSelectTab('batch', { id: batchId })} />
      )}
    </ApprovalsPage>
  )
}

function BatchWorkspace({
  batchId,
  onSelectTab
}: {
  batchId: string
  onSelectTab: ApprovalBatchViewProps['onSelectTab']
}) {
  const { t: translate } = useTranslation('approvalsSpend')
  const { t: translateCommon } = useTranslation('approvals')
  const { formatDate } = useDashboardFormat()
  const queryClient = useQueryClient()
  const feedback = useApprovalsFeedback([])
  const retrySeconds = useApprovalsRetry()
  const submissionLocked = useRef(false)
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null)
  // A new key gives the decision form back empty once a decision went through.
  const [formKey, setFormKey] = useState(0)
  const [results, setResults] = useState<BatchDecisionResponseDtoDataResultsItem[] | null>(null)
  const resultsRef = useRef<BatchDecisionResponseDtoDataResultsItem[] | null>(null)
  const [retryDecision, setRetryDecision] = useState<BatchDecisionBodyDto | null>(null)
  const [crossCheck, setCrossCheck] = useState<{
    body: BatchDecisionBodyDto
    items: SpendCrossCheckMismatch[]
  } | null>(null)
  const batchQuery = useSpendBatchGet(batchId)
  const batch = batchQuery.data?.data?.batch
  const departmentId = batch?.department.id
  const departmentBatches = useSpendBatchList(
    { departmentId, page: 1, pageSize: 1 },
    { query: { enabled: Boolean(departmentId), retry: false } }
  )
  const departmentName = departmentBatches.data?.data?.items.find((item) => item.department.id === departmentId)
    ?.department.name
  const itemQuery = useSpendBatchItemList(batchId, { page, pageSize: BATCH_SELECTION_LIMIT })
  const invalidate = () => queryClient.invalidateQueries({ predicate: (query) => isApprovalRelatedKey(query.queryKey) })
  const checklist = useDecisionChecklist(DECISION_STEP.SPEND)
  const mutation = useSpendBatchDecide({
    mutation: {
      onSettled: () => {
        submissionLocked.current = false
      },
      onSuccess: async (response, variables) => {
        const returnedResults = response.data?.results
        let mergedResults = resultsRef.current
        if (returnedResults) {
          const combined = new Map(resultsRef.current?.map((result) => [result.requestId, result]))
          for (const result of returnedResults) combined.set(result.requestId, result)
          mergedResults = [...combined.values()]
          resultsRef.current = mergedResults
          setResults(mergedResults)
        }
        await invalidate()
        const sentIds = variables.data.requestIds ?? []
        const returnedIds = new Set(returnedResults?.map((result) => result.requestId))
        // A return names no requests: the server answers for every request of the batch it holds.
        const wholeBatch = variables.data.decision === SPEND_DECISION.RETURN
        const complete =
          returnedResults &&
          (wholeBatch ? returnedResults.length === returnedIds.size : returnedIds.size === sentIds.length) &&
          returnedResults.length === returnedIds.size &&
          (wholeBatch || sentIds.every((requestId) => returnedIds.has(requestId))) &&
          returnedResults.every((result) => Object.values(BATCH_RESULT_OUTCOME).includes(result.outcome))
        if (!complete) {
          setRetryDecision(null)
          toast.error(translateCommon('errors.ambiguous'), { id: 'approvals-batch' })
          return
        }
        const retryIds = (mergedResults ?? returnedResults)
          .filter((result) => result.outcome === BATCH_RESULT_OUTCOME.RETRYABLE)
          .map((result) => result.requestId)
        setRetryDecision(
          retryIds.length ? { ...variables.data, ...(wholeBatch ? {} : { requestIds: retryIds }) } : null
        )
        const crossCheckResults = returnedResults.filter(
          (result) => result.reason === 'CROSS_CHECK_UNCONFIRMED' || result.reason === 'CROSS_CHECK_PENDING'
        )
        const crossCheckMismatches: SpendCrossCheckMismatch[] = crossCheckResults.flatMap((result) =>
          (result.mismatches ?? []).map((mismatch) => {
            const position = positions.get(result.requestId)
            return {
              ...mismatch,
              requestId: result.requestId,
              requestLabel: position !== undefined ? `#${position}` : undefined
            }
          })
        )
        if (crossCheckMismatches.length > 0) {
          const crossCheckIds = crossCheckResults.map((result) => result.requestId)
          setCrossCheck({
            body: { ...variables.data, ...(wholeBatch ? {} : { requestIds: crossCheckIds }) },
            items: crossCheckMismatches
          })
          return
        }
        setCrossCheck(null)
        setSelectedIds(retryIds)
        setFormKey((key) => key + 1)
        checklist.setAll(null)
        if (
          returnedResults.some(
            (result) =>
              result.outcome === BATCH_RESULT_OUTCOME.SKIPPED || result.outcome === BATCH_RESULT_OUTCOME.RETRYABLE
          )
        ) {
          toast.warning(translate('batchPartial'), { id: 'approvals-batch' })
        } else toast.success(localizedSuccessMessage(response) ?? translateCommon('saved'), { id: 'approvals-batch' })
      },
      onError: async (error) => {
        checklist.handleError(error)
        if (getApprovalsError(error).key === 'versionChanged') setRetryDecision(null)
        if (getApprovalsError(error).key !== 'rateLimit') await invalidate()
        await feedback.onError(error)
      }
    }
  })
  const items = itemQuery.data?.data?.items ?? []
  const defaultSelection =
    batch?.itemCount === 1 && items.length === 1 && isBatchItemEligible(items[0]) ? [items[0].requestId] : []
  const positions = new Map(items.map((item) => [item.requestId, item.position]))
  const eligibleIds = items
    .filter((item) => isBatchItemEligible(item) && (selectedIds ?? defaultSelection).includes(item.requestId))
    .map((item) => item.requestId)
  const disabled =
    mutation.isPending || itemQuery.isFetching || itemQuery.isError || batchQuery.isFetching || batchQuery.isError
  const retryBlocked = disabled || retrySeconds > 0
  const canRetry =
    retryDecision &&
    !checklist.query.isFetching &&
    !checklist.query.isError &&
    retryDecision.checklist.policyVersionId === checklist.query.data?.data?.policyVersionId
  const openRequest = (requestId: string) => onSelectTab('request', { id: requestId })

  function submit(decision: BatchDecisionBodyDtoDecision, reason: string) {
    if (
      submissionLocked.current ||
      retryBlocked ||
      (decision !== SPEND_DECISION.RETURN && (!eligibleIds.length || eligibleIds.length > BATCH_SELECTION_LIMIT)) ||
      (decision !== SPEND_DECISION.APPROVE && !reason.trim())
    )
      return
    const checklistPayload = checklist.payload()
    if (!checklistPayload) return
    submissionLocked.current = true
    setRetryDecision(null)
    resultsRef.current = null
    setResults(null)
    mutation.mutate({
      id: batchId,
      data: {
        decision,
        ...(decision === SPEND_DECISION.RETURN ? {} : { requestIds: eligibleIds }),
        checklist: checklistPayload,
        ...(decision !== SPEND_DECISION.APPROVE ? { reason: reason.trim() } : {})
      }
    })
  }

  return (
    <div className='space-y-6'>
      <ApprovalsQueryState query={batchQuery}>
        {batch ? (
          <>
            <ApprovalsStatGrid>
              <ApprovalsStat label={translate('batchItemCount')} value={batch.itemCount} emphasis />
              <ApprovalsStat label={translate('batchSubmittedAt')} value={formatDate(batch.submittedAt)} />
              <ApprovalsStat
                label={translate('batchDepartment')}
                value={
                  departmentName ? (
                    <>
                      <span className='block font-sans text-base'>{departmentName}</span>
                      <span className='block text-xs font-normal text-muted-foreground'>{batch.department.code}</span>
                    </>
                  ) : (
                    batch.department.code
                  )
                }
              />
              <ApprovalsStat
                label={translate('batchSender')}
                value={<span title={batch.submittedBy.fullName}>{batch.submittedBy.fullName}</span>}
              />
            </ApprovalsStatGrid>
            <ApprovalsSection title={translate('batchItems')}>
              <ApprovalsQueryState query={itemQuery}>
                <SpendBatchItems
                  items={items}
                  selectedIds={eligibleIds}
                  disabled={disabled}
                  onOpen={openRequest}
                  onToggle={(requestId) => {
                    if (disabled || !items.some((item) => item.requestId === requestId && isBatchItemEligible(item)))
                      return
                    setSelectedIds((currentIds) => {
                      const selection = currentIds ?? defaultSelection
                      if (selection.includes(requestId)) return selection.filter((id) => id !== requestId)
                      return selection.length < BATCH_SELECTION_LIMIT ? [...selection, requestId] : selection
                    })
                  }}
                />
                <ApprovalsPagination
                  pagination={itemQuery.data?.data?.pagination}
                  onPageChange={(nextPage) => {
                    if (mutation.isPending) return
                    setSelectedIds([])
                    setPage(nextPage)
                  }}
                />
                <SpendBatchDecision
                  key={formKey}
                  selectedCount={eligibleIds.length}
                  pending={mutation.isPending}
                  disabled={disabled}
                  retrySeconds={retrySeconds}
                  checklist={checklist}
                  onSubmit={submit}
                />
              </ApprovalsQueryState>
            </ApprovalsSection>
          </>
        ) : (
          <ApprovalsEmpty />
        )}
      </ApprovalsQueryState>
      {results && (
        <SpendBatchResults
          results={results}
          positions={positions}
          onOpen={openRequest}
          retryPending={mutation.isPending}
          retryDisabled={retryBlocked}
          onRetry={
            canRetry
              ? () => {
                  if (submissionLocked.current || retryBlocked) return
                  submissionLocked.current = true
                  mutation.mutate({ id: batchId, data: retryDecision })
                }
              : undefined
          }
          onRetryItem={
            canRetry
              ? (requestId) => {
                  if (submissionLocked.current || retryBlocked) return
                  submissionLocked.current = true
                  mutation.mutate({
                    id: batchId,
                    data: {
                      ...retryDecision,
                      ...(retryDecision.decision === SPEND_DECISION.RETURN ? {} : { requestIds: [requestId] })
                    }
                  })
                }
              : undefined
          }
        />
      )}
      {crossCheck && (
        <SpendCrossCheckDialog
          items={crossCheck.items}
          busy={mutation.isPending || retrySeconds > 0}
          onClose={() => setCrossCheck(null)}
          onConfirm={(notes) => {
            if (submissionLocked.current || mutation.isPending || retrySeconds > 0) return
            const confirmations: BatchDecisionBodyDtoConfirmationsItem[] = crossCheck.items
              .map((item, index) => ({
                requestId: item.requestId ?? '',
                questionCode: item.questionCode,
                ...(notes[index]?.trim() ? { note: notes[index].trim() } : {})
              }))
              .filter((item) => Boolean(item.requestId))
            submissionLocked.current = true
            mutation.mutate({
              id: batchId,
              data: {
                ...crossCheck.body,
                confirmations
              }
            })
          }}
        />
      )}
    </div>
  )
}
