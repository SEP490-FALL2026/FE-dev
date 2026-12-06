import { describe, expect, it } from 'vitest'
import { formatCurrencyParts, formatMoney, isOptionalMoneyAmount, isValidMoneyAmount } from './money'

describe('entered VND amounts', () => {
  it.each(['0', 0, '0.99', '1', 1, '999999999999.999', '1234.5'])(
    'accepts %s from zero below the exclusive ceiling',
    (amount) => {
      expect(isValidMoneyAmount(amount)).toBe(true)
    }
  )

  it.each([
    '',
    ' ',
    null,
    undefined,
    true,
    '1000000000000',
    1000000000000,
    '-1',
    '1000000000001',
    '1000000000000.00000001',
    '1e3',
    'Infinity',
    Infinity,
    NaN,
    'abc',
    '1,000'
  ])('rejects invalid amount %s', (amount) => {
    expect(isValidMoneyAmount(amount)).toBe(false)
  })

  it('allows optional blanks and entered zero while rejecting negative values and the ceiling', () => {
    for (const value of ['', null, undefined]) expect(isOptionalMoneyAmount(value)).toBe(true)
    for (const value of [' ', '-1', '1000000000000', '1000000000001']) expect(isOptionalMoneyAmount(value)).toBe(false)
    expect(isOptionalMoneyAmount('0')).toBe(true)
    expect(isOptionalMoneyAmount('1')).toBe(true)
  })
})

describe('money display formatting', () => {
  it('formats VND with the currency code after the number in both locales', () => {
    expect(formatMoney({ amount: '1000', currency: 'VND' }, 'vi-VN')).toBe('1.000 VND')
    expect(formatMoney({ amount: '1000', currency: 'VND' }, 'en-US')).toBe('1,000 VND')
  })

  it('formats full VND amounts with the currency code after the number in both locales', () => {
    const full = (value: number, locale: string) =>
      formatCurrencyParts(
        new Intl.NumberFormat(locale, {
          currency: 'VND',
          maximumFractionDigits: 0,
          style: 'currency'
        }).formatToParts(value),
        'VND'
      )
    expect(full(400_000, 'vi-VN')).toBe('400.000 VND')
    expect(full(400_000, 'en-US')).toBe('400,000 VND')
    expect(full(25_000_000, 'vi-VN')).toBe('25.000.000 VND')
    expect(full(25_000_000, 'en-US')).toBe('25,000,000 VND')
    expect(full(1_000_000_000_000, 'vi-VN')).toBe('1.000.000.000.000 VND')
    expect(full(1_000_000_000_000, 'en-US')).toBe('1,000,000,000,000 VND')
  })

  it('keeps exact VND decimals and negative signs, and leaves USD formatting unchanged', () => {
    expect(formatMoney({ amount: '9007199254740993.25', currency: 'VND' }, 'en-US')).toBe(
      '9,007,199,254,740,993.25 VND'
    )
    expect(formatMoney({ amount: '-0.25', currency: 'VND' }, 'en-US')).toBe('-0.25 VND')
    expect(formatMoney({ amount: '1000', currency: 'USD' }, 'en-US')).toBe('$1,000.00')
  })
})
