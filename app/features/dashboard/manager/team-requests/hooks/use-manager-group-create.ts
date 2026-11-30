import { useRef, useState } from 'react'
import type { GroupBodyDto } from '~/shared/api/generated/model/group-requests/groupBodyDto'
import { groupRequestSubmit } from '~/shared/api/generated/operations/group-requests/group-request-submit'
import { getSpendQueueListQueryKey } from '~/shared/api/generated/operations/spend-submission/spend-queue-list'
import { useManagerAction } from '../../shared/hooks/use-manager-action'

export function useManagerGroupCreate(onComplete: () => void) {
  const confirmed = useRef(new Map<string, string>())
  const [created, setCreated] = useState<{ planId: string; id: string }[]>([])
  const action = useManagerAction({
    mutationFn: async (bodies: readonly GroupBodyDto[]) => {
      if (bodies.length !== 1) throw new Error('Group requests accept one plan')
      for (const body of bodies) {
        if (confirmed.current.has(body.planId)) continue
        const result = await groupRequestSubmit(body)
        const id = result.data?.request.id
        if (!id) return false
        confirmed.current.set(body.planId, id)
        setCreated((previous) => [...previous, { planId: body.planId, id }])
      }
      return true
    },
    invalidate: [getSpendQueueListQueryKey()],
    validateSuccess: (complete) => complete,
    onSuccess: onComplete
  })
  return {
    action,
    created,
    clear: () => {
      confirmed.current.clear()
      setCreated([])
    }
  }
}
