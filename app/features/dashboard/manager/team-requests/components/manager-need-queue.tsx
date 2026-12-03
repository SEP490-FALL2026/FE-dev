import { ManagerAnalysisQueue } from './manager-analysis-queue'
import { Boxes, ClockAlert, Filter } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useNeedDecisionList } from '~/shared/api/generated/operations/need-decisions/need-decision-list'
import {
  getDecisionAnalysisListQueryKey,
  useDecisionAnalysisList
} from '~/shared/api/generated/operations/ai-assist/decision-analysis-list'
import { useDashboardFormat } from '../../../dashboard-ui'
import { useManagerPage } from '../../shared/hooks/use-manager-page'
import { ManagerDataTable } from '../../shared/components/manager-data-table'
import {
  ManagerPagination,
  ManagerQueryState,
  ManagerSection,
  ManagerStatus,
  ManagerButton
} from '../../shared/components/manager-api-ui'
import { ManagerSelect, enumOptions } from '../../shared/components/manager-select'
import { NEED_QUEUE_TYPE } from '../enums/need-queue-type'
import { ManagerNeedSelectionDialog } from './manager-need-selection-dialog'
import type { NeedQueueItem } from '../hooks/submit-manager-need-selection'
import {
  NeedQueueResponseDtoDataItemsItemStepKind as QUEUE_STEP,
  NeedQueueResponseDtoDataItemsItemDeciderRole as QUEUE_ROLE
} from '~/shared/api/generated/model/need-decisions'
import { REQUEST_TYPE } from '../enums/need-decision'
import { ANALYSIS_STEP_KIND } from '../enums/decision-analysis'

