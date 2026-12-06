import { useId, useState } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { GrantQueueResponseDtoDataItemsItem } from '~/shared/api/generated/model/grant-queue'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { SEAT_PURCHASE_MODE, type SeatPurchaseMode } from '../enums/seat-purchase-mode'

export function SeatPurchasePeople({
  query,
  mode,
  selected,
  selectionReset,
  onSelect
}: {
  query: UseQueryResult<GrantQueueResponseDtoDataItemsItem[]>
  mode: SeatPurchaseMode
  selected: string[]
  selectionReset: boolean
  onSelect: (keys: string[]) => void
}) {
  const { t: translate } = useTranslation('itInventory')
  const [page, setPage] = useState(1)
  const descriptionId = useId()
  const single = mode !== SEAT_PURCHASE_MODE.STANDARD
  const maximum = single ? 1 : 50
  return (
    <>
      <ItQueryState query={query}>
        <fieldset className='space-y-3 border-t border-border pt-4' aria-describedby={descriptionId}>
          <legend className='font-medium'>{translate('pendingPeople')}</legend>
          <p id={descriptionId} className='text-sm text-muted-foreground'>
            {translate(`purchaseSelectionHints.${mode}`)}
          </p>
          {selectionReset && (
            <p role='status' className='text-sm text-warning'>
              {translate('purchaseSelectionReset')}
            </p>
          )}
          <p aria-live='polite' className='text-sm font-medium'>
            {translate('purchaseSelectedPeople', { count: selected.length, maximum })}
          </p>
          {!single && <p className='text-sm'>{translate('purchaseSeatQuantity', { count: selected.length })}</p>}
          {query.data?.slice((page - 1) * 20, page * 20).map((item) => {
            const key = `${item.requestId}:${item.beneficiary.employeeId}`
            const checked = selected.includes(key)
            return (
              <label key={key} className='flex min-h-11 items-center gap-2 text-sm'>
                <input
                  type={single ? 'radio' : 'checkbox'}
                  name={single ? 'seat-purchase-person' : undefined}
                  checked={checked}
                  disabled={!single && !checked && selected.length >= maximum}
                  onChange={() => {
                    if (single) onSelect([key])
                    else if (checked) onSelect(selected.filter((value) => value !== key))
                    else if (selected.length < maximum) onSelect([...selected, key])
                  }}
                />
                <span className='min-w-0 break-words'>
                  {item.beneficiary.fullName} · {item.beneficiary.workEmail} · {item.requestId}
                </span>
              </label>
            )
          })}
          {query.data?.length === 0 && <ItEmpty />}
        </fieldset>
      </ItQueryState>
      <ItPagination page={page} pageSize={20} total={query.data?.length ?? 0} onChange={setPage} />
    </>
  )
}
