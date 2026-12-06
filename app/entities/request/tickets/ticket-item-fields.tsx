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
import { PlanSwitchSourcePicker } from '../components/plan-switch-source-picker'
import { PlanSwitchConflict } from '../components/plan-switch-conflict'
import { TicketPlanPicker } from './ticket-plan-picker'
import { TicketApplicationPicker } from './ticket-application-picker'
import { ticketButtonClass, ticketInputClass } from './ticket-ui'

export function TicketItemFields({
  position,
  value,
  onChange,
  disabled,
  error,
  blockingRequestId,
  onOpenRequest,
  onRemove
}: {
  position: number
  value: TicketSubmitBodyDtoItemsItem
  onChange: (value: TicketSubmitBodyDtoItemsItem) => void
  disabled: boolean
  error?: string
  blockingRequestId?: string
  onOpenRequest?: (id: string) => void
  onRemove?: () => void
}) {
  const { t } = useTranslation('requestFlow')
  const [application, setApplication] = useState<RequestableApplicationPageResponseDtoDataItemsItem | null>(null)
  const [plan, setPlan] = useState<RequestablePlanPageResponseDtoDataItemsItem | null>(null)
  const preview = useMutation({
    mutationFn: () =>
      accessRequestPreview({
        planId: value.planId,
        ...(value.switchFromAssignmentId ? { switchFromAssignmentId: value.switchFromAssignmentId } : {}),
        ...(value.termMonths == null ? {} : { termMonths: value.termMonths })
      }),
    retry: false
  })
  return (
    <fieldset
      disabled={disabled || preview.isPending}
      className='min-w-0 space-y-4 border-b border-border/60 py-6 first:pt-0'
    >
      <legend className='sr-only'>{t('ticket.item', { position })}</legend>
      <div className='flex items-center justify-between gap-3'>
        <h3 className='text-base font-semibold'>{t('ticket.item', { position })}</h3>
        {onRemove && (
          <button
            type='button'
            aria-label={t('ticket.remove', { position })}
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
          disabled={disabled}
          onChange={(next) => {
            if (next?.id === application?.id) return
            setApplication(next)
            setPlan(null)
            preview.reset()
            onChange({ planId: '', businessReason: value.businessReason })
          }}
        />
        <TicketPlanPicker
          key={application?.id ?? 'none'}
          applicationId={application?.id ?? ''}
          value={plan}
          disabled={disabled}
          invalid={!!error}
          onChange={(next) => {
            setPlan(next)
            preview.reset()
            onChange({ planId: next?.id ?? '', businessReason: value.businessReason })
          }}
        />
      </div>
      <PlanSwitchSourcePicker
        plans={preview.data?.data?.preview.otherPlansHeld ?? []}
        value={value.switchFromAssignmentId}
        disabled={disabled || preview.isPending}
        onChange={(assignmentId) => onChange({ ...value, switchFromAssignmentId: assignmentId })}
      />
      <div className='grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(180px,240px)]'>
        <label className='grid gap-2 text-sm font-medium'>
          <span className="after:ml-1 after:text-danger after:content-['*']">{t('ticket.reason')}</span>
          <textarea
            value={value.businessReason}
            required
            maxLength={1000}
            rows={3}
            className={ticketInputClass}
            placeholder={t('ticket.reasonPlaceholder')}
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
          onClick={() => preview.mutate()}
        >
          {t(preview.isPending ? 'ticket.loading' : 'ticket.preview')}
        </button>
      </div>
      {preview.data?.data && (
        <p role='status' className='text-sm text-muted-foreground'>
          {t(preview.data.data.preview.canSubmit ? 'ticket.checked' : 'ticket.checkBlocked')}
        </p>
      )}
      {preview.isError && (
        <p role='alert' className='text-sm text-danger-ink'>
          {t('ticket.loadError')}
        </p>
      )}
      {error && (
        <p role='alert' className='text-sm text-danger-ink'>
          {error}
        </p>
      )}
      <PlanSwitchConflict requestId={blockingRequestId} onOpenRequest={onOpenRequest} />
    </fieldset>
  )
}
