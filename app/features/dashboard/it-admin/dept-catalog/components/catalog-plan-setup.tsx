import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PlanResponseDtoData } from '~/shared/api/generated/model/plans'
import { itButtonClass, itPrimaryClass } from '../../shared/components/it-form'
import { CatalogPurchaseForm } from './catalog-purchase-form'
import { CatalogPlanTerms } from './catalog-plan-terms'
import { CatalogLicenseLots } from '../../shared/components/catalog-license-lots'
import { CatalogPlanEditor } from './catalog-plan-editor'
import { usePlanGet } from '~/shared/api/generated/operations/plans/plan-get'
import { ItQueryState } from '../../shared/components/it-query-state'
import { CatalogSeatBaseline } from './catalog-seat-baseline'

export type SetupPlan = Pick<
  NonNullable<PlanResponseDtoData>,
  'id' | 'applicationId' | 'applicationName' | 'name' | 'provisioningType' | 'hasAdminConsole'
> & { keyBinding?: NonNullable<PlanResponseDtoData>['keyBinding'] }
export function CatalogPlanSetup({
  plan: initialPlan,
  applicationKind,
  onBack,
  onOpenWorkspaces
}: {
  plan: SetupPlan
  applicationKind: string
  onBack: () => void
  onOpenWorkspaces: () => void
}) {
  const { t: translate } = useTranslation('itCatalog')
  const detail = usePlanGet(initialPlan.id)
  const plan = detail.data?.data ?? initialPlan
  const [editing, setEditing] = useState(false)
  const [view, setView] = useState<'summary' | 'subscription' | 'terms'>('summary')
  const isBundled = plan.provisioningType === 'K4' && plan.keyBinding === 'DEVICE_BUNDLED'
  if (view === 'terms') return <CatalogPlanTerms planId={plan.id} onBack={() => setView('summary')} />
  return (
    <section className='space-y-5'>
      <button type='button' className={itButtonClass} onClick={onBack}>
        {translate('back')}
      </button>
      <header>
        <h1 className='text-2xl font-semibold'>
          {plan.applicationName} · {plan.name}
        </h1>
        <p className='text-sm text-muted-foreground'>
          {translate(`applicationProvisionValues.${plan.provisioningType}`, { defaultValue: translate('unknown') })}
          {plan.provisioningType === 'K4' && plan.keyBinding
            ? ` · ${translate(`keyBindingValues.${plan.keyBinding}`, { defaultValue: plan.keyBinding })}`
            : ''}
        </p>
      </header>
      <ItQueryState query={detail}>{null}</ItQueryState>
      <button type='button' className={itButtonClass} onClick={() => setEditing(true)}>
        {translate('editPlan')}
      </button>
      {editing && <CatalogPlanEditor id={plan.id} onClose={() => setEditing(false)} />}
      {plan.provisioningType === 'K4' && !isBundled && <CatalogLicenseLots planId={plan.id} />}
      {(plan.provisioningType === 'K1' || plan.provisioningType === 'K2' || plan.provisioningType === 'K5') && (
        <CatalogSeatBaseline
          applicationId={plan.applicationId}
          planId={plan.id}
          provisioningType={plan.provisioningType}
        />
      )}
      {plan.provisioningType === 'K2' && (
        <article className='space-y-2 rounded-lg border border-border bg-surface p-4'>
          <h2 className='font-semibold'>{translate('setup.subscription')}</h2>
          <p className='text-sm text-muted-foreground'>{translate('setup.manageSubscriptionsHint')}</p>
          <button type='button' className={itButtonClass} onClick={onOpenWorkspaces}>
            {translate('setup.manageSubscriptions')}
          </button>
        </article>
      )}
      {plan.provisioningType === 'K4' && plan.hasAdminConsole && !isBundled && (
        <button type='button' className={itButtonClass} onClick={onOpenWorkspaces}>
          {translate('setup.openWorkspace')}
        </button>
      )}
      {plan.provisioningType === 'K4' && !isBundled && (
        <article className='space-y-2 rounded-lg border border-border bg-surface p-4'>
          <h2 className='font-semibold'>
            {translate(plan.provisioningType === 'K4' ? 'licenseLots' : 'setup.subscription')}
          </h2>
          <p className='text-sm text-muted-foreground'>{translate('setup.subscriptionHint')}</p>
          <button type='button' className={itPrimaryClass} onClick={() => setView('subscription')}>
            {translate(plan.provisioningType === 'K4' ? 'addLicenseLot' : 'addSubscription')}
          </button>
        </article>
      )}
      <article className='space-y-2 rounded-lg border border-border bg-surface p-4'>
        <h2 className='font-semibold'>{translate('setup.terms')}</h2>
        <button type='button' className={itButtonClass} onClick={() => setView('terms')}>
          {translate('terms.open')}
        </button>
      </article>
      {view === 'subscription' && (
        <CatalogPurchaseForm
          mode='subscription'
          applicationId={plan.applicationId}
          applicationKind={applicationKind}
          planId={plan.id}
          onClose={() => setView('summary')}
          onSubscriptionCreated={() => {
            setView('summary')
          }}
        />
      )}
    </section>
  )
}
