export { GhostSeatDecisionBodyDtoChoice as GHOST_CHOICE } from '~/shared/api/generated/model/ghost-seats/ghostSeatDecisionBodyDtoChoice'
export { RecommendationResponseDtoDataRecommendationConfidence as GHOST_CONFIDENCE } from '~/shared/api/generated/model/ghost-seats/recommendationResponseDtoDataRecommendationConfidence'
export { QueuePageResponseDtoDataItemsItemState as GHOST_STATE } from '~/shared/api/generated/model/ghost-seats/queuePageResponseDtoDataItemsItemState'

export { RecommendationResponseDtoDataRecommendationGroup as GHOST_GROUP } from '~/shared/api/generated/model/ghost-seats/recommendationResponseDtoDataRecommendationGroup'
export { RecommendationResponseDtoDataRecommendationCloseReason as GHOST_CLOSE_REASON } from '~/shared/api/generated/model/ghost-seats/recommendationResponseDtoDataRecommendationCloseReason'
// The API defines usageLabels as string[] and documents these labels in usage-ghost-seats.md.
export const GHOST_USAGE_LABEL = {
  OTHER_ACCOUNT: 'OTHER_ACCOUNT',
  LOW_CONFIDENCE: 'LOW_CONFIDENCE',
  DEVICE: 'P-05'
} as const
