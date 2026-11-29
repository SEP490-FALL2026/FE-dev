import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLicenseLotList, useLicenseLotGet } from '~/shared/api/generated/operations/license-lots'
import {
  FinanceDrawer,
  FinancePagination,
  FinanceQueryState,
  FinanceSection,
  FinanceStat,
  FinanceStatGrid
} from '../../shared/components/finance-ui'
import { FinanceTable } from '../../shared/components/finance-table'
import { formatMoney } from '../../shared/finance-money'
import { formatDay } from '../../shared/finance-date'

/** K4 purchases use the same catalog list/detail flow, backed by license lots. */
export function CatalogLicenseLots({ planId }: { planId: string }) {
  const { t, i18n } = useTranslation('financeSettings')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState('')
  const query = useLicenseLotList({ planId, page, pageSize: 10 })
  return (
    <FinanceSection title={t('catalogLots.title')}>
      <FinanceQueryState query={query}>
        <FinanceTable
          items={query.data?.data?.items ?? []}
          rowKey={(lot) => lot.id}
          onOpen={(lot) => setSelected(lot.id)}
          columns={[
            { key: 'plan', label: t('plan'), render: (lot) => lot.plan.name },
            {
              key: 'purchasedOn',
              label: t('catalogLots.purchasedOn'),
              render: (lot) => formatDay(lot.purchasedOn, i18n.language)
            },
            { key: 'quantity', label: t('purchasedQuantity'), numeric: true, render: (lot) => lot.licenseCount },
            {
              key: 'price',
              label: t('unitPrice'),
              numeric: true,
              render: (lot) => formatMoney(lot.unitPrice, i18n.language)
            },
            { key: 'free', label: t('catalogLots.free'), numeric: true, render: (lot) => lot.free }
          ]}
        />
        <FinancePagination pagination={query.data?.data?.pagination} onPageChange={setPage} />
      </FinanceQueryState>
      {selected && <CatalogLotDetail id={selected} onClose={() => setSelected('')} />}
    </FinanceSection>
  )
}

function CatalogLotDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { t, i18n } = useTranslation('financeSettings')
  const query = useLicenseLotGet(id)
  const lot = query.data?.data
  return (
    <FinanceDrawer title={lot?.plan.name ?? t('catalogLots.title')} onClose={onClose}>
      <FinanceQueryState query={query}>
        {lot && (
          <FinanceStatGrid>
            <FinanceStat label={t('catalogLots.purchasedOn')} value={formatDay(lot.purchasedOn, i18n.language)} />
            <FinanceStat label={t('purchasedQuantity')} value={lot.licenseCount} />
            <FinanceStat label={t('unitPrice')} value={formatMoney(lot.unitPrice, i18n.language)} />
            <FinanceStat label={t('originalPrice')} value={formatMoney(lot.originalUnitPrice, i18n.language)} />
            <FinanceStat label={t('catalogLots.assigned')} value={lot.assigned} />
            <FinanceStat label={t('catalogLots.free')} value={lot.free} />
            <FinanceStat label={t('catalogLots.freeValue')} value={formatMoney(lot.freeValue, i18n.language)} />
            <FinanceStat label={t('catalogLots.invoiceActual')} value={formatMoney(lot.invoiceActual, i18n.language)} />
          </FinanceStatGrid>
        )}
      </FinanceQueryState>
    </FinanceDrawer>
  )
}
