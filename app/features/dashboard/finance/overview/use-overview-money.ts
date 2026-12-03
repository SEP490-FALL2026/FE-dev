import { useTranslation } from 'react-i18next'
import { formatCurrencyParts } from '~/shared/lib/money'

export interface OverviewMoney {
  full: (value: number) => string
  compact: (value: number) => string
}

/** Formats chart totals in the reporting currency returned by the budget table. */
export function useOverviewMoney(currency: string | null): OverviewMoney {
  const { i18n } = useTranslation()
  const options: Intl.NumberFormatOptions = currency
    ? { style: 'currency', currency, maximumFractionDigits: 0 }
    : { maximumFractionDigits: 0 }
  const full = new Intl.NumberFormat(i18n.language, options)
  return {
    full: (value) => (currency ? formatCurrencyParts(full.formatToParts(value), currency) : full.format(value)),
    compact: (value) => (currency ? formatCurrencyParts(full.formatToParts(value), currency) : full.format(value))
  }
}
