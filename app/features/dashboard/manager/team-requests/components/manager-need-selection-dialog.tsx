import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { NeedDecisionBodyDto } from '~/shared/api/generated/model/access-requests'
import { getNeedDecisionListQueryKey } from '~/shared/api/generated/operations/need-decisions/need-decision-list'
import { PolicyChecklist, useChecklistNoReason } from '~/entities/policy/components/policy-checklist'
import { usePolicyChecklist } from '~/entities/policy/hooks/use-policy-checklist'
import { POLICY_STEP } from '~/entities/policy/policy-steps'
import { isPolicyVersionChanged } from '~/entities/policy/policy-errors'
import { Dialog } from '../../../dashboard-ui'
import { ManagerActionState, ManagerButton } from '../../shared/components/manager-api-ui'
import { useManagerAction } from '../../shared/hooks/use-manager-action'
import { requestContractErrorKey } from '~/entities/request/request-contract-errors'
import { ManagerDecisionFields, type ManagerDecisionChoice } from './manager-decision-fields'
import { NEED_DECISION } from '../enums/need-decision'
import { TicketNeedDecisionResponseDtoDataResultsItemOutcome as OUTCOME } from '~/shared/api/generated/model/request-tickets'
import {
  submitManagerNeedSelection,
  type NeedQueueItem,
  type NeedSelectionResult
} from '../hooks/submit-manager-need-selection'

export function ManagerNeedSelectionDialog({
  rows,
  employeeId,
  onClose
}: {
  rows: readonly NeedQueueItem[]
  employeeId?: string
  onClose: () => void
}) {
  const { t: translate } = useTranslation('manager')
  const { t: flow } = useTranslation('requestFlow')
  const [choice, setChoice] = useState<ManagerDecisionChoice>({ decision: '', reason: '' })
  const [results, setResults] = useState<Record<string, NeedSelectionResult>>({})
  const settled = useRef(new Set<string>())
  const checklist = usePolicyChecklist(POLICY_STEP.NEED_REVIEW)
  const noReason = useChecklistNoReason(checklist)
  const action = useManagerAction({
    mutationFn: (body: NeedDecisionBodyDto) =>
      submitManagerNeedSelection(rows, body, employeeId, settled.current, (result) =>
        setResults((previous) => ({ ...previous, [result.requestId]: result }))
      ),
    invalidate: [getNeedDecisionListQueryKey()],
    validateSuccess: (complete) => complete,
    successMessage: () => translate('needSelection.saved'),
    successTone: () =>
      Object.values(results).some((item) => item.outcome === OUTCOME.RETRYABLE || item.outcome === OUTCOME.SKIPPED)
        ? 'warning'
        : 'success',
    onError: (error) => {
      if (isPolicyVersionChanged(error)) checklist.reload()
    }
  })
  const remaining = rows.filter(
    (row) => !results[row.requestId]?.outcome || results[row.requestId]?.outcome === OUTCOME.RETRYABLE
  )
  const reason = choice.reason.trim() || noReason
  const ready =
    !!choice.decision &&
    !!checklist.body &&
    !(choice.decision === NEED_DECISION.APPROVE && checklist.hasNo) &&
    (choice.decision === NEED_DECISION.APPROVE || !!reason)
  return (
    <Dialog
      presentation='sheet'
      title={translate('needSelection.title', { count: rows.length })}
      hint={translate('needSelection.hint')}
      onClose={() => {
        if (!action.isPending) onClose()
      }}
    >
      <form
        className='space-y-5'
        onSubmit={(event) => {
          event.preventDefault()
          if (!ready || !choice.decision || !checklist.body || action.blocked || !remaining.length) return
          action.mutate({
            decision: choice.decision,
            checklist: checklist.body,
            ...(choice.decision !== NEED_DECISION.APPROVE ? { reason } : {})
          })
        }}
      >
        <ul className='divide-y divide-border/60'>
          {rows.map((row) => {
            const result = results[row.requestId]
            const errorKey = result?.error ? requestContractErrorKey(result.error) : null
            return (
              <li key={row.requestId} className='space-y-1 py-3 text-sm'>
                <p className='font-medium [overflow-wrap:anywhere]'>
                  {row.plan?.applicationName ?? row.softwareName ?? translate('notReported')} ·{' '}
                  {row.beneficiary?.fullName ?? row.requester.fullName}
                </p>
                {result && (
                  <p className={result.error ? 'text-danger-ink' : 'text-muted-foreground'}>
                    {result.error
                      ? errorKey
                        ? flow(errorKey)
                        : flow('ticket.error')
                      : flow(`ticket.outcomes.${result.outcome}`, { defaultValue: flow('ticket.error') })}
                    {result.reason && (
                      <span className='block text-xs'>
                        {flow(`ticket.resultReasons.${result.reason}`, { defaultValue: flow('ticket.error') })}
                      </span>
                    )}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
        {remaining.length > 0 && (
          <fieldset disabled={action.blocked} className='min-w-0 space-y-4'>
            <PolicyChecklist checklist={checklist} disabled={action.blocked} />
            <ManagerDecisionFields
              label={translate('needSelection.commonDecision')}
              name='selected-need'
              value={choice}
              onChange={setChoice}
              fallbackReason={noReason}
              approveLocked={checklist.hasNo}
            />
          </fieldset>
        )}
        <ManagerActionState action={action} />
        <div className='flex flex-wrap justify-end gap-3'>
          <ManagerButton disabled={action.isPending} onClick={onClose}>
            {translate('close')}
          </ManagerButton>
          {remaining.length > 0 && (
            <ManagerButton primary type='submit' busy={action.isPending} disabled={action.blocked || !ready}>
              {action.retrySeconds ? translate('retryAfter', { seconds: action.retrySeconds }) : translate('confirm')}
            </ManagerButton>
          )}
        </div>
      </form>
    </Dialog>
  )
}
