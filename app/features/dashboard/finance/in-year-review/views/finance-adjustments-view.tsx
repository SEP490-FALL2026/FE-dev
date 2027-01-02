import { CalendarClock } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isBudgetTransfer, poolTransferSide } from '~/entities/budget/budget-transfer'
import {
  BudgetAdjustmentListState,
  type AdjustmentListResponseDtoDataItemsItem
} from '~/shared/api/generated/model/budget-adjustments'
import {
  budgetAdjustmentList,
  getBudgetAdjustmentListQueryKey
} from '~/shared/api/generated/operations/budget-adjustments'
import { useBudgetCycleGet } from '~/shared/api/generated/operations/budget-cycles'
import {
  FinanceButton,
  FinanceDrawer,
  FinanceEmpty,
  FinanceField,
  FinancePage,
  FinancePagination,
  FinanceQueryState,
  FinanceSection,
  FinanceSelect,
  FinanceStatus,
  FinanceToolbar,
  financeInputClass
} from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { formatMoney } from '../../shared/finance-money'
import { useFinanceList } from '../../shared/hooks/use-finance-list'
import type { FinanceTabKey } from '../../enums'
import { AdjustmentCreateDialog } from '../components/adjustment-create-dialog'
import { AdjustmentRequests } from '../components/adjustment-requests'
import { CostCenterPicker } from '../components/cost-center-picker'

const validYear = (value: string) => /^\d{4}$/.test(value) && Number(value) >= 2000 && Number(value) <= 2999
const costCenterLabel = (costCenter: { code: string; name: string } | null) =>
  costCenter ? `${costCenter.code} · ${costCenter.name}` : '—'

