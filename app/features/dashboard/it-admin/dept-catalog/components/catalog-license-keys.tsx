import { useTranslation } from 'react-i18next'
import { CatalogLicenseLots } from '../../shared/components/catalog-license-lots'
import { itButtonClass } from '../../shared/components/it-form'
export { CatalogKeyVault } from '../../shared/components/catalog-key-vault'

export function CatalogLicenseKeys({ planId, onBack }: { planId: string; onBack?: () => void }) {
  const { t } = useTranslation('itCatalog')
  return (
    <section className='space-y-4'>
      {onBack && (
        <button type='button' className={itButtonClass} onClick={onBack}>
          {t('detailBack')}
        </button>
      )}
      <CatalogLicenseLots planId={planId} />
    </section>
  )
}
