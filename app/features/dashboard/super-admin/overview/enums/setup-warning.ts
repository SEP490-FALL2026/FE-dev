import type { OnboardingChecklistResponseDtoDataStepsItem } from '~/shared/api/generated/model/onboarding'

export type SetupWarning = NonNullable<
  Extract<OnboardingChecklistResponseDtoDataStepsItem, { warnings?: unknown[] }>['warnings']
>[number]
