import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { spendReserveConfirm } from '~/shared/api/generated/operations/spend-submission/spend-reserve-confirm'
import { getSpendQueueListQueryKey } from '~/shared/api/generated/operations/spend-submission/spend-queue-list'
import { getAccessRequestGetQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { getDepartmentAccessRequestListQueryKey } from '~/shared/api/generated/operations/access-requests/department-access-request-list'
import { getAccessRequestEventListQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-event-list'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import type { ReserveConfirmationBodyDto } from '~/shared/api/generated/model/spend-submission/reserveConfirmationBodyDto'
import type { QueueResponseDtoDataItemsItem } from '~/shared/api/generated/model/spend-submission/queueResponseDtoDataItemsItem'
import { RequestReserveAmounts } from '~/entities/request/components/request-reserve-amounts'
import { POLICY_STEP } from '~/entities/policy/policy-steps'
import { usePolicyChecklist } from '~/entities/policy/hooks/use-policy-checklist'
import { PolicyChecklist } from '~/entities/policy/components/policy-checklist'
import { isPolicyVersionChanged } from '~/entities/policy/policy-errors'
import { RESERVE_CONFIRMATION_ERROR } from '../enums/reserve-confirmation-error'
import { Dialog } from '../../../dashboard-ui'
import { useManagerAction } from '../../shared/hooks/use-manager-action'
import {
  ManagerButton,
  ManagerField,
  ManagerFormErrors,
  managerInputClass
} from '../../shared/components/manager-api-ui'

export function ManagerReserveConfirmation({
  id,
  amounts,
  onClose
}: {
  id: string
  amounts?: Pick<QueueResponseDtoDataItemsItem, 'reserveDraw' | 'reserveDrawCap'>
  onClose: () => void
}) {
  const { t: flow } = useTranslation('requestFlow')
  const { t: translate } = useTranslation('manager')
  const me = useMeGet()
  const checklist = usePolicyChecklist(POLICY_STEP.RESERVE_CONFIRMATION)
  const action = useManagerAction({
    mutationFn: (body: ReserveConfirmationBodyDto) => spendReserveConfirm(id, body),
    invalidate: [
      getSpendQueueListQueryKey(),
      getAccessRequestGetQueryKey(id),
      getDepartmentAccessRequestListQueryKey(me.data?.data?.managerScope?.departmentId ?? ''),
      getAccessRequestEventListQueryKey(id)
    ],
    onSuccess: onClose,
    onError: (error) => {
      const code = axios.isAxiosError<{ error?: { code?: string } }>(error)
        ? error.response?.data.error?.code
        : undefined
      if (code === RESERVE_CONFIRMATION_ERROR.REPLY_NOTE_REQUIRED || code === RESERVE_CONFIRMATION_ERROR.NOT_PENDING) {
        // The shared action has refreshed the queue; this confirmation is no longer valid.
        onClose()
        return
      }
      if (isPolicyVersionChanged(error)) checklist.reload()
    }
  })
  /** Step 1.6 has no other decision: a No answer means the reserve cannot be used. */
  const canConfirm = !!checklist.body && !checklist.hasNo
  return (
    <Dialog
      presentation='sheet'
      title={flow('confirmReserve')}
      onClose={() => {
        if (!action.isPending) onClose()
      }}
    >
      <ManagerFormErrors fields={action.fields}>
        <form
          className='space-y-4'
          onSubmit={(event) => {
            event.preventDefault()
            const reason = String(new FormData(event.currentTarget).get('reason')).trim()
            if (!action.blocked && canConfirm && checklist.body && reason)
              action.mutate({ reason, checklist: checklist.body })
          }}
        >
          <RequestReserveAmounts amounts={amounts} />
          <PolicyChecklist checklist={checklist} disabled={action.blocked} blockingNo />
          <ManagerField label={flow('reserveReason')}>
            <textarea
              className={managerInputClass}
              name='reason'
              placeholder={translate('ui.placeholders.reserveReason')}
              required
              maxLength={500}
              rows={3}
              disabled={action.blocked}
            />
          </ManagerField>
          <div className='flex justify-end gap-3'>
            <ManagerButton disabled={action.isPending} onClick={onClose}>
              {flow('cancel')}
            </ManagerButton>
            <ManagerButton primary type='submit' busy={action.isPending} disabled={action.blocked || !canConfirm}>
              {flow('confirmReserve')}
            </ManagerButton>
          </div>
        </form>
      </ManagerFormErrors>
    </Dialog>
  )
}
