import { useTranslation } from 'react-i18next'
import type { AccessRequestResponseDtoDataRequestPlanSwitch } from '~/shared/api/generated/model/access-requests'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'

type Props =
  | {
      request: { plan: { planName: string } | null; planSwitch?: AccessRequestResponseDtoDataRequestPlanSwitch }
      value?: never
    }
  | { request?: never; value: AccessRequestResponseDtoDataRequestPlanSwitch }

export function RequestPlanSwitch({ request, value }: Props) {
  const { t, i18n } = useTranslation('requestFlow')
  const change = request?.planSwitch ?? value
  if (!change) return null
  const targetPlan = request?.plan?.planName

  const price = change.fromMonthlyPrice && formatDecimalMoney(change.fromMonthlyPrice, i18n.language)
  const paidThrough =
    change.fromPaidThroughOn &&
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'short', timeZone: 'UTC' }).format(
      new Date(change.fromPaidThroughOn)
    )

  if (!request)
    return (
      <section className='min-w-0 space-y-2 border-t border-border/60 pt-4' aria-label={t('planSwitch.title')}>
        <h3 className='font-semibold [overflow-wrap:anywhere]'>
          {t('planSwitch.replaces', { name: change.fromPlan.name })}
        </h3>
        {price && (
          <p className='text-right font-mono text-sm tabular-nums'>{t('planSwitch.monthlyPrice', { amount: price })}</p>
        )}
        {paidThrough && (
          <p className='text-sm text-muted-foreground'>{t('planSwitch.paidThrough', { date: paidThrough })}</p>
        )}
        {change.outcome && <p className='text-sm'>{t(`planSwitch.detailOutcomes.${change.outcome}`)}</p>}
      </section>
    )

  return (
    <div className='space-y-2 rounded-lg border border-border/70 bg-surface p-4 text-sm'>
      <div className='flex flex-wrap items-center gap-2'>
        <p className='font-semibold'>{t('planSwitch.title')}</p>
        {change.outcome && (
          <span className='rounded-md bg-surface-subtle px-2 py-1 text-xs text-muted-foreground'>
            {t(`planSwitch.outcomes.${change.outcome}`)}
          </span>
        )}
      </div>
      <dl className='grid gap-2 sm:grid-cols-2'>
        <div className='min-w-0'>
          <dt className='text-xs text-muted-foreground'>{t('planSwitch.previous')}</dt>
          <dd className='break-words'>{change.fromPlan.name}</dd>
          {(price || paidThrough) && (
            <dd className='flex flex-wrap gap-x-3 text-xs text-muted-foreground'>
              {price && <span>{t('planSwitch.monthlyPrice', { amount: price })}</span>}
              {paidThrough && <span>{t('planSwitch.paidThrough', { date: paidThrough })}</span>}
            </dd>
          )}
        </div>
        {targetPlan && (
          <div className='min-w-0'>
            <dt className='text-xs text-muted-foreground'>{t('planSwitch.requested')}</dt>
            <dd className='break-words'>{targetPlan}</dd>
          </div>
        )}
      </dl>
      <p className='text-xs text-muted-foreground'>{t('planSwitch.budget')}</p>
    </div>
  )
}
