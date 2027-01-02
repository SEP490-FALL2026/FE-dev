import { PROVISIONING_TYPE } from '~/entities/request/enums/provisioning-type'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { EmployeeFormStep } from '../../shared/components/employee-layout'
import {
  EmployeeFormErrors,
  EmployeeButton,
  EmployeeSection,
  employeeInputClass
} from '../../shared/components/employee-api-ui'
import {
  readRequestFields,
  useLiveRequestForm,
  type RequestMode,
  type RequestFields
} from '../hooks/use-live-request-form'
import { EmployeePreviewResults } from './employee-preview-results'
import { PlanSwitchRecovery } from '~/entities/request/components/plan-switch-recovery'
import { LiveGroupMembers } from './live-group-members'
import { EmployeeCatalogPicker } from './employee-catalog-picker'
import { EmployeeCatalogPlanDetails } from './employee-catalog-plan-details'
import { EmployeeRequestDetailsFields } from './employee-request-details-fields'
import { EmployeeTicketRefusals } from './employee-ticket-refusals'
import { useRequestAssignments } from '../hooks/use-request-assignments'
import { useEmployeeCatalogSelection } from '../hooks/use-employee-catalog-selection'
import type { EmployeeTabKey } from '../../enums'
import { TermMonthsField } from '~/entities/request/components/term-months-field'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { termRule } from '~/entities/request/term-months'
import { EmployeeAdditionalSoftware, type AdditionalSoftware } from './employee-additional-software'
import { useFormValidation } from '~/shared/hooks/use-form-validation'
import { MobileFormActions } from '~/shared/ui/mobile-form-actions'

