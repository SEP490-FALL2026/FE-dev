import { useTranslation } from 'react-i18next'
import type { PreviewResponseDtoDataPreview } from '~/shared/api/generated/model'
import { EmployeeStatus } from '../../shared/components/employee-api-ui'
import { useDashboardFormat } from '../../../dashboard-ui'
import { RequestCostEstimate } from '~/entities/request/components/request-cost-estimate'
import { Link } from 'react-router'
import { REQUEST_LIMIT_EXEMPTION } from '~/entities/request/enums/request-limit-exemption'
import { REQUEST_WAITING_REASON } from '~/entities/request/enums/request-waiting-reason'

export function LiveRequestPreview({
  preview,
  termAsked
}: {
  preview: PreviewResponseDtoDataPreview
  /** The plan asks for a term of use (every kind except K4). */
  termAsked: boolean
}) {
  const { t: translate } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const { formatDate } = useDashboardFormat()
  return (
    <div className='space-y-4'>
      <p className='truncate' title={preview.plan.applicationName}>
        {preview.plan.applicationName} · {preview.plan.planName}
      </p>
      <RequestCostEstimate estimate={preview.costEstimate} />
      {termAsked && (
        <p className='text-sm text-muted-foreground'>
          {flow('termMonths')}:{' '}
          {preview.termMonths === null ? flow('longTerm') : flow('monthsValue', { count: preview.termMonths })}
        </p>
      )}
      {preview.cost?.termCutAt && (
        <p role='status' className='text-sm text-warning'>
          {flow('termCutAt', { date: formatDate(preview.cost.termCutAt) })}
        </p>
      )}
      <p className='text-sm text-muted-foreground'>
        {flow('limits', {
          open: preview.limits.openNewCount,
          max: preview.limits.openNewMax,
          date: formatDate(preview.limits.resetsOn)
        })}
      </p>
      {preview.limitExemption === REQUEST_LIMIT_EXEMPTION.TRANSFER_GRACE && (
        <div role='status' className='space-y-1 rounded-md bg-primary-soft p-3 text-sm text-primary-ink'>
          <p className='font-medium'>{flow('personnel.exemption')}</p>
          <p>{flow('personnel.exemptionHint')}</p>
        </div>
      )}
      {preview.existingAccess && preview.limitExemption !== REQUEST_LIMIT_EXEMPTION.TRANSFER_GRACE && (
        <p role='status' className='text-sm text-warning'>
          {flow('existingAccess')}
        </p>
      )}
      {preview.limits.refusal && (
        <p role='status' className='text-sm text-warning'>
          {flow(preview.limits.refusal, { defaultValue: flow('unknown') })}
        </p>
      )}
      {preview.limits.openRequestId && (
        <Link
          className='text-sm text-primary-ink underline'
          to={{ search: new URLSearchParams({ tab: 'request-detail', id: preview.limits.openRequestId }).toString() }}
        >
          {flow('openRequest')}
        </Link>
      )}
      {preview.budgetYear !== null && (
        <p className='text-sm text-muted-foreground'>
          {translate('estimatedBudgetYear')}: {preview.budgetYear}
        </p>
      )}
      <ol className='space-y-2'>
        {preview.chain.map((step) => (
          <li key={step.sequence} className='flex flex-wrap items-center justify-between gap-2'>
            <EmployeeStatus value={step.kind} />
            <span className='text-sm'>
              {step.assignee?.fullName ??
                (step.waitingReason === REQUEST_WAITING_REASON.NO_DEPARTMENT_HEAD
                  ? flow('personnel.waitingHead')
                  : translate('awaitingAssignment'))}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
