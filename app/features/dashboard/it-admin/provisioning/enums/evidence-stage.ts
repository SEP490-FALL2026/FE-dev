export { EvidenceFileListResponseDtoDataItemsItemStage as EvidenceStage } from '~/shared/api/generated/model/provisioning-tasks/evidenceFileListResponseDtoDataItemsItemStage'

export const EvidencePurpose = {
  COMPLETION: 'PROVISIONING_EVIDENCE',
  ACCESS_CUT: 'ACCESS_CUT_EVIDENCE'
} as const
export type EvidencePurpose = (typeof EvidencePurpose)[keyof typeof EvidencePurpose]
