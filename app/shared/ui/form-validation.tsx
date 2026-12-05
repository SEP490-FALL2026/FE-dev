import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useId,
  type InputHTMLAttributes,
  type ReactNode
} from 'react'

interface FormValidationValue {
  messages: Record<string, string>
  clear: (name: string) => void
}
const ValidationContext = createContext<FormValidationValue>({ messages: {}, clear: () => undefined })

export function FormValidationProvider({ value, children }: { value: FormValidationValue; children: ReactNode }) {
  return <ValidationContext value={value}>{children}</ValidationContext>
}

export function useFieldValidation(name: string) {
  const context = useContext(ValidationContext)
  return { message: context.messages[name], clear: () => context.clear(name) }
}

export function ValidationField({
  label,
  children,
  fallbackMessage
}: {
  label: string
  children: ReactNode
  fallbackMessage?: string
}) {
  const id = useId()
  const input = isValidElement<InputHTMLAttributes<HTMLInputElement>>(children) ? children : null
  const { message: fieldMessage } = useFieldValidation(input?.props.name ?? '')
  const message = fieldMessage ?? fallbackMessage
  const description =
    [input?.props['aria-describedby'], message ? id : undefined].filter(Boolean).join(' ') || undefined
  return (
    <label className='grid min-w-0 content-start self-start gap-2 text-sm font-medium'>
      {label}
      {input
        ? cloneElement(input, {
            'aria-invalid': !!message || input.props['aria-invalid'] || undefined,
            'aria-describedby': description
          })
        : children}
      <span id={id} className='min-h-5 text-xs text-danger-ink' aria-live='polite'>
        {message}
      </span>
    </label>
  )
}
