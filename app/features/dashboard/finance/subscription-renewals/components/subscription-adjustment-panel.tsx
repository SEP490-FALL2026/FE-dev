import { useTranslation } from 'react-i18next'
import { FinanceQueryState, FinanceSection, FinanceStat, FinanceStatGrid } from '../../shared/components/finance-ui'
import { formatDay } from '../../shared/finance-date'
import { errorStatus, useSubscriptionAdjustment } from '../subscription-adjustment-api'
import { useState } from 'react'
import { FinanceButton } from '../../shared/components/finance-ui'
import { FinanceRenewalDetail } from './renewal-detail'

/** Finance reads the generated adjustment contract; only documented non-renewable states are empty. */
export function SubscriptionAdjustmentPanel({ subscriptionId }: { subscriptionId: string }) {
  const { t: translate, i18n } = useTranslation('financeSettings')
  const query = useSubscriptionAdjustment(subscriptionId)
  const status = errorStatus(query.error)
  const day = (value: string | null | undefined) => formatDay(value, i18n.language)
  const title = translate('renewals.adjustment.title')
  const [showRecorded, setShowRecorded] = useState(false)

  const code = (query.error as { response?: { data?: { error?: { code?: string } } } } | null)?.response?.data?.error
    ?.code
  if (
    query.isError &&
    status === 409 &&
    (code === 'SUBSCRIPTION_RENEWAL.NOT_RENEWABLE' || code === 'SUBSCRIPTION_RENEWAL.CONTRACT_DATA_INCOMPLETE')
  ) {
    return (
      <FinanceSection title={title}>
        <p className='rounded-lg border border-border/70 bg-surface-subtle p-4 text-sm text-muted-foreground'>
          {translate(
            code === 'SUBSCRIPTION_RENEWAL.CONTRACT_DATA_INCOMPLETE'
              ? 'renewals.adjustment.incomplete'
              : 'renewals.adjustment.none'
          )}
        </p>
      </FinanceSection>
    )
  }

  const adjustment = query.data?.data?.adjustment
  return (
    <FinanceSection title={title}>
      <FinanceQueryState query={query}>
        {adjustment && (
          <div className='space-y-4'>
            <FinanceStatGrid columns={4}>
              <FinanceStat
                label={translate('renewals.adjustment.deadline')}
                value={
                  <span className='flex flex-col gap-0.5'>
                    <span>{day(adjustment.deadline)}</span>
                    <span className='font-sans text-xs font-normal text-muted-foreground'>
                      {translate(`renewals.adjustment.deadlineKinds.${adjustment.deadlineKind}`)}
                    </span>
                  </span>
                }
              />
              <FinanceStat label={translate('renewals.adjustment.pointOn')} value={day(adjustment.adjustmentPointOn)} />
              <FinanceStat label={translate('renewals.adjustment.renewalOn')} value={day(adjustment.renewalOn)} />
              <FinanceStat
                label={translate('renewals.adjustment.redAlertOn')}
                value={adjustment.redAlertOn ? day(adjustment.redAlertOn) : translate('renewals.none')}
              />
            </FinanceStatGrid>
            <FinanceStatGrid columns={4}>
              <FinanceStat
                label={translate('renewals.purchased')}
                value={adjustment.purchasedQuantity ?? translate('renewals.none')}
              />
              <FinanceStat label={translate('renewals.adjustment.seatsNeeded')} value={adjustment.seatsNeeded.total} />
              <FinanceStat emphasis label={translate('renewals.adjustment.target')} value={adjustment.target} />
              <FinanceStat
                label={translate('renewals.adjustment.suggested')}
                value={
                  <span className='font-sans'>
                    {adjustment.suggestedChoice
                      ? translate(`renewals.choices.${adjustment.suggestedChoice}`)
                      : translate('renewals.adjustment.noSuggestion')}
                  </span>
                }
              />
            </FinanceStatGrid>
            <dl className='grid gap-3 rounded-lg border border-border/70 bg-surface p-4 text-sm sm:grid-cols-2 lg:grid-cols-4'>
              {(
                [
                  ['commitment', translate(`renewals.adjustment.commitments.${adjustment.commitment}`)],
                  ['heldPastRenewal', adjustment.seatsNeeded.heldPastRenewal],
                  ['emergencySeats', adjustment.seatsNeeded.emergencySeats],
                  ['pendingContinuations', adjustment.seatsNeeded.pendingContinuations],
                  ['approvedAwaitingGrant', adjustment.seatsNeeded.approvedAwaitingGrant],
                  ['vendorMinimum', adjustment.vendorMinimumSeats ?? translate('renewals.none')],
                  ['activeSeatsToday', adjustment.activeSeatsToday],
                  ['openRequests', adjustment.openRequests]
                ] as const
              ).map(([key, value]) => (
                <div key={key} className='min-w-0'>
                  <dt className='text-xs text-muted-foreground'>{translate(`renewals.adjustment.${key}`)}</dt>
                  <dd className='mt-0.5 wrap-break-word'>{value}</dd>
                </div>
              ))}
            </dl>
            <FinanceStatGrid columns={3}>
              <FinanceStat
                label={translate('renewalHistory.minimum')}
                value={adjustment.minimumSeatsTotal ?? translate('unavailable')}
              />
              <FinanceStat emphasis label={translate('renewalHistory.shortfall')} value={adjustment.shortfall} />
            </FinanceStatGrid>
            {!!adjustment.lines?.length && (
              <dl className='grid gap-3 sm:grid-cols-2'>
                {adjustment.lines.map((line) => (
                  <div key={line.subscriptionLineId} className='rounded-md border border-border p-3 text-sm'>
                    <dt className='font-medium'>{line.plan.name}</dt>
                    <dd>
                      {translate('renewals.adjustment.seatsNeeded')}: {line.need} ·{' '}
                      {translate('renewals.adjustment.target')}: {line.target}
                    </dd>
                    <dd className='text-muted-foreground'>
                      {translate('renewals.adjustment.emergencySeats')}: {line.emergencySeats}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {adjustment.recordedRenewalId && (
              <div className='space-y-4'>
                <FinanceButton aria-expanded={showRecorded} onClick={() => setShowRecorded(!showRecorded)}>
                  {translate('renewalHistory.openRecorded')}
                </FinanceButton>
                {showRecorded && (
                  <FinanceRenewalDetail key={adjustment.recordedRenewalId} id={adjustment.recordedRenewalId} />
                )}
              </div>
            )}
          </div>
        )}
      </FinanceQueryState>
    </FinanceSection>
  )
}
