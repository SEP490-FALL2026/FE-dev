export {
  AdminFormDialog as ItFormDialog,
  adminInputClass as itInputClass,
  adminButtonClass as itButtonClass,
  adminPrimaryClass as itPrimaryClass
} from '~/shared/ui/form-dialog'

import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { MoneyInput } from '~/shared/ui/money-input'
export { ItDateInput, ItMonthInput } from './it-date-input'
import { ItDateInput, ItMonthInput } from './it-date-input'

export function ItField({
  label,
  children,
  hint,
  error,
  required
}: {
  label: string
  children: ReactNode
  hint?: string
  error?: string
  required?: boolean
}) {
  const { t: translate } = useTranslation('itAdmin')
  const id = useId()
  const control =
    isValidElement(children) &&
    ((typeof children.type === 'string' && ['input', 'textarea', 'select'].includes(children.type)) ||
      children.type === MoneyInput ||
      children.type === ItDateInput ||
      children.type === ItMonthInput)
      ? (children as ReactElement<{
          id?: string
          type?: string
          required?: boolean
          readOnly?: boolean
          'aria-label'?: string
          placeholder?: string
          'aria-describedby'?: string
          'aria-invalid'?: boolean
          hasExternalErrorDescription?: boolean
        }>)
      : null
  const childProps = isValidElement(children)
    ? (children.props as { required?: boolean; readOnly?: boolean })
    : undefined
  const isRequired = Boolean((required ?? childProps?.required) && !childProps?.readOnly)
  const controlId = control?.props.id ?? id
  const descriptionId = `${controlId}-description`
  const supportsPlaceholder =
    control &&
    (control.type === MoneyInput ||
      control.type === 'textarea' ||
      (control.type === 'input' && !['date', 'file', 'checkbox', 'radio'].includes(control.props.type ?? 'text')))
  return (
    <div className='it-form-field grid min-w-0 content-start gap-1.5 text-sm font-medium'>
      <label htmlFor={controlId} className='leading-snug'>
        {label}
        {isRequired && (
          <span aria-hidden='true' className='ml-1 text-danger'>
            *
          </span>
        )}
      </label>
      {control
        ? cloneElement(control, {
            id: controlId,
            'aria-label': control.props['aria-label'] ?? label,
            ...(supportsPlaceholder && !control.props.placeholder
              ? { placeholder: translate('fieldPlaceholder', { field: label }) }
              : {}),
            ...(error ? { 'aria-invalid': true } : {}),
            ...(control.type === MoneyInput ? { hasExternalErrorDescription: Boolean(error) } : {}),
            ...(hint || error
              ? { 'aria-describedby': [control.props['aria-describedby'], descriptionId].filter(Boolean).join(' ') }
              : {})
          })
        : children}
      {(hint || error) && (
        <span
          id={descriptionId}
          className={`min-h-5 text-xs font-normal ${error ? 'text-danger' : 'text-muted-foreground'}`}
        >
          {error ?? hint}
        </span>
      )}
      {!hint && !error && <span aria-hidden='true' />}
    </div>
  )
}