export function FinanceAdjustmentsView({
  itemId,
  onSelectTab
}: {
  itemId?: string
  onSelectTab?: (tab: FinanceTabKey, extraParams?: Record<string, string>) => void
}) {
  const { t: translate, i18n } = useTranslation('financeReview')
  const { page, pageSize, setPage, year, setYear } = useFinanceList()
  const [state, setState] = useState<BudgetAdjustmentListState | ''>('')
  const [costCenterId, setCostCenterId] = useState('')
  const [creating, setCreating] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const linkedRequestId = itemId?.startsWith('request:') ? itemId.slice('request:'.length) : undefined
  const viewingRequests = itemId === 'requests' || !!linkedRequestId
  const filters = {
    ...(validYear(year) ? { year: Number(year) } : {}),
    ...(state ? { state } : {}),
    ...(costCenterId ? { costCenterId } : {})
  }
  const query = useQuery({
    queryKey: [...getBudgetAdjustmentListQueryKey(), 'transfers', filters],
    enabled: !viewingRequests,
    queryFn: async ({ signal }) => {
      const transfers: AdjustmentListResponseDtoDataItemsItem[] = []
      let nextPage = 1
      let totalPages = 1
      while (nextPage <= totalPages) {
        const response = await budgetAdjustmentList({ ...filters, page: nextPage, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Missing adjustment list')
        transfers.push(...response.data.items.filter((item) => isBudgetTransfer(item.kind)))
        totalPages = response.data.pagination.totalPages
        nextPage += 1
      }
      return transfers
    }
  })
  const allTransfers = query.data ?? []
  const result = query.data && {
    items: allTransfers.slice((page - 1) * pageSize, page * pageSize),
    pagination: {
      page,
      pageSize,
      totalItems: allTransfers.length,
      totalPages: Math.ceil(allTransfers.length / pageSize)
    }
  }
  const selected = result?.items.find((adjustment) => adjustment.id === selectedId)
  // An adjustment is only taken once the cycle of the year is locked (after the submission deadline).
  const cycleYear = validYear(year) ? Number(year) : new Date().getFullYear()
  const cycle = useBudgetCycleGet(cycleYear, { query: { enabled: !viewingRequests, retry: false } }).data?.data
  const cycleOpen = cycle?.status === 'DRAFT' || cycle?.status === 'OPEN'

  return (
    <FinancePage
      title={translate('adjustments.title')}
      description={translate('adjustments.description')}
      actions={
        !viewingRequests && (
          <FinanceButton
            variant='primary'
            disabled={cycleOpen}
            title={cycleOpen ? translate('adjustments.cycleNotLocked') : undefined}
            onClick={() => setCreating(true)}
          >
            {translate('adjustments.create')}
          </FinanceButton>
        )
      }
    >
      <div className='flex flex-wrap gap-2'>
        <FinanceButton
          variant='ghost'
          aria-pressed={!viewingRequests}
          onClick={() => onSelectTab?.('budget-adjustments')}
        >
          {translate('ui.adjustmentList')}
        </FinanceButton>
        <FinanceButton
          variant='ghost'
          aria-pressed={viewingRequests}
          onClick={() => onSelectTab?.('budget-adjustments', { id: 'requests' })}
        >
          {translate('adjustments.requests.title')}
        </FinanceButton>
      </div>
      {viewingRequests ? (
        <AdjustmentRequests key={linkedRequestId ?? 'requests'} initialRequestId={linkedRequestId} />
      ) : (
        <>
          {cycleOpen && cycle && (
            <p
              role='status'
              className='flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning-ink'
            >
              <CalendarClock aria-hidden className='mt-0.5 size-4 shrink-0' strokeWidth={1.5} />
              {translate('adjustments.cycleNotLockedOn', { date: cycle.submissionDeadline })}
            </p>
          )}
          <FinanceToolbar>
            <div className='sm:w-32'>
              <FinanceField
                label={translate('year')}
                floatingError
                error={year !== '' && !validYear(year) ? translate('adjustments.transferYearInvalid') : null}
              >
                <input
                  type='number'
                  inputMode='numeric'
                  min={2000}
                  max={2999}
                  placeholder={translate('ui.yearPlaceholder', { year: new Date().getFullYear() })}
                  aria-invalid={(year !== '' && !validYear(year)) || undefined}
                  className={`${financeInputClass} font-mono tabular-nums`}
                  value={year}
                  onChange={(event) => setYear(event.target.value)}
                />
              </FinanceField>
            </div>
            <div className='sm:w-64'>
              <FinanceField label={translate('state')}>
                <FinanceSelect
                  value={state}
                  placeholder={translate('ui.statePlaceholder')}
                  onChange={(event) => {
                    setState(event.target.value as BudgetAdjustmentListState | '')
                    setPage(1)
                  }}
                >
                  <option value=''>{translate('allStates')}</option>
                  {Object.values(BudgetAdjustmentListState).map((value) => (
                    <option key={value} value={value}>
                      {translate(`adjustments.states.${value}`)}
                    </option>
                  ))}
                </FinanceSelect>
              </FinanceField>
            </div>
            <div className='sm:w-72 sm:flex-1'>
              <FinanceField label={translate('costCenter')}>
                <CostCenterPicker
                  value={costCenterId}
                  allLabel={translate('allCostCenters')}
                  placeholder={translate('ui.costCenterFilterPlaceholder')}
                  onChange={(next) => {
                    setCostCenterId(next)
                    setPage(1)
                  }}
                />
              </FinanceField>
            </div>
          </FinanceToolbar>
          <FinanceSection
            title={translate('ui.adjustmentList')}
            actions={
              result?.pagination ? (
                <span className='text-sm text-muted-foreground tabular-nums'>
                  {translate('ui.resultCount', { count: result.pagination.totalItems })}
                </span>
              ) : undefined
            }
          >
            <FinanceQueryState query={query}>
              {result && result.items.length === 0 ? (
                <FinanceEmpty message={translate('ui.noAdjustments')} />
              ) : (
                <FinanceTable
                  items={result?.items ?? []}
                  rowKey={(adjustment) => adjustment.id}
                  onOpen={(adjustment) => setSelectedId(adjustment.id)}
                  columns={[
                    {
                      key: 'kind',
                      label: translate('adjustments.kind'),
                      render: (adjustment) => (
                        <div>
                          <div className='font-medium'>{translate(`adjustments.kinds.${adjustment.kind}`)}</div>
                          <div className='text-xs text-muted-foreground'>{adjustment.year}</div>
                        </div>
                      )
                    },
                    {
                      key: 'costCenter',
                      label: translate('costCenter'),
                      render: ({ from, to, kind }) => {
                        const pool = poolTransferSide(kind)
                        const poolName = translate('adjustments.sharedPool')
                        return `${pool === 'from' ? poolName : costCenterLabel(from)} → ${pool === 'to' ? poolName : costCenterLabel(to)}`
                      }
                    },
                    {
                      key: 'amount',
                      label: translate('amount'),
                      numeric: true,
                      render: (adjustment) => formatMoney(adjustment.amount, i18n.language)
                    },
                    {
                      key: 'state',
                      label: translate('state'),
                      render: (adjustment) => (
                        <FinanceStatus
                          value={adjustment.state}
                          label={translate(`adjustments.states.${adjustment.state}`)}
                        />
                      )
                    }
                  ]}
                />
              )}
              <FinancePagination pagination={result?.pagination} onPageChange={setPage} />
            </FinanceQueryState>
          </FinanceSection>
          {selected && <AdjustmentDetail adjustment={selected} onClose={() => setSelectedId(null)} />}
          {creating && <AdjustmentCreateDialog initialYear={cycleYear} onClose={() => setCreating(false)} />}
        </>
      )}
    </FinancePage>
  )
}

function AdjustmentDetail({
  adjustment,
  onClose
}: {
  adjustment: AdjustmentListResponseDtoDataItemsItem
  onClose: () => void
}) {
  const { t: translate, i18n } = useTranslation('financeReview')
  const date = adjustment.createdAt.slice(0, 10)
  const pool = poolTransferSide(adjustment.kind)
  const facts = [
    { label: translate('year'), value: adjustment.year },
    { label: translate('adjustments.kind'), value: translate(`adjustments.kinds.${adjustment.kind}`) },
    {
      label: translate('adjustments.from'),
      value: pool === 'from' ? translate('adjustments.sharedPool') : costCenterLabel(adjustment.from)
    },
    {
      label: translate('adjustments.to'),
      value: pool === 'to' ? translate('adjustments.sharedPool') : costCenterLabel(adjustment.to)
    },
    { label: translate('amount'), value: formatMoney(adjustment.amount, i18n.language) },
    {
      label: translate('adjustments.createdAt'),
      value: adjustment.createdBy
        ? translate('adjustments.createdBy', { name: adjustment.createdBy.fullName, date })
        : date
    }
  ]
  return (
    <FinanceDrawer title={translate('adjustments.detailTitle')} onClose={onClose}>
      <FinanceStatus value={adjustment.state} label={translate(`adjustments.states.${adjustment.state}`)} />
      <dl className='grid grid-cols-1 gap-4 text-sm sm:grid-cols-2'>
        {facts.map(({ label, value }) => (
          <div key={label} className='min-w-0'>
            <dt className='text-muted-foreground'>{label}</dt>
            <dd className='mt-1 font-medium [overflow-wrap:anywhere]'>{value}</dd>
          </div>
        ))}
      </dl>
      <FinanceSection title={translate('reason')}>
        <p className='text-sm whitespace-pre-wrap [overflow-wrap:anywhere]'>{adjustment.reason}</p>
        {adjustment.transferReason && (
          <p className='text-sm text-muted-foreground'>
            {translate(`adjustments.transferReasons.${adjustment.transferReason}`)}
          </p>
        )}
      </FinanceSection>
      <FinanceSection title={translate('adjustments.decision')}>
        <p className='text-sm'>
          {adjustment.state === 'PENDING'
            ? translate('adjustments.pending')
            : adjustment.decidedBy
              ? translate('adjustments.decidedBy', {
                  name: adjustment.decidedBy.fullName,
                  date: adjustment.decidedAt?.slice(0, 10) ?? '—'
                })
              : (adjustment.decidedAt?.slice(0, 10) ?? '—')}
        </p>
        {adjustment.decisionReason && (
          <dl className='space-y-1 text-sm'>
            <dt className='text-muted-foreground'>{translate('adjustments.decisionReason')}</dt>
            <dd className='whitespace-pre-wrap [overflow-wrap:anywhere]'>{adjustment.decisionReason}</dd>
          </dl>
        )}
        {adjustment.createdVersionId && <p className='text-sm'>{translate('adjustments.createdVersion')}</p>}
      </FinanceSection>
    </FinanceDrawer>
  )
}
