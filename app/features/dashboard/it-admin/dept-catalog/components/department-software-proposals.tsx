import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  getDepartmentSoftwareProposalListQueryKey,
  useDepartmentSoftwareProposalList
} from '~/shared/api/generated/operations/department-software-proposals/department-software-proposal-list'
import { departmentSoftwareProposalAccept } from '~/shared/api/generated/operations/department-software-proposals/department-software-proposal-accept'
import { departmentSoftwareProposalReject } from '~/shared/api/generated/operations/department-software-proposals/department-software-proposal-reject'
import { getDepartmentSoftwareListQueryKey } from '~/shared/api/generated/operations/department-software-list/department-software-list'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import type {
  DepartmentSoftwareProposalListResponseDtoDataItemsItem,
  DepartmentSoftwareProposalListState,
  DepartmentSoftwareProposalAcceptBody
} from '~/shared/api/generated/model/department-software-proposals'
import { useItFormat as useDashboardFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItField, ItFormDialog, itButtonClass, itInputClass, itPrimaryClass } from '../../shared/components/it-form'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { departmentSoftwareMutationKey } from '../department-software-mutation-key'
import { ProposalAcceptDialog } from './proposal-accept-dialog'
import { getItError } from '../../shared/hooks/it-errors'

const PROPOSAL_STATES: readonly DepartmentSoftwareProposalListState[] = ['PENDING', 'ACCEPTED', 'REJECTED']

