import { ArrowLeft, ChevronLeft, ChevronRight, FileCheck2 } from 'lucide-react'
import { useState } from 'react'
import { useIsMutating } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useSpendApprovalGet } from '~/shared/api/generated/operations/spend-approvals/spend-approval-get'
import { useBudgetCheckGet } from '~/shared/api/generated/operations/budget-checks/budget-check-get'
import type { ApprovalTabKey } from '../../enums'
import { ApprovalsQueryState } from '../../shared/components/approvals-query-state'
import { ApprovalsButton, ApprovalsEmpty, ApprovalsPage } from '../../shared/components/approvals-ui'
import { useSpendYears } from '../hooks/use-spend-years'
import { SpendRequestFacts } from '../components/spend-request-facts'
import { SpendBudgetPanel } from '../components/spend-budget-panel'
import { SpendDecisionForm } from '../components/spend-decision-form'
import { SpendDecisionAnalysis } from '../components/spend-decision-analysis'
import { BUDGET_CHECK_CODE } from '../enums/budget-check-code'
import { BUDGET_CHECK_OUTCOME } from '../enums/budget-check-outcome'
import { BUDGET_CHECK_ROUTE } from '../enums/budget-check-route'
import { useSpendRequestKind } from '../hooks/use-spend-request-kind'
import { nextTicketItem, usePendingSpendItems } from '../hooks/use-pending-spend-items'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function ApprovalRequestView({
  itemId,
  onSelectTab
}: {
  itemId?: string
  onSelectTab: (tab: ApprovalTabKey, params?: Record<string, string>) => void
}) {
  const { t: translate } = useTranslation('approvalsSpend')
  return (
    <ApprovalsPage
      icon={FileCheck2}
      title={translate('detail')}
      actions={
        <>
          <ApprovalsButton variant='ghost' onClick={() => onSelectTab('queue')}>
            <ArrowLeft aria-hidden className='size-4' strokeWidth={1.5} />
            {translate('back')}
          </ApprovalsButton>
        </>
      }
    >
      {itemId && UUID_PATTERN.test(itemId) ? (
        <SpendRequestContent key={itemId} requestId={itemId} onSelectTab={onSelectTab} />
      ) : (
        <ApprovalsEmpty />
      )}
    </ApprovalsPage>
  )
}

