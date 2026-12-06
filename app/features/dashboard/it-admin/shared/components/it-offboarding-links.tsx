import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useOffboardingCaseList } from '~/shared/api/generated/operations/offboarding-cases/offboarding-case-list'
import { ItQueryState } from './it-query-state'
import { ItPagination } from './it-pagination'
import { itButtonClass } from './it-form'
import { useItFormat } from '../hooks/use-it-format'

export function ItOffboardingLinks({ employeeId }: { employeeId: string }) {
  const { t } = useTranslation('itOptimization')
  const { t: offboarding } = useTranslation('itOffboarding')
  const { formatDate } = useItFormat()
  const [page, setPage] = useState(1)
  const query = useOffboardingCaseList({ employeeId, page, pageSize: 20 })
  const data = query.data?.data
  return (
    <section className='space-y-3'>
      <p className='text-sm text-muted-foreground'>{t('offboardingRouteHint')}</p>
      <ItQueryState query={query}>
        {data?.items.length ? (
          data.items.map((item) => (
            <Link
              key={item.id}
              className={`${itButtonClass} mr-2`}
              to={`?tab=offboarding&id=${encodeURIComponent(item.id)}`}
            >
              {t('viewOffboarding')} · {formatDate(item.lastWorkingDay)} · {offboarding(`states.${item.state}`)}
            </Link>
          ))
        ) : (
          <p className='text-sm text-muted-foreground'>{t('noOffboardingCase')}</p>
        )}
      </ItQueryState>
      {data && <ItPagination page={page} pageSize={20} total={data.pagination.totalItems} onChange={setPage} />}
    </section>
  )
}
