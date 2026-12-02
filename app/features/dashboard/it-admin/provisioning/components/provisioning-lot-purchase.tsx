import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LicenseLotCreate } from '../../shared/components/license-lot-create'
import { itButtonClass } from '../../shared/components/it-form'

export function ProvisioningLotPurchase({
  planId,
  requestId,
  lotId,
  canAct,
  canCreate,
  onCreated,
  onOpenLot
}: {
  planId: string
  requestId: string
  lotId: string
  canAct: boolean
  canCreate: boolean
  onCreated: (id: string) => void
  onOpenLot: () => void
}) {
  const { t } = useTranslation('itInventory')
  const [creating, setCreating] = useState(false)
  return (
    <section className='space-y-3'>
      {canCreate && (
        <button type='button' className={itButtonClass} disabled={!canAct} onClick={() => setCreating(true)}>
          {t('createRequestLot')}
        </button>
      )}
      {lotId && (
        <button type='button' className={itButtonClass} onClick={onOpenLot}>
          {t('openKeys')}
        </button>
      )}
      {creating && (
        <LicenseLotCreate
          planId={planId}
          requestId={requestId}
          canCreate={canAct}
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false)
            onCreated(id)
            onOpenLot()
          }}
        />
      )}
    </section>
  )
}
