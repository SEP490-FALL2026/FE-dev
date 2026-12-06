import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { isResourceId } from '../manager-identifiers'
import { useRequestableApplicationGet } from '~/shared/api/generated/operations/requestable-software/requestable-application-get'
import { useRequestablePlanGet } from '~/shared/api/generated/operations/requestable-software/requestable-plan-get'
import type { RequestablePlanResponseDtoData } from '~/shared/api/generated/model/requestable-software/requestablePlanResponseDtoData'
import type { WorkspaceChoice } from '~/shared/ui/workspace-choice-select'
import { ManagerQueryState } from './manager-api-ui'
import { ManagerCatalogPlans } from './manager-catalog-plans'
import { isCatalogSensitivity } from '../enums/catalog-sensitivity'
import { useDepartmentSoftware } from '~/entities/request/use-department-software'
import { ManagerField } from './manager-api-ui'
import { ManagerSelect } from './manager-select'

export type ManagerCatalogPlan = NonNullable<RequestablePlanResponseDtoData>
export function ManagerCatalogPicker({
  value,
  onChange,
  disabled,
  invalid,
  initialPlanId,
  heading
}: {
  value: ManagerCatalogPlan | null
  onChange: (plan: ManagerCatalogPlan | null) => void
  disabled: boolean
  invalid?: boolean
  initialPlanId?: string
  heading?: ReactNode
}) {
  const { t: translate } = useTranslation('employee')
  const { t: managerTranslate } = useTranslation('manager')
  const [chosenApplication, setApplication] = useState<WorkspaceChoice | null>(null)
  const department = useDepartmentSoftware(!disabled)
  const [params] = useSearchParams()
  const [selectedId, setSelectedId] = useState(
    () => initialPlanId ?? (isResourceId(params.get('planId') ?? '') ? (params.get('planId') ?? '') : '')
  )
  const planQuery = useRequestablePlanGet(selectedId, { query: { enabled: !!selectedId } })
  const plan = !planQuery.isError ? planQuery.data?.data : null
  const application = chosenApplication ?? (plan ? { value: plan.application.id, label: plan.application.name } : null)
  const applicationQuery = useRequestableApplicationGet(application?.value ?? '', { query: { enabled: !!application } })
  const details = !applicationQuery.isError ? applicationQuery.data?.data : null
  const listed =
    !!plan &&
    !!department.data?.items.some(
      (entry) => entry.applicationId === plan.application.id && (!entry.planId || entry.planId === plan.id)
    )
  useEffect(() => {
    onChange(
      plan && details && listed && plan.application.id === application?.value
        ? { ...plan, canSubmit: plan.canSubmit && details.canSubmit }
        : null
    )
  }, [plan, details, listed, application?.value, onChange])
  return (
    <section aria-label={translate('catalog.selection')} className={heading ? 'space-y-3' : 'space-y-4'}>
      <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>{heading}</div>
      <div className='grid items-start gap-x-5 gap-y-3 sm:grid-cols-2'>
        <ManagerField label={translate('catalog.application')}>
          <ManagerSelect
            value={application?.value ?? ''}
            selectedLabel={application?.label}
            disabled={disabled || department.isError}
            loading={department.isFetching}
            placeholder={translate('ui.placeholders.departmentApplication')}
            emptyText={managerTranslate('empty')}
            options={Array.from(
              new Map(
                (department.data?.items ?? []).map((entry) => [
                  entry.applicationId,
                  { value: entry.applicationId, label: entry.applicationName }
                ])
              ).values()
            )}
            onChange={(_id, option) => {
              if (!option) return
              const choice = { value: option.value, label: option.label }
              if (choice.value === application?.value) return
              setApplication(choice)
              setSelectedId('')
              onChange(null)
            }}
          />
        </ManagerField>
        <ManagerCatalogPlans
          key={application?.value ?? 'none'}
          applicationId={application?.value ?? ''}
          disabled={disabled || !details}
          value={value}
          invalid={invalid}
          allowedPlanIds={
            department.data?.items.some((entry) => entry.applicationId === application?.value && !entry.planId)
              ? undefined
              : (department.data?.items
                  .filter((entry) => entry.applicationId === application?.value && entry.planId)
                  .map((entry) => entry.planId!) ?? [])
          }
          onChange={(row) => {
            if (row?.id === selectedId) return
            if (application && !chosenApplication) setApplication(application)
            setSelectedId(row?.id ?? '')
            onChange(null)
          }}
        />
      </div>
      {department.isError && <ManagerQueryState query={department} />}
      {application && (
        <ManagerQueryState query={applicationQuery} empty={!details} emptyTitle={translate('catalog.noDetails')} />
      )}
      {details && (
        <dl className='soft-panel grid gap-4 p-4 text-sm sm:grid-cols-3'>
          <div>
            <dt className='text-xs text-muted-foreground'>{translate('catalog.vendor')}</dt>
            <dd className='mt-1 truncate' title={details.vendorName ?? undefined}>
              {details.vendorName ?? translate('noValue')}
            </dd>
          </div>
          <div>
            <dt className='text-xs text-muted-foreground'>{translate('catalog.functionalGroup')}</dt>
            <dd className='mt-1 truncate' title={details.functionalGroup?.name}>
              {details.functionalGroup?.name ?? translate('noValue')}
            </dd>
          </div>
          <div>
            <dt className='text-xs text-muted-foreground'>{translate('catalog.sensitivity')}</dt>
            <dd className='mt-1'>
              {isCatalogSensitivity(details.dataSensitivity)
                ? translate(`catalog.sensitivities.${details.dataSensitivity}`)
                : translate('unknownStatus')}
            </dd>
          </div>
        </dl>
      )}
      {!!selectedId && (
        <ManagerQueryState query={planQuery} empty={!plan} emptyTitle={translate('catalog.noDetails')} />
      )}
      {value && (
        <dl className='grid gap-4 text-sm sm:grid-cols-2'>
          <div>
            <dt className='text-xs text-muted-foreground'>{managerTranslate('integration.sharing')}</dt>
            <dd>
              {value.sharingPolicy
                ? managerTranslate(
                    `integration.sharingValues.${value.sharingPolicy}` as 'integration.sharingValues.ALLOWED',
                    { defaultValue: managerTranslate('unknownStatus') }
                  )
                : managerTranslate('notReported')}
            </dd>
          </div>
          <div>
            <dt className='text-xs text-muted-foreground'>{managerTranslate('integration.dataLoss')}</dt>
            <dd>{managerTranslate(value.dataLossOnRemoval ? 'integration.yes' : 'integration.no')}</dd>
          </div>
        </dl>
      )}
    </section>
  )
}
