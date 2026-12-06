import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionGet } from '~/shared/api/generated/operations/subscriptions'
import {
  FinanceButton,
  FinanceDetailPage,
  FinanceDrawer,
  FinanceQueryState,
  FinanceSection,
  FinanceStat,
  FinanceStatGrid,
  FinanceStatus
} from '../../shared/components/finance-ui'
import { formatDay } from '../../shared/finance-date'
import { formatMoney } from '../../shared/finance-money'
import { SubscriptionAdjustmentPanel } from '../../subscription-renewals/components/subscription-adjustment-panel'
import { CatalogFacts } from './catalog-facts'
import { CatalogSubscriptionLines } from './catalog-subscription-lines'
import { CatalogMissedAdjustment } from './catalog-missed-adjustment'
import { FinanceRenewalHistory } from '../../subscription-renewals/components/renewal-history'

const sectionLabels = {
  overview: 'overview',
  seats: 'catalogDetail.seatsTitle',
  renewals: 'catalogDetail.renewalsAndAdjustments'
} as const

/**
 * One subscription, read only. Finance sees the money side (price, quantity, period, tax estimate) and the seats; the
 * vendor admins, owner email and admin note stay with IT Admin. A shared-pool term subscription also shows its
 * adjustment point.
 */
export function CatalogSubscriptionDetail({
  subscriptionId,
  backLabel,
  startAtSeats = false,
  onClose
}: {
  subscriptionId: string
  backLabel?: string
  startAtSeats?: boolean
  onClose: () => void
}) {
  const { t: translate, i18n } = useTranslation('financeSettings')
  const [section, setSection] = useState<keyof typeof sectionLabels>(startAtSeats ? 'seats' : 'overview')
  const query = useSubscriptionGet(subscriptionId)
  const subscription = query.data?.data
  const estimate = subscription?.taxEstimate
  const taxBasis: string = estimate?.basis ?? ''
  const none = translate('unavailable')
  const day = (value: string | null | undefined) => formatDay(value, i18n.language)
  const yesNo = (value: boolean) => translate(value ? 'yes' : 'no')
  const money = (value: { amount: string; currency: string } | null | undefined) =>
    value ? formatMoney(value, i18n.language) : translate('noPrice')
  const showsAdjustment = subscription?.kind === 'TERM' && subscription.status === 'ACTIVE'

  return (
    <FinanceDetailPage>
      <FinanceDrawer
        title={
          subscription?.planName
            ? translate('catalogDetail.subscriptionTitle', { plan: subscription.planName })
            : translate('subscriptions')
        }
        onClose={onClose}
        backLabel={backLabel}
      >
        <FinanceQueryState query={query}>
          {subscription && (
            <>
              <FinanceStatGrid columns={4}>
                <FinanceStat label={translate('status')} value={<FinanceStatus value={subscription.status} />} />
                <FinanceStat
                  label={translate('catalogDetail.currentPurchasedSeats')}
                  value={
                    subscription.purchasedQuantity == null
                      ? none
                      : new Intl.NumberFormat(i18n.language).format(subscription.purchasedQuantity)
                  }
                />
                <FinanceStat
                  label={translate('catalogDetail.originalUnitPrice')}
                  value={money(subscription.originalPrice)}
                />
                <FinanceStat
                  label={translate('catalogW3.monthlyPrice')}
                  value={
                    subscription.lines.length > 1
                      ? translate('catalogW3.priceOnLines')
                      : money(subscription.monthlyUnitPrice)
                  }
                />
              </FinanceStatGrid>
              <div
                className='flex flex-wrap gap-2'
                role='group'
                aria-label={translate('catalogDetail.subscriptionSections')}
              >
                {(Object.keys(sectionLabels) as (keyof typeof sectionLabels)[]).map((value) => (
                  <FinanceButton
                    key={value}
                    variant={section === value ? 'primary' : 'secondary'}
                    aria-pressed={section === value}
                    onClick={() => setSection(value)}
                  >
                    {translate(sectionLabels[value])}
                  </FinanceButton>
                ))}
              </div>
              {section === 'overview' && (
                <>
                  {subscription.missing.length > 0 && (
                    <p role='status' className='text-sm text-warning-ink'>
                      {translate('catalogDetail.missing', {
                        fields: subscription.missing
                          .map((field) => translate(`enum.${field}`, { defaultValue: field }))
                          .join(', ')
                      })}
                    </p>
                  )}
                  <FinanceSection title={translate('catalogDetail.periodTitle')}>
                    <CatalogFacts
                      rows={[
                        [translate('vendor'), subscription.vendor?.name ?? none],
                        [translate('catalogW3.workspace'), subscription.workspace?.name ?? none],
                        [
                          translate('catalogW3.seatCounting'),
                          translate(`catalogW3.counting.${subscription.seatCounting}`, { defaultValue: none })
                        ],
                        [translate('catalogW3.minimumTotal'), subscription.minimumSeatsTotal ?? none],
                        [translate('catalogW3.invoicedLater'), yesNo(subscription.invoicedLater)],
                        [
                          translate('kind'),
                          translate(`enum.${subscription.kind}`, { defaultValue: subscription.kind })
                        ],
                        [
                          translate('billingCycle'),
                          subscription.billingCycle
                            ? translate(`enum.${subscription.billingCycle}`, {
                                defaultValue: subscription.billingCycle
                              })
                            : none
                        ],
                        [translate('renewals.startDate'), day(subscription.startDate)],
                        [translate('renewals.endDate'), day(subscription.endDate)],
                        [translate('renewalDate'), day(subscription.renewalDate)],
                        [translate('autoRenew'), yesNo(subscription.autoRenew)],
                        [translate('catalogDetail.noticeDeadline'), day(subscription.noticeDeadline?.value)],
                        [translate('renewals.midTermReduction'), yesNo(subscription.allowsMidTermReduction)],
                        [translate('catalogDetail.vendorMinimumSeats'), subscription.vendorMinimumSeats ?? none],
                        [
                          translate('catalogDetail.responsibleItAdmin'),
                          subscription.responsibleItAdmin?.fullName ?? none
                        ]
                      ]}
                    />
                  </FinanceSection>
                  {estimate && (
                    <FinanceSection title={translate('estimate')}>
                      {taxBasis === 'NO_PRICE' ? (
                        <p className='text-sm text-muted-foreground'>
                          {translate(
                            subscription.lines.some((line) => line.monthlyUnitPrice)
                              ? 'catalogW3.priceOnLines'
                              : 'noPrice'
                          )}
                        </p>
                      ) : (
                        <>
                          <FinanceStatGrid columns={4}>
                            <FinanceStat
                              label={translate('estimatedCost')}
                              value={money({ amount: estimate.estimatedCost, currency: 'VND' })}
                            />
                            <FinanceStat
                              label={translate('taxAmount')}
                              value={money({ amount: estimate.taxAmount, currency: 'VND' })}
                            />
                            <FinanceStat
                              label={translate('deductibleTaxAmount')}
                              value={money({ amount: estimate.deductibleTaxAmount, currency: 'VND' })}
                            />
                            <FinanceStat
                              label={translate('nonDeductibleTaxAmount')}
                              value={money({ amount: estimate.nonDeductibleTaxAmount, currency: 'VND' })}
                            />
                          </FinanceStatGrid>
                          <p className='text-xs text-muted-foreground'>
                            {translate(taxBasis === 'NO_PROFILE' ? 'estimateNoProfile' : 'estimateHint')}
                          </p>
                        </>
                      )}
                    </FinanceSection>
                  )}
                </>
              )}
              {section === 'seats' && (
                <>
                  {subscription.seats && (
                    <FinanceSection title={translate('catalogDetail.seatsTitle')}>
                      <FinanceStatGrid columns={4}>
                        <FinanceStat
                          label={translate('catalogDetail.seatsPurchased')}
                          value={subscription.seats.purchased ?? none}
                        />
                        <FinanceStat
                          label={translate('catalogDetail.seatsAssigned')}
                          value={subscription.seats.assigned}
                        />
                        <FinanceStat
                          label={translate('catalogDetail.seatsFree')}
                          value={subscription.seats.free ?? none}
                        />
                        <FinanceStat
                          label={translate('catalogDetail.seatsInRevocation')}
                          value={subscription.seats.inRevocation}
                        />
                      </FinanceStatGrid>
                    </FinanceSection>
                  )}
                  <CatalogSubscriptionLines lines={subscription.lines} openSingleLine={startAtSeats} />
                </>
              )}
              {section === 'renewals' && (
                <>
                  {showsAdjustment && <SubscriptionAdjustmentPanel subscriptionId={subscription.id} />}
                  <FinanceRenewalHistory subscriptionId={subscription.id} />
                  <CatalogMissedAdjustment subscriptionId={subscription.id} lines={subscription.lines} />
                </>
              )}
            </>
          )}
        </FinanceQueryState>
      </FinanceDrawer>
    </FinanceDetailPage>
  )
}
