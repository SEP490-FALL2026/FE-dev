import { useEffect, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getMeGetQueryKey } from '~/shared/api/generated/operations/me/me-get'
import { getItError } from '../../shared/hooks/it-errors'
import { ItQueryState } from '../../shared/components/it-query-state'

export function StockQueryFeedback({
  query,
  monthValidation = false,
  children
}: {
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }
  monthValidation?: boolean
  children: ReactNode
}) {
  const { t: translate } = useTranslation('itStock')
  const { t: translateIt } = useTranslation('itAdmin')
  const client = useQueryClient()
  const { key } = getItError(query.error)
  const forbidden = query.isError && key === 'forbidden'
  useEffect(() => {
    if (forbidden) void client.invalidateQueries({ queryKey: getMeGetQueryKey() })
  }, [client, forbidden])
  if (forbidden || (query.isError && monthValidation && key === 'validation')) {
    return (
      <p role='alert' className='rounded-lg border border-border bg-surface p-6 text-sm'>
        {forbidden ? translateIt('errors.forbidden') : translate('reviewInvalid')}
      </p>
    )
  }
  return <ItQueryState query={query}>{children}</ItQueryState>
}
