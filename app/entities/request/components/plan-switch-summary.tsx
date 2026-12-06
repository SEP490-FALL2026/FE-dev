import { useTranslation } from 'react-i18next'
import type { AccessRequestResponseDtoDataRequestPlanSwitch } from '~/shared/api/generated/model/access-requests'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { formatMoney } from '~/shared/lib/money'

export function PlanSwitchSummary({
  change,
  onOpenRevocation
}: {
  change: AccessRequestResponseDtoDataRequestPlanSwitch
  onOpenRevocation?: (taskId: string) => void
}) {
  const { t: translate, i18n } = useTranslation('requestFlow')
  const { formatDate } = useWorkspaceFormat()
  if (!change) return null
  return (
    <section className='min-w-0 space-y-3 rounded-lg border border-border bg-surface p-4'>
      <h2 className='text-sm font-semibold'>{translate('planSwitch.title')}</h2>
      <p className='truncate text-sm' title={change.fromPlan.name}>
        {translate('planSwitch.from', { name: change.fromPlan.name })}
      </p>
      <dl className='grid gap-3 text-sm sm:grid-cols-2'>
        {change.fromMonthlyPrice && (
          <div>
            <dt className='text-xs text-muted-foreground'>{translate('planSwitch.oldPrice')}</dt>
            <dd className='mt-1 text-right font-mono tabular-nums'>
              {formatMoney(change.fromMonthlyPrice, i18n.language)}
            </dd>
          </div>
        )}
        {change.fromPaidThroughOn && (
          <div>
            <dt className='text-xs text-muted-foreground'>{translate('planSwitch.paidThroughLabel')}</dt>
            <dd className='mt-1 text-right font-mono tabular-nums'>{formatDate(change.fromPaidThroughOn)}</dd>
          </div>
        )}
      </dl>
      <p className='text-sm text-muted-foreground'>
        {translate(`planSwitch.outcomes.${change.outcome ?? 'PENDING'}`, {
          defaultValue: translate('planSwitch.unknown')
        })}
      </p>
      {change.revocationTaskId && onOpenRevocation && (
        <button
          type='button'
          className='min-h-11 rounded-md px-3 text-sm text-primary-ink hover:bg-primary-soft'
          onClick={() => onOpenRevocation(change.revocationTaskId!)}
        >
          {translate('planSwitch.openRevocation')}
        </button>
      )}
    </section>
  )
}
