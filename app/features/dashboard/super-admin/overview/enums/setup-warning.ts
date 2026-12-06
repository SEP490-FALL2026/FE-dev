import type { OnboardingChecklistResponseDtoDataStepsItem } from '~/shared/api/generated/model/onboarding'

export type SetupWarning = NonNullable<
  Extract<OnboardingChecklistResponseDtoDataStepsItem, { warnings?: unknown[] }>['warnings']
>[number]

export const SETUP_WARNING = {
  MISSING_HEAD: 'MISSING_HEAD',
  MISSING_IT_ADMIN: 'MISSING_IT_ADMIN',
  MISSING_COST_CENTER: 'MISSING_COST_CENTER'
} as const satisfies Record<SetupWarning['code'], SetupWarning['code']>
