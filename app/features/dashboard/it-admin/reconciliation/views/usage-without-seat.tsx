import { useState } from 'react'
import { Link } from 'react-router'
import { Scale } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useApplicationGet } from '~/shared/api/generated/operations/applications/application-get'
import { useUsageNoAssignmentFindingList } from '~/shared/api/generated/operations/usage-identities/usage-no-assignment-finding-list'
import { ItPageHeader } from '../../shared/components/it-page-header'
import { ItField, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { useItFormat } from '../../shared/hooks/use-it-format'

export function UsageWithoutSeat() {
  const { t } = useTranslation('itAdmin')
  const { formatDate } = useItFormat()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<'OPEN' | 'CLOSED'>('OPEN')
  const query = useUsageNoAssignmentFindingList({ status, page, pageSize: 20 })
  const result = query.data?.data
  return (
    <section className='space-y-4'>
      <ItPageHeader
        icon={Scale}
        title={t('usageWithoutSeat.title')}
        actions={
          <Link className={itButtonClass} to='?tab=reconciliation'>
            {t('vendorReconciliation.title')}
          </Link>
        }
      />
      <ItField label={t('vendorReconciliation.state')}>
        <select
          className={itInputClass}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value === 'CLOSED' ? 'CLOSED' : 'OPEN')
            setPage(1)
          }}
        >
          <option value='OPEN'>{t('usageWithoutSeat.open')}</option>
          <option value='CLOSED'>{t('usageWithoutSeat.closed')}</option>
        </select>
      </ItField>
      <ItQueryState query={query}>
        {result?.items.length ? (
          <ul className='divide-y divide-border rounded-lg border border-border bg-surface'>
            {result.items.map((item) => (
              <li key={item.id} className='space-y-1 p-4 text-sm'>
                <p className='font-medium'>
                  <ApplicationName id={item.applicationId} /> ·{' '}
                  {item.employeeCode ?? t('usageWithoutSeat.unknownEmployee')}
                </p>
                <p>
                  {t('usageWithoutSeat.activity', {
                    first: formatDate(item.firstActivityDate),
                    last: formatDate(item.lastActivityDate)
                  })}
                </p>
                {item.closedReason && <p className='text-muted-foreground'>{item.closedReason}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
      <ItPagination page={page} pageSize={20} total={result?.pagination.totalItems ?? 0} onChange={setPage} />
    </section>
  )
}

function ApplicationName({ id }: { id: string }) {
  const { t } = useTranslation('itAdmin')
  const query = useApplicationGet(id, { query: { staleTime: 60_000 } })
  return query.data?.data?.name ?? t(query.isPending ? 'loading' : 'usageWithoutSeat.unknownApplication')
}
