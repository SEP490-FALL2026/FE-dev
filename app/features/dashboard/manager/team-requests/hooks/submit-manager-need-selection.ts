import { NeedCrossCheckRequired, readCrossCheck, type CrossCheckMismatch } from './need-cross-check'
import type { NeedQueueResponseDtoDataItemsItem } from '~/shared/api/generated/model/need-decisions'
import type { NeedDecisionBodyDto } from '~/shared/api/generated/model/access-requests'
import type { LineNeedDecisionBodyDto } from '~/shared/api/generated/model/group-requests'
import type { TicketNeedDecisionResponseDtoDataResultsItem } from '~/shared/api/generated/model/request-tickets'
import { TicketNeedDecisionResponseDtoDataResultsItemOutcome as OUTCOME } from '~/shared/api/generated/model/request-tickets'
import { TicketNeedDecisionResponseDtoDataResultsItemReason as RESULT_REASON } from '~/shared/api/generated/model/request-tickets'
import { accessRequestNeedDecide } from '~/shared/api/generated/operations/access-requests/access-request-need-decide'
import { requestTicketNeedDecide } from '~/shared/api/generated/operations/request-tickets/request-ticket-need-decide'
import { accessRequestLineList } from '~/shared/api/generated/operations/group-requests/access-request-line-list'
import { accessRequestLineNeedDecide } from '~/shared/api/generated/operations/group-requests/access-request-line-need-decide'
import { GROUP_LINE_STATE, NEED_STEP_STATE, REQUEST_TYPE, NEED_DECISION } from '../enums/need-decision'

export type NeedSelectionBody = Omit<NeedDecisionBodyDto, 'confirmations'> & { confirmations?: CrossCheckMismatch[] }

export type NeedQueueItem = NeedQueueResponseDtoDataItemsItem
export type NeedSelectionResult = {
  requestId: string
  outcome?: TicketNeedDecisionResponseDtoDataResultsItem['outcome']
  reason?: string | null
  error?: unknown
}