export function ManagerNeedQueue({ onOpen, employeeId }: { onOpen: (id: string) => void; employeeId?: string }) {
  const { t: translate, i18n } = useTranslation('manager')
  const { t: employeeTranslate } = useTranslation('employee')
  const { formatDate, formatNumber } = useDashboardFormat()
  const [params, setParams] = useSearchParams()
  const paging = useManagerPage('needPage')
  const type = Object.values(NEED_QUEUE_TYPE).find((value) => value === params.get('needType'))
  const query = useNeedDecisionList({ page: paging.page, pageSize: paging.pageSize, ...(type ? { type } : {}) })
  const data = !query.isError ? query.data?.data : null
  const [selected, setSelected] = useState<NeedQueueItem[]>([])
  const [viewedAnalyses, setViewedAnalyses] = useState<Record<string, string | null>>({})
  const analysisParams = { page: 1, pageSize: 20 }
  const analysisQuery = useDecisionAnalysisList(analysisParams, {
    query: { queryKey: [...getDecisionAnalysisListQueryKey(analysisParams), i18n.resolvedLanguage] }
  })
  const annotations = !analysisQuery.isError ? (analysisQuery.data?.data?.items ?? []) : []
  const [deciding, setDeciding] = useState(false)
  const eligible = (row: NeedQueueItem) =>
    row.stepKind === QUEUE_STEP.NEED &&
    row.deciderRole === QUEUE_ROLE.MANAGER &&
    (row.type !== REQUEST_TYPE.GROUP_GRANT || !!employeeId)
  const visible = (data?.items ?? []).filter(eligible)
  const rows = (data?.items ?? []).reduce<NeedQueueItem[][]>((groups, row) => {
    const id = row.ticketRef?.id
    const group = id ? groups.find((items) => items[0].ticketRef?.id === id) : undefined
    if (group) group.push(row)
    else groups.push([row])
    return groups
  }, [])
  const allSelected = visible.length > 0 && visible.every((row) => selected.some((item) => item.stepId === row.stepId))
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return (
    <ManagerSection title={translate('needQueue')}>
      <ManagerAnalysisQueue
        requests={visible}
        onOpenRequest={onOpen}
        onOpenTicket={(ticketId) =>
          setParams((previous) => {
            const next = new URLSearchParams(previous)
            next.set('ticketId', ticketId)
            return next
          })
        }
        onAnalysisId={(stepId, analysisId) =>
          setViewedAnalyses((previous) =>
            previous[stepId] === analysisId ? previous : { ...previous, [stepId]: analysisId }
          )
        }
      />
      <div className='soft-panel flex flex-wrap items-center justify-between gap-4 p-3.5'>
        <div className='flex items-center gap-2'>
          <span
            aria-hidden='true'
            className='grid size-8 shrink-0 place-items-center rounded-lg border border-border/60 bg-surface text-muted-foreground'
          >
            <Filter strokeWidth={1.5} className='size-4' />
          </span>
          <span className='text-xs font-semibold text-foreground'>{translate('integration.requestType')}</span>
        </div>
        <div className='w-full sm:w-64'>
          <ManagerSelect
            aria-label={translate('integration.requestType')}
            value={type ?? ''}
            placeholder={translate('ui.placeholders.requestType')}
            options={[
              { value: '', label: translate('all') },
              ...enumOptions(Object.values(NEED_QUEUE_TYPE), (value) =>
                employeeTranslate(`statuses.${value}`, { defaultValue: translate('unknownStatus') })
              )
            ]}
            onChange={(value) => {
              setSelected([])
              return setParams((previous) => {
                const next = new URLSearchParams(previous)
                if (value) next.set('needType', value)
                else next.delete('needType')
                next.set('needPage', '1')
                return next
              })
            }}
          />
        </div>
      </div>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <label className='flex min-h-11 items-center gap-2 text-sm'>
          <input
            type='checkbox'
            checked={allSelected}
            disabled={query.isFetching || !visible.length}
            onChange={(event) =>
              setSelected((previous) =>
                event.target.checked
                  ? [...previous.filter((row) => !visible.some((item) => item.stepId === row.stepId)), ...visible]
                  : previous.filter((row) => !visible.some((item) => item.stepId === row.stepId))
              )
            }
          />
          {translate('needSelection.selectPage')}
        </label>
        <div className='flex flex-wrap items-center gap-3'>
          <span className='text-sm text-muted-foreground'>
            {translate('needSelection.selected', { count: selected.length })}
          </span>
          {selected.length > 0 && (
            <ManagerButton onClick={() => setSelected([])}>{translate('needSelection.clear')}</ManagerButton>
          )}
          <ManagerButton primary disabled={query.isFetching || !selected.length} onClick={() => setDeciding(true)}>
            {translate('needSelection.open')}
          </ManagerButton>
        </div>
      </div>
      <div className='min-w-0 md:[&_th:first-child]:w-[32%] md:[&_th:last-child]:w-24'>
        <ManagerDataTable
          label={translate('needQueue')}
          items={rows}
          rowKey={(group) => group[0].ticketRef?.id ?? group[0].stepId}
          onOpen={(group) => {
            const ticketId = group[0].ticketRef?.id
            if (ticketId)
              setParams((previous) => {
                const next = new URLSearchParams(previous)
                next.set('ticketId', ticketId)
                return next
              })
            else onOpen(group[0].requestId)
          }}
          emptyState={
            <ManagerQueryState query={query} empty={!data?.items.length} emptyTitle={translate('integration.noNeed')} />
          }
          columns={[
            {
              key: 'software',
              label: translate('application'),
              render: (group) => {
                const row = group[0]
                const names = [...group]
                  .sort((a, b) => (a.ticketRef?.position ?? 0) - (b.ticketRef?.position ?? 0))
                  .map((item) => item.plan?.applicationName ?? item.softwareName ?? translate('notReported'))
                  .join(', ')
                const selectable = group.filter(eligible)
                return (
                  <div className='flex items-center gap-3'>
                    <label className='grid size-11 shrink-0 place-items-center'>
                      <input
                        type='checkbox'
                        aria-label={translate('needSelection.select', {
                          name: row.plan?.applicationName ?? row.softwareName ?? translate('notReported'),
                          person: row.requester.fullName
                        })}
                        disabled={query.isFetching || !selectable.length}
                        checked={
                          selectable.length > 0 &&
                          selectable.every((row) => selected.some((item) => item.stepId === row.stepId))
                        }
                        onChange={(event) =>
                          setSelected((previous) =>
                            event.target.checked
                              ? [
                                  ...previous.filter((item) => !selectable.some((row) => row.stepId === item.stepId)),
                                  ...selectable
                                ]
                              : previous.filter((item) => !selectable.some((row) => row.stepId === item.stepId))
                          )
                        }
                      />
                    </label>
                    <span
                      aria-hidden='true'
                      className='grid size-8 shrink-0 place-items-center rounded-lg border border-primary/20 bg-primary-soft text-primary-ink'
                    >
                      <Boxes strokeWidth={1.5} className='size-4' />
                    </span>
                    <div className='min-w-0 flex-1'>
                      <p className='max-w-64 truncate font-medium text-foreground' title={names}>
                        {names}
                      </p>
                      {annotations
                        .filter(
                          (item) =>
                            item.stepKind === ANALYSIS_STEP_KIND.NEED &&
                            group.some(
                              (row) =>
                                row.requestId === item.requestId &&
                                (row.type === REQUEST_TYPE.GROUP_GRANT) === Boolean(item.employeeId)
                            )
                        )
                        .map((item) => (
                          <p
                            key={`${item.requestId}:${item.employeeId ?? ''}`}
                            className='text-xs text-muted-foreground'
                          >
                            {item.employeeId && `${translate('analysis.personLabel')} · `}
                            {item.levelLabel ?? translate(`analysis.levels.${item.level}`)}
                            {item.provisional && ` · ${translate('analysis.provisional')}`}
                            {item.mainFinding && ` · ${item.mainFinding.label}`}
                            {item.policyPassed.total > 0 && ` · ${translate('analysis.passed', item.policyPassed)}`}
                          </p>
                        ))}
                    </div>
                  </div>
                )
              }
            },
            {
              key: 'requester',
              label: translate('integration.requester'),
              render: ([row]) => (
                <p className='max-w-48 truncate' title={row.requester.fullName}>
                  {row.requester.fullName}
                </p>
              )
            },
            {
              key: 'beneficiary',
              label: translate('participants'),
              render: ([row]) => (
                <p className='max-w-48 truncate' title={row.beneficiary?.fullName}>
                  {row.beneficiary?.fullName ??
                    translate('integration.people', { count: row.lineCount, number: formatNumber(row.lineCount) })}
                </p>
              )
            },
            {
              key: 'due',
              label: translate('integration.dueOn'),
              align: 'right',
              render: ([row]) => (
                <div className='space-y-1'>
                  <span>{formatDate(row.dueOn)}</span>
                  {row.dueOn && row.dueOn.slice(0, 10) < today && (
                    <span className='flex items-center justify-end gap-1 font-sans text-xs font-medium text-danger-ink'>
                      <ClockAlert aria-hidden strokeWidth={1.5} className='size-3.5' />
                      {translate('overdue')}
                    </span>
                  )}
                </div>
              )
            },
            {
              key: 'status',
              label: translate('status'),
              render: ([row]) => (
                <ManagerStatus value={row.stepKind === 'NEED' ? 'AWAITING_NEED' : (row.stepKind ?? 'AWAITING_NEED')} />
              )
            }
          ]}
        />
      </div>
      <ManagerPagination pagination={data?.pagination} onPage={paging.onPage} busy={query.isFetching} />
      {deciding && (
        <ManagerNeedSelectionDialog
          rows={selected}
          employeeId={employeeId}
          requestAnalyses={viewedAnalyses}
          onClose={() => {
            setDeciding(false)
            setSelected([])
          }}
        />
      )}
    </ManagerSection>
  )
}
