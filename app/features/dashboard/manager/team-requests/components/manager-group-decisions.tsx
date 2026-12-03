import { ManagerDecisionAnalysis } from './manager-decision-analysis'
import { getAccessRequestTimingsGetQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-timings-get'
import { getNeedDecisionListQueryKey } from '~/shared/api/generated/operations/need-decisions/need-decision-list'
import { getDecisionAnalysisListQueryKey } from '~/shared/api/generated/operations/ai-assist/decision-analysis-list'
import { getManagerDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/manager-dashboard-get'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { LineNeedDecisionBodyDto } from '~/shared/api/generated/model/group-requests/lineNeedDecisionBodyDto'
import {
  useAccessRequestLineList,
  getAccessRequestLineListQueryKey
} from '~/shared/api/generated/operations/group-requests/access-request-line-list'
import { accessRequestLineNeedDecide } from '~/shared/api/generated/operations/group-requests/access-request-line-need-decide'
import { getAccessRequestGetQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-get'
import { getSpendQueueListQueryKey } from '~/shared/api/generated/operations/spend-submission/spend-queue-list'
import { Dialog } from '../../../dashboard-ui'
import { useManagerAction } from '../../shared/hooks/use-manager-action'
import {
  ManagerActionState,
  ManagerButton,
  ManagerFormErrors,
  ManagerQueryState,
  ManagerSection,
  ManagerStatus
} from '../../shared/components/manager-api-ui'
import { NEED_STEP_STATE, NEED_DECISION, GROUP_LINE_STATE } from '../enums/need-decision'
import { ManagerDecisionFields, type ManagerDecisionChoice } from './manager-decision-fields'
import { POLICY_STEP } from '~/entities/policy/policy-steps'
import { usePolicyChecklist } from '~/entities/policy/hooks/use-policy-checklist'
import { PolicyChecklist, useChecklistNoReason } from '~/entities/policy/components/policy-checklist'
import { isPolicyVersionChanged } from '~/entities/policy/policy-errors'
import { ManagerCrossCheck } from './manager-cross-check'
import { readCrossCheck, type CrossCheckMismatch } from '../hooks/need-cross-check'

export function ManagerGroupDecisions({
  id,
  employeeId,
  requestPending
}: {
  id: string
  employeeId: string
  requestPending: boolean
}) {
  const { t: translate } = useTranslation('manager')
  // Group creation is capped at ten; still refuse a partial response if that contract changes.
  const query = useAccessRequestLineList(id, { page: 1, pageSize: 100 })
  const lines = !query.isError ? (query.data?.data?.items ?? []) : []
  const pending = lines.filter(
    (line) =>
      line.state === GROUP_LINE_STATE.AWAITING_NEED &&
      line.needStep?.state === NEED_STEP_STATE.PENDING &&
      line.needStep.assignee?.employeeId === employeeId
  )
  const complete = query.isSuccess && query.data?.data?.pagination.totalPages === 1
  const [confirmation, setConfirmation] = useState<LineNeedDecisionBodyDto | null>(null)
  const [mismatches, setMismatches] = useState<CrossCheckMismatch[] | null>(null)
  const checklist = usePolicyChecklist(POLICY_STEP.NEED_REVIEW, requestPending && pending.length > 0)
  const noReason = useChecklistNoReason(checklist)
  const [individual, setIndividual] = useState(false)
  const [common, setCommon] = useState<ManagerDecisionChoice>({ decision: '', reason: '' })
  const [choices, setChoices] = useState<Record<string, ManagerDecisionChoice>>({})
  const [analysisIds, setAnalysisIds] = useState<Record<string, string | null>>({})
  const choiceFor = (personId: string) => (individual ? (choices[personId] ?? { decision: '', reason: '' }) : common)
  const confirmationCurrent =
    !!confirmation &&
    checklist.matches(confirmation.checklist) &&
    requestPending &&
    complete &&
    !query.isFetching &&
    pending.length === confirmation.lines.length &&
    pending.every((line) => confirmation.lines.some((decision) => decision.employeeId === line.employee.employeeId))
  const action = useManagerAction({
    mutationFn: (body: LineNeedDecisionBodyDto) => accessRequestLineNeedDecide(id, body),
    invalidate: [
      getAccessRequestLineListQueryKey(id),
      getAccessRequestGetQueryKey(id),
      getAccessRequestTimingsGetQueryKey(id),
      getSpendQueueListQueryKey(),
      getNeedDecisionListQueryKey(),
      getDecisionAnalysisListQueryKey(),
      getManagerDashboardGetQueryKey()
    ],
    onSuccess: () => {
      setConfirmation(null)
      setMismatches(null)
    },
    handleExpectedError: (error) => {
      const found = readCrossCheck(error)
      if (found && found.every((item) => typeof item.employeeId === 'string')) {
        setMismatches(found)
        return true
      }
      return false
    },
    onError: (error) => {
      setMismatches(null)
      if (!isPolicyVersionChanged(error)) return
      setConfirmation(null)
      checklist.reload()
    }
  })
  return (
    <ManagerSection title={translate('participants')}>
      <ManagerQueryState query={query} empty={!lines.length} />
      <ManagerFormErrors fields={action.fields}>
        <form
          className='space-y-4'
          onSubmit={(event) => {
            event.preventDefault()
            if (action.blocked || !complete || query.isFetching || !requestPending || !pending.length) return
            if (!checklist.body) return
            const decisions: LineNeedDecisionBodyDto['lines'] = []
            for (const line of pending) {
              const choice = choiceFor(line.employee.employeeId)
              const needsReason = choice.decision === NEED_DECISION.REJECT || choice.decision === NEED_DECISION.RETURN
              const reason = choice.reason.trim() || noReason
              if (!choice.decision || (needsReason && !reason)) return
              if (choice.decision === NEED_DECISION.APPROVE && checklist.hasNo) return
              decisions.push({
                employeeId: line.employee.employeeId,
                decision: choice.decision,
                ...(needsReason ? { reason } : {})
              })
            }
            const analysisId = pending.length === 1 ? analysisIds[pending[0].employee.employeeId] : null
            setConfirmation({ lines: decisions, checklist: checklist.body, ...(analysisId ? { analysisId } : {}) })
          }}
        >
          <fieldset disabled={action.blocked || !requestPending} className='space-y-4'>
            {!!pending.length && requestPending && (
              <>
                <PolicyChecklist checklist={checklist} disabled={action.blocked} />
                <label className='flex min-h-11 items-center gap-2 text-sm'>
                  <input
                    type='checkbox'
                    checked={individual}
                    onChange={(event) => {
                      if (event.target.checked) {
                        setChoices(Object.fromEntries(pending.map((line) => [line.employee.employeeId, { ...common }])))
                      }
                      setIndividual(event.target.checked)
                    }}
                  />
                  {translate('requestForm.individualDecisions')}
                </label>
                {!individual && (
                  <ManagerDecisionFields
                    label={translate('requestForm.commonDecision')}
                    name='common'
                    value={common}
                    onChange={setCommon}
                    approveLocked={checklist.hasNo}
                    fallbackReason={noReason}
                  />
                )}
              </>
            )}
            {lines.map((line) => (
              <article key={line.employee.employeeId} className='space-y-3 border-b border-border/40 pb-4'>
                <div className='flex flex-wrap justify-between gap-2'>
                  <p className='truncate text-sm font-medium' title={line.employee.fullName}>
                    {line.employee.fullName}
                  </p>
                  <ManagerStatus value={line.state} />
                </div>
                {pending.includes(line) && requestPending && (
                  <ManagerDecisionAnalysis
                    id={id}
                    employeeId={line.employee.employeeId}
                    onAnalysisId={(analysisId) =>
                      setAnalysisIds((previous) =>
                        previous[line.employee.employeeId] === analysisId
                          ? previous
                          : { ...previous, [line.employee.employeeId]: analysisId }
                      )
                    }
                  />
                )}
                {individual && pending.includes(line) && (
                  <ManagerDecisionFields
                    label={translate('requestForm.personDecision', { name: line.employee.fullName })}
                    name={`lines.${pending.indexOf(line)}`}
                    value={choiceFor(line.employee.employeeId)}
                    approveLocked={checklist.hasNo}
                    fallbackReason={noReason}
                    onChange={(value) => setChoices((previous) => ({ ...previous, [line.employee.employeeId]: value }))}
                  />
                )}
              </article>
            ))}
          </fieldset>
          <ManagerActionState action={action} />
          {!complete && query.isSuccess && (
            <p role='status' className='text-sm text-warning'>
              {translate('groupIncomplete')}
            </p>
          )}
          {!!pending.length && requestPending && (
            <div className='flex justify-end'>
              <ManagerButton
                primary
                type='submit'
                disabled={action.blocked || !complete || query.isFetching || !checklist.body}
                busy={action.isPending}
              >
                {action.retrySeconds ? translate('retryAfter', { seconds: action.retrySeconds }) : translate('confirm')}
              </ManagerButton>
            </div>
          )}
        </form>
      </ManagerFormErrors>
      {confirmation && mismatches && (
        <ManagerCrossCheck
          key={JSON.stringify(mismatches)}
          items={mismatches.map((item) => ({
            ...item,
            personName: lines.find((line) => line.employee.employeeId === item.employeeId)?.employee.fullName
          }))}
          busy={action.isPending}
          onClose={() => setMismatches(null)}
          onConfirm={(notes) => {
            if (!action.blocked && confirmationCurrent)
              action.mutate({
                ...confirmation,
                confirmations: mismatches.map((item, index) => ({
                  employeeId: item.employeeId!,
                  questionCode: item.questionCode,
                  ...(notes[index].trim() ? { note: notes[index].trim() } : {})
                }))
              })
          }}
        />
      )}
      {confirmation && !mismatches && (
        <Dialog
          presentation='sheet'
          title={translate('decision')}
          hint={translate('confirmAction')}
          onClose={() => {
            if (!action.isPending) setConfirmation(null)
          }}
        >
          <p className='mb-4 text-sm'>
            {translate('requestForm.decisionsSummary', {
              approved: confirmation.lines.filter((line) => line.decision === NEED_DECISION.APPROVE).length,
              rejected: confirmation.lines.filter((line) => line.decision === NEED_DECISION.REJECT).length,
              returned: confirmation.lines.filter((line) => line.decision === NEED_DECISION.RETURN).length
            })}
          </p>
          <div className='flex justify-end gap-3'>
            <ManagerButton disabled={action.isPending} onClick={() => setConfirmation(null)}>
              {translate('cancel')}
            </ManagerButton>
            <ManagerButton
              primary
              busy={action.isPending}
              disabled={action.blocked || !confirmationCurrent}
              onClick={() => {
                if (!action.blocked && confirmationCurrent) action.mutate(confirmation)
              }}
            >
              {translate('confirm')}
            </ManagerButton>
          </div>
        </Dialog>
      )}
    </ManagerSection>
  )
}
