import { useQuery } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getBudgetCycleGetQueryKey,
  useBudgetCycleGet
} from '~/shared/api/generated/operations/budget-cycles/budget-cycle-get'
import { useBudgetProposalGet } from '~/shared/api/generated/operations/budget-proposals/budget-proposal-get'
import { useBudgetProposalReturn } from '~/shared/api/generated/operations/budget-proposals/budget-proposal-return'
import { useBudgetVersionCreate } from '~/shared/api/generated/operations/budget-versions/budget-version-create'
import { budgetVersionGet } from '~/shared/api/generated/operations/budget-versions/budget-version-get'
import {
  budgetVersionList,
  getBudgetVersionListQueryKey
} from '~/shared/api/generated/operations/budget-versions/budget-version-list'
import { AdminFormDialog as FinanceFormDialog } from '~/shared/ui/form-dialog'
import {
  FinanceButton,
  FinanceEmpty,
  FinanceField,
  FinancePage,
  FinanceQueryState,
  FinanceStat,
  FinanceStatGrid,
  FinanceStatus,
  financeInputClass
} from '../../shared/components/finance-ui'
import { useFinanceFeedback } from '../../shared/hooks/use-finance-feedback'
import { getFinanceErrorCode } from '../../shared/finance-errors'
import { formatMoney } from '../../shared/finance-money'
import { budgetQueryKeys } from '../budget-query-keys'
import type { BudgetViewProps } from '../budget-view-props'
import { proposalState } from '../enums/proposal-state'
import { versionState } from '../enums/version-state'
import { BudgetVersionForm } from './budget-version-form'
import { BudgetAttachments } from './budget-attachments'

const blockingStates: ReadonlySet<string> = new Set([
  versionState.DRAFT,
  versionState.SENT,
  versionState.CHANGES_REQUESTED,
  versionState.APPROVED_AWAITING_ISSUE,
  versionState.APPROVED
])

async function findBlockingVersion(year: number, costCenterId: string, signal: AbortSignal) {
  let totalPages = 1
  for (let page = 1; page <= totalPages; page++) {
    const { data } = await budgetVersionList({ year, page, pageSize: 100 }, undefined, signal)
    if (!data) throw new Error('Missing budget version list')
    for (const version of data.items) {
      if (version.costCenter.id !== costCenterId || !blockingStates.has(version.state)) continue
      if (version.state !== versionState.DRAFT) return version
      // A detached draft still appears in the list but does not block a new version.
      const draft = (await budgetVersionGet(version.id, undefined, signal)).data?.version
      if (!draft) throw new Error('Missing budget version detail')
      if (draft.detachedAt === null && blockingStates.has(draft.state)) return draft
    }
    totalPages = data.pagination.totalPages
  }
  return null
}

