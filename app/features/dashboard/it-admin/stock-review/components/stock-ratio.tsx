import { useTranslation } from 'react-i18next'

export function StockRatio({ ratio }: { ratio: string | null }) {
  const { t: translate, i18n } = useTranslation('itStock')
  if (ratio === null || ratio.trim() === '' || !Number.isFinite(Number(ratio))) return translate('unknown')
  const digits = Math.min(ratio.split('.')[1]?.length ?? 0, 2)
  return new Intl.NumberFormat(i18n.resolvedLanguage, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(Number(ratio) / 100)
}
