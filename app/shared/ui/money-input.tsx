import { useId, useLayoutEffect, useRef, useState, type ChangeEvent, type InputHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { isOptionalMoneyAmount, MAX_MONEY_AMOUNT, MIN_MONEY_AMOUNT } from '~/shared/lib/money'

interface Separators {
  group: string
  decimal: string
}

function separatorsOf(locale: string): Separators {
  const parts = new Intl.NumberFormat(locale).formatToParts(1000.5)
  return {
    group: parts.find((part) => part.type === 'group')?.value ?? ',',
    decimal: parts.find((part) => part.type === 'decimal')?.value ?? '.'
  }
}

/** Reads what a person typed or pasted into the plain decimal string the API uses ("1.000,5" in vi becomes "1000.5"). */
export function parseMoneyInput(text: string, locale: string): string {
  const { decimal } = separatorsOf(locale)
  let cleaned = text.trim()
  // Preserve invalid signs/exponents so validation can reject them without changing their meaning.
  if (/[+-]|\d[eE]/.test(cleaned)) return cleaned
  // A pasted plain decimal such as 1000.5 is not a grouping: a group always has three digits after it.
  if (decimal !== '.' && /^\d+\.\d{1,2}$/.test(cleaned)) cleaned = cleaned.replace('.', decimal)
  let result = ''
  let hasDecimal = false
  for (const char of cleaned) {
    if (char >= '0' && char <= '9') result += char
    else if (char === decimal && !hasDecimal) {
      result += '.'
      hasDecimal = true
    }
  }
  if (result.startsWith('.')) result = `0${result}`
  return result.replace(/^0+(?=\d)/, '')
}

/** Groups the digits of a plain decimal string by thousands for the locale; the fraction is left as typed. */
export function formatMoneyInput(raw: string, locale: string): string {
  const { group, decimal } = separatorsOf(locale)
  if (!/^\d*(?:\.\d*)?$/.test(raw)) return raw
  const [integer, fraction] = raw.split('.')
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, group)
  return fraction === undefined ? grouped : `${grouped}${decimal}${fraction}`
}

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  /** The plain decimal string, for example "1000.5"; the field shows it grouped by thousands. */
  value: string
  onValueChange: (value: string) => void
  allowZero?: boolean
  /** The containing field already renders its validation description. */
  hasExternalErrorDescription?: boolean
  /** Pass null for a valid value when the form uses its own amount rules. */
  validationError?: string | null
}

const isDigit = (char: string) => char >= '0' && char <= '9'
const currencyCode = 'VND'

