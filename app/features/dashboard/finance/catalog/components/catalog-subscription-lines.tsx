import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { SubscriptionResponseDtoDataLinesItem } from '~/shared/api/generated/model/subscriptions'
import { FinanceSection } from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { formatMoney } from '../../shared/finance-money'
import { formatDay } from '../../shared/finance-date'
import { CatalogSeatLedger } from './catalog-seat-ledger'

export function CatalogSubscriptionLines({ lines }: { lines: SubscriptionResponseDtoDataLinesItem[] }) {
  const { t: translate, i18n } = useTranslation('financeSettings')
  const [lineId, setLineId] = useState('')
  const selected = lines.find((line) => line.id === lineId)
  return (
    <>
      <FinanceSection title={translate('catalogW3.lines')}>
        <FinanceTable
          layout='wide-table'
          items={lines}
          rowKey={(line) => line.id}
          onOpen={(line) => setLineId(line.id)}
          columns={[
            { key: 'plan', width: 'min-w-32', label: translate('plan'), render: (line) => line.plan.name },
            {
              key: 'price',
              label: translate('catalogW3.monthlyPrice'),
              numeric: true,
              render: (line) => formatMoney(line.monthlyUnitPrice, i18n.language)
            },
            { key: 'seats', label: translate('purchasedQuantity'), numeric: true, render: (line) => line.seatsToday },
            {
              key: 'assigned',
              label: translate('catalogDetail.seatsAssigned'),
              numeric: true,
              render: (line) => line.assignedToday
            },
            {
              key: 'free',
              label: translate('catalogDetail.seatsFree'),
              numeric: true,
              render: (line) => line.freeToday
            },
            {
              key: 'closed',
              label: translate('catalogW3.closedOn'),
              numeric: true,
              render: (line) => (
                <span>
                  {line.closedOn ? formatDay(line.closedOn, i18n.language) : translate('catalogW3.openLine')}
                  {line.closedReason && (
                    <span className='block text-xs text-muted-foreground'>
                      {translate(`catalogW3.closedReasons.${line.closedReason}`)}
                    </span>
                  )}
                </span>
              )
            }
          ]}
        />
      </FinanceSection>
      {selected && <CatalogSeatLedger key={selected.id} lineId={selected.id} planName={selected.plan.name} />}
    </>
  )
}
