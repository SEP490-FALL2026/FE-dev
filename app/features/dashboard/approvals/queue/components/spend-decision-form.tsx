import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import type { SpendDecisionBodyDto } from '~/shared/api/generated/model/spend-approvals/spendDecisionBodyDto'
import type { SpendDecisionBodyDtoConfirmationsItem } from '~/shared/api/generated/model/spend-approvals/spendDecisionBodyDtoConfirmationsItem'
import type { LineSpendDecisionBodyDto } from '~/shared/api/generated/model/group-requests/lineSpendDecisionBodyDto'
import type { LineSpendDecisionBodyDtoConfirmationsItem } from '~/shared/api/generated/model/group-requests/lineSpendDecisionBodyDtoConfirmationsItem'
import {
  ApprovalsButton,
  ApprovalsField,
  ApprovalsSection,
  ApprovalsSelect,
  approvalsInputClass
} from '../../shared/components/approvals-ui'
import { ApprovalsQueryState } from '../../shared/components/approvals-query-state'
import { DecisionChecklistPanel } from '../../shared/components/decision-checklist'
import { CHECKLIST_ANSWER, DECISION_STEP, useDecisionChecklist } from '../../shared/hooks/use-decision-checklist'
import { useApprovalsRetry } from '../../shared/hooks/use-approvals-retry'
import { useSpendBeneficiaries } from '../hooks/use-spend-beneficiaries'
import { useSpendDecision } from '../hooks/use-spend-decision'
import type { useSpendYears } from '../hooks/use-spend-years'
import { SPEND_DECISION } from '../enums/spend-decision'
import { SPEND_STEP_STATE } from '../enums/spend-step-state'
import { BENEFICIARY_STATE } from '../enums/beneficiary-state'
import { DecisionDeclineDialog } from '../../shared/components/decision-decline-dialog'
import { SpendCrossCheckDialog, readSpendCrossCheck, type SpendCrossCheckMismatch } from './spend-cross-check-dialog'
import type { SpendApproval } from './spend-request-facts'
import { SpendDecisionAnalysis } from './spend-decision-analysis'

type Year = ReturnType<typeof useSpendYears>['years'][number]
type CrossCheckState =
  | {
      kind: 'single'
      decision: typeof SPEND_DECISION.APPROVE | typeof SPEND_DECISION.REJECT | typeof SPEND_DECISION.RETURN
      reason: string
      items: SpendCrossCheckMismatch[]
    }
  | {
      kind: 'group'
      lines: LineSpendDecisionBodyDto['lines']
      items: SpendCrossCheckMismatch[]
    }

