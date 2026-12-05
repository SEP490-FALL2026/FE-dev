import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionRenewalMissedAdjustmentKpiGet } from '~/shared/api/generated/operations/subscription-renewals'
import {
  FinanceField,
  FinanceQueryState,
  FinanceSection,
  FinanceStat,
  FinanceStatGrid,
  financeInputClass
} from '../../shared/components/finance-ui'
import { formatMoney } from '../../shared/finance-money'
import type { SubscriptionResponseDtoDataLinesItem } from '~/shared/api/generated/model/subscriptions'
import { FinanceTable } from '../../shared/components/finance-table'

export function CatalogMissedAdjustment({
  subscriptionId,
  lines
}: {
  subscriptionId: string
  lines: SubscriptionResponseDtoDataLinesItem[]
}) {
  const { t: translate, i18n } = useTranslation('financeSettings')
  const [month, setMonth] = useState(() => {
    const today = new Date()
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
  })
  const validMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
  const query = useSubscriptionRenewalMissedAdjustmentKpiGet(
    subscriptionId,
    { months: validMonth ? [`${month}-01`] : [] },
    { query: { enabled: validMonth }, request: { paramsSerializer: { indexes: null } } }
  )
  const kpi = query.data?.data?.kpi
  return (
    <FinanceSection title={translate('catalogW3.kpiTitle')}>
      <FinanceField label={translate('catalogW3.month')}>
        <input
          type='month'
          className={`${financeInputClass} max-w-xs`}
          value={month}
          onChange={(event) => setMonth(event.target.value)}
        />
      </FinanceField>
      {validMonth && (
        <FinanceQueryState query={query}>
          {kpi && (
            <FinanceStatGrid>
              <FinanceStat label={translate('catalogW3.seatMonths')} value={kpi.totalSeatMonths} />
              <FinanceStat
                label={translate('catalogW3.missedCost')}
                value={formatMoney(kpi.totalAmount, i18n.language)}
              />
            </FinanceStatGrid>
          )}
          {kpi && (
            <FinanceTable
              items={Object.entries(kpi.linesById).map(([lineId, line]) => ({ ...line, lineId }))}
              rowKey={(line) => line.lineId}
              columns={[
                {
                  key: 'plan',
                  label: translate('plan'),
                  render: (line) =>
                    lines.find((candidate) => candidate.id === line.lineId)?.plan.name ?? translate('unavailable')
                },
                {
                  key: 'seatMonths',
                  label: translate('catalogW3.seatMonths'),
                  numeric: true,
                  render: (line) => line.seatMonths
                },
                {
                  key: 'amount',
                  label: translate('catalogW3.missedCost'),
                  numeric: true,
                  render: (line) => formatMoney(line.amount, i18n.language)
                }
              ]}
            />
          )}
        </FinanceQueryState>
      )}
    </FinanceSection>
  )
}
