import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import {
  DeviceReturnTaskListOverdue,
  DeviceReturnTaskListScope,
  DeviceReturnTaskListState,
  type DeviceReturnTaskPageResponseDtoDataItemsItem
} from '~/shared/api/generated/model/device-return-tasks'
import { useDeviceReturnTaskList } from '~/shared/api/generated/operations/device-return-tasks/device-return-task-list'
import { useItFormat as useWorkspaceFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { itButtonClass } from '../../shared/components/it-form'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { useDeviceAccess } from '../hooks/use-device-access'
import { DeviceReturnCompletion } from './device-return-completion'

export function DeviceReturnQueue({ onOpenDevice }: { onOpenDevice?: (deviceId: string) => void }) {
  const { t: translate } = useTranslation('itDevices')
  const { formatDate } = useWorkspaceFormat()
  const access = useDeviceAccess()
  const [searchParams, setSearchParams] = useSearchParams()
  const scope =
    Object.values(DeviceReturnTaskListScope).find((value) => value === searchParams.get('returnScope')) ??
    DeviceReturnTaskListScope.MINE
  const state =
    Object.values(DeviceReturnTaskListState).find((value) => value === searchParams.get('returnState')) ??
    DeviceReturnTaskListState.OPEN
  const overdue =
    Object.values(DeviceReturnTaskListOverdue).find((value) => value === searchParams.get('returnOverdue')) ?? ''
  const requestedPage = Number(searchParams.get('returnPage'))
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  function update(key: 'returnScope' | 'returnState' | 'returnOverdue' | 'returnPage', value: string) {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (key !== 'returnPage') next.delete('returnPage')
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true }
    )
  }
  const [selectedTask, setSelectedTask] = useState<DeviceReturnTaskPageResponseDtoDataItemsItem>()

  const query = useDeviceReturnTaskList({
    scope,
    state,
    ...(overdue ? { overdue } : {}),
    page,
    pageSize: 20
  })
  const data = query.data?.data

  return (
    <div className='space-y-4'>
      <p className='text-sm text-muted-foreground'>{translate('returnNotBlockingOffboarding')}</p>
      <div className='soft-panel grid gap-x-4 gap-y-2 p-4 sm:grid-cols-3'>
        <ItChoiceSelect
          label={translate('returnScope')}
          value={scope}
          options={Object.values(DeviceReturnTaskListScope).map((value) => ({
            value,
            label: translate(`returnScopes.${value}`)
          }))}
          onChange={(value) => update('returnScope', value)}
        />
        <ItChoiceSelect
          label={translate('returnState')}
          value={state}
          options={Object.values(DeviceReturnTaskListState).map((value) => ({
            value,
            label: translate(`returnStates.${value}`)
          }))}
          onChange={(value) => update('returnState', value)}
        />
        <ItChoiceSelect
          label={translate('returnOverdueFilter')}
          value={overdue}
          options={[
            { value: '', label: translate('returnStates.ALL') },
            { value: DeviceReturnTaskListOverdue.true, label: translate('returnOverdueOnly') },
            { value: DeviceReturnTaskListOverdue.false, label: translate('returnOnTimeOnly') }
          ]}
          onChange={(value) => update('returnOverdue', value)}
        />
      </div>
      <ItQueryState query={query}>
        {data?.items.length ? (
          <div className='overflow-x-auto rounded-lg border border-border bg-surface'>
            <table className='w-full text-sm md:min-w-[54rem] device-return-table'>
              <thead className='border-b border-border text-xs text-muted-foreground'>
                <tr>
                  <th className='px-4 py-3 text-left font-medium'>{translate('assetCode')}</th>
                  <th className='px-4 py-3 text-left font-medium'>{translate('holderEmployeeId')}</th>
                  <th className='px-4 py-3 text-left font-medium'>{translate('returnDepartment')}</th>
                  <th className='px-4 py-3 text-right font-medium'>{translate('returnDueOn')}</th>
                  <th className='px-4 py-3 text-left font-medium'>{translate('returnActingIt')}</th>
                  <th className='px-4 py-3 text-left font-medium'>{translate('returnState')}</th>
                  <th className='px-4 py-3 text-right font-medium md:sticky md:right-0 md:bg-surface'>
                    {translate('deviceActions')}
                  </th>
                </tr>
              </thead>
              <tbody className='divide-y divide-border/40'>
                {data.items.map((task) => {
                  const canComplete = access.canCompleteTask(task)
                  return (
                    <tr key={task.id} className='hover:bg-surface-subtle/50'>
                      <td className='px-4 py-3'>
                        {onOpenDevice ? (
                          <button
                            type='button'
                            className='min-h-11 min-w-11 font-mono font-medium text-primary-ink md:min-h-0 underline-offset-4 hover:underline'
                            onClick={() => onOpenDevice(task.device.id)}
                          >
                            {task.device.assetCode}
                          </button>
                        ) : (
                          <span className='font-medium'>{task.device.assetCode}</span>
                        )}
                        <p className='text-xs text-muted-foreground'>{task.device.hostname}</p>
                      </td>
                      <td className='px-4 py-3'>
                        <p>{task.employee.fullName}</p>
                        <p className='text-xs text-muted-foreground'>{task.employee.employeeCode}</p>
                      </td>
                      <td className='px-4 py-3' data-label={translate('returnDepartment')}>
                        {task.department?.name ?? translate('noData')}
                      </td>
                      <td className='px-4 py-3 text-right font-mono tabular-nums' data-label={translate('returnDueOn')}>
                        {formatDate(task.dueOn)}
                        {task.overdue && (
                          <span className='ml-2 inline-flex rounded bg-danger/10 px-1.5 py-0.5 text-xs font-sans text-danger'>
                            {translate('stopOverdue')}
                          </span>
                        )}
                      </td>
                      <td className='px-4 py-3' data-label={translate('returnActingIt')}>
                        {task.waiting ? (
                          <span className='text-xs text-warning-ink'>{translate('returnWaitingNotice')}</span>
                        ) : task.actingItAdmins.length ? (
                          task.actingItAdmins.map((admin) => admin.fullName).join(', ')
                        ) : (
                          translate('noData')
                        )}
                      </td>
                      <td className='px-4 py-3' data-label={translate('returnState')}>
                        {translate(`returnStates.${task.state}`, { defaultValue: translate('unknown') })}
                      </td>
                      <td className='px-4 py-3 text-right md:sticky md:right-0 md:bg-surface'>
                        {task.state === 'OPEN' && canComplete && (
                          <button type='button' className={itButtonClass} onClick={() => setSelectedTask(task)}>
                            {translate('completeReturnTask')}
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
      {data && (
        <ItPagination
          page={page}
          total={data.pagination.totalItems}
          pageSize={20}
          onChange={(nextPage) => update('returnPage', String(nextPage))}
          disabled={query.isFetching}
        />
      )}
      {selectedTask && <DeviceReturnCompletion task={selectedTask} onClose={() => setSelectedTask(undefined)} />}
    </div>
  )
}
