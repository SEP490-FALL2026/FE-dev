import { useTranslation } from 'react-i18next'
import { useMeDeviceSoftwareList } from '~/shared/api/generated/operations/me/me-device-software-list'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { EmployeeDataTable } from '../../shared/components/employee-data-table'
import { EmployeePagination, EmployeeQueryState, EmployeeSection } from '../../shared/components/employee-api-ui'
import { useEmployeePage } from '../../shared/hooks/use-employee-page'

/** Machine activations are read-only: return and SaaS issue routes accept personal assignments only. */
export function EmployeeDeviceSoftware() {
  const { t: translate } = useTranslation('employee')
  const { formatDate } = useWorkspaceFormat()
  const paging = useEmployeePage('softwarePage')
  const query = useMeDeviceSoftwareList({ page: paging.page, pageSize: paging.pageSize })
  const result = !query.isError ? query.data?.data : undefined
  const items = result?.items ?? []
  return (
    <EmployeeSection title={translate('deviceSoftware.title')} description={translate('deviceSoftware.hint')}>
      <EmployeeQueryState query={query} empty={!items.length} emptyTitle={translate('deviceSoftware.empty')} />
      {!query.isError && !!items.length && (
        <EmployeeDataTable
          label={translate('deviceSoftware.title')}
          items={items}
          rowKey={(item) => item.activationId}
          columns={[
            { key: 'application', label: translate('redesign.application'), render: (item) => item.application.name },
            { key: 'plan', label: translate('plan'), render: (item) => item.plan.name },
            {
              key: 'device',
              label: translate('deviceSoftware.device'),
              render: (item) => (
                <span title={item.device.hostname}>
                  {item.device.assetCode} · {item.device.hostname}
                </span>
              )
            },
            {
              key: 'activatedOn',
              label: translate('deviceSoftware.activatedOn'),
              align: 'right',
              render: (item) => formatDate(item.activatedOn)
            }
          ]}
        />
      )}
      <EmployeePagination pagination={result?.pagination} onPage={paging.onPage} busy={query.isFetching} />
    </EmployeeSection>
  )
}
