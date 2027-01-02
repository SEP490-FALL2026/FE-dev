import { useFinanceSearch } from '../../shared/hooks/use-finance-search'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { type ApplicationPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/applications'
import { ApplicationListKind } from '../enums/application-kind'
import { ApplicationListStatus } from '../enums/application-status'

import { useApplicationList } from '~/shared/api/generated/operations/applications'
import {
  FinanceButton,
  FinanceDetailPage,
  FinancePage,
  FinancePagination,
  FinanceQueryState,
  FinanceSearch,
  FinanceStatus,
  FinanceToolbar
} from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { FinanceCatalogDetail } from '../components/finance-catalog-detail'
import { CatalogEnumFilter } from '../components/catalog-enum-filter'
import { CatalogContracts } from '../components/catalog-contracts'
import { CatalogWorkspaces } from '../components/catalog-workspaces'
import { CatalogSubscriptionDetail } from '../components/catalog-subscription-detail'
import { FinanceRenewalHistory } from '../../subscription-renewals/components/renewal-history'
import { FinanceRenewalDeadlineEvents } from '../../subscription-renewals/components/renewal-deadline-events'
import { VendorTaxProfiles } from '../components/vendor-tax-profiles'

export const financeCatalogParts = ['applications', 'contracts', 'workspaces', 'renewals', 'vendors'] as const
type CatalogPart = (typeof financeCatalogParts)[number]

export function FinanceCatalogView({
  itemId,
  fromInvoice = false,
  onClose,
  onOpenSubscription,
  view,
  onViewChange
}: {
  itemId?: string
  fromInvoice?: boolean
  onClose?: () => void
  onOpenSubscription?: (id: string) => void
  view?: CatalogPart
  onViewChange?: (view: CatalogPart) => void
}) {
  const { t: translate } = useTranslation('financeSettings')
  const { search, setSearch, debouncedSearch } = useFinanceSearch()
  const [kind, setKind] = useState<ApplicationListKind | ''>('')
  const [status, setStatus] = useState<ApplicationListStatus | ''>('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<ApplicationPageResponseDtoDataItemsItem | null>(null)
  const [localSubscriptionId, setLocalSubscriptionId] = useState<string>()
  const [localPart, setLocalPart] = useState<CatalogPart>('applications')
  const part = view ?? localPart
  const setPart = (value: CatalogPart) => {
    setLocalPart(value)
    onViewChange?.(value)
  }
  const linkedSubscriptionId = itemId?.match(
    /^subscription:([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i
  )?.[1]
  const subscriptionId = linkedSubscriptionId ?? localSubscriptionId
  const startAtSeats = Boolean(linkedSubscriptionId && fromInvoice)
  const applications = useApplicationList(
    {
      search: debouncedSearch || undefined,
      kind: kind || undefined,
      status: status || undefined,
      page,
      pageSize: 20
    },
    { query: { enabled: part === 'applications' && !subscriptionId } }
  )
  if (subscriptionId || selected) {
    const subscriptionPage = subscriptionId && (
      <CatalogSubscriptionDetail
        key={`${subscriptionId}:${startAtSeats}`}
        subscriptionId={subscriptionId}
        startAtSeats={startAtSeats}
        backLabel={
          startAtSeats
            ? translate('catalogDetail.backToInvoice')
            : selected
              ? translate('catalogDetail.backToApplication')
              : undefined
        }
        onClose={linkedSubscriptionId && onClose ? onClose : () => setLocalSubscriptionId(undefined)}
      />
    )
    return (
      <>
        {subscriptionPage}
        {selected && (
          <div hidden={Boolean(subscriptionId)}>
            <FinanceDetailPage>
              <FinanceCatalogDetail
                key={selected.id}
                application={selected}
                onClose={() => setSelected(null)}
                onOpenSubscription={onOpenSubscription ?? setLocalSubscriptionId}
              />
            </FinanceDetailPage>
          </div>
        )}
      </>
    )
  }
  return (
    <FinancePage title={translate('catalog')}>
      <div role='group' aria-label={translate('catalogDetail.parts')} className='flex flex-wrap gap-2'>
        {financeCatalogParts.map((value) => (
          <FinanceButton
            key={value}
            variant={part === value ? 'primary' : 'secondary'}
            aria-pressed={part === value}
            onClick={() => setPart(value)}
          >
            {translate(
              value === 'renewals'
                ? 'renewalHistory.tab'
                : value === 'workspaces'
                  ? 'catalogW3.workspaces'
                  : value === 'vendors'
                    ? 'vendorTax.title'
                    : `catalogDetail.partLabels.${value}`
            )}
          </FinanceButton>
        ))}
      </div>
      {part === 'vendors' ? (
        <VendorTaxProfiles />
      ) : part === 'renewals' ? (
        <>
          <FinanceRenewalHistory />
          <FinanceRenewalDeadlineEvents />
        </>
      ) : part === 'workspaces' ? (
        <CatalogWorkspaces />
      ) : part === 'contracts' ? (
        <CatalogContracts />
      ) : (
        <>
          <FinanceToolbar>
            <FinanceSearch
              label={translate('searchApplications')}
              placeholder={translate('searchApplicationsPlaceholder')}
              value={search}
              onChange={(value) => {
                setSearch(value)
                setPage(1)
              }}
            />
            <CatalogEnumFilter
              label={translate('kind')}
              options={ApplicationListKind}
              value={kind}
              onChange={(value) => {
                setKind(value)
                setPage(1)
              }}
            />
            <CatalogEnumFilter
              label={translate('status')}
              options={ApplicationListStatus}
              value={status}
              onChange={(value) => {
                setStatus(value)
                setPage(1)
              }}
            />
          </FinanceToolbar>
          <FinanceQueryState query={applications}>
            <FinanceTable
              items={applications.data?.data?.items ?? []}
              rowKey={(item) => item.id}
              onOpen={setSelected}
              columns={[
                { key: 'name', label: translate('application'), render: (item) => item.name },
                {
                  key: 'kind',
                  label: translate('kind'),
                  render: (item) => translate(`enum.${item.kind}`, { defaultValue: translate('unavailable') })
                },
                { key: 'vendor', label: translate('vendor'), render: (item) => item.vendor?.name ?? '—' },
                { key: 'status', label: translate('status'), render: (item) => <FinanceStatus value={item.status} /> }
              ]}
            />
            <FinancePagination pagination={applications.data?.data?.pagination} onPageChange={setPage} />
          </FinanceQueryState>
        </>
      )}
    </FinancePage>
  )
}
