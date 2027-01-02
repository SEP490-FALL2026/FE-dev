import axios from 'axios'

const requestErrors = {
  'ACCESS_REQUEST.HOLDS_OTHER_PLAN': 'planSwitch.errors.held',
  'ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN': 'planSwitch.errors.open',
  'ACCESS_REQUEST.SWITCH_SOURCE_INVALID': 'planSwitch.errors.invalid',
  'ACCESS_REQUEST.SWITCH_SOURCE_BUSY': 'planSwitch.errors.busy',
  'RENEWAL_REQUEST.SWITCH_PENDING': 'planSwitch.errors.renewal',
  'ACCESS_REQUEST.REPLY_NOTE_REQUIRED': 'ticket.replyRequired',
  'ACCESS_REQUEST.NOT_PRICEABLE': 'ticket.priceRequired',
  'SPEND.REPLY_NOTE_NOT_IN_BATCH': 'ticket.error',
  'REQUEST_TICKET.ITEMS_REFUSED': 'ticket.allOrNothing',
  'REQUEST_TICKET.TOO_MANY_ITEMS': 'ticket.description',
  'REQUEST_TICKET.NOT_FOUND': 'ticket.loadError',
  'REQUEST_TICKET.NOT_REQUESTER': 'ticket.error',
  'DEPARTMENT_SOFTWARE.PROPOSAL_ALREADY_OPEN': 'departmentSoftware.duplicate',
  'DEPARTMENT_SOFTWARE.ALREADY_IN_CATALOG': 'departmentSoftware.inCatalog',
  'DEPARTMENT_SOFTWARE.ALREADY_LISTED': 'departmentSoftware.alreadyListed',
  'DEPARTMENT_SOFTWARE.NOT_IN_CATALOG': 'departmentSoftware.notInCatalog',
  'ACCESS_REQUEST.OPEN_REQUEST_EXISTS': 'HAS_OPEN_REQUEST',
  'ACCESS_REQUEST.WITHDRAWAL_AFTER_DECISION': 'withdrawalAfterDecision',
  'ACCESS_REQUEST.ALREADY_HOLDS_ACCESS': 'existingAccess',
  'ACCESS_REQUEST.TERM_REQUIRED': 'termRefusal.TERM_REQUIRED',
  'ACCESS_REQUEST.TERM_MONTHS_OUT_OF_RANGE': 'termRefusal.TERM_MONTHS_OUT_OF_RANGE',
  'ACCESS_REQUEST.TERM_NOT_ASKED': 'termRefusal.TERM_NOT_ASKED',
  'ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED': 'termRefusal.TERM_LONG_TERM_NOT_ALLOWED',
  'ACCESS_REQUEST.TERM_CONTRACT_ENDED': 'termRefusal.TERM_CONTRACT_ENDED',
  'ACCESS_REQUEST.K1_ANNUAL_TERM_FIXED': 'termRefusal.K1_ANNUAL_TERM_FIXED',
  'ACCESS_REQUEST.K1_ANNUAL_CONTRACT_TOO_SHORT': 'termRefusal.K1_ANNUAL_CONTRACT_TOO_SHORT',
  'ACCESS_REQUEST.PLAN_BOUND_TO_DEVICE': 'planBoundToDevice',
  'EMPLOYEE.NOT_STARTED': 'employeeNotStarted',
  'RENEWAL_REQUEST.WINDOW_NOT_OPEN': 'renewalWindowUnknown',
  'RENEWAL_REQUEST.ASSIGNMENT_NOT_RENEWABLE': 'renewalNotAllowed',
  'RENEWAL_REQUEST.ALREADY_REQUESTED': 'renewalAlreadyRequested',
  'ACCESS_REQUEST.GRANT_RUNNING': 'grantRunning',
  'ACCESS_REQUEST.GRANT_COMPLETED': 'grantCompleted',
  'ACCESS_REQUEST.SOFTWARE_IN_CATALOG': 'softwareInCatalog',
  'ACCESS_REQUEST.STEP_NOT_PENDING': 'stepNotPending',
  'SPEND.SUPPLEMENT_TERM_MONTHS_OUT_OF_RANGE': 'termRefusal.TERM_MONTHS_OUT_OF_RANGE',
  'SPEND.SUPPLEMENT_TERM_NOT_REDUCED': 'supplementTermNotReduced',
  'SPEND.SUPPLEMENT_TERM_NOT_ASKED': 'supplementTermNotAsked',
  'BUDGET.CYCLE_NOT_FOUND': 'cycleRequired',
  'SPEND.RECHECKED_RETURNED_TO_HEAD': 'returned',
  'SPEND.RECHECKED_RETURNED_TO_REQUESTER': 'returned',
  'SPEND.RESERVE_NOT_PENDING': 'reserveNotAllowed',
  'SPEND.RESERVE_CONFIRMER_IS_BENEFICIARY': 'reserveNotAllowed',
  'SPEND.OWN_REQUEST': 'reserveNotAllowed'
} as const

export function requestContractErrorKey(error: unknown) {
  const code = axios.isAxiosError<{ error?: { code?: string } }>(error) ? error.response?.data.error?.code : undefined
  return code && Object.hasOwn(requestErrors, code) ? requestErrors[code as keyof typeof requestErrors] : undefined
}
