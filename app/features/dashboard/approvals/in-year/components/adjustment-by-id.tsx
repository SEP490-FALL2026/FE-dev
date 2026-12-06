import { useQuery } from '@tanstack/react-query'
import { Scale } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { poolTransferSide } from '~/entities/budget/budget-transfer'
import type { AdjustmentListResponseDtoDataItemsItem } from '~/shared/api/generated/model/budget-adjustments/adjustmentListResponseDtoDataItemsItem'
import {
  budgetAdjustmentList,
  getBudgetAdjustmentListQueryKey
} from '~/shared/api/generated/operations/budget-adjustments/budget-adjustment-list'
import { ApprovalsButton, ApprovalsPage } from '../../shared/components/approvals-ui'
import { ApprovalsQueryState } from '../../shared/components/approvals-query-state'
import { formatMoney } from '../../shared/approvals-money'
import { useDashboardFormat } from '../../../dashboard-ui'

const PAGE_SIZE = 100

/** The id of a deep link to one adjustment (for example from a notification) rides in the `id` route parameter. */
export const ADJUSTMENT_ID_PREFIX = 'adjustment:'

async function findAdjustment(
  id: string,
  signal?: AbortSignal
): Promise<AdjustmentListResponseDtoDataItemsItem | null> {
  // There is no get-by-id operation. Follow server pagination instead of treating older records as missing.
  let totalPages = 1
  for (let page = 1; page <= totalPages; page += 1) {
    const response = await budgetAdjustmentList({ page, pageSize: PAGE_SIZE }, undefined, signal)
    const data = response.data
    const found = data?.items.find((item) => item.id === id)
    if (found) return found
    if (!data || page >= data.pagination.totalPages) return null
    totalPages = data.pagination.totalPages
  }
  return null
}

/** Opens current or historical adjustment details by id. */
export function AdjustmentById({ id, onBack }: { id: string; onBack: () => void }) {
  const { t: translate, i18n } = useTranslation('approvalsBudget')
  const { t: translateApprovals } = useTranslation('approvals')
  const { formatDateTime } = useDashboardFormat()
  const query = useQuery({
    queryKey: [...getBudgetAdjustmentListQueryKey(), 'by-id', id],
    queryFn: ({ signal }) => findAdjustment(id, signal)
  })
  const adjustment = query.data
  const pool = adjustment && poolTransferSide(adjustment.kind)
  return (
    <ApprovalsPage icon={Scale} title={translate('inYear.adjustmentTitle')}>
      <ApprovalsQueryState query={query}>
        {adjustment ? (
          <div role='status' className='space-y-3 rounded-xl border border-border/70 bg-surface p-5 text-sm'>
            <p>
              {translate('inYear.adjustmentStatus', {
                state: translate(`inYear.states.${adjustment.state}`, { defaultValue: translateApprovals('unknown') })
              })}
            </p>
            <dl className='grid gap-3 sm:grid-cols-2'>
              <div>
                <dt className='text-muted-foreground'>{translate('inYear.amount')}</dt>
                <dd className='text-right font-mono tabular-nums'>{formatMoney(adjustment.amount, i18n.language)}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>{translate('inYear.kind')}</dt>
                <dd>{translate(`inYear.kinds.${adjustment.kind}`, { defaultValue: translateApprovals('unknown') })}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>{translate('inYear.from')}</dt>
                <dd>{adjustment.from?.name ?? translate(pool === 'from' ? 'inYear.sharedPool' : 'inYear.none')}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>{translate('inYear.to')}</dt>
                <dd>{adjustment.to?.name ?? translate(pool === 'to' ? 'inYear.sharedPool' : 'inYear.none')}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>{translate('year')}</dt>
                <dd>{adjustment.year}</dd>
              </div>
              <div>
                <dt className='text-muted-foreground'>{translate('inYear.createdBy')}</dt>
                <dd>
                  {adjustment.createdBy?.fullName ?? translate('inYear.none')} · {formatDateTime(adjustment.createdAt)}
                </dd>
              </div>
              {adjustment.transferReason && (
                <div>
                  <dt className='text-muted-foreground'>{translate('inYear.transferReason')}</dt>
                  <dd>{translate(`inYear.transferReasons.${adjustment.transferReason}`)}</dd>
                </div>
              )}
              <div className='sm:col-span-2'>
                <dt className='text-muted-foreground'>{translate('inYear.createdReason')}</dt>
                <dd className='whitespace-pre-wrap [overflow-wrap:anywhere]'>{adjustment.reason}</dd>
              </div>
              {adjustment.decisionReason && (
                <div className='sm:col-span-2'>
                  <dt className='text-muted-foreground'>{translate('inYear.decisionReason')}</dt>
                  <dd className='whitespace-pre-wrap [overflow-wrap:anywhere]'>{adjustment.decisionReason}</dd>
                </div>
              )}
            </dl>
            <ApprovalsButton variant='ghost' onClick={onBack}>
              {translate('inYear.backToAdjustments')}
            </ApprovalsButton>
          </div>
        ) : (
          <div role='status' className='space-y-3 rounded-xl border border-border/70 bg-surface p-5 text-sm'>
            <p>{translate('inYear.adjustmentNotFound')}</p>
            <ApprovalsButton variant='ghost' onClick={onBack}>
              {translate('inYear.backToAdjustments')}
            </ApprovalsButton>
          </div>
        )}
      </ApprovalsQueryState>
    </ApprovalsPage>
  )
}
