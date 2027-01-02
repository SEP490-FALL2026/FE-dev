import { useQueries } from '@tanstack/react-query'
import { Check, Layers } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { RequestProcessingProgress } from '~/entities/request/components/request-processing-progress'
import { requestProcessingSteps } from '~/entities/request/request-processing-progress'
import type { AccessRequestResponseDtoDataRequest } from '~/shared/api/generated/model/access-requests'
import type { TicketResponseDtoDataTicket } from '~/shared/api/generated/model/request-tickets'
import { getAccessRequestTimingsGetQueryOptions } from '~/shared/api/generated/operations/access-requests/access-request-timings-get'
import { useDashboardFormat } from '../../../dashboard-ui'
import { EmployeeButton, EmployeeSection } from '../../shared/components/employee-api-ui'

export function EmployeeTicketProgress({
  ticket,
  requests,
  loading,
  incomplete,
  onRetryDetails
}: {
  ticket: TicketResponseDtoDataTicket
  requests: (AccessRequestResponseDtoDataRequest | undefined)[]
  loading: boolean
  incomplete: boolean
  onRetryDetails: () => void
}) {
  const { t } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const { formatDateTime } = useDashboardFormat()
  const queries = useQueries({
    queries: ticket.items.map((item) =>
      getAccessRequestTimingsGetQueryOptions(item.requestId, { query: { retry: false } })
    )
  })
  const timings = queries.map((query, index) => {
    const value = !query.isError ? query.data?.data?.timings : undefined
    return value?.requestId === ticket.items[index].requestId ? value : undefined
  })
  const pending = loading || queries.some((query) => query.isPending || query.isFetching)
  const available = !pending && !incomplete && requests.every(Boolean) && timings.every(Boolean) && timings.length > 0
  const allSteps = available
    ? timings.map((timing, index) =>
        requestProcessingSteps(timing!, requests[index]!.state, ticket.items[index].routingMode)
      )
    : []
  const common =
    allSteps.length > 0 &&
    allSteps.every(
      (steps) =>
        steps.length === allSteps[0].length &&
        steps.every((step, index) => step.kind === allSteps[0][index].kind && step.phase === allSteps[0][index].phase)
    )
  const hiddenTimes = common
    ? allSteps[0]
        .filter((step, index) =>
          allSteps.some((steps) => steps[index].startedAt !== step.startedAt || steps[index].endedAt !== step.endedAt)
        )
        .map((step) => step.kind)
    : []

  return (
    <EmployeeSection title={t('timeline')}>
      {common ? (
        <RequestProcessingProgress
          timings={timings[0]!}
          state={requests[0]!.state}
          routingMode={ticket.items[0].routingMode}
          hideTimestamps={hiddenTimes}
        />
      ) : (
        <div className='@container'>
          <ol aria-label={t('timeline')} className='grid gap-5 @min-[48rem]:grid-cols-2 @min-[48rem]:gap-0'>
            <li className='relative flex gap-4 @min-[48rem]:flex-col @min-[48rem]:items-center @min-[48rem]:text-center'>
              <span
                aria-hidden
                className='absolute left-5 top-10 h-[calc(100%+0.25rem)] w-px bg-primary/30 @min-[48rem]:left-1/2 @min-[48rem]:top-5 @min-[48rem]:h-px @min-[48rem]:w-full'
              />
              <span className='relative z-10 grid size-10 shrink-0 place-items-center rounded-full border border-primary/25 bg-primary-soft text-primary-ink'>
                <Check aria-hidden strokeWidth={1.5} className='size-4' />
              </span>
              <div>
                <p className='text-sm font-semibold'>{flow('progress.stages.SUBMITTED')}</p>
                <p className='mt-1 text-xs text-muted-foreground'>{formatDateTime(ticket.submittedAt)}</p>
              </div>
            </li>
            <li className='relative flex gap-4 @min-[48rem]:flex-col @min-[48rem]:items-center @min-[48rem]:text-center'>
              <span className='relative z-10 grid size-10 shrink-0 place-items-center rounded-full border border-primary/25 bg-primary-soft text-primary-ink'>
                <Layers aria-hidden strokeWidth={1.5} className='size-4' />
              </span>
              <div>
                <p className='text-sm font-semibold'>{t('state')}</p>
                <p className='mt-1 text-xs text-muted-foreground'>{flow(`ticket.status.${ticket.status}`)}</p>
              </div>
            </li>
          </ol>
          {(!available || ticket.status !== 'DONE') && (
            <p className='mt-5 text-sm text-muted-foreground' role={pending ? 'status' : undefined}>
              {pending
                ? t('loading')
                : available
                  ? t('requestBundle.progressMixed')
                  : t('requestBundle.progressUnavailable')}
            </p>
          )}
          {!pending && !available && (
            <EmployeeButton
              onClick={() => {
                onRetryDetails()
                for (const query of queries) void query.refetch()
              }}
            >
              {t('retry')}
            </EmployeeButton>
          )}
        </div>
      )}
    </EmployeeSection>
  )
}
