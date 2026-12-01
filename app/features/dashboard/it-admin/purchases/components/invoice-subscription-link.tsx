import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscriptionGet } from '~/shared/api/generated/operations/subscriptions'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { subscriptionLineSeatChangeList } from '~/shared/api/generated/operations/subscription-lines'
import type { PurchaseInvoiceSubmitBodyDtoLink } from '~/shared/api/generated/model/purchase-invoices'
import { ItField, itInputClass } from '../../shared/components/it-form'
import { ItQueryState } from '../../shared/components/it-query-state'

export function InvoiceSubscriptionLink({
  link,
  disabled,
  onChange,
  onReady
}: {
  link: PurchaseInvoiceSubmitBodyDtoLink
  disabled: boolean
  onChange: (link: PurchaseInvoiceSubmitBodyDtoLink) => void
  onReady: (ready: boolean) => void
}) {
  const { t } = useTranslation('itInvoices')
  const { t: common } = useTranslation('itAdmin')
  const me = useMeGet()
  const query = useSubscriptionGet(link.subscriptionId ?? '')
  const responsible =
    !!me.data?.data?.employee.id && me.data.data.employee.id === query.data?.data?.responsibleItAdminEmployeeId
  const lines = query.data?.data?.lines
  const purchases = useQuery({
    queryKey: [...query.queryKey, 'invoice-seat-purchases', lines?.map((line) => line.id)],
    enabled: !!lines,
    queryFn: async ({ signal }) => {
      const found = new Map<string, { id: string; code: string }>()
      for (const line of lines ?? []) {
        let page = 1
        let pages = 1
        while (page <= pages) {
          const response = await subscriptionLineSeatChangeList(line.id, { page, pageSize: 100 }, undefined, signal)
          if (!response.data) throw new Error('Missing seat ledger')
          for (const change of response.data.items)
            if (change.seatPurchase) found.set(change.seatPurchase.id, change.seatPurchase)
          pages = response.data.pagination.totalPages
          page++
        }
      }
      return [...found.values()]
    }
  })
  const ready =
    responsible &&
    query.isSuccess &&
    purchases.isSuccess &&
    !query.isFetching &&
    !purchases.isFetching &&
    !me.isFetching &&
    (!link.seatPurchaseId || purchases.data?.some((item) => item.id === link.seatPurchaseId) === true) &&
    (!link.subscriptionLineIds || link.subscriptionLineIds.every((id) => lines?.some((line) => line.id === id)))
  useEffect(() => {
    onReady(ready)
  }, [ready, onReady])
  return (
    <ItQueryState query={query}>
      {me.isSuccess && !responsible && (
        <p role='status' className='text-sm text-muted-foreground'>
          {common('errors.notResponsible')}
        </p>
      )}
      <ItQueryState query={purchases}>
        <ItField label={t('seatPurchase')}>
          <select
            className={itInputClass}
            disabled={disabled || !responsible || purchases.isFetching}
            value={link.seatPurchaseId ?? ''}
            onChange={(event) =>
              onChange({
                subscriptionId: link.subscriptionId,
                ...(event.target.value ? { seatPurchaseId: event.target.value } : {})
              })
            }
          >
            <option value=''>{t('periodInvoice')}</option>
            {purchases.data?.map((purchase) => (
              <option key={purchase.id} value={purchase.id}>
                {purchase.code}
              </option>
            ))}
          </select>
        </ItField>
        {!link.seatPurchaseId && !!lines?.length && (
          <fieldset disabled={disabled || !responsible}>
            <legend className='text-sm font-medium'>{t('coveredLines')}</legend>
            <p className='text-xs text-muted-foreground'>{t('coveredLinesHint')}</p>
            {lines.map((line) => (
              <label key={line.id} className='flex min-h-11 items-center gap-2 text-sm'>
                <input
                  type='checkbox'
                  checked={link.subscriptionLineIds?.includes(line.id) ?? false}
                  onChange={(event) => {
                    const selected = new Set(link.subscriptionLineIds)
                    if (event.target.checked) selected.add(line.id)
                    else selected.delete(line.id)
                    onChange({
                      subscriptionId: link.subscriptionId,
                      ...(selected.size ? { subscriptionLineIds: [...selected] } : {})
                    })
                  }}
                />
                {line.plan.name}
              </label>
            ))}
          </fieldset>
        )}
      </ItQueryState>
    </ItQueryState>
  )
}
