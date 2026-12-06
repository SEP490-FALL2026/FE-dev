import { useSearchParams } from 'react-router'
import { useIsMutating } from '@tanstack/react-query'
import { ListChecks } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ItPageHeader, ItSegmented } from '../../shared/components/it-page-header'
import { itButtonClass } from '../../shared/components/it-form'
import { DepartmentSoftwareConfiguration } from './department-software-configuration'
import { DepartmentSoftwareProposals } from './department-software-proposals'
import { departmentSoftwareMutationKey } from '../department-software-mutation-key'

export function DepartmentSoftware({
  departmentId,
  departmentName,
  onBack,
  canManage = false
}: {
  departmentId: string
  departmentName: string
  onBack: () => void
  canManage?: boolean
}) {
  const { t: translate } = useTranslation('itDepartmentSoftware')
  const [params, setParams] = useSearchParams()
  const view = params.get('softwareView') === 'proposals' ? 'proposals' : 'configuration'
  const pending = useIsMutating({ mutationKey: departmentSoftwareMutationKey(departmentId) }) > 0
  return (
    <section className='space-y-5'>
      <button type='button' className={itButtonClass} onClick={onBack} disabled={pending}>
        {translate('back')}
      </button>
      <ItPageHeader icon={ListChecks} title={translate('title')} context={departmentName}>
        <fieldset disabled={pending} aria-busy={pending} className='min-w-0'>
          <ItSegmented
            label={translate('title')}
            value={view}
            items={[
              { key: 'configuration', label: translate('tabs.configuration') },
              { key: 'proposals', label: translate('tabs.proposals') }
            ]}
            onChange={(nextView) => {
              if (pending) return
              setParams((previous) => {
                const next = new URLSearchParams(previous)
                if (nextView === 'proposals') next.set('softwareView', nextView)
                else next.delete('softwareView')
                return next
              })
            }}
          />
        </fieldset>
      </ItPageHeader>
      {!canManage && <p className='text-sm text-muted-foreground'>{translate('readOnly')}</p>}
      {view === 'proposals' ? (
        <DepartmentSoftwareProposals key={departmentId} departmentId={departmentId} canManage={canManage} />
      ) : (
        <DepartmentSoftwareConfiguration key={departmentId} departmentId={departmentId} canManage={canManage} />
      )}
    </section>
  )
}
