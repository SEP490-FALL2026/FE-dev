import { useTranslation } from 'react-i18next'
import { budgetAdjustmentRequestCreate } from '~/shared/api/generated/operations/budget-adjustment-requests/budget-adjustment-request-create'
import { getBudgetAdjustmentRequestListQueryKey } from '~/shared/api/generated/operations/budget-adjustment-requests/budget-adjustment-request-list'
import { getBudgetMineQueryKey } from '~/shared/api/generated/operations/budgets/budget-mine'
import { isValidMoneyAmount } from '~/shared/lib/money'
import type { CreateAdjustmentRequestBodyDto } from '~/shared/api/generated/model/budget-adjustment-requests'
import { isResourceId } from '../../shared/manager-identifiers'
import { Dialog } from '../../../dashboard-ui'
import { useManagerAction } from '../../shared/hooks/use-manager-action'
import {
  ManagerActionState,
  ManagerButton,
  ManagerField,
  ManagerFormErrors,
  managerInputClass
} from '../../shared/components/manager-api-ui'
import { ADJUSTMENT_DIRECTION, ADJUSTMENT_REQUEST_STATE } from '../enums/adjustment-request'
import { ManagerBudgetAmountInput } from './manager-budget-amount-input'

export function ManagerBudgetRequestForm({
  year,
  costCenterId,
  direction,
  disabled,
  onClose
}: {
  year: number
  costCenterId: string
  direction: CreateAdjustmentRequestBodyDto['direction']
  disabled: boolean
  onClose: () => void
}) {
  const { t: translate } = useTranslation('manager')
  const giving = direction === ADJUSTMENT_DIRECTION.GIVE
  const action = useManagerAction({
    mutationFn: ({
      amount,
      reason,
      counterpartCostCenterId
    }: Pick<CreateAdjustmentRequestBodyDto, 'reason' | 'counterpartCostCenterId'> & { amount: string }) =>
      budgetAdjustmentRequestCreate({
        year,
        costCenterId,
        direction,
        ...(giving ? { counterpartCostCenterId } : {}),
        amount: { amount },
        reason
      }),
    invalidate: [getBudgetAdjustmentRequestListQueryKey(), getBudgetMineQueryKey()],
    validateSuccess: (response) =>
      !!response.data?.id &&
      response.data.year === year &&
      response.data.costCenter.id === costCenterId &&
      response.data.direction === direction &&
      response.data.state === ADJUSTMENT_REQUEST_STATE.SUBMITTED,
    onSuccess: onClose
  })
  return (
    <Dialog
      presentation='sheet'
      title={translate(giving ? 'budgetReviewV2.giveTitle' : 'budgetReviewV2.askTitle')}
      hint={translate(giving ? 'budgetReviewV2.giveHint' : 'budgetReviewV2.askHint')}
      onClose={() => {
        if (!action.isPending) onClose()
      }}
    >
      <ManagerFormErrors fields={action.fields}>
        <form
          className='space-y-4'
          onSubmit={(event) => {
            event.preventDefault()
            if (disabled || action.blocked) return
            const fields = new FormData(event.currentTarget)
            const amount = String(fields.get('amount') ?? '')
            const reason = String(fields.get('reason') ?? '').trim()
            const counterpartCostCenterId = String(fields.get('counterpartCostCenterId') ?? '').trim()
            if (!isValidMoneyAmount(amount) || /^0+$/.test(amount)) {
              const input = event.currentTarget.querySelector<HTMLInputElement>('input[inputmode="numeric"]')
              input?.setCustomValidity(translate('budgetReviewV2.amountPositive'))
              input?.reportValidity()
              return
            }
            if (
              giving &&
              (!isResourceId(counterpartCostCenterId) ||
                counterpartCostCenterId.toLowerCase() === costCenterId.toLowerCase())
            ) {
              const recipient = event.currentTarget.elements.namedItem('counterpartCostCenterId')
              if (recipient instanceof HTMLInputElement) {
                recipient.setCustomValidity(translate('budgetReviewV2.recipientInvalid'))
                recipient.reportValidity()
              }
              return
            }
            if (reason) action.mutate({ amount, reason, ...(giving ? { counterpartCostCenterId } : {}) })
          }}
        >
          <fieldset disabled={disabled || action.blocked} className='min-w-0 space-y-4'>
            {giving && (
              <div className='space-y-1'>
                <ManagerField label={translate('budgetReviewV2.recipient')}>
                  <input
                    name='counterpartCostCenterId'
                    type='text'
                    required
                    maxLength={36}
                    autoComplete='off'
                    spellCheck={false}
                    aria-describedby='budget-recipient-hint'
                    aria-invalid={action.fields.includes('counterpartCostCenterId') || undefined}
                    placeholder={translate('budgetReviewV2.recipientPlaceholder')}
                    className={managerInputClass}
                    onInput={(event) => event.currentTarget.setCustomValidity('')}
                  />
                </ManagerField>
                <p id='budget-recipient-hint' className='text-xs text-muted-foreground'>
                  {translate('budgetReviewV2.recipientHint')}
                </p>
              </div>
            )}
            <ManagerField label={translate('amount')}>
              <ManagerBudgetAmountInput
                name='amount'
                required
                onInput={(event) => event.currentTarget.setCustomValidity('')}
              />
            </ManagerField>
            <ManagerField label={translate('reason')}>
              <textarea
                name='reason'
                required
                maxLength={1000}
                rows={4}
                placeholder={translate('budgetReviewV2.reasonPlaceholder')}
                className={managerInputClass}
              />
            </ManagerField>
          </fieldset>
          <p className='text-sm text-muted-foreground'>{translate('budgetReviewV2.notEffective')}</p>
          <ManagerActionState action={action} />
          <div className='flex flex-wrap justify-end gap-3'>
            <ManagerButton disabled={action.isPending} onClick={onClose}>
              {translate('cancel')}
            </ManagerButton>
            <ManagerButton primary type='submit' busy={action.isPending} disabled={disabled || action.blocked}>
              {action.retrySeconds
                ? translate('retryAfter', { seconds: action.retrySeconds })
                : translate('budgetReviewV2.send')}
            </ManagerButton>
          </div>
        </form>
      </ManagerFormErrors>
    </Dialog>
  )
}
