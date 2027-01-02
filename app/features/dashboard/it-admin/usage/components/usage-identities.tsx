import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  UnmatchedPageResponseDtoDataItemsItem,
  MappingPageResponseDtoDataItemsItem
} from '~/shared/api/generated/model/usage-identities'
import { useApplicationGet } from '~/shared/api/generated/operations/applications/application-get'
import { useUsageSourceGet } from '~/shared/api/generated/operations/usage-sources/usage-source-get'
import { getItError } from '../../shared/hooks/it-errors'
import {
  getUsageIdentityMappingListQueryKey,
  getUsageUnmatchedIdentityListQueryKey,
  useUsageIdentityMappingEnd,
  useUsageIdentityMappingList,
  useUsageUnmatchedIdentityDismiss,
  useUsageUnmatchedIdentityList,
  useUsageUnmatchedIdentityResolve
} from '~/shared/api/generated/operations/usage-identities'
import { ItDirectoryLookup } from '../../shared/components/it-directory-lookup'
import { ItField, ItFormDialog, itButtonClass, itInputClass } from '../../shared/components/it-form'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItEmpty, ItQueryState } from '../../shared/components/it-query-state'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { useItManagedDepartments } from '../../shared/hooks/use-it-managed-departments'

const pageSize = 20
const queryKeys = [getUsageUnmatchedIdentityListQueryKey(), getUsageIdentityMappingListQueryKey()]
type IdentityAction =
  | { mode: 'resolve' | 'dismiss'; item: UnmatchedPageResponseDtoDataItemsItem }
  | { mode: 'end'; item: MappingPageResponseDtoDataItemsItem }

function IdentityContext({ item }: { item: IdentityAction['item'] }) {
  const { t } = useTranslation('itDepartmentWork')
  const { t: admin } = useTranslation('itAdmin')
  const sourceId = 'sourceId' in item ? item.sourceId : ''
  const source = useUsageSourceGet(sourceId, { query: { enabled: !!sourceId, staleTime: 60000, retry: false } })
  const application = useApplicationGet(item.applicationId, {
    query: { enabled: !sourceId, staleTime: 60000, retry: false }
  })
  const label = sourceId ? source.data?.data?.application.name : application.data?.data?.name
  return (
    <div className='text-sm text-muted-foreground'>
      <p className='break-words'>
        {label ??
          admin((sourceId ? source : application).isPending ? 'loading' : 'usageWithoutSeat.unknownApplication')}
        {source.data?.data?.name && <> · {source.data.data.name}</>}
      </p>
      <p>
        {t(`usageIdentities.${item.identifierType}`, { defaultValue: t('usageSources.identifierType') })} ·{' '}
        {'reason' in item
          ? t(`usageIdentities.${item.reason}`, { defaultValue: t('usageIdentities.unmatched') })
          : (item.employeeCode ?? admin('usageWithoutSeat.unknownEmployee'))}
      </p>
    </div>
  )
}

