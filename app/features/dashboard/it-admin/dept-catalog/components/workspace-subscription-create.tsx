import { ItDateInput } from '~/features/dashboard/it-admin/shared/components/it-date-input'
import { useState } from 'react'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { useTranslation } from 'react-i18next'
import { useSubscriptionCreate } from '~/shared/api/generated/operations/subscriptions/subscription-create'
import { getSubscriptionListQueryKey } from '~/shared/api/generated/operations/subscriptions/subscription-list'
import { getWorkspaceGetQueryKey } from '~/shared/api/generated/operations/workspaces'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { ItQueryState } from '../../shared/components/it-query-state'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { useVendorPlans } from '../hooks/use-vendor-plans'
import { buildSubscriptionCreate } from '../subscription-create'
import { SubscriptionLineInputs } from './subscription-line-inputs'

export function WorkspaceSubscriptionCreate({
  workspaceId,
  vendorId,
  onClose,
  onCreated
}: {
  workspaceId: string
  vendorId: string
  onClose: () => void
  onCreated: (id: string) => void
}) {
  const { t } = useTranslation('itInventory')
  const [billing, setBilling] = useState('MONTHLY')
  const [commitment, setCommitment] = useState('1')
  const [counting, setCounting] = useState('FIXED')
  const invalidTerms = billing === 'ANNUAL' && commitment === '1'
  const invalidCounting = counting === 'MEMBERS' && commitment !== '1'
  const plans = useVendorPlans(vendorId)
  const feedback = useItMutationFeedback([getSubscriptionListQueryKey(), getWorkspaceGetQueryKey(workspaceId)])
  const mutation = useSubscriptionCreate({
    mutation: {
      ...feedback,
      retry: false,
      onSuccess: async (response) => {
        await feedback.onSuccess()
        if (response.data) onCreated(response.data.id)
      }
    }
  })
  return (
    <ItFormDialog
      page
      title={t('createSubscription')}
      pending={mutation.isPending}
      submitDisabled={!plans.isSuccess || plans.isFetching || !plans.data.length || invalidTerms || invalidCounting}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (mutation.isPending || !plans.isSuccess || plans.isFetching) return
        const form = new FormData(event.currentTarget)
        const data = buildSubscriptionCreate(form, '')
        if (!data?.lines?.length || data.lines.some((line) => !plans.data.some((plan) => plan.id === line.planId)))
          return
        if (data.billingCycle === 'ANNUAL' && data.commitmentTermMonths === 1) return
        if (data.seatCounting === 'MEMBERS' && data.commitmentTermMonths !== 1) return
        mutation.mutate({ data })
      }}
    >
      <p className='text-sm text-muted-foreground'>{t('createHint')}</p>
      {invalidTerms && (
        <p role='alert' className='text-sm text-danger'>
          {t('invalidTerms')}
        </p>
      )}
      {invalidCounting && (
        <p role='alert' className='text-sm text-danger'>
          {t('invalidCounting')}
        </p>
      )}
      <input type='hidden' name='kind' value='TERM' />
      <input type='hidden' name='workspaceId' value={workspaceId} />
      <ItQueryState query={plans}>{plans.data && <SubscriptionLineInputs plans={plans.data} multiple />}</ItQueryState>
      <div className='grid gap-4 sm:grid-cols-2'>
        <ItChoiceSelect
          label={t('billing')}
          name='billingCycle'
          required
          value={billing}
          options={(['MONTHLY', 'ANNUAL'] as const).map((value) => ({ value, label: t(`billingValues.${value}`) }))}
          onChange={setBilling}
        />
        <ItChoiceSelect
          label={t('commitment')}
          name='commitmentTermMonths'
          required
          value={commitment}
          options={[1, 12].map((count) => ({ value: String(count), label: t('months', { count }) }))}
          onChange={setCommitment}
        />
        <ItField label={t('startDate')}>
          <ItDateInput name='startDate' required className={itInputClass} />
        </ItField>
        <ItField label={t('renewalDate')}>
          <ItDateInput name='renewalDate' required className={itInputClass} />
        </ItField>
        <ItChoiceSelect
          label={t('seatCounting')}
          name='seatCounting'
          value={counting}
          options={(['FIXED', 'MEMBERS'] as const).map((value) => ({ value, label: t(`countingValues.${value}`) }))}
          onChange={setCounting}
        />
        <label className='flex min-h-11 items-center gap-2 text-sm'>
          <input name='invoicedLater' type='checkbox' />
          {t('invoiceLater')}
        </label>
      </div>
    </ItFormDialog>
  )
}
