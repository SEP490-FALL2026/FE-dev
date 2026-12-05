import type { OnboardingChecklistResponseDtoDataStepsItem } from '~/shared/api/generated/model/onboarding'

type SetupStatus = OnboardingChecklistResponseDtoDataStepsItem['status']

export const SETUP_STATUS = {
  DONE: 'DONE',
  INCOMPLETE: 'INCOMPLETE',
  BLOCKED: 'BLOCKED'
} as const satisfies { [Status in SetupStatus]: Status }
