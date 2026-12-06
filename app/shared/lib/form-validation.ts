export interface FormIssue {
  path: string
  code: string
}

export type FormControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
export interface FormConstraints {
  type: string | null
  min: string | null
  max: string | null
  step: string | null
  empty: boolean
}

export function controlConstraints(control: FormControl): FormConstraints {
  const type = control.getAttribute('type')
  return {
    type,
    min: control.getAttribute(type === 'number' ? 'min' : 'minlength'),
    max: control.getAttribute(type === 'number' ? 'max' : 'maxlength'),
    step: control.getAttribute('step'),
    empty: !control.value.trim()
  }
}

export function formControls(form: HTMLFormElement): FormControl[] {
  return Array.from(form.querySelectorAll('input, textarea, select')).filter(
    (element): element is FormControl =>
      (element instanceof HTMLInputElement ||
        element instanceof HTMLTextAreaElement ||
        element instanceof HTMLSelectElement) &&
      !element.matches(':disabled') &&
      element.getAttribute('type') !== 'hidden'
  )
}

export function controlName(control: FormControl) {
  return control.name || control.dataset.fieldName || ''
}

export function findFormControl(form: HTMLFormElement | null, name: string) {
  return form ? formControls(form).find((control) => controlName(control) === name) : undefined
}

export function controlIssue(control: FormControl, form: HTMLFormElement): string | undefined {
  const choice = control.getAttribute('role') === 'combobox'
  const selected = choice ? form.elements.namedItem(controlName(control)) : null
  const value = selected instanceof HTMLInputElement ? selected.value : control.value
  const empty = control.dataset.preserveWhitespace === 'true' ? !value : !value.trim()
  if ((control.required || control.getAttribute('aria-required') === 'true') && empty) {
    if (choice) return 'choiceRequired'
    if (control.dataset.preserveWhitespace === 'true') return 'passwordRequired'
    return value ? 'blank' : 'required'
  }
  const validity = control.validity
  if (validity.valueMissing) return 'required'
  if (validity.badInput) return 'number'
  if (validity.typeMismatch) return control.getAttribute('type') === 'email' ? 'email' : 'url'
  if (validity.rangeUnderflow) return 'min'
  if (validity.rangeOverflow) return 'max'
  if (validity.stepMismatch) return 'step'
  if (validity.tooShort) return 'too_small'
  if (validity.tooLong) return 'too_big'
  if (validity.patternMismatch || validity.customError) return 'invalid'
}

/** Limits come from the actual contract-backed input, never from backend error text. */
export function issueMessage(issue: FormIssue, control?: FormConstraints) {
  const type = control?.type
  const min = control?.min
  const max = control?.max
  const numeric = type === 'number'
  if (issue.code === 'too_small' && min) return { key: numeric ? 'min' : 'minLength', values: { min } } as const
  if (issue.code === 'too_big' && max) return { key: numeric ? 'max' : 'maxLength', values: { max } } as const
  if (issue.code === 'invalid_type' && control?.empty) return { key: 'required' } as const
  if (issue.code === 'invalid_format' || issue.code === 'invalid_string')
    return { key: type === 'url' ? 'url' : type === 'email' ? 'email' : 'invalid' } as const
  switch (issue.code) {
    case 'required':
    case 'blank':
    case 'passwordRequired':
    case 'choiceRequired':
    case 'choiceUnavailable':
    case 'dateFuture':
    case 'number':
    case 'email':
    case 'url':
      return { key: issue.code } as const
    case 'min':
      return { key: 'min', values: { min } } as const
    case 'max':
      return { key: 'max', values: { max } } as const
    case 'step':
      return control?.step === '1'
        ? ({ key: 'integer' } as const)
        : ({ key: 'step', values: { step: control?.step ?? '1' } } as const)
    default:
      return { key: 'invalid' } as const
  }
}
