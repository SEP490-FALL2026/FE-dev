import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDebouncedValue } from '~/shared/lib/use-debounced-value'
import {
  useVendorGroupList,
  useVendorProposalList,
  useVendorProposalResolve,
  getVendorProposalListQueryKey,
  getVendorGroupListQueryKey
} from '~/shared/api/generated/operations/vendor-dictionary'
import type { VendorProposalPageResponseDtoDataItemsItem as Proposal } from '~/shared/api/generated/model/vendor-dictionary'
import { ItField, ItFormDialog, itButtonClass, itInputClass, itPrimaryClass } from '../../shared/components/it-form'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItQueryState, ItEmpty } from '../../shared/components/it-query-state'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { getItError } from '../../shared/hooks/it-errors'
import { VendorLookup } from './catalog-vendor-field'
import { VendorEntryDialog, type Entry } from './vendor-entry-dialog'

function useGroupSearch() {
  const [text, setText] = useState('')
  const [page, setPage] = useState(1)
  const search = useDebouncedValue(text.trim(), 300)
  const groups = useVendorGroupList({ search: search || undefined, page, pageSize: 10 })
  return {
    groups,
    text,
    change: (value: string) => {
      setText(value)
      setPage(1)
    },
    pagination: { page, pageSize: 10, total: groups.data?.data?.pagination.totalItems ?? 0, onChange: setPage }
  }
}

export function VendorDictionary() {
  const { t } = useTranslation('itCatalog')
  const [editing, setEditing] = useState<Entry>()
  const { groups, text, change, pagination } = useGroupSearch()
  return (
    <section className='space-y-5'>
      <div className='space-y-4 rounded-lg border border-border bg-surface p-5'>
        <h2 className='section-accent text-lg font-semibold'>{t('dictionary.title')}</h2>
        <VendorLookup />
      </div>
      <VendorProposals />
      <div className='space-y-4 rounded-lg border border-border bg-surface p-5'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <input
            type='search'
            value={text}
            maxLength={100}
            aria-label={t('dictionary.search')}
            placeholder={t('dictionary.search')}
            className={itInputClass + ' max-w-md'}
            onChange={(event) => change(event.target.value)}
          />
          <button type='button' className={itPrimaryClass} onClick={() => setEditing({ kind: 'group' })}>
            {t('dictionary.addGroup')}
          </button>
        </div>
        <ItQueryState query={groups}>
          {groups.data?.data?.items.length ? (
            groups.data.data.items.map((group) => (
              <article key={group.id} className='space-y-3 border-t border-border pt-3'>
                <header className='flex flex-wrap items-center gap-2'>
                  <div className='min-w-0 flex-1 break-words'>
                    <h3 className='font-semibold'>{group.name}</h3>
                    <p className='text-sm text-muted-foreground'>{group.brandDomains.join(', ')}</p>
                  </div>
                  <button type='button' className={itButtonClass} onClick={() => setEditing({ kind: 'group', group })}>
                    {t('dictionary.editGroup')}
                  </button>
                  <button type='button' className={itButtonClass} onClick={() => setEditing({ kind: 'line', group })}>
                    {t('dictionary.addLine')}
                  </button>
                </header>
                {group.serviceLines.map((line) => (
                  <div className='flex flex-wrap items-center gap-3 rounded-lg bg-muted p-3' key={line.id}>
                    <div className='min-w-0 flex-1 break-words text-sm'>
                      <h4 className='font-medium'>{line.name}</h4>
                      <p>{line.domains.join(', ')}</p>
                      {line.patterns.length > 0 && (
                        <p className='text-muted-foreground'>
                          {t('dictionary.patterns')} · {line.patterns.join(' / ')}
                        </p>
                      )}
                    </div>
                    <button
                      type='button'
                      className={itButtonClass}
                      onClick={() => setEditing({ kind: 'line', group, line })}
                    >
                      {t('dictionary.editLine')}
                    </button>
                  </div>
                ))}
              </article>
            ))
          ) : (
            <ItEmpty />
          )}
        </ItQueryState>
        <ItPagination {...pagination} />
      </div>
      {editing && <VendorEntryDialog entry={editing} onClose={() => setEditing(undefined)} />}
    </section>
  )
}

