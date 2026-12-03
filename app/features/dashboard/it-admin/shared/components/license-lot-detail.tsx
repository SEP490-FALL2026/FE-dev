import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLicenseLotGet } from '~/shared/api/generated/operations/license-lots'
import { usePlanGet } from '~/shared/api/generated/operations/plans/plan-get'
import { useApplicationGet } from '~/shared/api/generated/operations/applications/application-get'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { formatDecimalMoney } from '~/shared/lib/format-decimal-money'
import { useItFormat as useWorkspaceFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { ItQueryState } from './it-query-state'
import { itButtonClass } from './it-form'
import { CatalogKeyVault } from './catalog-key-vault'
import { LicenseLotEditor } from './license-lot-editor'
import { InvoiceSourceLink } from './invoice-source-link'

export function LicenseLotDetail({ id }: { id: string }) {
  const { t, i18n } = useTranslation('itInventory')
  const { formatNumber, formatDate } = useWorkspaceFormat()
  const query = useLicenseLotGet(id, { query: { staleTime: 0 } })
  const lot = query.data?.data
  const me = useMeGet()
  const plan = usePlanGet(lot?.plan.id ?? '', { query: { enabled: !!lot } })
  const application = useApplicationGet(plan.data?.data?.applicationId ?? '', {
    query: { enabled: !!plan.data?.data?.applicationId }
  })
  const [editing, setEditing] = useState(false)
  const canEdit =
    !me.isError &&
    me.data?.data?.roles.includes('IT_ADMIN') === true &&
    !query.isError &&
    !query.isFetching &&
    !!lot &&
    lot.responsibleItAdminEmployeeId === me.data.data.employee.id
  return (
    <ItQueryState query={query}>
      {lot && (
        <section className='space-y-4'>
          <h2 className='font-semibold'>
            {lot.plan.name} · {formatDate(lot.purchasedOn)}
          </h2>
          <p>
            {t(`purposes.${lot.purpose}`)} · {lot.contract?.name ?? t('noContract')}
          </p>
          <p className='text-sm text-muted-foreground'>
            {t('responsible')}: {lot.responsibleItAdminEmployeeId ?? t('unknown')}
          </p>
          <dl className='grid gap-3 sm:grid-cols-3'>
            {[
              [t('licenseCount'), formatNumber(lot.licenseCount)],
              [t('assigned'), formatNumber(lot.assigned)],
              [t('lotFree'), formatNumber(lot.free)],
              [t('keysInStore'), formatNumber(lot.keysInStore)],
              [t('grantable'), lot.grantable === null ? t('unknown') : formatNumber(lot.grantable)],
              [t('unitPrice'), formatDecimalMoney(lot.unitPrice, i18n.language) ?? t('unknown')]
            ].map(([label, value]) => (
              <div key={label}>
                <dt className='text-sm text-muted-foreground'>{label}</dt>
                <dd className='text-right font-mono tabular-nums'>{value}</dd>
              </div>
            ))}
          </dl>
          <p className='text-sm text-muted-foreground'>{t('reserved')}</p>
          {lot.note && <p className='break-words text-sm'>{lot.note}</p>}
          <button
            type='button'
            className={itButtonClass}
            disabled={!canEdit || !application.data?.data?.vendor}
            onClick={() => setEditing(true)}
          >
            {t('editLot')}
          </button>
          {!canEdit && <p className='text-sm text-muted-foreground'>{t('readOnly')}</p>}
          <CatalogKeyVault licenseLotId={id} />
          <InvoiceSourceLink link={{ licenseLotId: id }} />
          {editing && application.data?.data?.vendor && (
            <LicenseLotEditor
              lot={lot}
              vendorId={application.data.data.vendor.id}
              canEdit={canEdit}
              onClose={() => setEditing(false)}
            />
          )}
        </section>
      )}
    </ItQueryState>
  )
}
