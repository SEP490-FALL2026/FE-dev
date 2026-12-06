import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { AnchoredPopover } from '~/shared/ui/anchored-popover'
import { itButtonClass } from '../../shared/components/it-form'
import { InvoiceSourceLink } from '../../shared/components/invoice-source-link'

export type SubscriptionLineAction = 'price' | 'correction' | 'reduction'

const actionClass =
  'flex min-h-11 w-full items-center justify-start rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50'

export function SubscriptionLineActions({
  subscriptionId,
  lineId,
  canEditPrice,
  canEdit,
  onAction
}: {
  subscriptionId: string
  lineId: string
  canEditPrice: boolean
  canEdit: boolean
  onAction: (action: SubscriptionLineAction) => void
}) {
  const { t: translate } = useTranslation('itInventory')
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const id = useId()
  const choose = (action: SubscriptionLineAction) => {
    anchor.current?.focus()
    setOpen(false)
    onAction(action)
  }
  return (
    <div className='ml-auto'>
      <button
        type='button'
        ref={anchor}
        id={`${id}-label`}
        className={itButtonClass}
        aria-haspopup='dialog'
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        {translate('detailActions')}
        <ChevronDown
          aria-hidden
          strokeWidth={1.5}
          className={`size-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <AnchoredPopover compact anchor={anchor} id={id} labelId={`${id}-label`} onClose={() => setOpen(false)}>
          <div className='flex flex-col gap-1 p-1'>
            <InvoiceSourceLink className={actionClass} link={{ subscriptionId, subscriptionLineIds: [lineId] }} />
            <button type='button' className={actionClass} disabled={!canEditPrice} onClick={() => choose('price')}>
              {translate('linePrice')}
            </button>
            <button type='button' className={actionClass} disabled={!canEdit} onClick={() => choose('correction')}>
              {translate('correction')}
            </button>
            <button type='button' className={actionClass} disabled={!canEdit} onClick={() => choose('reduction')}>
              {translate('reduction')}
            </button>
          </div>
        </AnchoredPopover>
      )}
    </div>
  )
}
