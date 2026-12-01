import { useTranslation } from 'react-i18next'
import type { PurchaseInvoiceSubmitBodyDtoLink } from '~/shared/api/generated/model/purchase-invoices'
import { itButtonClass } from './it-form'

export function InvoiceSourceLink({ link, month }: { link: PurchaseInvoiceSubmitBodyDtoLink; month?: string }) {
  const { t } = useTranslation('itInvoices')
  const params = new URLSearchParams({ tab: 'purchase-invoices', view: 'new' })
  for (const [key, value] of Object.entries(link)) {
    if (Array.isArray(value)) value.forEach((id) => params.append(key, id))
    else if (value) params.set(key, value)
  }
  if (month) params.set('servicePeriodMonth', month)
  return (
    <a className={itButtonClass} href={`/dashboard/it-admin?${params}`}>
      {t('submit')}
    </a>
  )
}
