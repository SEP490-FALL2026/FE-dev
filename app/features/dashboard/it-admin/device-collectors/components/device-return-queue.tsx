import { useState } from 'react'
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
  const [scope, setScope] = useState<DeviceReturnTaskListScope>(DeviceReturnTaskListScope.MINE)
  const [state, setState] = useState<DeviceReturnTaskListState>(DeviceReturnTaskListState.OPEN)
  const [overdue, setOverdue] = useState<DeviceReturnTaskListOverdue | ''>('')
  const [page, setPage] = useState(1)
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
      <div className='soft-panel grid gap-4 p-4 sm:grid-cols-3'>
        <ItChoiceSelect
          label={translate('returnScope')}
          value={scope}
          options={Object.values(DeviceReturnTaskListScope).map((value) => ({
            value,
            label: translate(`returnScopes.${value}`)
          }))}
          onChange={(value) => {
            setScope(value as DeviceReturnTaskListScope)
            setPage(1)
          }}
        />
        <ItChoiceSelect
          label={translate('returnState')}
          value={state}
          options={Object.values(DeviceReturnTaskListState).map((value) => ({
            value,
            label: translate(`returnStates.${value}`)
          }))}
          onChange={(value) => {
            setState(value as DeviceReturnTaskListState)
            setPage(1)
          }}
        />
        <ItChoiceSelect
          label={translate('returnOverdueFilter')}
          value={overdue}
          options={[
            { value: '', label: translate('all') },
            { value: DeviceReturnTaskListOverdue.true, label: translate('returnOverdueOnly') },
            { value: DeviceReturnTaskListOverdue.false, label: translate('returnOnTimeOnly') }
          ]}
          onChange={(value) => {
            setOverdue(value as DeviceReturnTaskListOverdue | '')
            setPage(1)
          }}
        />
      </div>
      <ItQueryState query={query}>
        {data?.items.length ? (
          <div className='overflow-x-auto rounded-lg border border-border bg-surface'>
            <table className='w-full text-sm'>
              <thead className='border-b border-border text-xs text-muted-foreground'>
                <tr>
                  <th className='px-4 py-3 text-left font-medium'>{translate('assetCode')}</th>
                  <th className='px-4 py-3 text-left font-medium'>{translate('holderEmployeeId')}</th>
                  <th className='px-4 py-3 text-left font-medium'>{translate('returnDepartment')}</th>
                  <th className='px-4 py-3 text-left font-medium'>{translate('returnDueOn')}</th>
                  <th className='px-4 py-3 text-left font-medium'>{translate('returnActingIt')}</th>
                  <th className='px-4 py-3 text-left font-medium'>{translate('returnState')}</th>
                  <th className='px-4 py-3 text-right font-medium'>{translate('deviceActions')}</th>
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
                            className='font-medium text-primary-ink underline-offset-4 hover:underline'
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
                      <td className='px-4 py-3'>{task.department?.name ?? translate('noData')}</td>
                      <td className='px-4 py-3 font-mono tabular-nums'>
                        {formatDate(task.dueOn)}
                        {task.overdue && (
                          <span className='ml-2 inline-flex rounded bg-danger/10 px-1.5 py-0.5 text-xs font-sans text-danger'>
                            {translate('stopOverdue')}
                          </span>
                        )}
                      </td>
                      <td className='px-4 py-3'>
                        {task.waiting ? (
                          <span className='text-xs text-warning-ink'>{translate('returnWaitingNotice')}</span>
                        ) : task.actingItAdmins.length ? (
                          task.actingItAdmins.map((admin) => admin.fullName).join(', ')
                        ) : (
                          translate('noData')
                        )}
                      </td>
                      <td className='px-4 py-3'>
                        {translate(`returnStates.${task.state}`, { defaultValue: translate('unknown') })}
                      </td>
                      <td className='px-4 py-3 text-right'>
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
          onChange={setPage}
          disabled={query.isFetching}
        />
      )}
      {selectedTask && <DeviceReturnCompletion task={selectedTask} onClose={() => setSelectedTask(undefined)} />}
    </div>
  )
}
