import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { useBudgetAdjustmentRequestList } from '~/shared/api/generated/operations/budget-adjustment-requests/budget-adjustment-request-list'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import {
  ManagerButton,
  ManagerField,
  ManagerMoney,
  ManagerPagination,
  ManagerQueryState,
  ManagerSection
} from '../../shared/components/manager-api-ui'
import { ManagerDataTable } from '../../shared/components/manager-data-table'
import { ManagerSelect } from '../../shared/components/manager-select'
import { useManagerPage } from '../../shared/hooks/use-manager-page'
import { useBudgetContext } from '../hooks/use-budget-context'
import { ADJUSTMENT_DIRECTION, ADJUSTMENT_REQUEST_STATE } from '../enums/adjustment-request'
import { CYCLE_STATUS } from '../enums/cycle-status'
import { ManagerBudgetLines } from './manager-budget-lines'
import { ManagerBudgetRequestForm } from './manager-budget-request-form'

export function ManagerBudgetRequests({ year, costCenterId }: { year: number; costCenterId: string }) {
  const { t: translate } = useTranslation('manager')
  const { formatDateTime } = useWorkspaceFormat()
  const [params, setParams] = useSearchParams()
  const paging = useManagerPage('budgetRequestPage')
  const state = Object.values(ADJUSTMENT_REQUEST_STATE).find((value) => value === params.get('budgetRequestState'))
  const context = useBudgetContext(year, costCenterId)
  const inScope = context.enabled && context.scope.isCurrent
  const query = useBudgetAdjustmentRequestList(
    {
      year,
      costCenterId,
      ...(state ? { state } : {}),
      page: paging.page,
      pageSize: paging.pageSize
    },
    { query: { enabled: inScope } }
  )
  const open = useBudgetAdjustmentRequestList(
    {
      year,
      costCenterId,
      state: ADJUSTMENT_REQUEST_STATE.SUBMITTED,
      page: 1,
      pageSize: 1
    },
    { query: { enabled: inScope } }
  )
  const [creating, setCreating] = useState<(typeof ADJUSTMENT_DIRECTION)[keyof typeof ADJUSTMENT_DIRECTION] | null>(
    null
  )
  const items = !query.isError
    ? (query.data?.data?.items ?? []).filter((item) => item.year === year && item.costCenter.id === costCenterId)
    : []
  const pending =
    !open.isError &&
    (open.data?.data?.items.some(
      (item) =>
        item.year === year && item.costCenter.id === costCenterId && item.state === ADJUSTMENT_REQUEST_STATE.SUBMITTED
    ) ??
      false)
  const locked = context.budget?.cycle?.status === CYCLE_STATUS.LOCKED
  const canCreate =
    inScope &&
    !context.query.isFetching &&
    !context.query.isError &&
    locked &&
    open.isSuccess &&
    !open.isFetching &&
    !pending
  const canGive = canCreate && !!context.budget?.effectiveBudget
  return (
    <ManagerSection
      title={translate('budgetReviewV2.requestsTitle')}
      description={translate('budgetReviewV2.requestHint')}
      action={
        <div className='flex flex-wrap gap-2'>
          <ManagerButton disabled={!canGive} onClick={() => setCreating(ADJUSTMENT_DIRECTION.GIVE)}>
            {translate('budgetReviewV2.giveTitle')}
          </ManagerButton>
          <ManagerButton primary disabled={!canCreate} onClick={() => setCreating(ADJUSTMENT_DIRECTION.ASK)}>
            {translate('budgetReviewV2.askTitle')}
          </ManagerButton>
        </div>
      }
    >
      <ManagerQueryState query={context.query} />
      {open.isError && <ManagerQueryState query={open} />}
      {!context.query.isPending && !locked && (
        <p className='text-sm text-warning-ink'>{translate('budgetReviewV2.cycleNotLocked')}</p>
      )}
      {pending && <p className='text-sm text-warning-ink'>{translate('budgetReviewV2.openExists')}</p>}
      <div className='max-w-sm'>
        <ManagerField label={translate('status')}>
          <ManagerSelect
            value={state ?? ''}
            placeholder={translate('budgetWorkspace.allStates')}
            options={[
              { value: '', label: translate('budgetWorkspace.allStates') },
              ...Object.values(ADJUSTMENT_REQUEST_STATE).map((value) => ({
                value,
                label: translate(`budgetReviewV2.requestStates.${value}`)
              }))
            ]}
            onChange={(value) =>
              setParams((previous) => {
                const next = new URLSearchParams(previous)
                next.delete('budgetRequestPage')
                if (value) next.set('budgetRequestState', value)
                else next.delete('budgetRequestState')
                return next
              })
            }
          />
        </ManagerField>
      </div>
      {inScope && <ManagerQueryState query={query} empty={!items.length} />}
      {inScope && !query.isError && (
        <ManagerDataTable
          label={translate('budgetReviewV2.requestsTitle')}
          items={items}
          rowKey={(item) => item.id}
          columns={[
            {
              key: 'direction',
              label: translate('budgetWorkspace.kind'),
              render: (item) => (
                <div className='space-y-1'>
                  <p>
                    {translate(`budgetReviewV2.directions.${item.direction}`, {
                      defaultValue: translate('notReported')
                    })}
                  </p>
                  {item.counterpartCostCenter && (
                    <p
                      className='max-w-48 truncate text-xs text-muted-foreground'
                      title={item.counterpartCostCenter.name}
                    >
                      {item.counterpartCostCenter.name}
                    </p>
                  )}
                </div>
              )
            },
            {
              key: 'amount',
              label: translate('amount'),
              align: 'right',
              render: (item) => <ManagerMoney money={item.amount} />
            },
            {
              key: 'state',
              label: translate('status'),
              render: (item) =>
                translate(`budgetReviewV2.requestStates.${item.state}`, { defaultValue: translate('notReported') })
            },
            {
              key: 'reason',
              label: translate('reason'),
              render: (item) => (
                <div className='max-w-72 space-y-2 whitespace-normal'>
                  <p className='whitespace-pre-wrap [overflow-wrap:anywhere]'>{item.reason}</p>
                  {item.formLines && <ManagerBudgetLines {...item.formLines} />}
                </div>
              )
            },
            {
              key: 'answer',
              label: translate('budgetReviewV2.answer'),
              render: (item) => (
                <div className='max-w-64 space-y-1 text-sm'>
                  {item.answeredAt ? (
                    <>
                      <p className='text-right font-mono text-xs tabular-nums'>{formatDateTime(item.answeredAt)}</p>
                      <p className='whitespace-pre-wrap [overflow-wrap:anywhere]'>
                        {item.state === ADJUSTMENT_REQUEST_STATE.TRANSFERRED
                          ? translate('budgetReviewV2.transferred')
                          : (item.declineReason ?? translate('notReported'))}
                      </p>
                    </>
                  ) : (
                    <p className='text-muted-foreground'>{translate('budgetReviewV2.awaitingAnswer')}</p>
                  )}
                </div>
              )
            }
          ]}
        />
      )}
      <ManagerPagination pagination={query.data?.data?.pagination} busy={query.isFetching} onPage={paging.onPage} />
      {creating && (
        <ManagerBudgetRequestForm
          key={`${year}:${costCenterId}:${creating}`}
          year={year}
          costCenterId={costCenterId}
          direction={creating}
          disabled={creating === ADJUSTMENT_DIRECTION.GIVE ? !canGive : !canCreate}
          onClose={() => setCreating(null)}
        />
      )}
    </ManagerSection>
  )
}