export function SpendDecisionForm({
  approval,
  isGroup,
  ready,
  blocked,
  analysisId,
  onSingleSuccess,
  onGroupSuccess
}: {
  approval: SpendApproval
  isGroup: boolean
  years: Year[]
  ready: boolean
  blocked: boolean
  analysisId?: string | null
  onSingleSuccess?: () => void | Promise<void>
  onGroupSuccess?: () => void
}) {
  const { t: translate } = useTranslation('approvalsSpend')
  const { t: translateChecklist } = useTranslation('approvals')
  const submissionLocked = useRef(false)
  const me = useMeGet()
  const employeeId = me.data?.data?.employee?.id
  const beneficiaries = useSpendBeneficiaries(approval.requestId, isGroup, approval.request.lineCount)
  const mutations = useSpendDecision(onSingleSuccess)
  const retrySeconds = useApprovalsRetry()
  const retryMessage = retrySeconds > 0 ? translateChecklist('retryAfter', { seconds: retrySeconds }) : undefined
  const checklist = useDecisionChecklist(DECISION_STEP.SPEND)
  const [declining, setDeclining] = useState<'REJECT' | 'RETURN' | null>(null)
  const [confirmingApproval, setConfirmingApproval] = useState(false)
  const [crossCheck, setCrossCheck] = useState<CrossCheckState | null>(null)
  const [groupAnalysisId, setGroupAnalysisId] = useState<string | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [lineDrafts, setLineDrafts] = useState<Record<string, { decision: string; reason: string }>>({})
  const confirmedLines = beneficiaries.lines.filter((line) => line.state === BENEFICIARY_STATE.NEED_CONFIRMED)
  const ownsRequest =
    employeeId === approval.request.requester.employeeId ||
    employeeId === approval.request.beneficiary?.employeeId ||
    beneficiaries.lines.some((line) => line.employee.employeeId === employeeId)
  const canDecide = Boolean(
    employeeId &&
    !me.isError &&
    !me.isFetching &&
    employeeId === approval.step.assignee?.employeeId &&
    !ownsRequest &&
    approval.step.state === SPEND_STEP_STATE.PENDING &&
    ready &&
    !blocked &&
    !mutations.isPending &&
    (!isGroup || beneficiaries.isComplete)
  )
  const allLinesDecided =
    confirmedLines.length > 0 &&
    confirmedLines.length <= 100 &&
    confirmedLines.every((line) => {
      const draft = lineDrafts[line.employee.employeeId]
      return (
        draft &&
        (draft.decision === SPEND_DECISION.APPROVE ||
          ((draft.decision === SPEND_DECISION.REJECT || draft.decision === SPEND_DECISION.RETURN) &&
            Boolean(draft.reason.trim())))
      )
    })
  const returnedLines = confirmedLines.filter(
    (line) => lineDrafts[line.employee.employeeId]?.decision === SPEND_DECISION.RETURN
  ).length
  const returnAllOrNone = returnedLines === 0 || returnedLines === confirmedLines.length
  const approving = confirmedLines.some(
    (line) => lineDrafts[line.employee.employeeId]?.decision === SPEND_DECISION.APPROVE
  )
  const groupValid =
    isGroup &&
    canDecide &&
    retrySeconds === 0 &&
    confirmed &&
    allLinesDecided &&
    returnAllOrNone &&
    checklist.complete &&
    !(approving && checklist.hasNo)
  // One request: the three buttons are the decision. A No in the checklist blocks only the approval,
  // and rejecting or returning needs a reason.
  const answered = canDecide && retrySeconds === 0 && confirmed && checklist.complete
  const canApprove = answered && !checklist.hasNo
  const canDecline = answered
  const agreeAll = confirmed && checklist.complete && !checklist.hasNo
  const pendingDecision = mutations.single.isPending ? mutations.single.variables?.data.decision : undefined
  const options = [
    { value: '', label: translate('choose') },
    { value: SPEND_DECISION.APPROVE, label: translate('approve') },
    { value: SPEND_DECISION.REJECT, label: translate('reject') },
    { value: SPEND_DECISION.RETURN, label: translate('return') }
  ]
  const submitSingle = (
    decision: typeof SPEND_DECISION.APPROVE | typeof SPEND_DECISION.REJECT | typeof SPEND_DECISION.RETURN,
    reason = '',
    confirmations?: SpendDecisionBodyDtoConfirmationsItem[]
  ) => {
    const checklistPayload = checklist.payload()
    const allowed = decision === SPEND_DECISION.APPROVE ? canApprove : canDecline
    if (!allowed || retrySeconds > 0 || !checklistPayload || submissionLocked.current) return
    submissionLocked.current = true
    const data: SpendDecisionBodyDto = {
      decision,
      checklist: checklistPayload,
      ...(decision !== SPEND_DECISION.APPROVE ? { reason: reason.trim() } : {}),
      ...(confirmations?.length ? { confirmations } : {}),
      ...(analysisId ? { analysisId } : {})
    }
    mutations.single.mutate(
      { id: approval.requestId, data },
      {
        onSettled: () => {
          submissionLocked.current = false
        },
        onSuccess: () => {
          setDeclining(null)
          setConfirmingApproval(false)
          setCrossCheck(null)
        },
        onError: (error) => {
          const mismatches = readSpendCrossCheck(error)
          if (mismatches) {
            setDeclining(null)
            setConfirmingApproval(false)
            setCrossCheck({ kind: 'single', decision, reason, items: mismatches })
            return
          }
          checklist.handleError(error)
        }
      }
    )
  }
  const submitGroup = (
    lines: LineSpendDecisionBodyDto['lines'],
    confirmations?: LineSpendDecisionBodyDtoConfirmationsItem[]
  ) => {
    const checklistPayload = checklist.payload()
    if (!isGroup || !groupValid || retrySeconds > 0 || !checklistPayload || submissionLocked.current) return
    submissionLocked.current = true
    const effectiveAnalysisId = groupAnalysisId ?? analysisId
    const data: LineSpendDecisionBodyDto = {
      lines,
      checklist: checklistPayload,
      ...(confirmations?.length ? { confirmations } : {}),
      ...(effectiveAnalysisId ? { analysisId: effectiveAnalysisId } : {})
    }
    mutations.group.mutate(
      { id: approval.requestId, data },
      {
        onSettled: () => {
          submissionLocked.current = false
        },
        onSuccess: () => {
          setCrossCheck(null)
          onGroupSuccess?.()
        },
        onError: (error) => {
          const mismatches = readSpendCrossCheck(error)
          if (mismatches) {
            const nameByEmployee = new Map(
              confirmedLines.map((line) => [line.employee.employeeId, line.employee.fullName])
            )
            setCrossCheck({
              kind: 'group',
              lines,
              items: mismatches.map((item) => ({
                ...item,
                personName: item.personName ?? (item.employeeId ? nameByEmployee.get(item.employeeId) : undefined)
              }))
            })
            return
          }
          checklist.handleError(error)
        }
      }
    )
  }
  // A group goes back to its head as a whole: choosing RETURN for one person chooses it for everyone,
  // and moving one person away from RETURN clears the others that were returned.
  const changeLine = (id: string, patch: Partial<{ decision: string; reason: string }>) =>
    setLineDrafts((previous) => {
      const next = { ...previous, [id]: { ...(previous[id] ?? { decision: '', reason: '' }), ...patch } }
      if (patch.decision === undefined) return next
      for (const line of confirmedLines) {
        const key = line.employee.employeeId
        if (key === id) continue
        const draft = next[key] ?? { decision: '', reason: '' }
        if (patch.decision === SPEND_DECISION.RETURN) next[key] = { ...draft, decision: SPEND_DECISION.RETURN }
        else if (draft.decision === SPEND_DECISION.RETURN) next[key] = { ...draft, decision: '' }
      }
      return next
    })
  return (
    <ApprovalsSection title={translate('decision')}>
      <ApprovalsQueryState query={me}>{null}</ApprovalsQueryState>
      {!canDecide && !mutations.isPending && (
        <p className='text-sm text-muted-foreground'>{translate(!ready ? 'yearLoading' : 'waiting')}</p>
      )}
      {isGroup && (
        <ApprovalsQueryState query={beneficiaries}>
          <p className='text-sm text-muted-foreground'>{translate('groupHint')}</p>
          {!beneficiaries.isComplete && (
            <p role='status' className='text-sm text-muted-foreground'>
              {translate('linesUnavailable')}
            </p>
          )}
        </ApprovalsQueryState>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!isGroup || !groupValid || submissionLocked.current) return
          const lines: LineSpendDecisionBodyDto['lines'] = confirmedLines.map((line) => {
            const draft = lineDrafts[line.employee.employeeId]
            return draft.decision === SPEND_DECISION.APPROVE
              ? { employeeId: line.employee.employeeId, decision: SPEND_DECISION.APPROVE }
              : {
                  employeeId: line.employee.employeeId,
                  decision: draft.decision === SPEND_DECISION.RETURN ? SPEND_DECISION.RETURN : SPEND_DECISION.REJECT,
                  reason: draft.reason.trim()
                }
          })
          submitGroup(lines)
        }}
        className='space-y-4 rounded-lg border border-border/70 bg-surface p-5 shadow-[0_1px_2px_0_rgba(0,0,0,0.04)]'
      >
        <fieldset disabled={!canDecide} className='space-y-4 disabled:opacity-60'>
          {isGroup ? (
            <div className='space-y-3'>
              {confirmedLines.map((line) => (
                <div key={line.employee.employeeId} className='space-y-3 rounded-md border border-border/70 p-4'>
                  <p className='truncate text-sm font-medium' title={line.employee.fullName}>
                    {line.employee.fullName}
                  </p>
                  <SpendDecisionAnalysis
                    id={approval.requestId}
                    employeeId={line.employee.employeeId}
                    onAnalysisIdChange={(nextId) => {
                      if (nextId) setGroupAnalysisId(nextId)
                    }}
                  />
                  <ApprovalsSelect
                    label={translate('decision')}
                    options={options}
                    value={lineDrafts[line.employee.employeeId]?.decision ?? ''}
                    onChange={(value) => changeLine(line.employee.employeeId, { decision: value })}
                    disabled={!canDecide}
                  />
                  {(lineDrafts[line.employee.employeeId]?.decision === SPEND_DECISION.REJECT ||
                    lineDrafts[line.employee.employeeId]?.decision === SPEND_DECISION.RETURN) && (
                    <ApprovalsField
                      label={translate(
                        lineDrafts[line.employee.employeeId]?.decision === SPEND_DECISION.RETURN
                          ? 'lineReturnReason'
                          : 'lineReason',
                        { name: line.employee.fullName }
                      )}
                      required
                    >
                      <textarea
                        rows={3}
                        className={approvalsInputClass}
                        value={lineDrafts[line.employee.employeeId]?.reason ?? ''}
                        onChange={(event) => changeLine(line.employee.employeeId, { reason: event.target.value })}
                        placeholder={translate('linePlaceholder')}
                        required
                        maxLength={1000}
                      />
                    </ApprovalsField>
                  )}
                </div>
              ))}
            </div>
          ) : null}
          <DecisionChecklistPanel checklist={checklist} disabled={!canDecide} collapsible />
          <label className='flex min-h-11 items-start gap-3 text-sm'>
            <input
              className='mt-0.5 size-4 accent-primary'
              type='checkbox'
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            {translate('decisionConfirmation')}
          </label>
          <label className='flex min-h-11 items-start gap-3 text-sm font-medium'>
            <input
              className='mt-0.5 size-4 accent-primary'
              type='checkbox'
              checked={agreeAll}
              onChange={(event) => {
                setConfirmed(event.target.checked)
                checklist.setAll(event.target.checked ? CHECKLIST_ANSWER.YES : null)
              }}
            />
            {translateChecklist('checklist.agreeAll')}
          </label>
        </fieldset>
        <div className='flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4'>
          <span className='text-sm font-medium'>{translate('decide')}</span>
          {isGroup ? (
            <ApprovalsButton variant='primary' type='submit' disabled={!groupValid} pending={mutations.isPending}>
              {translate('decide')}
            </ApprovalsButton>
          ) : (
            <div className='flex flex-wrap justify-end gap-3'>
              <ApprovalsButton
                variant='danger'
                type='button'
                disabled={!canDecline || mutations.isPending}
                onClick={() => setDeclining('REJECT')}
              >
                {translate('reject')}
              </ApprovalsButton>
              <ApprovalsButton
                variant='secondary'
                type='button'
                disabled={!canDecline || mutations.isPending}
                onClick={() => setDeclining('RETURN')}
              >
                {translate('return')}
              </ApprovalsButton>
              <ApprovalsButton
                variant='primary'
                type='button'
                disabled={!canApprove || mutations.isPending}
                pending={pendingDecision === SPEND_DECISION.APPROVE}
                onClick={() => setConfirmingApproval(true)}
              >
                {translate('approve')}
              </ApprovalsButton>
            </div>
          )}
        </div>
        {retryMessage && (
          <p role='status' className='text-sm text-warning-ink'>
            {retryMessage}
          </p>
        )}
      </form>
      {confirmingApproval && (
        <AdminFormDialog
          title={translate('approveConfirmTitle')}
          pending={mutations.single.isPending}
          submitLabel={translate('approveConfirmAction')}
          submitDisabled={!canApprove || retrySeconds > 0}
          onClose={() => setConfirmingApproval(false)}
          onSubmit={(event) => {
            event.preventDefault()
            submitSingle(SPEND_DECISION.APPROVE)
          }}
        >
          <p className='text-sm leading-relaxed text-muted-foreground'>{translate('approveConfirmQuestion')}</p>
        </AdminFormDialog>
      )}
      {declining && (
        <DecisionDeclineDialog
          title={translate(declining === 'REJECT' ? 'declineRejectTitle' : 'declineReturnTitle')}
          question={translate(declining === 'REJECT' ? 'declineRejectAsk' : 'declineReturnAsk')}
          confirmLabel={translate(declining === 'REJECT' ? 'declineRejectConfirm' : 'declineReturnConfirm')}
          danger={declining === 'REJECT'}
          criteria={checklist.noItems.map((item) => item.text)}
          pending={mutations.single.isPending}
          submitDisabled={retrySeconds > 0}
          retryMessage={retryMessage}
          onSubmit={(reason) => submitSingle(declining, reason)}
          onClose={() => setDeclining(null)}
        />
      )}
      {crossCheck && (
        <SpendCrossCheckDialog
          items={crossCheck.items}
          busy={mutations.isPending || retrySeconds > 0}
          onClose={() => setCrossCheck(null)}
          onConfirm={(notes) => {
            if (crossCheck.kind === 'single') {
              const confirmations: SpendDecisionBodyDtoConfirmationsItem[] = crossCheck.items.map((item, index) => ({
                requestId: item.requestId ?? approval.requestId,
                questionCode: item.questionCode,
                ...(notes[index]?.trim() ? { note: notes[index].trim() } : {})
              }))
              submitSingle(crossCheck.decision, crossCheck.reason, confirmations)
            } else {
              const confirmations: LineSpendDecisionBodyDtoConfirmationsItem[] = crossCheck.items
                .map((item, index) => ({
                  employeeId: item.employeeId ?? '',
                  questionCode: item.questionCode,
                  ...(notes[index]?.trim() ? { note: notes[index].trim() } : {})
                }))
                .filter((item) => Boolean(item.employeeId))
              submitGroup(crossCheck.lines, confirmations)
            }
          }}
        />
      )}
    </ApprovalsSection>
  )
}
