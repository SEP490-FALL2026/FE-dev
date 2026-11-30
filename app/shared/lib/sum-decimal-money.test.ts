import { expect, it } from 'vitest'
import { sumDecimalMoney } from './sum-decimal-money'

it('sums decimal money beyond safe integers without rounding', () => {
  expect(
    sumDecimalMoney([
      { amount: '9007199254740993.25', currency: 'USD' },
      { amount: '0.85', currency: 'USD' }
    ])
  ).toEqual({ amount: '9007199254740994.1', currency: 'USD' })
  expect(
    sumDecimalMoney([
      { amount: '0.1', currency: 'USD' },
      { amount: '0.2', currency: 'USD' }
    ])
  ).toEqual({ amount: '0.3', currency: 'USD' })
})
it('preserves zero and signed amounts', () => {
  expect(sumDecimalMoney([{ amount: '0.00', currency: 'VND' }])).toEqual({ amount: '0', currency: 'VND' })
  expect(
    sumDecimalMoney([
      { amount: '-1.25', currency: 'USD' },
      { amount: '0.2', currency: 'USD' }
    ])
  ).toEqual({ amount: '-1.05', currency: 'USD' })
})
it('does not invent a total for missing, invalid or mixed currency values', () => {
  expect(sumDecimalMoney([])).toBeNull()
  expect(sumDecimalMoney([{ amount: '12', currency: 'USD' }, null])).toBeNull()
  expect(
    sumDecimalMoney([
      { amount: '12', currency: 'USD' },
      { amount: '12', currency: 'VND' }
    ])
  ).toBeNull()
  expect(sumDecimalMoney([{ amount: 'NaN', currency: 'USD' }])).toBeNull()
})
