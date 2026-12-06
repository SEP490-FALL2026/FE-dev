import { useParameterPresentation } from '../hooks/use-parameter-presentation'
import type { ParameterListResponseDtoDataItemsItem } from '~/shared/api/generated/model/operating-parameters'

export function ParameterSwitch({
  name,
  checked,
  disabled,
  onChange
}: {
  name: string
  checked: boolean
  disabled?: boolean
  onChange: () => void
}) {
  const presentation = useParameterPresentation()
  return (
    <div className='inline-flex items-center gap-3'>
      <button
        type='button'
        role='switch'
        aria-label={name}
        aria-checked={checked}
        disabled={disabled}
        onClick={onChange}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-primary' : 'bg-muted-foreground/40'}`}
      >
        <span
          aria-hidden
          className={`absolute top-1 left-1 size-5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none ${checked ? 'translate-x-5' : ''}`}
        />
      </button>
      <span className='text-sm font-medium'>{presentation.option(checked ? 'ON' : 'OFF')}</span>
    </div>
  )
}

export function isAiSwitch(parameter: ParameterListResponseDtoDataItemsItem) {
  return (
    /^AI_(?:.*_)?ENABLED$/.test(parameter.key) &&
    ['ON', 'OFF'].includes(String(parameter.value)) &&
    parameter.constraints?.kind === 'enum' &&
    parameter.constraints.options?.length === 2 &&
    parameter.constraints.options.includes('ON') &&
    parameter.constraints.options.includes('OFF')
  )
}
