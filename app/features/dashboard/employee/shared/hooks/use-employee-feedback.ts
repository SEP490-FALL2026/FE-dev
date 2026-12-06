import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { localizedErrorMessage, localizedSuccessMessage } from '~/shared/api/localized-messages'
import { getMeGetQueryOptions } from '~/shared/api/generated/operations/me/me-get'
import { getEmployeeError } from './employee-errors'
import { requestContractErrorKey } from '~/entities/request/request-contract-errors'
import { invalidateRequestMutation } from '~/entities/request/request-query-invalidation'
import type { FormIssue } from '~/shared/lib/form-validation'

/** Mutation feedback only; each slice owns its generated operations and invalidation scope. */
export function useEmployeeFeedback(queryKeys: readonly QueryKey[]) {
  const queryClient = useQueryClient()
  const { t: translate } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const [retrySeconds, setRetrySeconds] = useState(0)
  const [unknownOutcome, setUnknownOutcome] = useState(false)
  const [issues, setIssues] = useState<FormIssue[]>([])
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  useEffect(() => {
    if (!retrySeconds) return
    const timer = window.setTimeout(() => setRetrySeconds(retrySeconds - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [retrySeconds])
  const invalidate = () => invalidateRequestMutation(queryClient, queryKeys)
  const handleError = async (error: unknown, writing: boolean) => {
    const failure = getEmployeeError(error)
    const key = !writing && failure.key === 'unknownOutcome' ? 'unavailable' : failure.key
    setIssues(failure.issues)
    if (key === 'unknownOutcome') setUnknownOutcome(true)
    if (key === 'rateLimit') setRetrySeconds(failure.retryAfter)
    else if (writing) await invalidate()
    if (failure.status === 403)
      await queryClient
        .fetchQuery({ ...getMeGetQueryOptions(), staleTime: 0, retry: false, networkMode: 'always' })
        .catch(() => undefined)
    const contractKey = requestContractErrorKey(error)
    toast.error(
      (key === 'unknownOutcome' ? undefined : localizedErrorMessage(error)) ??
        (contractKey ? flow(contractKey) : translate(`errors.${key}`)),
      {
        id: 'employee-write'
      }
    )
  }
  return {
    isActive: () => active.current,
    markUnknownOutcome: () => {
      setUnknownOutcome(true)
      void invalidate()
      toast.error(translate('errors.unknownOutcome'), { id: 'employee-write' })
    },
    issues,
    invalidFields: issues.map((issue) => issue.path),
    retrySeconds,
    unknownOutcome,
    blocked: retrySeconds > 0 || unknownOutcome,
    onReadError: (error: unknown) => handleError(error, false),
    onSuccess: async (result?: unknown) => {
      setIssues([])
      await invalidate()
      toast.success(localizedSuccessMessage(result) ?? translate('saved'), { id: 'employee-write' })
    },
    onError: (error: unknown) => handleError(error, true)
  }
}
