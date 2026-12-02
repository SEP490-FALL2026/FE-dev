import { useDeferredValue, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  groupRequestCandidateList,
  getGroupRequestCandidateListQueryKey
} from '~/shared/api/generated/operations/group-requests/group-request-candidate-list'
import { SearchableSelect } from '~/shared/ui/searchable-select'
import { ticketButtonClass } from '../tickets/ticket-ui'

export type PersonalGroupMember = { employeeId: string; fullName: string }
export function PersonalGroupMembers({
  value,
  onChange,
  disabled
}: {
  value: PersonalGroupMember[]
  onChange: (items: PersonalGroupMember[]) => void
  disabled: boolean
}) {
  const { t } = useTranslation('requestFlow')
  const [search, setSearch] = useState('')
  const deferred = useDeferredValue(search)
  const params = { q: deferred || undefined, pageSize: 30 }
  const query = useInfiniteQuery({
    queryKey: getGroupRequestCandidateListQueryKey(params),
    initialPageParam: 1,
    retry: false,
    queryFn: async ({ pageParam, signal }) => {
      const result = await groupRequestCandidateList({ ...params, page: pageParam }, undefined, signal)
      if (!result.data) throw new Error('Missing candidates')
      return result.data
    },
    getNextPageParam: (last) =>
      last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined
  })
  const items = query.data?.pages.flatMap((page) => page.items) ?? []
  return (
    <section className='space-y-2'>
      <p className='text-sm font-medium'>{t('ticket.single.members')}</p>
      <SearchableSelect
        aria-label={t('ticket.single.members')}
        value=''
        disabled={disabled || value.length >= 10 || query.isError}
        placeholder={t('ticket.single.searchMembers')}
        selectedLabel=''
        loading={query.isFetching}
        options={items.map((item) => ({
          value: item.employeeId,
          label: item.fullName,
          disabled: value.some((member) => member.employeeId === item.employeeId)
        }))}
        onChange={(id) => {
          const item = items.find((item) => item.employeeId === id)
          if (item && !value.some((member) => member.employeeId === id) && value.length < 10)
            onChange([...value, { employeeId: item.employeeId, fullName: item.fullName }])
        }}
        onSearchChange={setSearch}
        hasMore={query.hasNextPage}
        onLoadMore={() => {
          if (!query.isFetching) void query.fetchNextPage()
        }}
        emptyText={t('ticket.empty')}
      />
      <p className='text-xs text-muted-foreground'>{t('ticket.single.membersHint')}</p>
      {query.isError && (
        <button type='button' className={ticketButtonClass} onClick={() => void query.refetch()}>
          {t('ticket.retry')}
        </button>
      )}
      <ul className='space-y-2'>
        {value.map((member) => (
          <li key={member.employeeId} className='flex flex-wrap items-center justify-between gap-2 text-sm'>
            <span className='break-words'>{member.fullName}</span>
            <button
              type='button'
              className={ticketButtonClass}
              disabled={disabled}
              onClick={() => onChange(value.filter((item) => item.employeeId !== member.employeeId))}
            >
              {t('ticket.single.removeMember')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
