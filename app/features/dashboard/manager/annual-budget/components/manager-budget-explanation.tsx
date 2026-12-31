import { useState } from 'react'
import { getBudgetAttachmentMineListQueryKey } from '~/shared/api/generated/operations/budgets/budget-attachment-mine-list'
import { BUDGET_ATTACHMENT_TARGET } from '../enums/attachment-status'
import { useBudgetAttachments } from '../hooks/use-budget-attachments'
import { ManagerBudgetAttachments } from './manager-budget-attachments'
import { ManagerBudgetTemplate } from './manager-budget-template'
import { ManagerWorkbookError } from './manager-budget-check'
import { useTranslation } from 'react-i18next'
import type { ExplainLineBodyDto } from '~/shared/api/generated/model/budget-review-periods/explainLineBodyDto'
import type { ReviewPeriodDetailResponseDtoDataItemsItem } from '~/shared/api/generated/model/budget-review-periods/reviewPeriodDetailResponseDtoDataItemsItem'
import { budgetReviewLineExplain } from '~/shared/api/generated/operations/budget-review-periods/budget-review-line-explain'
import { getBudgetReviewPeriodGetQueryKey } from '~/shared/api/generated/operations/budget-review-periods/budget-review-period-get'
import { getBudgetReviewPeriodListQueryKey } from '~/shared/api/generated/operations/budget-review-periods/budget-review-period-list'
import { Dialog } from '../../../dashboard-ui'
import { useManagerAction } from '../../shared/hooks/use-manager-action'
import {
  ManagerActionState,
  ManagerButton,
  ManagerField,
  ManagerFormErrors,
  managerInputClass
} from '../../shared/components/manager-api-ui'
import { ManagerFormSelect, enumOptions } from '../../shared/components/manager-select'
import { EXPLANATION_PERSISTENCE } from '../enums/explanation-persistence'
import { budgetAmountPattern } from '../budget-limits'
import { ManagerBudgetAmountInput } from './manager-budget-amount-input'
import { isValidMoneyAmount } from '~/shared/lib/money'

