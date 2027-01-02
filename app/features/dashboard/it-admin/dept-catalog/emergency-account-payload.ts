import type { UpdateWorkspaceBodyDtoEmergencyAccount } from '~/shared/api/generated/model/workspaces'
export function emergencyAccountPayload(
  original: UpdateWorkspaceBodyDtoEmergencyAccount,
  draft: UpdateWorkspaceBodyDtoEmergencyAccount
): UpdateWorkspaceBodyDtoEmergencyAccount | undefined {
  if (!draft) return original ? null : undefined
  const lineChanged = (original?.subscriptionLineId ?? null) !== (draft.subscriptionLineId ?? null)
  const fieldsChanged =
    !original ||
    original.identity !== draft.identity ||
    original.occupiesSeat !== draft.occupiesSeat ||
    original.holderEmployeeId !== draft.holderEmployeeId ||
    original.lastReviewedOn !== draft.lastReviewedOn
  if (!lineChanged && !fieldsChanged) return undefined
  return {
    identity: draft.identity,
    occupiesSeat: draft.occupiesSeat,
    holderEmployeeId: draft.holderEmployeeId,
    lastReviewedOn: draft.lastReviewedOn,
    ...(lineChanged ? { subscriptionLineId: draft.subscriptionLineId ?? null } : {})
  }
}

export function rebaseEmergencyAccount(
  original: UpdateWorkspaceBodyDtoEmergencyAccount,
  draft: UpdateWorkspaceBodyDtoEmergencyAccount,
  latest: UpdateWorkspaceBodyDtoEmergencyAccount
): UpdateWorkspaceBodyDtoEmergencyAccount {
  if (emergencyAccountPayload(original, draft) === undefined) return latest
  if (!original || !draft || !latest) return draft
  const occupiesSeat = draft.occupiesSeat === original.occupiesSeat ? latest.occupiesSeat : draft.occupiesSeat
  return {
    identity: draft.identity === original.identity ? latest.identity : draft.identity,
    holderEmployeeId:
      draft.holderEmployeeId === original.holderEmployeeId ? latest.holderEmployeeId : draft.holderEmployeeId,
    lastReviewedOn: draft.lastReviewedOn === original.lastReviewedOn ? latest.lastReviewedOn : draft.lastReviewedOn,
    occupiesSeat,
    subscriptionLineId:
      !occupiesSeat && draft.occupiesSeat !== original.occupiesSeat
        ? null
        : (draft.subscriptionLineId ?? null) === (original.subscriptionLineId ?? null)
          ? (latest.subscriptionLineId ?? null)
          : (draft.subscriptionLineId ?? null)
  }
}