function SpendRequestContent({
  requestId,
  onSelectTab
}: {
  requestId: string
  onSelectTab: (tab: ApprovalTabKey, params?: Record<string, string>) => void
}) {
  const { t: translate } = useTranslation('approvalsSpend')
  const [analysisId, setAnalysisId] = useState<string | null>(null)
  const sequence = usePendingSpendItems()
  const current = sequence.data?.find((item) => item.requestId === requestId)
  const isMutating = useIsMutating() > 0
  const siblings = current?.ticketRef
    ? (sequence.data ?? [])
        .filter((item) => item.ticketRef?.id === current.ticketRef?.id)
        .sort((a, b) => (a.ticketRef?.position ?? 0) - (b.ticketRef?.position ?? 0))
    : []
  const currentIndex = siblings.findIndex((item) => item.requestId === requestId)
  const approvalQuery = useSpendApprovalGet(requestId)
  const approval = approvalQuery.data?.data?.spendApproval
  const requestKind = useSpendRequestKind(requestId, approval ? approval.request.beneficiary !== null : undefined)
  const isGroup = requestKind.kind === 'group'
  const checkQuery = useBudgetCheckGet(requestId)
  const yearsQuery = useSpendYears(requestId)
  const check = checkQuery.data?.data?.budgetCheck
  const knownCodes: readonly (string | null)[] = [null, ...Object.values(BUDGET_CHECK_CODE)]
  const ready = Boolean(
    check &&
    requestKind.kind &&
    !requestKind.isFetching &&
    checkQuery.isSuccess &&
    !checkQuery.isFetching &&
    yearsQuery.isComplete &&
    yearsQuery.years.length === check.yearCount &&
    knownCodes.includes(check.primaryCode)
  )
  // A blocked check never reaches this step; if the recheck says so, the decision stays locked.
  const blocked =
    !check || check.route !== BUDGET_CHECK_ROUTE.SPEND_APPROVAL || check.outcome === BUDGET_CHECK_OUTCOME.BLOCKED
  return (
    <ApprovalsQueryState query={approvalQuery}>
      {approval ? (
        <div className='space-y-6'>
          <div className='flex flex-wrap items-center gap-3'>
            <h2
              className='section-accent min-w-0 truncate text-xl font-semibold tracking-tight'
              title={approval.request.plan?.applicationName ?? approval.request.softwareName ?? translate('software')}
            >
              {approval.request.plan?.applicationName ?? approval.request.softwareName ?? translate('software')}
            </h2>
            {siblings.length > 1 && currentIndex >= 0 && (
              <nav aria-label={translate('softwareNavigation')} className='flex items-center gap-1'>
                <button
                  type='button'
                  aria-label={translate('previousSoftware')}
                  title={translate('previousSoftware')}
                  disabled={currentIndex === 0 || sequence.isFetching || sequence.isError || isMutating}
                  onClick={() => onSelectTab('request', { id: siblings[currentIndex - 1].requestId })}
                  className='flex size-11 items-center justify-center rounded-md border border-border text-foreground hover:bg-surface-subtle disabled:opacity-40'
                >
                  <ChevronLeft aria-hidden className='size-4' strokeWidth={1.5} />
                </button>
                <span className='px-2 text-sm text-muted-foreground tabular-nums'>
                  {translate('softwarePosition', { position: currentIndex + 1, count: siblings.length })}
                </span>
                <button
                  type='button'
                  aria-label={translate('nextSoftware')}
                  title={translate('nextSoftware')}
                  disabled={
                    currentIndex === siblings.length - 1 || sequence.isFetching || sequence.isError || isMutating
                  }
                  onClick={() => onSelectTab('request', { id: siblings[currentIndex + 1].requestId })}
                  className='flex size-11 items-center justify-center rounded-md border border-border text-foreground hover:bg-surface-subtle disabled:opacity-40'
                >
                  <ChevronRight aria-hidden className='size-4' strokeWidth={1.5} />
                </button>
              </nav>
            )}
          </div>
          <SpendRequestFacts approval={approval} isGroup={isGroup} />
          <RequestTicketContext requestId={requestId} />
          {requestKind.failure && <ApprovalsQueryState query={requestKind.failure}>{null}</ApprovalsQueryState>}
          <ApprovalsQueryState query={checkQuery}>
            <ApprovalsQueryState query={yearsQuery}>
              {check && <SpendBudgetPanel check={check} years={yearsQuery.years} />}
            </ApprovalsQueryState>
          </ApprovalsQueryState>
          <ApprovalsQueryState query={sequence}>{null}</ApprovalsQueryState>
          {requestKind.kind === 'single' && <SpendDecisionAnalysis id={requestId} onAnalysisIdChange={setAnalysisId} />}
          <SpendDecisionForm
            key={approval.step.id}
            approval={approval}
            isGroup={isGroup}
            years={yearsQuery.years}
            ready={ready && sequence.isSuccess && !sequence.isFetching}
            blocked={blocked || approvalQuery.isFetching}
            analysisId={analysisId}
            onGroupSuccess={() => onSelectTab('queue')}
            onSingleSuccess={async () => {
              if (!current?.ticketRef) return
              const refreshed = await sequence.refetch()
              if (refreshed.isError || !refreshed.data) {
                toast.error(translate('sequenceLoadError'), { id: 'approvals-sequence' })
                return
              }
              const next = nextTicketItem(refreshed.data, requestId, current.ticketRef.id, current.ticketRef.position)
              onSelectTab(next ? 'request' : 'queue', next ? { id: next.requestId } : undefined)
            }}
          />
        </div>
      ) : (
        <ApprovalsEmpty />
      )}
    </ApprovalsQueryState>
  )
}
import { RequestTicketContext } from '~/entities/request/tickets/request-ticket-context'
