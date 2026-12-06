import { useTranslation } from 'react-i18next'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'

type Money = { amount: string; currency: string } | null

export function RequestReserveDraw({ draw, cap }: { draw?: Money; cap?: Money }) {
  const { t, i18n } = useTranslation('requestFlow')
  if (!draw || !cap) return null
  const amount = formatDecimalMoney(draw, i18n.language)
  const ceiling = formatDecimalMoney(cap, i18n.language)
  if (!amount || !ceiling) return null
  return (
    <p className='rounded-lg border border-border/70 bg-surface-subtle p-3 text-sm tabular-nums'>
      {t('reserveDrawSummary', { amount, ceiling })}
    </p>
  )
}
