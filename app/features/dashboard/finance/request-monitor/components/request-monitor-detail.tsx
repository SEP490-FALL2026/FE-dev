import { ArrowLeft } from 'lucide-react'
import { TicketReference } from '~/entities/request/tickets/ticket-reference'
import { RequestReply } from '~/entities/request/tickets/request-reply'
import { useTranslation } from 'react-i18next'
import { requestTerm } from '~/entities/request/request-term'
import { RequestProgressPanel } from '~/entities/request/components/request-progress-panel'
import { RequestPlanSwitch } from '~/entities/request/components/request-plan-switch'
import { RequestHistoryDisclosure } from '~/entities/request/components/request-history-disclosure'
import { useBudgetCostCenterLabel } from '~/entities/budget/hooks/use-budget-cost-center-label'
import { useAccessRequestGet } from '~/shared/api/generated/operations/access-requests/access-request-get'
import {
  FinanceButton,
  FinanceEmpty,
  FinancePage,
  FinanceQueryState,
  FinanceSection,
  FinanceStat,
  FinanceStatGrid,
  FinanceStatus
} from '../../shared/components/finance-ui'
import { formatMoney } from '../../shared/finance-money'
import { RequestBudgetCheck } from './request-budget-check'

/** Read-only detail of one Request Finance oversees, with the budget check the spend decision relied on. */
export function RequestMonitorDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { t: translate, i18n } = useTranslation('financeRequests')
  const query = useAccessRequestGet(id)
  const data = query.data?.data
  const request = data && 'request' in data ? data.request : undefined
  const pricing = request?.pricing
  const billingCycle = pricing?.kind === 'RECURRING' ? pricing.billingCycle : null
  const annualCost = request?.cost?.currentYear
  const unitPrice = pricing?.unitPrice ? formatMoney(pricing.unitPrice, i18n.language) : null
  const unitPriceText =
    unitPrice && billingCycle && billingCycle !== 'OTHER'
      ? translate(`detail.pricePerCycle.${billingCycle}`, { price: unitPrice })
      : (unitPrice ?? translate('detail.noUnitPrice'))
  const costCenter = useBudgetCostCenterLabel(request?.costCenter, request?.budgetYear)
  const term = requestTerm(request?.termMonths, request?.cost ? request.cost.nextYear !== null : undefined)
  const termText =
    term.kind === 'MONTHS'
      ? translate('detail.months', { count: term.months })
      : term.kind === 'OPEN_ENDED'
        ? translate('longTerm')
        : term.kind === 'ONE_TIME'
          ? translate('oneTime')
          : translate('none')
  const software = request?.plan?.applicationName ?? request?.plan?.planName
  const row = (label: string, value: string | number | null | undefined) => (
    <div className='min-w-0'>
      <dt className='text-xs font-medium text-muted-foreground'>{label}</dt>
      <dd className='mt-1 text-sm wrap-break-word text-foreground'>{value ?? translate('none')}</dd>
    </div>
  )
  return (
    <FinancePage
      title={
        software
          ? `${software}${request?.plan?.planName && request.plan.planName !== software ? ` · ${request.plan.planName}` : ''}`
          : translate('detail.title')
      }
      actions={
        <FinanceButton variant='ghost' onClick={onBack}>
          <ArrowLeft aria-hidden className='size-4' strokeWidth={1.5} />
          {translate('back')}
        </FinanceButton>
      }
    >
      <FinanceQueryState query={query} skeleton='detail'>
        {request ? (
          <>
            <RequestPlanSwitch request={request} />
            <TicketReference reference={request.ticketRef} />
            <RequestReply reply={request.latestReply} />
            <RequestProgressPanel id={id} state={request.state} routingMode={request.routing.mode} />
            <FinanceStatGrid columns={4}>
              <FinanceStat
                label={translate('stateLabel')}
                value={
                  <FinanceStatus
                    value={request.state}
                    label={translate(`state.${request.state}`, { defaultValue: request.state })}
                  />
                }
              />
              <FinanceStat
                label={translate('type.label')}
                value={translate(`type.${request.type}`, { defaultValue: request.type })}
              />
              <FinanceStat label={translate('detail.term')} value={termText} />
              <FinanceStat
                label={translate('submittedAt')}
                value={new Date(request.submittedAt).toLocaleDateString(i18n.language)}
              />
            </FinanceStatGrid>
            <FinanceSection title={translate('detail.pricing')}>
              <FinanceStatGrid columns={annualCost ? 3 : 2}>
                <FinanceStat
                  label={translate('detail.requestQuantity')}
                  value={new Intl.NumberFormat(i18n.language).format(request.lineCount)}
                />
                <FinanceStat label={translate('detail.unitPrice')} value={unitPriceText} />
                {annualCost && (
                  <FinanceStat
                    label={translate('detail.annualPreTaxCost', { year: annualCost.year })}
                    value={formatMoney(annualCost.amount, i18n.language)}
                  />
                )}
              </FinanceStatGrid>
            </FinanceSection>
            <FinanceSection title={translate('detail.info')}>
              <dl className='grid gap-4 rounded-xl border border-border/70 bg-surface p-4 shadow-[0_1px_2px_0_rgba(0,0,0,0.04)] sm:grid-cols-2 sm:p-5 lg:grid-cols-3'>
                {row(translate('requester'), request.requester.fullName)}
                {row(
                  translate('beneficiary'),
                  request.lineCount > 1
                    ? translate('groupLines', { count: request.lineCount })
                    : request.beneficiary?.fullName
                )}
                {row(translate('department'), request.department.name)}
                {row(translate('costCenter'), costCenter)}
                {row(translate('budgetYear'), request.budgetYear)}
                {request.vendorChargeUntilRenewal &&
                  row(
                    translate('detail.vendorChargeUntilRenewal'),
                    [
                      translate('detail.vendorChargeUntilDate', {
                        amount: formatMoney(request.vendorChargeUntilRenewal.amount, i18n.language),
                        until: request.vendorChargeUntilRenewal.until,
                        mode: translate(`detail.vendorChargeModes.${request.vendorChargeUntilRenewal.mode}`)
                      }),
                      request.vendorChargeUntilRenewal.tierStepSeats
                        ? translate('detail.vendorChargeTierStep', {
                            seats: request.vendorChargeUntilRenewal.tierStepSeats
                          })
                        : null
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  )}
              </dl>
            </FinanceSection>
            <FinanceSection title={translate('detail.reason')}>
              <p className='rounded-xl border border-border/70 bg-surface p-4 text-sm leading-relaxed wrap-break-word whitespace-pre-wrap shadow-[0_1px_2px_0_rgba(0,0,0,0.04)] sm:p-5'>
                {request.businessReason}
              </p>
              <RequestHistoryDisclosure key={id} id={id} />
            </FinanceSection>
            <RequestBudgetCheck requestId={id} />
          </>
        ) : (
          <FinanceEmpty />
        )}
      </FinanceQueryState>
    </FinancePage>
  )
}
