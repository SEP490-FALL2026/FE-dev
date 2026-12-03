import { ItDateInput } from '~/features/dashboard/it-admin/shared/components/it-date-input'
import { useCatalogEditorSnapshot } from '../hooks/use-catalog-editor-snapshot'
import { getSubscriptionSeatUsageQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-seat-usage'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MoneyInput } from '~/shared/ui/money-input'
import { itMoneyPattern } from '../../shared/components/it-money-pattern'
import { useSubscriptionGet } from '~/shared/api/generated/operations/subscriptions/subscription-get'
import { usePlanGet } from '~/shared/api/generated/operations/plans/plan-get'
import { useSubscriptionUpdate } from '~/shared/api/generated/operations/subscriptions/subscription-update'
import { useSubscriptionComplete } from '~/shared/api/generated/operations/subscriptions/subscription-complete'
import { getSubscriptionListQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import { getStockSummaryListQueryKey } from '~/shared/api/generated/operations/stock-summary/stock-summary-list'
import { getGrantQueueListQueryKey } from '~/shared/api/generated/operations/grant-queue/grant-queue-list'
import { SubscriptionBillingFields } from './subscription-billing-fields'
import type { SubscriptionResponseDtoData } from '~/shared/api/generated/model/subscriptions'
import { buildSubscriptionUpdate } from '../subscription-update'
import { SubscriptionExtraFields } from './subscription-extra-fields'
import { SubscriptionPeriodFields } from './subscription-period-fields'
import { CatalogSubscriptionStatus } from '../enums/subscription-status'
import { ItQueryState } from '../../shared/components/it-query-state'
import { ItField, ItFormDialog, itInputClass, itButtonClass } from '../../shared/components/it-form'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
export function CatalogSubscriptionEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const query = useSubscriptionGet(id, { query: { staleTime: 0, refetchOnMount: 'always' } })
  const plan = usePlanGet(query.data?.data?.planId ?? '', { query: { enabled: !!query.data?.data?.planId } })
  const me = useMeGet()
  const editor = useCatalogEditorSnapshot(query)
  return (
    <ItQueryState
      query={
        editor.snapshot
          ? { ...query, isPending: false, isError: false }
          : { ...query, isPending: query.isPending || query.isFetching }
      }
    >
      {editor.snapshot && (
        <SubscriptionFields
          key={editor.version}
          subscription={editor.snapshot}
          planType={plan.data?.data?.provisioningType}
          onClose={onClose}
          queryKey={query.queryKey}
          blocked={
            editor.blocked ||
            !plan.data?.data ||
            plan.isError ||
            plan.isFetching ||
            !me.data?.data?.employee.id ||
            me.data.data.employee.id !== editor.snapshot.responsibleItAdminEmployeeId
          }
          onDirty={editor.markDirty}
          changed={editor.changed || query.isError}
          onReload={() => {
            if (query.isError) void query.refetch()
            else editor.reload()
          }}
        />
      )}
    </ItQueryState>
  )
}
function SubscriptionFields({
  subscription,
  planType,
  onClose,
  queryKey,
  blocked,
  onDirty,
  changed,
  onReload
}: {
  subscription: NonNullable<SubscriptionResponseDtoData>
  planType?: string
  onClose: () => void
  queryKey: readonly unknown[]
  blocked: boolean
  onDirty: () => void
  changed: boolean
  onReload: () => void
}) {
  const { t: translate, i18n } = useTranslation('itCatalog')
  const [dirty, setDirty] = useState(false)
  const [unitAmount, setUnitAmount] = useState(
    subscription.monthlyUnitPrice?.currency === 'VND' ? subscription.monthlyUnitPrice.amount : ''
  )
  const [termError, setTermError] = useState<'invalidTerms' | 'k1Terms'>()
  const affected = [
    getSubscriptionListQueryKey(),
    queryKey,
    getSubscriptionSeatUsageQueryKey(subscription.id),
    getStockSummaryListQueryKey(),
    getGrantQueueListQueryKey()
  ]
  const feedback = useItMutationFeedback(affected, onClose)
  const update = useSubscriptionUpdate({ mutation: feedback })
  const completeFeedback = useItMutationFeedback(affected)
  const complete = useSubscriptionComplete({ mutation: completeFeedback })
  const pending = update.isPending || complete.isPending
  const canComplete = subscription.status === CatalogSubscriptionStatus.DRAFT && subscription.missing.length === 0
  return (
    <ItFormDialog
      wide
      title={translate('editSubscription')}
      pending={pending}
      submitDisabled={blocked || !dirty}
      submitLabel={translate('save')}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (blocked || pending) return
        const values = new FormData(event.currentTarget)
        const data = buildSubscriptionUpdate(values, subscription)
        if (!data) return
        if (!Object.keys(data).length) return
        const cycle = data.billingCycle ?? subscription.billingCycle
        const commitment = data.commitmentTermMonths ?? subscription.commitmentTermMonths
        if (planType === 'K1' && ((cycle && cycle !== 'MONTHLY') || (commitment && commitment !== 1))) {
          setTermError('k1Terms')
          return
        }
        if (cycle === 'ANNUAL' && commitment === 1) {
          setTermError('invalidTerms')
          return
        }
        setTermError(undefined)
        update.mutate({ id: subscription.id, data })
      }}
    >
      {changed && (
        <div className='space-y-2'>
          <p role='status'>{translate('remoteChanged')}</p>
          <button type='button' className={itButtonClass} onClick={onReload}>
            {translate('reloadLatest')}
          </button>
        </div>
      )}
      <p className='text-sm'>
        {subscription.planName} · {translate(`enums.${subscription.status}`, { defaultValue: translate('unknown') })}
      </p>
      {subscription.missing.length > 0 && (
        <div className='space-y-1'>
          <p className='text-sm font-medium'>{translate('missingData')}</p>
          {subscription.missing.map((key) => (
            <p className='text-sm text-muted-foreground' key={key}>
              {translate(`missing.${key}`, { defaultValue: translate('unknown') })}
            </p>
          ))}
        </div>
      )}
      <div
        className='grid gap-4 sm:grid-cols-2 [&>.it-form-field]:row-span-3 [&>.it-form-field]:grid-rows-subgrid'
        onChange={() => {
          setDirty(true)
          onDirty()
        }}
      >
        <p className='text-sm text-muted-foreground sm:col-span-2'>{translate('ledgerSeatHint')}</p>
        {!subscription.lines.length && (
          <ItField label={translate('monthlyUnitAmount')} hint={translate('help.unitAmount')}>
            <MoneyInput
              placeholder={translate('placeholders.amount')}
              inputMode='numeric'
              pattern={itMoneyPattern(i18n.resolvedLanguage, false)}
              maxLength={13}
              value={unitAmount}
              onValueChange={setUnitAmount}
              className={itInputClass}
            />
          </ItField>
        )}
        <input type='hidden' name='amount' value={unitAmount} />
        {subscription.unitPrice && subscription.unitPrice.currency !== 'VND' && (
          <p className='text-sm text-muted-foreground sm:col-span-2'>
            {translate('subscriptionExtra.legacyPrice', {
              amount: subscription.unitPrice.amount,
              currency: subscription.unitPrice.currency
            })}
          </p>
        )}
        <ItField label={translate('startDate')} hint={translate('help.startDate')}>
          <ItDateInput name='startDate' defaultValue={subscription.startDate ?? ''} className={itInputClass} />
        </ItField>
      </div>
      {subscription.lines.length > 0 && (
        <section className='space-y-2'>
          <p role='status' className='text-sm text-muted-foreground'>
            {translate('lineVersionMissing')}
          </p>
          {subscription.lines.map((line) => (
            <div
              key={line.id}
              className='flex flex-wrap justify-between gap-2 rounded-md border border-border p-3 text-sm'
            >
              <span>{line.plan.name}</span>
              <span>
                {translate('monthlyUnitAmount')}: {line.monthlyUnitPrice.amount} {line.monthlyUnitPrice.currency} ·{' '}
                {translate('quantity')}: {line.seatsToday}
              </span>
            </div>
          ))}
        </section>
      )}
      <SubscriptionBillingFields
        subscription={subscription}
        planType={planType}
        onDirty={() => {
          setDirty(true)
          onDirty()
        }}
      />
      {termError && (
        <p role='alert' className='text-sm text-danger'>
          {translate(`subscriptionCreate.${termError}`)}
        </p>
      )}
      <SubscriptionExtraFields
        subscription={subscription}
        minimal
        allowPrimary={false}
        onDirty={() => {
          setDirty(true)
          onDirty()
        }}
      />
      <SubscriptionPeriodFields
        subscription={subscription}
        onDirty={() => {
          setDirty(true)
          onDirty()
        }}
      />
      {subscription.status === CatalogSubscriptionStatus.DRAFT && (
        <>
          <p className='text-xs text-muted-foreground'>
            {translate(subscription.missing.length > 0 && canComplete ? 'fxRecoveryHint' : 'completeHint')}
          </p>
          <button
            type='button'
            className={itButtonClass}
            disabled={!canComplete || pending || dirty || blocked}
            aria-busy={complete.isPending}
            onClick={() => complete.mutate({ id: subscription.id })}
          >
            {translate(complete.isPending ? 'activating' : 'activate')}
          </button>
        </>
      )}
    </ItFormDialog>
  )
}