/** A ticket uses its batch route; standalone and group requests keep their own decision contracts. */
export async function submitManagerNeedSelection(
  rows: readonly NeedQueueItem[],
  body: NeedSelectionBody,
  employeeId: string | undefined,
  settled: Set<string>,
  onResult: (result: NeedSelectionResult) => void,
  ticketAnalysis?: { ticketId: string; analysisId: string },
  requestAnalyses?: Readonly<Record<string, string | null>>,
  groupBodies: Map<string, LineNeedDecisionBodyDto> = new Map()
) {
  const decisionBody = {
    decision: body.decision,
    checklist: body.checklist,
    ...(body.reason ? { reason: body.reason } : {})
  }
  const remaining = rows.filter((row) => !settled.has(row.requestId))
  const visitedTickets = new Set<string>()
  const successOutcome = {
    [NEED_DECISION.APPROVE]: OUTCOME.APPROVED,
    [NEED_DECISION.REJECT]: OUTCOME.REJECTED,
    [NEED_DECISION.RETURN]: OUTCOME.RETURNED
  }[body.decision]
  for (const row of remaining) {
    const ticketId = row.ticketRef?.id
    if (ticketId && visitedTickets.has(ticketId)) continue
    const batch = ticketId
      ? remaining
          .filter((item) => item.ticketRef?.id === ticketId)
          .sort((a, b) => (a.ticketRef?.position ?? 0) - (b.ticketRef?.position ?? 0))
      : [row]
    const people = new Map<string, string>()
    try {
      if (ticketId) {
        visitedTickets.add(ticketId)
        const ids = batch.map((item) => item.requestId)
        const response = await requestTicketNeedDecide(ticketId, {
          ...decisionBody,
          ...(ticketAnalysis?.ticketId === ticketId ? { analysisId: ticketAnalysis.analysisId } : {}),
          confirmations: body.confirmations
            ?.filter((item) => ids.includes(item.requestId ?? '') && !item.employeeId)
            .map((item) => ({
              requestId: item.requestId!,
              questionCode: item.questionCode,
              ...(item.note ? { note: item.note } : {})
            })),
          requestIds: ids
        })
        const results = response.data?.results
        if (
          !results ||
          results.length !== ids.length ||
          new Set(results.map((item) => item.requestId)).size !== ids.length ||
          results.some((item) => !ids.includes(item.requestId) || !Object.values(OUTCOME).includes(item.outcome))
        )
          return false
        const mismatches = results.flatMap((result) =>
          (result.mismatches ?? []).map((item) => {
            const source = batch.find((entry) => entry.requestId === result.requestId)
            return {
              ...item,
              requestId: result.requestId,
              requestName: source?.plan?.applicationName ?? source?.softwareName ?? result.requestId,
              personName: source?.beneficiary?.fullName ?? source?.requester.fullName
            }
          })
        )
        for (const result of results) {
          if (
            result.outcome !== OUTCOME.RETRYABLE &&
            result.reason !== RESULT_REASON.CROSS_CHECK_UNCONFIRMED &&
            result.reason !== RESULT_REASON.CROSS_CHECK_PENDING
          )
            settled.add(result.requestId)
          onResult(result)
        }
        if (mismatches.length) throw new NeedCrossCheckRequired(mismatches)
        if (
          results.some(
            (item) =>
              item.reason === RESULT_REASON.CROSS_CHECK_UNCONFIRMED || item.reason === RESULT_REASON.CROSS_CHECK_PENDING
          )
        )
          return false
      } else if (row.type === REQUEST_TYPE.GROUP_GRANT) {
        if (!employeeId) return false
        const response = await accessRequestLineList(row.requestId, { page: 1, pageSize: 100 })
        const data = response.data
        // Refuse an incomplete group rather than silently deciding only one page of beneficiaries.
        if (!data || data.pagination.totalPages !== 1 || data.items.length !== data.pagination.totalItems) return false
        data.items.forEach((line) => people.set(line.employee.employeeId, line.employee.fullName))
        const pending = data.items.filter(
          (line) =>
            line.state === GROUP_LINE_STATE.AWAITING_NEED &&
            line.needStep.state === NEED_STEP_STATE.PENDING &&
            line.needStep.assignee?.employeeId === employeeId
        )
        if (!pending.length && !groupBodies.has(row.requestId)) {
          settled.add(row.requestId)
          onResult({ requestId: row.requestId, outcome: OUTCOME.SKIPPED, reason: RESULT_REASON.STEP_NOT_PENDING })
          continue
        }
        const original = groupBodies.get(row.requestId) ?? {
          checklist: body.checklist,
          lines: pending.map((line) => ({
            employeeId: line.employee.employeeId,
            decision: body.decision,
            ...(body.reason ? { reason: body.reason } : {})
          }))
        }
        groupBodies.set(row.requestId, original)
        const result = await accessRequestLineNeedDecide(row.requestId, {
          ...original,
          confirmations: body.confirmations
            ?.filter((item) => item.requestId === row.requestId && item.employeeId)
            .map((item) => ({
              employeeId: item.employeeId!,
              questionCode: item.questionCode,
              ...(item.note ? { note: item.note } : {})
            }))
        })
        if (result.data?.request.id !== row.requestId) return false
        settled.add(row.requestId)
        onResult({ requestId: row.requestId, outcome: successOutcome })
      } else {
        const response = await accessRequestNeedDecide(row.requestId, {
          ...decisionBody,
          ...(requestAnalyses?.[row.stepId] ? { analysisId: requestAnalyses[row.stepId]! } : {}),
          confirmations: body.confirmations
            ?.filter((item) => item.requestId === row.requestId && !item.employeeId)
            .map((item) => ({
              requestId: row.requestId,
              questionCode: item.questionCode,
              ...(item.note ? { note: item.note } : {})
            }))
        })
        if (response.data?.request.id !== row.requestId) return false
        settled.add(row.requestId)
        onResult({ requestId: row.requestId, outcome: successOutcome })
      }
    } catch (error) {
      const mismatches = readCrossCheck(error)
      if (mismatches)
        throw new NeedCrossCheckRequired(
          mismatches.map((item) => ({
            ...item,
            requestId: item.requestId ?? row.requestId,
            personName:
              item.personName ??
              (item.employeeId ? people.get(item.employeeId) : (row.beneficiary?.fullName ?? row.requester.fullName))
          }))
        )
      batch.forEach((item) => onResult({ requestId: item.requestId, error }))
      throw error
    }
  }
  return true
}
