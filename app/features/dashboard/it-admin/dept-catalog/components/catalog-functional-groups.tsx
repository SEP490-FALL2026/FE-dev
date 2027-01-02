import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  useFunctionalGroupList,
  getFunctionalGroupListQueryKey
} from '~/shared/api/generated/operations/functional-groups/functional-group-list'
import { useFunctionalGroupCreate } from '~/shared/api/generated/operations/functional-groups/functional-group-create'
import { useFunctionalGroupUpdate } from '~/shared/api/generated/operations/functional-groups/functional-group-update'
import type { FunctionalGroupPageResponseDtoDataItemsItem } from '~/shared/api/generated/model/functional-groups'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItField, ItFormDialog, itButtonClass, itInputClass, itPrimaryClass } from '../../shared/components/it-form'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { getItError } from '../../shared/hooks/it-errors'
import { FunctionalGroupStatus } from '../enums/functional-group-status'

export function CatalogFunctionalGroups() {
  const { t: translate } = useTranslation('itCatalog')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<FunctionalGroupPageResponseDtoDataItemsItem | 'create'>()
  const query = useFunctionalGroupList({ page, pageSize: 20 })
  return (
    <section className='space-y-4 rounded-lg border border-border bg-surface p-5'>
      <header className='flex flex-wrap items-center justify-between gap-3'>
        <h2 className='section-accent text-lg font-semibold tracking-tight [text-wrap:balance]'>
          {translate('groups.title')}
        </h2>
        <button type='button' className={itPrimaryClass} onClick={() => setEditing('create')}>
          {translate('groups.create')}
        </button>
      </header>
      <p className='text-sm text-muted-foreground'>{translate('groups.hint')}</p>
      <ItQueryState query={query}>
        {query.data?.data?.items.length ? (
          <div className='divide-y divide-border/50 border-t border-border/70'>
            {query.data.data.items.map((group) => (
              <article key={group.id} className='flex items-center justify-between gap-4 py-4'>
                <h3 className='min-w-0 flex-1 truncate font-medium' title={group.name}>
                  {group.name}
                </h3>
                <span className='text-sm text-muted-foreground'>
                  {translate(`groups.states.${group.status}`, { defaultValue: translate('unknown') })}
                </span>
                {group.systemKey === null && (
                  <button type='button' className={itButtonClass} onClick={() => setEditing(group)}>
                    {translate('groups.edit')}
                  </button>
                )}
              </article>
            ))}
          </div>
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
      <ItPagination page={page} total={query.data?.data?.pagination.totalItems ?? 0} pageSize={20} onChange={setPage} />
      {editing && (
        <GroupDialog group={editing === 'create' ? undefined : editing} onClose={() => setEditing(undefined)} />
      )}
    </section>
  )
}

function GroupDialog({ group, onClose }: { group?: FunctionalGroupPageResponseDtoDataItemsItem; onClose: () => void }) {
  const { t: translate } = useTranslation('itCatalog')
  const { t: translatePlaceholder } = useTranslation('itPlaceholders')
  const [name, setName] = useState(group?.name ?? '')
  const [status, setStatus] = useState(group?.status ?? FunctionalGroupStatus.ACTIVE)
  const [uncertain, setUncertain] = useState(false)
  const feedback = useItMutationFeedback([getFunctionalGroupListQueryKey()], onClose)
  const options = {
    ...feedback,
    onError: async (error: unknown) => {
      setUncertain(getItError(error).key === 'unknownOutcome')
      await feedback.onError(error)
    }
  }
  const create = useFunctionalGroupCreate({ mutation: options })
  const update = useFunctionalGroupUpdate({ mutation: options })
  const pending = create.isPending || update.isPending
  const canSubmit =
    Boolean(name.trim()) && !uncertain && (!group || group.name !== name.trim() || group.status !== status)
  return (
    <ItFormDialog
      title={translate(group ? 'groups.edit' : 'groups.create')}
      onClose={onClose}
      pending={pending}
      submitDisabled={!canSubmit}
      onSubmit={(event) => {
        event.preventDefault()
        if (!canSubmit || pending) return
        if (group) update.mutate({ id: group.id, data: { name: name.trim(), status } })
        else create.mutate({ data: { name: name.trim() } })
      }}
    >
      <ItField label={translate('groups.name')} hint={translate('groups.nameHint')}>
        <input
          placeholder={translatePlaceholder('groupName')}
          required
          maxLength={1000}
          className={itInputClass}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </ItField>
      {group && (
        <ItField label={translate('groups.status')}>
          <select
            className={itInputClass}
            value={status}
            onChange={(event) => {
              setStatus(
                event.target.value === FunctionalGroupStatus.INACTIVE
                  ? FunctionalGroupStatus.INACTIVE
                  : FunctionalGroupStatus.ACTIVE
              )
            }}
          >
            {Object.values(FunctionalGroupStatus).map((value) => (
              <option key={value} value={value}>
                {translate(`groups.states.${value}`)}
              </option>
            ))}
          </select>
        </ItField>
      )}
      {uncertain && (
        <p role='status' className='text-sm text-danger-ink'>
          {translate('groups.uncertain')}
        </p>
      )}
    </ItFormDialog>
  )
}

export function CatalogFunctionalGroupPicker({
  value,
  initial,
  onChange
}: {
  value: string
  initial?: { id: string; name: string } | null
  onChange: (value: string) => void
}) {
  const { t: translate } = useTranslation('itCatalog')
  const [page, setPage] = useState(1)
  const query = useFunctionalGroupList({ status: FunctionalGroupStatus.ACTIVE, page, pageSize: 20 })
  const options = query.data?.data?.items.map((group) => ({ value: group.id, label: group.name })) ?? []
  if (initial && !options.some((option) => option.value === initial.id))
    options.unshift({ value: initial.id, label: initial.name })
  return (
    <div className='space-y-2'>
      <ItChoiceSelect
        label={translate('groups.field')}
        hint={translate('groups.fieldHint')}
        value={value}
        onChange={onChange}
        options={[{ value: '', label: translate('groups.none') }, ...options]}
      />
      <ItQueryState query={query}>{null}</ItQueryState>
      <ItPagination page={page} total={query.data?.data?.pagination.totalItems ?? 0} pageSize={20} onChange={setPage} />
    </div>
  )
}