export function BudgetProposalDetail({ itemId, onSelectTab }: BudgetViewProps & { itemId: string }) {
  const { t: translate, i18n } = useTranslation('financeBudget')
  const [dialog, setDialog] = useState<'return' | 'create'>()
  const [reason, setReason] = useState('')
  const [conflictingVersionId, setConflictingVersionId] = useState<string>()
  const [returnCycleLocked, setReturnCycleLocked] = useState(false)
  const query = useBudgetProposalGet(itemId)
  const proposal = query.data?.data?.proposal
  const year = proposal?.year
  const costCenterId = proposal?.costCenter.id
  const cycleQuery = useBudgetCycleGet(year ?? 0, {
    query: { enabled: year !== undefined && proposal?.state === proposalState.SUBMITTED, retry: false }
  })
  const canReturn =
    !returnCycleLocked &&
    !query.isError &&
    proposal?.state === proposalState.SUBMITTED &&
    cycleQuery.isSuccess &&
    cycleQuery.data?.data?.status === 'OPEN'
  const returnRefreshing = query.isFetching || cycleQuery.isFetching
  const blockerQuery = useQuery({
    queryKey: [...getBudgetVersionListQueryKey(), 'creation-blocker', year, costCenterId],
    enabled: year !== undefined && !!costCenterId,
    queryFn: ({ signal }) => findBlockingVersion(year ?? 0, costCenterId ?? '', signal),
    retry: false
  })
  const existingVersionId = conflictingVersionId ?? blockerQuery.data?.id
  const canCreate =
    proposal?.state === proposalState.SUBMITTED &&
    !existingVersionId &&
    !query.isError &&
    !query.isFetching &&
    blockerQuery.isSuccess &&
    !blockerQuery.isFetching
  const feedback = useFinanceFeedback(budgetQueryKeys(undefined, itemId), () => setDialog(undefined))
  const returnFeedback = useFinanceFeedback(
    [...budgetQueryKeys(undefined, itemId), ...(year === undefined ? [] : [getBudgetCycleGetQueryKey(year)])],
    () => setDialog(undefined)
  )
  const returnMutation = useBudgetProposalReturn({
    mutation: {
      ...returnFeedback,
      onError: async (error) => {
        const code = getFinanceErrorCode(error)
        if (code === 'BUDGET_CYCLE.LOCKED') setReturnCycleLocked(true)
        if (
          code === 'BUDGET_CYCLE.LOCKED' ||
          code === 'BUDGET_CYCLE.NOT_OPEN' ||
          code === 'BUDGET.PROPOSAL_CANNOT_RETURN' ||
          code === 'BUDGET.YEAR_ENDED'
        ) {
          setDialog(undefined)
        }
        await returnFeedback.onError(error)
      }
    }
  })
  const createMutation = useBudgetVersionCreate({
    mutation: {
      onError: async (error) => {
        const failure = isAxiosError<{ error?: { code?: string; details?: { versionId?: unknown } } }>(error)
          ? error.response?.data?.error
          : undefined
        if (failure?.code === 'BUDGET.VERSION_IN_FLIGHT' || failure?.code === 'BUDGET.CURRENT_EXISTS') {
          const versionId = failure.details?.versionId
          if (typeof versionId === 'string' && versionId) setConflictingVersionId(versionId)
          setDialog(undefined)
        }
        await feedback.onError(error)
      },
      onSuccess: async (result) => {
        await feedback.onSuccess(result)
        if (result.data?.version) onSelectTab?.('budget-negotiation', { id: result.data.version.id })
      }
    }
  })
  if (proposal && dialog === 'create' && !existingVersionId)
    return (
      <BudgetVersionForm
        initial={{
          base: { amount: (proposal.requestedAmount ?? proposal.total).amount }
        }}
        currency={proposal.total.currency}
        budgetYear={proposal.year}
        pending={createMutation.isPending}
        disabled={!canCreate}
        onClose={() => setDialog(undefined)}
        onSubmit={(figures) =>
          createMutation.mutate({
            data: {
              source: 'PROPOSAL',
              proposalId: itemId,
              base: figures.base,
              reserve: figures.reserve,
              reserveReason: figures.reserveReason ?? undefined
            }
          })
        }
      />
    )
  return (
    <FinancePage
      title={translate('proposals')}
      actions={
        <FinanceButton variant='ghost' onClick={() => onSelectTab?.('annual-proposals')}>
          <ArrowLeft aria-hidden className='size-4' strokeWidth={1.5} />
          {translate('back')}
        </FinanceButton>
      }
    >
      <FinanceQueryState query={query}>
        {proposal ? (
          <>
            <div className='flex flex-wrap items-center gap-2'>
              <h2 className='truncate text-lg font-semibold tracking-tight' title={proposal.costCenter.name}>
                {proposal.costCenter.name}
              </h2>
              <FinanceStatus value={proposal.state} />
            </div>
            <FinanceStatGrid>
              <FinanceStat label={translate('fields.year')} value={proposal.year} />
              <FinanceStat
                emphasis
                label={translate('fields.total')}
                value={formatMoney(proposal.requestedAmount ?? proposal.total, i18n.language)}
              />
            </FinanceStatGrid>
            {proposal.note && (
              <p className='rounded-lg border border-border/70 bg-surface-subtle/50 p-4 text-sm break-words [text-wrap:pretty]'>
                {proposal.note}
              </p>
            )}
            <dl className='grid gap-3 rounded-lg border border-border/70 bg-surface-subtle/50 p-4 text-sm sm:grid-cols-2'>
              {proposal.submittedBy && (
                <ProposalItem
                  label={translate('detail.submittedBy')}
                  value={`${proposal.submittedBy.fullName} (${proposal.submittedBy.employeeCode})`}
                />
              )}
              <ProposalItem
                label={translate('detail.submittedAt')}
                value={new Date(proposal.submittedAt).toLocaleString(i18n.language)}
              />
              {proposal.returned && (
                <>
                  <ProposalItem label={translate('detail.returnReason')} value={proposal.returned.reason} />
                  {proposal.returned.by && (
                    <ProposalItem
                      label={translate('detail.returnedBy')}
                      value={`${proposal.returned.by.fullName} (${proposal.returned.by.employeeCode})`}
                    />
                  )}
                  <ProposalItem
                    label={translate('detail.returnedAt')}
                    value={new Date(proposal.returned.at).toLocaleString(i18n.language)}
                  />
                </>
              )}
              {proposal.withdrawnAt && (
                <ProposalItem
                  label={translate('detail.withdrawnAt')}
                  value={new Date(proposal.withdrawnAt).toLocaleString(i18n.language)}
                />
              )}
              {proposal.closedAt && (
                <ProposalItem
                  label={translate('detail.closedAt')}
                  value={new Date(proposal.closedAt).toLocaleString(i18n.language)}
                />
              )}
            </dl>
            {(proposal.previousProposalId || proposal.successorProposalId) && (
              <div className='flex flex-wrap items-center gap-2 text-sm'>
                {proposal.previousProposalId && (
                  <>
                    <span className='text-muted-foreground'>{translate('detail.resubmissionOf')}</span>
                    <FinanceButton
                      variant='ghost'
                      onClick={() => onSelectTab?.('annual-proposals', { id: proposal.previousProposalId ?? '' })}
                    >
                      {translate('detail.openPrevious')}
                    </FinanceButton>
                  </>
                )}
                {proposal.successorProposalId && (
                  <FinanceButton
                    variant='ghost'
                    onClick={() => onSelectTab?.('annual-proposals', { id: proposal.successorProposalId ?? '' })}
                  >
                    {translate('detail.openSuccessor')}
                  </FinanceButton>
                )}
              </div>
            )}
            {(proposal.state === proposalState.SUBMITTED || existingVersionId) && (
              <div className='flex flex-wrap gap-2'>
                {existingVersionId ? (
                  <>
                    {!conflictingVersionId && blockerQuery.data && <FinanceStatus value={blockerQuery.data.state} />}
                    <FinanceButton
                      variant='primary'
                      onClick={() => onSelectTab?.('budget-negotiation', { id: existingVersionId })}
                    >
                      {translate('actions.openExistingVersion')}
                    </FinanceButton>
                  </>
                ) : (
                  <FinanceQueryState query={blockerQuery} skeletonRows={1}>
                    <FinanceButton variant='primary' disabled={!canCreate} onClick={() => setDialog('create')}>
                      {translate('actions.create')}
                    </FinanceButton>
                  </FinanceQueryState>
                )}
                {canReturn && (
                  <FinanceButton disabled={returnRefreshing} onClick={() => setDialog('return')}>
                    {translate('actions.return')}
                  </FinanceButton>
                )}
              </div>
            )}
            <BudgetAttachments target='proposal' ownerId={itemId} />
          </>
        ) : (
          <FinanceEmpty />
        )}
      </FinanceQueryState>
      {dialog === 'return' && canReturn && (
        <FinanceFormDialog
          title={translate('actions.return')}
          pending={returnMutation.isPending}
          onClose={() => setDialog(undefined)}
          submitLabel={translate('actions.confirmReturn')}
          submitDisabled={!reason.trim() || returnRefreshing}
          onSubmit={(event) => {
            event.preventDefault()
            if (canReturn && !returnRefreshing && !returnMutation.isPending && reason.trim()) {
              returnMutation.mutate({ id: itemId, data: { reason: reason.trim() } })
            }
          }}
        >
          <FinanceField required label={translate('fields.reason')} hint={translate('returnHint')}>
            <textarea
              required
              rows={4}
              maxLength={1000}
              className={financeInputClass}
              placeholder={translate('placeholders.returnReason')}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </FinanceField>
        </FinanceFormDialog>
      )}
    </FinancePage>
  )
}

function ProposalItem({ label, value }: { label: string; value: string }) {
  return (
    <div className='min-w-0'>
      <dt className='text-xs font-medium text-muted-foreground'>{label}</dt>
      <dd className='mt-1 break-words [text-wrap:pretty]'>{value}</dd>
    </div>
  )
}
