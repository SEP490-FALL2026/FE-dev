import { Receipt } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ItPageHeader, ItSegmented } from '../../shared/components/it-page-header'
import { InvoiceView } from '../enums/invoice-view'

export function InvoicePageHeader({ view, onChange }: { view: InvoiceView; onChange: (view: InvoiceView) => void }) {
  const { t: translate } = useTranslation('itInvoices')
  const { t: translateTasks } = useTranslation('itInvoiceTasks')
  return (
    <ItPageHeader icon={Receipt} title={translate('title')} subtitle={translate('subtitle')}>
      <ItSegmented
        label={translate('title')}
        value={view}
        items={Object.values(InvoiceView).map((key) => ({
          key,
          label:
            key === InvoiceView.TASKS
              ? translateTasks('title')
              : translate(
                  key === InvoiceView.NEW
                    ? 'newInvoice'
                    : key === InvoiceView.DISCREPANCIES
                      ? 'discrepancies.title'
                      : key
                )
        }))}
        onChange={onChange}
      />
    </ItPageHeader>
  )
}
