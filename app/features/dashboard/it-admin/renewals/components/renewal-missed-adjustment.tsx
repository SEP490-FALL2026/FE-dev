import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionRenewalMissedAdjustmentKpiGet } from '~/shared/api/generated/operations/subscription-renewals/subscription-renewal-missed-adjustment-kpi-get'
import { useSubscriptionGet } from '~/shared/api/generated/operations/subscriptions/subscription-get'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { ItField, itInputClass, itButtonClass } from '../../shared/components/it-form'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'

export function RenewalMissedAdjustment({ subscriptionId }: { subscriptionId: string }) {
  const { t, i18n } = useTranslation('itInventory')
  const { formatNumber, formatMonthYear } = useWorkspaceFormat()
  const [draft, setDraft] = useState([''])
  const [months, setMonths] = useState<string[]>()
  const valid =
    draft.length >= 1 &&
    draft.length <= 24 &&
    draft.every((month) => /^\d{4}-(0[1-9]|1[0-2])$/.test(month)) &&
    new Set(draft).size === draft.length
  const query = useSubscriptionRenewalMissedAdjustmentKpiGet(
    subscriptionId,
    { months: months ?? [] },
    { query: { enabled: !!months?.length } }
  )
  const subscription = useSubscriptionGet(subscriptionId)
  const report = query.data?.data?.kpi
  return (
    <section className='space-y-4'>
      <h2 className='font-semibold'>{t('kpi')}</h2>
      <form
        className='space-y-3'
        onSubmit={(event) => {
          event.preventDefault()
          if (valid && !query.isFetching) setMonths(draft.map((month) => `${month}-01`))
        }}
      >
        <fieldset className='space-y-3'>
          <legend>{t('kpiMonths')}</legend>
          {draft.map((month, index) => (
            <div key={index} className='flex items-end gap-3'>
              <ItField label={t('month')}>
                <input
                  type='month'
                  required
                  value={month}
                  onChange={(event) =>
                    setDraft((previous) =>
                      previous.map((value, position) => (index === position ? event.target.value : value))
                    )
                  }
                  className={itInputClass}
                />
              </ItField>
              {draft.length > 1 && (
                <button
                  type='button'
                  className={itButtonClass}
                  onClick={() => setDraft((previous) => previous.filter((_, position) => position !== index))}
                >
                  {t('removeMonth')}
                </button>
              )}
            </div>
          ))}
        </fieldset>
        <div className='flex flex-wrap gap-2'>
          <button
            type='button'
            className={itButtonClass}
            disabled={draft.length >= 24}
            onClick={() => setDraft((previous) => [...previous, ''])}
          >
            {t('addMonth')}
          </button>
          <button className={itButtonClass} disabled={!valid || query.isFetching} aria-busy={query.isFetching}>
            {t('kpiLoad')}
          </button>
        </div>
      </form>
      {months && (
        <ItQueryState query={query}>
          {report ? (
            <>
              <dl className='grid gap-3 sm:grid-cols-2'>
                <div>
                  <dt>{t('held')}</dt>
                  <dd className='text-right font-mono tabular-nums'>{formatNumber(report.totalSeatMonths)}</dd>
                </div>
                <div>
                  <dt>{t('cost')}</dt>
                  <dd className='text-right font-mono tabular-nums'>
                    {formatDecimalMoney(report.totalAmount, i18n.language) ?? t('unknown')}
                  </dd>
                </div>
              </dl>
              {Object.entries(report.linesById).map(([id, line]) => (
                <article key={id} className='space-y-2 rounded-md border border-border p-3'>
                  <h3 className='font-medium'>
                    {subscription.data?.data?.lines.find((item) => item.id === id)?.plan.name ?? line.planId}
                  </h3>
                  {Object.entries(line.monthsByMonth).map(([month, entry]) => (
                    <p key={month} className='flex flex-wrap justify-between gap-3 text-sm'>
                      <span>{formatMonthYear(month)}</span>
                      <span className='text-right font-mono tabular-nums'>
                        {formatNumber(entry.seatMonths)} ·{' '}
                        {formatDecimalMoney(entry.amount, i18n.language) ?? t('unknown')}
                      </span>
                    </p>
                  ))}
                </article>
              ))}
            </>
          ) : (
            <ItEmpty />
          )}
        </ItQueryState>
      )}
    </section>
  )
}
