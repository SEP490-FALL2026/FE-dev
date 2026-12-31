import { useTranslation } from 'react-i18next'
import { useState, type FormEvent } from 'react'
import {
  ManagerActionState,
  ManagerButton,
  ManagerField,
  ManagerFormErrors,
  ManagerSection,
  managerInputClass
} from '../../shared/components/manager-api-ui'
import { useSoftwareProposal } from '../hooks/use-software-proposal'
import { DATA_CLASS, PROPOSAL_KIND } from '../enums/proposal-intake'
import type { DepartmentSoftwareProposalBodyDto } from '~/shared/api/generated/model/department-software-proposals/departmentSoftwareProposalBodyDto'

type Intake = Extract<DepartmentSoftwareProposalBodyDto, { kind: typeof PROPOSAL_KIND.NEW_APPLICATION }>
type TextField = Exclude<keyof Intake, 'kind' | 'expectedUsers' | 'internalSoftware' | 'needsSso' | 'dataClass'>

type Issue = 'required' | 'invalidUrl' | 'invalidUsers' | 'selectClass' | 'validation'
type Issues = Partial<Record<string, Issue>>
function validUrl(value: string) {
  try {
    const url = new URL(value)
    return /^https:\/\//i.test(value) && url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

export function ManagerNewApplication({
  departmentId,
  onCancel,
  onPending,
  onCatalog,
  onSubmitted
}: {
  departmentId: string
  onCancel: () => void
  onPending: () => void
  onCatalog: () => void
  onSubmitted: () => void
}) {
  const { t } = useTranslation('requestFlow', { keyPrefix: 'departmentSoftware' })
  const { t: manager } = useTranslation('manager')
  const action = useSoftwareProposal(departmentId, onSubmitted)
  const [errors, setErrors] = useState<Issues>({})
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (action.blocked) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const read = (key: keyof Intake) => String(fields.get(key) ?? '').trim()
    const issues: Issues = {}
    for (const control of Array.from(form.elements)) {
      if (!(
        control instanceof HTMLInputElement ||
        control instanceof HTMLTextAreaElement ||
        control instanceof HTMLSelectElement
      ))
        continue
      const value = control.value.trim()
      if (control.required && !value) issues[control.name] = 'required'
      else if (control.type === 'url' && value && !validUrl(value)) issues[control.name] = 'invalidUrl'
      else if (!control.validity.valid)
        issues[control.name] = control.name === 'expectedUsers' ? 'invalidUsers' : 'validation'
    }
    const dataClass = Object.values(DATA_CLASS).find((value) => value === read('dataClass'))
    if (!dataClass) issues.dataClass = 'selectClass'
    setErrors(issues)
    const firstKey = Object.keys(issues)[0]
    if (!dataClass || firstKey) {
      const first = form.elements.namedItem(firstKey)
      if (first instanceof HTMLElement) first.focus()
      return
    }
    action.mutate({
      kind: PROPOSAL_KIND.NEW_APPLICATION,
      softwareName: read('softwareName'),
      vendorName: read('vendorName'),
      homepageUrl: read('homepageUrl'),
      purpose: read('purpose'),
      expectedUsers: Number(read('expectedUsers')),
      dataClass,
      needsSso: fields.has('needsSso'),
      internalSoftware: fields.has('internalSoftware'),
      alternativesConsidered: read('alternativesConsidered'),
      reason: read('reason'),
      ...(read('expectedPlanNote') ? { expectedPlanNote: read('expectedPlanNote') } : {}),
      ...(read('integrationNote') ? { integrationNote: read('integrationNote') } : {}),
      ...(read('referenceUrl') ? { referenceUrl: read('referenceUrl') } : {})
    })
  }
  function field(name: TextField | 'expectedUsers' | 'dataClass', control: React.ReactElement) {
    return (
      <div className='min-w-0'>
        <ManagerField label={t(name)} reserveError={false}>
          {control}
        </ManagerField>
        <p className='mt-1 min-h-5 text-xs text-danger' id={'issue-' + name} aria-live='polite'>
          {errors[name] === 'validation' ? manager('validation') : errors[name] ? t(errors[name]) : null}
        </p>
      </div>
    )
  }
  function props(name: TextField | 'expectedUsers' | 'dataClass') {
    return {
      name,
      className: managerInputClass,
      'aria-invalid': !!errors[name] || undefined,
      'aria-describedby': 'issue-' + name
    }
  }
  function textField(name: TextField, maxLength: number, required = true, rows?: number) {
    const attributes = { ...props(name), maxLength, required }
    return field(
      name,
      rows ? (
        <textarea {...attributes} rows={rows} />
      ) : (
        <input {...attributes} type={name === 'homepageUrl' || name === 'referenceUrl' ? 'url' : 'text'} />
      )
    )
  }
  return (
    <ManagerSection title={t('newProposal')} description={t('newHint')}>
      <ManagerFormErrors fields={action.fields}>
        <form
          noValidate
          onSubmit={submit}
          className='max-w-4xl space-y-6'
          onChange={(event) => {
            const input = event.target
            if (
              input instanceof HTMLInputElement ||
              input instanceof HTMLTextAreaElement ||
              input instanceof HTMLSelectElement
            ) {
              if (errors[input.name]) setErrors((previous) => ({ ...previous, [input.name]: undefined }))
            }
          }}
        >
          <fieldset disabled={action.blocked} className='grid min-w-0 gap-x-5 gap-y-2 sm:grid-cols-2'>
            <legend className='mb-4 font-semibold'>{t('product')}</legend>
            {textField('softwareName', 200)}
            {textField('vendorName', 200)}
            {textField('homepageUrl', 500)}
            {textField('referenceUrl', 500, false)}
            <label className='flex min-h-11 items-center gap-2 text-sm'>
              <input type='checkbox' name='internalSoftware' />
              {t('internalSoftware')}
            </label>
          </fieldset>
          <fieldset disabled={action.blocked} className='grid min-w-0 gap-x-5 gap-y-2 sm:grid-cols-2'>
            <legend className='mb-4 font-semibold'>{t('usage')}</legend>
            {field(
              'expectedUsers',
              <input
                {...props('expectedUsers')}
                required
                type='number'
                inputMode='numeric'
                min={1}
                max={10000}
                step={1}
                className={managerInputClass + ' max-w-44 text-right font-mono tabular-nums'}
              />
            )}
            {textField('expectedPlanNote', 500, false)}
            {textField('purpose', 2000, true, 3)}
            {textField('alternativesConsidered', 2000, true, 3)}
            <div className='sm:col-span-2'>{textField('reason', 500, true, 2)}</div>
          </fieldset>
          <fieldset disabled={action.blocked} className='grid min-w-0 gap-x-5 gap-y-2 sm:grid-cols-2'>
            <legend className='mb-4 font-semibold'>{t('security')}</legend>
            {field(
              'dataClass',
              <select {...props('dataClass')} required defaultValue=''>
                <option value='' disabled>
                  {t('selectClass')}
                </option>
                {Object.values(DATA_CLASS).map((value) => (
                  <option key={value} value={value}>
                    {t(value)}
                  </option>
                ))}
              </select>
            )}
            <label className='flex min-h-11 items-center gap-2 text-sm'>
              <input type='checkbox' name='needsSso' />
              {t('needsSso')}
            </label>
            <div className='sm:col-span-2'>{textField('integrationNote', 1000, false, 2)}</div>
          </fieldset>
          <ManagerActionState action={action} />
          {action.conflict === 'departmentSoftware.duplicate' && (
            <ManagerButton disabled={action.isPending} onClick={onPending}>
              {t('pendingProposals')}
            </ManagerButton>
          )}
          {action.conflict === 'departmentSoftware.inCatalog' && (
            <ManagerButton disabled={action.isPending} onClick={onCatalog}>
              {t('catalogProposal')}
            </ManagerButton>
          )}
          <div className='flex flex-wrap justify-end gap-3 border-t border-border/60 pt-4'>
            <ManagerButton disabled={action.isPending} onClick={onCancel}>
              {manager('cancel')}
            </ManagerButton>
            <ManagerButton primary type='submit' busy={action.isPending} disabled={action.blocked}>
              {action.retrySeconds ? manager('retryAfter', { seconds: action.retrySeconds }) : t('send')}
            </ManagerButton>
          </div>
        </form>
      </ManagerFormErrors>
    </ManagerSection>
  )
}
