import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useInvoiceDiscrepancyList } from '~/shared/api/generated/operations/invoice-discrepancies/invoice-discrepancy-list'
import { useItFormat } from '../../shared/hooks/use-it-format'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { itButtonClass } from '../../shared/components/it-form'
import { InvoiceDiscrepancyState } from '../enums/invoice-discrepancy-state'
import { InvoiceDiscrepancyDetail } from './invoice-discrepancy-detail'

export function InvoiceDiscrepancies() {
  const { t: translate } = useTranslation('itInvoices')
  const { formatDate } = useItFormat()
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('discrepancyId')
  const pageValue = Number(params.get('page') ?? 1)
  const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1
  const stateParam = params.get('discrepancyState') ?? InvoiceDiscrepancyState.OPEN
  const state = Object.values(InvoiceDiscrepancyState).find((value) => value === stateParam)
  const query = useInvoiceDiscrepancyList(
    { page, pageSize: 20, state },
    { query: { enabled: !selectedId, retry: false } }
  )
  function update(values: Record<string, string>) {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    })
  }
  if (selectedId)
    return (
      <InvoiceDiscrepancyDetail
        id={selectedId}
        onBack={() => update({ discrepancyId: '' })}
        onOpenInvoice={(invoiceId) => update({ invoiceId })}
      />
    )

  return (
    <div className='space-y-4'>
      <p className='text-sm text-muted-foreground'>{translate('discrepancies.readOnly')}</p>
      <div className='soft-panel max-w-sm p-3'>
        <ItChoiceSelect
          label={translate('discrepancies.state')}
          value={stateParam}
          options={[
            { value: 'ALL', label: translate('all') },
            ...Object.values(InvoiceDiscrepancyState).map((value) => ({
              value,
              label: translate(`discrepancies.states.${value}`)
            }))
          ]}
          onChange={(value) => update({ discrepancyState: value, page: '1' })}
        />
      </div>
      <ItQueryState query={query}>
        <div className='divide-y divide-border rounded-lg border border-border bg-surface'>
          {query.data?.data?.items.map((item) => (
            <article key={item.id} className='flex flex-wrap items-center justify-between gap-3 p-4'>
              <div className='min-w-0 space-y-1'>
                <h2 className='truncate font-semibold' title={item.purchaseInvoice.vendorInvoiceNumber}>
                  {item.purchaseInvoice.vendorInvoiceNumber}
                </h2>
                <p className='text-sm text-muted-foreground'>
                  {translate(`discrepancies.states.${item.state}`)} · {item.purchaseInvoice.servicePeriodMonth}
                </p>
                <p className='text-sm'>
                  {item.mismatches.map((mismatch) => translate(`discrepancies.mismatches.${mismatch}`)).join(', ')}
                </p>
                <p className='text-right font-mono text-xs tabular-nums'>{formatDate(item.openedAt)}</p>
              </div>
              <button type='button' className={itButtonClass} onClick={() => update({ discrepancyId: item.id })}>
                {translate('discrepancies.open')}
              </button>
            </article>
          ))}
          {!query.data?.data?.items.length && <ItEmpty />}
        </div>
      </ItQueryState>
      <ItPagination
        page={page}
        pageSize={20}
        total={query.data?.data?.pagination.totalItems ?? 0}
        disabled={query.isFetching}
        onChange={(value) => update({ page: String(value) })}
      />
    </div>
  )
}