export function DepartmentSoftwareProposals({ departmentId, canManage }: { departmentId: string; canManage: boolean }) {
  const { t: translate } = useTranslation('itDepartmentSoftware')
  const [urlParams, setUrlParams] = useSearchParams()
  const { formatDateTime } = useDashboardFormat()
  const [stateFilter, setStateFilter] = useState<DepartmentSoftwareProposalListState>('PENDING')
  const [page, setPage] = useState(() => Math.max(1, Number(urlParams.get('proposalPage')) || 1))
  const [rejectTarget, setRejectTarget] = useState<DepartmentSoftwareProposalListResponseDtoDataItemsItem | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [acceptTarget, setAcceptTarget] = useState<DepartmentSoftwareProposalListResponseDtoDataItemsItem | null>(null)

  const me = useMeGet()
  const myEmployeeId = me.data?.data?.employee?.id ?? ''

  const query = useDepartmentSoftwareProposalList({
    departmentId,
    state: stateFilter,
    page,
    pageSize: 20
  })

  const feedback = useItMutationFeedback([
    getDepartmentSoftwareProposalListQueryKey(),
    getDepartmentSoftwareListQueryKey(departmentId)
  ])

  const acceptMutation = useMutation({
    mutationKey: [...departmentSoftwareMutationKey(departmentId), 'accept'],
    retry: false,
    mutationFn: ({ proposalId, body }: { proposalId: string; body?: DepartmentSoftwareProposalAcceptBody }) =>
      departmentSoftwareProposalAccept(proposalId, body),
    onSuccess: async () => {
      closeAccept()
      await feedback.onSuccess()
    },
    onError: async (error) => {
      await feedback.onError(error)
    }
  })

  const rejectMutation = useMutation({
    mutationKey: [...departmentSoftwareMutationKey(departmentId), 'reject'],
    retry: false,
    mutationFn: ({ proposalId, reason }: { proposalId: string; reason: string }) =>
      departmentSoftwareProposalReject(proposalId, { reason }),
    onSuccess: async () => {
      setRejectTarget(null)
      setRejectReason('')
      await feedback.onSuccess()
    },
    onError: async (error) => {
      await feedback.onError(error)
    }
  })

  const items = query.data?.data?.items ?? []
  const resumedTarget =
    canManage && me.isSuccess && !me.isFetching && myEmployeeId
      ? items.find(
          (item) =>
            item.proposalId === urlParams.get('reviewProposal') &&
            item.kind === 'NEW_APPLICATION' &&
            item.state === 'PENDING' &&
            item.proposedBy.employeeId !== myEmployeeId
        )
      : undefined
  const activeAcceptTarget = acceptTarget ?? resumedTarget
  const currentAcceptTarget = items.find((item) => item.proposalId === activeAcceptTarget?.proposalId)
  function closeAccept() {
    setAcceptTarget(null)
    setUrlParams((previous) => {
      const next = new URLSearchParams(previous)
      next.delete('reviewProposal')
      return next
    })
  }
  const total = query.data?.data?.pagination.totalItems ?? 0
  const pending = acceptMutation.isPending || rejectMutation.isPending
  const stateLabels = translate('proposals.states', { returnObjects: true }) as Record<string, string>

  return (
    <section className='space-y-4'>
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <div>
          <h2 className='text-lg font-semibold'>{translate('proposals.title')}</h2>
          <p className='text-sm text-muted-foreground'>{translate('proposals.description')}</p>
        </div>
        <label className='grid gap-1 text-xs font-medium text-muted-foreground'>
          <span>{translate('proposals.stateFilter')}</span>
          <select
            className={itInputClass}
            value={stateFilter}
            onChange={(event) => {
              setStateFilter(event.target.value as DepartmentSoftwareProposalListState)
              setPage(1)
            }}
          >
            {PROPOSAL_STATES.map((value) => (
              <option key={value} value={value}>
                {stateLabels[value] ?? value}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ItQueryState query={query}>
        {items.length ? (
          <div className='divide-y divide-border rounded-lg border border-border bg-surface'>
            {items.map((proposal) => {
              const title = `${proposal.applicationName ?? proposal.intake?.softwareName ?? translate('wholeApplication')} · ${proposal.planName ?? translate('wholeApplication')}`
              const isOwn = Boolean(myEmployeeId && proposal.proposedBy.employeeId === myEmployeeId)
              const canDecide =
                canManage && me.isSuccess && !me.isFetching && !!myEmployeeId && proposal.state === 'PENDING' && !isOwn
              return (
                <article key={proposal.proposalId} className='flex flex-wrap items-start justify-between gap-4 p-4'>
                  <div className='min-w-0 flex-1 space-y-1'>
                    <div className='flex flex-wrap items-center gap-2'>
                      <h3 className='break-words font-medium'>{title}</h3>
                      <span className='rounded-md border border-border/70 bg-surface-subtle px-2 py-0.5 text-xs font-medium text-muted-foreground'>
                        {stateLabels[proposal.state] ?? proposal.state}
                      </span>
                    </div>
                    <p className='whitespace-pre-wrap text-sm text-foreground'>
                      <span className='text-muted-foreground'>{translate('proposals.reason')}:</span> {proposal.reason}
                    </p>
                    {proposal.decisionReason && (
                      <p className='whitespace-pre-wrap text-sm text-danger-ink'>
                        <span className='font-medium'>{translate('proposals.decisionReason')}:</span>{' '}
                        {proposal.decisionReason}
                      </p>
                    )}
                    <p className='text-xs text-muted-foreground'>
                      {translate('proposals.proposedBy')}: {proposal.proposedBy.fullName} (
                      {proposal.proposedBy.employeeCode}){' · '}
                      {translate('proposals.proposedAt')}: {formatDateTime(proposal.proposedAt)}
                    </p>
                    {proposal.state === 'PENDING' && isOwn && (
                      <p className='text-xs text-warning-ink'>{translate('proposals.ownProposalBlocked')}</p>
                    )}
                  </div>
                  {canDecide && (
                    <div className='flex shrink-0 flex-wrap gap-2'>
                      <button
                        type='button'
                        className={itPrimaryClass}
                        disabled={pending}
                        onClick={() =>
                          proposal.kind === 'NEW_APPLICATION'
                            ? setAcceptTarget(proposal)
                            : acceptMutation.mutate({ proposalId: proposal.proposalId })
                        }
                      >
                        {translate('proposals.accept')}
                      </button>
                      <button
                        type='button'
                        className={itButtonClass}
                        disabled={pending}
                        onClick={() => {
                          setRejectTarget(proposal)
                          setRejectReason('')
                        }}
                      >
                        {translate('proposals.reject')}
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        ) : (
          <p role='status' className='p-6 text-sm text-muted-foreground'>
            {translate('proposals.empty')}
          </p>
        )}
      </ItQueryState>

      <ItPagination page={page} pageSize={20} total={total} onChange={setPage} />

      {activeAcceptTarget && (
        <ProposalAcceptDialog
          proposal={activeAcceptTarget}
          page={page}
          canAct={
            canManage &&
            me.isSuccess &&
            !me.isFetching &&
            !!myEmployeeId &&
            !query.isFetching &&
            !query.isError &&
            currentAcceptTarget?.state === 'PENDING' &&
            activeAcceptTarget.proposedBy.employeeId !== myEmployeeId
          }
          pending={acceptMutation.isPending}
          errorCode={getItError(acceptMutation.error).code}
          onEdit={() => acceptMutation.reset()}
          onClose={() => {
            if (!acceptMutation.isPending) closeAccept()
          }}
          onSubmit={(body) => acceptMutation.mutate({ proposalId: activeAcceptTarget.proposalId, body })}
        />
      )}

      {rejectTarget && (
        <ItFormDialog
          title={translate('proposals.rejectTitle')}
          onClose={() => {
            if (!rejectMutation.isPending) setRejectTarget(null)
          }}
          pending={rejectMutation.isPending}
          danger
          submitLabel={translate('proposals.rejectConfirm')}
          submitDisabled={!rejectReason.trim() || rejectReason.trim().length > 500}
          onSubmit={(event) => {
            event.preventDefault()
            const trimmed = rejectReason.trim()
            if (!trimmed || trimmed.length > 500 || rejectMutation.isPending) return
            rejectMutation.mutate({ proposalId: rejectTarget.proposalId, reason: trimmed })
          }}
        >
          <p className='text-sm font-medium text-foreground'>
            {rejectTarget.applicationName} · {rejectTarget.planName ?? translate('wholeApplication')}
          </p>
          <ItField
            label={translate('proposals.rejectReasonLabel')}
            hint={translate('proposals.rejectReasonHint')}
            required
          >
            <textarea
              className={itInputClass}
              rows={3}
              required
              minLength={1}
              maxLength={500}
              value={rejectReason}
              disabled={rejectMutation.isPending}
              onChange={(event) => setRejectReason(event.target.value)}
            />
          </ItField>
        </ItFormDialog>
      )}
    </section>
  )
}
