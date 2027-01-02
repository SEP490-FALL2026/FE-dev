import { useTranslation } from 'react-i18next'
import type { BatchDecisionResponseDtoDataResultsItem } from '~/shared/api/generated/model/spend-approvals/batchDecisionResponseDtoDataResultsItem'
import { ApprovalsTable } from '../../shared/components/approvals-table'
import { ApprovalsButton, ApprovalsSection, ApprovalsStatus } from '../../shared/components/approvals-ui'
import { BATCH_RESULT_OUTCOME } from '../enums/batch-result-outcome'

export function SpendBatchResults({
  results,
  positions,
  onOpen,
  onRetry,
  onRetryItem,
  retryPending,
  retryDisabled
}: {
  results: BatchDecisionResponseDtoDataResultsItem[]
  /** Position of each request in the submission; the API result itself carries only the request ID. */
  positions: ReadonlyMap<string, number>
  onOpen: (requestId: string) => void
  onRetry?: () => void
  onRetryItem?: (requestId: string) => void
  retryPending?: boolean
  retryDisabled?: boolean
}) {
  const { t: translate } = useTranslation('approvalsSpend')
  const { t: translateCommon } = useTranslation('approvals')
  const hasRetryable = Boolean(
    onRetryItem && results.some((result) => result.outcome === BATCH_RESULT_OUTCOME.RETRYABLE)
  )
  return (
    <ApprovalsSection title={translate('batchResults')}>
      <ApprovalsTable
        items={results}
        rowKey={(result) => result.requestId}
        onOpen={(result) => onOpen(result.requestId)}
        columns={[
          {
            key: 'position',
            label: translate('batchPosition'),
            numeric: true,
            render: (result) => {
              const position = positions.get(result.requestId)
              return position === undefined ? translate('unavailable') : `#${position}`
            }
          },
          {
            key: 'outcome',
            label: translate('outcome'),
            render: (result) => <ApprovalsStatus value={result.outcome} />
          },
          {
            key: 'reason',
            label: translate('skippedReason'),
            render: (result) =>
              result.reason
                ? translate(`reasons.${result.reason}`, { defaultValue: translateCommon('unknown') })
                : translate('unavailable')
          },
          ...(hasRetryable
            ? [
                {
                  key: 'retry',
                  label: translateCommon('actions'),
                  render: (result: BatchDecisionResponseDtoDataResultsItem) =>
                    result.outcome === BATCH_RESULT_OUTCOME.RETRYABLE && onRetryItem ? (
                      <ApprovalsButton
                        variant='secondary'
                        pending={retryPending}
                        disabled={retryDisabled}
                        onClick={(event) => {
                          event.stopPropagation()
                          onRetryItem(result.requestId)
                        }}
                      >
                        {translate('retryItem')}
                      </ApprovalsButton>
                    ) : null
                }
              ]
            : [])
        ]}
      />
      {onRetry && (
        <ApprovalsButton pending={retryPending} disabled={retryDisabled} onClick={onRetry}>
          {translate('retryFailedItems')}
        </ApprovalsButton>
      )}
    </ApprovalsSection>
  )
}