export function LiveCreateForm({
  mode,
  initialPlanId = '',
  assignmentId,

  onSelectTab,
  onDirty,
  onBusyChange
}: {
  mode: RequestMode
  initialPlanId?: string
  assignmentId: string
  onSelectTab: (tab: EmployeeTabKey, params?: Record<string, string>) => void
  onDirty: () => void
  onBusyChange: (busy: boolean) => void
}) {
  const { t: translate } = useTranslation('employee')
  const { t: flow } = useTranslation('requestFlow')
  const { formatDate } = useWorkspaceFormat()
  const formRef = useRef<HTMLFormElement>(null)
  const submittedFields = useRef<RequestFields | null>(null)
  const [selectedAssignmentId, setAssignmentId] = useState(assignmentId)
  const nextSoftwareKey = useRef(0)
  const [softwareRows, setSoftwareRows] = useState<{ key: number; value?: AdditionalSoftware }[]>([])
  const [switchSources, setSwitchSources] = useState<Record<string, string>>({})
  const [unconfirmedSources, setUnconfirmedSources] = useState<Record<string, boolean>>({})
  const assignments = useRequestAssignments(mode)
  const selectedAssignment = assignments.items.find((item) => item.assignmentId === selectedAssignmentId)
  const selection = useEmployeeCatalogSelection(initialPlanId, mode === 'group')
  const { plan, setPlan } = selection
  const workflow = useLiveRequestForm(
    mode,
    (id, returned, ticket, multiple) =>
      ticket
        ? onSelectTab('my-requests', { ticketId: id })
        : multiple
          ? onSelectTab('my-requests')
          : onSelectTab(returned ? 'return-detail' : 'request-detail', { id }),
    () => onSelectTab('my-requests')
  )
  const resetPreview = workflow.preview.reset
  const validation = useFormValidation(workflow.feedback.issues)
  const updateSoftware = useCallback(
    (key: number, value: AdditionalSoftware) => {
      setSoftwareRows((rows) => rows.map((row) => (row.key === key ? { ...row, value } : row)))
      resetPreview()
    },
    [resetPreview]
  )
  const readFields = (form: HTMLFormElement, sources = switchSources): RequestFields => {
    if (workflow.sentCount > 0 && submittedFields.current) return submittedFields.current
    const fields = readRequestFields(form)
    const result = {
      ...fields,
      switchFromAssignmentId: mode === 'individual' ? sources[fields.planId] : undefined,
      additionalSoftware: softwareRows.flatMap(({ value }) =>
        value
          ? [
              {
                planId: value.planId,
                businessReason: fields.businessReason,
                ...(sources[value.planId] ? { switchFromAssignmentId: sources[value.planId] } : {}),
                ...(value.termMonths === undefined ? {} : { termMonths: value.termMonths })
              }
            ]
          : []
      ),
      ticketEligible: plan?.costsMoney === true && softwareRows.every(({ value }) => value?.costsMoney === true)
    }
    submittedFields.current = result
    return result
  }
  const busy = workflow.submit.isPending || workflow.preview.isPending
  useEffect(() => {
    onBusyChange(busy)
  }, [busy, onBusyChange])
  const needsPreview = mode === 'individual' || mode === 'group'
  const preview = workflow.previewResult
  const planIds = [plan?.id, ...softwareRows.map(({ value }) => value?.planId)].filter(Boolean)
  const duplicatePlan = new Set(planIds).size !== planIds.length
  const partiallySent = workflow.sentCount > 0
  const softwareBlocked = busy || workflow.feedback.blocked || partiallySent
  const selectionIncomplete =
    planIds.some((planId) => !!planId && unconfirmedSources[planId]) ||
    duplicatePlan ||
    softwareRows.some(({ value }) => !value?.ready) ||
    (needsPreview &&
      (!selection.ready || (mode === 'group' && (workflow.members.length < 2 || workflow.members.length > 10)))) ||
    ((mode === 'renewal' || mode === 'return') &&
      (!selectedAssignment ||
        assignments.query.isFetching ||
        assignments.query.isError ||
        (mode === 'renewal' && workflow.renewalWindow?.assignmentId === selectedAssignmentId)))
  const onReview = () => {
    if (!selectionIncomplete && formRef.current && validation.validate(formRef.current))
      workflow.preview.mutate(readFields(formRef.current))
  }
  return (
    <EmployeeSection>
      {mode === 'renewal' && workflow.renewalWindow?.assignmentId === selectedAssignmentId && (
        <p role='status' className='text-sm text-muted-foreground'>
          {workflow.renewalWindow.opensOn && Number.isFinite(Date.parse(workflow.renewalWindow.opensOn))
            ? flow('renewalWindow', { date: formatDate(workflow.renewalWindow.opensOn) })
            : flow('renewalWindowUnknown')}
        </p>
      )}
      {mode === 'return' && <p className='text-sm text-muted-foreground'>{translate('returnHint')}</p>}
      {mode === 'renewal' && selectedAssignment?.provisioningType === PROVISIONING_TYPE.K2 && (
        <p className='text-sm text-muted-foreground'>{flow('renewalBoundaryHint')}</p>
      )}
      <form
        noValidate
        onChangeCapture={validation.onChangeCapture}
        ref={formRef}
        className='space-y-5'
        onChange={(event) => {
          const field = event.nativeEvent.target
          if (
            (field instanceof HTMLInputElement ||
              field instanceof HTMLTextAreaElement ||
              field instanceof HTMLSelectElement) &&
            field.name &&
            field.name !== 'businessReason'
          ) {
            workflow.clearPreview()
            setUnconfirmedSources({})
          }
        }}
        onSubmit={(event) => {
          event.preventDefault()
          if (
            !busy &&
            !workflow.feedback.blocked &&
            !selectionIncomplete &&
            (!needsPreview || (selection.canSubmit && softwareRows.every(({ value }) => value?.canSubmit))) &&
            validation.validate(event.currentTarget)
          )
            workflow.submit.mutate({ fields: readFields(event.currentTarget), draft: false })
        }}
      >
        <EmployeeFormErrors fields={workflow.feedback.invalidFields} validation={validation}>
          <fieldset disabled={softwareBlocked} className='min-w-0 space-y-5'>
            {needsPreview && (
              <EmployeeFormStep step={1} title={translate('ui.create.softwareStep')}>
                <EmployeeCatalogPicker
                  group={mode === 'group'}
                  value={plan}
                  startInCatalog={!!initialPlanId}
                  onSelectPlanId={(id) => {
                    validation.clear('planId')
                    onDirty()
                    setSwitchSources({})
                    setUnconfirmedSources({})
                    selection.setPlanId(id)
                    workflow.clearPreview()
                  }}
                  onChange={(choice) => {
                    validation.clear('planId')
                    onDirty()
                    setSwitchSources({})
                    setUnconfirmedSources({})
                    setPlan(choice)
                    workflow.clearPreview()
                  }}
                  disabled={softwareBlocked}
                  invalid={!!validation.messages.planId}
                />
                <EmployeeCatalogPlanDetails selection={selection} />
                {!plan && <p className='text-sm text-muted-foreground'>{flow('departmentSoftware.askHead')}</p>}
                <div className='grid items-start gap-5 sm:grid-cols-2'>
                  <TermMonthsField
                    key={plan?.id ?? 'none'}
                    subject={plan?.provisioningType}
                    refusal={preview?.preview?.termRefusal ?? preview?.groupCheck?.termRefusal}
                    invalid={!!validation.messages.termMonths}
                    inputClassName={employeeInputClass}
                    placeholder={translate('ui.placeholders.termMonths')}
                    onChange={workflow.clearPreview}
                  />
                </div>
                {mode === 'individual' &&
                  softwareRows.map((row, index) => (
                    <EmployeeAdditionalSoftware
                      key={row.key}
                      rowKey={row.key}
                      position={index + 2}
                      disabled={softwareBlocked}
                      onChange={updateSoftware}
                      onRemove={() => {
                        onDirty()
                        setSoftwareRows((rows) => rows.filter((item) => item.key !== row.key))
                        workflow.clearPreview()
                      }}
                    />
                  ))}
                {mode === 'individual' && (
                  <EmployeeButton
                    disabled={softwareBlocked || softwareRows.length >= 5}
                    onClick={() => {
                      onDirty()
                      setSoftwareRows((rows) => [...rows, { key: nextSoftwareKey.current++ }])
                      workflow.clearPreview()
                    }}
                  >
                    <Plus aria-hidden strokeWidth={1.5} className='size-4' />
                    {translate('multipleSoftware.add')}
                  </EmployeeButton>
                )}
                {duplicatePlan && (
                  <p role='alert' className='text-sm text-danger-ink'>
                    {translate('multipleSoftware.duplicate')}
                  </p>
                )}
                <EmployeeTicketRefusals error={workflow.submit.error} />
              </EmployeeFormStep>
            )}
            {mode === 'group' && (
              <EmployeeFormStep step={2} title={translate('members')}>
                <LiveGroupMembers
                  members={workflow.members}
                  disabled={softwareBlocked}
                  invalid={Object.keys(validation.messages).some(
                    (field) => field === 'lines' || field.startsWith('lines.')
                  )}
                  onChange={(members) => {
                    onDirty()
                    workflow.setMembers(members)
                    workflow.clearPreview()
                  }}
                />
              </EmployeeFormStep>
            )}
            <EmployeeRequestDetailsFields
              multiple={softwareRows.length > 0}
              mode={mode}
              assignments={assignments}
              assignmentId={selectedAssignmentId}
              selectedAssignment={selectedAssignment}
              disabled={busy || workflow.feedback.blocked}
              partiallySent={partiallySent}
              invalidAssignment={!!validation.messages.assignmentId}
              onAssignment={(id) => {
                validation.clear('assignmentId')
                onDirty()
                setAssignmentId(id)
              }}
            />
          </fieldset>
          <PlanSwitchRecovery error={workflow.submit.error} context='submit' />
          <EmployeePreviewResults
            workflow={workflow}
            termAsked={termRule(plan?.provisioningType).asked}
            additionalTermAsked={softwareRows.map(({ value }) => value?.termAsked === true)}
            individual={mode === 'individual'}
            sources={switchSources}
            disabled={softwareBlocked}
            onSelectionChange={(planId) => setUnconfirmedSources((previous) => ({ ...previous, [planId]: true }))}
            onSwitch={(planId, source) => {
              if (!formRef.current || busy || workflow.feedback.blocked) return
              const sources = { ...switchSources, [planId]: source }
              onDirty()
              setSwitchSources(sources)
              setUnconfirmedSources((previous) => ({ ...previous, [planId]: false }))
              workflow.preview.mutate(readFields(formRef.current, sources))
            }}
          />
          {partiallySent && (
            <div role='status' className='space-y-2 text-sm'>
              <p>{translate('multipleSoftware.sent', { count: workflow.sentCount })}</p>
              <EmployeeButton onClick={() => onSelectTab('my-requests')}>{translate('myRequests')}</EmployeeButton>
            </div>
          )}
          {workflow.feedback.unknownOutcome && (
            <p role='status' className='text-sm text-warning-ink'>
              {translate('errors.unknownOutcome')}
            </p>
          )}
          <MobileFormActions>
            {needsPreview && softwareRows.length === 0 && (
              <EmployeeButton
                type='button'
                disabled={busy || workflow.feedback.blocked || selectionIncomplete}
                onClick={() => {
                  if (!selectionIncomplete && formRef.current && validation.validate(formRef.current))
                    workflow.submit.mutate({ fields: readFields(formRef.current), draft: true })
                }}
              >
                {translate('saveDraft')}
              </EmployeeButton>
            )}
            {needsPreview && !preview ? (
              <EmployeeButton
                primary
                type='button'
                busy={workflow.preview.isPending}
                disabled={workflow.submit.isPending || workflow.feedback.blocked || selectionIncomplete}
                onClick={onReview}
              >
                {workflow.feedback.retrySeconds
                  ? translate('retryAfter', { seconds: workflow.feedback.retrySeconds })
                  : translate('review')}
              </EmployeeButton>
            ) : (
              <EmployeeButton
                primary
                type='submit'
                busy={workflow.submit.isPending}
                disabled={
                  busy ||
                  workflow.feedback.blocked ||
                  selectionIncomplete ||
                  (needsPreview &&
                    (!preview?.canSubmit ||
                      !selection.canSubmit ||
                      softwareRows.some(({ value }) => !value?.canSubmit)))
                }
              >
                {workflow.feedback.retrySeconds
                  ? translate('retryAfter', { seconds: workflow.feedback.retrySeconds })
                  : translate('submit')}
              </EmployeeButton>
            )}
          </MobileFormActions>
        </EmployeeFormErrors>
      </form>
    </EmployeeSection>
  )
}
