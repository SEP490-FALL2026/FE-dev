import { Check, CircleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { PreviewResponseDtoDataPreview } from '~/shared/api/generated/model'
import { RequestMoney } from '~/entities/request/components/request-money'
import { REQUEST_COST_BASIS } from '~/entities/request/enums/request-cost-basis'
import { REQUEST_LIMIT_EXEMPTION } from '~/entities/request/enums/request-limit-exemption'
import { useDashboardFormat } from '../../../dashboard-ui'

export function LiveRequestPreview({
  preview,
  termAsked,
  sharedTaxNote = false,
  children
}: {
  preview: PreviewResponseDtoDataPreview
  termAsked: boolean
  sharedTaxNote?: boolean
  children?: ReactNode
}) {
  const { t } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const { formatDate } = useDashboardFormat()
  const basis = preview.costEstimate.basis
  const priced = basis === REQUEST_COST_BASIS.PROFILE || basis === REQUEST_COST_BASIS.NO_PROFILE
  const exempt = preview.limitExemption === REQUEST_LIMIT_EXEMPTION.TRANSFER_GRACE
  const refusal = preview.limits.refusal
  const StateIcon = preview.canSubmit ? Check : CircleAlert
  return (
    <li className='min-w-0 py-4 first:pt-0 @3xl:first:pt-4'>
      <div className='grid min-w-0 items-start gap-3 @3xl:grid-cols-[minmax(0,1fr)_7rem_12rem_8rem] @3xl:gap-5'>
        <div className='min-w-0'>
          <h4 className='break-words text-sm font-semibold'>{preview.plan.applicationName}</h4>
          <p className='mt-1 break-words text-sm text-muted-foreground'>{preview.plan.planName}</p>
        </div>
        <div className='flex items-baseline justify-between gap-3 text-sm @3xl:block @3xl:text-right'>
          <span className='text-muted-foreground @3xl:sr-only'>{t('previewSummary.duration')}</span>
          <span className='tabular-nums'>
            {!termAsked
              ? t('previewSummary.oneTime')
              : preview.termMonths === null
                ? flow('longTerm')
                : flow('monthsValue', { count: preview.termMonths })}
          </span>
        </div>
        <div className='flex min-w-0 items-baseline justify-between gap-3 text-sm @3xl:block @3xl:text-right'>
          <span className='text-muted-foreground @3xl:sr-only'>{t('estimatedCost')}</span>
          <span className='min-w-0 break-words font-medium'>
            {priced ? (
              <RequestMoney value={preview.costEstimate.estimatedCost} />
            ) : (
              flow(
                basis === REQUEST_COST_BASIS.NO_PRICE
                  ? 'costBasis.NO_PRICE'
                  : basis === REQUEST_COST_BASIS.NOT_APPLICABLE
                    ? 'costBasis.NOT_APPLICABLE'
                    : 'unknown'
              )
            )}
          </span>
        </div>
        <div className='flex @3xl:justify-end'>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium ${preview.canSubmit ? 'text-success-ink' : 'text-warning-ink'}`}
          >
            <StateIcon aria-hidden='true' className='size-3.5 shrink-0' strokeWidth={1.5} />
            {t(preview.canSubmit ? 'previewSummary.ready' : 'previewSummary.needsReview')}
          </span>
        </div>
      </div>
      <div className='space-y-2 text-sm text-warning-ink [&:not(:empty)]:mt-3'>
        {!sharedTaxNote && basis === REQUEST_COST_BASIS.NO_PROFILE && (
          <p className='text-xs text-muted-foreground'>{flow('costBasis.NO_PROFILE')}</p>
        )}
        {preview.cost?.termCutAt && (
          <p role='status'>{flow('termCutAt', { date: formatDate(preview.cost.termCutAt) })}</p>
        )}
        {exempt && (
          <div role='status' className='space-y-1 text-primary-ink'>
            <p className='font-medium'>{flow('personnel.exemption')}</p>
            <p>{flow('personnel.exemptionHint')}</p>
          </div>
        )}
        {preview.existingAccess && !exempt && <p role='status'>{flow('existingAccess')}</p>}
        {refusal && refusal !== 'OPEN_LIMIT_REACHED' && (
          <p role='status'>{flow(refusal, { defaultValue: flow('unknown') })}</p>
        )}
        {preview.limits.openRequestId && (
          <Link
            className='inline-flex min-h-11 items-center text-primary-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
            to={{ search: new URLSearchParams({ tab: 'request-detail', id: preview.limits.openRequestId }).toString() }}
          >
            {flow('openRequest')}
          </Link>
        )}
      </div>
      {children}
    </li>
  )
}
