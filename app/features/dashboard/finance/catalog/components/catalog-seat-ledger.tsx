import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionLineSeatChangeList } from '~/shared/api/generated/operations/subscription-lines'
import { FinancePagination, FinanceQueryState, FinanceSection } from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { formatDay } from '../../shared/finance-date'

export function CatalogSeatLedger({ lineId, planName }: { lineId: string; planName: string }) {
  const { t: translate, i18n } = useTranslation('financeSettings')
  const [page, setPage] = useState(1)
  const query = useSubscriptionLineSeatChangeList(lineId, { page, pageSize: 10 })
  return (
    <FinanceSection title={translate('catalogW3.ledgerTitle', { plan: planName })}>
      <FinanceQueryState query={query}>
        <FinanceTable
          layout='cards'
          items={query.data?.data?.items ?? []}
          rowKey={(change) => change.id}
          columns={[
            {
              key: 'date',
              width: 'min-w-28',
              label: translate('catalogW3.effectiveOn'),
              numeric: true,
              render: (change) => formatDay(change.effectiveOn, i18n.language)
            },
            {
              key: 'delta',
              width: 'min-w-24',
              label: translate('catalogW3.delta'),
              numeric: true,
              render: (change) => change.delta
            },
            {
              key: 'reason',
              width: 'min-w-32',
              label: translate('catalogW3.reason'),
              render: (change) =>
                translate(`catalogW3.reasons.${change.reason}`, { defaultValue: translate('unavailable') })
            },
            {
              key: 'source',
              width: 'min-w-32',
              label: translate('catalogW3.source'),
              render: (change) =>
                translate(`catalogW3.sources.${change.source}`, { defaultValue: translate('unavailable') })
            },
            {
              key: 'basis',
              width: 'min-w-36',
              label: translate('catalogW3.basis'),
              render: (change) =>
                translate(`catalogW3.bases.${change.basis}`, { defaultValue: translate('unavailable') })
            },
            {
              key: 'request',
              width: 'min-w-28',
              label: translate('catalogW3.request'),
              render: (change) => change.request?.code ?? translate('unavailable')
            },
            {
              key: 'beneficiary',
              width: 'min-w-36',
              label: translate('catalogW3.beneficiary'),
              render: (change) => change.beneficiary?.fullName ?? translate('unavailable')
            },
            {
              key: 'recordedBy',
              width: 'min-w-36',
              label: translate('catalogW3.recordedBy'),
              render: (change) =>
                change.autoRecorded
                  ? translate('catalogW3.autoRecorded')
                  : (change.recordedBy?.fullName ?? translate('unavailable'))
            },
            {
              key: 'purchase',
              width: 'min-w-32',
              label: translate('catalogW3.purchase'),
              render: (change) => change.seatPurchase?.code ?? translate('unavailable')
            },
            {
              key: 'note',
              width: 'min-w-48',
              label: translate('catalogW3.note'),
              render: (change) => (
                <span>
                  {change.outOfProcess && (
                    <span className='block text-warning-ink'>{translate('catalogW3.outOfProcess')}</span>
                  )}
                  {change.note ?? translate('unavailable')}
                </span>
              )
            }
          ]}
        />
        <FinancePagination pagination={query.data?.data?.pagination} onPageChange={setPage} />
      </FinanceQueryState>
    </FinanceSection>
  )
}
