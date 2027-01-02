import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { VendorTaxEstimateParams } from '~/shared/api/generated/model/vendors'
import { useVendorTaxEstimate } from '~/shared/api/generated/operations/vendors/vendor-tax-estimate'
import { formatMoney } from '~/shared/lib/money'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { FinanceField, FinanceQueryState, financeInputClass } from '../../shared/components/finance-ui'

export function VendorTaxEstimateDialog({
  vendor,
  onClose
}: {
  vendor: { id: string; name: string }
  onClose: () => void
}) {
  const { t, i18n } = useTranslation('financeSettings')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState('VND')
  const [submitted, setSubmitted] = useState<VendorTaxEstimateParams>()
  const valid = /^\d+(\.\d+)?$/.test(amount.trim()) && /^[A-Z]{3}$/.test(currency)
  const query = useVendorTaxEstimate(vendor.id, submitted ?? { netAmount: '', currency: 'VND' }, {
    query: { enabled: !!submitted, retry: false }
  })
  const estimate = query.data?.data
  const summaries = estimate && [
    { label: t('vendorTax.estimate.tax'), amount: estimate.taxAmount },
    { label: t('vendorTax.estimate.deductible'), amount: estimate.deductibleTaxAmount },
    { label: t('vendorTax.estimate.nonDeductible'), amount: estimate.nonDeductibleTaxAmount },
    { label: t('vendorTax.estimate.cost'), amount: estimate.estimatedCost }
  ]
  return (
    <AdminFormDialog
      title={t('vendorTax.estimate.title', { name: vendor.name })}
      onClose={onClose}
      submitLabel={t('vendorTax.estimate.calculate')}
      submitDisabled={!valid}
      pending={query.isFetching}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || query.isFetching) return
        if (submitted) void query.refetch()
        else setSubmitted({ netAmount: amount.trim(), currency })
      }}
    >
      <div className='grid gap-3 sm:grid-cols-2'>
        <FinanceField label={t('vendorTax.estimate.amount')} required>
          <input
            className={financeInputClass}
            value={amount}
            inputMode='decimal'
            required
            maxLength={40}
            onChange={(event) => {
              setAmount(event.target.value)
              setSubmitted(undefined)
            }}
          />
        </FinanceField>
        <FinanceField label={t('vendorTax.estimate.currency')} required>
          <input
            className={financeInputClass}
            value={currency}
            required
            pattern='[A-Z]{3}'
            maxLength={3}
            onChange={(event) => {
              setCurrency(event.target.value.toUpperCase())
              setSubmitted(undefined)
            }}
          />
        </FinanceField>
      </div>
      {submitted && (
        <FinanceQueryState query={query}>
          {estimate?.basis === 'NO_PROFILE' ? (
            <p role='status'>{t('vendorTax.estimate.noProfile')}</p>
          ) : (
            estimate && (
              <dl className='space-y-2' aria-live='polite'>
                {summaries?.map(({ label, amount }) => (
                  <div key={label} className='flex justify-between gap-3'>
                    <dt>{label}</dt>
                    <dd className='text-right font-mono'>
                      {formatMoney({ amount, currency: estimate.currency }, i18n.language)}
                    </dd>
                  </div>
                ))}
              </dl>
            )
          )}
        </FinanceQueryState>
      )}
    </AdminFormDialog>
  )
}
