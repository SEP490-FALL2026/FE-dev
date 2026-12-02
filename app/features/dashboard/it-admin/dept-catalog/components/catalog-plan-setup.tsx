import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PlanResponseDtoData } from '~/shared/api/generated/model/plans'
import { itButtonClass, itPrimaryClass } from '../../shared/components/it-form'
import { CatalogPurchaseForm } from './catalog-purchase-form'
import { SubscriptionDetail } from './subscription-detail'
import { CatalogWorkspaceSetup } from './catalog-workspace-setup'
import { CatalogPlanTerms } from './catalog-plan-terms'
import { CatalogLicenseLots } from '../../shared/components/catalog-license-lots'
import { CatalogPlanSubscriptions } from './catalog-plan-subscriptions'

export type SetupPlan = Pick<
  NonNullable<PlanResponseDtoData>,
  'id' | 'applicationId' | 'applicationName' | 'name' | 'provisioningType' | 'hasAdminConsole'
> & { keyBinding?: NonNullable<PlanResponseDtoData>['keyBinding'] }
export function CatalogPlanSetup({
  plan,
  applicationKind,
  onBack
}: {
  plan: SetupPlan
  applicationKind: string
  onBack: () => void
}) {
  const { t: translate } = useTranslation('itCatalog')
  const [view, setView] = useState<'summary' | 'subscription' | 'workspace' | 'terms'>('summary')
  const [subscriptionId, setSubscriptionId] = useState('')
  const isBundled = plan.provisioningType === 'K4' && plan.keyBinding === 'DEVICE_BUNDLED'
  if (subscriptionId) return <SubscriptionDetail id={subscriptionId} onBack={() => setSubscriptionId('')} />
  if (view === 'terms') return <CatalogPlanTerms planId={plan.id} onBack={() => setView('summary')} />
  if (view === 'workspace') return <CatalogWorkspaceSetup planId={plan.id} onClose={() => setView('summary')} />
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
      <p className='text-sm text-muted-foreground'>{translate('setup.intro')}</p>
      {plan.provisioningType === 'K4' && !isBundled && <CatalogLicenseLots planId={plan.id} />}
      {plan.provisioningType === 'K2' && <CatalogPlanSubscriptions planId={plan.id} onEdit={setSubscriptionId} />}
      {(plan.provisioningType === 'K2' || (plan.provisioningType === 'K4' && !isBundled)) && (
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
      {(plan.provisioningType === 'K2' || (plan.provisioningType === 'K4' && plan.hasAdminConsole && !isBundled)) && (
        <article className='space-y-2 rounded-lg border border-border bg-surface p-4'>
          <h2 className='font-semibold'>{translate('setup.workspace')}</h2>
          <p className='text-sm text-muted-foreground'>{translate('setup.workspaceHint')}</p>
          <button type='button' className={itButtonClass} onClick={() => setView('workspace')}>
            {translate('setup.openWorkspace')}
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
