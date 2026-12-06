import { Link, useSearchParams } from 'react-router'
import { isResourceId } from '../../shared/manager-identifiers'
import { MobileFormActions } from '~/shared/ui/mobile-form-actions'
import { SoftwareProposalForm } from '~/entities/request/components/software-proposal-form'
import { TicketForm } from '~/entities/request/tickets/ticket-form'
import { RequestCostEstimate } from '~/entities/request/components/request-cost-estimate'
import { RequestPlanSwitchSelector } from '~/entities/request/components/request-plan-switch-selector'
import { PlanSwitchRecovery } from '~/entities/request/components/plan-switch-recovery'
import { useCallback, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { accessRequestPreview } from '~/shared/api/generated/operations/access-requests/access-request-preview'
import { accessRequestSubmit } from '~/shared/api/generated/operations/access-requests/access-request-submit'
import { getMeAccessRequestListQueryKey } from '~/shared/api/generated/operations/me/me-access-request-list'
import { getMeDepartmentTransferGetQueryKey } from '~/shared/api/generated/operations/me/me-department-transfer-get'
import { getManagerDashboardGetQueryKey } from '~/shared/api/generated/operations/dashboards/manager-dashboard-get'
import { getMeSoftwareRightListQueryKey } from '~/shared/api/generated/operations/me/me-software-right-list'
import { ManagerCatalogPicker, type ManagerCatalogPlan } from '../../shared/components/manager-catalog-picker'
import {
  ManagerActionState,
  ManagerButton,
  ManagerField,
  ManagerFormErrors,
  ManagerQueryState,
  ManagerSection,
  managerInputClass
} from '../../shared/components/manager-api-ui'
import { useManagerAction } from '../../shared/hooks/use-manager-action'
import { Dialog, useDashboardFormat } from '../../../dashboard-ui'
import { REQUEST_LIMIT_EXEMPTION } from '~/entities/request/enums/request-limit-exemption'
import { REQUEST_WAITING_REASON } from '~/entities/request/enums/request-waiting-reason'
import { TermMonthsField } from '~/entities/request/components/term-months-field'
import { termMonthsPayload } from '~/entities/request/term-months'

export function ManagerPersonalRequest({ onOpen }: { onOpen: (id: string) => void }) {
  const { t: translate } = useTranslation('requestFlow')
  const { t: manager } = useTranslation('manager')
  const { formatDate } = useDashboardFormat()
  const [params, setParams] = useSearchParams()
  const [ticketBusy, setTicketBusy] = useState(false)
  const [ticketDirty, setTicketDirty] = useState(false)
  const [leavingTicket, setLeavingTicket] = useState(false)
  const closeTicket = () => {
    setTicketDirty(false)
    setLeavingTicket(false)
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      next.delete('ticket')
      return next
    })
  }
  const [proposalMode, setProposalMode] = useState(false)
  const [plan, setPlan] = useState<ManagerCatalogPlan | null>(null)
  const [reason, setReason] = useState('')
  const [termMonths, setTermMonths] = useState<number>()
  const [switchFrom, setSwitchFrom] = useState<string>()
  const [unconfirmedSource, setUnconfirmedSource] = useState(false)
  const fingerprintOf = (source?: string) => `${plan?.id ?? ''}:${termMonths ?? 'long-term'}:${source ?? ''}`
  const fingerprint = fingerprintOf(switchFrom)
  const preview = useMutation({
    mutationFn: async (source?: string) => {
      if (!plan) throw new Error('PLAN_REQUIRED')
      return {
        response: await accessRequestPreview({
          planId: plan.id,
          ...termMonthsPayload(termMonths),
          ...(source ? { switchFromAssignmentId: source } : {})
        }),
        fingerprint: fingerprintOf(source)
      }
    },
    retry: false
  })
  const checked =
    !preview.isError && preview.data?.fingerprint === fingerprint ? preview.data.response.data?.preview : null
  const resetPreview = preview.reset
  const selectPlan = useCallback(
    (choice: ManagerCatalogPlan | null) => {
      setPlan(choice)
      setTermMonths(undefined)
      setSwitchFrom(undefined)
      setUnconfirmedSource(false)
      resetPreview()
    },
    [resetPreview]
  )
  const action = useManagerAction({
    mutationFn: async () => {
      if (!plan || !checked?.canSubmit || unconfirmedSource) throw new Error('Preview required')
      const response = await accessRequestSubmit({
        planId: plan.id,
        businessReason: reason.trim(),
        ...(switchFrom ? { switchFromAssignmentId: switchFrom } : {}),
        ...termMonthsPayload(termMonths)
      })
      if (!response.data?.request.id) throw new Error('Missing request result')
      return response
    },
    invalidate: [
      getMeAccessRequestListQueryKey(),
      getMeDepartmentTransferGetQueryKey(),
      getMeSoftwareRightListQueryKey(),
      getManagerDashboardGetQueryKey()
    ],
    onSuccess: (response) => {
      if (response.data?.request.id) onOpen(response.data.request.id)
    },
    onError: () => preview.reset()
  })
  const busy = action.blocked || preview.isPending
  if (params.get('ticket') === 'new')
    return (
      <div className='space-y-4'>
        <TicketForm
          requestTab='request-approval'
          onBusyChange={setTicketBusy}
          onDirty={() => setTicketDirty(true)}
          onCreated={(ticketId) =>
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.delete('ticket')
              next.set('ticketId', ticketId)
              return next
            })
          }
        />
        <ManagerButton
          disabled={ticketBusy}
          onClick={() => {
            if (ticketDirty) setLeavingTicket(true)
            else closeTicket()
          }}
        >
          {translate('ticket.back')}
        </ManagerButton>
        {leavingTicket && (
          <Dialog
            presentation='sheet'
            title={translate('ticket.unsavedTitle')}
            hint={translate('ticket.unsavedHint')}
            onClose={() => setLeavingTicket(false)}
          >
            <div className='flex justify-end gap-3'>
              <ManagerButton onClick={() => setLeavingTicket(false)}>{translate('ticket.keep')}</ManagerButton>
              <ManagerButton primary onClick={closeTicket}>
                {translate('ticket.discard')}
              </ManagerButton>
            </div>
          </Dialog>
        )}
      </div>
    )
  if (proposalMode)
    return (
      <div className='space-y-4'>
        <ManagerButton onClick={() => setProposalMode(false)}>{translate('proposalForm.back')}</ManagerButton>
        <SoftwareProposalForm
          maxExpectedUsers={50}
          onCreated={onOpen}
          onUsePlan={(planId) => {
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.set('planId', planId)
              return next
            })
            setProposalMode(false)
          }}
        />
      </div>
    )
  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap gap-3'>
        <ManagerButton
          disabled={busy}
          onClick={() =>
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.set('ticket', 'new')
              return next
            })
          }
        >
          {translate('ticket.create')}
        </ManagerButton>
        <ManagerButton disabled={busy} onClick={() => setProposalMode(true)}>
          {translate('proposalForm.open')}
        </ManagerButton>
      </div>
      <ManagerSection title={translate('departmentSoftware.personalRequest')}>
        <ManagerFormErrors fields={action.fields}>
          <form
            className='space-y-5'
            onSubmit={(event) => {
              event.preventDefault()
              if (!busy && !unconfirmedSource && reason.trim() && plan?.canSubmit && checked?.canSubmit) action.mutate()
            }}
          >
            <fieldset disabled={busy} className='space-y-4'>
              <ManagerCatalogPicker
                value={plan}
                onChange={selectPlan}
                disabled={busy}
                invalid={action.fields.includes('planId')}
              />
              <div className='grid items-start gap-4 sm:grid-cols-2'>
                <TermMonthsField
                  key={plan?.id ?? 'none'}
                  subject={plan?.provisioningType}
                  refusal={checked?.termRefusal}
                  invalid={action.fields.includes('termMonths')}
                  inputClassName={managerInputClass}
                  onChange={(months) => {
                    setTermMonths(months)
                    preview.reset()
                  }}
                />
              </div>
              <ManagerField label={manager('reason')}>
                <textarea
                  name='businessReason'
                  placeholder={manager('ui.placeholders.personalReason')}
                  required
                  maxLength={1000}
                  rows={3}
                  className={managerInputClass}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </ManagerField>
            </fieldset>
            {preview.isError && (
              <ManagerQueryState
                query={{ ...preview, isFetching: preview.isPending, refetch: () => plan && preview.mutate(switchFrom) }}
              />
            )}
            {checked && (
              <div className='space-y-3 border-t border-border/60 pt-4'>
                <RequestCostEstimate estimate={checked.costEstimate} />
                <RequestPlanSwitchSelector
                  key={`${plan?.id}:${switchFrom ?? ''}`}
                  preview={checked}
                  source={switchFrom}
                  disabled={busy}
                  onSelectionChange={() => setUnconfirmedSource(true)}
                  onConfirm={(source) => {
                    setSwitchFrom(source)
                    setUnconfirmedSource(false)
                    preview.mutate(source)
                  }}
                />
                {checked.cost?.termCutAt && (
                  <p role='status' className='text-sm text-warning-ink'>
                    {translate('termCutAt', { date: formatDate(checked.cost.termCutAt) })}
                  </p>
                )}
                {checked.limitExemption === REQUEST_LIMIT_EXEMPTION.TRANSFER_GRACE && (
                  <p className='text-sm text-primary-ink'>{translate('personnel.exemption')}</p>
                )}
                {!checked.canSubmit && (
                  <p role='status' className='text-sm text-warning-ink'>
                    {checked.termRefusal
                      ? translate(`termRefusal.${checked.termRefusal}`)
                      : translate(checked.limits.refusal ?? 'unknown', { defaultValue: translate('unknown') })}
                  </p>
                )}
                {isResourceId(checked.limits.openRequestId ?? '') && (
                  <Link
                    className='inline-flex min-h-11 items-center text-sm text-primary-ink underline'
                    to={{
                      search: new URLSearchParams({
                        tab: 'request-approval',
                        id: checked.limits.openRequestId!
                      }).toString()
                    }}
                  >
                    {translate('openRequest')}
                  </Link>
                )}
                <ol className='space-y-2 text-sm'>
                  {checked.chain.map((step) => (
                    <li key={step.sequence} className='flex flex-wrap justify-between gap-3'>
                      <span>{translate(step.kind, { defaultValue: translate('unknown') })}</span>
                      <span>
                        {step.assignee?.fullName ??
                          (step.waitingReason === REQUEST_WAITING_REASON.NO_DEPARTMENT_HEAD
                            ? translate('personnel.waitingHead')
                            : manager('notReported'))}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <ManagerActionState action={action} />
            <PlanSwitchRecovery error={action.error} context='submit' requestTab='request-approval' />
            <MobileFormActions>
              {checked?.canSubmit ? (
                <ManagerButton
                  primary
                  type='submit'
                  busy={action.isPending}
                  disabled={busy || unconfirmedSource || !plan?.canSubmit || !reason.trim()}
                >
                  {manager('submit')}
                </ManagerButton>
              ) : (
                <ManagerButton
                  primary
                  busy={preview.isPending}
                  disabled={busy || !plan || !reason.trim()}
                  onClick={(event) => {
                    if (plan && event.currentTarget.form?.reportValidity()) preview.mutate(switchFrom)
                  }}
                >
                  {translate('departmentSoftware.preview')}
                </ManagerButton>
              )}
            </MobileFormActions>
          </form>
        </ManagerFormErrors>
      </ManagerSection>
    </div>
  )
}
