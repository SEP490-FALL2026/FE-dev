import { useTranslation } from 'react-i18next'
import type {
  SeatMonthChargesResponseDtoDataItemsItem,
  SeatMonthChargesResponseDtoDataPoolLinesItem
} from '~/shared/api/generated/model/seat-month-charges'
import { PoolCostBreakdown } from '~/entities/budget/components/pool-cost-breakdown'
import { FinanceDrawer, FinanceSection } from '../../shared/components/finance-ui'
import { formatMoney } from '../../shared/finance-money'

export type SeatChargeDetail =
  | { kind: 'seat'; row: SeatMonthChargesResponseDtoDataItemsItem }
  | { kind: 'pool'; row: SeatMonthChargesResponseDtoDataPoolLinesItem }

export function SeatChargeDetails({
  detail,
  subscription,
  onClose
}: {
  detail: SeatChargeDetail
  subscription: string
  onClose: () => void
}) {
  const { t: translate, i18n } = useTranslation('financeReview')
  const money = (value: { amount: string; currency: string } | null) => formatMoney(value, i18n.language)
  const facts: [string, string, boolean?][] =
    detail.kind === 'seat'
      ? [
          [translate('seats.employee'), detail.row.employee?.fullName ?? '—'],
          [translate('seats.employeeCode'), detail.row.employee?.employeeCode ?? '—'],
          [translate('seats.department'), detail.row.department?.name ?? '—'],
          [
            translate('costCenter'),
            detail.row.costCenter
              ? `${detail.row.costCenter.code} · ${detail.row.costCenter.name}`
              : translate('noCostCenter')
          ],
          [translate('seats.days'), `${detail.row.days}/${detail.row.daysInMonth}`],
          [translate('seats.monthlyPrice'), money(detail.row.monthlyPrice)],
          [translate('amount'), money(detail.row.amount)],
          [translate('seats.appliedToCommitment'), money(detail.row.appliedToCommitment)]
        ]
      : [
          [translate('seats.paid'), detail.row.paid ? money(detail.row.paid) : translate('seats.paidUnknown'), true],
          [translate('seats.unallocated'), money(detail.row.unallocated), true],
          [translate('seats.invoiced'), money(detail.row.invoiced)],
          [translate('seats.allocated'), money(detail.row.allocated)],
          [translate('seats.withoutCostCenter'), money(detail.row.withoutCostCenter)]
        ]
  return (
    <FinanceDrawer
      title={translate(detail.kind === 'seat' ? 'seats.seatDetail' : 'seats.poolDetail')}
      onClose={onClose}
    >
      <FinanceSection title={subscription}>
        <dl className='grid gap-x-4 gap-y-3 rounded-xl border border-border/70 bg-surface-subtle/50 p-3 text-sm sm:grid-cols-2 sm:p-4'>
          {facts.map(([label, value, emphasis]) => (
            <div
              key={label}
              className={`min-w-0 rounded-lg px-3 py-2 ${emphasis ? 'bg-primary-soft text-primary-ink' : ''}`}
            >
              <dt className={emphasis ? 'font-medium' : 'text-muted-foreground'}>{label}</dt>
              <dd className={`mt-1 font-semibold tabular-nums [overflow-wrap:anywhere] ${emphasis ? 'text-lg' : ''}`}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </FinanceSection>
      {detail.kind === 'pool' && (
        <div className='mt-6 border-t border-border/70 pt-5'>
          <FinanceSection title={translate('seats.poolBreakdown')}>
            <PoolCostBreakdown pool={detail.row} layout='list' />
            <p className='text-xs leading-relaxed text-muted-foreground'>{translate('seats.poolHint')}</p>
          </FinanceSection>
        </div>
      )}
    </FinanceDrawer>
  )
}
