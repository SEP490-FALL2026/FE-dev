import { useTranslation } from 'react-i18next'
import type { AccessRequestResponseDtoDataRequest } from '~/shared/api/generated/model/access-requests'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'

export function RequestPlanSwitch({ value }: { value: AccessRequestResponseDtoDataRequest['planSwitch'] }) {
  const { t, i18n } = useTranslation('requestFlow')
  const { formatDate } = useWorkspaceFormat()
  if (!value) return null
  return (
    <section className='min-w-0 space-y-2 border-t border-border/60 pt-4' aria-label={t('planSwitch.title')}>
      <h3 className='font-semibold [overflow-wrap:anywhere]'>
        {t('planSwitch.replaces', { name: value.fromPlan.name })}
      </h3>
      {value.fromMonthlyPrice !== null && (
        <p className='text-right font-mono text-sm tabular-nums'>
          {t('planSwitch.monthlyPrice', {
            amount:
              formatDecimalMoney(value.fromMonthlyPrice, i18n.resolvedLanguage === 'en' ? 'en-US' : 'vi-VN') ??
              t('unknown')
          })}
        </p>
      )}
      {value.fromPaidThroughOn && (
        <p className='text-sm text-muted-foreground'>
          {t('planSwitch.paidThrough', { date: formatDate(value.fromPaidThroughOn) })}
        </p>
      )}
      {value.outcome && (
        <p className='text-sm'>{t(`planSwitch.outcomes.${value.outcome}`, { defaultValue: t('unknown') })}</p>
      )}
    </section>
  )
}
