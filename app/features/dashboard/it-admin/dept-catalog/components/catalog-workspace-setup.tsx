import { useTranslation } from 'react-i18next'
import { usePlanGet } from '~/shared/api/generated/operations/plans/plan-get'
import { useApplicationGet } from '~/shared/api/generated/operations/applications/application-get'
import { ItQueryState } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'
import { ItWorkspacesView } from '../views/it-workspaces-view'

export function CatalogWorkspaceSetup({ planId, onClose }: { planId: string; onClose: () => void }) {
  const { t } = useTranslation('itInventory')
  const plan = usePlanGet(planId)
  const application = useApplicationGet(plan.data?.data?.applicationId ?? '', {
    query: { enabled: !!plan.data?.data?.applicationId }
  })
  return (
    <section className='space-y-4'>
      <button type='button' className={itButtonClass} onClick={onClose}>
        {t('back')}
      </button>
      <ItQueryState query={plan}>
        <ItQueryState query={application}>
          {application.data?.data?.vendor && <ItWorkspacesView vendorId={application.data.data.vendor.id} />}
        </ItQueryState>
      </ItQueryState>
    </section>
  )
}
