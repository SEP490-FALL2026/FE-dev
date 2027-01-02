import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  getAssignmentExpiryQueueListQueryKey,
  assignmentExpiryQueueList,
  assignmentExpiryStartRevocation
} from '~/shared/api/generated/operations/assignment-expiry'
import type {
  AssignmentExpiryQueueListParams,
  ExpiryQueuePageResponseDtoDataItemsItem
} from '~/shared/api/generated/model'
import { ItFormDialog, itButtonClass } from '../../shared/components/it-form'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { getItError } from '../../shared/hooks/it-errors'
import { ExpiryStatus } from '../enums/expiry-status'
import {
  provisioningTaskList,
  getProvisioningTaskListQueryKey
} from '~/shared/api/generated/operations/provisioning-tasks'
import { ProvisioningTaskListStatus } from '~/shared/api/generated/model/provisioning-tasks/provisioningTaskListStatus'
import { TaskScope } from '../enums/task-scope'
import { allProvisioningPages, useProvisioningDepartments } from '../hooks/use-provisioning-departments'

export function ProvisioningExpiryQueue({ onOpenTask }: { onOpenTask: (id: string) => void }) {
  const { t: translate } = useTranslation('itProvisioning')
  const [params, setParams] = useState<AssignmentExpiryQueueListParams>({ page: 1, pageSize: 20 })
  const [selected, setSelected] = useState<ExpiryQueuePageResponseDtoDataItemsItem | null>(null)
  const [checking, setChecking] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const submitLock = useRef(false)
  const query = useQuery({
    queryKey: getAssignmentExpiryQueueListQueryKey(params),
    queryFn: () => assignmentExpiryQueueList(params)
  })
  const feedback = useItMutationFeedback([['it-provisioning'], getAssignmentExpiryQueueListQueryKey()], () =>
    setSelected(null)
  )
  const mutation = useMutation({
    mutationFn: () => assignmentExpiryStartRevocation(selected!.assignmentId),
    ...feedback,
    retry: false,
    onError: async (error) => {
      if (getItError(error).key === 'unknownOutcome') setUncertain(true)
      await feedback.onError(error)
    },
    onSettled: () => {
      submitLock.current = false
    }
  })
  const data = query.data?.data
  const { departments, me } = useProvisioningDepartments()
  const inCharge = (item: ExpiryQueuePageResponseDtoDataItemsItem) =>
    departments.isSuccess &&
    !departments.isFetching &&
    departments.data.some((entry) => entry.id === item.department?.id)
  // The expiry queue is company-wide. Only scope ALL includes every task this IT admin can read.
  const statuses = Object.values(ProvisioningTaskListStatus).filter((status) =>
    data?.items.some((item) => item.revocation?.status === status)
  )
  const tasks = useQuery({
    queryKey: [...getProvisioningTaskListQueryKey(), 'expiry', me.data?.data?.appUserId, statuses],
    enabled: !!me.data?.data?.appUserId && statuses.length > 0,
    queryFn: async ({ signal }) => {
      const ids = []
      for (const status of statuses) {
        const items = await allProvisioningPages((page) =>
          provisioningTaskList({ scope: TaskScope.ALL, status, page, pageSize: 100 }, undefined, signal)
        )
        ids.push(...items.map((task) => task.id))
      }
      return ids
    }
  })
  const readable = new Set(tasks.isSuccess ? tasks.data : [])
  const current = data?.items.find((item) => item.assignmentId === selected?.assignmentId)
  const canStart =
    !!current &&
    inCharge(current) &&
    current.status === ExpiryStatus.READY_TO_REVOKE &&
    !current.revocation &&
    !query.isFetching &&
    !query.isError &&
    !uncertain
  return (
    <div className='space-y-4'>
      <div className='grid gap-3 sm:grid-cols-2 [&>.it-form-field]:row-span-3 [&>.it-form-field]:grid-rows-subgrid'>
        <ItChoiceSelect
          label={translate('status')}
          value={params.status ?? ''}
          options={[
            { value: '', label: translate('allStatuses') },
            ...Object.values(ExpiryStatus).map((value) => ({ value, label: translate(`expiryValues.${value}`) }))
          ]}
          onChange={(value) =>
            setParams((previous) => ({
              ...previous,
              page: 1,
              status: Object.values(ExpiryStatus).find((status) => status === value)
            }))
          }
        />
      </div>
      {departments.isError && <ItQueryState query={departments}>{null}</ItQueryState>}
      {tasks.isError && <ItQueryState query={tasks}>{null}</ItQueryState>}
      <ItQueryState query={query}>
        {data?.items.length ? (
          <div className='space-y-3'>
            {data.items.map((item) => (
              <article
                key={item.assignmentId}
                className='flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4'
              >
                <div className='space-y-1'>
                  <h2 className='font-medium'>
                    {item.plan.applicationName} · {item.plan.planName}
                  </h2>
                  <p className='text-sm'>
                    {item.employee.fullName} · {item.department?.name ?? translate('noDepartment')}
                  </p>
                  <p className='text-sm text-muted-foreground'>
                    {translate(`expiryValues.${item.status}`, { defaultValue: translate('unavailable') })} ·{' '}
                    {translate('overdueDays', { count: item.daysOverdue })}
                  </p>
                  {item.handover && (
                    <p className='text-sm text-muted-foreground'>
                      {translate('handover.title')}:{' '}
                      {translate(`handover.values.${item.handover.status}`, { defaultValue: translate('unavailable') })}{' '}
                      · {translate(`handover.values.${item.handover.role}`, { defaultValue: translate('unavailable') })}
                    </p>
                  )}
                </div>
                {item.revocation
                  ? readable.has(item.revocation.taskId) && (
                      <button className={itButtonClass} onClick={() => onOpenTask(item.revocation!.taskId)}>
                        {translate('viewRevocationTask')}
                      </button>
                    )
                  : inCharge(item) &&
                    item.status === ExpiryStatus.READY_TO_REVOKE && (
                      <button
                        className={itButtonClass}
                        onClick={() => {
                          setUncertain(false)
                          setSelected(item)
                        }}
                      >
                        {translate('startRevocation')}
                      </button>
                    )}
              </article>
            ))}
          </div>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
      {data && (
        <ItPagination
          page={params.page ?? 1}
          pageSize={20}
          total={data.pagination.totalItems}
          onChange={(page) => setParams((previous) => ({ ...previous, page }))}
        />
      )}
      {selected && (
        <ItFormDialog
          title={translate('startRevocation')}
          pending={mutation.isPending || checking}
          onClose={() => setSelected(null)}
          submitLabel={translate('confirm')}
          submitDisabled={!canStart}
          onSubmit={async (event) => {
            event.preventDefault()
            if (!canStart || mutation.isPending || checking || submitLock.current) return
            submitLock.current = true
            setChecking(true)
            let started = false
            try {
              const refreshed = await query.refetch()
              const fresh = refreshed.data?.data?.items.find((item) => item.assignmentId === selected.assignmentId)
              if (
                !refreshed.isError &&
                fresh?.status === ExpiryStatus.READY_TO_REVOKE &&
                !fresh.revocation &&
                inCharge(fresh)
              ) {
                started = true
                mutation.mutate()
              }
            } finally {
              if (!started) submitLock.current = false
              setChecking(false)
            }
          }}
        >
          <p className='text-sm'>{translate('expiryConfirm')}</p>
          {!canStart && (
            <p role='status' className='text-sm text-muted-foreground'>
              {translate(uncertain ? 'grantUnknownOutcome' : 'expiryChanged')}
            </p>
          )}
        </ItFormDialog>
      )}
    </div>
  )
}
