import { ItEvidenceFiles } from '../../shared/components/it-evidence-files'
import { ItDetailDialog } from '../../shared/components/it-detail-dialog'
import type { SubscriptionResponseDtoData } from '~/shared/api/generated/model/subscriptions'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useItFormat as useWorkspaceFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'
import { itButtonClass } from '../../shared/components/it-form'
import { SeatLedger } from './seat-ledger'
import { SubscriptionLineEditor } from './subscription-line-editor'
import { SubscriptionLinePriceDialog } from './subscription-line-price-dialog'
import { SeatCorrectionDialog } from './seat-correction-dialog'
import { SeatReductionDialog } from './seat-reduction-dialog'
import { SeatPurchaseDialog } from './seat-purchase-dialog'
import { SubscriptionLineActions, type SubscriptionLineAction } from './subscription-line-actions'

type LineDialogState = { mode: SubscriptionLineAction; lineId: string } | null

export function SubscriptionLines({
  subscription,
  canEdit
}: {
  subscription: NonNullable<SubscriptionResponseDtoData>
  canEdit: boolean
}) {
  const { t, i18n } = useTranslation('itInventory')
  const { formatNumber } = useWorkspaceFormat()
  const [ledger, setLedger] = useState('')
  const ledgerTrigger = useRef<HTMLButtonElement>(null)
  const [adding, setAdding] = useState(false)
  const [purchasing, setPurchasing] = useState('')
  const [dialog, setDialog] = useState<LineDialogState>(null)
  const hasMissingVersion = subscription.lines.some((line) => !line.updatedAt)
  const activeDialogLine = dialog ? subscription.lines.find((line) => line.id === dialog.lineId) : undefined
  return (
    <section className='space-y-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h2 className='font-semibold'>{t('lines')}</h2>
        {subscription.status === 'ACTIVE' && (
          <button
            type='button'
            className={itButtonClass}
            disabled={!canEdit || subscription.lines.length >= 20}
            onClick={() => setAdding(true)}
          >
            {t('addLine')}
          </button>
        )}
      </div>
      {hasMissingVersion && (
        <p role='status' className='text-sm text-muted-foreground'>
          {t('versionMissing')}
        </p>
      )}
      {subscription.lines.map((line) => {
        const lineEditable = canEdit && !line.closedOn && subscription.status === 'ACTIVE' && Boolean(line.updatedAt)
        const priceEditable =
          canEdit &&
          !line.closedOn &&
          (subscription.status === 'ACTIVE' || subscription.status === 'DRAFT') &&
          Boolean(line.updatedAt)
        return (
          <article key={line.id} className='space-y-3 rounded-lg border border-border p-4'>
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <h3 className='font-semibold'>{line.plan.name}</h3>
              <span className='text-sm text-muted-foreground'>{t(line.closedOn ? 'closed' : 'active')}</span>
            </div>
            <dl className='grid gap-3 sm:grid-cols-2 lg:grid-cols-5'>
              {[
                [t('price'), formatDecimalMoney(line.monthlyUnitPrice, i18n.language) ?? t('unknown')],
                [t('quantity'), formatNumber(line.seatsToday)],
                [t('assigned'), formatNumber(line.assignedToday)],
                [t('free'), formatNumber(line.freeToday)],
                [t('minimum'), line.minimumSeats === null ? t('unknown') : formatNumber(line.minimumSeats)]
              ].map(([label, value]) => (
                <div key={label} className='flex flex-col justify-between rounded-md bg-surface-subtle/40 px-3 py-2'>
                  <dt className='text-xs text-muted-foreground'>{label}</dt>
                  <dd className='mt-1 text-right font-mono text-sm font-medium tabular-nums'>{value}</dd>
                </div>
              ))}
            </dl>
            <div className='flex flex-wrap items-center gap-2'>
              <button
                type='button'
                className={itButtonClass}
                aria-haspopup='dialog'
                onClick={(event) => {
                  ledgerTrigger.current = event.currentTarget
                  setLedger(line.id)
                }}
              >
                {t('ledger')}
              </button>
              {!line.closedOn && subscription.status === 'ACTIVE' && subscription.seatCounting === 'FIXED' && (
                <button type='button' className={itButtonClass} onClick={() => setPurchasing(line.id)}>
                  {t('buySeats')}
                </button>
              )}
              <SubscriptionLineActions
                subscriptionId={subscription.id}
                lineId={line.id}
                canEditPrice={priceEditable}
                canEdit={lineEditable}
                onAction={(mode) => setDialog({ mode, lineId: line.id })}
              />
            </div>
          </article>
        )
      })}
      {ledger && (
        <ItDetailDialog title={t('ledger')} returnFocusRef={ledgerTrigger} onClose={() => setLedger('')}>
          <div className='space-y-4'>
            <SeatLedger lineId={ledger} subscriptionId={subscription.id} />
            <ItEvidenceFiles ownerKind='SUBSCRIPTION_LINE' ownerId={ledger} />
          </div>
        </ItDetailDialog>
      )}
      {adding && (
        <SubscriptionLineEditor subscription={subscription} canEdit={canEdit} onClose={() => setAdding(false)} />
      )}
      {purchasing && (
        <SeatPurchaseDialog subscription={subscription} lineId={purchasing} onClose={() => setPurchasing('')} />
      )}
      {dialog?.mode === 'price' && activeDialogLine && (
        <SubscriptionLinePriceDialog
          subscription={subscription}
          line={activeDialogLine}
          canEdit={canEdit}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.mode === 'correction' && activeDialogLine && (
        <SeatCorrectionDialog
          subscription={subscription}
          line={activeDialogLine}
          canEdit={canEdit}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.mode === 'reduction' && activeDialogLine && (
        <SeatReductionDialog
          subscription={subscription}
          line={activeDialogLine}
          canEdit={canEdit}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  )
}
