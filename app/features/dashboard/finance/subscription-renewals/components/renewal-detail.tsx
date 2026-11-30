import { useTranslation } from 'react-i18next'
import { useSubscriptionRenewalGet } from '~/shared/api/generated/operations/subscription-renewals/subscription-renewal-get'
import { FinanceEmpty, FinanceQueryState, FinanceStat, FinanceStatGrid } from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { formatDay } from '../../shared/finance-date'
import { formatMoney } from '../../shared/finance-money'

export function FinanceRenewalDetail({ id }: { id: string }) {
  const { t: translate, i18n } = useTranslation('financeSettings')
  const query = useSubscriptionRenewalGet(id)
  const renewal = !query.isError ? query.data?.data?.renewal : null
  const none = translate('unavailable')
  const day = (value?: string | null) => formatDay(value, i18n.language)
  return (
    <FinanceQueryState query={query}>
      {!renewal && <FinanceEmpty />}
      {renewal && (
        <div className='space-y-4'>
          <h3 className='font-semibold'>
            {renewal.subscription.applicationName} · {renewal.subscription.planName}
          </h3>
          <FinanceStatGrid columns={3}>
            <FinanceStat
              label={translate('status')}
              value={translate(`renewals.states.${renewal.state}`, { defaultValue: none })}
            />
            <FinanceStat
              label={translate('catalogDetail.responsibleItAdmin')}
              value={renewal.subscription.responsibleItAdmin?.fullName ?? none}
            />
            <FinanceStat label={translate('renewalHistory.milestone')} value={day(renewal.milestone.baseDate)} />
            <FinanceStat label={translate('renewals.startDate')} value={day(renewal.period.startDate)} />
            <FinanceStat label={translate('renewals.endDate')} value={day(renewal.period.endDate)} />
            <FinanceStat label={translate('renewals.inUse')} value={renewal.period.seatsInUse} />
            <FinanceStat
              label={translate('renewalHistory.proposedChoice')}
              value={translate(`renewals.choices.${renewal.proposedChoice}`, { defaultValue: none })}
            />
            <FinanceStat label={translate('renewalHistory.minimum')} value={renewal.minimumSeatsTotal ?? none} />
            <FinanceStat emphasis label={translate('renewalHistory.shortfall')} value={renewal.shortfall} />
          </FinanceStatGrid>
          {renewal.proposal.note && (
            <p className='whitespace-pre-wrap text-sm [overflow-wrap:anywhere]'>{renewal.proposal.note}</p>
          )}
          <FinanceTable
            items={renewal.lines}
            rowKey={(line) => line.subscriptionLineId}
            columns={[
              { key: 'plan', label: translate('plan'), render: (line) => line.plan.name },
              {
                key: 'seats',
                label: translate('renewals.purchased'),
                numeric: true,
                render: (line) => line.seatsToday
              },
              {
                key: 'need',
                label: translate('renewals.adjustment.seatsNeeded'),
                numeric: true,
                render: (line) => line.need
              },
              {
                key: 'target',
                label: translate('renewals.adjustment.target'),
                numeric: true,
                render: (line) => line.target
              }
            ]}
          />
          {renewal.outcomeDetail ? (
            <dl className='grid gap-4 border-t border-border/60 pt-4 text-sm sm:grid-cols-2'>
              <div>
                <dt className='text-muted-foreground'>{translate('renewals.outcome')}</dt>
                <dd>{translate(`renewals.outcomes.${renewal.outcomeDetail.kind}`, { defaultValue: none })}</dd>
              </div>
              <div className='text-right'>
                <dt className='text-muted-foreground'>{translate('renewals.recordedOn')}</dt>
                <dd className='font-mono tabular-nums'>{day(renewal.outcomeDetail.recordedAt)}</dd>
              </div>
              {renewal.outcomeDetail.realisedSavings && (
                <div className='text-right'>
                  <dt className='text-muted-foreground'>{translate('renewals.savings')}</dt>
                  <dd className='font-mono tabular-nums'>
                    {formatMoney(renewal.outcomeDetail.realisedSavings, i18n.language)}
                  </dd>
                </div>
              )}
              <div>
                <dt className='text-muted-foreground'>{translate('renewals.followUp')}</dt>
                <dd>{translate(renewal.outcomeDetail.vendorFollowUpOpen ? 'yes' : 'no')}</dd>
              </div>
              {renewal.outcomeDetail.note && (
                <div className='sm:col-span-2'>
                  <dt className='text-muted-foreground'>{translate('renewals.note')}</dt>
                  <dd className='whitespace-pre-wrap [overflow-wrap:anywhere]'>{renewal.outcomeDetail.note}</dd>
                </div>
              )}
            </dl>
          ) : (
            <p className='text-sm text-muted-foreground'>{translate('renewals.noOutcome')}</p>
          )}
        </div>
      )}
    </FinanceQueryState>
  )
}
