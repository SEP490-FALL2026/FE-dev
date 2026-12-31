import type { AccessRequestResponseDtoDataRequest } from '~/shared/api/generated/model/access-requests/accessRequestResponseDtoDataRequest'
import { AccessRequestResponseDtoDataRequestNeedStepState as NEED } from '~/shared/api/generated/model/access-requests/accessRequestResponseDtoDataRequestNeedStepState'
import { AccessRequestResponseDtoDataRequestRoutingMode as ROUTING } from '~/shared/api/generated/model/access-requests/accessRequestResponseDtoDataRequestRoutingMode'
import { AccessRequestResponseDtoDataRequestBranch as BRANCH } from '~/shared/api/generated/model/access-requests/accessRequestResponseDtoDataRequestBranch'
import { AccessRequestResponseDtoDataRequestSpendStage as STAGE } from '~/shared/api/generated/model/access-requests/accessRequestResponseDtoDataRequestSpendStage'
import { LinesResponseDtoDataItemsItemState as LINE } from '~/shared/api/generated/model/group-requests/linesResponseDtoDataItemsItemState'
import { ACCESS_REQUEST_STATE as STATE } from './access-request-state'

// The detail DTO has no canWithdraw flag. The server rechecks the first decision on submission.
export function canRequesterWithdraw(request: AccessRequestResponseDtoDataRequest) {
  const { state, needStep, routing, branch } = request
  if (state === STATE.AWAITING_REQUESTER_REVISION) return true
  if (request.needDecision) return false
  if (state === STATE.PENDING) return needStep.state === NEED.PENDING
  if (state === STATE.WAITING_CONTROLLED) return needStep.state === NEED.WAITING
  if (routing.mode !== ROUTING.ONE_STEP || needStep.state !== NEED.NOT_REQUIRED) return false
  return (
    state === STATE.AWAITING_SPEND_SUBMISSION ||
    state === STATE.AWAITING_SPEND_DECISION ||
    (branch === BRANCH.INTERNAL_FREE && state === STATE.AWAITING_EXECUTION)
  )
}

export function canHeadWithdraw(request: AccessRequestResponseDtoDataRequest) {
  const stage = request.spend?.stage
  return (
    (request.state === STATE.AWAITING_SPEND_SUBMISSION || request.state === STATE.WAITING_CONTROLLED) &&
    (stage === STAGE.NOT_SUBMITTED || stage === STAGE.BLOCKED || stage === STAGE.RESERVE_CONFIRMATION)
  )
}

export function canWithdrawLine(state: LINE, confirmedAllowed: boolean) {
  return state === LINE.AWAITING_NEED || (confirmedAllowed && state === LINE.NEED_CONFIRMED)
}
