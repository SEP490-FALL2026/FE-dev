import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDepartmentList } from '~/shared/api/generated/operations/departments/department-list'
import { useDepartmentSoftwareList } from '~/shared/api/generated/operations/department-software-list/department-software-list'
import { AdminField, adminInputClass, adminButtonClass } from '../../shared/components/admin-form'
import { AdminSelect } from '../../shared/components/admin-select'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { uuidPattern } from '../../shared/components/personnel-form'

type Selection = { id: string; name: string }
const applicationPattern = new RegExp(`^${uuidPattern}$`)

export function HandoverApplication({
  application,
  onSelect
}: {
  application: Selection | null
  onSelect: (next: Selection | null) => void
}) {
  const { t: translate } = useTranslation('adminAccounts')
  const [manual, setManual] = useState(false)
  const [identifier, setIdentifier] = useState('')
  const [department, setDepartment] = useState<Selection | null>(null)
  const [departmentPage, setDepartmentPage] = useState(1)
  const [page, setPage] = useState(1)
  const departments = useDepartmentList(
    { status: 'ACTIVE', page: departmentPage, pageSize: 20 },
    { query: { enabled: !manual } }
  )
  const software = useDepartmentSoftwareList(
    department?.id ?? '',
    { page, pageSize: 20 },
    { query: { enabled: !manual && !!department } }
  )
  const choices = new Map(software.data?.data?.items.map((item) => [item.applicationId, item.applicationName]))
  const invalid = !!identifier && !applicationPattern.test(identifier)
  return (
    <>
      <button
        type='button'
        className={`${adminButtonClass} justify-self-start`}
        onClick={() => {
          setManual(!manual)
          setIdentifier('')
          onSelect(null)
        }}
      >
        {translate(manual ? 'applicationHandover.byDepartment' : 'applicationHandover.byId')}
      </button>
      {manual ? (
        <AdminField
          label={translate('applicationHandover.applicationId')}
          description={translate('applicationHandover.manualHelp')}
          error={invalid ? translate('applicationHandover.invalidApplication') : undefined}
        >
          <input
            required
            autoComplete='off'
            spellCheck={false}
            className={adminInputClass}
            aria-invalid={invalid}
            pattern={uuidPattern}
            value={identifier}
            onChange={(event) => {
              const id = event.target.value.trim()
              setIdentifier(id)
              onSelect(applicationPattern.test(id) ? { id, name: id } : null)
            }}
          />
        </AdminField>
      ) : (
        <>
          <AdminQueryState query={departments}>
            <AdminField
              label={translate('applicationHandover.department')}
              description={translate('applicationHandover.departmentHelp')}
              required
            >
              <AdminSelect
                required
                value={department?.id ?? ''}
                selectedLabel={department?.name}
                options={(departments.data?.data?.items ?? []).map((item) => ({
                  value: item.id,
                  label: item.name,
                  description: item.code
                }))}
                placeholder={translate('applicationHandover.byDepartment')}
                onChange={(_, option) => {
                  setDepartment(option ? { id: option.value, name: option.label } : null)
                  setPage(1)
                  onSelect(null)
                }}
              />
            </AdminField>
            {(departments.data?.data?.pagination.totalPages ?? 0) > 1 && (
              <AdminPagination
                pagination={departments.data?.data?.pagination}
                onPageChange={setDepartmentPage}
                disabled={departments.isFetching}
              />
            )}
          </AdminQueryState>
          {department && (
            <AdminQueryState query={software}>
              <AdminField
                label={translate('applicationHandover.application')}
                description={translate('applicationHandover.applicationHelp')}
                required
              >
                <AdminSelect
                  required
                  value={application?.id ?? ''}
                  selectedLabel={application?.name}
                  options={Array.from(choices, ([value, label]) => ({ value, label }))}
                  placeholder={translate('ui.pickApplication')}
                  emptyText={translate('ui.noApplications')}
                  onChange={(_, option) => onSelect(option ? { id: option.value, name: option.label } : null)}
                />
              </AdminField>
              {(software.data?.data?.pagination.totalPages ?? 0) > 1 && (
                <AdminPagination
                  pagination={software.data?.data?.pagination}
                  onPageChange={setPage}
                  disabled={software.isFetching}
                />
              )}
            </AdminQueryState>
          )}
        </>
      )}
    </>
  )
}
