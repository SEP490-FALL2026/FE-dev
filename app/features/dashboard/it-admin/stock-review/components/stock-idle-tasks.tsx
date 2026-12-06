import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type {
  StockIdleTaskListParams,
  StockIdleTaskListResponseDtoDataItemsItem
} from '~/shared/api/generated/model/stock-idle-tasks'
import { StockIdleTaskListMine } from '~/shared/api/generated/model/stock-idle-tasks/stockIdleTaskListMine'
import { MeResponseDtoDataRolesItem } from '~/shared/api/generated/model/me/meResponseDtoDataRolesItem'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { useStockIdleTaskList } from '~/shared/api/generated/operations/stock-idle-tasks/stock-idle-task-list'
import { WorkspaceDataTable } from '~/shared/ui/workspace-data-table'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { itButtonClass } from '../../shared/components/it-form'
import { ItPagination } from '../../shared/components/it-pagination'
import { useItFormat } from '../../shared/hooks/use-it-format'
import { StockTaskState } from '../enums/stock-task-state'
import { stockTaskQuery } from '../stock-task-query'
import { StockQueryFeedback } from './stock-query-feedback'
import { StockRatio } from './stock-ratio'
import { StockSubject } from './stock-subject'
import { StockTaskOutcomeDialog } from './stock-task-outcome-dialog'
import { StockTaskResult } from './stock-task-result'

const ALL = 'all'

type TaskFilters = Pick<StockIdleTaskListParams, 'state' | 'month' | 'mine'>

export function StockIdleTasks({
  page,
  filters,
  selectedId,
  monthOptions,
  onChangeFilters,
  onChangePage,
  onClearSelected
}: {
  page: number
  filters: TaskFilters
  selectedId?: string
  monthOptions: readonly { value: string; label: string }[]
  onChangeFilters: (filters: TaskFilters) => void
  onChangePage: (page: number) => void
  onClearSelected: () => void
}) {
  const { t: translate } = useTranslation('itStock')
  const { formatDate, formatMonthYear } = useItFormat()
  const [editing, setEditing] = useState<StockIdleTaskListResponseDtoDataItemsItem>()
  const profile = useMeGet()
  const employeeId =
    profile.isSuccess && !profile.isFetching && profile.data?.data?.roles.includes(MeResponseDtoDataRolesItem.IT_ADMIN)
      ? profile.data.data.employee?.id
      : undefined
  const list = useStockIdleTaskList({ ...filters, page, pageSize: 20 }, { query: { enabled: !selectedId } })
  const selected = useQuery({
    ...stockTaskQuery(selectedId ?? '', { month: filters.month, mine: filters.mine }),
    enabled: !!selectedId
  })
  const active = selectedId ? selected : list
  const data = list.data?.data
  const items = selectedId ? (selected.data ? [selected.data] : []) : (data?.items ?? [])
  const canEdit = (task: StockIdleTaskListResponseDtoDataItemsItem) =>
    !!employeeId && !active.isFetching && task.state === StockTaskState.OPEN && task.assignee?.employeeId === employeeId

  return (
    <>
      {selectedId ? (
        <button type='button' className={itButtonClass} onClick={onClearSelected}>
          {translate('backToTasks')}
        </button>
      ) : (
        <div className='grid min-w-0 gap-3 sm:grid-cols-3'>
          <ItChoiceSelect
            label={translate('taskState')}
            value={filters.state ?? ALL}
            options={[
              { value: ALL, label: translate('allStates') },
              ...Object.values(StockTaskState).map((value) => ({ value, label: translate(`states.${value}`) }))
            ]}
            onChange={(state) =>
              onChangeFilters({ state: Object.values(StockTaskState).find((value) => value === state) })
            }
          />
          <ItChoiceSelect
            label={translate('taskMonth')}
            value={filters.month ?? ALL}
            options={[{ value: ALL, label: translate('allMonths') }, ...monthOptions]}
            onChange={(month) => onChangeFilters({ month: month === ALL ? undefined : month })}
          />
          <ItChoiceSelect
            label={translate('assignment')}
            value={filters.mine ?? StockIdleTaskListMine.true}
            options={[
              { value: StockIdleTaskListMine.true, label: translate('myTasks') },
              { value: StockIdleTaskListMine.false, label: translate('allAssignees') }
            ]}
            onChange={(mine) =>
              onChangeFilters({
                mine: mine === StockIdleTaskListMine.false ? StockIdleTaskListMine.false : StockIdleTaskListMine.true
              })
            }
          />
        </div>
      )}
      <StockQueryFeedback query={active}>
        {items.length ? (
          <div className='min-w-0 rounded-lg border border-border/70 bg-surface'>
            <WorkspaceDataTable
              items={items}
              rowKey={(task) => task.id}
              label={translate('tasks')}
              actionLabel={translate('record')}
              renderAction={
                items.some(canEdit)
                  ? (task) =>
                      canEdit(task) ? (
                        <button
                          type='button'
                          className={`${itButtonClass} whitespace-normal`}
                          onClick={() => setEditing(task)}
                        >
                          {translate('record')}
                        </button>
                      ) : null
                  : undefined
              }
              columns={[
                {
                  key: 'subject',
                  label: translate('subject'),
                  render: ({ subject, month, ratioPercent }) => (
                    <div className='space-y-1.5'>
                      <StockSubject subject={subject} />
                      <p className='font-mono text-xs text-muted-foreground tabular-nums'>
                        {formatMonthYear(month)}
                        {' · '}
                        <StockRatio ratio={ratioPercent} />
                      </p>
                    </div>
                  )
                },
                {
                  key: 'assignee',
                  label: translate('assignment'),
                  render: ({ assignee }) => assignee?.fullName ?? translate('unknown')
                },
                {
                  key: 'due',
                  label: translate('due'),
                  align: 'right',
                  render: ({ dueOn, overdue, state }) => (
                    <>
                      <p>{formatDate(dueOn)}</p>
                      {overdue && state === StockTaskState.OPEN && (
                        <p className='mt-1 font-sans text-xs font-medium text-danger'>{translate('overdue')}</p>
                      )}
                    </>
                  )
                },
                {
                  key: 'state',
                  label: translate('taskState'),
                  render: ({ state }) => translate(`states.${state}`, { defaultValue: translate('unknown') })
                },
                {
                  key: 'result',
                  label: translate('outcome'),
                  render: (task) => <StockTaskResult task={task} />
                }
              ]}
            />
          </div>
        ) : (
          <p role='status' className='rounded-lg border border-border/70 bg-surface p-6 text-sm text-muted-foreground'>
            {translate(selectedId ? 'taskUnavailable' : 'emptyTasks')}
          </p>
        )}
      </StockQueryFeedback>
      {!selectedId && data && !list.isError && (
        <ItPagination
          page={page}
          pageSize={data.pagination.pageSize}
          total={data.pagination.totalItems}
          disabled={list.isFetching}
          onChange={onChangePage}
        />
      )}
      {editing && (
        <StockTaskOutcomeDialog task={editing} employeeId={employeeId} onClose={() => setEditing(undefined)} />
      )}
    </>
  )
}
