import axios from 'axios'
import type { FormIssue } from '~/shared/lib/form-validation'

export function validationIssues(error: unknown): FormIssue[] {
  const issues: unknown = axios.isAxiosError(error) ? error.response?.data?.error?.details?.issues : undefined
  if (!Array.isArray(issues)) return []
  return issues.flatMap((issue: unknown) => {
    if (!issue || typeof issue !== 'object' || !('path' in issue)) return []
    const path =
      typeof issue.path === 'string'
        ? issue.path
        : Array.isArray(issue.path) && issue.path.every((part) => typeof part === 'string' || typeof part === 'number')
          ? issue.path.join('.')
          : ''
    return path ? [{ path, code: 'code' in issue && typeof issue.code === 'string' ? issue.code : 'invalid' }] : []
  })
}
