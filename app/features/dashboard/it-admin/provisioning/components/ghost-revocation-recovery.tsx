import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { RecommendationPageResponseDtoDataItemsItem, TaskResponseDtoDataTask } from '~/shared/api/generated/model'
import {
  ghostSeatRecommendationList,
  getGhostSeatRecommendationListQueryKey
} from '~/shared/api/generated/operations/ghost-seats/ghost-seat-recommendation-list'
import {
  ghostSeatRecommendationGet,
  getGhostSeatRecommendationGetQueryKey
} from '~/shared/api/generated/operations/ghost-seats/ghost-seat-recommendation-get'
import { ghostSeatRecommendationReclaim } from '~/shared/api/generated/operations/ghost-seats/ghost-seat-recommendation-reclaim'
import {
  getProvisioningTaskListQueryKey,
  getProvisioningTaskGetQueryKey
} from '~/shared/api/generated/operations/provisioning-tasks'
import { ItQueryState } from '../../shared/components/it-query-state'
import { ItFormDialog, itButtonClass } from '../../shared/components/it-form'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { canOperateTask } from '../task-actions'

export function GhostRevocationRecovery({
  task,
  actorEmployeeId,
  onOpened
}: {
  task: TaskResponseDtoDataTask
  actorEmployeeId?: string
  onOpened: (taskId: string) => void
}) {
  const { t } = useTranslation('itOptimization')
  const [confirm, setConfirm] = useState(false)
  const params = { employeeId: task.beneficiary?.employeeId, applicationId: task.plan?.applicationId, pageSize: 100 }
  const recommendations = useQuery({
    queryKey: [...getGhostSeatRecommendationListQueryKey(params), 'task-recovery', task.id, task.assignmentId],
    queryFn: async ({ signal }) => {
      const items: RecommendationPageResponseDtoDataItemsItem[] = []
      let page = 1
      let totalPages: number
      do {
        const result = await ghostSeatRecommendationList({ ...params, page }, undefined, signal)
        if (!result.data) throw new Error('Missing recommendations page')
        items.push(...result.data.items)
        totalPages = result.data.pagination.totalPages
        page++
      } while (page <= totalPages)
      return items.filter(
        (item) =>
          item.assignmentId === task.assignmentId &&
          item.revocationTaskId === task.id &&
          (item.group === 'G3' || item.group === 'G4') &&
          item.state === 'RECLAIM_DECIDED' &&
          item.canReclaim
      )
    },
    enabled: !!task.beneficiary && !!task.plan,
    retry: false
  })
  const target = recommendations.data?.length === 1 ? recommendations.data[0] : undefined
  const detail = useQuery({
    queryKey: getGhostSeatRecommendationGetQueryKey(target?.id ?? ''),
    queryFn: () => ghostSeatRecommendationGet(target!.id),
    enabled: !!target && confirm
  })
  const otherAccountDays = detail.data?.data?.recommendation.evidence.otherAccountDays
  const feedback = useItMutationFeedback([
    getProvisioningTaskListQueryKey(),
    getProvisioningTaskGetQueryKey(task.id),
    getGhostSeatRecommendationListQueryKey(),
    getGhostSeatRecommendationGetQueryKey(target?.id ?? '')
  ])
  const reopen = useMutation({
    mutationFn: async () => {
      if (!target || !canOperateTask(task, actorEmployeeId)) throw new Error('Recovery unavailable')
      const fresh = (await ghostSeatRecommendationGet(target.id)).data?.recommendation
      if (
        !fresh?.canReclaim ||
        fresh.revocationTaskId !== task.id ||
        fresh.assignmentId !== task.assignmentId ||
        fresh.state !== 'RECLAIM_DECIDED' ||
        (fresh.group !== 'G3' && fresh.group !== 'G4')
      ) {
        await recommendations.refetch()
        throw new Error('Recovery unavailable')
      }
      return ghostSeatRecommendationReclaim(target.id)
    },
    onError: async (error) => {
      await feedback.onError(error)
      await recommendations.refetch()
    },
    onSuccess: async (response) => {
      await feedback.onSuccess(response)
      setConfirm(false)
      if (response.data?.taskId) onOpened(response.data.taskId)
    }
  })
  const ready =
    !!target && !recommendations.isFetching && !recommendations.isError && canOperateTask(task, actorEmployeeId)
  if (!task.beneficiary || !task.plan) return <p className='text-sm text-muted-foreground'>{t('reopenUnavailable')}</p>
  return (
    <section className='space-y-3'>
      <ItQueryState query={recommendations}>
        <p className='text-sm text-muted-foreground'>{target ? t('reopenHint') : t('reopenUnavailable')}</p>
        {target && (
          <button
            type='button'
            className={itButtonClass}
            disabled={!ready || reopen.isPending}
            onClick={() => setConfirm(true)}
          >
            {t('reopenRevocation')}
          </button>
        )}
      </ItQueryState>
      {confirm && (
        <ItFormDialog
          title={t('reopenRevocation')}
          pending={reopen.isPending}
          onClose={() => setConfirm(false)}
          submitLabel={t('confirm')}
          submitDisabled={!ready}
          onSubmit={(event) => {
            event.preventDefault()
            if (ready && !reopen.isPending) reopen.mutate()
          }}
        >
          <p>{t('reopenHint')}</p>
          {typeof otherAccountDays === 'number' && Number.isFinite(otherAccountDays) && (
            <p>
              {t('otherAccountDays')}: {t('optimization.days', { count: otherAccountDays })}
            </p>
          )}
        </ItFormDialog>
      )}
    </section>
  )
}