export function ManagerBudgetExplanation({
  periodId,
  costCenterId,
  line,
  disabled,
  onClose
}: {
  periodId: string
  costCenterId: string
  line: ReviewPeriodDetailResponseDtoDataItemsItem
  disabled: boolean
  onClose: () => void
}) {
  const { t: translate } = useTranslation('manager')
  const previous = line.explanation
  const [rawAmount, setRawAmount] = useState(previous?.knownNeedsToYearEnd.amount?.amount ?? '')
  const needsWorkbook = isValidMoneyAmount(rawAmount, 1)
  const files = useBudgetAttachments(BUDGET_ATTACHMENT_TARGET.REVIEW_EXPLANATION, needsWorkbook)
  const action = useManagerAction({
    mutationFn: (body: ExplainLineBodyDto) => budgetReviewLineExplain(periodId, costCenterId, body),
    invalidate: [
      getBudgetReviewPeriodGetQueryKey(periodId),
      getBudgetReviewPeriodListQueryKey(),
      getBudgetAttachmentMineListQueryKey()
    ],
    onSuccess: onClose
  })
  return (
    <Dialog
      presentation='drawer'
      title={translate('budgetWorkspace.explanation')}
      onClose={() => {
        if (!action.isPending && !files.busy) onClose()
      }}
    >
      <p className='text-sm text-muted-foreground'>{translate('budgetWorkspace.explanationHint')}</p>
      <ManagerFormErrors fields={action.fields}>
        <form
          className='space-y-5'
          onSubmit={(event) => {
            event.preventDefault()
            if (!event.currentTarget.reportValidity()) return
            if (disabled || action.blocked || line.costCenter?.id !== costCenterId) return
            const form = new FormData(event.currentTarget)
            const persistence = Object.values(EXPLANATION_PERSISTENCE).find(
              (value) => value === form.get('persistence')
            )
            if (!persistence) return
            const cause = String(form.get('cause') ?? '').trim()
            const nextAction = String(form.get('action') ?? '').trim()
            const note = String(form.get('knownNeedsToYearEnd.note') ?? '').trim()
            const amount = String(form.get('knownNeedsToYearEnd.amount.amount') ?? '')
            if (!cause || !nextAction || !note) return
            if (!new RegExp(`^${budgetAmountPattern}$`).test(amount) || !isValidMoneyAmount(amount)) return
            if (files.blocked || amount !== rawAmount || (needsWorkbook && !files.formAttachmentId)) return
            action.mutate({
              ...(needsWorkbook ? { needsFormAttachmentId: files.formAttachmentId } : {}),
              evidenceAttachmentIds: files.selected.filter((id) => id !== files.formAttachmentId),
              cause,
              persistence,
              action: nextAction,
              knownNeedsToYearEnd: {
                amount: { amount },
                note
              }
            })
          }}
        >
          <fieldset disabled={disabled || action.blocked} className='grid min-w-0 items-start gap-4 sm:grid-cols-2'>
            <div className='sm:col-span-2'>
              <ManagerField label={translate('budgetWorkspace.cause')}>
                <textarea
                  className={managerInputClass}
                  name='cause'
                  placeholder={translate('ui.placeholders.cause')}
                  required
                  maxLength={2000}
                  rows={3}
                  defaultValue={previous?.cause}
                />
              </ManagerField>
            </div>
            <ManagerField label={translate('budgetWorkspace.persistenceLabel')}>
              <ManagerFormSelect
                name='persistence'
                required
                placeholder={translate('ui.placeholders.persistence')}
                defaultValue={previous?.persistence ?? EXPLANATION_PERSISTENCE.ONE_OFF}
                options={enumOptions(Object.values(EXPLANATION_PERSISTENCE), (value) =>
                  translate(`budgetWorkspace.persistence.${value}`)
                )}
              />
            </ManagerField>
            <ManagerField label={translate('budgetWorkspace.knownAmount')}>
              <ManagerBudgetAmountInput
                name='knownNeedsToYearEnd.amount.amount'
                disabled={files.busy}
                placeholder={translate('ui.placeholders.knownAmount')}
                required
                defaultValue={previous?.knownNeedsToYearEnd.amount?.amount ?? ''}
                onAmountChange={(nextAmount) => {
                  if ((!nextAmount || nextAmount === '0') && files.formAttachmentId) {
                    files.setSelected((selected) => selected.filter((id) => id !== files.formAttachmentId))
                  }
                  setRawAmount(nextAmount)
                }}
              />
            </ManagerField>
            <div className='sm:col-span-2'>
              <ManagerField label={translate('budgetWorkspace.action')}>
                <textarea
                  className={managerInputClass}
                  name='action'
                  placeholder={translate('ui.placeholders.action')}
                  required
                  maxLength={2000}
                  rows={3}
                  defaultValue={previous?.action}
                />
              </ManagerField>
            </div>
            <div className='sm:col-span-2'>
              <ManagerField label={translate('budgetWorkspace.knownNote')}>
                <textarea
                  className={managerInputClass}
                  name='knownNeedsToYearEnd.note'
                  placeholder={translate('ui.placeholders.knownNote')}
                  required
                  maxLength={1000}
                  rows={3}
                  defaultValue={previous?.knownNeedsToYearEnd.note}
                />
              </ManagerField>
            </div>
            <div className='min-w-0 space-y-3 sm:col-span-2'>
              {(line.needsForm || line.evidence.length > 0) && (
                <p className='text-sm text-warning-ink'>{translate('budgetForm.replaceFiles')}</p>
              )}
              {needsWorkbook && <ManagerBudgetTemplate />}
              <ManagerBudgetAttachments
                files={files}
                disabled={disabled || action.blocked}
                invalid={action.fields.some((field) =>
                  ['needsFormAttachmentId', 'evidenceAttachmentIds', 'attachmentIds'].includes(field)
                )}
              />
              {action.variables?.needsFormAttachmentId === files.formAttachmentId &&
                action.variables?.knownNeedsToYearEnd.amount.amount === rawAmount && (
                  <ManagerWorkbookError error={action.error} />
                )}
            </div>
          </fieldset>
          <ManagerActionState action={action} />
          <div className='flex justify-end gap-3 border-t border-border/60 pt-4'>
            <ManagerButton disabled={action.isPending || files.busy} onClick={onClose}>
              {translate('cancel')}
            </ManagerButton>
            <ManagerButton
              primary
              type='submit'
              disabled={disabled || action.blocked || files.blocked}
              busy={action.isPending}
            >
              {action.retrySeconds ? translate('retryAfter', { seconds: action.retrySeconds }) : translate('save')}
            </ManagerButton>
          </div>
        </form>
      </ManagerFormErrors>
    </Dialog>
  )
}
