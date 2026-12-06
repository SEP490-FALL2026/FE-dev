import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionGet } from '~/shared/api/generated/operations/subscriptions/subscription-get'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { ItQueryState } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'
import { SubscriptionLines } from './subscription-lines'
import { CatalogSubscriptionEditor } from './catalog-subscription-editor'
import { SubscriptionPeriodSummary } from './subscription-period-summary'

export function SubscriptionDetail({ id, onBack }: { id: string; onBack: (workspaceId?: string) => void }) {
  const { t } = useTranslation('itInventory')
  const { t: catalog } = useTranslation('itCatalog')
  const query = useSubscriptionGet(id, { query: { staleTime: 0 } })
  const me = useMeGet()
  const [editing, setEditing] = useState(false)
  const subscription = query.data?.data
  const canEdit =
    !query.isError &&
    !query.isFetching &&
    !me.isError &&
    !!subscription &&
    me.data?.data?.roles.includes('IT_ADMIN') === true &&
    me.data.data.employee.id === subscription.responsibleItAdminEmployeeId
  return (
    <section className='space-y-5'>
      <button type='button' className={itButtonClass} onClick={() => onBack(subscription?.workspace?.id)}>
        {t('back')}
      </button>
      <ItQueryState query={query}>
        {subscription && (
          <>
            <h1 className='text-2xl font-semibold tracking-tight'>
              {subscription.lines.map((line) => line.plan.name).join(' · ') || subscription.planName}
            </h1>
            <SubscriptionPeriodSummary subscription={subscription} />
            {!canEdit && <p className='text-sm text-muted-foreground'>{t('readOnly')}</p>}
            <button type='button' className={itButtonClass} disabled={!canEdit} onClick={() => setEditing(true)}>
              {catalog('editSubscription')}
            </button>
            <SubscriptionLines subscription={subscription} canEdit={canEdit} />
            {editing && <CatalogSubscriptionEditor id={id} onClose={() => setEditing(false)} />}
          </>
        )}
      </ItQueryState>
    </section>
  )
}
