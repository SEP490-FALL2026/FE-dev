import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRequestableApplicationGet } from '~/shared/api/generated/operations/requestable-software/requestable-application-get'
import type { WorkspaceChoice } from '~/shared/ui/workspace-choice-select'
import { EmployeeQueryState } from '../../shared/components/employee-api-ui'
import { EmployeeCatalogPlans, type CatalogPlan } from './employee-catalog-plans'
import { isCatalogSensitivity } from '../enums/catalog-sensitivity'
import { EmployeeDepartmentApplication } from './employee-department-application'
import type { MyDepartmentSoftwareListResponseDtoDataItemsItem } from '~/shared/api/generated/model/department-software-list/myDepartmentSoftwareListResponseDtoDataItemsItem'
import { useDepartmentSoftware } from '~/entities/request/use-department-software'

export function EmployeeCatalogPicker({
  value,
  onChange,
  disabled,
  invalid,
  allowDraft = true,
  onSelectPlanId
}: {
  value: CatalogPlan | null
  onChange: (plan: CatalogPlan | null) => void
  disabled: boolean
  invalid?: boolean
  allowDraft?: boolean
  onSelectPlanId?: (id: string) => void
}) {
  const { t: translate } = useTranslation('employee')
  const [chosenApplication, setApplication] = useState<WorkspaceChoice | null>(null)
  const [departmentEntry, setDepartmentEntry] = useState<MyDepartmentSoftwareListResponseDtoDataItemsItem | null>(null)
  const department = useDepartmentSoftware(!disabled)
  const application =
    chosenApplication ?? (value ? { value: value.application.id, label: value.application.name } : null)
  const query = useRequestableApplicationGet(application?.value ?? '', { query: { enabled: !!application } })
  const details = !query.isError ? query.data?.data : null
  return (
    <section aria-label={translate('catalog.selection')} className='space-y-4'>
      <div className='grid items-start gap-5 sm:grid-cols-2'>
        <EmployeeDepartmentApplication
          value={application}
          selectedEntry={departmentEntry}
          disabled={disabled}
          onSelect={(entry) => {
            setDepartmentEntry(entry)
            setApplication({ value: entry.applicationId, label: entry.applicationName })
            onChange(null)
            if (entry.planId) onSelectPlanId?.(entry.planId)
          }}
        />
        <EmployeeCatalogPlans
          key={application?.value ?? 'none'}
          applicationId={application?.value ?? ''}
          disabled={disabled || !details}
          value={value}
          invalid={invalid}
          allowDraft={allowDraft}
          allowedPlanIds={
            department.data?.items.some((entry) => entry.applicationId === application?.value && !entry.planId)
              ? undefined
              : (department.data?.items
                  .filter((entry) => entry.applicationId === application?.value && entry.planId)
                  .map((entry) => entry.planId!) ?? [])
          }
          onChange={(plan) =>
            onChange(plan && details ? { ...plan, canSubmit: plan.canSubmit && details.canSubmit } : null)
          }
        />
      </div>
      {application && (
        <>
          <EmployeeQueryState query={query} empty={!details} emptyTitle={translate('catalog.noDetails')} />
          {details && (
            <dl className='soft-panel grid gap-4 p-4 text-sm sm:grid-cols-3'>
              <div>
                <dt className='text-xs text-muted-foreground'>{translate('catalog.vendor')}</dt>
                <dd className='mt-1 truncate font-medium' title={details.vendorName ?? undefined}>
                  {details.vendorName ?? translate('noValue')}
                </dd>
              </div>
              <div>
                <dt className='text-xs text-muted-foreground'>{translate('catalog.functionalGroup')}</dt>
                <dd className='mt-1 truncate font-medium' title={details.functionalGroup?.name}>
                  {details.functionalGroup?.name ?? translate('noValue')}
                </dd>
              </div>
              <div>
                <dt className='text-xs text-muted-foreground'>{translate('catalog.sensitivity')}</dt>
                <dd className='mt-1 font-medium'>
                  {isCatalogSensitivity(details.dataSensitivity)
                    ? translate(`catalog.sensitivities.${details.dataSensitivity}`)
                    : translate('unknownStatus')}
                </dd>
              </div>
            </dl>
          )}
        </>
      )}
    </section>
  )
}
