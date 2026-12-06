import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { FilePlus2, Plus } from 'lucide-react'
import axios from 'axios'
import { toast } from 'sonner'
import { recordAdminRetryDelay, useAdminRetryDelay } from '~/shared/lib/use-retry-delay'
import type { TicketSubmitBodyDtoItemsItem } from '~/shared/api/generated/model/request-tickets'
import { requestTicketSubmit } from '~/shared/api/generated/operations/request-tickets/request-ticket-submit'
import { getMeAccessRequestListQueryOptions } from '~/shared/api/generated/operations/me/me-access-request-list'
import { refreshTicket } from './ticket-queries'
import { requestContractErrorKey } from '../request-contract-errors'
import { TicketItemFields } from './ticket-item-fields'
import { ticketButtonClass, ticketInputClass, ticketPrimaryClass } from './ticket-ui'

const emptyItem = (): TicketSubmitBodyDtoItemsItem => ({ planId: '', businessReason: '' })

export function TicketForm({
  onCreated,
  onBusyChange,
  onDirty,
  disabled = false,
  onReview,
  onOpenRequest,
  requestTab = 'request-detail'
}: {
  onCreated: (id: string) => void
  onBusyChange?: (busy: boolean) => void
  onDirty?: () => void
  disabled?: boolean
  onReview?: () => void
  onOpenRequest?: (id: string) => void
  requestTab?: 'request-detail' | 'request-approval'
}) {
  const { t: translate } = useTranslation('requestFlow')
  const client = useQueryClient()
  const nextKey = useRef(1)
  const lock = useRef(false)
  const [rows, setRows] = useState([{ key: 0, value: emptyItem() }])
  const [sharedReason, setSharedReason] = useState('')
  const [appliedReason, setAppliedReason] = useState('')
  const [errors, setErrors] = useState<Record<number, string>>({})
  const [switchPending, setSwitchPending] = useState<Record<number, boolean>>({})
  const [openRequests, setOpenRequests] = useState<Record<number, string>>({})
  const [uncertain, setUncertain] = useState(false)
  const retrySeconds = useAdminRetryDelay()
  const mutation = useMutation({
    retry: false,
    mutationFn: () =>
      requestTicketSubmit({
        items: rows.map(({ value }) => ({ ...value, businessReason: value.businessReason.trim() }))
      }),
    onSuccess: async (response) => {
      if (!response.data?.ticket.id) {
        setUncertain(true)
        await client
          .fetchQuery({ ...getMeAccessRequestListQueryOptions({ page: 1, pageSize: 100 }), retry: false, staleTime: 0 })
          .catch(() => undefined)
        toast.error(translate('ticket.unknown'), { id: 'request-ticket-create' })
        return
      }
      const ticket = response.data.ticket
      await refreshTicket(
        client,
        ticket.id,
        ticket.items.map((item) => item.requestId),
        ticket.department.id
      )
      toast.success(translate('ticket.created'), { id: 'request-ticket-create' })
      onCreated(response.data.ticket.id)
    },
    onError: async (error) => {
      recordAdminRetryDelay(client, error)
      if (axios.isAxiosError(error) && (!error.response || error.response.status >= 500)) {
        setUncertain(true)
        await client
          .fetchQuery({ ...getMeAccessRequestListQueryOptions({ page: 1, pageSize: 100 }), retry: false, staleTime: 0 })
          .catch(() => undefined)
        toast.error(translate('ticket.unknown'), { id: 'request-ticket-create' })
        return
      }
      const envelope = axios.isAxiosError(error) ? error.response?.data?.error : undefined
      const itemErrors: unknown = envelope?.details?.items
      const fieldErrors: Record<number, string> = {}
      const pendingRequests: Record<number, string> = {}
      if (Array.isArray(itemErrors))
        for (const item of itemErrors) {
          if (typeof item?.position !== 'number' || typeof item?.reason !== 'string') continue
          const row = rows[item.position - 1]
          if (row)
            fieldErrors[row.key] = translate(`ticket.refused.${item.reason}`, {
              defaultValue: translate('ticket.error')
            })
          if (row && typeof item.openRequestId === 'string') pendingRequests[row.key] = item.openRequestId
        }
      setErrors(fieldErrors)
      setOpenRequests(pendingRequests)
      const key = requestContractErrorKey(error)
      toast.error(key ? translate(key) : translate('ticket.error'), { id: 'request-ticket-create' })
    },
    onSettled: () => {
      lock.current = false
      onBusyChange?.(false)
    }
  })
  const blocked = disabled || mutation.isPending || uncertain || retrySeconds > 0
  const changeRows = (next: typeof rows) => {
    setRows(next)
    setErrors({})
    setOpenRequests({})
    onDirty?.()
  }
  return (
    <section className='min-w-0 space-y-6 rounded-xl border border-border/60 bg-surface p-4 shadow-sm sm:p-6'>
      <header className='flex flex-wrap items-start justify-between gap-3'>
        <div className='min-w-0 space-y-2'>
          <h2 className='flex items-center gap-2 text-lg font-semibold'>
            <FilePlus2 aria-hidden strokeWidth={1.5} className='size-5 text-primary-ink' />
            {translate('ticket.create')}
          </h2>
          <p className='max-w-prose text-sm leading-relaxed text-muted-foreground'>{translate('ticket.description')}</p>
        </div>
        <span className='text-right font-mono text-sm tabular-nums text-muted-foreground'>
          {translate('ticket.count', { count: rows.length })}
        </span>
      </header>
      <form
        className='space-y-5'
        onSubmit={(event) => {
          event.preventDefault()
          if (
            lock.current ||
            blocked ||
            rows.some(({ key, value }) => switchPending[key] || !value.planId || !value.businessReason.trim())
          )
            return
          lock.current = true
          onBusyChange?.(true)
          setErrors({})
          mutation.mutate()
        }}
      >
        <div className='space-y-3 border-b border-border/60 pb-5'>
          <label className='grid gap-2 text-sm font-medium'>
            {translate('ticket.sharedReason')}
            <textarea
              value={sharedReason}
              maxLength={1000}
              rows={2}
              disabled={blocked}
              className={ticketInputClass}
              placeholder={translate('ticket.sharedReasonPlaceholder')}
              onChange={(event) => {
                setSharedReason(event.target.value)
                onDirty?.()
              }}
            />
          </label>
          <div className='flex flex-wrap items-center gap-x-4 gap-y-2'>
            <button
              type='button'
              className={ticketButtonClass}
              disabled={blocked || !sharedReason.trim()}
              onClick={() => {
                setAppliedReason(sharedReason)
                changeRows(rows.map((item) => ({ ...item, value: { ...item.value, businessReason: sharedReason } })))
              }}
            >
              {translate('ticket.copyReason')}
            </button>
            <p className='text-xs text-muted-foreground'>{translate('ticket.sharedReasonHint')}</p>
          </div>
        </div>
        <div>
          {rows.map((row, index) => (
            <TicketItemFields
              key={row.key}
              position={index + 1}
              value={row.value}
              disabled={blocked}
              error={errors[row.key]}
              pendingRequestId={openRequests[row.key]}
              requestTab={requestTab}
              onOpenRequest={onOpenRequest}
              onSwitchPendingChange={(pending) => setSwitchPending((previous) => ({ ...previous, [row.key]: pending }))}
              onChange={(value) => changeRows(rows.map((item) => (item.key === row.key ? { ...item, value } : item)))}
              onRemove={rows.length > 1 ? () => changeRows(rows.filter((item) => item.key !== row.key)) : undefined}
            />
          ))}
        </div>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <button
            type='button'
            className={ticketButtonClass}
            disabled={blocked || rows.length >= 6}
            onClick={() =>
              changeRows([
                ...rows,
                { key: nextKey.current++, value: { ...emptyItem(), businessReason: appliedReason } }
              ])
            }
          >
            <Plus aria-hidden strokeWidth={1.5} className='size-4' />
            {translate('ticket.add')}
          </button>
          <button
            type='submit'
            className={ticketPrimaryClass}
            disabled={
              blocked ||
              rows.some(({ key, value }) => switchPending[key] || !value.planId || !value.businessReason.trim())
            }
          >
            {translate(mutation.isPending ? 'ticket.sending' : 'ticket.submit')}
            {retrySeconds > 0 && <span className='font-mono tabular-nums'>{retrySeconds}</span>}
          </button>
        </div>
        {Object.keys(errors).length > 0 && (
          <p role='alert' className='text-sm text-danger-ink'>
            {translate('ticket.allOrNothing')}
          </p>
        )}
        {uncertain && (
          <div role='status' className='space-y-2 text-sm'>
            <p>{translate('ticket.unknown')}</p>
            <button
              type='button'
              className={ticketButtonClass}
              onClick={() => (onReview ? onReview() : window.location.reload())}
            >
              {translate('ticket.reload')}
            </button>
          </div>
        )}
      </form>
    </section>
  )
}
