import { useTranslation } from 'react-i18next'
import { budgetAdjustmentRequestCreate } from '~/shared/api/generated/operations/budget-adjustment-requests/budget-adjustment-request-create'
import { getBudgetAdjustmentRequestListQueryKey } from '~/shared/api/generated/operations/budget-adjustment-requests/budget-adjustment-request-list'
import { getBudgetMineQueryKey } from '~/shared/api/generated/operations/budgets/budget-mine'
import { isValidMoneyAmount } from '~/shared/lib/money'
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

export function ManagerAskBudgetForm({
  year,
  costCenterId,
  disabled,
  onClose
}: {
  year: number
  costCenterId: string
  disabled: boolean
  onClose: () => void
}) {
  const { t: translate } = useTranslation('manager')
  const action = useManagerAction({
    mutationFn: ({ amount, reason }: { amount: string; reason: string }) =>
      budgetAdjustmentRequestCreate({
        year,
        costCenterId,
        direction: ADJUSTMENT_DIRECTION.ASK,
        amount: { amount },
        reason
      }),
    invalidate: [getBudgetAdjustmentRequestListQueryKey(), getBudgetMineQueryKey()],
    validateSuccess: (response) =>
      !!response.data?.id &&
      response.data.year === year &&
      response.data.costCenter.id === costCenterId &&
      response.data.state === ADJUSTMENT_REQUEST_STATE.SUBMITTED,
    onSuccess: onClose
  })
  return (
    <Dialog
      presentation='sheet'
      title={translate('budgetReviewV2.askTitle')}
      hint={translate('budgetReviewV2.askHint')}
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
            if (!isValidMoneyAmount(amount) || /^0+$/.test(amount)) {
              const input = event.currentTarget.querySelector<HTMLInputElement>('input[type="text"]')
              input?.setCustomValidity(translate('budgetReviewV2.amountPositive'))
              input?.reportValidity()
              return
            }
            if (reason) action.mutate({ amount, reason })
          }}
        >
          <fieldset disabled={disabled || action.blocked} className='min-w-0 space-y-4'>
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
