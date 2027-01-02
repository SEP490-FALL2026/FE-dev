import { useState } from 'react'
import { Laptop } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { DeviceListDeviceType, DeviceListSignatureMissing } from '~/shared/api/generated/model/devices'
import { useDeviceList } from '~/shared/api/generated/operations/devices/device-list'
import {
  departmentList,
  getDepartmentListQueryKey
} from '~/shared/api/generated/operations/departments/department-list'
import {
  departmentTechnicalMemberList,
  getDepartmentTechnicalMemberListQueryKey
} from '~/shared/api/generated/operations/departments/department-technical-member-list'
import { useCatalogSearch } from '~/shared/hooks/use-catalog-search'
import { useItFormat as useWorkspaceFormat } from '~/features/dashboard/it-admin/shared/hooks/use-it-format'
import { ItPageHeader, ItSegmented } from '../../shared/components/it-page-header'
import { ItField, itButtonClass, itInputClass, itPrimaryClass } from '../../shared/components/it-form'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { DeviceState } from '../enums/device-state'
import { DeviceCustody } from '../enums/device-custody'
import { DeviceCondition } from '../enums/device-condition'
import { DeviceSection } from '../enums/device-section'
import { DeviceCreateDialog } from '../components/device-forms'
import { DeviceInitialRecordDialog } from '../components/device-initial-record-dialog'
import { DeviceDetail } from '../components/device-detail'
import { DeviceReturnQueue } from '../components/device-return-queue'
import { DeviceStopRequests } from '../components/device-stop-requests'
import { AllowlistView } from '../components/allowlist-view'
import { MyDevices } from '../components/my-devices'

export function ItDevicesView({ initialId }: { initialId?: string }) {
  const { t: translate } = useTranslation('itDevices')
  const [params, setParams] = useSearchParams()
  const rawView = params.get('deviceView')
  const view =
    rawView === 'returns'
      ? 'returns'
      : rawView === 'stopRequests'
        ? 'stopRequests'
        : rawView === 'mine'
          ? 'mine'
          : rawView === 'allowlist'
            ? 'allowlist'
            : 'registry'
  return (
    <section className='space-y-6'>
      <ItPageHeader icon={Laptop} title={translate('title')} subtitle={translate('subtitle')}>
        <ItSegmented
          label={translate('title')}
          value={view}
          items={(['registry', 'returns', 'stopRequests', 'allowlist', 'mine'] as const).map((key) => ({
            key,
            label: translate(key)
          }))}
          onChange={(value) =>
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.delete('returnToQueue')
              if (value !== 'returns') {
                for (const key of ['returnScope', 'returnState', 'returnOverdue', 'returnPage']) next.delete(key)
              }
              if (value === 'registry') next.delete('deviceView')
              else next.set('deviceView', value)
              return next
            })
          }
        />
      </ItPageHeader>
      <div hidden={view !== 'registry'}>
        <Registry initialId={initialId} active={view === 'registry'} />
      </div>
      {view === 'returns' ? (
        <DeviceReturnQueue
          onOpenDevice={(deviceId) =>
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              for (const key of ['deviceView', 'deviceSection', 'deviceRegistration', 'deviceBack']) next.delete(key)
              next.set('returnToQueue', 'true')
              next.set('deviceId', deviceId)
              return next
            })
          }
        />
      ) : view === 'stopRequests' ? (
        <DeviceStopRequests />
      ) : view === 'mine' ? (
        <MyDevices />
      ) : view === 'allowlist' ? (
        <AllowlistView />
      ) : null}
    </section>
  )
}

