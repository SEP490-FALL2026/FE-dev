import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAccessRequestWithdraw } from '~/shared/api/generated/operations/access-requests/access-request-withdraw'
import { getAccessRequestGetQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { getAccessRequestTimingsGetQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-timings-get'
import { getAccessRequestLineListQueryKey } from '~/shared/api/generated/operations/group-requests/access-request-line-list'
import { getMeAccessRequestListQueryKey } from '~/shared/api/generated/operations/me/me-access-request-list'
import { Dialog } from '../../../dashboard-ui'
import { EmployeeButton, EmployeeField, EmployeeInput } from '../../shared/components/employee-api-ui'
import { useEmployeeFeedback } from '../../shared/hooks/use-employee-feedback'

export function EmployeeRequestWithdrawal({ id }: { id: string }) {
  const { t } = useTranslation('employee')
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState('')
  const locked = useRef(false)
  const feedback = useEmployeeFeedback([
    getAccessRequestGetQueryKey(id),
    getAccessRequestTimingsGetQueryKey(id),
    getAccessRequestLineListQueryKey(id),
    getMeAccessRequestListQueryKey()
  ])
  const mutation = useAccessRequestWithdraw({
    mutation: {
      ...feedback,
      retry: false,
      onSuccess: async (response) => {
        await feedback.onSuccess(response)
        setConfirming(false)
        setReason('')
      },
      onSettled: () => {
        locked.current = false
      }
    }
  })
  return (
    <>
      <div className='flex justify-end'>
        <EmployeeButton disabled={feedback.blocked || mutation.isPending} onClick={() => setConfirming(true)}>
          {t('withdraw')}
        </EmployeeButton>
      </div>
      {confirming && (
        <Dialog
          presentation='sheet'
          title={t('withdrawConfirm')}
          hint={t('withdrawHint')}
          onClose={() => {
            if (!mutation.isPending) setConfirming(false)
          }}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (locked.current || mutation.isPending || feedback.blocked) return
              locked.current = true
              mutation.mutate({ id, data: reason.trim() ? { reason: reason.trim() } : {} })
            }}
          >
            <EmployeeField label={t('reason')}>
              <EmployeeInput
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={1000}
                disabled={mutation.isPending}
              />
            </EmployeeField>
            <div className='mt-5 flex justify-end gap-3'>
              <EmployeeButton type='button' disabled={mutation.isPending} onClick={() => setConfirming(false)}>
                {t('cancel')}
              </EmployeeButton>
              <EmployeeButton primary type='submit' busy={mutation.isPending} disabled={feedback.blocked}>
                {feedback.retrySeconds ? t('retryAfter', { seconds: feedback.retrySeconds }) : t('withdraw')}
              </EmployeeButton>
            </div>
          </form>
        </Dialog>
      )}
    </>
  )
}
