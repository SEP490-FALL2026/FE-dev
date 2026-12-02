import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { localizedErrorMessage, localizedSuccessMessage } from '~/shared/api/localized-messages'
import { getMeGetQueryOptions } from '~/shared/api/generated/operations/me/me-get'
import { getManagerError } from './manager-errors'
import { requestContractErrorKey } from '~/entities/request/request-contract-errors'
import { policyErrorKey } from '~/entities/policy/policy-errors'
import { invalidateRequestMutation } from '~/entities/request/request-query-invalidation'

/** Shared UX for generated write operations; each caller owns its affected query keys. */
export function useManagerAction<Result, Variables = void>(options: {
  mutationFn: (variables: Variables) => Promise<Result>
  invalidate: readonly QueryKey[]
  onSuccess?: (result: Result) => void
  successMessage?: (result: Result) => string
  successTone?: (result: Result) => 'success' | 'warning'
  validateSuccess?: (result: Result) => boolean
  /** Runs after the shared error handling, e.g. to reload a policy checklist that changed version. */
  onError?: (error: unknown) => void
  /** Expected business confirmation: caller owns the dialog and keeps the original payload. */
  handleExpectedError?: (error: unknown) => boolean
}) {
  const client = useQueryClient()
  const { t: translate } = useTranslation('manager')
  const { t: flow } = useTranslation('requestFlow')
  const { t: policy } = useTranslation('policy')
  const [retrySeconds, setRetrySeconds] = useState(0)
  const [uncertain, setUncertain] = useState(false)
  const [fields, setFields] = useState<string[]>([])
  const active = useRef(true)
  const locked = useRef(false)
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
  const refresh = () => invalidateRequestMutation(client, options.invalidate)
  const action = useMutation({
    mutationFn: options.mutationFn,
    retry: false,
    onSuccess: async (result) => {
      setFields([])
      await refresh()
      if (options.validateSuccess && !options.validateSuccess(result)) {
        setUncertain(true)
        toast.error(flow('ticket.unknown'), { id: 'manager-write' })
        return
      }
      const warning = options.successTone?.(result) === 'warning'
      const message =
        (warning ? options.successMessage?.(result) : undefined) ??
        localizedSuccessMessage(result) ??
        options.successMessage?.(result) ??
        translate('saved')
      if (warning) toast.warning(message, { id: 'manager-write' })
      else toast.success(message, { id: 'manager-write' })
      if (active.current) options.onSuccess?.(result)
    },
    onError: async (error) => {
      if (options.handleExpectedError?.(error)) return
      const failure = getManagerError(error, true)
      setFields(failure.fields)
      if (failure.key === 'unknownOutcome') setUncertain(true)
      if (failure.key === 'rateLimit') setRetrySeconds(failure.retrySeconds)
      else await refresh()
      if (failure.key === 'forbidden')
        await client
          .fetchQuery({ ...getMeGetQueryOptions(), staleTime: 0, retry: false, networkMode: 'always' })
          .catch(() => undefined)
      const contractKey = requestContractErrorKey(error)
      const policyKey = policyErrorKey(error)
      const message = policyKey
        ? policy(policyKey)
        : contractKey
          ? flow(contractKey)
          : translate(`errors.${failure.key}`)
      toast.error((failure.key === 'unknownOutcome' ? undefined : localizedErrorMessage(error)) ?? message, {
        id: 'manager-write'
      })
      if (active.current) options.onError?.(error)
    }
  })
  const mutate: typeof action.mutate = (variables, callbacks) => {
    if (locked.current || uncertain || retrySeconds > 0) return
    locked.current = true
    action.mutate(variables, {
      ...callbacks,
      onSettled: (...args) => {
        locked.current = false
        callbacks?.onSettled?.(...args)
      }
    })
  }
  return {
    ...action,
    mutate,
    fields,
    retrySeconds,
    uncertain,
    blocked: action.isPending || uncertain || retrySeconds > 0
  }
}
