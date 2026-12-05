import type { SetupWarning } from '../overview-model'

export const SETUP_WARNING = {
  MISSING_HEAD: 'MISSING_HEAD',
  MISSING_IT_ADMIN: 'MISSING_IT_ADMIN',
  MISSING_COST_CENTER: 'MISSING_COST_CENTER'
} as const satisfies { [Code in SetupWarning['code']]: Code }
