import { ItDateInput } from '~/features/dashboard/it-admin/shared/components/it-date-input'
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
import { ItField, ItFormDialog, itInputClass, itButtonClass } from '../../shared/components/it-form'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { usePlanGet } from '~/shared/api/generated/operations/plans/plan-get'
import { CatalogPlanRules, readPlanRules } from './catalog-plan-rules'
import type { PlanResponseDtoData } from '~/shared/api/generated/model/plans'
import { buildSubscriptionCreate } from '../subscription-create'
import { SubscriptionExtraFields } from './subscription-extra-fields'
import { getLicenseLotListQueryKey } from '~/shared/api/generated/operations/license-lots'
import { usePurchaseWorkspaces } from '../hooks/use-purchase-workspaces'
import { CatalogWorkspaceSetup } from './catalog-workspace-setup'
import { LicenseLotCreate } from '../../shared/components/license-lot-create'
import { LicenseLotDetail } from '../../shared/components/license-lot-detail'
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
  const [createdLot, setCreatedLot] = useState('')
  const selectedPlan = usePlanGet(planId ?? '', { query: { enabled: mode === 'subscription' && !!planId } })
  const sharedPool = selectedPlan.data?.data?.provisioningType === 'K2'
  const planType = selectedPlan.data?.data?.provisioningType
  const workspaceRequired = planType === 'K2'
  const { workspaces, ready: workspacesReady } = usePurchaseWorkspaces(
    applicationId,
    mode === 'subscription' && !!workspaceRequired
  )
  const feedback = useItMutationFeedback([
    getPlanListQueryKey(),
    getSubscriptionListQueryKey(),
    getLicenseLotListQueryKey()
  ])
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
  if (mode === 'subscription' && planId && planType === 'K4') {
    if (createdLot)
      return (
        <section className='space-y-4'>
          <button type='button' className={itButtonClass} onClick={onClose}>
            {translate('back')}
          </button>
          <LicenseLotDetail id={createdLot} />
        </section>
      )
    return <LicenseLotCreate planId={planId} onClose={onClose} onCreated={setCreatedLot} />
  }
  return (
    <>
      <ItFormDialog
        wide
        title={translate(mode === 'plan' ? 'addPlan' : 'addSubscription')}
        pending={plan.isPending || subscription.isPending}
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
          if (plan.isPending || subscription.isPending) return
          const values = new FormData(event.currentTarget)
          if (mode === 'plan') {
            const provisioningType = Object.values(CatalogProvisioningType).find(
              (value) => value === values.get('provisioning')
            )
            const name = String(values.get('name') ?? '').trim()
            const rules = provisioningType ? readPlanRules(values, provisioningType) : null
            if (provisioningType && name && rules)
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
                .filter((value) =>
                  applicationKind === 'INTERNAL' ? value === 'K5' : value === 'K1' || value === 'K2' || value === 'K4'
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
                .filter((value) => value === 'TERM')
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

                  type='number'
                  min={0}
                  max={1000000000}
                  step={1}
                  className={itInputClass}
                />
              </ItField>
              <ItField label={translate('monthlyUnitAmount')} hint={translate('help.unitAmount')}>
                <MoneyInput
                  inputMode='numeric'
                  pattern={itMoneyPattern(i18n.resolvedLanguage, false)}
                  maxLength={13}
                  value={unitAmount}
                  onValueChange={setUnitAmount}
                  className={itInputClass}
                />
              </ItField>
              <input type='hidden' name='amount' value={unitAmount} />
              <ItField label={translate('startDate')} hint={translate('help.startDate')}>
                <ItDateInput name='startDate' className={itInputClass} />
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
