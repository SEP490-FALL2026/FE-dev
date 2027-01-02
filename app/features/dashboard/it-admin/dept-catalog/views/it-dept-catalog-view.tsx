import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { LibraryBig } from 'lucide-react'
import { ItPageHeader, ItSegmented } from '../../shared/components/it-page-header'
import { useTranslation } from 'react-i18next'
import { useApplicationList } from '~/shared/api/generated/operations/applications/application-list'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { itInputClass, itPrimaryClass } from '../../shared/components/it-form'
import type { ItAdminTabKey } from '../../it-admin-nav'
import { CatalogApplicationForm } from '../components/catalog-application-form'
import { CatalogTermWarnings } from '../components/catalog-term-warnings'
import { CatalogPlanTerms } from '../components/catalog-plan-terms'
import { CatalogFunctionalGroups } from '../components/catalog-functional-groups'
import { VendorDictionary } from '../components/vendor-dictionary'
import { DepartmentSoftware } from '../components/department-software'
import { CatalogApplicationCard } from '../components/catalog-application-card'
import { CatalogPlanSetup, type SetupPlan } from '../components/catalog-plan-setup'
import { CatalogPurchaseForm } from '../components/catalog-purchase-form'
import { CatalogApplicationEdit } from '../components/catalog-application-edit'
export function ItDeptCatalogView({
  onSelectTab,
  initialView = 'applications',
  departmentId,
  departmentName,
  onBackToDepartments
}: {
  onSelectTab: (tab: ItAdminTabKey, extraParams?: Record<string, string>) => void
  initialView?: 'applications' | 'terms' | 'groups' | 'dictionary'
  departmentId?: string
  departmentName?: string
  onBackToDepartments?: () => void
}) {
  const { t: translate } = useTranslation('itCatalog')
  const [urlParams, setUrlParams] = useSearchParams()
  const returnParams = new URLSearchParams(urlParams.get('returnTo') ?? '')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300)
    return () => window.clearTimeout(timer)
  }, [search])
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const [view, setView] = useState(initialView)
  const [termsPlan, setTermsPlan] = useState<string>()
  const [addingPlan, setAddingPlan] = useState<{ id: string; kind: string }>()
  const [editingApplication, setEditingApplication] = useState('')
  const [setup, setSetup] = useState<{ plan: SetupPlan; kind: string }>()
  const query = useApplicationList(
    { search: debouncedSearch || undefined, page, pageSize: 20 },
    { query: { enabled: view === 'applications' && !termsPlan } }
  )
  if (departmentId)
    return (
      <DepartmentSoftware
        key={departmentId}
        departmentId={departmentId}
        departmentName={departmentName ?? ''}
        onBack={onBackToDepartments ?? (() => undefined)}
      />
    )
  if (termsPlan) return <CatalogPlanTerms planId={termsPlan} onBack={() => setTermsPlan(undefined)} />
  if (setup)
    return (
      <CatalogPlanSetup
        plan={setup.plan}
        applicationKind={setup.kind}
        onBack={() => setSetup(undefined)}
        onOpenWorkspaces={() => onSelectTab('workspaces')}
      />
    )
  return (
    <section className='space-y-6'>
      {returnParams.get('tab') === 'department-software' && returnParams.get('departmentId') && (
        <button type='button' className={itPrimaryClass} onClick={() => setUrlParams(returnParams)}>
          {translate('returnToProposal')}
        </button>
      )}
      <ItPageHeader
        icon={LibraryBig}
        title={translate('title')}
        actions={
          view === 'applications' && (
            <button className={itPrimaryClass} disabled={query.isError} onClick={() => setCreating(true)}>
              {translate('add')}
            </button>
          )
        }
      >
        <ItSegmented
          label={translate('title')}
          value={view}
          items={[
            { key: 'groups' as const, label: translate('groups.title') },
            { key: 'applications' as const, label: translate('title') },
            { key: 'dictionary' as const, label: translate('dictionary.title') },
            { key: 'terms' as const, label: translate('terms.warnings') }
          ]}
          onChange={setView}
        />
      </ItPageHeader>
      {view === 'dictionary' ? (
        <VendorDictionary />
      ) : view === 'groups' ? (
        <CatalogFunctionalGroups />
      ) : view === 'terms' ? (
        <CatalogTermWarnings onOpen={setTermsPlan} />
      ) : (
        <>
          <input
            aria-label={translate('search')}
            placeholder={translate('search')}
            maxLength={100}
            className={`${itInputClass} max-w-md`}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
          />
          <ItQueryState query={query}>
            <div className='grid gap-4'>
              {query.data?.data?.items.map((item) => (
                <CatalogApplicationCard
                  key={item.id}
                  item={item}
                  onEdit={() => setEditingApplication(item.id)}
                  onAddPlan={() => setAddingPlan({ id: item.id, kind: item.kind })}
                  onSetup={(plan) => setSetup({ plan, kind: item.kind })}
                />
              ))}
              {query.data?.data?.items.length === 0 && <ItEmpty />}
            </div>
          </ItQueryState>
          <ItPagination
            page={page}
            total={query.data?.data?.pagination.totalItems ?? 0}
            pageSize={20}
            onChange={setPage}
          />
        </>
      )}
      {creating && (
        <CatalogApplicationForm
          onClose={() => setCreating(false)}
          onUseExisting={(name) => {
            setCreating(false)
            setSearch(name)
            setPage(1)
          }}
          onCreated={(plan) => {
            setCreating(false)
            setSetup({ plan, kind: plan.provisioningType === 'K5' ? 'INTERNAL' : 'SAAS' })
          }}
        />
      )}
      {addingPlan && (
        <CatalogPurchaseForm
          mode='plan'
          applicationId={addingPlan.id}
          applicationKind={addingPlan.kind}
          onClose={() => setAddingPlan(undefined)}
          onPlanCreated={(plan) => {
            setSetup({ plan, kind: addingPlan.kind })
            setAddingPlan(undefined)
          }}
        />
      )}
      {editingApplication && (
        <CatalogApplicationEdit id={editingApplication} onClose={() => setEditingApplication('')} />
      )}
    </section>
  )
}