function VendorProposals() {
  const { t } = useTranslation('itCatalog')
  const [page, setPage] = useState(1)
  const [active, setActive] = useState<Proposal>()
  const query = useVendorProposalList({ status: 'PENDING', page, pageSize: 5 })
  return (
    <section className='space-y-3 rounded-lg border border-border bg-surface p-5'>
      <h3 className='font-semibold'>{t('dictionary.pending')}</h3>
      <ItQueryState query={query}>
        {query.data?.data?.items.length ? (
          query.data.data.items.map((item) => (
            <div key={item.id} className='flex items-center justify-between gap-3'>
              <span className='min-w-0 break-words'>{item.name}</span>
              <button type='button' className={itButtonClass} onClick={() => setActive(item)}>
                {t('dictionary.resolve')}
              </button>
            </div>
          ))
        ) : (
          <ItEmpty />
        )}
      </ItQueryState>
      <ItPagination page={page} pageSize={5} total={query.data?.data?.pagination.totalItems ?? 0} onChange={setPage} />
      {active && (
        <ResolveProposal
          proposal={active}
          onClose={() => setActive(undefined)}
          onSuccess={() => {
            setPage(1)
            setActive(undefined)
          }}
        />
      )}
    </section>
  )
}

function ResolveProposal({
  proposal,
  onClose,
  onSuccess
}: {
  proposal: Proposal
  onClose: () => void
  onSuccess: () => void
}) {
  const { t } = useTranslation('itCatalog')
  const [selection, setSelection] = useState('')
  const { groups, text, change, pagination } = useGroupSearch()
  const feedback = useItMutationFeedback([getVendorProposalListQueryKey(), getVendorGroupListQueryKey()], onSuccess)
  const action = useVendorProposalResolve({ mutation: feedback })
  const blocked = !selection || (action.isError && getItError(action.error).key === 'unknownOutcome')
  return (
    <ItFormDialog
      title={t('dictionary.resolve')}
      pending={action.isPending}
      submitDisabled={blocked}
      onClose={onClose}
      submitLabel={t(selection === 'dismiss' ? 'dictionary.dismiss' : 'dictionary.accept')}
      onSubmit={(event) => {
        event.preventDefault()
        if (!blocked && !action.isPending)
          action.mutate({
            id: proposal.id,
            data: selection === 'dismiss' ? { outcome: 'DISMISSED' } : { outcome: 'ACCEPTED', serviceLineId: selection }
          })
      }}
    >
      <p className='break-words font-semibold'>{proposal.name}</p>
      <label className='flex min-h-11 items-center gap-2'>
        <input type='radio' name='choice' checked={selection === 'dismiss'} onChange={() => setSelection('dismiss')} />
        {t('dictionary.dismiss')}
      </label>
      <ItField label={t('dictionary.search')} hint={t('dictionary.choose')}>
        <input
          type='search'
          value={text}
          maxLength={100}
          className={itInputClass}
          onChange={(event) => {
            change(event.target.value)
            setSelection('')
          }}
        />
      </ItField>
      <ItQueryState query={groups}>
        {groups.data?.data?.items.flatMap((group) =>
          group.serviceLines.map((line) => (
            <label key={line.id} className='flex min-h-11 items-center gap-2 break-words'>
              <input
                type='radio'
                name='choice'
                checked={selection === line.id}
                onChange={() => setSelection(line.id)}
              />
              {group.name} · {line.name}
            </label>
          ))
        )}
        {!groups.data?.data?.items.some((group) => group.serviceLines.length) && <ItEmpty />}
      </ItQueryState>
      <ItPagination
        {...pagination}
        onChange={(page) => {
          pagination.onChange(page)
          setSelection('')
        }}
      />
    </ItFormDialog>
  )
}
