import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ItHandoverResultResponseDtoData } from '~/shared/api/generated/model'
import { useItAdminList } from '~/shared/api/generated/operations/it-admins/it-admin-list'
import { useDashboardFormat } from '../../../dashboard-ui'
import { AdminField, AdminFormDialog } from './admin-form'
import { AdminPagination } from './admin-pagination'
import { AdminQueryState } from './admin-query-state'
import { AdminSelect } from './admin-select'

export function ItAdminHandoverDialog({
  title,
  description,
  excludeEmployeeId,
  pending,
  onClose,
  onSubmit
}: {
  title: string
  description: string
  excludeEmployeeId?: string
  pending: boolean
  onClose: () => void
  onSubmit: (toItAdminEmployeeId: string) => void
}) {
  const { t: translate } = useTranslation('adminPersonnel')
  const [adminPage, setAdminPage] = useState(1)
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null)
  const adminsQuery = useItAdminList({ page: adminPage, pageSize: 20 })

  const options = (adminsQuery.data?.data?.items ?? [])
    .filter((item) => item.employeeId !== excludeEmployeeId)
    .map((item) => ({
      value: item.employeeId,
      label: item.fullName
    }))

  const submitDisabled = !target || adminsQuery.isFetching || adminsQuery.isError

  return (
    <AdminFormDialog
      title={title}
      pending={pending}
      submitLabel={translate('itAdminHandover.submit')}
      submitDisabled={submitDisabled}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (submitDisabled || pending || !target) return
        onSubmit(target.id)
      }}
    >
      <p className='text-sm text-muted-foreground'>{description}</p>
      <AdminQueryState query={adminsQuery}>
        <AdminField label={translate('itAdminHandover.targetLabel')} required>
          <AdminSelect
            required
            value={target?.id ?? ''}
            onChange={(_, option) => setTarget(option ? { id: option.value, name: option.label } : null)}
            selectedLabel={target?.name}
            loading={adminsQuery.isFetching}
            options={options}
            placeholder={translate('itAdminHandover.targetPlaceholder')}
          />
        </AdminField>
        <AdminPagination
          pagination={adminsQuery.data?.data?.pagination}
          disabled={adminsQuery.isFetching}
          onPageChange={setAdminPage}
        />
      </AdminQueryState>
    </AdminFormDialog>
  )
}

export function ItAdminHandoverSummary({
  itHandover,
  result,
  stateLabel
}: {
  itHandover?: {
    state: string
    subscriptions: number
    applications: number
    workspaces?: number
    licenseLots?: number
    handedOver?: {
      at: string
      toItAdminEmployeeId: string
      subscriptions: number
      applications: number
      workspaces?: number
      licenseLots?: number
    } | null
  } | null
  result?: ItHandoverResultResponseDtoData
  stateLabel: (value: string) => string
}) {
  const { t: translate } = useTranslation('adminPersonnel')
  const { formatDateTime } = useDashboardFormat()

  if (!itHandover && !result) return null

  const counts = result
    ? {
        subscriptions: result.subscriptions,
        applications: result.applications,
        workspaces: result.workspaces,
        licenseLots: result.licenseLots,
        at: result.handedOverAt
      }
    : itHandover?.handedOver
      ? {
          subscriptions: itHandover.handedOver.subscriptions,
          applications: itHandover.handedOver.applications,
          workspaces: itHandover.handedOver.workspaces ?? 0,
          licenseLots: itHandover.handedOver.licenseLots ?? 0,
          at: itHandover.handedOver.at
        }
      : null

  return (
    <div className='space-y-1 rounded-lg border border-border/70 bg-surface-subtle/50 p-3 text-sm'>
      {itHandover && (
        <p className='font-medium'>
          {translate('details.itHandover')}: {stateLabel(itHandover.state)}
        </p>
      )}
      {counts ? (
        <>
          <p className='text-muted-foreground'>
            {translate('itAdminHandover.resultSummary', {
              subscriptions: counts.subscriptions,
              applications: counts.applications,
              workspaces: counts.workspaces,
              licenseLots: counts.licenseLots
            })}
          </p>
          <p className='text-xs text-muted-foreground'>
            {translate('itAdminHandover.completedAt', { date: formatDateTime(counts.at) })}
          </p>
        </>
      ) : (
        itHandover && (
          <p className='text-muted-foreground'>
            {translate('itAdminHandover.pendingCounts', {
              subscriptions: itHandover.subscriptions,
              applications: itHandover.applications
            })}
          </p>
        )
      )}
    </div>
  )
}
