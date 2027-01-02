import { DirectoryAvatar } from './directory-avatar'
import { useId, useState, type ReactNode } from 'react'
import { ListFilter, Search, UsersRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import type { EmployeeListParams } from '~/shared/api/generated/model/employees'
import { AppUserListRole } from '~/shared/api/generated/model/app-users/appUserListRole'
import { WorkspaceDataTable } from '~/shared/ui/workspace-data-table'
import { AdminField, adminInputClass, adminButtonClass } from '../../shared/components/admin-form'
import { AdminSelect } from '../../shared/components/admin-select'
import { AdminSectionTitle } from '../../shared/components/admin-page-header'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { WorkspaceEmptyState } from '~/shared/ui/workspace-empty-state'
import { AdminPagination } from '../../shared/components/admin-pagination'
import { EmployeeDepartmentSelect } from '../../shared/components/employee-department-select'
import { value } from '../../shared/components/personnel-form'
import { PersonnelCode } from '../../shared/components/personnel-list'
import { employeeWorkStates } from '../enums/employee-work-state'
import { employmentTypes } from '../enums/employment-type'
import { EmployeeDetail } from './employee-detail'
import { useEmployeeDirectory } from '../hooks/use-employee-directory'
import { useQuery } from '@tanstack/react-query'
import { employeeProfileLookup } from '~/shared/api/generated/operations/profile/employee-profile-lookup'

export function EmployeeDirectory({
  onCorrect,
  renderAccountDetail
}: {
  onCorrect: (employeeId: string) => void
  renderAccountDetail?: (id: string, onClose: () => void) => ReactNode
}) {
  const { t: translate } = useTranslation('adminPersonnel')
  const { t: translateAccounts } = useTranslation('adminAccounts')
  const { t: translateAdmin } = useTranslation('admin')
  const [searchParams, setSearchParams] = useSearchParams()
  const employeeId = searchParams.get('employeeId') ?? ''
  const [params, setParams] = useState<EmployeeListParams>({ page: 1, pageSize: 20 })
  const [resetKey, setResetKey] = useState(0)
  const role = Object.values(AppUserListRole).find((item) => item === searchParams.get('role')) ?? ''
  const [filtersOpen, setFiltersOpen] = useState(Boolean(role))
  const filterId = useId()
  const setRole = (value: AppUserListRole | '') => {
    if (role === value) return
    const next = new URLSearchParams(searchParams)
    if (value) next.set('role', value)
    else next.delete('role')
    setSearchParams(next, { replace: true })
  }
  const query = useEmployeeDirectory(params, role)
  const employeeIds = query.items.map((employee) => employee.id)
  const profiles = useQuery({
    queryKey: ['employee-profiles', employeeIds],
    enabled: !employeeId && employeeIds.length > 0,
    queryFn: async ({ signal }) => {
      const response = await employeeProfileLookup({ employeeIds }, undefined, signal)
      return new Map(response.data?.items.map((profile) => [profile.employeeId, profile]))
    },
    staleTime: 60_000,
    gcTime: 0,
    refetchInterval: 14 * 60_000
  })
  const filtersActive = !!role || Object.keys(params).some((key) => key !== 'page' && key !== 'pageSize')
  const openProfile = (id: string) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous)
      if (id) next.set('employeeId', id)
      else next.delete('employeeId')
      return next
    })
  }
  if (employeeId)
    return (
      <EmployeeDetail
        key={employeeId}
        employeeId={employeeId}
        onClose={() => openProfile('')}
        onCorrect={onCorrect}
        renderAccountDetail={renderAccountDetail}
      />
    )
  return (
    <section className='space-y-4'>
      <header className='flex flex-wrap items-center justify-between gap-3'>
        <AdminSectionTitle
          title={translate('directory.title')}
          hint={query.pagination ? translate('ui.directoryCount', { count: query.pagination.totalItems }) : undefined}
        />
        <button
          type='button'
          className={adminButtonClass}
          aria-expanded={filtersOpen}
          aria-controls={filterId}
          aria-describedby={filtersActive ? `${filterId}-active` : undefined}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <ListFilter aria-hidden className='size-4' strokeWidth={1.5} />
          {translate('directory.filters')}
          {filtersActive && <span aria-hidden className='size-2 rounded-full bg-primary' />}
        </button>
        {filtersActive && (
          <span id={`${filterId}-active`} className='sr-only'>
            {translate('directory.filtersActive')}
          </span>
        )}
      </header>
      <form
        key={resetKey}
        id={filterId}
        hidden={!filtersOpen}
        className={filtersOpen ? 'soft-panel grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3' : 'hidden'}
        onSubmit={(event) => {
          event.preventDefault()
          const values = new FormData(event.currentTarget)
          const unplaced = value(values, 'unplaced')
          const hasAccount = value(values, 'hasAccount')
          const workState = employeeWorkStates.find((state) => state === value(values, 'workState'))
          const employmentType = employmentTypes.find((type) => type === value(values, 'employmentType'))
          const selectedRole = Object.values(AppUserListRole).find((item) => item === value(values, 'role'))
          setRole(selectedRole ?? '')
          setParams({
            page: 1,
            pageSize: 20,
            ...(value(values, 'q') ? { q: value(values, 'q') } : {}),
            ...(value(values, 'departmentId') ? { departmentId: value(values, 'departmentId') } : {}),
            ...(unplaced === 'true' || unplaced === 'false' ? { unplaced } : {}),
            ...(hasAccount === 'true' || hasAccount === 'false' ? { hasAccount } : {}),
            ...(workState ? { workState } : {}),
            ...(employmentType ? { employmentType } : {})
          })
        }}
      >
        <AdminField label={translate('directory.search')}>
          <input
            name='q'
            maxLength={100}
            placeholder={translate('directory.searchPlaceholder')}
            className={adminInputClass}
          />
        </AdminField>
        <EmployeeDepartmentSelect mode='filter' />
        <AdminField label={translate('directory.directRole')}>
          <AdminSelect
            name='role'
            key={role}
            clearable
            defaultValue={role}
            options={Object.values(AppUserListRole).map((item) => ({
              value: item,
              label: translateAccounts(`roles.${item}`)
            }))}
            placeholder={translate('ui.allRoles')}
          />
        </AdminField>
        <AdminField label={translate('directory.placement')}>
          <AdminSelect
            name='unplaced'
            clearable
            defaultValue={''}
            options={[
              { value: 'true', label: translate('directory.unplaced') },
              { value: 'false', label: translate('directory.placed') }
            ]}
            placeholder={translate('ui.allPlacements')}
          />
        </AdminField>
        <AdminField label={translate('directory.workState')}>
          <AdminSelect
            name='workState'
            clearable
            defaultValue={''}
            options={employeeWorkStates.map((state) => ({ value: state, label: translate(`codes.${state}`) }))}
            placeholder={translate('ui.allWorkStates')}
          />
        </AdminField>
        <AdminField label={translate('directory.employmentType')}>
          <AdminSelect
            name='employmentType'
            clearable
            defaultValue={''}
            options={employmentTypes.map((type) => ({ value: type, label: translate(`codes.${type}`) }))}
            placeholder={translate('ui.allEmploymentTypes')}
          />
        </AdminField>
        <AdminField label={translate('directory.account')}>
          <AdminSelect
            name='hasAccount'
            clearable
            defaultValue={''}
            options={[
              { value: 'true', label: translate('directory.hasAccount') },
              { value: 'false', label: translate('directory.noAccount') }
            ]}
            placeholder={translate('ui.allAccounts')}
          />
        </AdminField>
        <div className='flex flex-wrap gap-2 sm:col-span-2 xl:col-span-3'>
          <button className={adminButtonClass} aria-busy={query.isFetching}>
            <Search aria-hidden strokeWidth={1.5} className='size-4' />
            {translate('directory.apply')}
          </button>
          <button
            type='button'
            className={adminButtonClass}
            disabled={!filtersActive}
            onClick={() => {
              setParams({ page: 1, pageSize: 20 })
              setRole('')
              setResetKey((key) => key + 1)
            }}
          >
            {translate('directory.reset')}
          </button>
        </div>
      </form>
      <AdminQueryState query={query}>
        <div className='overflow-hidden rounded-xl border border-border/80 bg-surface shadow-[0_1px_2px_rgb(0_0_0/4%),0_12px_28px_-24px_rgb(35_39_65/40%)]'>
          <WorkspaceDataTable
            items={query.items}
            rowKey={(employee) => employee.id}
            label={translate('directory.title')}
            actionLabel={translate('directory.viewDetails')}
            actionHeader={translateAdmin('actions')}
            onOpen={(employee) => openProfile(employee.id)}
            emptyState={
              <WorkspaceEmptyState
                icon={UsersRound}
                title={translate(filtersActive ? 'ui.noMatchTitle' : 'ui.noEmployeesTitle')}
                description={translate(filtersActive ? 'ui.noMatchHint' : 'ui.noEmployeesHint')}
              />
            }
            columns={[
              {
                key: 'employee',
                label: translate('directory.employee'),
                render: (employee) => {
                  const profile = profiles.data?.get(employee.id)
                  const avatar = profile?.avatar
                  return (
                    <div className='flex min-w-0 items-center gap-2'>
                      {avatar && <DirectoryAvatar url={avatar.url} expiresAt={avatar.expiresAt} />}
                      <div className='min-w-0'>
                        <button
                          type='button'
                          title={employee.fullName}
                          className='block min-h-11 max-w-64 truncate rounded-sm text-left font-medium text-primary-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary md:min-h-8'
                          onClick={() => openProfile(employee.id)}
                        >
                          {employee.fullName}
                        </button>
                        {profile?.workPhone && (
                          <span className='font-mono text-xs text-muted-foreground'>{profile.workPhone}</span>
                        )}
                      </div>
                    </div>
                  )
                }
              },
              {
                key: 'code',
                label: translate('fields.employeeCode'),
                render: (employee) => <span className='font-mono tabular-nums'>{employee.employeeCode}</span>
              },
              {
                key: 'department',
                label: translate('directory.department'),
                render: (employee) => (
                  <span
                    className='block max-w-56 truncate'
                    title={employee.department?.name ?? translate('directory.unplaced')}
                  >
                    {employee.department?.name ?? translate('directory.unplaced')}
                  </span>
                )
              },
              {
                key: 'workState',
                label: translate('directory.status'),
                render: (employee) => <PersonnelCode code={employee.workState} values={employeeWorkStates} />
              },
              {
                key: 'role',
                label: translate('directory.directRole'),
                render: (employee) =>
                  query.byEmployee
                    .get(employee.id)
                    ?.roles.map((item) =>
                      translateAccounts(`roles.${item}`, { defaultValue: translate('directory.unknownRole') })
                    )
                    .join(', ') || translate(employee.account ? 'directory.unknownRole' : 'directory.noAccount')
              }
            ]}
          />
        </div>
        <AdminPagination
          pagination={query.pagination}
          disabled={query.isFetching}
          onPageChange={(page) => setParams((previous) => ({ ...previous, page }))}
        />
      </AdminQueryState>
    </section>
  )
}
