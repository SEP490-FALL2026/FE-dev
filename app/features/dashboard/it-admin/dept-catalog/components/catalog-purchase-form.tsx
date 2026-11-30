import { CatalogProvisioningType } from '../enums/provisioning-type'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MoneyInput } from '~/shared/ui/money-input'
import { itMoneyPattern } from '../../shared/components/it-money-pattern'
import { DeclareSubscriptionBodyDtoKind } from '~/shared/api/generated/model/subscriptions/declareSubscriptionBodyDtoKind'
import { usePlanCreate } from '~/shared/api/generated/operations/plans/plan-create'
import { getPlanListQueryKey } from '~/shared/api/generated/operations/plans/plan-list'
import { useSubscriptionCreate } from '~/shared/api/generated/operations/subscriptions/subscription-create'
import { getSubscriptionListQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { usePlanGet } from '~/shared/api/generated/operations/plans/plan-get'
import { CatalogPlanRules, readPlanRules } from './catalog-plan-rules'
import type { PlanResponseDtoData } from '~/shared/api/generated/model/plans'
import { buildSubscriptionCreate } from '../subscription-create'
import { SubscriptionExtraFields } from './subscription-extra-fields'
import { useLicenseLotCreate, getLicenseLotListQueryKey } from '~/shared/api/generated/operations/license-lots'
import { usePurchaseWorkspaces } from '../hooks/use-purchase-workspaces'
import { CatalogWorkspaceSetup } from './catalog-workspace-setup'
export function CatalogPurchaseForm({
  mode,
  applicationId,
  applicationKind,
  planId,
  onClose,
  onPlanCreated,
  onSubscriptionCreated
}: {
  mode: 'plan' | 'subscription'
  applicationId: string
  applicationKind: string
  planId?: string
  onClose: () => void
  onPlanCreated?: (plan: NonNullable<PlanResponseDtoData>) => void
  onSubscriptionCreated?: (id: string) => void
}) {
  const { t: translate, i18n } = useTranslation('itCatalog')
  const [unitAmount, setUnitAmount] = useState('')
  const [selectedType, setSelectedType] = useState('')
  const [kind, setKind] = useState('')
  const [invalidTerms, setInvalidTerms] = useState(false)
  const [workspaceOpen, setWorkspaceOpen] = useState(false)
  const selectedPlan = usePlanGet(planId ?? '', { query: { enabled: mode === 'subscription' && !!planId } })
  const sharedPool = ['K2', 'K4'].includes(selectedPlan.data?.data?.provisioningType ?? '')
  const planType = selectedPlan.data?.data?.provisioningType
  const workspaceRequired = planType === 'K2' || (planType === 'K4' && selectedPlan.data?.data?.hasAdminConsole)
  const { workspaces, ready: workspacesReady } = usePurchaseWorkspaces(
    applicationId,
    mode === 'subscription' && !!workspaceRequired
  )
  const feedback = useItMutationFeedback([
    getPlanListQueryKey(),
    getSubscriptionListQueryKey(),
    getLicenseLotListQueryKey()
  ])
  const lot = useLicenseLotCreate({
    mutation: {
      ...feedback,
      onSuccess: async () => {
        await feedback.onSuccess()
        onClose()
      }
    }
  })
  const plan = usePlanCreate({
    mutation: {
      ...feedback,
      onSuccess: async (response) => {
        await feedback.onSuccess()
        if (response.data && onPlanCreated) onPlanCreated(response.data)
        else onClose()
      }
    }
  })
  const subscription = useSubscriptionCreate({
    mutation: {
      ...feedback,
      onSuccess: async (response) => {
        await feedback.onSuccess()
        if (response.data?.id && onSubscriptionCreated) onSubscriptionCreated(response.data.id)
        else onClose()
      }
    }
  })
  return (
    <>
      <ItFormDialog
        wide
        title={translate(mode === 'plan' ? 'addPlan' : planType === 'K4' ? 'addLicenseLot' : 'addSubscription')}
        pending={plan.isPending || subscription.isPending || lot.isPending}
        submitDisabled={
          mode === 'subscription' &&
          (selectedPlan.isFetching ||
            selectedPlan.isError ||
            !selectedPlan.data?.data ||
            !sharedPool ||
            !workspacesReady ||
            selectedPlan.data.data.keyBinding === 'DEVICE_BUNDLED')
        }
        submitLabel={translate('save')}
        onClose={onClose}
        onSubmit={(event) => {
          event.preventDefault()
          if (plan.isPending || subscription.isPending || lot.isPending) return
          const values = new FormData(event.currentTarget)
          if (mode === 'plan') {
            const provisioningType = Object.values(CatalogProvisioningType).find(
              (value) => value === values.get('provisioning')
            )
            const name = String(values.get('name') ?? '').trim()
            const rules = provisioningType ? readPlanRules(values, provisioningType) : null
            if (provisioningType && provisioningType !== 'K3' && name && rules)
              plan.mutate({
                data: {
                  applicationId,
                  name,
                  provisioningType,
                  ...rules
                }
              })
          } else if (planId) {
            if (!sharedPool || !workspacesReady || selectedPlan.data?.data?.keyBinding === 'DEVICE_BUNDLED') return
            if (planType === 'K4') {
              lot.mutate({
                data: {
                  planId,
                  purchasedOn: String(values.get('startDate') ?? ''),
                  licenseCount: Number(values.get('quantity')),
                  unitPrice: { amount: unitAmount, currency: 'VND' },
                  purpose: 'STOCK',
                  ...(values.get('workspaceId') ? { workspaceId: String(values.get('workspaceId')) } : {})
                }
              })
              return
            }
            const data = buildSubscriptionCreate(values, planId)
            if (data?.billingCycle === 'ANNUAL' && data.commitmentTermMonths === 1) {
              setInvalidTerms(true)
              return
            }
            setInvalidTerms(false)
            if (data) subscription.mutate({ data })
          }
        }}
      >
        {mode === 'plan' ? (
          <>
            <ItField label={translate('planName')} hint={translate('help.planName')}>
              <input
                placeholder={translate('placeholders.plan')}
                name='name'
                required
                maxLength={1000}
                className={itInputClass}
              />
            </ItField>
            <fieldset>
              <legend>
                {translate('provisioning')}{' '}
                <span aria-hidden='true' className='text-danger'>
                  *
                </span>
              </legend>
              <p className='text-xs font-normal text-muted-foreground'>{translate('help.provisioning')}</p>
              {Object.values(CatalogProvisioningType)
                .filter(
                  (value) =>
                    value !== 'K3' &&
                    (applicationKind === 'INTERNAL'
                      ? value === 'K5'
                      : value === 'K1' || value === 'K2' || value === 'K4')
                )
                .map((value) => (
                  <label key={value} className='flex min-h-11 items-center gap-2'>
                    <input
                      type='radio'
                      required
                      name='provisioning'
                      value={value}
                      onChange={() => setSelectedType(value)}
                    />
                    {translate(`enums.${value}`)}
                  </label>
                ))}
            </fieldset>
            {selectedType && <CatalogPlanRules key={selectedType} provisioningType={selectedType} />}
          </>
        ) : (
          <>
            {workspaceRequired && selectedPlan.data?.data?.workspaceProfile === null && (
              <div className='space-y-2'>
                <p className='text-sm text-muted-foreground'>{translate('subscriptionCreate.workspaceHint')}</p>
                <button type='button' className='underline' onClick={() => setWorkspaceOpen(true)}>
                  {translate('setup.openWorkspace')}
                </button>
              </div>
            )}
            {workspaceRequired && (
              <ItField label={translate('workspaceId')}>
                <select name='workspaceId' className={itInputClass} required={(workspaces.data?.length ?? 0) > 1}>
                  <option value=''>{translate('workspaceAuto')}</option>
                  {workspaces.data?.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>
                      {workspace.name}
                    </option>
                  ))}
                </select>
              </ItField>
            )}
            <fieldset>
              <legend>
                {translate('subscriptionKind')}{' '}
                <span aria-hidden='true' className='text-danger'>
                  *
                </span>
              </legend>
              <p className='text-xs font-normal text-muted-foreground'>{translate('help.subscriptionKind')}</p>
              {Object.values(DeclareSubscriptionBodyDtoKind)
                .filter((value) => value === (planType === 'K4' ? 'PERPETUAL' : 'TERM'))
                .map((value) => (
                  <label key={value} className='mr-4 inline-flex min-h-11 items-center gap-2'>
                    <input type='radio' required name='kind' value={value} onChange={() => setKind(value)} />
                    {translate(`enums.${value}`)}
                  </label>
                ))}
            </fieldset>
            <div className='grid gap-4 sm:grid-cols-2'>
              <ItField label={translate('quantity')} hint={translate('help.quantity')}>
                <input
                  name='quantity'
                  required={planType === 'K4'}
                  type='number'
                  min={planType === 'K4' ? 1 : 0}
                  max={planType === 'K4' ? 10000 : 1000000000}
                  step={1}
                  className={itInputClass}
                />
              </ItField>
              <ItField
                label={translate(planType === 'K4' ? 'unitAmount' : 'monthlyUnitAmount')}
                hint={translate('help.unitAmount')}
              >
                <MoneyInput
                  required={planType === 'K4'}
                  inputMode='numeric'
                  pattern={itMoneyPattern(i18n.resolvedLanguage, false)}
                  maxLength={16}
                  value={unitAmount}
                  onValueChange={setUnitAmount}
                  className={itInputClass}
                />
              </ItField>
              <input type='hidden' name='amount' value={unitAmount} />
              <ItField label={translate('startDate')} hint={translate('help.startDate')}>
                <input name='startDate' required={planType === 'K4'} type='date' className={itInputClass} />
              </ItField>
            </div>
            {kind === 'TERM' && (
              <>
                <fieldset>
                  <legend>{translate('billingCycle')}</legend>
                  {(['MONTHLY', 'ANNUAL'] as const)
                    .filter((value) => planType !== 'K1' || value === 'MONTHLY')
                    .map((value) => (
                      <label key={value} className='mr-4 inline-flex min-h-11 items-center gap-2'>
                        <input type='radio' name='billingCycle' value={value} />
                        {translate(`enums.${value}`)}
                      </label>
                    ))}
                </fieldset>
                <fieldset>
                  <legend>{translate('setup.commitment')}</legend>
                  {([1, 12] as const)
                    .filter((value) => planType !== 'K1' || value === 1)
                    .map((value) => (
                      <label key={value} className='mr-4 inline-flex min-h-11 items-center gap-2'>
                        <input type='radio' name='commitmentTermMonths' value={value} />
                        {translate('setup.monthCount', { count: value })}
                      </label>
                    ))}
                </fieldset>
                {invalidTerms && (
                  <p role='alert' className='text-sm text-danger'>
                    {translate('subscriptionCreate.invalidTerms')}
                  </p>
                )}
              </>
            )}
            <SubscriptionExtraFields minimal allowPrimary={false} onDirty={() => {}} />
          </>
        )}
      </ItFormDialog>
      {workspaceOpen && planId && <CatalogWorkspaceSetup planId={planId} onClose={() => setWorkspaceOpen(false)} />}
    </>
  )
}
