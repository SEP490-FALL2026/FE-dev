import { useDeferredValue, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { requestablePlanList } from '~/shared/api/generated/operations/requestable-software/requestable-plan-list'
import type { RequestablePlanPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/requestable-software'
import { SearchableSelect } from '~/shared/ui/searchable-select'

export function TicketPlanPicker({
  value,
  onChange,
  disabled,
  invalid
}: {
  value: RequestablePlanPageResponseDtoDataItemsItem | null
  onChange: (value: RequestablePlanPageResponseDtoDataItemsItem | null) => void
  disabled: boolean
  invalid: boolean
}) {
  const { t } = useTranslation('requestFlow')
  const [search, setSearch] = useState('')
  const deferred = useDeferredValue(search)
  const query = useInfiniteQuery({
    queryKey: ['requestable-plans', 'ticket-picker', deferred],
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const response = await requestablePlanList(
        { search: deferred || undefined, page: pageParam, pageSize: 30 },
        undefined,
        signal
      )
      if (!response.data) throw new Error('Missing plan page')
      return response.data
    },
    getNextPageParam: (last) =>
      last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined
  })
  const plans = query.data?.pages.flatMap((page) => page.items).filter((plan) => plan.costsMoney) ?? []
  return (
    <div className='space-y-2'>
      <SearchableSelect
        aria-label={t('ticket.plan')}
        placeholder={t('ticket.search')}
        options={plans.map((plan) => ({
          value: plan.id,
          label: `${plan.application.name} · ${plan.name}`,
          disabled: !plan.canSubmit
        }))}
        value={value?.id}
        selectedLabel={value ? `${value.application.name} · ${value.name}` : undefined}
        onChange={(id) => onChange(plans.find((plan) => plan.id === id) ?? null)}
        onSearchChange={setSearch}
        loading={query.isFetching}
        hasMore={query.hasNextPage}
        onLoadMore={() => {
          if (!query.isFetching) void query.fetchNextPage()
        }}
        emptyText={t('ticket.empty')}
        disabled={disabled || query.isError}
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