export function UsageIdentities({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation('itDepartmentWork')
  const [view, setView] = useState<'unmatched' | 'mappings'>('unmatched')
  const [page, setPage] = useState(1)
  const [action, setAction] = useState<IdentityAction>()
  const unmatched = useUsageUnmatchedIdentityList(
    { status: 'OPEN', page, pageSize },
    { query: { enabled: view === 'unmatched' } }
  )
  const mappings = useUsageIdentityMappingList(
    { inForceOnly: 'true', page, pageSize },
    { query: { enabled: view === 'mappings' } }
  )
  const query = view === 'unmatched' ? unmatched : mappings
  const items = query.data?.data?.items ?? []
  return (
    <section className='space-y-5'>
      <button className={itButtonClass} type='button' onClick={onBack}>
        {t('back')}
      </button>
      <h1 className='text-2xl font-semibold'>{t('usageIdentities.title')}</h1>
      <div className='flex flex-wrap gap-2'>
        {(['unmatched', 'mappings'] as const).map((value) => (
          <button
            type='button'
            key={value}
            className={itButtonClass}
            aria-pressed={view === value}
            onClick={() => {
              setView(value)
              setPage(1)
            }}
          >
            {t(`usageIdentities.${value}`)}
          </button>
        ))}
      </div>
      <ItQueryState query={query}>
        {!items.length && <ItEmpty />}
        <ul className='divide-y divide-border rounded-lg border border-border bg-surface'>
          {items.map((item) => (
            <li key={item.id} className='grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto]'>
              <div className='min-w-0'>
                <p className='truncate font-medium' title={item.identifier}>
                  {item.identifier}
                </p>
                <IdentityContext item={item} />
              </div>
              <div className='flex flex-wrap gap-2'>
                {'reason' in item ? (
                  <>
                    <button
                      type='button'
                      className={itButtonClass}
                      onClick={() => setAction({ mode: 'resolve', item })}
                    >
                      {t('usageIdentities.resolve')}
                    </button>
                    <button
                      type='button'
                      className={itButtonClass}
                      onClick={() => setAction({ mode: 'dismiss', item })}
                    >
                      {t('usageIdentities.dismiss')}
                    </button>
                  </>
                ) : (
                  <button type='button' className={itButtonClass} onClick={() => setAction({ mode: 'end', item })}>
                    {t('usageIdentities.end')}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
        <ItPagination
          total={query.data?.data?.pagination.totalItems ?? 0}
          page={page}
          pageSize={pageSize}
          onChange={setPage}
          disabled={query.isFetching}
        />
      </ItQueryState>
      {action && (
        <UsageIdentityDialog
          key={`${action.item.id}:${action.mode}`}
          action={action}
          onClose={() => setAction(undefined)}
        />
      )}
    </section>
  )
}

function UsageIdentityDialog({ action, onClose }: { action: IdentityAction; onClose: () => void }) {
  const { t } = useTranslation('itDepartmentWork')
  const [employeeId, setEmployeeId] = useState('')
  const [reason, setReason] = useState('')
  const feedback = useItMutationFeedback(queryKeys, onClose)
  const resolve = useUsageUnmatchedIdentityResolve({ mutation: feedback })
  const dismiss = useUsageUnmatchedIdentityDismiss({ mutation: feedback })
  const end = useUsageIdentityMappingEnd({ mutation: feedback })
  const pending = resolve.isPending || dismiss.isPending || end.isPending
  const note = reason.trim()
  const uncertain = [resolve, dismiss, end].some(
    (result) => result.isError && getItError(result.error).key === 'unknownOutcome'
  )
  const valid =
    !uncertain && (action.mode === 'resolve' ? !!employeeId : note.length >= (action.mode === 'end' ? 3 : 1))
  return (
    <ItFormDialog
      title={t(`usageIdentities.${action.mode}`)}
      submitLabel={t(`usageIdentities.${action.mode}`)}
      pending={pending}
      submitDisabled={!valid}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || pending) return
        const id = action.item.id
        if (action.mode === 'resolve') resolve.mutate({ id, data: { employeeId } })
        else if (action.mode === 'dismiss') dismiss.mutate({ id, data: { note } })
        else end.mutate({ id, data: { reason: note } })
      }}
    >
      <p className='break-all font-mono text-sm'>{action.item.identifier}</p>
      <IdentityContext item={action.item} />
      {action.mode === 'resolve' ? (
        <EmployeeMatch candidates={action.item.candidates} employeeId={employeeId} onSelect={setEmployeeId} />
      ) : (
        <ItField label={t('usageIdentities.reason')} required>
          <textarea
            className={itInputClass}
            required
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </ItField>
      )}
    </ItFormDialog>
  )
}

function EmployeeMatch({
  candidates,
  employeeId,
  onSelect
}: {
  candidates: UnmatchedPageResponseDtoDataItemsItem['candidates']
  employeeId: string
  onSelect: (value: string) => void
}) {
  const { t } = useTranslation('itDepartmentWork')
  const { departments } = useItManagedDepartments()
  const [search, setSearch] = useState(!candidates.length)
  return (
    <>
      {!!candidates.length && (
        <label className='flex min-h-11 items-center gap-2'>
          <input
            type='checkbox'
            checked={search}
            onChange={(e) => {
              setSearch(e.target.checked)
              onSelect('')
            }}
          />
          {t('usageIdentities.otherEmployee')}
        </label>
      )}
      {search ? (
        <ItQueryState query={departments}>
          <ItDirectoryLookup
            mode='employee'
            departments={departments.data ?? []}
            value={employeeId}
            onSelect={onSelect}
          />
        </ItQueryState>
      ) : (
        <ItField label={t('usageIdentities.candidate')}>
          <select className={itInputClass} required value={employeeId} onChange={(e) => onSelect(e.target.value)}>
            <option value=''>{t('usageIdentities.pick')}</option>
            {candidates.map((item) => (
              <option key={item.employeeId} value={item.employeeId}>
                {item.employeeCode}
              </option>
            ))}
          </select>
        </ItField>
      )}
    </>
  )
}
