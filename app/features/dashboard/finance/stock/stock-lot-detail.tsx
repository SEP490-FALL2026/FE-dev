import { useTranslation } from 'react-i18next'
import { useLicenseLotGet } from '~/shared/api/generated/operations/license-lots/license-lot-get'
import {
  FinanceButton,
  FinanceEmpty,
  FinancePage,
  FinanceQueryState,
  FinanceStat,
  FinanceStatGrid
} from '../shared/components/finance-ui'
import { formatDay } from '../shared/finance-date'
import { formatMoney } from '../shared/finance-money'

export function StockLotDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { t, i18n } = useTranslation('financeReview')
  const query = useLicenseLotGet(id)
  const lot = query.data?.data

  return (
    <FinancePage
      title={lot?.plan.name ?? t('stock.lotDetail')}
      actions={
        <FinanceButton variant='ghost' onClick={onBack}>
          {t('stock.backToReview')}
        </FinanceButton>
      }
    >
      <FinanceQueryState query={query} skeleton='detail'>
        {lot ? (
          <>
            <FinanceStatGrid columns={4}>
              <FinanceStat label={t('stock.purchasedOn')} value={formatDay(lot.purchasedOn, i18n.language)} />
              <FinanceStat label={t('stock.licenseCount')} value={lot.licenseCount} />
              <FinanceStat label={t('stock.assignedLicenses')} value={lot.assigned} />
              <FinanceStat label={t('stock.freeLicenses')} value={lot.free} />
              <FinanceStat label={t('stock.keysInStore')} value={lot.keysInStore} />
              <FinanceStat label={t('stock.unitPrice')} value={formatMoney(lot.unitPrice, i18n.language)} />
              <FinanceStat label={t('stock.freeValue')} value={formatMoney(lot.freeValue, i18n.language)} />
            </FinanceStatGrid>
            {lot.note && (
              <p className='whitespace-pre-wrap break-words rounded-lg border border-border/70 bg-surface p-4 text-sm'>
                {lot.note}
              </p>
            )}
          </>
        ) : (
          <FinanceEmpty message={t('stock.unknownSubject')} />
        )}
      </FinanceQueryState>
    </FinancePage>
  )
}
