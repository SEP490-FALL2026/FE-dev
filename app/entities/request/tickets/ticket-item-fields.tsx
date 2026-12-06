import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import type {
  RequestableApplicationPageResponseDtoDataItemsItem,
  RequestablePlanPageResponseDtoDataItemsItem
} from '~/shared/api/generated/model/requestable-software'
import type { TicketSubmitBodyDtoItemsItem } from '~/shared/api/generated/model/request-tickets'
import { accessRequestPreview } from '~/shared/api/generated/operations/access-requests/access-request-preview'
import { TermMonthsField } from '../components/term-months-field'
import { TicketPlanPicker } from './ticket-plan-picker'
import { TicketApplicationPicker } from './ticket-application-picker'
import { ticketButtonClass, ticketInputClass } from './ticket-ui'
import { RequestPlanSwitchSelector } from '../components/request-plan-switch-selector'
import { Link } from 'react-router'
import { PlanSwitchConflict } from '../components/plan-switch-conflict'

export function TicketItemFields({
  position,
  value,
  onChange,
  disabled,
  error,
  onRemove,
  onSwitchPendingChange,
  pendingRequestId,
  onOpenRequest,
  requestTab = 'request-detail'
}: {
  position: number
  value: TicketSubmitBodyDtoItemsItem
  onChange: (value: TicketSubmitBodyDtoItemsItem) => void
  disabled: boolean
  error?: string
  onRemove?: () => void
  onSwitchPendingChange?: (pending: boolean) => void
  pendingRequestId?: string
  onOpenRequest?: (id: string) => void
  requestTab?: 'request-detail' | 'request-approval'
}) {
  const { t: translate } = useTranslation('requestFlow')
  const [application, setApplication] = useState<RequestableApplicationPageResponseDtoDataItemsItem | null>(null)
  const [plan, setPlan] = useState<RequestablePlanPageResponseDtoDataItemsItem | null>(null)
  const preview = useMutation({
    mutationFn: (item: TicketSubmitBodyDtoItemsItem) =>
      accessRequestPreview({
        planId: item.planId,
        ...(item.termMonths == null ? {} : { termMonths: item.termMonths }),
        ...(item.switchFromAssignmentId ? { switchFromAssignmentId: item.switchFromAssignmentId } : {})
      }),
    retry: false,
    onSuccess: (response, item) =>
      onSwitchPendingChange?.(
        !!response.data?.preview.otherPlansHeld?.length &&
          (!item.switchFromAssignmentId || !response.data.preview.canSubmit)
      )
  })
  return (
    <fieldset
      disabled={disabled || preview.isPending}
      className='min-w-0 space-y-4 border-b border-border/60 py-6 first:pt-0'
    >
      <legend className='sr-only'>{translate('ticket.item', { position })}</legend>
      <div className='flex items-center justify-between gap-3'>
        <h3 className='text-base font-semibold'>{translate('ticket.item', { position })}</h3>
        {onRemove && (
          <button
            type='button'
            aria-label={translate('ticket.remove', { position })}
            className='grid size-11 place-items-center rounded-md text-muted-foreground hover:bg-surface-subtle'
            onClick={onRemove}
          >
            <Trash2 aria-hidden strokeWidth={1.5} className='size-4' />
          </button>
        )}
      </div>
      <div className='grid gap-4 sm:grid-cols-2'>
        <TicketApplicationPicker
          value={application}
          disabled={disabled || preview.isPending}
          onChange={(next) => {
            if (next?.id === application?.id) return
            setApplication(next)
            setPlan(null)
            preview.reset()
            onSwitchPendingChange?.(false)
            onChange({ planId: '', businessReason: value.businessReason })
          }}
        />
        <TicketPlanPicker
          key={application?.id ?? 'none'}
          applicationId={application?.id ?? ''}
          value={plan}
          disabled={disabled || preview.isPending}
          invalid={!!error}
          onChange={(next) => {
            setPlan(next)
            preview.reset()
            onSwitchPendingChange?.(false)
            onChange({ planId: next?.id ?? '', businessReason: value.businessReason })
          }}
        />
      </div>
      <div className='grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(180px,240px)]'>
        <label className='grid gap-2 text-sm font-medium'>
          <span className="after:ml-1 after:text-danger after:content-['*']">{translate('ticket.reason')}</span>
          <textarea
            value={value.businessReason}
            required
            maxLength={1000}
            rows={3}
            className={ticketInputClass}
            placeholder={translate('ticket.reasonPlaceholder')}
            onChange={(event) => onChange({ ...value, businessReason: event.target.value })}
          />
        </label>
        <TermMonthsField
          key={plan?.id ?? 'none'}
          subject={plan?.provisioningType}
          inputClassName={ticketInputClass}
          refusal={preview.data?.data?.preview.termRefusal}
          onChange={(termMonths) => {
            preview.reset()
            onChange({ ...value, termMonths })
          }}
        />
      </div>
      <div className='flex flex-wrap items-center gap-x-5 gap-y-2'>
        <button
          type='button'
          className={ticketButtonClass}
          disabled={!plan || preview.isPending}
          onClick={() => {
            onSwitchPendingChange?.(true)
            preview.mutate(value)
          }}
        >
          {translate(preview.isPending ? 'ticket.loading' : 'ticket.preview')}
        </button>
      </div>
      {preview.data?.data && (
        <RequestPlanSwitchSelector
          key={`${value.planId}:${value.switchFromAssignmentId ?? ''}`}
          preview={preview.data.data.preview}
          source={value.switchFromAssignmentId}
          disabled={disabled || preview.isPending}
          onSelectionChange={() => onSwitchPendingChange?.(true)}
          onConfirm={(source) => {
            const next = { ...value, switchFromAssignmentId: source }
            onChange(next)
            onSwitchPendingChange?.(true)
            preview.mutate(next)
          }}
        />
      )}
      {preview.data?.data && (
        <p role='status' className='text-sm text-muted-foreground'>
          {translate(preview.data.data.preview.canSubmit ? 'ticket.checked' : 'ticket.checkBlocked')}
        </p>
      )}
      {preview.isError && (
        <p role='alert' className='text-sm text-danger-ink'>
          {translate('ticket.loadError')}
        </p>
      )}
      {error && (
        <p role='alert' className='text-sm text-danger-ink'>
          {error}
        </p>
      )}
      {onOpenRequest && <PlanSwitchConflict requestId={pendingRequestId} onOpenRequest={onOpenRequest} />}
      {!onOpenRequest && pendingRequestId && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(pendingRequestId) && (
        <Link
          className='inline-flex min-h-11 items-center text-sm text-primary-ink underline'
          to={{ search: new URLSearchParams({ tab: requestTab, id: pendingRequestId }).toString() }}
        >
          {translate('openRequest')}
        </Link>
      )}
    </fieldset>
  )
}
