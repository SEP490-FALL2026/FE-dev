import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'
import { AlertTriangle, Clock } from 'lucide-react'
import { RequestProgressPanel } from '~/entities/request/components/request-progress-panel'
import { RequestHistoryDisclosure } from '~/entities/request/components/request-history-disclosure'
import { useBudgetCostCenterLabel } from '~/entities/budget/hooks/use-budget-cost-center-label'
import { useTranslation } from 'react-i18next'
import type { spendApprovalGet } from '~/shared/api/generated/operations/spend-approvals/spend-approval-get'
import {
  ApprovalsSection,
  ApprovalsStat,
  ApprovalsStatGrid,
  ApprovalsStatus
} from '../../shared/components/approvals-ui'
import { formatMoney } from '../../shared/approvals-money'
import { useRequestTermText } from '../../shared/hooks/use-request-term-text'
import { requestTerm } from '~/entities/request/request-term'
import { SPEND_ROUTING_MODE } from '../enums/spend-routing-mode'
import { useDashboardFormat } from '../../../dashboard-ui'

export type SpendApproval = NonNullable<Awaited<ReturnType<typeof spendApprovalGet>>['data']>['spendApproval']

const noticeClass = 'flex items-start gap-2 rounded-lg border px-4 py-3 text-sm'

function FactList({ facts }: { facts: { label: string; value: string; numeric?: boolean }[] }) {
  return (
    <>
      {facts.map(({ label, value, numeric }) => (
        <div key={label} className='min-w-0'>
          <dt className='text-xs text-muted-foreground'>{label}</dt>
          <dd className={`mt-1 truncate text-sm ${numeric ? 'font-mono tabular-nums' : ''}`} title={value}>
            {value}
          </dd>
        </div>
      ))}
    </>
  )
}