function Registry({ initialId, active }: { initialId?: string; active: boolean }) {
  const { t: translate } = useTranslation('itDevices')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const { formatDateTime } = useWorkspaceFormat()
  const { draft, setDraft, search, page, setPage } = useCatalogSearch()
  const [state, setState] = useState<DeviceState>()
  const [custody, setCustody] = useState<DeviceCustody>()
  const [condition, setCondition] = useState<DeviceCondition>()
  const [deviceType, setDeviceType] = useState<DeviceListDeviceType>()
  const [signatureMissing, setSignatureMissing] = useState<DeviceListSignatureMissing>()
  const [holder, setHolder] = useState('')
  const [department, setDepartment] = useState('')
  const [params, setParams] = useSearchParams()
  const selected = params.get('deviceId') ?? (params.get('deviceList') === 'true' ? undefined : initialId)
  const section = Object.values(DeviceSection).find((value) => value === params.get('deviceSection')) ?? 'detail'
  const navigate = (id?: string, nextSection?: DeviceSection, registrationId?: string, credentialBack?: 'history') =>
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      for (const key of ['deviceId', 'deviceSection', 'deviceRegistration', 'deviceBack']) next.delete(key)
      if (id) next.set('deviceId', id)
      if (nextSection && nextSection !== 'detail') next.set('deviceSection', nextSection)
      if (registrationId) next.set('deviceRegistration', registrationId)
      if (credentialBack) next.set('deviceBack', credentialBack)
      if (!id) {
        if (next.get('returnToQueue') === 'true') {
          next.set('deviceView', 'returns')
          next.delete('returnToQueue')
        }
        next.delete('id')
        next.set('deviceList', 'true')
      }
      return next
    })
  const [create, setCreate] = useState(false)
  const [initialRecord, setInitialRecord] = useState(false)
  const departments = useQuery({
    queryKey: [...getDepartmentListQueryKey({ status: 'ACTIVE' }), 'device-holder-filter'],
    enabled: active && !selected,
    queryFn: async ({ signal }) => {
      const items = []
      let page = 1
      let totalPages = 1
      while (page <= totalPages) {
        const result = await departmentList({ status: 'ACTIVE', page, pageSize: 100 }, undefined, signal)
        if (!result.data) throw new Error('Missing department page')
        items.push(...result.data.items)
        totalPages = result.data.pagination.totalPages
        page++
      }
      return items
    }
  })
  const members = useQuery({
    queryKey: [...getDepartmentTechnicalMemberListQueryKey(department), 'device-holder-filter'],
    enabled: active && !selected && !!department,
    queryFn: async ({ signal }) => {
      const items = []
      let page = 1
      let totalPages = 1
      while (page <= totalPages) {
        const result = await departmentTechnicalMemberList(department, { page, pageSize: 100 }, undefined, signal)
        if (!result.data) throw new Error('Missing member page')
        items.push(...result.data.items)
        totalPages = result.data.pagination.totalPages
        page++
      }
      return items.filter((item) => item.employmentStatus === 'WORKING')
    }
  })
  const query = useDeviceList(
    {
      page,
      pageSize: 20,
      ...(search ? { search } : {}),
      ...(state ? { state } : {}),
      ...(custody ? { custody } : {}),
      ...(condition ? { condition } : {}),
      ...(deviceType ? { deviceType } : {}),
      ...(signatureMissing ? { signatureMissing } : {}),
      ...(/^[0-9a-fA-F-]{36}$/.test(holder) ? { holderEmployeeId: holder } : {})
    },
    { query: { enabled: active && !selected } }
  )
  const data = query.data?.data
  if (selected)
    return (
      <DeviceDetail
        fromReturns={params.get('returnToQueue') === 'true'}
        key={selected}
        id={selected}
        section={section}
        registrationId={params.get('deviceRegistration') ?? undefined}
        credentialBack={params.get('deviceBack') === 'history' ? 'history' : undefined}
        onNavigate={(nextSection, registrationId, credentialBack) =>
          navigate(selected, nextSection, registrationId, credentialBack)
        }
        onClose={() => navigate()}
      />
    )
  return (
    <div className='space-y-4'>
      <div className='soft-panel grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-4 [&>.it-form-field]:row-span-3 [&>.it-form-field]:grid-rows-subgrid'>
        <ItField label={translate('search')} hint={translate('hints.search')}>
          <input
            placeholder={translatePlaceholder('searchDevice')}
            className={itInputClass}
            type='search'
            maxLength={100}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
        </ItField>
        <ItChoiceSelect
          label={translate('filterDepartment')}
          value={department}
          hint={translate('hints.filterDepartment')}
          disabled={departments.isPending || departments.isError}
          options={[
            { value: '', label: translate('allDepartments') },
            ...(departments.data ?? []).map((item) => ({ value: item.id, label: item.name }))
          ]}
          onChange={(value) => {
            setDepartment(value)
            setHolder('')
            setPage(1)
          }}
        />
        <ItChoiceSelect
          label={translate('filterHolder')}
          value={holder}
          hint={translate(department ? 'hints.holderFilter' : 'hints.chooseDepartmentFirst')}
          disabled={!department || members.isPending || members.isError}
          options={[
            { value: '', label: translate('allHolders') },
            ...(members.data ?? []).map((item) => ({ value: item.id, label: item.fullName, description: item.code }))
          ]}
          onChange={(value) => {
            setHolder(value)
            setPage(1)
          }}
        />
        <ItChoiceSelect
          label={translate('state')}
          hint={translate('hints.collectionState')}
          value={state ?? ''}
          onChange={(next) => {
            setState(Object.values(DeviceState).find((value) => value === next))
            setPage(1)
          }}
          options={[
            { value: '', label: translate('all') },
            ...Object.values(DeviceState).map((value) => ({ value, label: translate(`values.${value}`) }))
          ]}
        />
        <ItChoiceSelect
          label={translate('custody')}
          value={custody ?? ''}
          onChange={(next) => {
            setCustody(Object.values(DeviceCustody).find((value) => value === next))
            setPage(1)
          }}
          options={[
            { value: '', label: translate('allCustodies') },
            ...Object.values(DeviceCustody).map((value) => ({ value, label: translate(`custodyStates.${value}`) }))
          ]}
        />
        <ItChoiceSelect
          label={translate('condition')}
          value={condition ?? ''}
          onChange={(next) => {
            setCondition(Object.values(DeviceCondition).find((value) => value === next))
            setPage(1)
          }}
          options={[
            { value: '', label: translate('allConditions') },
            ...Object.values(DeviceCondition).map((value) => ({ value, label: translate(`conditions.${value}`) }))
          ]}
        />
        <ItChoiceSelect
          label={translate('deviceType')}
          value={deviceType ?? ''}
          onChange={(next) => {
            setDeviceType(Object.values(DeviceListDeviceType).find((value) => value === next))
            setPage(1)
          }}
          options={[
            { value: '', label: translate('allDeviceTypes') },
            ...Object.values(DeviceListDeviceType).map((value) => ({ value, label: translate(`deviceTypes.${value}`) }))
          ]}
        />
        <ItChoiceSelect
          label={translate('signatureMissingFilter')}
          value={signatureMissing ?? ''}
          onChange={(next) => {
            setSignatureMissing(Object.values(DeviceListSignatureMissing).find((value) => value === next))
            setPage(1)
          }}
          options={[
            { value: '', label: translate('allSignatures') },
            { value: DeviceListSignatureMissing.true, label: translate('signatureMissingOnly') },
            { value: DeviceListSignatureMissing.false, label: translate('signaturePresentOnly') }
          ]}
        />
      </div>
      {departments.isError && <ItQueryState query={departments}>{null}</ItQueryState>}
      {department && members.isError && <ItQueryState query={members}>{null}</ItQueryState>}
      <div className='flex flex-wrap justify-end gap-2'>
        <button type='button' className={itButtonClass} onClick={() => setInitialRecord(true)}>
          {translate('initialRecord')}
        </button>
        <button type='button' className={itPrimaryClass} onClick={() => setCreate(true)}>
          {translate('create')}
        </button>
      </div>
      <ItQueryState query={query}>
        {data?.items.length ? (
          <div className='overflow-x-auto rounded-lg border border-border bg-surface'>
            <table className='w-full text-sm'>
              <thead className='border-b border-border text-xs text-muted-foreground'>
                <tr>
                  {(
                    [
                      'assetCode',
                      'hostname',
                      'custody',
                      'condition',
                      'holderEmployeeId',
                      'state',
                      'lastAcceptedAt'
                    ] as const
                  ).map((key) => (
                    <th className='px-4 py-3 text-left font-medium' key={key}>
                      {translate(key)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className='divide-y divide-border/40'>
                {data.items.map((item) => (
                  <tr key={item.id} className='hover:bg-surface-subtle/50'>
                    <td className='px-4 py-3'>
                      <button
                        type='button'
                        className='max-w-48 truncate font-medium text-primary-ink underline-offset-4 hover:underline'
                        title={item.assetCode}
                        onClick={() => navigate(item.id)}
                      >
                        {item.assetCode}
                      </button>
                      {item.serialNumber && (
                        <p className='font-mono text-xs text-muted-foreground'>{item.serialNumber}</p>
                      )}
                    </td>
                    <td className='max-w-48 truncate px-4 py-3' title={item.hostname}>
                      {item.hostname}
                    </td>
                    <td className='px-4 py-3'>
                      {translate(`custodyStates.${item.custody}`, { defaultValue: translate('unknown') })}
                    </td>
                    <td className='px-4 py-3'>
                      {translate(`conditions.${item.condition}`, { defaultValue: translate('unknown') })}
                    </td>
                    <td className='max-w-48 truncate px-4 py-3' title={item.holder?.fullName}>
                      {item.holder?.fullName ?? translate('noData')}
                    </td>
                    <td className='px-4 py-3'>
                      {translate(`values.${item.state}`, { defaultValue: translate('unknown') })}
                      {item.signatureMissing && (
                        <span className='ml-2 inline-flex rounded bg-warning/15 px-1.5 py-0.5 text-xs text-warning-ink'>
                          {translate('signatureMissing')}
                        </span>
                      )}
                    </td>
                    <td className='px-4 py-3'>
                      {item.collection?.lastAcceptedAt
                        ? formatDateTime(item.collection.lastAcceptedAt)
                        : translate('noCollection')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
      {data && (
        <ItPagination
          page={page}
          total={data.pagination.totalItems}
          pageSize={20}
          onChange={setPage}
          disabled={query.isFetching}
        />
      )}
      {create && <DeviceCreateDialog onClose={() => setCreate(false)} />}
      {initialRecord && <DeviceInitialRecordDialog onClose={() => setInitialRecord(false)} />}
    </div>
  )
}
