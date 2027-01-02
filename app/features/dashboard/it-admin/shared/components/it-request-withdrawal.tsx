import { useRef, useState } from 'react'
import axios from 'axios'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useAccessRequestWithdraw } from '~/shared/api/generated/operations/access-requests/access-request-withdraw'
import {
  getAccessRequestGetQueryKey,
  getAccessRequestGetQueryOptions
} from '~/shared/api/generated/operations/access-requests/access-request-get'
import { getAccessRequestEventListQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-event-list'
import { getMeAccessRequestListQueryKey } from '~/shared/api/generated/operations/me/me-access-request-list'
import { useAdminRetryDelay } from '~/shared/lib/use-retry-delay'
import { useItMutationFeedback } from '../hooks/use-it-mutation-feedback'
import { ItFormDialog, itButtonClass } from './it-form'
import { requestContractErrorKey } from '~/entities/request/request-contract-errors'

/** Only mounted for the owner of a returned request; the server rechecks withdrawal eligibility. */
export function ItRequestWithdrawal({ id, onWithdrawn }: { id: string; onWithdrawn: () => void }) {
  const { t: translate } = useTranslation('requestFlow')
  const { t: employee } = useTranslation('employee')
  const [confirming, setConfirming] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const lock = useRef(false)
  const client = useQueryClient()
  const retrySeconds = useAdminRetryDelay()
  const feedback = useItMutationFeedback([
    getAccessRequestGetQueryKey(id),
    getAccessRequestEventListQueryKey(id),
    getMeAccessRequestListQueryKey()
  ])
  const mutation = useAccessRequestWithdraw({
    mutation: {
      retry: false,
      onSuccess: async (response) => {
        let confirmed = response.data?.request.state === 'WITHDRAWN'
        if (!confirmed) {
          const current = await client
            .fetchQuery({ ...getAccessRequestGetQueryOptions(id), staleTime: 0, retry: false })
            .catch(() => undefined)
          confirmed = !!current?.data && 'request' in current.data && current.data.request.state === 'WITHDRAWN'
        }
        if (!confirmed) {
          setUncertain(true)
          toast.error(translate('outcomeUnknown'), { id: 'it-request-withdrawal' })
          return
        }
        await feedback.onSuccess(response)
        onWithdrawn()
      },
      onError: async (error) => {
        if (requestContractErrorKey(error) === 'withdrawalAfterDecision') {
          await client.invalidateQueries({ queryKey: getAccessRequestGetQueryKey(id) })
          await client.invalidateQueries({ queryKey: getMeAccessRequestListQueryKey() })
          setConfirming(false)
          toast.error(translate('withdrawalAfterDecision'), { id: 'it-request-withdrawal' })
          return
        }
        if (axios.isAxiosError(error) && (!error.response || error.response.status >= 500)) setUncertain(true)
        await feedback.onError(error)
      },
      onSettled: () => {
        lock.current = false
      }
    }
  })
  return (
    <>
      <button type='button' className={itButtonClass} onClick={() => setConfirming(true)}>
        {translate('planSwitch.withdrawAndNew')}
      </button>
      {confirming && (
        <ItFormDialog
          title={employee('withdrawConfirm')}
          onClose={() => setConfirming(false)}
          pending={mutation.isPending}
          submitDisabled={uncertain || retrySeconds > 0}
          submitLabel={translate('planSwitch.withdrawAndNew')}
          onSubmit={(event) => {
            event.preventDefault()
            if (lock.current || uncertain || retrySeconds > 0) return
            lock.current = true
            mutation.mutate({ id, data: {} })
          }}
        >
          <p className='text-sm text-muted-foreground'>{translate('planSwitch.withdrawHint')}</p>
          {uncertain && (
            <div role='status' className='space-y-2 text-sm'>
              <p>{translate('outcomeUnknown')}</p>
              <button type='button' className={itButtonClass} onClick={() => window.location.reload()}>
                {translate('reload')}
              </button>
            </div>
          )}
          {retrySeconds > 0 && <p role='status'>{translate('retryAfter', { seconds: retrySeconds })}</p>}
        </ItFormDialog>
      )}
    </>
  )
}