export function SpendRequestFacts({ approval, isGroup }: { approval: SpendApproval; isGroup: boolean }) {
  const { t: translate, i18n } = useTranslation('approvalsSpend')
  const { formatDate, formatDateTime, formatNumber } = useDashboardFormat()
  const termText = useRequestTermText()
  const {
    request,
    step,
    need,
    cost,
    assessment,
    decision,
    routing,
    budgetSnapshot,
    annualVendorAmount,
    termCost,
    nextYearBudget
  } = approval
  const costCenter = useBudgetCostCenterLabel(request.costCenter, request.budgetYear)
  const costBasis: string = cost?.basis ?? ''
  const showEstimateAmounts = costBasis !== 'NO_PRICE' && costBasis !== 'NOT_APPLICABLE'
  const headlineCost = showEstimateAmounts ? (cost?.totalPayable ?? cost?.estimatedCost) : null
  const payableYear = termCost?.currentYear.year ?? request.budgetYear
  const payableLabel = payableYear ? translate('totalPayableForYear', { year: payableYear }) : translate('totalPayable')
  let costHint = translate('costNoProfile', { group: cost?.taxGroup })
  switch (costBasis) {
    case 'PROFILE':
      costHint = translate('costProfile', { group: cost?.taxGroup })
      break
    case 'NO_PROFILE':
      costHint = translate('costZeroTax')
      break
    case 'NO_PRICE':
      costHint = translate('costNoPrice')
      break
    case 'NOT_APPLICABLE':
      costHint = translate('costNotApplicable')
      break
  }
  return (
    <div className='space-y-6'>
      <RequestProgressPanel id={approval.requestId} state={request.state} routingMode={routing.mode} />
      <div className='flex flex-wrap items-center gap-3'>
        <ApprovalsStatus value={step.state} />
      </div>
      {step.waitingReason && (
        <p role='status' className={`${noticeClass} border-warning/30 bg-warning/10 text-warning-ink`}>
          <Clock aria-hidden className='mt-0.5 size-4 shrink-0' strokeWidth={1.5} />
          {translate(`waitingReason.${step.waitingReason}`, { defaultValue: translate('waitingReason.unknown') })}
        </p>
      )}
      {routing.mode === SPEND_ROUTING_MODE.ONE_STEP && (
        <div className={`${noticeClass} border-warning/30 bg-warning/10 text-warning-ink`}>
          <AlertTriangle aria-hidden className='mt-0.5 size-4 shrink-0' strokeWidth={1.5} />
          <p>
            {translate(`oneStepReason.${routing.oneStepReason ?? 'UNKNOWN'}`, {
              defaultValue: translate('oneStepReason.UNKNOWN')
            })}
          </p>
        </div>
      )}
      {budgetSnapshot?.reserveConfirmation && (
        <div className={`${noticeClass} border-warning/30 bg-warning/10 text-warning-ink`}>
          <AlertTriangle aria-hidden className='mt-0.5 size-4 shrink-0' strokeWidth={1.5} />
          <div className='space-y-1'>
            <p className='font-medium'>
              {translate('reserveConfirmedBy', { name: budgetSnapshot.reserveConfirmation.confirmedBy.fullName })}
            </p>
            <p className='whitespace-pre-wrap'>{budgetSnapshot.reserveConfirmation.reason}</p>
          </div>
        </div>
      )}
      <ApprovalsStatGrid>
        <ApprovalsStat
          label={payableLabel}
          value={headlineCost ? formatMoney(headlineCost, i18n.language) : translate('unavailable')}
          emphasis
        />
        <ApprovalsStat
          label={translate('term')}
          value={termText(requestTerm(request.termMonths, termCost ? termCost.nextYear !== null : undefined))}
        />
        {annualVendorAmount && (
          <ApprovalsStat
            label={translate('annualVendorAmount')}
            value={formatMoney(annualVendorAmount, i18n.language)}
          />
        )}
        <ApprovalsStat label={translate('openedAt')} value={formatDate(step.openedAt)} />
        <ApprovalsStat label={translate('sla')} value={formatNumber(step.slaWorkingDays)} />
        <ApprovalsStat label={translate('budgetYear')} value={request.budgetYear ?? translate('unavailable')} />
        {request.expectedEndDate && (
          <ApprovalsStat label={translate('legacyEndDate')} value={formatDate(request.expectedEndDate)} />
        )}
      </ApprovalsStatGrid>
      {approval.vendorChargeUntilRenewal && (
        <ApprovalsSection title={translate('vendorChargeTitle')}>
          <ApprovalsStatGrid>
            <ApprovalsStat
              label={translate('vendorChargeUntil')}
              value={formatDate(approval.vendorChargeUntilRenewal.until)}
            />
            <ApprovalsStat
              label={translate('vendorChargeAmount')}
              value={
                formatDecimalMoney(approval.vendorChargeUntilRenewal.amount, i18n.language) ?? translate('unavailable')
              }
            />
            <ApprovalsStat
              label={translate('vendorChargeMode')}
              value={translate(`vendorChargeModes.${approval.vendorChargeUntilRenewal.mode}`)}
            />
            {approval.vendorChargeUntilRenewal.tierStepSeats !== undefined && (
              <ApprovalsStat
                label={translate('tierStepSeats')}
                value={formatNumber(approval.vendorChargeUntilRenewal.tierStepSeats)}
              />
            )}
          </ApprovalsStatGrid>
        </ApprovalsSection>
      )}
      {termCost && (
        <ApprovalsSection title={translate('termCostTitle')}>
          <ApprovalsStatGrid>
            <ApprovalsStat
              label={translate('termCurrentYear', { year: termCost.currentYear.year })}
              value={formatMoney(termCost.currentYear.amount, i18n.language)}
              emphasis
            />
            {termCost.currentYear.months !== null && (
              <ApprovalsStat
                label={translate('termCurrentYearMonths', { year: termCost.currentYear.year })}
                value={formatNumber(termCost.currentYear.months)}
              />
            )}
            {termCost.nextYear && (
              <ApprovalsStat
                label={translate('termNextYear')}
                value={formatMoney(termCost.nextYear.amount, i18n.language)}
              />
            )}
            {termCost.months !== null && (
              <ApprovalsStat label={translate('termStartedMonths')} value={formatNumber(termCost.months)} />
            )}
          </ApprovalsStatGrid>
          {termCost.nextYear && (
            <p className='text-xs text-muted-foreground'>
              {termCost.nextYear.months === null
                ? translate('termNextYearStartDate', { date: formatDate(termCost.nextYear.from) })
                : translate('termNextYearFrom', {
                    date: formatDate(termCost.nextYear.from),
                    count: termCost.nextYear.months
                  })}
            </p>
          )}
          {termCost.months !== null &&
            termCost.currentYear.months !== null &&
            termCost.nextYear?.months != null &&
            termCost.currentYear.months + termCost.nextYear.months !== termCost.months && (
              <p className='text-xs text-muted-foreground'>{translate('termBillingMonthsHint')}</p>
            )}
          {termCost.termCutAt && (
            <p role='status' className={`${noticeClass} border-warning/30 bg-warning/10 text-warning-ink`}>
              {translate('termCutAt', { date: formatDate(termCost.termCutAt) })}
            </p>
          )}
        </ApprovalsSection>
      )}
      {budgetSnapshot && (
        <ApprovalsSection title={translate('snapshotTitle', { year: budgetSnapshot.year })}>
          <p className='text-xs text-muted-foreground'>
            {translate(budgetSnapshot.decisionSnapshotCheckId ? 'snapshotKept' : 'snapshotLive')}
          </p>
          {budgetSnapshot.base === null && budgetSnapshot.remainingBase === null ? (
            <p role='status' className='text-sm text-warning-ink'>
              {translate('snapshotNone')}
            </p>
          ) : (
            <dl className='grid gap-px overflow-hidden rounded-lg border border-border/70 bg-border/70 sm:grid-cols-2 lg:grid-cols-3'>
              {(
                [
                  ['baseAmount', budgetSnapshot.base],
                  ['reserveAmount', budgetSnapshot.reserve],
                  ['spent', budgetSnapshot.spent],
                  ['held', budgetSnapshot.committed],
                  ['snapshotPending', budgetSnapshot.pending],
                  ['remainingBase', budgetSnapshot.remainingBase],
                  ['remainingWithReserve', budgetSnapshot.remainingWithReserve],
                  ['overBaseBy', budgetSnapshot.overBaseBy, budgetSnapshot.remainingBase],
                  ['overBy', budgetSnapshot.overBy, budgetSnapshot.remainingWithReserve]
                ] as const
              ).map(([key, value, comparisonAmount]) => (
                <ApprovalsStat
                  key={key}
                  label={translate(key)}
                  value={
                    value
                      ? formatMoney(value, i18n.language)
                      : translate(comparisonAmount ? 'budgetNotExceeded' : 'unavailable')
                  }
                />
              ))}
            </dl>
          )}
          <p className='text-xs text-muted-foreground'>
            {translate('snapshotComputedAt')} {formatDateTime(budgetSnapshot.computedAt)}
          </p>
        </ApprovalsSection>
      )}
      {nextYearBudget && (
        <ApprovalsSection title={translate('nextYearTitle', { year: nextYearBudget.year })}>
          {nextYearBudget.approved === null ? (
            <p role='status' className='text-sm text-muted-foreground'>
              {translate('nextYearNoBudget', { year: nextYearBudget.year })}
            </p>
          ) : (
            <dl className='grid gap-px overflow-hidden rounded-lg border border-border/70 bg-border/70 sm:grid-cols-3'>
              <ApprovalsStat
                label={translate('nextYearApproved')}
                value={formatMoney(nextYearBudget.approved, i18n.language)}
              />
              <ApprovalsStat
                label={translate('nextYearRemaining')}
                value={
                  nextYearBudget.remaining
                    ? formatMoney(nextYearBudget.remaining, i18n.language)
                    : translate('unavailable')
                }
              />
              <ApprovalsStat
                label={translate('nextYearRemainingAfter')}
                value={
                  nextYearBudget.remainingAfter
                    ? formatMoney(nextYearBudget.remainingAfter, i18n.language)
                    : translate('unavailable')
                }
              />
            </dl>
          )}
          {nextYearBudget.warning && (
            <p role='status' className={`${noticeClass} border-warning/30 bg-warning/10 text-warning-ink`}>
              <AlertTriangle aria-hidden className='mt-0.5 size-4 shrink-0' strokeWidth={1.5} />
              {translate('nextYearWarning', { year: nextYearBudget.year })}
            </p>
          )}
          {nextYearBudget.ceilingRemainingAfter && (
            <ApprovalsStat
              label={translate('nextYearCeilingRemaining')}
              value={formatMoney(nextYearBudget.ceilingRemainingAfter, i18n.language)}
            />
          )}
          {nextYearBudget.ceilingWarning && (
            <p role='status' className={`${noticeClass} border-warning/30 bg-warning/10 text-warning-ink`}>
              <AlertTriangle aria-hidden className='mt-0.5 size-4 shrink-0' strokeWidth={1.5} />
              {translate('nextYearCeilingWarning', { year: nextYearBudget.year })}
            </p>
          )}
        </ApprovalsSection>
      )}
      <ApprovalsSection title={translate('requestInfo')}>
        <dl className='grid gap-4 rounded-lg border border-border/70 bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3'>
          <FactList
            facts={[
              { label: translate('requester'), value: request.requester.fullName },
              {
                label: translate('beneficiary'),
                value: request.beneficiary?.fullName ?? translate(isGroup ? 'group' : 'unavailable')
              },
              { label: translate('costCenter'), value: costCenter ?? translate('unavailable') },
              { label: translate('assignee'), value: step.assignee?.fullName ?? translate('unavailable') },
              { label: translate('need'), value: need?.decidedBy.fullName ?? translate('unavailable') }
            ]}
          />
          <div className='min-w-0 sm:col-span-2 lg:col-span-3'>
            <dt className='text-xs text-muted-foreground'>{translate('reason')}</dt>
            <dd className='mt-1 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]'>{request.businessReason}</dd>
          </div>
        </dl>
        <RequestHistoryDisclosure key={approval.requestId} id={approval.requestId} />
      </ApprovalsSection>
      {cost && (
        <ApprovalsSection
          title={translate('costs')}
          actions={
            showEstimateAmounts && (
              <ApprovalsStatus value={costBasis === 'NO_PROFILE' ? 'ESTIMATE_NO_PROFILE' : cost.label} />
            )
          }
        >
          <p className='text-sm text-muted-foreground'>{costHint}</p>
          {showEstimateAmounts && (
            <dl className='grid gap-px overflow-hidden rounded-lg border border-border/70 bg-border/70 sm:grid-cols-2 lg:grid-cols-3'>
              {(['preTax', 'tax', 'deductibleTax', 'nonDeductibleTax', 'estimatedCost', 'totalPayable'] as const).map(
                (key) => (
                  <ApprovalsStat
                    key={key}
                    label={key === 'totalPayable' ? payableLabel : translate(key)}
                    value={formatMoney(cost[key], i18n.language)}
                  />
                )
              )}
            </dl>
          )}
        </ApprovalsSection>
      )}
      {assessment && (
        <ApprovalsSection title={translate('assessment')}>
          <dl className='grid gap-4 rounded-lg border border-border/70 bg-surface p-4 sm:grid-cols-2'>
            <div>
              <dt className='text-xs text-muted-foreground'>{translate('classification')}</dt>
              <dd className='mt-1'>
                <ApprovalsStatus value={assessment.classification} />
              </dd>
            </div>
            <div>
              <dt className='text-xs text-muted-foreground'>{translate('controlLevel')}</dt>
              <dd className='mt-1'>
                <ApprovalsStatus value={assessment.controlLevel} />
              </dd>
            </div>
            <FactList
              facts={[
                {
                  label: translate('controlRisk'),
                  value: assessment.controlRiskNote ?? translate('unavailable')
                },
                { label: translate('sensitivity'), value: assessment.dataSensitivity ?? translate('unavailable') },
                {
                  label: translate('equivalent'),
                  value: assessment.equivalentTool?.planName ?? translate('unavailable')
                }
              ]}
            />
          </dl>
        </ApprovalsSection>
      )}
      {decision && (
        <ApprovalsSection title={translate('savedDecision')} actions={<ApprovalsStatus value={decision.decision} />}>
          <div className='space-y-2 rounded-lg border border-border/70 bg-surface p-4'>
            <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
              <span>{decision.decidedBy.fullName}</span>
              <span className='font-mono text-xs text-muted-foreground tabular-nums'>
                {formatDateTime(decision.decidedAt)}
              </span>
            </div>
            {decision.reason && <p className='text-sm whitespace-pre-wrap'>{decision.reason}</p>}
          </div>
        </ApprovalsSection>
      )}
    </div>
  )
}
