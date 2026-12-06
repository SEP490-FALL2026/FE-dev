export interface Money {
  amount: string
  currency: string
}

export const MIN_MONEY_AMOUNT = 0
export const MAX_MONEY_AMOUNT = 1_000_000_000_000

/** Validate entered amounts exactly: the minimum is inclusive, the trillion-VND ceiling is exclusive. */
export function isValidMoneyAmount(value: unknown, minimum = MIN_MONEY_AMOUNT): boolean {
  if (typeof value !== 'string' && typeof value !== 'number') return false
  const raw = String(value)
  if (!/^\d+(?:\.\d+)?$/.test(raw)) return false
  const [integer] = raw.split('.')
  const whole = BigInt(integer)
  const ceiling = BigInt(MAX_MONEY_AMOUNT)
  return whole >= BigInt(minimum) && whole < ceiling
}

export function isOptionalMoneyAmount(value: unknown, minimum = MIN_MONEY_AMOUNT): boolean {
  return value === '' || value === null || value === undefined || isValidMoneyAmount(value, minimum)
}

export function isDecimal(value: string): boolean {
  return /^\d+(?:\.\d+)?$/.test(value)
}

/** Put VND's code after the locale-formatted amount, while leaving other currency formats untouched. */
export function formatCurrencyParts(parts: Intl.NumberFormatPart[], currency: string): string {
  if (currency !== 'VND') return parts.map((part) => part.value).join('')
  const formattedParts = parts.filter((part) => part.type !== 'currency')
  const amount = formattedParts
    .map((part) => part.value)
    .join('')
    .trim()
  return `${amount} VND`
}

/** Turn an amount in the currency's smallest unit (string, e.g. "150000" USD cents) into an exact decimal Money. */
export function moneyFromMinor(amountMinor: string, currency: string): Money {
  if (!/^-?\d+$/.test(amountMinor)) return { amount: amountMinor, currency }
  const digits =
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().minimumFractionDigits ?? 0
  const negative = amountMinor.startsWith('-')
  const padded = amountMinor.replace(/^-/, '').padStart(digits + 1, '0')
  const integer = padded.slice(0, padded.length - digits)
  const amount = digits ? `${integer}.${padded.slice(padded.length - digits)}` : integer
  return { amount: `${negative ? '-' : ''}${amount}`, currency }
}

/** Keep server decimal strings exact, including cents beyond the safe integer range. */
export function formatMoney(money: Money | null | undefined, locale: string): string {
  if (!money) return '—'
  if (!/^-?\d+(?:\.\d+)?$/.test(money.amount)) return money.amount
  const negative = money.amount.startsWith('-')
  const [integer, fraction = ''] = money.amount.replace(/^-/, '').split('.')
  const currencyFormat = new Intl.NumberFormat(locale, { style: 'currency', currency: money.currency })
  const precision = Math.max(currencyFormat.resolvedOptions().minimumFractionDigits ?? 0, fraction.length)
  const groupedInteger = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(BigInt(integer))
  const parts = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: money.currency,
    minimumFractionDigits: precision,
    maximumFractionDigits: precision
  })
    .formatToParts(negative ? -1 : 1)
    .map((part) => {
      if (part.type === 'integer') return { ...part, value: groupedInteger }
      if (part.type === 'fraction') return { ...part, value: fraction.padEnd(precision, '0') }
      return part
    })
  return formatCurrencyParts(parts, money.currency)
}
