import { useTranslation } from 'react-i18next'
import { useItFormat as useDashboardFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'

export type ItHandoverSummary = {
  state: string
  subscriptions: number
  applications: number
  workspaces?: number
  licenseLots?: number
  handedOver: {
    at: string
    toItAdminEmployeeId: string
    subscriptions: number
    applications: number
    workspaces?: number
    licenseLots?: number
  } | null
}

/** IT can read handover progress; only Super Admin may transfer responsibility. */
export function ItHandoverPanel({ handover }: { handover: ItHandoverSummary }) {
  const { t: translate } = useTranslation('itAdmin')
  const { formatDateTime } = useDashboardFormat()
  return (
    <section className='space-y-2 rounded-lg border border-border bg-surface p-4 text-sm'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h3 className='font-semibold [text-wrap:balance]'>{translate('itHandover.title')}</h3>
        <span className={handover.state === 'PENDING' ? 'text-warning' : 'text-success-ink'}>
          {translate(`itHandover.states.${handover.state}`, { defaultValue: translate('itHandover.states.UNKNOWN') })}
        </span>
      </div>
      <p className='font-mono tabular-nums'>
        {translate('itHandover.remaining', {
          subscriptions: handover.subscriptions,
          applications: handover.applications,
          workspaces: handover.workspaces ?? 0,
          licenseLots: handover.licenseLots ?? 0
        })}
      </p>
      {handover.handedOver && (
        <p className='text-muted-foreground'>
          {translate('itHandover.done', {
            at: formatDateTime(handover.handedOver.at),
            subscriptions: handover.handedOver.subscriptions,
            applications: handover.handedOver.applications,
            workspaces: handover.handedOver.workspaces ?? 0,
            licenseLots: handover.handedOver.licenseLots ?? 0
          })}
        </p>
      )}
      <p className='text-muted-foreground [text-wrap:pretty]'>{translate('itHandover.hint')}</p>
    </section>
  )
}
