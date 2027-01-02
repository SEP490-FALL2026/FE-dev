import { useDeferredValue, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { requestablePlanList } from '~/shared/api/generated/operations/requestable-software/requestable-plan-list'
import type { RequestablePlanPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/requestable-software'
import { SearchableSelect } from '~/shared/ui/searchable-select'
import { isGroupPlan } from '../is-group-plan'

export function TicketPlanPicker({
  applicationId,
  value,
  onChange,
  disabled,
  invalid,
  group = false,
  paidOnly = true
}: {
  applicationId: string
  value: RequestablePlanPageResponseDtoDataItemsItem | null
  onChange: (value: RequestablePlanPageResponseDtoDataItemsItem | null) => void
  disabled: boolean
  invalid: boolean
  group?: boolean
  paidOnly?: boolean
}) {
  const { t } = useTranslation('requestFlow')
  const [search, setSearch] = useState('')
  const deferred = useDeferredValue(search)
  const query = useInfiniteQuery({
    queryKey: ['requestable-plans', 'ticket-picker', applicationId, deferred],
    enabled: !!applicationId,
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const response = await requestablePlanList(
        { applicationId, search: deferred || undefined, page: pageParam, pageSize: 30 },
        undefined,
        signal
      )
      if (!response.data) throw new Error('Missing plan page')
      return response.data
    },
    getNextPageParam: (last) =>
      last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined
  })
  const plans =
    query.data?.pages
      .flatMap((page) => page.items)
      .filter((plan) => (group ? isGroupPlan(plan) : !paidOnly || plan.costsMoney)) ?? []
  return (
    <div className='min-w-0 space-y-2'>
      <p className='text-sm font-medium'>{t('ticket.plan')}</p>
      <SearchableSelect
        aria-label={t('ticket.plan')}
        placeholder={t(
          applicationId ? (paidOnly ? 'ticket.search' : 'ticket.single.search') : 'ticket.applicationFirst'
        )}
        options={plans.map((plan) => ({
          value: plan.id,
          label: plan.name,
          disabled: !plan.canSubmit
        }))}
        value={value?.id}
        selectedLabel={value?.name}
        onChange={(id) => onChange(plans.find((plan) => plan.id === id) ?? null)}
        onSearchChange={setSearch}
        loading={query.isFetching}
        hasMore={query.hasNextPage}
        onLoadMore={() => {
          if (!query.isFetching) void query.fetchNextPage()
        }}
        emptyText={t('ticket.empty')}
        disabled={disabled || !applicationId || query.isError}
        invalid={invalid}
        required
      />
      {query.isError && (
        <div role='alert' className='text-sm text-danger-ink'>
          <p>{t('ticket.loadError')}</p>
          <button type='button' className='min-h-11 underline' onClick={() => void query.refetch()}>
            {t('ticket.retry')}
          </button>
        </div>
      )}
    </div>
  )
}
