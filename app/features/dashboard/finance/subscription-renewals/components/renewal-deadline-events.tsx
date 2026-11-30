import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionDeadlineEventList } from '~/shared/api/generated/operations/subscription-renewals/subscription-deadline-event-list'
import { FinancePagination, FinanceQueryState, FinanceSection, FinanceSelect } from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { formatDay } from '../../shared/finance-date'
import { RenewalEventKind } from '../enums/renewal-event-kind'

/** This endpoint has no subscription filter: present its company-wide events as such. */
export function FinanceRenewalDeadlineEvents() {
  const { t: translate, i18n } = useTranslation('financeSettings')
  const [page, setPage] = useState(1)
  const [kind, setKind] = useState<RenewalEventKind | ''>('')
  const query = useSubscriptionDeadlineEventList({ ...(kind ? { kind } : {}), page, pageSize: 10 })
  return (
    <FinanceSection title={translate('renewalHistory.events')}>
      <label className='grid gap-2 text-sm sm:max-w-xs'>
        {translate('renewalHistory.eventKind')}
        <FinanceSelect
          value={kind}
          onChange={(event) => {
            setKind(Object.values(RenewalEventKind).find((value) => value === event.target.value) ?? '')
            setPage(1)
          }}
        >
          <option value=''>{translate('renewalHistory.allKinds')}</option>
          {Object.values(RenewalEventKind).map((value) => (
            <option key={value} value={value}>
              {translate(`renewalHistory.eventKinds.${value}`)}
            </option>
          ))}
        </FinanceSelect>
      </label>
      <FinanceQueryState query={query}>
        <FinanceTable
          items={query.data?.data?.items ?? []}
          rowKey={(event) => event.id}
          columns={[
            {
              key: 'plan',
              label: translate('plan'),
              render: (event) => `${event.subscription.applicationName} · ${event.subscription.planName}`
            },
            {
              key: 'kind',
              label: translate('renewalHistory.eventKind'),
              render: (event) =>
                translate(`renewalHistory.eventKinds.${event.kind}`, { defaultValue: translate('unavailable') })
            },
            {
              key: 'date',
              label: translate('renewalHistory.milestone'),
              numeric: true,
              render: (event) => formatDay(event.milestoneDate, i18n.language)
            },
            {
              key: 'auto',
              label: translate('autoRenew'),
              render: (event) => translate(event.autoRenewAtTime ? 'yes' : 'no')
            },
            {
              key: 'recorded',
              label: translate('renewals.recordedOn'),
              numeric: true,
              render: (event) => formatDay(event.recordedOn, i18n.language)
            }
          ]}
        />
        <FinancePagination pagination={query.data?.data?.pagination} onPageChange={setPage} />
      </FinanceQueryState>
    </FinanceSection>
  )
}
