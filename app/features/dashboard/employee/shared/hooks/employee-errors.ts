import axios from 'axios'
import { validationIssues } from '~/shared/api/validation-issues'
import type { FormIssue } from '~/shared/lib/form-validation'

const errorKeys = {
  'RETURN_REQUEST.ASSIGNMENT_NOT_RETURNABLE': 'accessUnavailable',
  'RENEWAL_REQUEST.ASSIGNMENT_NOT_RENEWABLE': 'accessUnavailable',
  'RETURN_REQUEST.ALREADY_REQUESTED': 'returnPending',
  'RETURN_REQUEST.RENEWAL_PENDING': 'renewalPending',
  'RENEWAL_REQUEST.ALREADY_REQUESTED': 'renewalPending',
  'REQUESTABLE_SOFTWARE.PLAN_NOT_FOUND': 'planUnavailable',
  'ACCESS_REQUEST.NO_DEPARTMENT': 'catalogDepartment',
  'REQUESTABLE_SOFTWARE.NO_DEPARTMENT': 'catalogDepartment',
  'FINANCE.SETUP_INCOMPLETE': 'financeSetup',
  'ACCESS_REQUEST.ALREADY_HOLDS_ACCESS': 'existingAccess',
  'ACCESS_REQUEST.APPLICATION_RETIRED': 'planUnavailable',
  'GROUP_REQUEST.TOO_FEW_LINES': 'groupMinimum',
  'RENEWAL_REQUEST.NOT_HOLDER': 'renewalHolder',
  'REQUEST_PARTY.INELIGIBLE': 'requestParty',
  'SAAS_ISSUE.REOPEN_WINDOW_ENDED': 'reopenExpired',
  'SAAS_ISSUE.OCCURRED_IN_FUTURE': 'issueFuture',
  'SAAS_ISSUE.NO_IT_ADMIN': 'issueNoIt',
  'SAAS_ISSUE.ASSIGNMENT_NOT_OPEN': 'issueAssignmentClosed',
  'SAAS_ISSUE.ASSIGNMENT_NOT_YOURS': 'issueAssignmentOwner',
  'ACCESS_REQUEST.REASON_REQUIRED': 'withdrawReason',
  'GROUP_REQUEST.TOO_MANY_LINES': 'groupMinimum'
} as const

export function getEmployeeError(error: unknown) {
  const response = axios.isAxiosError<{
    error?: {
      code?: string
      requestId?: string
      details?: { retryAfterSeconds?: number; issues?: { path?: unknown }[] }
    }
  }>(error)
    ? error.response
    : undefined
  const code = response?.data?.error?.code ?? ''
  const issues = validationIssues(error)
  const businessIssue: Record<string, FormIssue> = {
    'SAAS_ISSUE.OCCURRED_IN_FUTURE': { path: 'occurredAt', code: 'dateFuture' },
    'SAAS_ISSUE.ASSIGNMENT_NOT_OPEN': { path: 'assignmentId', code: 'choiceUnavailable' },
    'SAAS_ISSUE.ASSIGNMENT_NOT_YOURS': { path: 'assignmentId', code: 'choiceUnavailable' },
    'ACCESS_REQUEST.REASON_REQUIRED': { path: 'reason', code: 'required' }
  }
  if (Object.hasOwn(businessIssue, code)) issues.push(businessIssue[code])
  let key:
    | (typeof errorKeys)[keyof typeof errorKeys]
    | 'unavailable'
    | 'forbidden'
    | 'missing'
    | 'validation'
    | 'conflict'
    | 'rateLimit'
    | 'unknownOutcome' = 'unavailable'
  if (Object.hasOwn(errorKeys, code)) key = errorKeys[code as keyof typeof errorKeys]
  else if (response?.status === 403) key = 'forbidden'
  else if (response?.status === 404) key = 'missing'
  else if (response?.status === 409) key = 'conflict'
  else if (response?.status === 422 || code === 'VALIDATION_ERROR' || response?.status === 400) key = 'validation'
  else if (response?.status === 429) key = 'rateLimit'
  else if (
    axios.isAxiosError(error) &&
    error.config?.method?.toUpperCase() !== 'GET' &&
    (!response || response.status >= 500)
  )
    key = 'unknownOutcome'
  const retryAfter = Number(response?.headers['retry-after'] ?? response?.data?.error?.details?.retryAfterSeconds ?? 60)
  return {
    key,
    status: response?.status,
    fields: issues.map((issue) => issue.path),
    issues,
    requestId: response?.data?.error?.requestId,
    retryAfter: Number.isFinite(retryAfter) ? Math.max(1, retryAfter) : 60
  }
}
