import { Layers } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import type { MyRequestsPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/me'

export function TicketReference({ reference }: { reference?: MyRequestsPageResponseDtoDataItemsItem['ticketRef'] }) {
  if (!reference) return null
  return <TicketReferenceLink reference={reference} />
}

function TicketReferenceLink({
  reference
}: {
  reference: NonNullable<MyRequestsPageResponseDtoDataItemsItem['ticketRef']>
}) {
  const { t } = useTranslation('requestFlow')
  const [, setParams] = useSearchParams()
  return (
    <button
      type='button'
      className='inline-flex min-h-11 max-w-full items-center gap-2 text-left text-sm font-medium text-primary-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary'
      onClick={(event) => {
        event.stopPropagation()
        setParams((previous) => {
          const next = new URLSearchParams(previous)
          next.set('ticketId', reference.id)
          return next
        })
      }}
    >
      <Layers aria-hidden strokeWidth={1.5} className='size-4 shrink-0' />
      <span>{t('ticket.reference', { position: reference.position, count: reference.itemCount })}</span>
    </button>
  )
}
