import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLicenseLotList } from '~/shared/api/generated/operations/license-lots'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { itButtonClass } from '../../shared/components/it-form'
import { useDashboardFormat } from '../../../dashboard-ui'
import { CatalogKeyVault } from './catalog-key-vault'

/** The existing K4 inventory reads purchases as license lots in wave 3. */
export function CatalogLicenseLots({ planId }: { planId: string }) {
  const { t } = useTranslation('itCatalog')
  const { t: common } = useTranslation('itAdmin')
  const { formatDate } = useDashboardFormat()
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState('')
  const query = useLicenseLotList({ planId, page, pageSize: 20 })
  const me = useMeGet()
  if (selected)
    return (
      <section className='space-y-4'>
        <button type='button' className={itButtonClass} onClick={() => setSelected('')}>
          {t('detailBack')}
        </button>
        <CatalogKeyVault licenseLotId={selected} />
      </section>
    )
  return (
    <section className='space-y-4'>
      <h2 className='font-semibold'>{t('licenseLots')}</h2>
      <ItQueryState query={query}>
        {query.data?.data?.items.map((lot) => (
          <article key={lot.id} className='space-y-3 rounded-lg border border-border bg-surface p-4'>
            <p className='font-medium'>
              {lot.plan.name} · {formatDate(lot.purchasedOn)}
            </p>
            <dl className='grid grid-cols-3 gap-3 text-sm'>
              {(
                [
                  ['purchased', lot.licenseCount],
                  ['occupied', lot.assigned],
                  ['free', lot.free]
                ] as const
              ).map(([key, value]) => (
                <div key={key}>
                  <dt className='text-muted-foreground'>{common(`stock.${key}`)}</dt>
                  <dd className='font-mono tabular-nums'>{value}</dd>
                </div>
              ))}
            </dl>
            <button
              type='button'
              className={itButtonClass}
              disabled={!me.data?.data?.employee.id || me.data.data.employee.id !== lot.responsibleItAdminEmployeeId}
              onClick={() => setSelected(lot.id)}
            >
              {common('stock.openKeys')}
            </button>
          </article>
        ))}
        {query.data?.data?.items.length === 0 && <ItEmpty />}
      </ItQueryState>
      <ItPagination page={page} pageSize={20} total={query.data?.data?.pagination.totalItems ?? 0} onChange={setPage} />
    </section>
  )
}
