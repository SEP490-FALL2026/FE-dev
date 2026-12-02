import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FinanceField,
  FinancePage,
  FinancePagination,
  FinanceQueryState,
  FinanceSelect,
  FinanceStatus,
  FinanceToolbar,
  financeInputClass
} from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { useAllCostCenters } from '../../shared/hooks/use-finance-departments'
import { useFinanceCommitments, useFinanceCommitmentsAll, type CommitmentItem } from '../hooks/use-finance-commitments'
import type { FinanceTabKey } from '../../enums'
import { CommitmentRowActions } from '../components/commitment-row-actions'

const PAGE_SIZE = 20
const validYear = (value: string) => /^\d{4}$/.test(value) && Number(value) >= 2000 && Number(value) <= 2200

export function FinanceCommitmentsView({
  onSelectTab
}: {
  onSelectTab?: (tab: FinanceTabKey, extraParams?: Record<string, string>) => void
}) {
  const { t: translate } = useTranslation('financeSettings')
  const { t: translateFinance } = useTranslation('finance')

  const [page, setPage] = useState(1)
  const [costCenterId, setCostCenterId] = useState<string>('')
  const [state, setState] = useState<'HELD' | 'RELEASED' | 'EXPENSED' | ''>('HELD')
  const [year, setYear] = useState<string>(String(new Date().getFullYear()))
  const [attached, setAttached] = useState<'' | 'true' | 'false'>('')
  const [crossCheckOnly, setCrossCheckOnly] = useState(false)

  const costCenters = useAllCostCenters()

  const parsedYear = validYear(year) ? Number(year) : undefined
  const baseParams = {
    costCenterId: costCenterId || undefined,
    state: state || undefined,
    attached: attached === '' ? undefined : attached,
    year: parsedYear
  }

  const pagedQuery = useFinanceCommitments({ ...baseParams, page, pageSize: PAGE_SIZE }, !crossCheckOnly)
  const allQuery = useFinanceCommitmentsAll(baseParams, crossCheckOnly)
  const query = crossCheckOnly ? allQuery : pagedQuery

  const filteredAll = crossCheckOnly
    ? (allQuery.data ?? []).filter((item) => item.flags?.includes('APPROVED_DESPITE_CROSS_CHECK'))
    : []
  const commitments = crossCheckOnly
    ? filteredAll.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    : (pagedQuery.data?.items ?? [])
  const pagination = crossCheckOnly
    ? {
        page,
        pageSize: PAGE_SIZE,
        totalItems: filteredAll.length,
        totalPages: Math.max(1, Math.ceil(filteredAll.length / PAGE_SIZE))
      }
    : pagedQuery.data?.pagination

  return (
    <FinancePage title={translateFinance('commitments')} description={translateFinance('commitmentsDescription')}>
      <FinanceToolbar>
        <div className='sm:w-64'>
          <FinanceField label={translate('costCenters')}>
            <FinanceSelect
              value={costCenterId}
              onChange={(e) => {
                setCostCenterId(e.target.value)
                setPage(1)
              }}
            >
              <option value=''>{translate('all')}</option>
              {(costCenters.data ?? []).map((cc) => (
                <option key={cc.id} value={cc.id}>
                  {cc.code} · {cc.name}
                </option>
              ))}
            </FinanceSelect>
          </FinanceField>
        </div>

        <div className='sm:w-56'>
          <FinanceField label={translate('status')}>
            <FinanceSelect
              value={state}
              onChange={(e) => {
                const next = ['HELD', 'RELEASED', 'EXPENSED'].find((value) => value === e.target.value)
                setState(next === 'HELD' || next === 'RELEASED' || next === 'EXPENSED' ? next : '')
                setPage(1)
              }}
            >
              <option value=''>{translate('all')}</option>
              {(['HELD', 'EXPENSED', 'RELEASED'] as const).map((value) => (
                <option key={value} value={value}>
                  {translateFinance(`status.${value}`)}
                </option>
              ))}
            </FinanceSelect>
          </FinanceField>
        </div>

        <div className='sm:w-56'>
          <FinanceField label={translate('commitmentsList.attachedFilter')}>
            <FinanceSelect
              value={attached}
              onChange={(e) => {
                setAttached(e.target.value === 'true' ? 'true' : e.target.value === 'false' ? 'false' : '')
                setPage(1)
              }}
            >
              <option value=''>{translate('all')}</option>
              <option value='true'>{translate('commitmentsList.attachedYes')}</option>
              <option value='false'>{translate('commitmentsList.attachedNo')}</option>
            </FinanceSelect>
          </FinanceField>
        </div>

        <div className='sm:w-56'>
          <FinanceField label={translate('commitmentsList.crossCheckFilter')}>
            <FinanceSelect
              value={crossCheckOnly ? 'APPROVED_DESPITE_CROSS_CHECK' : ''}
              onChange={(e) => {
                setCrossCheckOnly(e.target.value === 'APPROVED_DESPITE_CROSS_CHECK')
                setPage(1)
              }}
            >
              <option value=''>{translate('all')}</option>
              <option value='APPROVED_DESPITE_CROSS_CHECK'>{translate('commitmentsList.crossCheckOnly')}</option>
            </FinanceSelect>
          </FinanceField>
        </div>

        <div className='sm:w-40'>
          <FinanceField
            label={translate('budgetYear')}
            floatingError
            error={validYear(year) ? null : translate('invalidYear')}
          >
            <input
              type='number'
              inputMode='numeric'
              min={2000}
              max={2200}
              className={`${financeInputClass} font-mono tabular-nums`}
              placeholder={translate('budgetYearPlaceholder')}
              value={year}
              onChange={(e) => {
                setYear(e.target.value)
                setPage(1)
              }}
            />
          </FinanceField>
        </div>
      </FinanceToolbar>

      <FinanceQueryState query={query}>
        <FinanceTable<CommitmentItem>
          items={commitments}
          rowKey={(item) => item.id}
          onOpen={(item) =>
            onSelectTab?.('commitment-detail', {
              id: item.id,
              request: item.requestId,
              cc: item.costCenter.id,
              year: String(item.year)
            })
          }
          columns={[
            {
              key: 'costCenter',
              label: translate('department'),
              render: (item) => <span className='font-semibold text-foreground'>{item.costCenter.name}</span>
            },
            {
              key: 'software',
              label: translate('application'),
              render: (item) => (
                <span className='font-medium text-foreground'>
                  {item.request?.software.name ?? translate('application')}
                </span>
              )
            },
            {
              key: 'requester',
              label: translateFinance('submittedBy'),
              render: (item) =>
                item.request?.requester ? (
                  <span className='font-medium text-foreground'>{item.request.requester.fullName}</span>
                ) : (
                  '—'
                )
            },
            {
              key: 'state',
              label: translate('status'),
              render: (item) => (
                <div className='space-y-1'>
                  <div className='flex flex-wrap items-center gap-1'>
                    <FinanceStatus value={item.state} />
                    {item.flags?.includes('APPROVED_DESPITE_CROSS_CHECK') && (
                      <FinanceStatus
                        value='PENDING'
                        label={translateFinance('commitmentFlags.APPROVED_DESPITE_CROSS_CHECK')}
                      />
                    )}
                  </div>
                  {item.hasDiscrepancy && (
                    <div className='text-xs font-medium text-danger'>{translate('commitmentsList.discrepancy')}</div>
                  )}
                  {!item.attached && (
                    <div className='text-xs text-warning-ink'>
                      {translate(`commitmentsList.unattached.${item.unattachedReason ?? 'NO_BUDGET'}`)}
                    </div>
                  )}
                </div>
              )
            },
            {
              key: 'actions',
              label: translateFinance('actions'),
              actions: true,
              render: (item) => (
                <CommitmentRowActions
                  commitment={item}
                  onRelease={() => onSelectTab?.('commitment-release', { id: item.id, request: item.requestId })}
                />
              )
            }
          ]}
        />
        <FinancePagination pagination={pagination} onPageChange={setPage} />
      </FinanceQueryState>
    </FinancePage>
  )
}
