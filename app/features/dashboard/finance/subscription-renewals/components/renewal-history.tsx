import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionRenewalList } from '~/shared/api/generated/operations/subscription-renewals/subscription-renewal-list'
import { FinanceButton, FinancePagination, FinanceQueryState, FinanceSection } from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { formatDay } from '../../shared/finance-date'
import { FinanceRenewalDetail } from './renewal-detail'

export function FinanceRenewalHistory({ subscriptionId }: { subscriptionId?: string }) {
  const { t: translate, i18n } = useTranslation('financeSettings')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState('')
  const query = useSubscriptionRenewalList({ ...(subscriptionId ? { subscriptionId } : {}), page, pageSize: 10 })
  const none = translate('unavailable')
  return (
    <FinanceSection title={translate('renewalHistory.title')}>
      {selected ? (
        <div className='space-y-4'>
          <FinanceButton onClick={() => setSelected('')}>{translate('renewalHistory.back')}</FinanceButton>
          <FinanceRenewalDetail key={selected} id={selected} />
        </div>
      ) : (
        <FinanceQueryState query={query}>
          <FinanceTable
            layout={subscriptionId ? 'wide-table' : undefined}
            items={query.data?.data?.items ?? []}
            rowKey={(item) => item.id}
            onOpen={(item) => setSelected(item.id)}
            columns={[
              {
                key: 'plan',
                label: translate('plan'),
                render: (item) => `${item.subscription.applicationName} · ${item.subscription.planName}`
              },
              {
                key: 'state',
                label: translate('status'),
                render: (item) => translate(`renewals.states.${item.state}`, { defaultValue: none })
              },
              {
                key: 'date',
                label: translate('renewalHistory.milestone'),
                numeric: true,
                render: (item) => formatDay(item.milestone.baseDate, i18n.language)
              },
              {
                key: 'choice',
                label: translate('renewalHistory.proposedChoice'),
                render: (item) => translate(`renewals.choices.${item.proposedChoice}`, { defaultValue: none })
              },
              {
                key: 'lines',
                label: translate('renewalHistory.lineCount'),
                numeric: true,
                render: (item) => item.lineCount
              },
              {
                key: 'outcome',
                label: translate('renewals.outcomeTitle'),
                render: (item) =>
                  item.outcome
                    ? translate(`renewals.outcomes.${item.outcome}`, { defaultValue: none })
                    : translate('renewals.noOutcome')
              }
            ]}
          />
          <FinancePagination pagination={query.data?.data?.pagination} onPageChange={setPage} />
        </FinanceQueryState>
      )}
    </FinanceSection>
  )
}