/** Amount field that shows 1000 as 1.000 (vi) or 1,000 (en) while the form keeps the plain number. */
export function MoneyInput({
  value,
  onValueChange,
  inputMode = 'decimal',
  maxLength,
  onKeyDown,
  allowZero = true,
  hasExternalErrorDescription = false,
  validationError,
  ...props
}: Props) {
  const { t, i18n } = useTranslation('common')
  const locale = i18n.language
  const { decimal, group } = separatorsOf(locale)
  const ref = useRef<HTMLInputElement>(null)
  const errorId = useId()
  const [nativeError, setNativeError] = useState<{ kind: 'required' | 'format'; value: string }>()
  const caret = useRef<number | null>(null)
  const display = formatMoneyInput(value, locale)
  const minimum = allowZero ? MIN_MONEY_AMOUNT : 1
  const amountError =
    validationError === undefined
      ? !isOptionalMoneyAmount(value, minimum) || (maxLength !== undefined && value.length > maxLength)
        ? t(allowZero ? 'moneyInput.rangeIncludingZero' : 'moneyInput.range')
        : ''
      : (validationError ?? '')
  const invalid = Boolean(amountError)
  const error = invalid ? amountError : nativeError?.value === display ? t(`moneyInput.${nativeError.kind}`) : undefined
  const hasError = Boolean(error) || props['aria-invalid'] === true || props['aria-invalid'] === 'true'
  const visibleError = hasExternalErrorDescription ? undefined : error
  const describedBy =
    [props['aria-describedby'], visibleError ? errorId : undefined].filter(Boolean).join(' ') || undefined

  useLayoutEffect(() => {
    ref.current?.setCustomValidity(amountError)
  }, [amountError])

  useLayoutEffect(() => {
    const input = ref.current
    const wanted = caret.current
    caret.current = null
    if (!input || wanted === null || document.activeElement !== input) return
    // Put the caret after the same number of digits it had before the text was regrouped.
    let seen = 0
    let position = 0
    while (position < display.length && seen < wanted) {
      if (isDigit(display[position]) || display[position] === decimal) seen += 1
      position += 1
    }
    input.setSelectionRange(position, position)
  }, [display, decimal])

  const change = (event: ChangeEvent<HTMLInputElement>) => {
    setNativeError(undefined)
    const text = event.target.value
    const before = text.slice(0, event.target.selectionStart ?? text.length)
    caret.current = [...before].filter((char) => isDigit(char) || char === decimal).length
    // Validate overlong raw amounts; truncating a paste could turn it into a different valid amount.
    const inputType = (event.nativeEvent as InputEvent).inputType
    // A grouping separator left behind while editing (1.000 -> 1.00) is not a decimal.
    // Keep the plain-decimal paste fallback for values such as 1000.5 in Vietnamese.
    const edited = inputType && inputType !== 'insertFromPaste' ? text.split(group).join('') : text
    onValueChange(parseMoneyInput(edited, locale))
  }

  return (
    <span className='grid min-w-0 gap-1.5'>
      <span className='relative block min-w-0'>
        <input
          {...props}
          type='text'
          min={minimum}
          max={MAX_MONEY_AMOUNT}
          className={`${props.className ?? ''} w-full pr-14 text-right font-mono tabular-nums ${hasError ? 'border-danger ring-1 ring-danger/20' : ''}`}
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy}
          ref={ref}
          inputMode={inputMode}
          autoComplete='off'
          value={display}
          onChange={change}
          onInvalid={(event) => {
            if (!invalid)
              setNativeError({
                kind: event.currentTarget.validity.valueMissing ? 'required' : 'format',
                value: event.currentTarget.value
              })
            props.onInvalid?.(event)
          }}
          onBlur={(event) => {
            if (!event.currentTarget.validity.valid && !invalid)
              setNativeError({
                kind: event.currentTarget.validity.valueMissing ? 'required' : 'format',
                value: event.currentTarget.value
              })
            props.onBlur?.(event)
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event)
            if (
              event.defaultPrevented ||
              event.altKey ||
              event.ctrlKey ||
              event.metaKey ||
              event.nativeEvent.isComposing ||
              props.readOnly
            )
              return
            const start = event.currentTarget.selectionStart ?? 0
            if (start !== event.currentTarget.selectionEnd) return
            const backward = event.key === 'Backspace' && display[start - 1] === group
            const forward = event.key === 'Delete' && display[start] === group
            if (!backward && !forward) return
            const offset = [...display.slice(0, start)].filter((char) => isDigit(char) || char === decimal).length
            const index = backward ? offset - 1 : offset
            if (index < 0 || index >= value.length || value[index] === '.') return
            event.preventDefault()
            const next = value.slice(0, index) + value.slice(index + 1)
            const normalized = next.replace(/^0+(?=\d)/, '')
            caret.current = Math.max(0, index - (next.length - normalized.length))
            onValueChange(normalized)
          }}
        />
        <span
          aria-hidden
          className='pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground'
        >
          {currencyCode}
        </span>
      </span>
      {visibleError && (
        <span id={errorId} role='alert' className='text-xs font-normal leading-relaxed text-danger'>
          {visibleError}
        </span>
      )}
    </span>
  )
}
