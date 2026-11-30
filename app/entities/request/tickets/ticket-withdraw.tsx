import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { recordAdminRetryDelay, useAdminRetryDelay } from '~/shared/lib/use-retry-delay'
import { requestTicketWithdraw } from '~/shared/api/generated/operations/request-tickets/request-ticket-withdraw'
import type { TicketResponseDtoDataTicket } from '~/shared/api/generated/model/request-tickets'
import { TicketWithdrawalResponseDtoDataResultsItemOutcome } from '~/shared/api/generated/model/request-tickets'
import { refreshTicket } from './ticket-queries'
import { TicketResults, type TicketResult } from './ticket-results'
import { ticketButtonClass, ticketInputClass } from './ticket-ui'

export function TicketWithdraw({ ticket, blocked }: { ticket: TicketResponseDtoDataTicket; blocked: boolean }) {
  const { t } = useTranslation('requestFlow')
  const client = useQueryClient()
  const retrySeconds = useAdminRetryDelay()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [results, setResults] = useState<TicketResult[]>([])
  const lock = useRef(false)
  const mutation = useMutation({
    retry: false,
    mutationFn: () => requestTicketWithdraw(ticket.id, reason.trim() ? { reason: reason.trim() } : {}),
    onSuccess: async (response) => {
      const items = response.data?.results
      if (
        !items ||
        items.length !== ticket.items.length ||
        new Set(items.map((item) => item.requestId)).size !== ticket.items.length ||
        !ticket.items.every((item) => items.some((result) => result.requestId === item.requestId)) ||
        items.some((item) => !Object.values(TicketWithdrawalResponseDtoDataResultsItemOutcome).includes(item.outcome))
      )
        toast.error(t('ticket.unknown'), { id: 'ticket-withdraw' })
      else {
        setResults(items)
        setOpen(false)
        if (items.some((item) => item.outcome !== 'WITHDRAWN'))
          toast.warning(t('ticket.partial'), { id: 'ticket-withdraw' })
        else toast.success(t('ticket.saved'), { id: 'ticket-withdraw' })
      }
      await refreshTicket(
        client,
        ticket.id,
        ticket.items.map((item) => item.requestId),
        ticket.department.id
      )
    },
    onError: async (error) => {
      recordAdminRetryDelay(client, error)
      toast.error(t('ticket.error'), { id: 'ticket-withdraw' })
      await refreshTicket(
        client,
        ticket.id,
        ticket.items.map((item) => item.requestId),
        ticket.department.id
      )
    },
    onSettled: () => {
      lock.current = false
    }
  })
  const disabled = blocked || mutation.isPending || retrySeconds > 0
  return (
    <section className='space-y-4 border-t border-border/60 pt-5'>
      {!open ? (
        <button
          type='button'
          className={ticketButtonClass}
          disabled={disabled || ticket.status === 'DONE'}
          onClick={() => setOpen(true)}
        >
          {t('ticket.withdraw')}
        </button>
      ) : (
        <form
          className='space-y-4'
          onSubmit={(event) => {
            event.preventDefault()
            if (!disabled && !lock.current) {
              lock.current = true
              mutation.mutate()
            }
          }}
        >
          <p className='max-w-prose text-sm text-muted-foreground'>{t('ticket.withdrawHint')}</p>
          <label className='grid gap-2 text-sm font-medium'>
            {t('ticket.withdrawReason')}
            <textarea
              className={ticketInputClass}
              rows={2}
              maxLength={1000}
              value={reason}
              disabled={disabled}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <div className='flex flex-wrap gap-3'>
            <button
              type='button'
              className={ticketButtonClass}
              disabled={mutation.isPending}
              onClick={() => setOpen(false)}
            >
              {t('ticket.cancel')}
            </button>
            <button type='submit' className={`${ticketButtonClass} text-danger-ink`} disabled={disabled}>
              {t(mutation.isPending ? 'ticket.sending' : 'ticket.confirmWithdraw')}
            </button>
          </div>
        </form>
      )}
      <TicketResults
        results={results}
        labels={
          new Map(
            ticket.items.map((item) => [
              item.requestId,
              `${t('ticket.item', { position: item.position })} · ${item.plan.name}`
            ])
          )
        }
      />
    </section>
  )
}
