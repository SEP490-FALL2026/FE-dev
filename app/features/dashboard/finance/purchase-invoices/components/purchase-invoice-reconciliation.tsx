import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePurchaseInvoiceReconciliationGet } from '~/shared/api/generated/operations/purchase-invoices/purchase-invoice-reconciliation-get'
import { InvoiceReconciliationResponseDtoDataReconciliationBasis as BASIS } from '~/shared/api/generated/model/purchase-invoices/invoiceReconciliationResponseDtoDataReconciliationBasis'
import type { InvoiceReconciliationResponseDtoDataReconciliationRowsItem } from '~/shared/api/generated/model/purchase-invoices/invoiceReconciliationResponseDtoDataReconciliationRowsItem'
import { Dialog } from '../../../dashboard-ui'
import { FinanceButton, FinanceQueryState, FinanceSection } from '../../shared/components/finance-ui'
import { formatMoney } from '../../shared/finance-money'

type ReconciliationValue = InvoiceReconciliationResponseDtoDataReconciliationRowsItem['approved']

export function PurchaseInvoiceReconciliation({ id }: { id: string }) {
  const { t: translate, i18n } = useTranslation('financePurchases')
  const [open, setOpen] = useState(false)
  const query = usePurchaseInvoiceReconciliationGet(id, { query: { enabled: open, retry: false } })
  const reconciliation = query.data?.data?.reconciliation
  const rows = reconciliation?.rows
  const showFile = rows?.some((row) => row.file !== null) ?? false
  const valueText = (value: ReconciliationValue) => {
    if (value === null) return translate('reconciliation.unavailable')
    if (typeof value === 'object') return formatMoney(value, i18n.language)
    if (typeof value === 'number') return new Intl.NumberFormat(i18n.language).format(value)
    return value
  }
  const approvedText = ({ field, approved }: InvoiceReconciliationResponseDtoDataReconciliationRowsItem) => {
    if (approved !== null) return valueText(approved)
    return field === 'quantity' || field === 'unitPriceOriginal' || field === 'net'
      ? translate('reconciliation.noComparisonValue')
      : translate('reconciliation.notApplicable')
  }

  return (
    <FinanceSection
      title={translate('reconciliation.title')}
      actions={
        <FinanceButton aria-haspopup='dialog' aria-expanded={open} onClick={() => setOpen(true)}>
          {translate('reconciliation.open')}
        </FinanceButton>
      }
    >
      {open && (
        <Dialog title={translate('reconciliation.title')} onClose={() => setOpen(false)} size='lg'>
          <FinanceQueryState query={query}>
            {rows?.length ? (
              <>
                {reconciliation?.basis === BASIS.AT_CONFIRMATION && (
                  <p className='text-sm text-muted-foreground'>{translate('reconciliation.atConfirmation')}</p>
                )}
                <div className='divide-y divide-border/70 rounded-lg border border-border/70 bg-surface md:hidden'>
                  {rows.map((row) => (
                    <section key={row.field} className='space-y-3 p-4'>
                      <h3 className='text-sm font-semibold'>{translate(`reconciliation.fields.${row.field}`)}</h3>
                      <dl className='space-y-2 text-sm'>
                        <div className='flex items-start justify-between gap-3'>
                          <dt className='text-muted-foreground'>{translate('reconciliation.entered')}</dt>
                          <dd className='min-w-0 text-right tabular-nums [overflow-wrap:anywhere]'>
                            {valueText(row.entered)}
                            {row.mismatch && (
                              <span className='block text-xs font-medium text-warning-ink'>
                                {translate('reconciliation.mismatch')}
                              </span>
                            )}
                          </dd>
                        </div>
                        <div className='flex items-start justify-between gap-3'>
                          <dt className='text-muted-foreground'>{translate('reconciliation.approved')}</dt>
                          <dd className='min-w-0 text-right tabular-nums [overflow-wrap:anywhere]'>
                            {approvedText(row)}
                          </dd>
                        </div>
                        {showFile && (
                          <div className='flex items-start justify-between gap-3'>
                            <dt className='text-muted-foreground'>{translate('reconciliation.file')}</dt>
                            <dd className='min-w-0 text-right tabular-nums [overflow-wrap:anywhere]'>
                              {valueText(row.file)}
                              {row.fileMismatch && (
                                <span className='block text-xs font-medium text-warning-ink'>
                                  {translate('reconciliation.fileMismatch')}
                                </span>
                              )}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </section>
                  ))}
                </div>
                <div className='hidden overflow-x-auto rounded-lg border border-border/70 bg-surface md:block'>
                  <table className='w-full min-w-[38rem] text-sm'>
                    <thead className='bg-surface-subtle text-left text-muted-foreground'>
                      <tr>
                        <th scope='col' className='px-4 py-3 font-medium'>
                          {translate('reconciliation.field')}
                        </th>
                        <th scope='col' className='px-4 py-3 text-right font-medium'>
                          {translate('reconciliation.entered')}
                        </th>
                        <th scope='col' className='px-4 py-3 text-right font-medium'>
                          {translate('reconciliation.approved')}
                        </th>
                        {showFile && (
                          <th scope='col' className='px-4 py-3 text-right font-medium'>
                            {translate('reconciliation.file')}
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className='divide-y divide-border/60'>
                      {rows.map((row) => (
                        <tr key={row.field}>
                          <th scope='row' className='px-4 py-3 text-left font-medium'>
                            {translate(`reconciliation.fields.${row.field}`)}
                          </th>
                          <td className='px-4 py-3 text-right tabular-nums'>
                            {valueText(row.entered)}
                            {row.mismatch && (
                              <span className='mt-1 block text-xs font-medium text-warning-ink'>
                                {translate('reconciliation.mismatch')}
                              </span>
                            )}
                          </td>
                          <td className='px-4 py-3 text-right tabular-nums'>{approvedText(row)}</td>
                          {showFile && (
                            <td className='px-4 py-3 text-right tabular-nums'>
                              {valueText(row.file)}
                              {row.fileMismatch && (
                                <span className='mt-1 block text-xs font-medium text-warning-ink'>
                                  {translate('reconciliation.fileMismatch')}
                                </span>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className='text-sm text-muted-foreground'>{translate('reconciliation.empty')}</p>
            )}
          </FinanceQueryState>
        </Dialog>
      )}
    </FinanceSection>
  )
}
