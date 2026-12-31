import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMyDeviceUsageList } from '~/shared/api/generated/operations/ai-usage/my-device-usage-list'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { adminInputClass } from '~/shared/ui/form-dialog'
import { WorkspaceDataTable } from '~/shared/ui/workspace-data-table'
import { DevicePagination, DeviceQueryState, DeviceValue } from './device-privacy-ui'
import type { MyDeviceUsagePageResponseDtoDataItemsItem } from '~/shared/api/generated/model/ai-usage/myDeviceUsagePageResponseDtoDataItemsItem'
import { DeviceUsageAccounts } from './device-usage-accounts'
import { UsageCoverage } from '../enums/usage-coverage'

function hasObservations(item: MyDeviceUsagePageResponseDtoDataItemsItem) {
  return item.coverage === UsageCoverage.COVERED || item.coverage === UsageCoverage.PARTIAL
}
function hasAccountCounts(item: MyDeviceUsagePageResponseDtoDataItemsItem) {
  return hasObservations(item) && (item.accounts?.length > 0 || item.unattributedResponses > 0)
}
function usageKey(item: MyDeviceUsagePageResponseDtoDataItemsItem) {
  return `${item.date}-${item.tool}`
}

export function MyDeviceUsage({ deviceId }: { deviceId: string }) {
  const { t: translate } = useTranslation('devicePrivacy')
  const { formatDate, formatNumber } = useWorkspaceFormat()
  const formatCount = (value: number, coverage: MyDeviceUsagePageResponseDtoDataItemsItem['coverage']) =>
    coverage === UsageCoverage.PARTIAL ? `≥ ${formatNumber(value)}` : formatNumber(value)
  const dateErrorId = useId()
  const [page, setPage] = useState(1)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [selectedKey, setSelectedKey] = useState<string>()
  const invalidDates = !!from && !!to && from > to
  const query = useMyDeviceUsageList(
    deviceId,
    { page, pageSize: 20, ...(from ? { from } : {}), ...(to ? { to } : {}) },
    { query: { enabled: !invalidDates } }
  )
  const data = !query.isError && !invalidDates ? query.data?.data : undefined
  const selected = data?.items.find((item) => usageKey(item) === selectedKey && hasAccountCounts(item))
  return (
    <div className='space-y-4'>
      <p className='text-sm text-muted-foreground'>{translate('usageHint')}</p>
      <div className='grid max-w-xl gap-x-4 sm:grid-cols-2'>
        <label className='grid gap-2 text-sm font-medium'>
          {translate('from')}
          <input
            type='date'
            className={adminInputClass}
            value={from}
            max={to || undefined}
            aria-invalid={invalidDates || undefined}
            aria-describedby={invalidDates ? dateErrorId : undefined}
            onChange={(event) => {
              setFrom(event.target.value)
              setSelectedKey(undefined)
              setPage(1)
            }}
          />
        </label>
        <label className='grid gap-2 text-sm font-medium'>
          {translate('to')}
          <input
            type='date'
            className={adminInputClass}
            value={to}
            min={from || undefined}
            aria-invalid={invalidDates || undefined}
            aria-describedby={invalidDates ? dateErrorId : undefined}
            onChange={(event) => {
              setTo(event.target.value)
              setSelectedKey(undefined)
              setPage(1)
            }}
          />
        </label>
        <p id={dateErrorId} className='min-h-5 text-xs text-danger sm:col-span-2'>
          {invalidDates ? translate('invalidDates') : null}
        </p>
      </div>
      {!invalidDates && (
        <DeviceQueryState query={query} empty={!data?.items.length} emptyTitle={translate('emptyUsage')}>
          {selected && <DeviceUsageAccounts item={selected} onBack={() => setSelectedKey(undefined)} />}
          {data && !selected && (
            <>
              {data.items.some((item) => item.coverage === UsageCoverage.PARTIAL) && (
                <p className='text-sm text-muted-foreground'>{translate('partialHint')}</p>
              )}
              <WorkspaceDataTable
                label={translate('usage')}
                actionLabel={translate('accounts')}
                items={data.items}
                rowKey={usageKey}
                renderAction={
                  data.items.some(hasAccountCounts)
                    ? (item) =>
                        hasAccountCounts(item) ? (
                          <button
                            type='button'
                            className='min-h-11 rounded-md px-2 text-sm font-medium text-primary-ink hover:bg-primary-soft'
                            onClick={() => setSelectedKey(usageKey(item))}
                          >
                            {translate('accounts')}
                            <span className='sr-only'>
                              {' '}
                              {formatDate(item.date)} <DeviceValue value={item.tool} />
                            </span>
                          </button>
                        ) : null
                    : undefined
                }
                columns={[
                  { key: 'date', label: translate('date'), align: 'right', render: (item) => formatDate(item.date) },
                  {
                    key: 'tool',
                    label: translate('tool'),
                    render: (item) => (
                      <>
                        <DeviceValue value={item.tool} />
                        {item.experimental && (
                          <span className='block text-xs text-muted-foreground'>{translate('experimental')}</span>
                        )}
                      </>
                    )
                  },
                  {
                    key: 'coverage',
                    label: translate('coverage'),
                    render: (item) => (
                      <>
                        <DeviceValue value={item.coverage} />
                        {hasObservations(item) && (
                          <span className='block text-xs text-muted-foreground'>
                            {translate(item.active ? 'dayActive' : 'dayNoActivity')}
                          </span>
                        )}
                      </>
                    )
                  },
                  {
                    key: 'responses',
                    label: translate('responses'),
                    align: 'right',
                    render: (item) =>
                      hasObservations(item) ? formatCount(item.responses, item.coverage) : translate('noData')
                  },
                  {
                    key: 'tokens',
                    label: translate('tokens'),
                    align: 'right',
                    render: (item) =>
                      hasObservations(item) ? formatCount(item.totalTokens, item.coverage) : translate('noData')
                  }
                ]}
              />
              <DevicePagination pagination={data.pagination} busy={query.isFetching} onPage={setPage} />
            </>
          )}
        </DeviceQueryState>
      )}
    </div>
  )
}
