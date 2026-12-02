import { useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getOperatingParameterHistoryQueryKey,
  getOperatingParameterListQueryKey,
  useOperatingParameterSet
} from '~/shared/api/generated/operations/operating-parameters'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { FinanceField, financeInputClass } from '../../shared/components/finance-ui'
import { useFinanceFeedback } from '../../shared/hooks/use-finance-feedback'
import { useFinanceRetry } from '../../shared/hooks/use-finance-retry'
import { intRange, isValidParameterValue, parameterText, type BudgetParameter } from '../budget-parameters'
import { ParameterHistory } from './parameter-history'

export function ParameterEditDialog({ parameter, onClose }: { parameter: BudgetParameter; onClose: () => void }) {
  const { t: translate } = useTranslation('financeReview')
  const { t: translateFinance } = useTranslation('finance')
  const retrySeconds = useFinanceRetry()
  const range = intRange(parameter)
  const [value, setValue] = useState(String(parameter.value))
  const [reason, setReason] = useState('')
  const reasonHintId = useId()
  const lock = useRef(false)
  const feedback = useFinanceFeedback(
    [getOperatingParameterListQueryKey(), getOperatingParameterHistoryQueryKey(parameter.key)],
    onClose
  )
  const set = useOperatingParameterSet({
    mutation: {
      ...feedback,
      retry: false,
      onSettled: () => {
        lock.current = false
      }
    }
  })

  const valid =
    range !== null &&
    isValidParameterValue(value, range) &&
    value !== String(parameter.value) &&
    reason.trim().length >= 1 &&
    reason.trim().length <= 500

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!valid || set.isPending || lock.current || retrySeconds > 0) return
    lock.current = true
    set.mutate({ key: parameter.key, data: { value: Number(value), reason: reason.trim() } })
  }

  return (
    <AdminFormDialog
      title={translate('parameters.editTitle', { label: parameterText(translate, parameter, 'label') })}
      pending={set.isPending}
      submitLabel={
        retrySeconds ? translateFinance('retryAfter', { seconds: retrySeconds }) : translate('parameters.save')
      }
      submitDisabled={!valid || retrySeconds > 0}
      onClose={onClose}
      onSubmit={submit}
    >
      <p className='text-sm text-muted-foreground'>{parameterText(translate, parameter, 'description')}</p>
      <FinanceField
        label={`${translate('parameters.value')} (${parameter.unitLabel})`}
        required
        hint={range ? translate('parameters.range', range) : undefined}
        error={
          range && value && !isValidParameterValue(value, range) ? translate('parameters.rangeInvalid', range) : null
        }
      >
        <input
          type='text'
          inputMode='numeric'
          placeholder={range ? translate('ui.parameterPlaceholder', range) : undefined}
          className={`${financeInputClass} font-mono tabular-nums`}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </FinanceField>
      <FinanceField label={translate('parameters.reason')} required>
        <textarea
          className={financeInputClass}
          rows={3}
          maxLength={500}
          required
          disabled={set.isPending}
          aria-describedby={reasonHintId}
          aria-invalid={reason.length > 0 && !reason.trim() ? true : undefined}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <span id={reasonHintId} className='block min-h-5 text-xs font-normal text-muted-foreground'>
          {translate('parameters.reasonHint')}
        </span>
      </FinanceField>
      <ParameterHistory parameterKey={parameter.key} />
    </AdminFormDialog>
  )
}
