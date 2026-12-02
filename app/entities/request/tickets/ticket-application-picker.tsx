import { useDeferredValue, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { RequestableApplicationPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/requestable-software'
import { requestableApplicationList } from '~/shared/api/generated/operations/requestable-software/requestable-application-list'
import { SearchableSelect } from '~/shared/ui/searchable-select'

export function TicketApplicationPicker({
  value,
  onChange,
  disabled,
  paidOnly = true
}: {
  value: RequestableApplicationPageResponseDtoDataItemsItem | null
  onChange: (value: RequestableApplicationPageResponseDtoDataItemsItem | null) => void
  disabled: boolean
  paidOnly?: boolean
}) {
  const { t } = useTranslation('requestFlow')
  const [search, setSearch] = useState('')
  const deferred = useDeferredValue(search)
  const query = useInfiniteQuery({
    queryKey: ['requestable-applications', 'ticket-picker', deferred],
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const response = await requestableApplicationList(
        { search: deferred || undefined, page: pageParam, pageSize: 30 },
        undefined,
        signal
      )
      if (!response.data) throw new Error('Missing application page')
      return response.data
    },
    getNextPageParam: (last) =>
      last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined
  })
  const applications =
    query.data?.pages.flatMap((page) => page.items).filter((item) => !paidOnly || item.costsMoney) ?? []
  return (
    <div className='min-w-0 space-y-2'>
      <p className='text-sm font-medium'>{t('ticket.application')}</p>
      <SearchableSelect
        aria-label={t('ticket.application')}
        placeholder={t('ticket.applicationSearch')}
        options={applications.map((item) => ({ value: item.id, label: item.name, disabled: !item.canSubmit }))}
        value={value?.id}
        selectedLabel={value?.name}
        onChange={(id) => onChange(applications.find((item) => item.id === id) ?? null)}
        onSearchChange={setSearch}
        loading={query.isFetching}
        hasMore={query.hasNextPage}
        onLoadMore={() => {
          if (!query.isFetching) void query.fetchNextPage()
        }}
        emptyText={t('ticket.applicationEmpty')}
        disabled={disabled || query.isError}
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
