import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  DeviceReturnTaskCompleteBodyDtoCondition,
  DeviceReturnTaskCompleteBodyDtoOutcome,
  DeviceReturnTaskCompleteBodyDtoSoftwareRemovalOutcome,
  DeviceReturnTaskCompleteBodyDtoActivationDecisionsItemLicenseRelease,
  type DeviceReturnTaskPageResponseDtoDataItemsItem
} from '~/shared/api/generated/model/device-return-tasks'
import { deviceReturnTaskComplete } from '~/shared/api/generated/operations/device-return-tasks/device-return-task-complete'
import { useDeviceHolderSoftwareList } from '~/shared/api/generated/operations/devices/device-holder-software-list'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { ItQueryState } from '../../shared/components/it-query-state'
import { useDeviceAccess } from '../hooks/use-device-access'
import { useDeviceFeedback } from '../hooks/use-device-feedback'
import { RETIREMENT_ACTIVATION_DECISION_LIMIT, useRetirementActivations } from '../hooks/use-retirement-activations'
import { useItEvidenceUpload } from '../../shared/hooks/use-it-evidence-upload'
import { ItEvidenceUpload } from '../../shared/components/it-evidence-upload'

export function DeviceReturnCompletion({
  task,
  onClose
}: {
  task: DeviceReturnTaskPageResponseDtoDataItemsItem
  onClose: () => void
}) {
  const { t: translate } = useTranslation('itDevices')
  const upload = useItEvidenceUpload('DEVICE_EVIDENCE')
  const access = useDeviceAccess()
  const [outcome, setOutcome] = useState<DeviceReturnTaskCompleteBodyDtoOutcome>(
    DeviceReturnTaskCompleteBodyDtoOutcome.RECEIVED
  )
  const [condition, setCondition] = useState<DeviceReturnTaskCompleteBodyDtoCondition>(
    DeviceReturnTaskCompleteBodyDtoCondition.USABLE
  )
  const [conditionNote, setConditionNote] = useState('')
  const [removal, setRemoval] = useState<DeviceReturnTaskCompleteBodyDtoSoftwareRemovalOutcome | ''>('')
  const [removalNote, setRemovalNote] = useState('')
  const [reason, setReason] = useState('')
  const [decisions, setDecisions] = useState<
    Record<string, DeviceReturnTaskCompleteBodyDtoActivationDecisionsItemLicenseRelease>
  >({})

  const holderSoftware = useDeviceHolderSoftwareList(task.device.id, { page: 1, pageSize: 50 })
  const activations = useRetirementActivations(
    task.device.id,
    access.authorized && outcome === DeviceReturnTaskCompleteBodyDtoOutcome.NOT_RECOVERED
  )
  const keyedActivations = (activations.data ?? []).filter((item) => item.plan.keyBinding === 'DEVICE_KEY')

  const feedback = useDeviceFeedback(task.device.id, undefined, onClose)
  const canComplete = access.canCompleteTask(task)
  const isReceived = outcome === DeviceReturnTaskCompleteBodyDtoOutcome.RECEIVED
  const allDecisionsChosen =
    keyedActivations.length <= RETIREMENT_ACTIVATION_DECISION_LIMIT &&
    keyedActivations.every((item) => !!decisions[item.id])
  const valid =
    upload.ready &&
    canComplete &&
    (isReceived ? !!removal : activations.isSuccess && !activations.isFetching && allDecisionsChosen)

  const mutation = useMutation({
    mutationFn: () =>
      deviceReturnTaskComplete(
        task.id,
        isReceived
          ? {
              evidenceDocumentIds: upload.ids,
              outcome,
              condition,
              ...(conditionNote.trim() ? { conditionNote: conditionNote.trim() } : {}),
              softwareRemoval: {
                outcome: removal as DeviceReturnTaskCompleteBodyDtoSoftwareRemovalOutcome,
                ...(removalNote.trim() ? { note: removalNote.trim() } : {})
              }
            }
          : {
              evidenceDocumentIds: upload.ids,
              outcome,
              ...(reason.trim() ? { reason: reason.trim() } : {}),
              ...(keyedActivations.length
                ? {
                    activationDecisions: keyedActivations.map((item) => ({
                      activationId: item.id,
                      licenseRelease: decisions[item.id]
                    }))
                  }
                : {})
            }
      ),
    retry: false,
    ...feedback,
    onError: (error) => {
      upload.reject(error)
      return feedback.onError(error)
    }
  })

  return (
    <ItFormDialog
      wide
      title={translate('completeReturnTask')}
      onClose={onClose}
      pending={mutation.isPending || upload.pending}
      danger={!isReceived}
      submitLabel={translate('completeReturnTask')}
      submitDisabled={!valid}
      onSubmit={(event) => {
        event.preventDefault()
        if (valid && !mutation.isPending) mutation.mutate()
      }}
    >
      <p className='text-sm text-muted-foreground'>
        {task.device.assetCode} · {task.device.hostname} · {task.employee.fullName}
      </p>
      {task.employee.id === access.employeeId && (
        <p role='alert' className='text-sm text-danger'>
          {translate('returnSelfBlocked')}
        </p>
      )}
      {task.waiting && (
        <p role='status' className='text-sm text-muted-foreground'>
          {translate('returnWaitingNotice')}
        </p>
      )}
      <ItField label={translate('returnOutcome')}>
        <select
          className={itInputClass}
          value={outcome}
          onChange={(event) => setOutcome(event.target.value as DeviceReturnTaskCompleteBodyDtoOutcome)}
        >
          {Object.values(DeviceReturnTaskCompleteBodyDtoOutcome).map((value) => (
            <option key={value} value={value}>
              {translate(`returnOutcomes.${value}`)}
            </option>
          ))}
        </select>
      </ItField>
      {isReceived ? (
        <>
          <ItQueryState query={holderSoftware}>
            <div className='rounded-md border border-border bg-surface-subtle p-3 text-sm'>
              <p className='font-medium'>{translate('holderPersonalSoftware')}</p>
              {holderSoftware.data?.data?.items.length ? (
                <ul className='mt-2 list-disc space-y-1 pl-5 text-xs text-muted-foreground'>
                  {holderSoftware.data.data.items.map((item) => (
                    <li key={item.assignmentId}>
                      {item.applicationName} · {item.planName}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className='mt-1 text-xs text-muted-foreground'>{translate('noHolderSoftware')}</p>
              )}
            </div>
          </ItQueryState>
          <p className='text-xs text-muted-foreground'>{translate('activationsStayOnReturn')}</p>
          <ItField label={translate('condition')}>
            <select
              className={itInputClass}
              value={condition}
              onChange={(event) => setCondition(event.target.value as DeviceReturnTaskCompleteBodyDtoCondition)}
            >
              {Object.values(DeviceReturnTaskCompleteBodyDtoCondition).map((value) => (
                <option key={value} value={value}>
                  {translate(`conditions.${value}`)}
                </option>
              ))}
            </select>
          </ItField>
          <ItField label={translate('conditionNoteOptional')}>
            <textarea
              className={itInputClass}
              maxLength={1000}
              value={conditionNote}
              onChange={(event) => setConditionNote(event.target.value)}
            />
          </ItField>
          <ItField label={translate('softwareRemoval')}>
            <select
              required
              className={itInputClass}
              value={removal}
              onChange={(event) =>
                setRemoval(event.target.value as DeviceReturnTaskCompleteBodyDtoSoftwareRemovalOutcome | '')
              }
            >
              <option value=''>{translate('chooseRemoval')}</option>
              {Object.values(DeviceReturnTaskCompleteBodyDtoSoftwareRemovalOutcome).map((value) => (
                <option key={value} value={value}>
                  {translate(`removalOutcomes.${value}`)}
                </option>
              ))}
            </select>
          </ItField>
          <ItField label={translate('noteOptional')}>
            <textarea
              className={itInputClass}
              maxLength={1000}
              value={removalNote}
              onChange={(event) => setRemovalNote(event.target.value)}
            />
          </ItField>
        </>
      ) : (
        <>
          <ItField label={translate('noteOptional')} hint={translate('hints.reason')}>
            <textarea
              className={itInputClass}
              maxLength={1000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </ItField>
          <ItQueryState query={activations}>
            {keyedActivations.length > 0 && (
              <div className='space-y-3 rounded-md border border-border p-3'>
                <p className='text-sm font-medium'>{translate('activationDecisions')}</p>
                {keyedActivations.length > RETIREMENT_ACTIVATION_DECISION_LIMIT && (
                  <p role='status' className='text-sm text-warning-ink'>
                    {translate('retirementActivationLimit')}
                  </p>
                )}
                {keyedActivations.map((item) => (
                  <ItField key={item.id} label={`${item.application.name} · ${item.plan.name}`}>
                    <select
                      required
                      className={itInputClass}
                      value={decisions[item.id] ?? ''}
                      onChange={(event) =>
                        setDecisions((current) => ({
                          ...current,
                          [item.id]: event.target
                            .value as DeviceReturnTaskCompleteBodyDtoActivationDecisionsItemLicenseRelease
                        }))
                      }
                    >
                      <option value=''>{translate('chooseRemoval')}</option>
                      {Object.values(DeviceReturnTaskCompleteBodyDtoActivationDecisionsItemLicenseRelease).map(
                        (choice) => (
                          <option key={choice} value={choice}>
                            {translate(`activationReleaseChoice.${choice}`)}
                          </option>
                        )
                      )}
                    </select>
                  </ItField>
                ))}
              </div>
            )}
          </ItQueryState>
        </>
      )}
      <ItEvidenceUpload upload={upload} disabled={mutation.isPending} />
    </ItFormDialog>
  )
}
