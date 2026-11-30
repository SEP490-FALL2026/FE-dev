import type { Money } from './money'

/** Add server amounts exactly; incomplete values or different currencies have no combined total. */
export function sumDecimalMoney(values: readonly (Money | null | undefined)[]): Money | null {
  const currency = values[0]?.currency
  if (
    !currency ||
    values.some((value) => !value || value.currency !== currency || !/^-?\d+(?:\.\d+)?$/.test(value.amount))
  )
    return null
  const amounts = values.map((value) => value!.amount)
  const scale = Math.max(...amounts.map((amount) => amount.split('.')[1]?.length ?? 0))
  const total = amounts.reduce((sum, amount) => {
    const negative = amount.startsWith('-')
    const [integer, fraction = ''] = (negative ? amount.slice(1) : amount).split('.')
    const scaled = BigInt(integer + fraction.padEnd(scale, '0'))
    return sum + (negative ? -scaled : scaled)
  }, 0n)
  const negative = total < 0n
  const digits = (negative ? -total : total).toString().padStart(scale + 1, '0')
  const fraction = scale ? digits.slice(-scale).replace(/0+$/, '') : ''
  return {
    amount: `${negative ? '-' : ''}${scale ? digits.slice(0, -scale) : digits}${fraction ? `.${fraction}` : ''}`,
    currency
  }
}
