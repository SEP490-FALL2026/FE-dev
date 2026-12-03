import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { adminInputClass } from '~/shared/ui/form-dialog'

const VI_WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const EN_WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const VI_MONTHS = [
  'Tháng 1',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12'
]
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function pad2(value: number) {
  return String(value).padStart(2, '0')
}

function todayIsoDate() {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

function todayIsoMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`
}

function parseIsoDate(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const check = new Date(year, month - 1, day)
  if (check.getFullYear() !== year || check.getMonth() !== month - 1 || check.getDate() !== day) return null
  return { year, month, day }
}

function parseIsoMonth(value: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return { year, month }
}

type SharedPickerProps = {
  id?: string
  name?: string
  value?: string
  defaultValue?: string
  min?: string
  max?: string
  required?: boolean
  disabled?: boolean
  readOnly?: boolean
  className?: string
  placeholder?: string
  'aria-label'?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void
}

function createSyntheticChange(name: string | undefined, value: string): ChangeEvent<HTMLInputElement> {
  return {
    target: { name: name ?? '', value } as HTMLInputElement,
    currentTarget: { name: name ?? '', value } as HTMLInputElement
  } as ChangeEvent<HTMLInputElement>
}

function useOutsideClose(open: boolean, onClose: () => void) {
  const containerRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    function handlePointer(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) onClose()
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open, onClose])
  return containerRef
}

/** IT Admin standardized date picker: displays and submits strict yyyy-mm-dd with localized calendar popover. */
export function ItDateInput({
  id,
  name,
  value,
  defaultValue = '',
  min,
  max,
  required,
  disabled,
  readOnly,
  className,
  placeholder = 'yyyy-mm-dd',
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  onChange
}: SharedPickerProps) {
  const { i18n } = useTranslation()
  const isEn = (i18n.resolvedLanguage ?? i18n.language).startsWith('en')
  const controlled = value !== undefined
  const [internal, setInternal] = useState(defaultValue)
  const currentValue = controlled ? value : internal

  const [open, setOpen] = useState(false)
  const initialDate = parseIsoDate(currentValue) ?? parseIsoDate(todayIsoDate())!
  const [viewYear, setViewYear] = useState(initialDate.year)
  const [viewMonth, setViewMonth] = useState(initialDate.month)
  const containerRef = useOutsideClose(open, () => setOpen(false))
  const inputRef = useRef<HTMLInputElement>(null)

  function emit(next: string) {
    if (!controlled) setInternal(next)
    onChange?.(createSyntheticChange(name, next))
  }

  function validateBounds(next: string) {
    const el = inputRef.current
    if (!el) return
    if (!next) {
      el.setCustomValidity('')
      return
    }
    if (!parseIsoDate(next)) {
      el.setCustomValidity(isEn ? 'Use yyyy-mm-dd format.' : 'Nhập đúng định dạng yyyy-mm-dd.')
      return
    }
    if (min && next < min) {
      el.setCustomValidity(isEn ? `Date must be on or after ${min}.` : `Ngày phải từ ${min} trở đi.`)
      return
    }
    if (max && next > max) {
      el.setCustomValidity(isEn ? `Date must be on or before ${max}.` : `Ngày không được sau ${max}.`)
      return
    }
    el.setCustomValidity('')
  }

  useEffect(() => {
    validateBounds(currentValue)
  })

  function openCalendar() {
    if (disabled || readOnly) return
    const anchor = parseIsoDate(currentValue) ?? parseIsoDate(todayIsoDate())!
    setViewYear(anchor.year)
    setViewMonth(anchor.month)
    setOpen((previous) => !previous)
  }

  const firstDayOfMonth = new Date(viewYear, viewMonth - 1, 1)
  const startOffset = (firstDayOfMonth.getDay() + 6) % 7
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate()
  const cells: (number | null)[] = []
  for (let index = 0; index < startOffset; index++) cells.push(null)
  for (let day = 1; day <= daysInMonth; day++) cells.push(day)

  const weekdays = isEn ? EN_WEEKDAYS : VI_WEEKDAYS
  const months = isEn ? EN_MONTHS : VI_MONTHS
  const today = todayIsoDate()

  return (
    <div ref={containerRef} className='relative'>
      <input
        ref={inputRef}
        id={id}
        name={name}
        type='text'
        inputMode='numeric'
        autoComplete='off'
        value={currentValue}
        placeholder={placeholder}
        pattern='\d{4}-\d{2}-\d{2}'
        maxLength={10}
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        data-min={min}
        data-max={max}
        className={`${className ?? adminInputClass} pr-10 font-mono tabular-nums`}
        onChange={(event) => {
          const next = event.target.value.replace(/[^\d-]/g, '').slice(0, 10)
          emit(next)
        }}
      />
      <button
        type='button'
        disabled={disabled || readOnly}
        aria-label={isEn ? 'Choose date' : 'Chọn ngày'}
        aria-expanded={open}
        onClick={openCalendar}
        className='absolute top-1/2 right-1.5 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground disabled:pointer-events-none disabled:opacity-50'
      >
        <Calendar aria-hidden='true' className='size-4' strokeWidth={1.5} />
      </button>
      {open && (
        <div className='absolute top-full left-0 z-50 mt-1.5 w-72 rounded-xl border border-border bg-surface p-3 shadow-lg'>
          <div className='mb-2 flex items-center justify-between gap-2'>
            <button
              type='button'
              aria-label={isEn ? 'Previous month' : 'Tháng trước'}
              className='inline-flex size-8 items-center justify-center rounded-md border border-border/70 text-foreground hover:bg-surface-subtle'
              onClick={() => {
                if (viewMonth === 1) {
                  setViewYear((year) => year - 1)
                  setViewMonth(12)
                } else {
                  setViewMonth((month) => month - 1)
                }
              }}
            >
              <ChevronLeft className='size-4' strokeWidth={1.5} />
            </button>
            <div className='text-sm font-semibold text-foreground'>
              {months[viewMonth - 1]} {viewYear}
            </div>
            <button
              type='button'
              aria-label={isEn ? 'Next month' : 'Tháng sau'}
              className='inline-flex size-8 items-center justify-center rounded-md border border-border/70 text-foreground hover:bg-surface-subtle'
              onClick={() => {
                if (viewMonth === 12) {
                  setViewYear((year) => year + 1)
                  setViewMonth(1)
                } else {
                  setViewMonth((month) => month + 1)
                }
              }}
            >
              <ChevronRight className='size-4' strokeWidth={1.5} />
            </button>
          </div>
          <div className='mb-1 grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground'>
            {weekdays.map((day) => (
              <span key={day} className='py-1'>
                {day}
              </span>
            ))}
          </div>
          <div className='grid grid-cols-7 gap-1'>
            {cells.map((day, index) => {
              if (!day) return <span key={`empty-${index}`} />
              const iso = `${viewYear}-${pad2(viewMonth)}-${pad2(day)}`
              const outOfRange = Boolean((min && iso < min) || (max && iso > max))
              const selected = iso === currentValue
              const isToday = iso === today
              return (
                <button
                  key={iso}
                  type='button'
                  disabled={outOfRange}
                  onClick={() => {
                    emit(iso)
                    setOpen(false)
                  }}
                  className={`inline-flex h-8 w-full items-center justify-center rounded-md font-mono text-xs tabular-nums transition-colors ${
                    selected
                      ? 'bg-primary font-semibold text-primary-foreground'
                      : isToday
                        ? 'border border-primary/50 text-primary-ink hover:bg-surface-subtle'
                        : 'text-foreground hover:bg-surface-subtle'
                  } disabled:cursor-not-allowed disabled:opacity-35`}
                >
                  {day}
                </button>
              )
            })}
          </div>
          <div className='mt-2 flex items-center justify-between border-t border-border/60 pt-2 text-xs'>
            <button
              type='button'
              disabled={Boolean((min && today < min) || (max && today > max))}
              className='font-medium text-primary-ink hover:underline disabled:opacity-40'
              onClick={() => {
                emit(today)
                setOpen(false)
              }}
            >
              {isEn ? 'Today' : 'Hôm nay'}
            </button>
            {!required && currentValue && (
              <button
                type='button'
                className='text-muted-foreground hover:text-foreground hover:underline'
                onClick={() => {
                  emit('')
                  setOpen(false)
                }}
              >
                {isEn ? 'Clear' : 'Xóa'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/** IT Admin standardized year-month picker: displays and submits strict yyyy-mm with localized month grid popover. */
export function ItMonthInput({
  id,
  name,
  value,
  defaultValue = '',
  min,
  max,
  required,
  disabled,
  readOnly,
  className,
  placeholder = 'yyyy-mm',
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  onChange
}: SharedPickerProps) {
  const { i18n } = useTranslation()
  const isEn = (i18n.resolvedLanguage ?? i18n.language).startsWith('en')
  const controlled = value !== undefined
  const [internal, setInternal] = useState(defaultValue)
  const currentValue = controlled ? value : internal

  const [open, setOpen] = useState(false)
  const initialMonth = parseIsoMonth(currentValue) ?? parseIsoMonth(todayIsoMonth())!
  const [viewYear, setViewYear] = useState(initialMonth.year)
  const containerRef = useOutsideClose(open, () => setOpen(false))
  const inputRef = useRef<HTMLInputElement>(null)

  function emit(next: string) {
    if (!controlled) setInternal(next)
    onChange?.(createSyntheticChange(name, next))
  }

  function validateBounds(next: string) {
    const el = inputRef.current
    if (!el) return
    if (!next) {
      el.setCustomValidity('')
      return
    }
    if (!parseIsoMonth(next)) {
      el.setCustomValidity(isEn ? 'Use yyyy-mm format.' : 'Nhập đúng định dạng yyyy-mm.')
      return
    }
    if (min && next < min) {
      el.setCustomValidity(isEn ? `Month must be on or after ${min}.` : `Tháng phải từ ${min} trở đi.`)
      return
    }
    if (max && next > max) {
      el.setCustomValidity(isEn ? `Month must be on or before ${max}.` : `Tháng không được sau ${max}.`)
      return
    }
    el.setCustomValidity('')
  }

  useEffect(() => {
    validateBounds(currentValue)
  })

  function openPicker() {
    if (disabled || readOnly) return
    const anchor = parseIsoMonth(currentValue) ?? parseIsoMonth(todayIsoMonth())!
    setViewYear(anchor.year)
    setOpen((previous) => !previous)
  }

  const months = isEn ? EN_MONTHS : VI_MONTHS
  const thisMonth = todayIsoMonth()

  return (
    <div ref={containerRef} className='relative'>
      <input
        ref={inputRef}
        id={id}
        name={name}
        type='text'
        inputMode='numeric'
        autoComplete='off'
        value={currentValue}
        placeholder={placeholder}
        pattern='\d{4}-(0[1-9]|1[0-2])'
        maxLength={7}
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        data-min={min}
        data-max={max}
        className={`${className ?? adminInputClass} pr-10 font-mono tabular-nums`}
        onChange={(event) => {
          const next = event.target.value.replace(/[^\d-]/g, '').slice(0, 7)
          emit(next)
        }}
      />
      <button
        type='button'
        disabled={disabled || readOnly}
        aria-label={isEn ? 'Choose month' : 'Chọn tháng'}
        aria-expanded={open}
        onClick={openPicker}
        className='absolute top-1/2 right-1.5 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground disabled:pointer-events-none disabled:opacity-50'
      >
        <Calendar aria-hidden='true' className='size-4' strokeWidth={1.5} />
      </button>
      {open && (
        <div className='absolute top-full left-0 z-50 mt-1.5 w-64 rounded-xl border border-border bg-surface p-3 shadow-lg'>
          <div className='mb-2 flex items-center justify-between gap-2'>
            <button
              type='button'
              aria-label={isEn ? 'Previous year' : 'Năm trước'}
              className='inline-flex size-8 items-center justify-center rounded-md border border-border/70 text-foreground hover:bg-surface-subtle'
              onClick={() => setViewYear((year) => year - 1)}
            >
              <ChevronLeft className='size-4' strokeWidth={1.5} />
            </button>
            <div className='font-mono text-sm font-semibold tabular-nums text-foreground'>{viewYear}</div>
            <button
              type='button'
              aria-label={isEn ? 'Next year' : 'Năm sau'}
              className='inline-flex size-8 items-center justify-center rounded-md border border-border/70 text-foreground hover:bg-surface-subtle'
              onClick={() => setViewYear((year) => year + 1)}
            >
              <ChevronRight className='size-4' strokeWidth={1.5} />
            </button>
          </div>
          <div className='grid grid-cols-3 gap-1.5'>
            {months.map((label, index) => {
              const iso = `${viewYear}-${pad2(index + 1)}`
              const outOfRange = Boolean((min && iso < min) || (max && iso > max))
              const selected = iso === currentValue
              const isCurrent = iso === thisMonth
              return (
                <button
                  key={iso}
                  type='button'
                  disabled={outOfRange}
                  onClick={() => {
                    emit(iso)
                    setOpen(false)
                  }}
                  className={`inline-flex h-9 items-center justify-center rounded-md px-2 text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-primary font-semibold text-primary-foreground'
                      : isCurrent
                        ? 'border border-primary/50 text-primary-ink hover:bg-surface-subtle'
                        : 'text-foreground hover:bg-surface-subtle'
                  } disabled:cursor-not-allowed disabled:opacity-35`}
                >
                  {label}
                </button>
              )
            })}
          </div>
          <div className='mt-2 flex items-center justify-between border-t border-border/60 pt-2 text-xs'>
            <button
              type='button'
              disabled={Boolean((min && thisMonth < min) || (max && thisMonth > max))}
              className='font-medium text-primary-ink hover:underline disabled:opacity-40'
              onClick={() => {
                emit(thisMonth)
                setOpen(false)
              }}
            >
              {isEn ? 'This month' : 'Tháng này'}
            </button>
            {!required && currentValue && (
              <button
                type='button'
                className='text-muted-foreground hover:text-foreground hover:underline'
                onClick={() => {
                  emit('')
                  setOpen(false)
                }}
              >
                {isEn ? 'Clear' : 'Xóa'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
