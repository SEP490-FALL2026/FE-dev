import { useTranslation } from 'react-i18next'
import type { budgetCheckGet } from '~/shared/api/generated/operations/budget-checks/budget-check-get'
import type { budgetCheckYearList } from '~/shared/api/generated/operations/budget-checks/budget-check-year-list'
import { RequestReserveDraw } from '~/entities/request/components/request-reserve-draw'
import { ApprovalsSection, ApprovalsStat, ApprovalsStatus } from '../../shared/components/approvals-ui'
import { useDashboardFormat } from '../../../dashboard-ui'
import { formatMoney } from '../../shared/approvals-money'
import { BUDGET_CHECK_OUTCOME } from '../enums/budget-check-outcome'

type BudgetCheck = NonNullable<Awaited<ReturnType<typeof budgetCheckGet>>['data']>['budgetCheck']
type Year = NonNullable<Awaited<ReturnType<typeof budgetCheckYearList>>['data']>['items'][number]

/** The three-outcome budget check of MF-1 step 1.5: within base, uses the reserve, or blocked. */
export function SpendBudgetPanel({ check, years }: { check: BudgetCheck; years: Year[] }) {
  const { t: translate, i18n } = useTranslation('approvalsSpend')
  const { formatDateTime } = useDashboardFormat()
  const noBudget = translate('noBudget')
  const missingBudget = check.primaryCode === 'NO_ACTIVE_BUDGET' || check.blockedReasons.includes('NO_APPROVED_BUDGET')
  const excessFallback = missingBudget ? noBudget : translate('budgetNotExceeded')
  const money = (value: { amount: string; currency: string } | null, fallback = noBudget) =>
    value ? formatMoney(value, i18n.language) : fallback
  return (
    <ApprovalsSection title={translate('budget')} actions={<ApprovalsStatus value={check.outcome} />}>
      <dl className='grid gap-px overflow-hidden rounded-lg border border-border/70 bg-border/70 sm:grid-cols-2 lg:grid-cols-4'>
        <ApprovalsStat label={translate('bindingTotal')} value={money(check.bindingTotal)} emphasis />
        <ApprovalsStat label={translate('overBaseBy')} value={money(check.overBaseBy, excessFallback)} />
        <ApprovalsStat label={translate('overBy')} value={money(check.overBy, excessFallback)} />
        <ApprovalsStat label={translate('checkTime')} value={formatDateTime(check.ranAt)} />
      </dl>
      <RequestReserveDraw draw={check.reserveDraw} cap={check.reserveDrawCap} />
      {check.outcome === BUDGET_CHECK_OUTCOME.USES_RESERVE && (
        <p role='status' className='text-sm text-warning-ink'>
          {translate('usesReserveNotice')}
        </p>
      )}
      {check.outcome === BUDGET_CHECK_OUTCOME.BLOCKED && (
        <ul className='list-inside list-disc text-sm text-danger'>
          {check.blockedReasons.map((reason) => (
            <li key={reason}>{translate(`blockedReason.${reason}`, { defaultValue: translate('unavailable') })}</li>
          ))}
        </ul>
      )}
      {years.map((year) => (
        <section key={year.year} className='overflow-hidden rounded-lg border border-border/70 bg-surface'>
          <div className='flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3'>
            <h3 className='text-sm font-semibold'>
              {translate('year')} {year.year}
            </h3>
          </div>
          <dl className='grid gap-px bg-border/70 sm:grid-cols-2 xl:grid-cols-4'>
            <ApprovalsStat label={translate('cost')} value={money(year.cost)} />
            <ApprovalsStat label={translate('baseAmount')} value={money(year.base)} />
            <ApprovalsStat label={translate('reserveAmount')} value={money(year.reserve)} />
            <ApprovalsStat label={translate('held')} value={money(year.held)} />
            <ApprovalsStat label={translate('spent')} value={money(year.spent)} />
            <ApprovalsStat label={translate('remainingBase')} value={money(year.remainingBase)} />
            <ApprovalsStat label={translate('remainingWithReserve')} value={money(year.remainingWithReserve)} />
            <ApprovalsStat label={translate('check')} value={<ApprovalsStatus value={year.code} />} />
          </dl>
        </section>
      ))}
    </ApprovalsSection>
  )
}
