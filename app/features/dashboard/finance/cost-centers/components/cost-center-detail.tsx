import { useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useCostCenterLabel } from '../../shared/hooks/use-cost-center-label'
import { type CostCenterPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/cost-centers'
import type { FinanceTabKey } from '../../enums'
import {
  FinanceButton,
  FinanceDrawer,
  FinanceEmpty,
  FinanceQueryState,
  FinanceSection,
  FinanceStat,
  FinanceStatGrid,
  FinanceStatus
} from '../../shared/components/finance-ui'
import { BudgetUtilization } from '../../shared/components/budget-utilization'
import { hasBudget } from '../../shared/finance-budget-row'
import { formatMoney } from '../../shared/finance-money'
import { useCurrentBudgetsByCostCenter } from '../hooks/use-cost-center-budgets'
import { CostCenterBudgetVersions } from './cost-center-budget-versions'
import { CostCenterCommitments } from './cost-center-commitments'
import { CostCenterEmployees } from './cost-center-employees'
import { CostCenterManageActions } from './cost-center-manage-actions'
import { CostCenterListStatus } from '../enums/cost-center-status'

/** Read-only view of one cost center: its current budget figures, commitments/payment batches, and versions. */
export function CostCenterDetail({
  item,
  year,
  onClose,
  onSelectTab
}: {
  item: CostCenterPageResponseDtoDataItemsItem
  year: number | undefined
  onClose: () => void
  onSelectTab?: (tab: FinanceTabKey, extraParams?: Record<string, string>) => void
}) {
  const { t: translate, i18n } = useTranslation('financeSettings')
  const { t: translateCommon } = useTranslation('common')
  const label = useCostCenterLabel()
  const [manualCopyId, setManualCopyId] = useState<string>()
  async function copyCenterId() {
    try {
      await navigator.clipboard.writeText(item.id)
      setManualCopyId(undefined)
      toast.success(translate('centerIdCopied'))
    } catch {
      setManualCopyId(item.id)
    }
  }
  const budgets = useCurrentBudgetsByCostCenter(year)
  const budget = budgets.data?.byCostCenter.get(item.id)

  const currentBudget = budget && hasBudget(budget) ? budget : undefined

  return (
    <FinanceDrawer title={`${item.code} · ${label(item)}`} onClose={onClose}>
      <div className='flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3'>
        <p className='flex flex-wrap items-center gap-2 text-sm text-muted-foreground'>
          <span className='font-medium text-foreground'>
            {item.department ? label({ code: item.code, name: item.department.name }) : translate('noDepartment')}
          </span>
          <FinanceStatus value={item.status} />
        </p>
        {item.status === CostCenterListStatus.ACTIVE && (
          <FinanceButton onClick={copyCenterId}>{translate('copyCenterId')}</FinanceButton>
        )}
        {manualCopyId === item.id && (
          <p role='status' className='w-full text-sm'>
            {translate('copyCenterIdManually')} <code className='select-all break-all'>{item.id}</code>
          </p>
        )}
      </div>

      <CostCenterManageActions item={item} onDeactivated={onClose} />

      <FinanceSection title={translate('budgetOfYear', { year: year ?? '—' })}>
        <FinanceQueryState query={budgets}>
          {currentBudget ? (
            <div className='space-y-4'>
              <FinanceStatGrid columns={4}>
                <FinanceStat
                  label={translate('kpis.total')}
                  value={formatMoney(currentBudget.effectiveBudget?.total ?? currentBudget.total, i18n.language)}
                />
                <FinanceStat
                  label={translate('kpis.base')}
                  value={formatMoney(currentBudget.effectiveBudget?.base ?? currentBudget.base, i18n.language)}
                />
                <FinanceStat
                  label={translate('kpis.reserve')}
                  value={formatMoney(currentBudget.effectiveBudget?.reserve ?? currentBudget.reserve, i18n.language)}
                />
                <FinanceStat
                  label={translate('kpis.held')}
                  value={formatMoney(currentBudget.committed, i18n.language)}
                />
              </FinanceStatGrid>

              <FinanceStatGrid columns={3}>
                <FinanceStat
                  label={translate('kpis.pending')}
                  value={formatMoney(currentBudget.pendingSpend, i18n.language)}
                />
                <FinanceStat
                  label={translateCommon('budgetCosts.runningUncommitted')}
                  value={formatMoney(currentBudget.runningUncommitted, i18n.language)}
                />
                <FinanceStat label={translate('kpis.spent')} value={formatMoney(currentBudget.spent, i18n.language)} />
                <FinanceStat
                  emphasis
                  label={translate('kpis.remaining')}
                  value={formatMoney(currentBudget.remaining, i18n.language)}
                />
                <div className='min-w-0 space-y-2 rounded-lg border border-border/70 bg-surface p-4'>
                  <dt className='text-xs font-semibold tracking-wider text-muted-foreground uppercase'>
                    {translate('budgetUtilization')}
                  </dt>
                  <dd className='font-mono text-lg font-bold tabular-nums'>
                    <BudgetUtilization
                      total={currentBudget.effectiveBudget?.total ?? currentBudget.total}
                      committed={currentBudget.committed}
                      spent={currentBudget.spent}
                      overCommitted={currentBudget.overCommitted}
                    />
                  </dd>
                </div>
              </FinanceStatGrid>
              {currentBudget.noPriceRightCount > 0 && (
                <p role='status' className='text-sm text-warning-ink'>
                  {translateCommon('budgetCosts.noPriceRights', { count: currentBudget.noPriceRightCount })}
                </p>
              )}
            </div>
          ) : (
            <FinanceEmpty message={translate('noBudgetForYear', { year: year ?? '—' })} />
          )}
        </FinanceQueryState>
      </FinanceSection>

      <CostCenterCommitments key={`${item.id}:${year}`} costCenterId={item.id} year={year} />

      <CostCenterBudgetVersions costCenterId={item.id} onSelectTab={onSelectTab} />

      <CostCenterEmployees costCenterId={item.id} />
    </FinanceDrawer>
  )
}
