import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { MoneyInput, formatMoneyInput, parseMoneyInput } from './money-input'

function Harness({ onRaw, maxLength }: { onRaw: (raw: string) => void; maxLength?: number }) {
  const [value, setValue] = useState('')
  return (
    <MoneyInput
      data-testid='amount'
      maxLength={maxLength}
      value={value}
      onValueChange={(next) => {
        setValue(next)
        onRaw(next)
      }}
    />
  )
}

describe('MoneyInput', () => {
  beforeEach(async () => {
    await setAppLanguage('vi', false)
  })

  it('shows 1000 as 1.000 in Vietnamese while keeping the plain number', () => {
    let raw = ''
    render(<Harness onRaw={(next) => (raw = next)} />)
    const input = screen.getByTestId('amount') as HTMLInputElement
    fireEvent.change(input, { target: { value: '1000' } })
    expect(input.value).toBe('1.000')
    expect(raw).toBe('1000')
    fireEvent.change(input, { target: { value: '1.000.000' } })
    expect(input.value).toBe('1.000.000')
    expect(raw).toBe('1000000')
  })

  it('uses a comma for the group in English', async () => {
    await setAppLanguage('en', false)
    let raw = ''
    render(<Harness onRaw={(next) => (raw = next)} />)
    const input = screen.getByTestId('amount') as HTMLInputElement
    fireEvent.change(input, { target: { value: '1234567.5' } })
    expect(input.value).toBe('1,234,567.5')
    expect(raw).toBe('1234567.5')
  })

  it('keeps grouped integers as integers when deleting digits in Vietnamese', () => {
    let raw = ''
    render(<Harness onRaw={(next) => (raw = next)} />)
    const input = screen.getByTestId('amount') as HTMLInputElement
    fireEvent.change(input, { target: { value: '1000' } })
    fireEvent.input(input, { target: { value: '1.00' }, inputType: 'deleteContentBackward' })
    expect(raw).toBe('100')
    expect(input.value).toBe('100')
  })

  it('deletes the adjacent digit when backspacing over a grouping separator', () => {
    let raw = ''
    render(<Harness onRaw={(next) => (raw = next)} />)
    const input = screen.getByTestId('amount') as HTMLInputElement
    fireEvent.change(input, { target: { value: '1000' } })
    input.focus()
    input.setSelectionRange(2, 2)
    fireEvent.keyDown(input, { key: 'Backspace' })
    expect(raw).toBe('0')
    expect(input.value).toBe('0')
  })

  it('keeps exact digits beyond the safe integer range and drops letters', () => {
    expect(parseMoneyInput('9007199254740993,25', 'vi')).toBe('9007199254740993.25')
    expect(formatMoneyInput('9007199254740993.25', 'vi')).toBe('9.007.199.254.740.993,25')
    expect(parseMoneyInput('12ab3', 'vi')).toBe('123')
    expect(parseMoneyInput('007', 'vi')).toBe('7')
    expect(parseMoneyInput(',5', 'vi')).toBe('0.5')
  })

  it('reads a pasted plain decimal as a decimal and a three digit tail as a group', () => {
    expect(parseMoneyInput('1000.5', 'vi')).toBe('1000.5')
    expect(parseMoneyInput('1.000', 'vi')).toBe('1000')
  })

  it('always shows a fixed VND suffix, including on an empty field', () => {
    render(<Harness onRaw={() => {}} />)
    expect(screen.getByText('VND')).toBeVisible()
    fireEvent.change(screen.getByTestId('amount'), { target: { value: '1000' } })
    expect(screen.getByText('VND')).toBeVisible()
  })

  it('shows an associated error for negatives and the excluded ceiling, and accepts zero', () => {
    render(<Harness onRaw={() => {}} />)
    const input = screen.getByTestId('amount') as HTMLInputElement
    for (const value of ['-1', '1000000000000', '1000000000001', '1000000000000,00000001']) {
      fireEvent.change(input, { target: { value } })
      expect(input).toBeInvalid()
      expect(input.validationMessage).toContain('VND')
      expect(screen.getByRole('alert')).toBeVisible()
      expect(input).toHaveAttribute('aria-describedby', screen.getByRole('alert').id)
      expect(input).toHaveClass('border-danger')
    }
    for (const value of ['0', '0,5', '1', '999999999999', '']) {
      fireEvent.change(input, { target: { value } })
      expect(input).toBeValid()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    }
  })

  it('does not turn negative or exponent input into a different valid amount', () => {
    render(<Harness onRaw={() => {}} />)
    const input = screen.getByTestId('amount')
    for (const value of ['-100', '+100', '1e6']) {
      fireEvent.change(input, { target: { value } })
      expect(input).toHaveValue(value)
      expect(input).toBeInvalid()
    }
  })

  it('shows a required-field error beneath the input on invalid submission', () => {
    render(<MoneyInput required data-testid='required-amount' value='' onValueChange={() => {}} />)
    const input = screen.getByTestId('required-amount')
    fireEvent.invalid(input)
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveClass('border-danger')
    expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng nhập số tiền.')
  })

  it('keeps an overlong paste invalid instead of truncating it to the valid ceiling', () => {
    let raw = ''
    render(<Harness maxLength={13} onRaw={(value) => (raw = value)} />)
    const input = screen.getByTestId('amount')
    fireEvent.change(input, { target: { value: '10000000000001' } })
    expect(raw).toBe('10000000000001')
    expect(input).toHaveValue('10.000.000.000.001')
    expect(input).toBeInvalid()
  })

  it('uses Finance validation rules while preserving shared error presentation', () => {
    const { rerender } = render(
      <MoneyInput data-testid='finance-amount' value='1000000000000' validationError={null} onValueChange={() => {}} />
    )
    const input = screen.getByTestId('finance-amount') as HTMLInputElement
    expect(input).toBeValid()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    rerender(
      <MoneyInput
        data-testid='finance-amount'
        value='-1'
        validationError='Invalid transfer amount'
        onValueChange={() => {}}
      />
    )
    expect(input).toBeInvalid()
    expect(input.validationMessage).toBe('Invalid transfer amount')
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid transfer amount')
  })
})
